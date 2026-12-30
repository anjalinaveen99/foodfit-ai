# FoodFit AI — Personalized Food Label Intelligence

FoodFit AI is a cross-platform personalized packaged-food label education and decision-support application.

## Included in this build

- React Native + Expo + TypeScript frontend for web/mobile targets
- Register/login with JWT authentication
- Persistent user profile API
- Mandatory health-information consent before profile save
- Conditions, allergies, medications and restrictions
- Open Food Facts barcode lookup
- Deterministic verified-rule engine (initial conservative rule set)
- Four assessment labels supported by architecture
- Confidence, triggers, missing-data warnings and evidence metadata
- Persistent scan/assessment history
- SQLite zero-setup local mode and PostgreSQL production mode
- Docker Compose for PostgreSQL + FastAPI
- LinuxONE-ready containerized backend

## Medical-safety boundary

The language/AI layer must not invent medical rules. This starter deliberately implements only a small conservative rule set. Expand `backend/app/data/rules.json` only with reviewed authoritative evidence. The current rules demonstrate FDA-backed allergen/gluten matching. Diabetes and hypothyroidism are available as profile fields but no blanket restriction is invented for either condition.

## Screenshots

### Sign-in and guest access
![FoodFit AI sign-in and guest access](docs/screenshots/10.png)

### Personalized health profile
![FoodFit AI health conditions and allergy profile](docs/screenshots/1.png)

### Barcode lookup and product details
![FoodFit AI barcode lookup and product details](docs/screenshots/4.png)

### Assessment and missing-information handling
![FoodFit AI assessment showing an unavailable allergen detail](docs/screenshots/5.png)

### Product comparisons
![FoodFit AI alternative products to compare](docs/screenshots/7.png)

### FoodFit Buddy
![FoodFit Buddy answering a question about product alternatives](docs/screenshots/9.png)

## Quick start on Windows

### 1. Backend (zero-setup SQLite)

Open Command Prompt or PowerShell in `backend`:

```bat
py -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
set JWT_SECRET=replace-with-a-long-random-value
uvicorn app.main:app --reload
```

API: `http://localhost:8000`
Swagger: `http://localhost:8000/docs`

### 2. Frontend

Open another terminal in `frontend`:

```bat
npm install
copy .env.example .env
npx expo start
```

Press `w` for web.

### 3. Demo flow

1. Create account
2. Create profile
3. Select Soy allergy (for the clearest verified-rule demo)
4. Accept consent
5. Save profile
6. Enter barcode `3017620422003`
7. Find product
8. Analyze for My Profile
9. Review assessment/evidence
10. Open History from Home

## PostgreSQL mode

With Docker Desktop available:

```bat
docker compose up --build
```

This starts PostgreSQL and FastAPI. Run the frontend separately.

For LinuxONE, install Docker/Podman, use a strong secret and database password, restrict firewall ports, terminate TLS with a reverse proxy, and back up PostgreSQL regularly.

## AI integration seam

The deterministic assessment is produced in `backend/app/services/rules.py`. Add an approved LLM only *after* this step. Pass the structured assessment to the model and request a plain-language explanation constrained to the supplied facts/evidence. Never allow the model to create a new medical rule.

## Next production tasks

- Add refresh tokens / mature identity provider before public deployment
- Add email verification/password reset
- Replace permissive CORS with deployed frontend origins
- Add encrypted secrets management and HTTPS
- Expand verified rules with source review/version dates
- Add native barcode camera scanning
- Add alternatives retrieval/ranking
- Add AI explanation provider
- Add privacy notice/terms pages, withdrawal/deletion/export endpoints
- Add automated tests and migrations (Alembic)

## Team ownership

- Lakshmi Mounika Kondeti — architecture, verified rules, AI/assessment, integration
- Anjali Panchani — backend, authentication, database, APIs, deployment
- Yu Zana — React Native/Expo UI, barcode workflow, results/history, usability
