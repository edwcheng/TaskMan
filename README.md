# TaskMan

Forum-style task management. Tasks live in forums, carry a Markdown body, attachments, an assignee, status, priority, tag, and due date, and are discussed through replies.

**Current state:** Phase 8 deployment and handover. The API migrates PostgreSQL on startup, seeds the first administrator, assigns task numbers from a database sequence, and serves cookie-authenticated auth, user, forum, task, reply, and attachment endpoints, including per-user display preferences. The Vue SPA ships every screen: shell, login, task boards, task detail, Markdown editor, admin user/forum management, and the profile screen. Docker Compose runs the full stack with an optional TLS override, `scripts/backup.sh` produces write-quiesced backups, and a Playwright smoke test covers the end-to-end flow.

The full design is in [PLAN.md](PLAN.md).

## Stack

- .NET 10 / ASP.NET Core controllers
- Entity Framework Core 10 with PostgreSQL 17 and Npgsql
- Vue 3 + TypeScript + Vite (PrimeVue, Pinia, Vue Router)
- Nginx + Docker Compose

## Ports at a glance

The app runs in one of two modes; the ports differ between them.

| Mode | UI | API | Database |
|---|---|---|---|
| Local development | `localhost:5173` (Vite dev server, hot reload) | `localhost:5000` (`dotnet run`) | dev Postgres on `localhost:5432` via `docker-compose.dev.yml` |
| Docker stack (HTTP) | `localhost:8080` (Nginx serving the built SPA; `WEB_PORT` to change) | internal only — Nginx proxies `/api`, `/swagger`, `/health` to the `api` container | internal only |
| Docker stack (TLS) | `:443` HTTPS + `:80` redirect (`HTTP_PORT`/`HTTPS_PORT`) | internal only | internal only |

In local development Vite proxies `/api` and `/health` to the API on port 5000, keeping session cookies same-origin. In the Docker stack the API's container port 8080 is never published; Nginx is the only entry point.

## Prerequisites

- .NET 10 SDK (the repository pins `10.0.404` in `global.json`)
- Node.js 24 and npm
- Docker with Compose (also used by the integration tests through Testcontainers)

If the SDK was installed into `~/.dotnet`, add it to the current shell:

```bash
export PATH="$HOME/.dotnet:$PATH"
```

## Local development

Start a development PostgreSQL instance. The override publishes the database on `127.0.0.1:5432` only:

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d db
```

Start the API with a connection string:

```bash
export Database__ConnectionString="Host=localhost;Port=5432;Database=taskman;Username=taskman;Password=change-me"
dotnet run --project src/TaskMan.Api
```

`launchSettings.json` supplies the development admin credentials (`admin` / `taskman-dev-password`) and `appsettings.Development.json` stores attachments under `data/` in the repository. On the first run against an empty database the API applies the migration and seeds the administrator.

The API listens on `http://localhost:5000`; verify database, storage, and the seeded admin with:

```bash
curl http://localhost:5000/health
```

In a second terminal, start the SPA:

```bash
npm --prefix web install
npm --prefix web run dev
```

Open `http://localhost:5173`. Vite proxies `/health` and `/api` to the API on port 5000, so cookies work without CORS configuration.

## Authentication and users

There is no public registration. An administrator creates accounts through `/api/users`.

Sessions use the `tm_session` cookie: `HttpOnly`, `SameSite=Strict`, `Path=/`, and `Secure` when `AUTH__COOKIESECURE=true`. Sessions slide for 8 hours and expire absolutely after 7 days. Changing a password, resetting a password, changing a role, or deactivating a user rotates the security stamp and invalidates existing sessions immediately. Data Protection keys are stored under `Storage__KeysPath`, so sessions survive an API restart.

Every non-GET `/api` request must include the CSRF header `X-Requested-With: TaskMan`; requests without it receive `400 application/problem+json`. Login is rate limited to 10 requests per minute per client IP and returns `429` with `Retry-After` when exceeded. Unauthenticated and forbidden API requests return `401`/`403` ProblemDetails instead of HTML redirects.

```bash
curl -c cookies.txt \
  -H 'Content-Type: application/json' \
  -H 'X-Requested-With: TaskMan' \
  -d '{"userName":"admin","password":"taskman-dev-password"}' \
  http://localhost:5000/api/auth/login

curl -b cookies.txt http://localhost:5000/api/auth/me
```

| Endpoint                              | Access        | Purpose                                |
| ------------------------------------- | ------------- | -------------------------------------- |
| `POST /api/auth/login`                | anonymous     | Start a session                        |
| `POST /api/auth/logout`               | authenticated | End the session                        |
| `GET /api/auth/me`                    | authenticated | Current profile                        |
| `POST /api/auth/change-password`      | authenticated | Change own password                    |
| `PUT /api/auth/me/preferences`        | authenticated | Save language and color scheme         |
| `GET /api/users`                      | admin         | Search/filter/paginate users           |
| `POST /api/users`                     | admin         | Create a user                          |
| `GET /api/users/{id}`                 | admin         | Get a user                             |
| `PUT /api/users/{id}`                 | admin         | Update display name, role, active flag |
| `DELETE /api/users/{id}`              | admin         | Deactivate a user                      |
| `POST /api/users/{id}/reset-password` | admin         | Reset a password                       |
| `GET /api/users/assignable`           | authenticated | Active users for assignment            |

Administrators cannot demote or deactivate themselves, and at least one active administrator must remain. Password rules are 8–128 characters; usernames are 3–32 characters from `[A-Za-z0-9._-]`. Deleting a user deactivates the account rather than removing its history.

## Forums and tasks

Forums are ordered boards that contain tasks. Administrators create and edit forums; any authenticated user can read them and create tasks in active forums. Archived forums remain visible with their tasks but reject new and moved-in tasks. A forum can only be deleted when it contains no tasks.

Task permissions follow the API matrix: authors and administrators can edit or delete a task; the author, assignee, or an administrator can change only its status. Assignment changes are part of a full edit and must target an active user. Task numbers come from a database sequence and are displayed as `T-{Number}`.

| Endpoint                          | Access                | Purpose                                                                        |
| --------------------------------- | --------------------- | ------------------------------------------------------------------------------ |
| `GET /api/forums`                 | authenticated         | Ordered forums with task counts; pass `includeArchived=false` to hide archived |
| `GET /api/forums/{idOrSlug}`      | authenticated         | Forum detail                                                                   |
| `POST /api/forums`                | admin                 | Create a forum                                                                 |
| `PUT /api/forums/{id}`            | admin                 | Update name, slug, description, order, archive flag                            |
| `DELETE /api/forums/{id}`         | admin                 | Delete an empty forum                                                          |
| `GET /api/tasks`                  | authenticated         | Global task list                                                               |
| `GET /api/forums/{forumId}/tasks` | authenticated         | Forum-scoped task list                                                         |
| `POST /api/tasks`                 | authenticated         | Create a task                                                                  |
| `GET /api/tasks/{id}`             | authenticated         | Task detail with attachment metadata                                           |
| `PUT /api/tasks/{id}`             | author/admin          | Full task update, including forum moves                                        |
| `PATCH /api/tasks/{id}/status`    | author/assignee/admin | Status-only update                                                             |
| `DELETE /api/tasks/{id}`          | author/admin          | Delete a task, its replies, and their attachment files                         |

List filters are `status` and `priority` (repeatable), `assigneeId` and `authorId` (a user ID or `me`), `tag`, `q` (case-insensitive title/body/tag search), `dueBefore`, `dueAfter`, and `overdue`. Pagination uses `page` and `pageSize` (default 25, maximum 100). Sort with `sort=activity` (default), `created`, `due`, or `priority`.

```bash
curl -b cookies.txt -H 'Content-Type: application/json' \
  -H 'X-Requested-With: TaskMan' \
  -d '{"name":"General","slug":"general","description":"General work","sortOrder":0}' \
  http://localhost:5000/api/forums

curl -b cookies.txt \
  'http://localhost:5000/api/tasks?status=Open&priority=High&sort=activity'
```

Swagger UI is enabled in Development or when `SWAGGER__ENABLED=true`, at `http://localhost:5000/swagger` (or `/swagger/` through Nginx).

## Replies and attachments

Replies are flat, chronological discussions on a task. Any authenticated user can reply to any task, including tasks in archived forums, and can edit or delete their own replies; administrators can edit or delete any reply. Creating a reply updates the task's activity timestamp. Reply lists paginate 50 per page.

Attachments are stored on disk with their metadata in the database. Any authenticated user may upload to any task or reply, up to 25 MB per file and 10 attachments per task or reply. Deleting an attachment is limited to the uploader, the author of the parent task or reply, or an administrator. Deleting a task or reply removes its attachment rows and files.

| Endpoint                                  | Access                       | Purpose                                                      |
| ----------------------------------------- | ---------------------------- | ------------------------------------------------------------ |
| `GET /api/tasks/{taskId}/replies`         | authenticated                | Paged replies, chronological (50 per page)                   |
| `POST /api/tasks/{taskId}/replies`        | authenticated                | Create a reply; updates task activity                        |
| `PUT /api/replies/{id}`                   | reply author/admin           | Edit the reply body                                          |
| `DELETE /api/replies/{id}`                | reply author/admin           | Delete a reply and its attachments                           |
| `POST /api/tasks/{taskId}/attachments`    | authenticated                | Upload one file (multipart)                                  |
| `POST /api/replies/{replyId}/attachments` | authenticated                | Upload one file (multipart)                                  |
| `GET /api/attachments/{id}`               | authenticated                | Stream the file from disk; add `?inline=1` for raster images |
| `DELETE /api/attachments/{id}`            | uploader/parent author/admin | Delete the row and the file                                  |

Downloads are served with `Content-Disposition: attachment` (or `inline` when inline serving applies), `X-Content-Type-Options: nosniff`, and an RFC 5987-encoded filename. Inline serving is limited to PNG, JPEG, GIF, and WebP, and the file extension must match the stored content type.

```bash
curl -b cookies.txt \
  -H 'X-Requested-With: TaskMan' \
  -F 'file=@notes.txt' \
  http://localhost:5000/api/tasks/TASK_ID/attachments

curl -b cookies.txt \
  http://localhost:5000/api/tasks/TASK_ID/replies
```

## Web UI

The SPA in `web/` is Vue 3 + Vite + TypeScript with PrimeVue, Pinia, and Vue Router. During development it runs on `http://localhost:5173` and proxies `/api` and `/health` to the API, so session cookies stay same-origin.

The SPA ships every screen:

- Login page (`/login`): the SPA calls `GET /api/auth/me` on startup to restore the session, signs in through `POST /api/auth/login`, and returns to the page that required sign-in (`?return=`, same-origin paths only). Failed logins show the server message inline; rate-limited logins (`429`) include the `Retry-After` wait.
- App shell: top bar with global search, theme toggle, and user menu; collapsible forum sidebar; toast outlet.
- Task boards (`/tasks`, `/forums/:slug`, `/my-tasks`): URL-driven filters (status, priority, assignee, tag, search, due range, overdue) with pagination and sorting; "my tasks" has assigned/authored tabs; the table collapses to cards on narrow screens.
- Task detail (`/tasks/:id`): Markdown body, metadata sidebar with inline status change, attachments (upload/delete), and the reply thread (create/edit/delete, attachments per reply).
- Task create/edit (`/tasks/new`, `/tasks/:id/edit`): full-record form with a Markdown editor (Write/Preview tabs, toolbar, sanitization) and attachment management; per-field validation errors are surfaced from problem+json.
- Markdown rendering: markdown-it (raw HTML disabled) + highlight.js + DOMPurify; external links open in a new tab with `rel="noopener noreferrer"`.
- Router guards: protected routes redirect to `/login?return=…`; admin routes bounce non-admins to the task list. The server remains the authority on permissions.
- Theme: indigo primary on Aura's slate scheme; a top-bar color-scheme picker offers Slate, Cream, Mint, Lavender, and Rose — light surface tints with matching accent colors instead of plain white. The choice persists in `localStorage`, as does dark mode (`.p-dark` on `<html>`) and the sidebar state.
- Multilingual: English, 繁體中文 (Traditional Chinese), and 简体中文 (Simplified Chinese) via vue-i18n; a top-bar language picker switches every UI string, date formatting, and PrimeVue component labels (month/day names, aria labels) live, with `<html lang>` and the choice persisted in `localStorage`.
- Admin user management (`/admin/users`): paginated, filterable user list with create, edit (display name, role, active flag), deactivate, and password-reset dialogs; your own role and active flag are locked, and the API enforces the same rules.
- Admin forum management (`/admin/forums`): create, rename, archive, and delete forums; deletion is only allowed while the forum holds no tasks (the API answers 409 otherwise).
- Profile (`/profile`): account details, language and color-scheme controls, and password change. Preferences are saved to the account via `PUT /api/auth/me/preferences` and applied on every device you sign in from; `localStorage` remains the fallback for anonymous visitors, and a one-time prompt offers to import this device's settings on first sign-in.
- No placeholder screens remain; every route renders a real view.

| Route                                         | Guard                 |
| --------------------------------------------- | --------------------- |
| `/login`                                      | anonymous             |
| `/`                                           | redirects to `/tasks` |
| `/tasks`, `/forums/:slug`, `/my-tasks`        | authenticated         |
| `/tasks/new`, `/tasks/:id`, `/tasks/:id/edit` | authenticated         |
| `/admin/users`, `/admin/forums`               | admin                 |
| `/profile`                                    | authenticated         |

## Database and migrations

The API takes a PostgreSQL advisory lock, applies pending migrations, and seeds the first administrator when `Users` is empty. There is one migrations set in `src/TaskMan.Infrastructure/Persistence/Migrations`.

To add a migration during development:

```bash
dotnet tool restore
dotnet ef migrations add <Name> \
  --project src/TaskMan.Infrastructure \
  --startup-project src/TaskMan.Api \
  --output-dir Persistence/Migrations
```

Task numbers come from the `task_number_seq` sequence and are displayed as `T-{Number}`. Gaps are expected after deletes or failed inserts.

## Build and test

```bash
dotnet build TaskMan.sln
dotnet test TaskMan.sln

npm --prefix web run type-check
npm --prefix web run test
npm --prefix web run lint
npm --prefix web run build

# Optional: Playwright smoke test against a running stack (see Production deployment below)
npx --prefix web playwright install chromium
E2E_PASSWORD=<seeded admin password> npm --prefix web run e2e
```

The backend tests start a throwaway PostgreSQL 17 container, so Docker must be running.

The smoke test (`web/e2e/smoke.spec.ts`) drives the deployed stack end to end: sign in, create a forum and task, post a reply, upload and download an attachment, and change the task status. It runs against whatever `E2E_BASE_URL` points at (default `http://localhost:8080`) and uses `E2E_USERNAME`/`E2E_PASSWORD` for the seeded admin. Names carry a run id, so repeated runs never collide.

## Production deployment

TaskMan deploys as a Docker Compose stack on a Linux host — the only supported production mode. There are no pre-built registry images; the host builds both images from the checkout. The stack has three services: PostgreSQL 17 (`db`), the .NET API (`api`), and Nginx serving the SPA and proxying `/api`, `/swagger`, and `/health` to the API (`web`). Only the web ports are published; `db` and `api` are reachable solely on the internal Compose network.

### Host prerequisites

- Linux with Docker Engine and Compose v2 (the same Docker is used by the test suites through Testcontainers)
- A free host port for the UI: `WEB_PORT` (default `8080`), or `80`/`443` in TLS mode
- Disk for the `pgdata`, `attachments`, and `keys` volumes, plus room for backups

### First deployment

1. Get the checkout onto the host (`git clone` or a copy of the repository).
2. `cp .env.example .env` and replace **every** placeholder:
   - `POSTGRES_PASSWORD`, and the matching password inside `Database__ConnectionString`
   - `ADMIN_PASSWORD` — the seeded administrator's password (8–128 characters); store it with your other secrets
   - `AUTH__COOKIESECURE=true` when serving over TLS (see below)
3. TLS only: place the certificate at `certs/fullchain.pem` and `certs/privkey.pem`.
4. Build and start:

   ```bash
   docker compose up --build -d
   ```

   On first start the API takes the migration lock, applies migrations, and seeds the administrator from `ADMIN_USERNAME`/`ADMIN_PASSWORD`.
5. Verify: `docker compose ps` (all three healthy), `curl http://localhost:8080/health` → `{"status":"ok",...}`, then sign in at `http://localhost:8080`.

Back up `.env` and `certs/` separately — the script in [BACKUP.md](BACKUP.md) does not capture them. All state lives in the named volumes `pgdata`, `attachments`, and `keys`; `docker compose down -v` destroys them permanently.

### Upgrades

```bash
docker compose ps          # note the current state
scripts/backup.sh          # back up first (BACKUP.md)
git pull
docker compose up --build -d
```

Pending EF migrations apply automatically on startup under the PostgreSQL advisory lock. The design is single-instance: do not scale `api` beyond one replica — the lock serializes startup, but the application assumes a single writer (the optional orphan-file housekeeping job in PLAN.md §8 is one of the things that would run twice).

### Operational notes

- Logs: `docker compose logs -f api`, `… web`, `… db`.
- Health monitoring: `GET /health` returns 200 only when the database is reachable and the attachments directory is writable, and 503 otherwise; the API container polls it every 15 seconds, and Nginx starts only once the API is healthy. Point an external monitor at the same URL.
- All services use `restart: unless-stopped`, so they come back after a host reboot or a crash.
- The API fails fast at startup on a missing admin seed (empty `Users` without a valid `ADMIN_PASSWORD`) or a non-writable attachments/keys directory — check `docker compose logs api` rather than waiting for a 502.

### TLS

Plain HTTP is the default, intended for trusted LANs: passwords and session cookies are readable on the network. For anything exposed beyond a trusted network, use the TLS override:

1. Put a certificate for your host in `certs/fullchain.pem` and `certs/privkey.pem` (the directory is gitignored).
2. Set `AUTH__COOKIESECURE=true` in `.env` so session cookies are marked `Secure`.
3. Start the stack with both files:

```bash
docker compose -f docker-compose.yml -f docker-compose.tls.yml up --build
```

HTTPS is served on port 443 (`HTTPS_PORT`) and HTTP on port 80 (`HTTP_PORT`) redirects to it; the TLS Nginx template (`docker/nginx/tls.conf`) adds HSTS. `WEB_PORT` is replaced by those two ports in TLS mode. The built-in redirect assumes the standard 443 target — if you use non-standard ports, put a front proxy in front or adjust the redirect line in `docker/nginx/tls.conf`. If the stack sits behind another reverse proxy, point `ForwardedHeaders__KnownProxies`/`ForwardedHeaders__KnownNetworks` at it so rate limiting sees client IPs.

## Backups and restores

Full runbook: [BACKUP.md](BACKUP.md) (scheduled backups, retention, restore drills, partial restores, verification checklist).

`scripts/backup.sh` produces one consistent backup set. Attachment rows and files are deleted in separate steps, so the script quiesces writes by stopping the `api` container while the database stays up; expected downtime is the duration of the dump plus the file copy.

```bash
docker compose up -d        # stack must be running
scripts/backup.sh           # writes backups/<UTC timestamp>/
scripts/backup.sh --no-keys my-backup-dir
```

The output directory contains:

- `database.sql` — `pg_dump` of the database
- `attachments.tar.gz` — the attachments volume
- `keys.tar.gz` — the Data Protection keys volume (skip with `--no-keys`; sessions then do not survive the restore and users simply log in again)

A `trap` restarts the API even when a step fails, so a broken backup never leaves the stack paused. The copy may contain pre-existing orphan files, which are harmless. For deployments that cannot tolerate the pause, BACKUP.md documents the snapshot mode (LVM/ZFS).

### Restoring

Restore runs in reverse order into a stack whose volumes start empty: database dump via `psql`, then the attachment and keys volumes unpacked with a `postgres:17-alpine` tar helper, then the API started (migrations are no-ops and the admin seed is skipped because `Users` is no longer empty). BACKUP.md has the exact commands for a full restore, a scratch-stack restore drill, and partial restores.

Verify the restore by signing in with the credentials that were active at backup time and downloading an attachment that existed then.

## Troubleshooting

- **API exits on startup with a connection error** — `Database__ConnectionString` must match the `POSTGRES_*` values; inside Compose the host is `db`, not `localhost`.
- **API exits because the admin seed is missing** — when `Users` is empty, `ADMIN_PASSWORD` must be set and at least 8 characters.
- **`502` from Nginx or the web container never starts** — the API is not healthy yet; check `docker compose logs api` and `curl http://localhost:8080/health`. The API also fails fast when the attachments or keys directory is not writable.
- **Login works but every API call returns 401 after a restart** — the keys volume is missing (fresh `docker compose down -v`); sign in again.
- **Rate limiting rejects everyone from one IP** — the stack is behind a proxy that is not in `ForwardedHeaders__KnownNetworks`/`KnownProxies`; add its address.
- **Uploads fail with `413`** — the file exceeds the 25 MB API cap or the 30 MB Nginx cap (`client_max_body_size` in `docker/nginx/app.conf`).
- **A backup fails midway** — the API is restarted automatically by the script's trap; fix the cause (disk space, database reachability) and rerun.
- **Migrations appear stuck** — the API holds a PostgreSQL advisory lock while migrating; a second API instance would block. The design is single-instance.

## Configuration

`.env.example` documents the expected environment variables. The main groups are:

- `POSTGRES_*` and `Database__ConnectionString`
- `Storage__AttachmentsPath` and `Storage__KeysPath`
- `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_DISPLAY_NAME`
- `AUTH__COOKIESECURE`, `Auth__SessionIdleHours`, `Auth__SessionAbsoluteDays`
- `Auth__LoginPermitLimit`, `Auth__LoginWindowSeconds`
- `SWAGGER__ENABLED`, `WEB_PORT`, `ASPNETCORE_ENVIRONMENT`
- `ForwardedHeaders__KnownProxies` / `ForwardedHeaders__KnownNetworks`

The first administrator is seeded only when the `Users` table is empty. If it is empty and `ADMIN_PASSWORD` is missing or shorter than 8 characters, startup fails instead of creating an insecure account. Never commit a real `.env`.

## Layout

```text
src/TaskMan.Domain/           entities (Entities/), enums (Enums/), and validation rules
  Users/                      UserRules, UserPreferenceRules
  Tasks/                      TaskRules, TaskPermissions, TaskPriorityRules
  Forums/ Replies/ Attachments/  per-resource rules and permission matrices
src/TaskMan.Infrastructure/
  Persistence/                AppDbContext, entity configurations, migrations, DatabaseInitializer (advisory lock, migration retry, admin seed)
  Auth/                       cookie authentication wiring, session claims, SessionValidator (stamp/role/active checks), absolute-expiry logic
  Storage/                    StoragePaths and the disk attachment store (streaming upload/download, sharded by the first two GUID characters)
  Http/                       forwarded-headers configuration (proxy trust for rate limiting)
src/TaskMan.Api/
  Controllers/                one controller per resource (Auth, Users, Forums, Tasks, Replies, Attachments, Health)
  Contracts/                  request/response DTOs
  Mapping/                    entity ↔ DTO mapping
  Middleware/                 CsrfHeaderMiddleware (X-Requested-With check on non-GET /api)
  Security/                   CurrentUserExtensions (who am I), RateLimitPolicies (login limiter)
tests/TaskMan.Tests/          integration tests (WebApplicationFactory + Testcontainers PostgreSQL 17) and unit tests
web/
  src/api/                    Axios client (401 handling, problem+json parsing) and per-resource modules
  src/components/             Markdown editor, reply composer, attachment upload/list, badges, dialogs
  src/composables/            toast outlet and shared composition logic
  src/i18n/                   en / zh-TW / zh-CN catalogs and locale wiring
  src/router/                 routes and navigation guards
  src/stores/                 Pinia stores: auth, ui (theme/sidebar), forums
  src/utils/                  permission helpers, query-string serialization, Markdown sanitization, formatting
  src/views/                  one view per route
  src/*.spec.ts               Vitest unit tests, colocated next to the code they cover
  e2e/                        Playwright smoke test against a deployed stack
docker/                       api.Dockerfile, web.Dockerfile, Nginx configs (app.conf snippet shared by default.conf and tls.conf)
scripts/                      backup.sh (write-quiesced backup)
```

## Where to look

| Task | Start here |
| --- | --- |
| Change endpoint behaviour or contract | `src/TaskMan.Api/Controllers/` + `Contracts/`; update the endpoint tables above and PLAN.md §11 |
| Change who may do what | PLAN.md §10 permission matrix, then the controller checks and `web/src/utils/permissions.ts` (UI mirrors the server rules; the server stays authoritative) |
| Add or change a data field | `src/TaskMan.Domain/` entity + rules → EF configuration in `Infrastructure/Persistence/Configurations` → migration (`dotnet ef migrations add`, see above) → API contract → SPA view; add tests in `tests/TaskMan.Tests/` |
| Session, cookie, or login behaviour | `src/TaskMan.Infrastructure/Auth/` and PLAN.md §9; login rate limiting in `Api/Security/RateLimitPolicies.cs` |
| Attachment storage rules (limits, sharding, inline serving) | `src/TaskMan.Infrastructure/Storage/` and PLAN.md §8 |
| UI text or a new language | `web/src/i18n/` (add a catalog; `locales.spec.ts` guards completeness) |
| New screen or route | `web/src/views/` + `web/src/router/` (guards), then the route table above |
| Fix a list-filter or pagination bug | `web/src/utils/taskQuery.ts` (URL ↔ query serialization) and the task controller's query binding |
| Diagnose a production issue | README troubleshooting section, then `docker compose logs api`, `/health`, and PLAN.md §13 |
| Change deployment, Nginx, or backups | `docker/`, `docker-compose*.yml`, `scripts/backup.sh`; PLAN.md §13 records the design rationale |
| Back up or restore data | [BACKUP.md](BACKUP.md) runbook; scheduled-backup cron and retention examples are there |

Conventions worth knowing when picking up the code: GUIDv7 primary keys, UTC timestamps, enums stored as strings, task numbers from `task_number_seq` (gaps expected), errors always RFC 7807 `ProblemDetails` with per-field `errors` on 400, list responses shaped `{ items, page, pageSize, totalCount, totalPages }`, and every non-GET `/api` call requires the `X-Requested-With: TaskMan` header.
