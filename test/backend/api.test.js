import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../../routes.js';
import { createFakeDb } from './helpers/fake-db.js';

const INFO = { version: '1.0.0', build: '42', color: 'blue' };

const VALID = {
    public: 'Elev',
    tip: 'Consiliere individuală',
    sedinte: '4',
    varsta: '',
    clasa: '5',
    tema: 'Gestionarea furiei în pauze',
    situatie: 'Elevul reacționează foarte puternic când pierde la jocurile din pauză și se ceartă cu colegii.'
};

// Pornește aplicația pe un port liber, rulează testul, apoi o oprește.
async function withServer(db, fn) {
    const server = createApp({ db, info: INFO, log: false }).listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
        await fn(base);
    } finally {
        await new Promise((resolve) => server.close(resolve));
    }
}

const getJson = async (url) => {
    const r = await fetch(url);
    return { status: r.status, body: await r.json() };
};

const postJson = async (url, payload, contentType = 'application/json') => {
    const r = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': contentType },
        body: typeof payload === 'string' ? payload : JSON.stringify(payload)
    });
    return { status: r.status, body: await r.json() };
};

test('GET /api lists the available endpoints', () =>
    withServer(createFakeDb(), async (base) => {
        const { status, body } = await getJson(`${base}/api`);
        assert.equal(status, 200);
        assert.equal(body.appName, 'Atelierul de Consiliere');
        assert.ok(body.availableEndpoints.some((e) => e.url === '/api/site'));
    }));

test('GET /health/live is always alive and reports the version', () =>
    withServer(createFakeDb({ healthy: false }), async (base) => {
        const { status, body } = await getJson(`${base}/health/live`);
        assert.equal(status, 200);
        assert.deepEqual(body, { status: 'alive', ...INFO });
    }));

test('GET /health/ready is 200 with a database and 503 without', async () => {
    await withServer(createFakeDb(), async (base) => {
        assert.equal((await getJson(`${base}/health/ready`)).status, 200);
    });
    await withServer(createFakeDb({ healthy: false }), async (base) => {
        const { status, body } = await getJson(`${base}/health/ready`);
        assert.equal(status, 503);
        assert.equal(body.status, 'not ready');
    });
});

test('GET /api/version returns version, build and color', () =>
    withServer(createFakeDb(), async (base) => {
        assert.deepEqual((await getJson(`${base}/api/version`)).body, INFO);
    }));

test('GET /api/site returns every section of the site', () =>
    withServer(createFakeDb(), async (base) => {
        const { status, body } = await getJson(`${base}/api/site`);
        assert.equal(status, 200);
        for (const key of ['actualizat', 'cicluri', 'competenteGenerale', 'clase', 'materiale', 'resurse', 'cariera']) {
            assert.ok(key in body, key);
        }
        assert.ok(body.materiale.length > 0);
        assert.ok(JSON.stringify(body).includes('Preșcolar'));
    }));

test('GET /api/site answers 503 when the database is down', () =>
    withServer(createFakeDb({ healthy: false }), async (base) => {
        assert.equal((await getJson(`${base}/api/site`)).status, 503);
    }));

test('GET /api/materiale filters by class', () =>
    withServer(createFakeDb(), async (base) => {
        const { body } = await getJson(`${base}/api/materiale?clasa=5`);
        assert.ok(body.length > 0);
        assert.ok(body.every((m) => m.clasa === '5'));
    }));

test('GET /api/materiale/:id finds a material or answers 404', async () => {
    const db = createFakeDb();
    await withServer(db, async (base) => {
        const first = db.site.materiale[0].id;
        assert.equal((await getJson(`${base}/api/materiale/${first}`)).body.id, first);
        assert.equal((await getJson(`${base}/api/materiale/nu-exista`)).status, 404);
    });
});

test('POST /api/interventii creates and stores a plan', async () => {
    const db = createFakeDb();
    await withServer(db, async (base) => {
        const { status, body } = await postJson(`${base}/api/interventii`, VALID);
        assert.equal(status, 201);
        assert.equal(body.plan.sedinte.length, 4);
        assert.match(body.timestamp, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
        assert.ok(db.interventii.has(body.id));
        assert.equal((await getJson(`${base}/api/interventii/${body.id}`)).status, 200);
    });
});

test('POST /api/interventii rejects invalid requests with 400', () =>
    withServer(createFakeDb(), async (base) => {
        const short = await postJson(`${base}/api/interventii`, { ...VALID, situatie: 'prea scurt' });
        assert.equal(short.status, 400);
        assert.match(short.body.error, /situația/);
        assert.equal((await postJson(`${base}/api/interventii`, { ...VALID, clasa: '99' })).status, 400);
        assert.equal((await postJson(`${base}/api/interventii`, '{nu e json', 'application/json')).status, 400);
        assert.equal((await postJson(`${base}/api/interventii`, 'x', 'text/plain')).status, 400);
    }));

test('GET /api/interventii/:id answers 404 for unknown or invalid ids', () =>
    withServer(createFakeDb(), async (base) => {
        assert.equal((await getJson(`${base}/api/interventii/999`)).status, 404);
        assert.equal((await getJson(`${base}/api/interventii/abc`)).status, 404);
    }));

test('unknown API routes answer with a JSON 404', () =>
    withServer(createFakeDb(), async (base) => {
        const { status, body } = await getJson(`${base}/api/nimic`);
        assert.equal(status, 404);
        assert.ok(body.error);
    }));
