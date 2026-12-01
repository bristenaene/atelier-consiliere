# ATELIERUL DE CONSILIERE

O aplicație Node.js și Express pentru materiale de consiliere psihopedagogică, de la grădiniță la clasa a XII-a. Are trei straturi: un frontend static servit de Nginx, un API Express și o bază de date MySQL.

## Funcționalități

- Materiale organizate pe cicluri, clase și module din programele școlare (lecții, fișe, activități, chestionare)
- Secțiuni pentru profesori, părinți, chestionare și orientare în carieră
- Generator de schelet pentru planuri de intervenție, salvate în MySQL
- Răspunsuri în format JSON
- Verificări de sănătate pentru Docker și pentru pipeline-urile CI/CD

## Cerințe

- Node.js 22
- npm
- Docker și Docker Compose (pentru rularea completă, cu MySQL și Nginx)

## Instalare

Clonați repository-ul:

```
git clone git@github.com:<utilizator>/atelier-consiliere.git
cd atelier-consiliere
```

Instalați dependențele:

```
npm install
```

## Rularea aplicației

Porniți serverul cu:

```
npm start
```

Când porniți Node direct, MySQL trebuie să ruleze deja, iar variabilele `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER` și `DB_PASSWORD` trebuie să indice spre el. Pentru configurarea completă locală, folosiți Docker Compose (mai jos).

API-ul rulează la:

```
http://localhost:3000
```

## Rularea cu Docker

### Docker Compose

Porniți serviciile cu:

```
docker compose up --build
```

Se pornesc trei servicii: baza de date MySQL (`db`), containerul API (`api`) și containerul web Nginx (`web`). MySQL este disponibil celorlalte servicii la `db:3306`, iar volumul `mysql-data` păstrează datele. Deschideți `http://localhost:3000` pentru site.

API-ul așteaptă health check-ul MySQL înainte să pornească, iar serviciul web așteaptă health check-ul API-ului. La pornire, API-ul creează tabelele și încarcă materialele din `data/site.json`. Operația poate rula de oricâte ori, fără duplicate.

Opriți serviciile cu `Ctrl+C` sau cu:

```
docker compose down
```

Pentru a șterge și volumul bazei de date (planurile de intervenție salvate se pierd):

```powershell
docker compose down -v
```

Variabile opționale pentru Compose:

| Variabilă     | Implicit | Rol                                                                             |
| ------------- | -------- | ------------------------------------------------------------------------------- |
| `TAG`         | `latest` | eticheta imaginilor (numărul build-ului în GitHub Actions)                      |
| `REGISTRY`    | gol      | registry-ul imaginilor, de exemplu `<cont>.dkr.ecr.eu-central-1.amazonaws.com/` |
| `WEB_PORT`    | `3000`   | portul de pe calculator pentru site                                             |
| `APP_COLOR`   | `local`  | numele mediului: `staging` sau `production`                                     |
| `APP_VERSION` | `1.0.0`  | versiunea afișată în subsolul site-ului                                         |

Exemplu: `TAG=15 APP_COLOR=staging WEB_PORT=3001 docker compose -p atelier-staging up -d`

### Rularea testelor

Instalați dependențele blocate și rulați analiza statică și testele unitare:

```powershell
npm ci
npm run lint        # lint:backend + lint:frontend
npm test            # test:backend + test:frontend
```

| Comandă                 | Ce verifică                                                                            |
| ----------------------- | -------------------------------------------------------------------------------------- |
| `npm run lint:backend`  | ESLint și Prettier pentru server, utilitare și teste                                   |
| `npm run lint:frontend` | ESLint pentru `public/*.js`, Stylelint pentru CSS, html-validate pentru HTML, Prettier |
| `npm run test:backend`  | rutele API, generatorul de planuri, formatarea datei, integritatea `data/site.json`    |
| `npm run test:frontend` | funcțiile din `public/lib.js` (escapare HTML, validarea formularului, textul planului) |
| `npm run format`        | formatează automat tot codul cu Prettier                                               |

Testele unitare folosesc runner-ul inclus în Node și o bază de date falsă, deci nu au nevoie de MySQL.

Testele de integrare (API) și testele UI (Playwright) rulează pe un mediu pornit (local, staging sau production):

```powershell
$env:BASE_URL="http://localhost:3000"; npm run test:integration
$env:PLAYWRIGHT_CHANNEL="chrome"; npm run test:ui
```

Cu `PLAYWRIGHT_CHANNEL=chrome` testele UI folosesc Chrome-ul instalat; altfel rulați o dată `npx playwright install chromium`.

### Verificarea Dockerfile-urilor și a Compose

Aceleași verificări se pot rula local, când Docker este pornit:

```powershell
hadolint Dockerfile
hadolint frontend\Dockerfile
docker compose config
docker build --check -t atelier-consiliere-api:check .
docker build --check -t atelier-consiliere-web:check -f frontend\Dockerfile .
```

## CI/CD

Două workflow-uri GitHub Actions (`.github/workflows/`):

- **CI** (`ci.yml`): la fiecare Pull Request spre `main` sau `release`, lint frontend și backend, build-ul imaginilor și testele unitare; la eșec comentează pe PR și blochează merge-ul.
- **CD** (`cd.yml`): la fiecare merge pe `main` sau `release`, build și push în AWS ECR cu numărul build-ului, staging cu teste de integrare și UI, apoi Production după aprobare manuală.

Configurarea (AWS, secrete, medii, reguli de branch) și pașii demonstrației: [docs/PIPELINES.md](docs/PIPELINES.md).

Mediile locale din imaginile din ECR: `.\scripts\deploy.ps1 -Environment staging` (port 3001) sau `-Environment production` (port 8080).

## Endpoint-uri API

### GET /api

Informații despre aplicație și lista endpoint-urilor.

### GET /api/site

Toate datele site-ului: cicluri, clase (cu modulele și competențele din programă), materiale, resurse și surse pentru orientare în carieră.

### GET /api/materiale

Lista materialelor. Cu `?clasa=5` întoarce doar materialele unei clase.

### GET /api/materiale/:id

Un material. Răspunde cu `404` dacă nu există.

### GET /api/clase

Clasele, cu modulele și competențele lor.

### POST /api/interventii

Generează și salvează un schelet de plan de intervenție.

Exemplu de cerere:

```
{
    "public": "Elev",
    "tip": "Consiliere individuală",
    "sedinte": "4",
    "varsta": "",
    "clasa": "8",
    "tema": "Gestionarea anxietății înaintea evaluărilor",
    "situatie": "Elevul manifestă îngrijorare intensă înaintea lucrărilor și doarme prost în săptămâna testelor."
}
```

Exemplu de răspuns (`201`):

```
{
    "id": 12,
    "plan": { "titlu": "Plan de intervenție: …", "sedinte": [ … ], … },
    "timestamp": "2026-11-03 19:40:12"
}
```

O cerere incompletă primește `400` cu mesajul de eroare. Dacă descrierea conține semnale de risc, planul include pașii de siguranță (consilierul școlar, conducerea școlii, 116 111, 112).

### GET /api/interventii/:id

Un plan salvat.

### GET /api/version

```
{ "version": "1.0.0", "build": "15", "color": "production" }
```

Arată ce mediu răspunde. Aceleași informații apar și în subsolul site-ului.

### Endpoint-uri de sănătate

- `GET /health/live` arată dacă procesul Node.js rulează.
- `GET /health/ready` arată dacă API-ul se poate conecta la MySQL (`503` dacă nu poate).

## Configurarea MySQL

API-ul păstrează conținutul site-ului în tabelele `cicluri`, `competente_generale`, `clase`, `materiale`, `resurse`, `cariera` și `meta`, iar planurile generate în `interventii`. Conexiunea se configurează cu aceste variabile de mediu:

```text
DB_HOST (implicit: 127.0.0.1)
DB_PORT (implicit: 3306)
DB_NAME (implicit: atelier)
DB_USER (implicit: atelier_app)
DB_PASSWORD (implicit: atelier_password)
```

Docker Compose transmite aceleași valori API-ului și inițializează serviciul MySQL local cu aceleași date de autentificare. Parolele din `docker-compose.yml` sunt doar pentru dezvoltare și pentru mediile de test pornite de pipeline.

## Adăugarea unui material nou

Materialele sunt în `data/site.json`, în lista `materiale`. Adăugați un obiect nou, faceți commit pe `development` și deschideți un Pull Request spre `main`. Testul `test/site-data.test.js` oprește build-ul dacă materialul nu are câmpurile obligatorii sau trimite la o clasă ori un modul inexistent. La următoarea pornire, API-ul actualizează baza de date.

## Structura

```
atelier-consiliere/
├── index.js              pornește serverul (port 3000)
├── routes.js             rutele Express (createApp)
├── db.js                 conexiunea MySQL, schema, încărcarea conținutului
├── utils/                plan.js (planuri de intervenție), date.js
├── data/site.json        conținutul site-ului
├── public/               frontend: index.html, lib.js, app.js, styles.css
├── frontend/             Dockerfile și nginx.conf pentru containerul web
├── test/backend/         teste unitare backend (fără MySQL)
├── test/frontend/        teste unitare frontend
├── integration/          teste de integrare pe un mediu pornit
├── ui-tests/             teste UI Playwright pe un mediu pornit
├── .github/workflows/    ci.yml (Pipeline 1) și cd.yml (Pipeline 2)
├── infrastructure/ecr/   Terraform pentru repository-urile AWS ECR
├── scripts/              deploy.ps1 / deploy.sh: staging și production local din ECR
├── docs/PIPELINES.md     configurarea și demonstrația pipeline-urilor
├── Dockerfile            imaginea API
└── docker-compose.yml    db + api + web
```

## Tehnologii

- Node.js
- Express.js
- JavaScript ES Modules
- MySQL 8.4
- Nginx
- Docker și Docker Compose
- GitHub Actions, AWS ECR, Terraform
- ESLint, Prettier, Stylelint, html-validate, Playwright
