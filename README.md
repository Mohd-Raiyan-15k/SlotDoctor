# ClinicCare

A clinic appointment booking app for patients and doctors. Patients search for doctors and book available slots; doctors manage appointments and schedules.

## Features

- Doctor search by name, specialty, and city, with profiles, reviews, and live availability
- Patient registration, booking, rescheduling, cancellation, and reviews
- Doctor dashboard, patient appointments, weekly hours, and days off
- Superuser-managed doctor accounts through Django Admin
- Optional symptom helper with a rules-based fallback
- Responsive React interface with light and dark themes

## Stack

- **Frontend:** React, Vite, Tailwind CSS
- **Backend:** Django REST Framework, SimpleJWT
- **Symptom helper:** FastAPI; Anthropic API is optional
- **Database:** SQLite by default, or MySQL

## Quick start with Docker

Requires Docker Desktop. From the project root:

~~~powershell
Copy-Item .env.example .env
docker compose up --build
~~~

Open the app at [http://localhost:5176](http://localhost:5176). Django Admin is at [http://localhost:8030/admin](http://localhost:8030/admin). Migrations and demo data are created when the backend starts.

## Run locally

Requires Python 3.10+ and Node.js 20+.

**Backend** (SQLite is used unless DB_ENGINE is set to mysql):

~~~powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item ..\.env.example ..\.env  # configure DB_* in the project-root .env for local MySQL
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
~~~

**Symptom helper** (optional; start in a separate terminal):

~~~powershell
cd triage_service
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn main:app --reload --port 8031
~~~

**Frontend** (start in another terminal):

~~~powershell
cd frontend
npm install
npm run dev
~~~

Open [http://localhost:5173](http://localhost:5173). Vite proxies API requests to Django on port 8000.

## MySQL

Create a database, then set the connection variables in the same terminal before running Django migrations:

~~~sql
CREATE DATABASE cliniccare CHARACTER SET utf8mb4;
~~~

~~~powershell
cd backend
$env:DB_ENGINE = "mysql"
$env:DB_NAME = "cliniccare"
$env:DB_USER = "root"
$env:DB_PASSWORD = "your-password"
$env:DB_HOST = "127.0.0.1"
$env:DB_PORT = "3306"
python manage.py migrate
~~~

Django keeps login credentials in its shared auth_user table. Doctor and patient profile details use separate core_doctorprofile and core_patientprofile tables; Django Admin provides separate **Doctor users** and **Patient users** lists.

## Accounts and routes

python manage.py seed_demo creates local demo accounts:

| Role | Username | Password | Sign-in |
|---|---|---|---|
| Patient | patient | demo12345 | /login |
| Doctor | dr.sharma | demo12345 | /doctor/login |
| Superuser | admin | admin12345 | /admin |

These credentials are for local development only. Change or remove them before deployment. In Django Admin, create doctor accounts under **Doctor users**.

## Configuration

Copy .env.example to .env for Docker. ANTHROPIC_API_KEY enables AI-powered symptom suggestions; without it, the helper uses local rules. If you change AI_SERVICE_KEY, use the same value for the backend and symptom helper. Set a strong SECRET_KEY before deployment.

## Deploy (Vercel + Render)

1. Push this project to a Git repository. In Vercel, import it and set the project root to `frontend`; use `npm run build` and output directory `dist`. Add `VITE_API_BASE=https://<your-render-api>.onrender.com/api` in Vercel project environment variables, then deploy. Vite exposes `VITE_` variables to the built frontend, so redeploy after changing this value.
2. In Render, create a Blueprint from the repository root; it reads `render.yaml` and creates the Django API and private symptom helper. Provide the MySQL connection values when prompted. Render does not provide a managed MySQL database, so use a reachable hosted MySQL database and allow Render to connect. Keep both Render services in the Singapore region.
3. Set `ALLOWED_HOSTS` to the API hostname (without `https://`) and `CORS_ALLOWED_ORIGINS` to your Vercel site origin (for example `https://cliniccare.vercel.app`). Keep `CORS_ALLOW_ALL_ORIGINS=false`. The Blueprint generates `SECRET_KEY` and a shared service key. Add `ANTHROPIC_API_KEY` in Render only if you want AI powered suggestions; rules based suggestions work without it.
4. After the first API deploy, create the Django superuser from the Render service Shell with `python manage.py createsuperuser`, then sign in at `https://<your-render-api>.onrender.com/admin/`.

The Vercel build setting is `VITE_API_BASE`; frontend requests go directly to Render. Do not put database credentials or AI keys in Vercel.

## Project layout

- frontend/ — React app
- backend/ — Django API and admin
- triage_service/ — FastAPI symptom helper
- docker-compose.yml — local multi-service setup
