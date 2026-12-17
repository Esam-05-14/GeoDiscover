# GeoDiscover

Explore landmarks on a map and save discoveries to personal collections. React serves the interface, Laravel handles sessions and collection requests, and MySQL stores the data.

## Azure deployment

A single Ubuntu VM keeps the application and database on one host. Azure manages the physical infrastructure, virtual network and public IP. We maintain the guest OS, containers, certificates and backups. This keeps the demo simple, but a VM failure affects every service.

```mermaid
flowchart TD
    T[OpenTofu] -->|Provision| VM[Azure Ubuntu VM]
    G[Push to main] --> CI[GitHub Actions]
    CI -->|Test and publish| R[GitHub Container Registry]
    CI -->|OIDC and Managed Run Command| VM
    VM --> D[deploy.sh]
    R -->|Commit-tagged images| D
    D -->|Docker Compose| C
    B[Browser] -->|Azure DNS and public IP| N[Network security group]
    N -->|TCP 80 and 443| C[Caddy]
    C -->|HTTP 80| W[Nginx and React]
    W -->|FastCGI 9000| A[Laravel]
    A -->|TCP 3306| M[MySQL]
    M --> V[Docker volume on VM disk]
```

Caddy redirects HTTP to HTTPS and manages certificates in a persistent volume. Only Caddy publishes ports. Nginx serves the frontend and passes the original HTTPS status to PHP. Laravel sets secure session cookies. MySQL remains on the Compose network.

### Provision once

Use Azure CLI, OpenTofu 1.8 or later, an Azure subscription with resource creation access and an SSH public key. From the repository root in PowerShell, run the following setup. Choose an available DNS label and check your region, VM quota and key path in the variables file. Keep existing settings if already provisioned.

```powershell
az login
az account set --subscription "<subscription-id>"
$env:ARM_SUBSCRIPTION_ID = az account show --query id -o tsv
Set-Location infrastructure/vm
if (!(Test-Path terraform.tfvars)) { Copy-Item terraform.tfvars.example terraform.tfvars }
notepad terraform.tfvars
tofu init
tofu plan
```

Provision with `tofu apply`. Review the changes before confirming. Run `tofu output` for the VM, resource group and hostname. Cloud-init installs Docker and Compose. Wait for initialization and public DNS resolution before deploying. Keep state, private keys and real variable files outside Git.

### Configure delivery

1. In Microsoft Entra, add a GitHub federated credential to the deployment app for `repo:Esam-05-14/GeoDiscover:environment:production`. Substitute your own repository for a fork. Scope permissions to reading the VM and managing its Run Commands. These commands run as root.
2. In GitHub, restrict the `production` environment to `main`. Set its variables using the table below. Set the public `VITE_MAPBOX_TOKEN` as a repository variable for the image build. Allow the workflow to publish and read both GHCR packages.
3. Push a small change to `main`. Pull requests run tests and the Compose smoke test. A push also publishes both images tagged with the commit SHA. The deploy job signs in via OIDC and runs [deploy.sh](.github/scripts/deploy.sh) using Azure Managed Run Command.

| Production variable | Source |
| --- | --- |
| `AZURE_CLIENT_ID` | Deployment application client ID |
| `AZURE_TENANT_ID` | Entra directory ID |
| `AZURE_SUBSCRIPTION_ID` | Subscription containing the VM |
| `AZURE_RESOURCE_GROUP` | OpenTofu output `resource_group_name` |
| `AZURE_VM_NAME` | OpenTofu output `vm_name` |
| `APP_URL` | `https://` plus `public_dns_name`, without a trailing slash. The workflow also upgrades an existing HTTP value. |

The VM generates the Laravel key and MySQL passwords once in `/opt/geodiscover/.env`. Back up this file securely alongside a database dump. If using Google sign-in, supply `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in that private file, register the HTTPS origin followed by `/api/auth/google/callback` with Google and redeploy.

### Google sign-in on the existing Azure VM

In [Google Auth Platform](https://console.cloud.google.com/auth/clients), open the Web application client matching the client ID in the ignored `geoBackend/.env`. Keep the local callbacks and add this authorized redirect URI exactly:

```text
https://geodiscover-esam.denmarkeast.cloudapp.azure.com/api/auth/google/callback
```

With the production HTTPS deployment confirmed and no active rollout, run `az login`, select the VM subscription, then run `python infrastructure/vm/setup_google.py` from the repository root. This one-time helper targets the existing GeoDiscover VM and requires Python 3 and Azure CLI. It passes only the Google client ID and secret as protected parameters, updates the private VM environment file, starts the API with the updated settings and checks the Google redirect. Repeat after rotating credentials. Keep secrets out of Git and frontend variables.

Test in a private window using a Google account whose email is not already registered with a password. After consent, verify that the map loads and the session survives refresh. Existing password accounts are deliberately kept separate.

### Demonstrate a release

1. Open the HTTPS site, create a collection called Cloud Demo and refresh to confirm the database read.
2. Change a visible React heading, commit and push to main. Show the new Actions run and the commit SHA. The workflow checks the HTTP redirect and expects HTTPS 200 on both `/` and `/up`.
3. Refresh the page and show both the new heading and the original collection. The named MySQL volume survives container replacement. It does not survive deletion of the VM disk.
4. For provisioning evidence, show the Azure resource group alongside `tofu output`. Avoid displaying secrets or raw state.

### Automatic rollback

The VM keeps the last confirmed Compose file and release settings in `/opt/geodiscover`. The two application images use the Git commit SHA as their tag. Keep the previous images and hashed Caddyfile on disk until the next deployment succeeds.

| Stage | What happens on failure |
| --- | --- |
| Configuration validation or image pull | The running containers stay in place. |
| Container startup or local HTTPS checks | [release.py](.github/scripts/release.py) starts the saved configuration and checks the previous site through Caddy. |
| Public redirect or HTTPS checks | GitHub requests recovery through a second Azure Run Command. The job stays red even when recovery succeeds. |
| All checks pass | GitHub confirms the SHA. The candidate files replace the saved configuration for the next release. |

Recovery reuses the same MySQL volume, Laravel key and certificate storage. It does not reverse database migrations. Use backward-compatible schema changes and back up the database before destructive changes. MySQL and Caddy use shared image tags, so the rollback guarantee is limited to the application configuration and available commit-tagged images.

For a safe demo, run `python -B .github/scripts/test_release.py -v` with Python 3.11 or newer from the repository root. The tests simulate Docker and HTTP failures in a temporary directory. Show how a failed startup restores the previous SHA and still reports an error.

### Inspect a failed deployment

Use Azure Run Command as root. Compare the saved SHA with the image tags in the running stack. A cancelled workflow or unavailable Azure control plane can leave a candidate running without confirmation. On a first deployment there is no previous release to restore. Inspect that candidate with `docker compose --env-file .env --env-file release.next.env -f compose.next.yaml ps`.

```bash
cd /opt/geodiscover
grep '^IMAGE_TAG=' release.env
docker compose --env-file .env --env-file release.env ps
docker compose --env-file .env --env-file release.env logs --tail 40 caddy web api
```

If the candidate is still running and the saved release is healthy, wait until the pipeline has stopped. Check the SHA in `release.next.env`, then run `python3 release.py rollback <candidate-sha>` with that SHA from the VM directory. Verify the website and the saved collection. If recovery fails, inspect the logs and deploy a corrected commit. Never remove the database volume during recovery.

### Cost and cleanup

The example uses a Standard_B2als_v2 VM in Denmark East, a 32 GiB Standard SSD and a static Standard IPv4 address. For a four-hour demo, budget four hours of compute plus disk and IP charges for their full lifetime and any billable outbound traffic. Check subscription pricing in Azure Cost Management. Deallocate between sessions to stop compute charges. Disk and IP charges can continue.

```powershell
az vm deallocate -g geodiscover-vm-rg -n geodiscover-vm
az vm start -g geodiscover-vm-rg -n geodiscover-vm
```

For permanent cleanup, back up data first, then review and confirm `tofu destroy` from `infrastructure/vm` using the original state. This removes the managed VM and its local storage.

---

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
using a disposable database. See [Azure deployment](#azure-deployment) for the release steps.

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
