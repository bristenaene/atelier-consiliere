// Generatorul de schelet pentru planul de intervenție.
// Funcții pure (fără bază de date), ca să poată fi testate unitar.
// Planul e un punct de plecare: profesorul îl completează după cunoașterea elevului.

export const PUBLIC = ['Elev', 'Grup de elevi', 'Clasă de elevi', 'Părinte / părinți', 'Profesor / diriginte'];
export const TIPURI = [
    'Consiliere individuală',
    'Consiliere de grup',
    'Activitate cu clasa',
    'Consiliere pentru părinți',
    'Consultanță pentru profesori'
];
export const SEDINTE = [1, 2, 3, 4, 5, 6, 8, 10];
export const VARSTE = Array.from({ length: 15 }, (_, i) => String(i + 3)); // 3–17 ani

// Cuvinte-cheie (fără diacritice) care orientează alegerea domeniului din programă.
const DOMENII_CHEIE = {
    emo: [
        'emot',
        'furi',
        'anxiet',
        'stres',
        'trist',
        'frica',
        'teama',
        'conflict',
        'coleg',
        'prieten',
        'bullying',
        'agresiv',
        'timid',
        'izol',
        'relati',
        'comunic'
    ],
    inv: [
        'invat',
        'scoal',
        'note',
        'nota',
        'teme',
        'motiva',
        'atenti',
        'concentr',
        'evaluar',
        'examen',
        'test',
        'absent',
        'lectur'
    ],
    car: ['carier', 'meser', 'ocupat', 'liceu', 'facultat', 'profes', 'admiter', 'orientar', 'viitor', 'decizi'],
    auto: ['sine', 'stima', 'increder', 'autocunoast', 'sanat', 'somn', 'aliment', 'sport', 'ecran', 'telefon', 'joc']
};

// Semnale care cer prioritizarea siguranței (fără a pune vreun diagnostic).
const RISC_CHEIE = [
    'autovatam',
    'se taie',
    'sinucid',
    'moarte',
    'abuz',
    'batut',
    'bate ',
    'lovit',
    'violent',
    'neglij',
    'drog',
    'alcool',
    'substant',
    'fug de acasa',
    'fuga de acasa',
    'amenint',
    'pericol',
    'agresiune sexual'
];

export const TEXT_SIGURANTA =
    'Situația descrisă poate indica un risc pentru siguranța elevului. Înainte de orice ' +
    'activitate: anunțați consilierul școlar și conducerea școlii conform procedurii unității; ' +
    'informați părinții doar dacă acest lucru nu pune copilul în pericol; la nevoie, contactați ' +
    'DGASPC sau Telefonul Copilului (116 111); în caz de pericol imediat, sunați la 112.';

// „Învățare” → „invatare”: litere mici, fără diacritice (ș, ț, ă, â, î).
export function normalize(text) {
    return String(text ?? '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '');
}

export class ValidationError extends Error {}

export function validateRequest(data, claseValide) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
        throw new ValidationError('Cererea trebuie să fie un obiect JSON.');
    }
    const f = {};
    for (const k of ['public', 'tip', 'sedinte', 'varsta', 'clasa', 'tema', 'situatie']) {
        f[k] = String(data[k] ?? '').trim();
    }
    if (!PUBLIC.includes(f.public)) throw new ValidationError('Alegeți cui se adresează consilierea.');
    if (!TIPURI.includes(f.tip)) throw new ValidationError('Alegeți tipul activității.');
    if (!/^\d+$/.test(f.sedinte) || !SEDINTE.includes(Number(f.sedinte))) {
        throw new ValidationError('Alegeți numărul de ședințe.');
    }
    if (!f.varsta && !f.clasa) throw new ValidationError('Alegeți vârsta sau clasa.');
    if (f.clasa && !claseValide.has(f.clasa)) throw new ValidationError('Clasa aleasă nu există.');
    if (f.varsta && !VARSTE.includes(f.varsta)) throw new ValidationError('Vârsta aleasă nu este validă.');
    if (f.tema.length < 3 || f.tema.length > 90) {
        throw new ValidationError('Completați tema generală (3–90 de caractere).');
    }
    if (f.situatie.length < 20 || f.situatie.length > 650) {
        throw new ValidationError('Descrieți situația în 20–650 de caractere.');
    }
    return f;
}

export function detectRisk(text) {
    const t = normalize(text);
    return RISC_CHEIE.some((k) => t.includes(k));
}

const countOccurrences = (text, word) => text.split(word).length - 1;

// Alege modulul clasei care se potrivește cel mai bine cu tema și situația.
export function pickModule(clasa, text) {
    if (!clasa || !Array.isArray(clasa.module) || !clasa.module.length) return null;
    const t = normalize(text);
    const score = (m) => (DOMENII_CHEIE[m.id] ?? []).reduce((s, k) => s + countOccurrences(t, k), 0);
    let best = clasa.module[0];
    for (const m of clasa.module) if (score(m) > score(best)) best = m;
    if (score(best) === 0) {
        // fără potrivire: preferăm dezvoltarea emoțională și socială, apoi primul modul
        best = clasa.module.find((m) => m.id === 'emo') ?? clasa.module[0];
    }
    return best;
}

export function competentaText(clasa, modul) {
    if (!clasa) return 'de confirmat în programă, după clasa elevului';
    if (clasa.ciclu === 'prescolar') {
        return modul ? `Domeniul de dezvoltare: ${modul.nume}` : 'de confirmat în curriculum';
    }
    if (modul?.competente?.length) {
        const [cod, text] = modul.competente[0];
        return `${cod}. ${text}`;
    }
    if (modul) return `${modul.nume} (competență de confirmat în programa opționalului)`;
    return 'de confirmat în programă';
}

export function durataSedinta(clasa, varsta) {
    let ciclu = clasa?.ciclu;
    if (!ciclu && varsta) {
        const v = Number(varsta);
        ciclu = v <= 6 ? 'prescolar' : v <= 10 ? 'primar' : 'gimnaziu';
    }
    return { prescolar: '20 min', primar: '35 min' }[ciclu] ?? '50 min';
}

function sedinta(nr, total, tema, durata, grup) {
    const anonim = grup ? ' (personaje fictive, fără dezvăluiri personale în fața grupului)' : '';
    if (nr === 1) {
        return {
            nr,
            titlu: 'Cunoaștere și stabilirea obiectivelor',
            durata,
            scop: 'Construirea relației de încredere și clarificarea așteptărilor.',
            activitati: [
                'Joc de cunoaștere scurt, potrivit vârstei.',
                'Stabilirea împreună a regulilor de lucru și a confidențialității (cu limitele ei).',
                `Discuție despre tema „${tema}”${anonim}.`,
                'Formularea a 1–2 obiective personale, în cuvintele participanților.'
            ],
            materiale: ['Foi colorate', 'Markere'],
            reflectie: 'Ce aș vrea să fie diferit la finalul întâlnirilor?'
        };
    }
    if (nr === total) {
        return {
            nr,
            titlu: 'Evaluare și încheiere',
            durata,
            scop: 'Recunoașterea progresului și planul pentru perioada următoare.',
            activitati: [
                'Revizuirea obiectivelor din prima ședință.',
                'Exercițiu „Ce iau cu mine”: strategiile care au funcționat.',
                'Plan simplu pentru situațiile dificile care pot apărea.',
                'Feedback despre întâlniri și încheiere pozitivă.'
            ],
            materiale: ['Fișa de obiective din prima ședință'],
            reflectie: 'Pe cine pot cere ajutor dacă situația revine?'
        };
    }
    return {
        nr,
        titlu: `Explorare și exersare (${nr - 1})`,
        durata,
        scop: 'Înțelegerea situației și exersarea unor strategii noi.',
        activitati: [
            'Revenire asupra sarcinii de la ședința anterioară.',
            `Studiu de caz cu personaj fictiv, legat de temă${anonim}.`,
            'Exersarea unei strategii prin joc de rol sau fișă de lucru.',
            'Alegerea unei mici sarcini de încercat până la ședința următoare.'
        ],
        materiale: ['Fișă de lucru adaptată temei', 'Cartonașe cu situații'],
        reflectie: 'Ce strategie încerc săptămâna aceasta?'
    };
}

export function buildPlan(f, clasa) {
    const n = Number(f.sedinte);
    const text = `${f.tema} ${f.situatie}`;
    const modul = pickModule(clasa, text);
    const durata = durataSedinta(clasa, f.varsta);
    const grup = f.public === 'Grup de elevi' || f.public === 'Clasă de elevi';
    const cine = clasa ? clasa.nume : `${f.varsta} ani`;
    return {
        titlu: `Plan de intervenție: ${f.tema}`,
        rezumat:
            `Schelet de plan pentru ${f.public.toLowerCase()} (${cine}), în ${n} ` +
            `${n === 1 ? 'ședință' : 'ședințe'}. Completați activitățile după cunoașterea situației.`,
        prioritateSiguranta: detectRisk(text) ? TEXT_SIGURANTA : '',
        destinatari: `${f.public} · ${cine}`,
        format: `${n} × ${durata}, ${f.tip.toLowerCase()}, săptămânal`,
        competenta: competentaText(clasa, modul),
        obiectivGeneral: `Dezvoltarea resurselor personale legate de tema „${f.tema}”.`,
        obiectiveSpecifice: [
            'să numească cel puțin două situații în care apare dificultatea;',
            'să identifice emoțiile și gândurile asociate acestor situații;',
            'să exerseze cel puțin o strategie nouă în timpul ședințelor;',
            'să aplice strategia aleasă într-o situație reală și să o discute.'
        ],
        sedinte: Array.from({ length: n }, (_, i) => sedinta(i + 1, n, f.tema, durata, grup)),
        parinti: [
            'Întâlnire scurtă de informare despre obiectivele planului.',
            'Sugestii simple de sprijin acasă, fără costuri pentru familie.'
        ],
        profesori: [
            'Informarea dirigintelui despre obiective, cu acordul celor implicați.',
            'Observarea comportamentelor-țintă la clasă, pe o fișă scurtă.'
        ],
        indicatori: [
            'Frecvența situațiilor dificile raportate de elev / profesori.',
            'Utilizarea strategiei exersate, observată sau relatată.',
            'Autoevaluarea pe o scală de la 1 la 10, la început și la final.'
        ],
        ces: ['Instrucțiuni scurte, cu suport vizual.', 'Timp suplimentar și sarcini împărțite în pași mici.'],
        semnaleSpecialist: [
            'Dificultățile se accentuează sau nu se ameliorează după intervenție.',
            'Apar semne de risc pentru siguranța elevului sau a altora.',
            'Funcționarea zilnică (somn, alimentație, frecvență la școală) este afectată.'
        ],
        sursa: 'schelet generat de aplicație'
    };
}
