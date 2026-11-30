/* Funcții pure ale frontend-ului, fără acces la DOM sau la rețea.
 * În browser sunt disponibile ca window.AtelierLib (fișierul se încarcă înainte de app.js);
 * în Node sunt exportate cu module.exports, ca testele unitare din test/frontend să le poată verifica. */
(function (root, factory) {
  const lib = factory();
  if (typeof module === 'object' && module.exports) module.exports = lib;
  else root.AtelierLib = lib;
})(typeof self !== 'undefined' ? self : this, function () {
  /* Escapează textul înainte să fie pus în HTML. */
  const esc = (s) =>
    String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  /* Aceleași reguli ca în backend (utils/plan.js), ca mesajul să apară imediat. */
  function validateForm(f) {
    if (!f.varsta && !f.clasa) return 'Alegeți vârsta sau clasa.';
    if ((f.tema || '').length < 3) return 'Completați tema generală.';
    if ((f.situatie || '').length < 20) return 'Descrieți situația în cel puțin o propoziție.';
    return '';
  }

  /* Opțiunile unui <select>; elementele pot fi "text" sau [valoare, text]. */
  function opts(list, val, ph) {
    return (
      (ph ? `<option value="">${ph}</option>` : '') +
      list
        .map((v) => {
          const [k, t] = Array.isArray(v) ? v : [v, v];
          return `<option value="${esc(k)}"${String(k) === String(val) ? ' selected' : ''}>${esc(t)}</option>`;
        })
        .join('')
    );
  }

  /* "1 material" / "3 materiale" */
  const countLabel = (n) => `${n} ${n === 1 ? 'material' : 'materiale'}`;

  /* Varianta text a unui plan de intervenție (pentru „Copiază planul”). */
  function planText(p) {
    const L = (t, a) => (Array.isArray(a) && a.length ? `\n${t}\n` + a.map((x) => '- ' + x).join('\n') + '\n' : '');
    let s = `${p.titlu || 'Plan de intervenție'}\n\n${p.rezumat || ''}\n`;
    if (p.prioritateSiguranta) s += `\nPRIORITATE: SIGURANȚA\n${p.prioritateSiguranta}\n`;
    s += `\nDestinatari: ${p.destinatari || ''}\nFormat: ${p.format || ''}\nCompetența din programă: ${p.competenta || 'de confirmat'}\nObiectiv general: ${p.obiectivGeneral || ''}\n`;
    s += L('Obiective specifice', p.obiectiveSpecifice);
    (p.sedinte || []).forEach((x) => {
      s +=
        `\nȘedința ${x.nr}: ${x.titlu} (${x.durata || ''})\nScop: ${x.scop || ''}\n` +
        (x.activitati || []).map((a) => '- ' + a).join('\n') +
        (x.materiale && x.materiale.length ? `\nMateriale: ${x.materiale.join('; ')}` : '') +
        (x.reflectie ? `\nReflecție: ${x.reflectie}` : '') +
        '\n';
    });
    s +=
      L('Implicarea părinților', p.parinti) +
      L('Colaborarea cu profesorii', p.profesori) +
      L('Indicatori de progres', p.indicatori) +
      L('Adaptări pentru elevii cu CES', p.ces) +
      L('Când se recomandă un specialist', p.semnaleSpecialist);
    s += `\nUnde cer ajutor: consilierul școlar, părinții, dirigintele; Telefonul Copilului 116 111; urgențe 112.\n`;
    return s;
  }

  return { esc, validateForm, opts, countLabel, planText };
});
