# ClinicCare

ClinicCare is a doctor discovery and appointment booking app. Patients can find doctors, view availability, book visits, and manage appointments. Doctors can manage their profile, working hours, and patient appointments.

## Features

- Search doctors by name, specialty, and city
- View doctor profiles, availability, ratings, and patient reviews
- Register and sign in as a patient; sign in separately as a doctor
- Book, reschedule, and cancel appointments
- Doctor dashboard, weekly schedules, days off, and visit notes
- Optional symptom helper with rules-based suggestions; Anthropic-powered suggestions are optional
- Responsive interface with light and dark themes
- Django Admin for superuser-managed accounts and records

The symptom helper suggests a type of doctor to consider. It does not diagnose or replace medical advice.

## Tech stack

- Frontend: React, Vite, Tailwind CSS
- API and admin: Django, Django REST Framework, SimpleJWT
- Symptom helper: FastAPI; Anthropic API is optional
- Database: SQLite by default; MySQL is also supported
- Containers: Docker Compose for local development

## Project structure

~~~text
frontend/           React and Vite app
backend/            Django API and admin
triage_service/     FastAPI symptom helper
docker-compose.yml  Local multi-service setup
~~~

## Run locally

### Option 1: Docker Compose

Requires Docker Desktop. From the repository root:

~~~powershell
Copy-Item .env.example .env
docker compose up --build
~~~

Open the app at http://localhost:5176. The Django API is available on port 8030, Django Admin at http://localhost:8030/admin, and the optional symptom helper at port 8031. Compose starts MySQL, runs migrations, and adds local demo data.

The example environment values are for local development only.

### Option 2: Run each service

Requirements: Python 3.10+ and Node.js 20+.

#### Django API

~~~powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
~~~

By default, Django uses a local SQLite database. If a project-root .env file is present, Django loads its values. Set DB_ENGINE=sqlite for local SQLite use, or configure DB_ENGINE=mysql and the DB_* variables for MySQL.

To add sample accounts and appointments to a local database, run:

~~~powershell
python manage.py seed_demo
~~~

This command resets passwords for its demo accounts. Use it only with local development data.

#### Symptom helper (optional)

In a separate terminal:

~~~powershell
cd triage_service
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --port 8031
~~~

Without an Anthropic API key, the helper uses local rules. Set ANTHROPIC_API_KEY to enable Anthropic suggestions. Keep AI_SERVICE_KEY the same for Django and the helper.

#### Frontend

In another terminal:

~~~powershell
cd frontend
npm install
npm run dev
~~~

Open http://localhost:5173. Vite proxies API requests to Django on port 8000. Set VITE_API_TARGET to change the local proxy target.

## Environment variables

Copy .env.example to .env for Docker Compose. For manual local development, configure the variables you need in the project-root .env or your shell. Keep passwords and API keys out of version control.

| Variable | Used by | Purpose |
| --- | --- | --- |
| SECRET_KEY | Django | Django signing key; use a private value outside local development |
| DEBUG | Django | Enables or disables Django debug mode |
| DB_ENGINE | Django | Set to mysql to use MySQL; otherwise Django uses SQLite |
| DB_NAME, DB_USER, DB_PASSWORD, DB_HOST, DB_PORT | Django | MySQL connection settings |
| AI_SERVICE_KEY | Django and helper | Shared key for API-to-helper requests |
| AI_SERVICE_HOSTPORT or AI_SERVICE_URL | Django | Symptom helper address |
| ANTHROPIC_API_KEY, AI_MODEL | Helper | Optional Anthropic integration and model name |
| VITE_API_TARGET | Local Vite server | Local Django proxy target |


## Local demo accounts

The optional seed_demo command creates these development-only accounts:

| Role | Username | Password |
| --- | --- | --- |
| Patient | patient | demo12345 |
| Doctor | dr.sharma | demo12345 |
| Superuser | admin | admin12345 |

These are development-only credentials. Change or delete them before sharing the app publicly.

## License

See [LICENSE](LICENSE).
