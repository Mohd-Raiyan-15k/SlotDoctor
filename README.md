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
- Database: SQLite for local development or MySQL for deployment
- Containers: Docker Compose for local development

## Project structure

~~~text
frontend/           React and Vite app; Vercel project root
backend/            Django API and admin; Render web service
triage_service/     FastAPI symptom helper; Render private service
render.yaml         Render Blueprint for the API and symptom helper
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

The example environment values are for local development only. Replace them before using these services publicly.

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

This command resets passwords for its demo accounts. Do not run it against a production database.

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

Copy .env.example to .env for Docker Compose. For manual local development, configure the variables you need in the project-root .env or your shell. Never commit .env files or put server secrets in Vercel variables.

| Variable | Used by | Purpose |
| --- | --- | --- |
| SECRET_KEY | Django | Django signing key; use a strong private value outside local development |
| DEBUG | Django | Set to 0 in production |
| ALLOWED_HOSTS | Django | Comma-separated hostnames, without scheme |
| DB_ENGINE | Django | Set to mysql to use MySQL; otherwise Django uses SQLite |
| DB_NAME, DB_USER, DB_PASSWORD, DB_HOST, DB_PORT | Django | MySQL connection settings |
| CORS_ALLOWED_ORIGINS | Django | Comma-separated frontend origins, including https:// |
| CORS_ALLOW_ALL_ORIGINS | Django | Keep false in production |
| AI_SERVICE_KEY | Django and helper | Shared key for API-to-helper requests |
| AI_SERVICE_HOSTPORT or AI_SERVICE_URL | Django | Symptom helper address |
| ANTHROPIC_API_KEY, AI_MODEL | Helper | Optional Anthropic integration and model name |
| VITE_API_BASE | Vercel frontend build | Public API base URL, including /api |
| VITE_API_TARGET | Local Vite server | Local Django proxy target; not used in production build |

Only variables prefixed with VITE_ are embedded in the frontend build. Never put database passwords, Django secrets, or Anthropic keys in Vercel environment variables.

## Deploy with Vercel and Render

The repository includes a Vercel rewrite for client-side routes and a Render Blueprint for the Django API and private symptom helper. Deploy the frontend and backend as separate services.

### 1. Push to GitHub

Create a GitHub repository and push this project. Check that .env files, virtual environments, SQLite databases, and node_modules are not included. The provided .gitignore excludes these local files; .env.example is safe to commit as a template.

### 2. Deploy the API and symptom helper on Render

1. Create a new Blueprint in Render from the repository and select its root so Render can read render.yaml.
2. The Blueprint creates cliniccare-api and cliniccare-triage in Singapore. The API Docker image runs migrations at startup.
3. Configure the API variables requested by the Blueprint:
   - DB_NAME, DB_USER, DB_PASSWORD, DB_HOST, and DB_PORT for a reachable MySQL database.
   - ALLOWED_HOSTS with the API hostname only, such as cliniccare-api.onrender.com.
   - CORS_ALLOWED_ORIGINS with the Vercel site origin, such as https://cliniccare.vercel.app.
4. The Blueprint generates SECRET_KEY and a shared AI_SERVICE_KEY. Keep CORS_ALLOW_ALL_ORIGINS set to false.
5. ANTHROPIC_API_KEY is optional. If blank, symptom suggestions use local rules.
6. After the first successful deploy, open the API service Shell and create an administrator with python manage.py createsuperuser. Django Admin is at https://<your-api-host>/admin/.

The Blueprint does not create a MySQL database. Use an external MySQL provider, or deploy and maintain a MySQL service with persistent storage. Render's managed relational database is PostgreSQL, and this project is configured for SQLite or MySQL. For production, use a persistent database rather than SQLite. Ensure MySQL accepts connections from your Render service and keep credentials in Render environment variables.

### 3. Deploy the frontend on Vercel

1. Import the GitHub repository into Vercel.
2. Set the project root directory to frontend.
3. Use npm run build and dist as the output directory. Vercel detects Vite automatically in most cases.
4. Add VITE_API_BASE as a Vercel environment variable. Set it to https://<your-api-host>/api, for example https://cliniccare-api.onrender.com/api.
5. Deploy or redeploy after setting or changing this value. Vite embeds it during the build.

The Vercel project only needs the public API URL. Keep database credentials, SECRET_KEY, AI_SERVICE_KEY, and ANTHROPIC_API_KEY on Render.

### 4. Check the deployment

- Open the Vercel site and navigate to the doctor list and a doctor profile. Refresh a nested page to confirm SPA routing works.
- Open https://<your-api-host>/api/doctors/ to check the public doctors endpoint.
- Sign in to /admin/ with the superuser created on Render.

For current platform details, see [Vercel's Vite guide](https://vercel.com/docs/frameworks/frontend/vite), [Render Blueprints](https://render.com/docs/blueprint-spec), and [Render's MySQL guide](https://render.com/docs/deploy-mysql).

## Local demo accounts

The optional seed_demo command creates these development-only accounts:

| Role | Username | Password |
| --- | --- | --- |
| Patient | patient | demo12345 |
| Doctor | dr.sharma | demo12345 |
| Superuser | admin | admin12345 |

Do not use these credentials in production. Change or delete local demo users before sharing a development deployment.

## License

See [LICENSE](LICENSE).
