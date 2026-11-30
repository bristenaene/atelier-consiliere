// Teste de integrare / smoke tests pe un mediu pornit (local, staging, blue sau green):
//   BASE_URL=http://localhost:3000 npm run test:integration
import test from 'node:test';
import assert from 'node:assert/strict';

const BASE_URL = (process.env.BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');

const get = (path) => fetch(`${BASE_URL}${path}`, { signal: AbortSignal.timeout(10_000) });
const post = (path, payload) =>
    fetch(`${BASE_URL}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10_000)
    });

test('the web container serves the homepage', async () => {
    const r = await get('/');
    assert.equal(r.status, 200);
    assert.match(await r.text(), /Atelierul de Consiliere/);
});

test('the API is ready and connected to MySQL (through Nginx)', async () => {
    const r = await get('/health/ready');
    assert.equal(r.status, 200);
    assert.equal((await r.json()).status, 'ready');
});

test('the site content comes from the database', async () => {
    const r = await get('/api/site');
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type'), /application\/json/);
    const site = await r.json();
    assert.ok(site.materiale.length > 0);
    assert.ok(Object.keys(site.clase).length > 0);
});

test('a material can be opened', async () => {
    const [first] = await (await get('/api/materiale')).json();
    const r = await get(`/api/materiale/${first.id}`);
    assert.equal(r.status, 200);
    assert.equal((await r.json()).id, first.id);
});

for (const n of [2, 4]) {
    test(`an intervention plan with ${n} sessions is created and stored`, async () => {
        const r = await post('/api/interventii', {
            public: 'Elev',
            tip: 'Consiliere individuală',
            sedinte: String(n),
            varsta: '',
            clasa: '8',
            tema: 'Test de integrare',
            situatie: 'Situație fictivă folosită de pipeline-ul de staging.'
        });
        assert.equal(r.status, 201);
        const body = await r.json();
        assert.equal(body.plan.sedinte.length, n);
        assert.equal((await get(`/api/interventii/${body.id}`)).status, 200);
    });
}

test('an invalid plan request is rejected', async () => {
    const r = await post('/api/interventii', { public: 'Elev' });
    assert.equal(r.status, 400);
});
