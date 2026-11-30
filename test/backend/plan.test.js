import test from 'node:test';
import assert from 'node:assert/strict';
import {
    TEXT_SIGURANTA,
    ValidationError,
    buildPlan,
    detectRisk,
    durataSedinta,
    normalize,
    pickModule,
    validateRequest
} from '../../utils/plan.js';
import { loadSite } from './helpers/fake-db.js';

const site = loadSite();
const BASE = {
    public: 'Clasă de elevi',
    tip: 'Activitate cu clasa',
    sedinte: '3',
    varsta: '',
    clasa: '9',
    tema: 'Alegerea traseului după liceu',
    situatie: 'Elevii nu știu ce meserii li s-ar potrivi și se tem de alegerea facultății.'
};

test('normalize removes Romanian diacritics', () => {
    assert.equal(normalize('Învățăm ȘI Țară'), 'invatam si tara');
});

test('validateRequest accepts a valid request', () => {
    assert.equal(validateRequest(BASE, new Set(['9'])).sedinte, '3');
});

for (const [field, value] of [
    ['public', 'Altcineva'],
    ['tip', 'x'],
    ['sedinte', '7'],
    ['tema', 'ab'],
    ['situatie', 'scurt']
]) {
    test(`validateRequest rejects an invalid "${field}"`, () => {
        assert.throws(() => validateRequest({ ...BASE, [field]: value }, new Set(['9'])), ValidationError);
    });
}

test('validateRequest requires an age or a class', () => {
    assert.throws(() => validateRequest({ ...BASE, clasa: '', varsta: '' }, new Set(['9'])), ValidationError);
});

test('validateRequest rejects non-objects', () => {
    assert.throws(() => validateRequest(undefined, new Set()), ValidationError);
    assert.throws(() => validateRequest([1, 2], new Set()), ValidationError);
});

test('plan has exactly the requested number of sessions', () => {
    for (const n of [1, 4, 10]) {
        const plan = buildPlan({ ...BASE, sedinte: String(n) }, site.clase['9']);
        assert.deepEqual(
            plan.sedinte.map((s) => s.nr),
            Array.from({ length: n }, (_, i) => i + 1)
        );
    }
});

test('a career theme picks the career module', () => {
    const modul = pickModule(site.clase['9'], `${BASE.tema} ${BASE.situatie}`);
    assert.match(modul.nume.toLowerCase(), /carier/);
});

test('the competence is copied from the curriculum of the class', () => {
    const plan = buildPlan(BASE, site.clase['9']);
    const coduri = site.clase['9'].module.flatMap((m) => m.competente.map(([cod]) => cod));
    assert.ok(
        coduri.some((cod) => plan.competenta.startsWith(`${cod}.`)),
        plan.competenta
    );
});

test('group activities avoid personal disclosure', () => {
    const plan = buildPlan(BASE, site.clase['9']);
    assert.match(plan.sedinte[0].activitati.join(' '), /personaje fictive/);
});

test('risk signals add the safety priority', () => {
    const f = { ...BASE, situatie: 'Eleva spune că acasă este lovită și îi este frică să plece de la școală.' };
    assert.ok(detectRisk(f.situatie));
    const plan = buildPlan(f, site.clase['9']);
    assert.equal(plan.prioritateSiguranta, TEXT_SIGURANTA);
    assert.match(plan.prioritateSiguranta, /116 111/);
});

test('no risk means an empty safety field', () => {
    assert.equal(buildPlan(BASE, site.clase['9']).prioritateSiguranta, '');
});

test('a plan can be built from the age only', () => {
    const plan = buildPlan({ ...BASE, clasa: '', varsta: '7' }, null);
    assert.match(plan.competenta, /de confirmat/);
    assert.equal(plan.sedinte[0].durata, '35 min');
});

test('session length depends on the school cycle', () => {
    assert.equal(durataSedinta(site.clase.pre56, ''), '20 min');
    assert.equal(durataSedinta(site.clase['5'], ''), '50 min');
});
