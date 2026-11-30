# Pipeline-urile CI/CD

Proiectul are două workflow-uri GitHub Actions, în `.github/workflows/`:

| Pipeline                  | Fișier   | Când pornește                            | Ce face                                                                                                                              |
| ------------------------- | -------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| 1. Continuous Integration | `ci.yml` | Pull Request spre `main` sau `release`   | lint frontend + backend, verificare Dockerfile și Compose, build imagini, teste unitare frontend + backend, comentariu pe PR la eșec |
| 2. Staging și Production  | `cd.yml` | merge sau commit pe `main` ori `release` | build imagini, etichetare cu numărul build-ului, push în AWS ECR, staging + teste de integrare și UI, aprobare manuală, Production   |

```
development ──PR──▶ main
     │               │
     │  Pipeline 1   │  Pipeline 2
     │  (ci.yml)     │  (cd.yml)
     ▼               ▼
  lint backend    build api + web
  lint frontend   push ECR  :<build>
  lint Docker     staging  ─▶ teste integrare (API) + teste UI (Playwright)
  build imagini   eticheta :staging
  teste backend   ⏸ aprobare manuală (mediul „production”)
  teste frontend  eticheta :production ─▶ verificare finală
  ─▶ CI result    (local: scripts/deploy.ps1)
```

## Pipeline 1: Continuous Integration (`ci.yml`)

| Job                          | Comenzi                                | Verifică                                                                                     |
| ---------------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------- |
| Lint backend                 | `npm run lint:backend`                 | ESLint + Prettier pe server, utilitare și teste                                              |
| Lint frontend                | `npm run lint:frontend`                | ESLint (`public/*.js`), Stylelint (CSS), html-validate (HTML), Prettier                      |
| Lint Dockerfiles and Compose | hadolint, `docker compose config`      | cele două Dockerfile-uri și `docker-compose.yml`                                             |
| Build images                 | `docker build --check`, `docker build` | imaginile api și web se construiesc și conțin fișierele necesare                             |
| Unit tests backend           | `npm run test:backend`                 | rutele API, generatorul de planuri, datele site-ului (fără MySQL)                            |
| Unit tests frontend          | `npm run test:frontend`                | funcțiile din `public/lib.js`, inclusiv că validarea din browser coincide cu cea din backend |
| **CI result**                | —                                      | rezultatul final; comentează pe PR ce job și ce pas au eșuat                                 |

Aceleași verificări rulează local cu `npm run lint` și `npm test`.

## Pipeline 2: Staging și Production (`cd.yml`)

1. **Build and push images to ECR**: `docker compose build api web`, apoi push cu eticheta = numărul rulării (`github.run_number`), unică pentru fiecare build.
2. **Deploy to Staging and test**: pornește aplicația din imaginile din ECR (MySQL + api + web), rulează `npm run test:integration` (API) și `npm run test:ui` (Playwright, desktop și telefon). Dacă trec, imaginile primesc eticheta `staging`. Raportul Playwright rămâne ca artefact al rulării.
3. **Deploy to Production (manual approval)**: jobul așteaptă aprobarea unui reviewer. După aprobare, aceeași imagine primește eticheta `production` (fără rebuild), apoi rulează verificarea finală: build-ul și mediul raportate de `/api/version`.

Staging și Production rulează pe runner-ul GitHub, cât durează testele. Pe calculatorul tău le pornești din aceleași imagini ECR cu `scripts/deploy.ps1` (cerința permite ca pașii 3 și 4 să fie făcuți manual când aplicația rulează local).

## Configurare (o singură dată)

### 1. AWS ECR

Cu Terraform (din `infrastructure/ecr`):

```powershell
cd infrastructure\ecr
terraform init
terraform plan -out ecr.tfplan
terraform apply ecr.tfplan
terraform output
```

Se creează repository-urile `atelier-consiliere-api` și `atelier-consiliere-web`, plus politica IAM `atelier-consiliere-ci-ecr`.

Sau fără Terraform, cu AWS CLI:

```powershell
aws ecr create-repository --repository-name atelier-consiliere-api --region eu-central-1
aws ecr create-repository --repository-name atelier-consiliere-web --region eu-central-1
```

Pentru GitHub Actions: un utilizator IAM cu politica `atelier-consiliere-ci-ecr` (sau `AmazonEC2ContainerRegistryPowerUser`) și o cheie de acces (Access key).

### 2. GitHub: secrete și variabile

_Settings → Secrets and variables → Actions_:

- **Secrets**: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`
- **Variables** (opțional): `AWS_REGION` (implicit `eu-central-1`)

### 3. GitHub: mediile staging și production

_Settings → Environments_:

- `staging`: fără reguli.
- `production`: bifează **Required reviewers** și adaugă-te ca reviewer. Lasă nebifat „Prevent self-review”, ca să poți aproba singur în demonstrație.

### 4. GitHub: PR-urile cu erori nu pot fi unite

_Settings → Branches → Add branch ruleset_ (sau _Add classic branch protection rule_) pentru `main` (și `release`):

- **Require a pull request before merging**
- **Require status checks to pass** → adaugă verificarea **CI result** (apare în listă după prima rulare a CI).

### 5. Calculatorul local (pentru `scripts/deploy.ps1`)

- AWS CLI: `winget install Amazon.AWSCLI`, apoi `aws configure` (aceeași cheie sau una cu drept de citire din ECR).
- Docker Desktop pornit.

```powershell
.\scripts\deploy.ps1 -Environment staging      # http://localhost:3001
.\scripts\deploy.ps1 -Environment production   # http://localhost:8080
.\scripts\deploy.ps1 -Environment production -Build 12   # revenire la un build anterior
.\scripts\deploy.ps1 -Environment staging -Down
```

## Demonstrația (cerința 5.2)

1. Pe `development`, schimbă ceva vizibil, de exemplu culoarea de fundal în `public/styles.css` (`--bg:#F5F7FB` → altă culoare), apoi `git commit` și `git push`.
2. Deschide un PR `development → main`. Pipeline 1 rulează; arată joburile verzi și verificarea **CI result**. (Pentru eșec: un PR cu o eroare de lint arată comentariul automat și butonul de merge blocat.)
3. **Merge**. Pipeline 2 pornește: build, push în ECR (arată imaginile cu eticheta build-ului în consola AWS), staging și teste.
4. Testare: raportul Playwright din rulare și/sau `.\scripts\deploy.ps1 -Environment staging` → http://localhost:3001 are fundalul nou.
5. Jobul Production așteaptă: **Review deployments → Approve**.
6. Verificare: `.\scripts\deploy.ps1 -Environment production` → http://localhost:8080 arată fundalul nou, iar subsolul afișează `build <număr> · mediu production`.
