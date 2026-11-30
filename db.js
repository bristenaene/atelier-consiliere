import mysql from 'mysql2/promise';
import { readFile } from 'node:fs/promises';

const pool = mysql.createPool({
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: Number(process.env.DB_PORT ?? 3306),
    database: process.env.DB_NAME ?? 'atelier',
    user: process.env.DB_USER ?? 'atelier_app',
    password: process.env.DB_PASSWORD ?? 'atelier_password',
    charset: 'utf8mb4', // diacriticele românești (ș, ț) au nevoie de utf8mb4
    waitForConnections: true,
    connectionLimit: 5,
    queueLimit: 0
});

const SEED_FILE = new URL('./data/site.json', import.meta.url);

// Fiecare tabel păstrează câteva coloane pentru filtrare + obiectul complet în `continut` (JSON ca text),
// astfel încât API-ul reconstruiește exact structura folosită de frontend, cu ordinea câmpurilor neschimbată.
const SCHEMA = [
    `CREATE TABLE IF NOT EXISTS meta (
        cheie VARCHAR(64) NOT NULL PRIMARY KEY,
        valoare VARCHAR(255) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS cicluri (
        id VARCHAR(32) NOT NULL PRIMARY KEY,
        ordine INT NOT NULL,
        nume VARCHAR(128) NOT NULL,
        continut LONGTEXT NOT NULL CHECK (JSON_VALID(continut))
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS competente_generale (
        ciclu VARCHAR(32) NOT NULL PRIMARY KEY,
        continut LONGTEXT NOT NULL CHECK (JSON_VALID(continut))
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS clase (
        id VARCHAR(32) NOT NULL PRIMARY KEY,
        ciclu_id VARCHAR(32) NOT NULL,
        ordine INT NOT NULL,
        nume VARCHAR(128) NOT NULL,
        continut LONGTEXT NOT NULL CHECK (JSON_VALID(continut)),
        CONSTRAINT fk_clase_ciclu FOREIGN KEY (ciclu_id) REFERENCES cicluri(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS materiale (
        id VARCHAR(128) NOT NULL PRIMARY KEY,
        ordine INT NOT NULL,
        clasa_id VARCHAR(32) NULL,
        titlu VARCHAR(255) NOT NULL,
        tip VARCHAR(64) NOT NULL,
        sensibil BOOLEAN NOT NULL DEFAULT FALSE,
        continut LONGTEXT NOT NULL CHECK (JSON_VALID(continut)),
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_materiale_clasa (clasa_id),
        CONSTRAINT fk_materiale_clasa FOREIGN KEY (clasa_id) REFERENCES clase(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS resurse (
        ordine INT NOT NULL PRIMARY KEY,
        titlu VARCHAR(255) NOT NULL,
        continut LONGTEXT NOT NULL CHECK (JSON_VALID(continut))
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    `CREATE TABLE IF NOT EXISTS cariera (
        ordine INT NOT NULL PRIMARY KEY,
        titlu VARCHAR(255) NOT NULL,
        url VARCHAR(512) NOT NULL,
        verifica BOOLEAN NOT NULL DEFAULT FALSE,
        continut LONGTEXT NOT NULL CHECK (JSON_VALID(continut))
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    // Planurile generate din pagina „Intervenții”. Nu conțin date de identificare (pagina le interzice).
    `CREATE TABLE IF NOT EXISTS interventii (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
        cerere LONGTEXT NOT NULL CHECK (JSON_VALID(cerere)),
        plan LONGTEXT NOT NULL CHECK (JSON_VALID(plan)),
        created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
];

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));
const json = (value) => JSON.stringify(value);
const parse = (value) => (typeof value === 'string' ? JSON.parse(value) : value);

// Încarcă (sau actualizează) conținutul site-ului din data/site.json. Poate rula de oricâte ori.
// data/site.json este sursa conținutului: un material șters din fișier dispare și din baza de date.
export async function seedDatabase(site) {
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();
        await conn.execute(
            'INSERT INTO meta (cheie, valoare) VALUES (?, ?) AS nou ON DUPLICATE KEY UPDATE valoare = nou.valoare',
            ['actualizat', site.actualizat ?? '']
        );
        for (const [i, c] of site.cicluri.entries()) {
            await conn.execute(
                `INSERT INTO cicluri (id, ordine, nume, continut) VALUES (?, ?, ?, ?) AS nou
                 ON DUPLICATE KEY UPDATE ordine = nou.ordine, nume = nou.nume, continut = nou.continut`,
                [c.id, i, c.nume, json(c)]
            );
        }
        for (const [ciclu, lista] of Object.entries(site.competenteGenerale ?? {})) {
            await conn.execute(
                `INSERT INTO competente_generale (ciclu, continut) VALUES (?, ?) AS nou
                 ON DUPLICATE KEY UPDATE continut = nou.continut`,
                [ciclu, json(lista)]
            );
        }
        for (const [i, [id, c]] of Object.entries(site.clase).entries()) {
            await conn.execute(
                `INSERT INTO clase (id, ciclu_id, ordine, nume, continut) VALUES (?, ?, ?, ?, ?) AS nou
                 ON DUPLICATE KEY UPDATE ciclu_id = nou.ciclu_id, ordine = nou.ordine, nume = nou.nume,
                 continut = nou.continut`,
                [id, c.ciclu, i, c.nume, json(c)]
            );
        }
        for (const [i, m] of site.materiale.entries()) {
            await conn.execute(
                `INSERT INTO materiale (id, ordine, clasa_id, titlu, tip, sensibil, continut)
                 VALUES (?, ?, ?, ?, ?, ?, ?) AS nou
                 ON DUPLICATE KEY UPDATE ordine = nou.ordine, clasa_id = nou.clasa_id, titlu = nou.titlu,
                 tip = nou.tip, sensibil = nou.sensibil, continut = nou.continut`,
                [m.id, i, m.clasa || null, m.titlu, m.tip, Boolean(m.sensibil), json(m)]
            );
        }
        const ids = site.materiale.map((m) => m.id);
        if (ids.length) await conn.query('DELETE FROM materiale WHERE id NOT IN (?)', [ids]);
        else await conn.query('DELETE FROM materiale');

        await conn.query('DELETE FROM resurse');
        for (const [i, r] of site.resurse.entries()) {
            await conn.execute('INSERT INTO resurse (ordine, titlu, continut) VALUES (?, ?, ?)', [i, r.titlu, json(r)]);
        }
        await conn.query('DELETE FROM cariera');
        for (const [i, c] of site.cariera.entries()) {
            await conn.execute('INSERT INTO cariera (ordine, titlu, url, verifica, continut) VALUES (?, ?, ?, ?, ?)', [
                i,
                c.titlu,
                c.url,
                Boolean(c.verifica),
                json(c)
            ]);
        }
        await conn.commit();
    } catch (error) {
        await conn.rollback();
        throw error;
    } finally {
        conn.release();
    }
}

export async function initializeDatabase({ retries = 30, delayMs = 2000 } = {}) {
    for (let attempt = 1; attempt <= retries; attempt += 1) {
        try {
            for (const statement of SCHEMA) await pool.query(statement);
            console.log('Database schema is ready.');
            break;
        } catch (error) {
            if (attempt === retries) throw error;
            console.log(`Database is not ready (attempt ${attempt}/${retries}); retrying...`);
            await sleep(delayMs);
        }
    }
    const site = JSON.parse(await readFile(SEED_FILE, 'utf8'));
    await seedDatabase(site);
    console.log(
        `Seed: ${site.materiale.length} materiale, ${site.resurse.length} resurse, ${Object.keys(site.clase).length} clase.`
    );
}

export async function checkDatabase() {
    await pool.query('SELECT 1');
}

export async function closeDatabase() {
    await pool.end();
}

const column = async (sql, params = []) => {
    const [rows] = await pool.query(sql, params);
    return rows.map((r) => parse(r.continut));
};

// Reconstruiește obiectul `SITE` folosit de frontend.
export async function getSite() {
    const [[meta], cicluri, [competente], clase, materiale, resurse, cariera] = await Promise.all([
        pool.query("SELECT valoare FROM meta WHERE cheie = 'actualizat'"),
        column('SELECT continut FROM cicluri ORDER BY ordine'),
        pool.query(
            `SELECT g.ciclu, g.continut FROM competente_generale g
             LEFT JOIN cicluri c ON c.id = g.ciclu ORDER BY c.ordine, g.ciclu`
        ),
        getClase(),
        column('SELECT continut FROM materiale ORDER BY ordine'),
        column('SELECT continut FROM resurse ORDER BY ordine'),
        column('SELECT continut FROM cariera ORDER BY ordine')
    ]);
    return {
        actualizat: meta[0]?.valoare ?? '',
        cicluri,
        competenteGenerale: Object.fromEntries(competente.map((r) => [r.ciclu, parse(r.continut)])),
        clase,
        materiale,
        resurse,
        cariera
    };
}

export async function listMateriale(clasa) {
    if (clasa) return column('SELECT continut FROM materiale WHERE clasa_id = ? ORDER BY ordine', [clasa]);
    return column('SELECT continut FROM materiale ORDER BY ordine');
}

export async function getMaterial(id) {
    const rows = await column('SELECT continut FROM materiale WHERE id = ?', [id]);
    return rows[0] ?? null;
}

export async function getClase() {
    const [rows] = await pool.query('SELECT id, continut FROM clase ORDER BY ordine');
    return Object.fromEntries(rows.map((r) => [r.id, parse(r.continut)]));
}

export async function getClasa(id) {
    const rows = await column('SELECT continut FROM clase WHERE id = ?', [id]);
    return rows[0] ?? null;
}

export async function saveInterventie(cerere, plan) {
    const [result] = await pool.execute('INSERT INTO interventii (cerere, plan) VALUES (?, ?)', [
        json(cerere),
        json(plan)
    ]);
    return Number(result.insertId);
}

export async function getInterventie(id) {
    const [rows] = await pool.query('SELECT id, plan, created_at FROM interventii WHERE id = ?', [id]);
    if (!rows.length) return null;
    return { id: Number(rows[0].id), plan: parse(rows[0].plan), created_at: rows[0].created_at };
}
