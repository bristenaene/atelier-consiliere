import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatDateYmdHis } from './utils/date.js';
import { ValidationError, buildPlan, validateRequest } from './utils/plan.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Creează aplicația Express. Primește stratul de date (`db`) ca parametru,
// ca testele unitare să poată folosi o bază de date falsă, fără MySQL.
export function createApp({ db, info = {}, log = true } = {}) {
    const app = express();
    const version = {
        version: info.version ?? 'dev',
        build: info.build ?? 'local',
        color: info.color ?? 'local' // „blue”, „green” sau „staging”: arată ce mediu răspunde
    };

    if (log) {
        app.use((req, res, next) => {
            res.on('finish', () => console.log(`${req.method} ${req.originalUrl} ${res.statusCode}`));
            next();
        });
    }

    app.use(express.static(path.join(__dirname, 'public')));
    app.use(express.json({ limit: '20kb' }));

    app.get('/api', (req, res) => {
        res.json({
            appName: 'Atelierul de Consiliere',
            status: 'Up and running!',
            ...version,
            availableEndpoints: [
                { url: '/api/site', description: 'toate datele site-ului' },
                { url: '/api/materiale', description: 'lista materialelor (opțional ?clasa=5)' },
                { url: '/api/materiale/:id', description: 'un material' },
                { url: '/api/clase', description: 'clasele, cu modulele și competențele' },
                { url: '/api/interventii', description: 'POST: generează un plan de intervenție' },
                { url: '/api/interventii/:id', description: 'un plan de intervenție salvat' },
                { url: '/api/version', description: 'versiunea, build-ul și mediul' }
            ]
        });
    });

    app.get('/health/live', (req, res) => {
        res.json({ status: 'alive', ...version });
    });

    app.get('/health/ready', async (req, res) => {
        try {
            await db.checkDatabase();
            res.json({ status: 'ready', ...version });
        } catch {
            res.status(503).json({ status: 'not ready', ...version });
        }
    });

    app.get('/api/version', (req, res) => {
        res.json(version);
    });

    app.get('/api/site', async (req, res) => {
        res.json(await db.getSite());
    });

    app.get('/api/materiale', async (req, res) => {
        const clasa = typeof req.query.clasa === 'string' && req.query.clasa ? req.query.clasa : undefined;
        res.json(await db.listMateriale(clasa));
    });

    app.get('/api/materiale/:id', async (req, res) => {
        const material = await db.getMaterial(req.params.id);
        if (!material) return res.status(404).json({ error: 'Materialul nu există.' });
        res.json(material);
    });

    app.get('/api/clase', async (req, res) => {
        res.json(await db.getClase());
    });

    app.post('/api/interventii', async (req, res) => {
        let cerere;
        try {
            cerere = validateRequest(req.body, new Set(Object.keys(await db.getClase())));
        } catch (error) {
            if (error instanceof ValidationError) return res.status(400).json({ error: error.message });
            throw error;
        }
        const clasa = cerere.clasa ? await db.getClasa(cerere.clasa) : null;
        const plan = buildPlan(cerere, clasa);
        const id = await db.saveInterventie(cerere, plan);
        res.status(201).json({ id, plan, timestamp: formatDateYmdHis() });
    });

    app.get('/api/interventii/:id', async (req, res) => {
        const id = Number.parseInt(req.params.id, 10);
        const item = Number.isInteger(id) && id > 0 ? await db.getInterventie(id) : null;
        if (!item) return res.status(404).json({ error: 'Planul nu există.' });
        res.json(item);
    });

    app.use('/api', (req, res) => {
        res.status(404).json({ error: 'Resursa nu există.' });
    });

    // Erori: JSON invalid → 400; orice altceva (de obicei baza de date) → 503.
    // eslint-disable-next-line no-unused-vars
    app.use((error, req, res, next) => {
        if (error.type === 'entity.parse.failed' || error.status === 400) {
            return res.status(400).json({ error: 'Cererea trebuie să fie un obiect JSON valid.' });
        }
        if (error.status === 413) return res.status(413).json({ error: 'Cererea este prea mare.' });
        console.error(error);
        res.status(503).json({ error: 'Database is unavailable' });
    });

    return app;
}
