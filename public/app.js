(function () {
  /* ---------- funcții ajutătoare ---------- */
  const EMPTY_SITE = {
    actualizat: '',
    cicluri: [],
    competenteGenerale: {},
    clase: {},
    materiale: [],
    resurse: [],
    cariera: []
  };
  /* esc, validateForm, opts, countLabel și planText vin din lib.js (testate în test/frontend). */
  const { esc, validateForm, opts, countLabel, planText } = window.AtelierLib;

  /* Datele site-ului vin din API (GET /api/site), care le citește din MySQL. */
  async function loadSite() {
    const r = await fetch('/api/site', { headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const data = await r.json();
    if (!data || !Array.isArray(data.materiale) || !data.clase) throw new Error('date invalide');
    return Object.assign({}, EMPTY_SITE, data);
  }

  function downloadBlob(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  let S = EMPTY_SITE;
  const app = document.getElementById('app');
  const ROMAN = { 5: 'V', 6: 'VI', 7: 'VII', 8: 'VIII', 9: 'IX', 10: 'X', 11: 'XI', 12: 'XII' };
  const SHORT = (k) => (S.clase[k] && S.clase[k].scurt) || ROMAN[k] || k;

  const NAV = [
    ['acasa', 'Acasă'],
    ['prescolar', 'Preșcolar'],
    ['primar', 'Primar'],
    ['gimnaziu', 'Gimnaziu'],
    ['liceu', 'Liceu'],
    ['profesori', 'Profesori'],
    ['parinti', 'Părinți'],
    ['chestionare', 'Chestionare'],
    ['interventii', 'Intervenții'],
    ['cariera', 'Orientare în carieră']
  ];

  function help() {
    return `<div class="help" role="note">
      <h3>Unde cer ajutor elevii</h3>
      <ul>
        <li>consilierul școlar, dirigintele sau un alt adult de încredere din școală;</li>
        <li>părinții sau un adult de încredere din familie;</li>
        <li>Telefonul Copilului, gratuit: <span class="num">116 111</span></li>
        <li>în caz de urgență: <span class="num">112</span></li>
      </ul>
      <p class="note">Notă pentru profesor: dacă un elev dezvăluie o situație de risc, ascultați fără să insistați pe detalii, nu promiteți păstrarea secretului și anunțați consilierul școlar și conducerea școlii, conform procedurii unității.</p>
    </div>`;
  }

  function matCard(m) {
    const c = S.clase[m.clasa];
    return `<a class="mat" href="#m-${esc(m.id)}"><b>${esc(m.titlu)}</b><span class="chip${m.sensibil ? ' s' : ''}">${esc(m.tip)}</span>
      <small>${c ? esc(c.nume) + ' · ' : ''}${esc(m.durata)}${m.rezumat ? ' · ' + esc(m.rezumat) : ''}</small></a>`;
  }

  function home() {
    const total = S.materiale.length;
    return `
    <div class="hero">
      <span class="eyebrow">Consiliere psihopedagogică · materiale pentru profesori</span>
      <h1>Materiale de consiliere ancorate în programă, de la grădiniță la clasa a XII-a</h1>
      <p class="lead">Pentru profesori consilieri și diriginți: lecții, fișe A4, activități de grup și chestionare de autocunoaștere, organizate pe niveluri, clase și domeniile din programele în vigoare.</p>
      <p class="note">${total} materiale complete · ${S.resurse.length} resurse în banca proiectului · actualizat ${esc(S.actualizat)}</p>
    </div>
    <div class="cycles">
      ${S.cicluri
        .map(
          (cy) => `
        <div class="cycle">
          <span class="eyebrow">${esc(cy.nume)} · ${esc(cy.ore)}</span>
          <h2>${esc(cy.disciplina)}</h2>
          <p>${esc(cy.descriere)}</p>
          <div class="route" aria-label="Clase">${cy.clase.map((k, i) => `${i ? '<span aria-hidden="true"></span>' : ''}<a href="#clasa-${k}" aria-label="${esc(S.clase[k].nume)}">${esc(SHORT(k))}</a>`).join('')}</div>
          <small>${esc(cy.programa)}</small>
        </div>`
        )
        .join('')}
    </div>
    <section>
      <h2>Secțiuni comune</h2>
      <div class="cross" style="margin-top:14px">
        <a href="#profesori"><b>Resurse pentru profesori</b><span>Incluziune și CES, bancă de exerciții, Săptămâna altfel.</span></a>
        <a href="#parinti"><b>Resurse pentru părinți</b><span>Ghiduri scurte, fără jargon, de trimis acasă.</span></a>
        <a href="#chestionare"><b>Chestionare de autocunoaștere</b><span>Reflecție, nu evaluare psihologică.</span></a>
        <a href="#interventii"><b>Plan de intervenție</b><span>Generează un plan pe ședințe pornind de la situația descrisă.</span></a>
        <a href="#cariera"><b>Orientare în carieră</b><span>Activități pentru clasele a VIII-a și a XII-a, trasee, admitere, piața muncii.</span></a>
      </div>
    </section>
    ${total ? `<section><h2>Adăugate recent</h2><div class="mats" style="margin-top:14px">${S.materiale.slice().reverse().slice(0, 6).map(matCard).join('')}</div></section>` : ''}`;
  }

  function cycle(id) {
    const cy = S.cicluri.find((c) => c.id === id);
    return `<div class="crumbs"><a href="#acasa">Acasă</a> / ${esc(cy.nume)}</div>
      <span class="eyebrow">${esc(cy.ore)}</span>
      <h1>${esc(cy.disciplina)}</h1>
      <p class="lead">${esc(cy.programa)}</p>
      ${cy.notaProgram ? `<p class="note" style="margin-top:10px">${esc(cy.notaProgram)}</p>` : ''}
      <section><h2>${cy.id === 'prescolar' ? 'Domenii de dezvoltare' : 'Competențe generale'}</h2><ul class="plain">${(S.competenteGenerale[id] || []).map((g) => `<li>${esc(g)}</li>`).join('')}</ul></section>
      <section><h2>${cy.id === 'prescolar' ? 'Alege grupa' : 'Alege clasa'}</h2>
        <div class="cross" style="margin-top:14px">${cy.clase
          .map((k) => {
            const c = S.clase[k];
            const n = S.materiale.filter((m) => m.clasa === k).length;
            return `<a href="#clasa-${k}"><b>${esc(c.nume)}</b><span>${esc(c.accent)} · ${countLabel(n)}</span></a>`;
          })
          .join('')}</div>
      </section>`;
  }

  function grade(k) {
    const c = S.clase[k];
    if (!c) return notFound();
    const cy = S.cicluri.find((x) => x.id === c.ciclu);
    return `<div class="crumbs"><a href="#acasa">Acasă</a> / <a href="#${cy.id}">${esc(cy.nume)}</a> / ${esc(c.nume)}</div>
      <span class="eyebrow">${esc(c.disciplina || cy.disciplina)}</span>
      <h1>${esc(c.nume)}</h1>
      <p class="lead">${esc(c.accent)}</p>
      <div class="mods">${c.module
        .map((m, i) => {
          const mats = S.materiale.filter((x) => x.clasa === k && x.modul === m.id);
          const ids = c.module.map((x) => x.id),
            home = ids.includes('san') ? 'san' : ids[0];
          const res = S.resurse.filter(
            (r) =>
              r.sectiune === 'clase' &&
              (r.clase || []).includes(k) &&
              (r.modul === m.id || (!ids.includes(r.modul) && m.id === home))
          );
          return `<article class="mod" id="modul-${k}-${m.id}">
          <div class="mod-head"><span class="n">Modulul ${i + 1}</span><h2>${esc(m.nume)}</h2></div>
          <div class="mod-body">
            <div class="cs"><span class="label">${m.competente.length ? 'Competențe specifice (programă)' : c.ciclu === 'prescolar' ? 'Domeniu de dezvoltare' : 'Competențe specifice'}</span>
              ${m.competente.map(([cod, t]) => `<div><code>${esc(cod)}</code><span>${esc(t)}</span></div>`).join('')}
              ${m.nota ? `<p class="note">${esc(m.nota)}</p>` : ''}
            </div>
            <div class="stack" style="gap:8px"><span class="label">Materiale</span>
              ${mats.length ? `<div class="mats">${mats.map(matCard).join('')}</div>` : `<p class="empty">Încă nu există materiale pentru acest modul.</p>`}
            </div>
            ${
              res.length
                ? `<div class="stack" style="gap:8px"><span class="label">Din banca de resurse a proiectului</span>
              <ul class="res">${res.map((r) => `<li><b>${esc(r.titlu)}</b>${r.sensibil ? '<span class="chip s">temă sensibilă</span>' : ''}<em>${esc(r.fisier)}</em></li>`).join('')}</ul></div>`
                : ''
            }
          </div></article>`;
        })
        .join('')}
      </div>`;
  }

  function material(id) {
    const m = S.materiale.find((x) => x.id === id);
    if (!m) return notFound();
    const c = S.clase[m.clasa];
    const mod = c && c.module.find((x) => x.id === m.modul);
    const cy = c ? S.cicluri.find((x) => x.id === c.ciclu) : null;
    const list = (a) => (a && a.length ? `<ul class="plain">${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '');
    const SN = {
      profesori: 'Resurse pentru profesori',
      parinti: 'Resurse pentru părinți',
      chestionare: 'Chestionare de autocunoaștere',
      cariera: 'Orientare în carieră'
    };
    const crumbs = c
      ? `<a href="#${cy.id}">${esc(cy.nume)}</a> / <a href="#clasa-${m.clasa}">${esc(c.nume)}</a>`
      : `<a href="#${esc(m.sectiune)}">${esc(SN[m.sectiune] || 'Materiale')}</a>`;
    return `<div class="crumbs"><a href="#acasa">Acasă</a> / ${crumbs} / ${esc(m.titlu)}</div>
      <span class="eyebrow">${esc(m.tip)}</span>
      <h1>${esc(m.titlu)}</h1>
      ${m.rezumat ? `<p class="lead">${esc(m.rezumat)}</p>` : ''}
      <dl class="facts">
        <div><dt>Clasa</dt><dd>${esc(c ? c.nume : m.claseText || 'Toate clasele')}</dd></div>
        <div><dt>Modulul</dt><dd>${esc(mod ? mod.nume : m.modulText || SN[m.sectiune] || m.modul || '–')}</dd></div>
        <div><dt>Durata</dt><dd>${esc(m.durata)}</dd></div>
        <div class="wide"><dt>Competența vizată</dt><dd>${esc(m.competenta)}</dd></div>
      </dl>
      <div class="cols">
        <div>
          <section><h2>Obiective</h2><p class="note" style="margin-top:6px">La finalul activității, elevii vor putea:</p>${list(m.obiective)}</section>
          <section><h2>Desfășurare</h2>
            <ol class="steps">${(m.desfasurare || []).map(([t, d, x]) => `<li><b>${esc(t)}<span>${esc(d)}</span></b><p>${esc(x)}</p></li>`).join('')}</ol>
          </section>
        </div>
        <div>
          <aside class="box"><h3>Materiale necesare</h3>${list(m.necesare)}</aside>
          <aside class="box"><h3>Evaluare și reflecție</h3>${list(m.evaluare)}</aside>
          ${m.metode && m.metode.length ? `<aside class="box"><h3>Metode și organizare</h3>${list(m.metode)}</aside>` : ''}
          ${m.ces && m.ces.length ? `<aside class="box"><h3>Adaptări pentru elevii cu CES</h3>${list(m.ces)}</aside>` : ''}
          ${
            m.descarcari && m.descarcari.length
              ? `<aside class="box"><h3>Fișe de descărcat</h3><ul class="plain">${m.descarcari.map((f) => `<li><a href="${esc(f.fisier)}" download>${esc(f.titlu)}</a></li>`).join('')}</ul></aside>`
              : ''
          }
          ${m.sensibil ? `<div style="margin-top:16px">${help()}</div>` : ''}
        </div>
      </div>`;
  }

  function section(kind) {
    const res = S.resurse.filter((r) => r.sectiune === kind);
    const resList = res.length
      ? `<ul class="res" style="margin-top:12px">${res.map((r) => `<li><b>${esc(r.titlu)}</b><span class="chip">${esc(r.tema)}</span><em>${esc(r.fisier)}</em></li>`).join('')}</ul>`
      : '';
    const mats = S.materiale.filter((m) => m.sectiune === kind);
    const matList = mats.length
      ? `<div class="mats" style="margin-top:12px">${mats.map(matCard).join('')}</div>`
      : `<p class="empty" style="margin-top:12px">Încă nu există materiale în această secțiune.</p>`;
    const T = {
      profesori: [
        'Resurse pentru profesori',
        'Strategii de lucru, bănci de exerciții și repere pentru activitățile de consiliere și dirigenție.'
      ],
      parinti: [
        'Resurse pentru părinți',
        'Ghiduri de 1–2 pagini, cu sfaturi practice și informații despre unde se poate cere sprijin. Profesorii le pot trimite acasă sau folosi la ședințele cu părinții.'
      ],
      chestionare: [
        'Chestionare de autocunoaștere',
        'Instrumente de reflecție personală pentru elevi. Nu sunt teste psihologice și nu pun diagnostice: nu au scoruri „bune” sau „rele” și se discută doar dacă elevul dorește.'
      ]
    }[kind];
    return `<div class="crumbs"><a href="#acasa">Acasă</a> / ${esc(T[0])}</div>
      <h1>${esc(T[0])}</h1><p class="lead">${esc(T[1])}</p>
      <section><h2>Materiale</h2>${matList}</section>
      ${res.length ? `<section><h2>Din banca de resurse a proiectului</h2><p class="note" style="margin-top:6px">Fișierele se găsesc în dosarul proiectului; nu sunt publicate pe site.</p>${resList}</section>` : ''}
      ${kind !== 'profesori' ? `<section>${help()}</section>` : ''}`;
  }

  function career() {
    const mats = S.materiale.filter((m) => m.sectiune === 'cariera');
    const pe = (titlu, lead, k) => {
      const lista = mats.filter((m) => m.clasa === k);
      return `<section style="margin-top:32px"><h2>${titlu}</h2><p class="note" style="margin-top:6px">${lead}</p>
        ${lista.length ? `<div class="mats" style="margin-top:12px">${lista.map(matCard).join('')}</div>` : `<p class="empty" style="margin-top:12px">Încă nu există activități pentru această clasă.</p>`}</section>`;
    };
    const altele = mats.filter((m) => m.clasa !== '8' && m.clasa !== '12');
    return `<div class="crumbs"><a href="#acasa">Acasă</a> / Orientare în carieră</div>
      <span class="eyebrow">Clasele a VIII-a – a XII-a</span>
      <h1>Orientare în carieră</h1>
      <p class="lead">Activități pentru cele două momente de decizie: alegerea liceului, în clasa a VIII-a, și pașii de după liceu, în clasa a XII-a. Apoi trasee educaționale, admitere și piața muncii din România.</p>
      ${pe('Clasa a VIII-a: spre liceu', 'Autocunoaștere și primii pași spre alegerea liceului, înainte de Evaluarea Națională.', '8')}
      ${pe('Clasa a XII-a: după liceu', 'Competențe, dovezi și decizii pentru facultate, formare profesională sau piața muncii.', '12')}
      ${altele.length ? `<section><h2>Alte clase</h2><div class="mats" style="margin-top:12px">${altele.map(matCard).join('')}</div></section>` : ''}
      <p class="note" style="margin-top:24px">Vezi și modulele „Managementul carierei” de la fiecare clasă.</p>
      <section style="margin-top:40px"><h2>Surse oficiale și utile</h2>
        <p class="note" style="margin-top:6px">Calendarele, ofertele de locuri și mediile de admitere se schimbă în fiecare an școlar. Cele marcate „de verificat anual” se confirmă pe site-ul oficial înainte de a fi folosite cu elevii.</p>
        <div class="links" style="margin-top:12px">${S.cariera.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener"><b>${esc(l.titlu)}</b>${l.verifica ? '<span class="flag">de verificat anual</span>' : ''}<p>${esc(l.nota)}</p></a>`).join('')}</div>
      </section>`;
  }

  /* ---------- Intervenții: generator de plan ---------- */
  const IV = { form: null, plan: null, ctl: null, busy: false };

  const PUBLIC = ['Elev', 'Grup de elevi', 'Clasă de elevi', 'Părinte / părinți', 'Profesor / diriginte'];
  const TIPURI = [
    'Consiliere individuală',
    'Consiliere de grup',
    'Activitate cu clasa',
    'Consiliere pentru părinți',
    'Consultanță pentru profesori'
  ];
  const VARSTE = ['3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17'];
  const EXEMPLU = {
    public: 'Elev',
    tip: 'Consiliere individuală',
    sedinte: '4',
    varsta: '',
    clasa: '8',
    tema: 'Gestionarea anxietății înaintea Evaluării Naționale',
    situatie:
      'Elevul manifestă îngrijorare intensă înaintea lucrărilor și simulărilor, spune că „oricum o să iau notă mică”, doarme prost în săptămâna testelor și a lipsit la ultima simulare. Rezultatele de peste an sunt bune. Părinții sunt implicați și îngrijorați.'
  };

  function interventii() {
    const f = IV.form || {
      public: 'Elev',
      tip: 'Consiliere individuală',
      sedinte: '4',
      varsta: '',
      clasa: '',
      tema: '',
      situatie: ''
    };
    return `<div class="crumbs"><a href="#acasa">Acasă</a> / Intervenții</div>
      <span class="eyebrow">Instrument pentru profesori</span>
      <h1>Plan de intervenție</h1>
      <p class="lead">Descrieți pe scurt situația, iar aplicația propune un schelet de plan pe ședințe, ancorat în competențele din programă. Planul este un punct de plecare: îl completați voi, după cunoașterea elevului.</p>
      <div class="iv">
        <form id="ivForm" class="ivform" novalidate>
          <div class="fld"><label for="iv-public">Cui se adresează consilierea?</label><select id="iv-public">${opts(PUBLIC, f.public)}</select></div>
          <div class="row2">
            <div class="fld"><label for="iv-tip">Tipul activității</label><select id="iv-tip">${opts(TIPURI, f.tip)}</select></div>
            <div class="fld"><label for="iv-sedinte">Nr. ședințe</label><select id="iv-sedinte">${opts(['1', '2', '3', '4', '5', '6', '8', '10'], f.sedinte)}</select></div>
          </div>
          <div class="row-or">
            <div class="fld"><label for="iv-varsta">Vârsta</label><select id="iv-varsta">${opts(
              VARSTE.map((v) => [v, v + ' ani']),
              f.varsta,
              'Selectează vârsta'
            )}</select></div>
            <span class="or">SAU</span>
            <div class="fld"><label for="iv-clasa">Grupa / clasa</label><select id="iv-clasa">${opts(
              S.cicluri.flatMap((x) => x.clase).map((k) => [k, S.clase[k].nume]),
              f.clasa,
              'Selectează'
            )}</select></div>
          </div>
          <div class="fld"><label for="iv-tema">Temă generală</label><input id="iv-tema" maxlength="90" value="${esc(f.tema)}" placeholder="ex: Gestionarea anxietății înaintea evaluărilor"><span class="count" data-for="iv-tema">0/90</span></div>
          <div class="fld"><label for="iv-situatie">Descrie situația</label><textarea id="iv-situatie" maxlength="650" rows="5" placeholder="ex: Elevul manifestă îngrijorare intensă înaintea evaluărilor și tendința de a anticipa rezultate negative.">${esc(f.situatie)}</textarea><span class="count" data-for="iv-situatie">0/650</span></div>
          <p class="privacy">Nu scrieți nume, școala sau alte date care pot identifica elevul ori familia. Descrieți comportamente, nu diagnostice.</p>
          <p class="ivmsg" id="ivMsg" role="status" hidden></p>
          <div class="ivbtns">
            <button type="submit" class="btn" id="ivGo">Generează planul de intervenție</button>
            <button type="button" class="btn ghost" id="ivStop" hidden>Oprește</button>
            <button type="button" class="link" id="ivEx">Completează cu un exemplu</button>
          </div>
        </form>
        <div class="ivout" id="ivOut" aria-live="polite">${IV.plan ? planHTML(IV.plan) : emptyPlan()}</div>
      </div>
      <section>${help()}</section>`;
  }

  function emptyPlan() {
    return `<div class="ivempty">
      <h2>Ce conține planul</h2>
      <ul class="plain">
        <li>obiectivul general și obiectivele specifice, formulate observabil;</li>
        <li>competența din programă de care se leagă intervenția (pentru clasele V–X);</li>
        <li>fiecare ședință: scop, activități pas cu pas, materiale, reflecție;</li>
        <li>implicarea părinților și a profesorilor, indicatori de progres;</li>
        <li>adaptări pentru elevii cu CES și semnale care cer îndrumarea către un specialist.</li>
      </ul>
      <p class="note">Planul generat se salvează în baza de date a site-ului, fără date de identificare.</p>
    </div>`;
  }

  function planHTML(p) {
    const L = (a) =>
      Array.isArray(a) && a.length ? `<ul class="plain">${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
    return `<article class="plan">
      <span class="eyebrow">Plan de intervenție · propunere</span>
      <h2>${esc(p.titlu || 'Plan de intervenție')}</h2>
      ${p.rezumat ? `<p class="lead" style="font-size:1rem">${esc(p.rezumat)}</p>` : ''}
      ${p.prioritateSiguranta ? `<div class="help" style="margin-top:12px"><h3>Prioritate: siguranța</h3><p>${esc(p.prioritateSiguranta)}</p></div>` : ''}
      <dl class="facts">
        <div><dt>Destinatari</dt><dd>${esc(p.destinatari || '')}</dd></div>
        <div><dt>Format</dt><dd>${esc(p.format || '')}</dd></div>
        <div class="wide"><dt>Competența din programă</dt><dd>${esc(p.competenta || 'de confirmat în programă')}</dd></div>
        <div class="wide"><dt>Obiectiv general</dt><dd>${esc(p.obiectivGeneral || '')}</dd></div>
      </dl>
      <h3 style="margin-top:20px">Obiective specifice</h3>${L(p.obiectiveSpecifice)}
      <h3 style="margin-top:20px">Ședințele</h3>
      <ol class="sess">${(p.sedinte || [])
        .map(
          (s) => `<li>
        <div class="sh"><b>Ședința ${esc(s.nr)}: ${esc(s.titlu)}</b><span>${esc(s.durata || '')}</span></div>
        ${s.scop ? `<p><em>Scop:</em> ${esc(s.scop)}</p>` : ''}
        ${L(s.activitati)}
        ${s.materiale && s.materiale.length ? `<p class="note">Materiale: ${esc(s.materiale.join('; '))}</p>` : ''}
        ${s.reflectie ? `<p class="note">Reflecție / sarcină între ședințe: ${esc(s.reflectie)}</p>` : ''}
      </li>`
        )
        .join('')}</ol>
      <div class="pgrid">
        <aside class="box"><h3>Implicarea părinților</h3>${L(p.parinti)}</aside>
        <aside class="box"><h3>Colaborarea cu profesorii</h3>${L(p.profesori)}</aside>
        <aside class="box"><h3>Indicatori de progres</h3>${L(p.indicatori)}</aside>
        <aside class="box"><h3>Adaptări pentru elevii cu CES</h3>${L(p.ces)}</aside>
      </div>
      <aside class="box" style="margin-top:16px"><h3>Când se recomandă un specialist</h3>${L(p.semnaleSpecialist)}</aside>
      <div class="ivbtns" style="margin-top:18px">
        <button type="button" class="btn ghost" id="ivCopy">Copiază planul</button>
        <button type="button" class="btn ghost" id="ivSave">Salvează ca document Word</button>
        <span class="note" id="ivCopyMsg" role="status"></span>
      </div>
      <p class="note" style="margin-top:10px">Schelet generat automat. Verificați-o și adaptați-o; nu înlocuiește evaluarea și judecata profesională a consilierului.</p>
    </article>`;
  }

  function readForm() {
    const v = (id) => document.getElementById(id).value.trim();
    return {
      public: v('iv-public'),
      tip: v('iv-tip'),
      sedinte: v('iv-sedinte'),
      varsta: v('iv-varsta'),
      clasa: v('iv-clasa'),
      tema: v('iv-tema'),
      situatie: v('iv-situatie')
    };
  }

  function msg(t) {
    const m = document.getElementById('ivMsg');
    if (!m) return;
    m.textContent = t || '';
    m.hidden = !t;
  }

  function setBusy(b) {
    IV.busy = b;
    const go = document.getElementById('ivGo'),
      st = document.getElementById('ivStop');
    if (go) {
      go.disabled = b;
      go.textContent = b ? 'Se generează…' : 'Generează planul de intervenție';
    }
    if (st) st.hidden = !b;
  }

  async function generate(e) {
    e.preventDefault();
    const f = readForm();
    IV.form = f;
    const err = validateForm(f);
    if (err) return msg(err);
    msg('');
    const out = document.getElementById('ivOut');
    out.innerHTML = `<div class="ivempty"><h2>Se pregătește planul…</h2><div class="bar"><i></i></div></div>`;
    IV.ctl = new AbortController();
    setBusy(true);
    try {
      const r = await fetch('/api/interventii', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(f),
        signal: IV.ctl.signal
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw { message: body.error || 'Serverul nu a putut genera planul. Încercați din nou.' };
      if (!body.plan || !Array.isArray(body.plan.sedinte)) throw { message: 'Răspunsul nu a avut formatul așteptat.' };
      IV.plan = body.plan;
      if (location.hash === '#interventii') {
        out.innerHTML = planHTML(IV.plan);
        wirePlan();
        out.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } catch (err) {
      if (location.hash !== '#interventii') return;
      out.innerHTML = IV.plan ? planHTML(IV.plan) : emptyPlan();
      if (IV.plan) wirePlan();
      if (err && err.name !== 'AbortError') msg(err.message || 'A apărut o problemă de conexiune. Încercați din nou.');
    } finally {
      setBusy(false);
    }
  }

  async function wirePlan() {
    const cp = document.getElementById('ivCopy'),
      sv = document.getElementById('ivSave'),
      cm = document.getElementById('ivCopyMsg');
    if (cp)
      cp.onclick = async () => {
        try {
          await navigator.clipboard.writeText(planText(IV.plan));
          cm.textContent = 'Planul a fost copiat.';
        } catch {
          cm.textContent = 'Copierea nu e disponibilă aici; selectați textul planului manual.';
        }
      };
    if (sv && IV.plan) {
      sv.onclick = async () => {
        const body = planHTML(IV.plan).replace(/<div class="ivbtns"[\s\S]*?<\/div>/, '');
        const doc = `<html><head><meta charset="utf-8"><title>${esc(IV.plan.titlu || 'Plan de intervenție')}</title><style>body{font-family:Calibri,Arial,sans-serif;font-size:11pt;line-height:1.4} h2{font-size:16pt;color:#1F4E8C} h3{font-size:12pt;color:#1F4E8C;margin-top:14pt} dt{font-weight:bold;margin-top:6pt} .eyebrow{color:#D9661C;font-size:9pt;text-transform:uppercase}</style></head><body>${body}<p><b>Unde cer ajutor:</b> consilierul școlar, părinții, dirigintele; Telefonul Copilului 116 111; urgențe 112.</p></body></html>`;
        downloadBlob('Plan-de-interventie.doc', new Blob(['\ufeff' + doc], { type: 'application/msword' }));
      };
    }
  }

  function wireInterventii() {
    const form = document.getElementById('ivForm');
    if (!form) return;
    const upd = (id) => {
      const el = document.getElementById(id),
        c = form.querySelector(`.count[data-for="${id}"]`);
      c.textContent = `${el.value.length}/${el.maxLength}`;
    };
    ['iv-tema', 'iv-situatie'].forEach((id) => {
      document.getElementById(id).addEventListener('input', () => upd(id));
      upd(id);
    });
    const va = document.getElementById('iv-varsta'),
      cl = document.getElementById('iv-clasa');
    va.addEventListener('change', () => {
      if (va.value) cl.value = '';
    });
    cl.addEventListener('change', () => {
      if (cl.value) va.value = '';
    });
    form.addEventListener('submit', generate);
    form.addEventListener('input', () => {
      IV.form = readForm();
    });
    document.getElementById('ivStop').onclick = () => IV.ctl && IV.ctl.abort();
    document.getElementById('ivEx').onclick = () => {
      IV.form = { ...EXEMPLU };
      render(true);
    };
    setBusy(IV.busy);
    if (IV.plan) wirePlan();
  }

  function notFound() {
    return `<h1>Pagina nu există</h1><p class="lead">Linkul poate fi vechi. <a href="#acasa">Înapoi la pagina principală</a>.</p>`;
  }

  function render(keep) {
    const h = (location.hash || '#acasa').slice(1) || 'acasa';
    let html,
      cur = h;
    if (h === 'acasa') html = home();
    else if (S.cicluri.some((x) => x.id === h)) html = cycle(h);
    else if (h.startsWith('clasa-')) {
      const k = h.slice(6);
      html = grade(k);
      cur = S.clase[k] ? S.clase[k].ciclu : '';
    } else if (h.startsWith('m-')) {
      const m = S.materiale.find((x) => x.id === h.slice(2));
      html = material(h.slice(2));
      cur = m && S.clase[m.clasa] ? S.clase[m.clasa].ciclu : (m && m.sectiune) || '';
    } else if (['profesori', 'parinti', 'chestionare'].includes(h)) html = section(h);
    else if (h === 'cariera') html = career();
    else if (h === 'interventii') html = interventii();
    else html = notFound();
    app.innerHTML = html;
    document.getElementById('nav').innerHTML = NAV.map(
      ([id, t]) => `<a href="#${id}"${id === cur ? ' aria-current="page"' : ''}>${t}</a>`
    ).join('');
    if (h === 'interventii') wireInterventii();
    if (keep !== true) window.scrollTo(0, 0);
  }
  const FOOT = `Atelierul de Consiliere · materiale pentru educatoare, învățători și profesori · competențele sunt citate din programele școlare în vigoare · exemplele din activități sunt fictive.`;
  document.getElementById('foot').innerHTML = FOOT;

  async function boot() {
    app.innerHTML = `<div class="ivempty"><h2>Se încarcă materialele…</h2><div class="bar"><i></i></div></div>`;
    try {
      S = await loadSite();
    } catch {
      app.innerHTML = `<h1>Materialele nu au putut fi încărcate</h1><p class="lead">Serverul nu răspunde momentan. <a href="">Reîncărcați pagina</a> peste câteva momente.</p>`;
      return;
    }
    window.addEventListener('hashchange', () => render());
    render();
    try {
      const v = await (await fetch('/api/version')).json();
      document.getElementById('foot').innerHTML =
        `${FOOT}<br><span class="note">versiunea ${esc(v.version)} · build ${esc(v.build)} · mediu ${esc(v.color)}</span>`;
    } catch {
      /* versiunea e informativă */
    }
  }
  boot();
})();
