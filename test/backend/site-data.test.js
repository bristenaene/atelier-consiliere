// Verifică integritatea conținutului: un material adăugat greșit oprește build-ul, nu site-ul.
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSite } from './helpers/fake-db.js';

const site = loadSite();
const REQUIRED = ['id', 'titlu', 'tip', 'durata', 'obiective', 'desfasurare', 'necesare', 'evaluare'];

test('material ids are unique', () => {
    const ids = site.materiale.map((m) => m.id);
    assert.equal(new Set(ids).size, ids.length);
});

test('materials have every required field', () => {
    for (const m of site.materiale) {
        const missing = REQUIRED.filter((k) => !m[k] || (Array.isArray(m[k]) && !m[k].length));
        assert.deepEqual(missing, [], `${m.id}: lipsesc ${missing.join(', ')}`);
    }
});

test('materials point to an existing class and module', () => {
    for (const m of site.materiale.filter((x) => x.clasa)) {
        const clasa = site.clase[m.clasa];
        assert.ok(clasa, `${m.id}: clasa ${m.clasa} nu există`);
        assert.ok(
            clasa.module.some((mod) => mod.id === m.modul),
            `${m.id}: modulul ${m.modul} nu există`
        );
    }
});

test('classes belong to existing cycles', () => {
    const cicluri = new Set(site.cicluri.map((c) => c.id));
    for (const [id, c] of Object.entries(site.clase)) assert.ok(cicluri.has(c.ciclu), id);
});

test('sensitive materials point to the school counselor or a help line', () => {
    for (const m of site.materiale.filter((x) => x.sensibil)) {
        const text = JSON.stringify(m).toLowerCase();
        assert.ok(text.includes('consilier') || text.includes('116 111'), m.id);
    }
});

test('material ids are safe to use in URLs', () => {
    for (const m of site.materiale) assert.match(m.id, /^[a-z0-9-]+$/, m.id);
});
