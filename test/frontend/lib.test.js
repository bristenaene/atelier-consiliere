// Teste unitare pentru frontend: funcțiile pure din public/lib.js (fără browser, fără MySQL).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { buildPlan, validateRequest, ValidationError, TEXT_SIGURANTA } from '../../utils/plan.js';
import { loadSite } from '../backend/helpers/fake-db.js';

// lib.js e un script de browser (nu un modul ES), așa că îl rulăm izolat, cu un obiect `module` pentru export.
function loadBrowserLib() {
    const sandbox = { module: { exports: {} } };
    vm.runInNewContext(readFileSync(new URL('../../public/lib.js', import.meta.url), 'utf8'), sandbox);
    return sandbox.module.exports;
}
const { esc, validateForm, opts, countLabel, planText } = loadBrowserLib();

const site = loadSite();
const claseValide = new Set(Object.keys(site.clase));

const VALID = {
    public: 'Elev',
    tip: 'Consiliere individuală',
    sedinte: '3',
    varsta: '',
    clasa: '7',
    tema: 'Organizarea timpului de învățare',
    situatie: 'Elevul amână temele până seara târziu și se simte copleșit înaintea lucrărilor.'
};

test('esc neutralizes HTML special characters', () => {
    assert.equal(esc('<b class="x">A & B</b>'), '&lt;b class=&quot;x&quot;&gt;A &amp; B&lt;/b&gt;');
});

test('esc turns null and undefined into an empty string', () => {
    assert.equal(esc(null), '');
    assert.equal(esc(undefined), '');
    assert.equal(esc(0), '0');
});

test('validateForm accepts a complete form', () => {
    assert.equal(validateForm(VALID), '');
});

test('validateForm asks for an age or a class', () => {
    assert.equal(validateForm({ ...VALID, clasa: '', varsta: '' }), 'Alegeți vârsta sau clasa.');
    assert.equal(validateForm({ ...VALID, clasa: '', varsta: '12' }), '');
});

test('validateForm rejects a short theme and a short description', () => {
    assert.match(validateForm({ ...VALID, tema: 'ab' }), /tema/);
    assert.match(validateForm({ ...VALID, situatie: 'prea scurt' }), /situația/);
});

test('validateForm agrees with the backend validation rules', () => {
    const cases = [
        VALID,
        { ...VALID, clasa: '', varsta: '' },
        { ...VALID, tema: 'ab' },
        { ...VALID, situatie: 'prea scurt' },
        { ...VALID, clasa: '', varsta: '15' }
    ];
    for (const f of cases) {
        const frontendOk = validateForm(f) === '';
        let backendOk = true;
        try {
            validateRequest(f, claseValide);
        } catch (err) {
            assert.ok(err instanceof ValidationError);
            backendOk = false;
        }
        assert.equal(frontendOk, backendOk, `frontend and backend disagree on ${JSON.stringify(f)}`);
    }
});

test('opts renders options, marks the selected one and escapes text', () => {
    const html = opts([['5', 'Clasa a V-a'], 'A<B'], '5', 'Selectează');
    assert.equal(
        html,
        '<option value="">Selectează</option>' +
            '<option value="5" selected>Clasa a V-a</option>' +
            '<option value="A&lt;B">A&lt;B</option>'
    );
});

test('countLabel uses the singular only for one material', () => {
    assert.equal(countLabel(0), '0 materiale');
    assert.equal(countLabel(1), '1 material');
    assert.equal(countLabel(4), '4 materiale');
});

test('planText turns a backend plan into readable text with every session', () => {
    const plan = buildPlan(VALID, site.clase['7']);
    const text = planText(plan);
    assert.ok(text.startsWith(plan.titlu));
    for (const s of plan.sedinte) assert.match(text, new RegExp(`Ședința ${s.nr}: `));
    assert.match(text, /116 111/);
    assert.doesNotMatch(text, /PRIORITATE: SIGURANȚA/);
});

test('planText puts the safety section first when the plan has one', () => {
    const plan = buildPlan(
        { ...VALID, situatie: 'Elevul spune că este lovit de colegi în pauze și îi e frică.' },
        site.clase['7']
    );
    assert.equal(plan.prioritateSiguranta, TEXT_SIGURANTA);
    assert.match(planText(plan), /PRIORITATE: SIGURANȚA/);
});

test('planText tolerates an almost empty plan', () => {
    const text = planText({});
    assert.match(text, /^Plan de intervenție/);
});

test('in the browser lib.js exposes window.AtelierLib for app.js', () => {
    const window = {};
    window.self = window;
    vm.runInNewContext(readFileSync(new URL('../../public/lib.js', import.meta.url), 'utf8'), window);
    assert.deepEqual(Object.keys(window.AtelierLib).sort(), ['countLabel', 'esc', 'opts', 'planText', 'validateForm']);
});
