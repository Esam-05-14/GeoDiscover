
# GeoDiscover 🌍 🧭

GeoDiscover is a full-stack, interactive map exploration application that allows users to navigate the globe, discover historical landmarks, and curate personal scrapbooks of their geographical findings. Built with a premium vintage-explorer aesthetic, the app features a highly responsive, glass-morphic UI, dynamic data fetching from Wikipedia, and seamless Google authentication.

## ✨ Features

* **Interactive Global Map:** A sleek, dark-themed interactive map powered by Mapbox GL. Includes custom cinematic camera flights (e.g., "Fly to Afro-Eurasia").
* **Intelligent Search & Discovery:** * Search for any city globally using the Mapbox Geocoding API.
* Discover nearby historical landmarks automatically via the Wikipedia GeoSearch API when zooming into specific regions.


* **Curated Collections (Scrapbooks):** Save interesting locations and historical facts into custom folders.
* **Drag-and-Drop Organization:** Effortlessly reorder saved facts within your collections using smooth drag-and-drop mechanics.
* **Responsive Architecture:** A flawless mobile-first experience featuring sliding bottom-sheets for mobile devices and elegant sidebars for desktop users.
* **Secure Authentication:** Integrated Laravel Sanctum stateful authentication, alongside a frictionless One-Click Google OAuth flow using Laravel Socialite.

## 🛠️ Tech Stack

**Frontend:**

* React 18 (TypeScript)
* Vite
* Tailwind CSS (Custom animations & glass-morphism)
* Mapbox GL JS (`react-map-gl`)
* React Query (`@tanstack/react-query`) for state & caching
* DnD Kit (`@dnd-kit/core`) for drag-and-drop
* Lucide React (Icons)

**Backend:**

* Laravel 13 (PHP)
* Laravel Sanctum (API Authentication / Stateful Cookies)
* Laravel Socialite (Google OAuth)
* MySQL 8.4

**External APIs:**

* Mapbox Geocoding API
* Wikipedia REST API (Page Summaries)
* Wikipedia Action API (GeoSearch)

---

## 🚀 Installation & Setup

### Prerequisites

Before you begin, ensure you have the following installed:

* [Node.js](https://nodejs.org/) (v24)
* [PHP](https://www.php.net/) (v8.5 with pdo_mysql and pdo_sqlite), Docker Desktop in Linux container mode & [Composer](https://getcomposer.org/)
* A Mapbox Account & API Token
* A Google Cloud Console Project (for OAuth Client ID & Secret)

### 1. Backend Setup (Laravel)

From the repository root, for a **fresh clone** run the following in PowerShell.

```powershell
Set-Location geoBackend
composer install
Copy-Item .env.example .env
php artisan key:generate
```

For an **existing SQLite installation**, enter `geoBackend` and keep your current `.env` and application key. Stop Laravel and queue workers so there are no writes during the copy. Start Docker Desktop. In either case run

```powershell
php setup-mysql.php
php artisan migrate:status
php artisan serve --host=localhost --port=8000
```

The setup starts MySQL 8.4 on loopback port 3307 with a named volume. It generates local credentials in the ignored `.env.mysql-local` file. Keep this file private and retain it with the volume. Re-run the setup to start the service again. To stop it without deleting data, run `docker compose --env-file .env.mysql-local -f compose.mysql.yaml stop`. Removing the Docker volume deletes the MySQL data.

When switching from SQLite, setup copies users, collections and saved facts into an empty database. It checks every field before changing the local `.env`. Sessions, caches and temporary tokens are excluded. Sign in again and check your collections. The original SQLite file remains unchanged. To return to that snapshot stop the app, set `DB_CONNECTION=sqlite`, remove the `DB_DATABASE` line and restart. Changes made in MySQL are not synced back.

For Google sign-in, fill in `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` locally and register `http://localhost:8000/api/auth/google/callback` with Google. Use `http://localhost:5173` for React.

### Automated checks

Run `php artisan test` from geoBackend with no external database environment overrides. PHPUnit defaults to in-memory SQLite. The GitHub Actions workflow runs the PHP suite against a disposable MySQL database and builds React on pushes and pull requests to main. Never point the tests at a database containing real data.

### 2. Frontend Setup (React/Vite)

Open a new terminal, navigate to the frontend directory, and install dependencies:

```bash
cd frontend
npm install

```

Create a `.env` file in the root of your frontend directory and add your Mapbox token:

```env
VITE_MAPBOX_TOKEN=your_mapbox_public_token_here

```

Start the Vite development server:

```bash
npm run dev

```

The frontend will be available at `http://localhost:5173`.

### Frontend tests and container builds

With Node 24 and the frontend dependencies installed, run `npm test` from
`frontend`. The tests render the React forms and exercise Axios through a fake
adapter. No database or Google account is needed.

After setting up MySQL and your two application environment files above,
run these commands in PowerShell from the **GeoDiscover repository root**.

```powershell
$settings = @('--env-file', 'geoBackend/.env', '--env-file', 'geoBackend/.env.mysql-local', '--env-file', 'frontend/.env')
docker compose @settings config --quiet
docker compose @settings build
docker compose @settings up -d --wait
docker compose @settings ps
```

Open [GeoDiscover](http://localhost:8080) and check [Laravel health](http://localhost:8080/up).
For Google sign-in, add `http://localhost:8080/api/auth/google/callback` as an
additional redirect URI in Google Cloud. Keep the port 8000 URI for Vite development.
The public Mapbox token is embedded during the web build. Rebuild after changing it.
Laravel receives its application key, Google credentials and database password at runtime.

Nginx serves the compiled SPA and sends API and form submissions to PHP-FPM
at `api:9000`. Laravel applies pending migrations at startup and connects to
`mysql:3306`. The local stack reuses the database and volume from the standalone
MySQL setup. To stop only the application and leave MySQL running, use
`docker compose @settings stop web api`. Do not remove the volume if you need your data.

The GitHub Actions `images` job waits for both test jobs, builds both images
and checks registration, session handling and collection storage through Nginx
using a disposable database. Pushes to main publish both images to GHCR with the commit SHA. The production job uses Azure OIDC and Managed Run Command to deploy them and check / and /up. The Azure identity needs VM read access and permission to create, read and delete managed Run Commands. Back up /opt/geodiscover/.env securely alongside the MySQL data. This file holds the generated Laravel key and database passwords. On the VM, run docker compose --env-file .env --env-file release.env ps from /opt/geodiscover to inspect the stack. Configure HTTPS before using real credentials.

---

## 🛑 Troubleshooting Google Login (Windows Users)

If you encounter a `cURL error 60: SSL certificate problem` when attempting to log in with Google on a local Windows environment:

1. Download the official `cacert.pem` file from [curl.se](https://www.google.com/search?q=https://curl.se/ca/cacert.pem).
2. Save it to a secure location on your machine (e.g., inside your PHP installation folder).
3. Open your `php.ini` file, find `curl.cainfo`, uncomment it, and point it to the file:
```ini
curl.cainfo = "C:/path/to/your/cacert.pem"

```


4. Restart your Laravel server.

## 👨‍💻 Author

**Esam Abduljalil AL-SHAMERI** *Computer Science @ Eötvös Loránd University (ELTE)*

## 📄 License

This project is open-source and available under the [MIT License](https://www.google.com/search?q=LICENSE).
