# Schedulo

<img src="apps/web/public/schedulo-mark.svg" width="72" height="72" alt="Schedulo Bauhaus mark">

**Appointment booking and scheduling for service businesses.**

An English-language full-stack portfolio adaptation of an existing appointment
management project. Designed around three role-based workflows: clients booking
services, professionals managing their schedule, and administrators operating
the business.

## Live demo

[**Explore Schedulo online**](https://schedulo-axel-demo.jauntydecor512.chatgpt.site/)

Switch between the administrator, professional and client views with the role selector.
The public demo uses fictional records and browser-local persistence; it does not run
the NestJS API or authenticate real users. Run the full-stack version locally for
server-side authentication, role authorization and SQLite persistence.

## Screenshots

The interface uses a Bauhaus-inspired mark and a cobalt, red, yellow, cream and charcoal palette. Shared design tokens live in demo/public/brand.css and are imported by both interfaces.

These are captures from the running full-stack application with fictional local demo data.

### Login

![Schedulo login](docs/screenshots/login.png)

### Administration dashboard

![Administrator dashboard](docs/screenshots/admin-dashboard.png)

### Professional schedule

![Professional schedule](docs/screenshots/professional-schedule.png)

### Client booking

![Client booking](docs/screenshots/client-booking.png)

[Responsive mobile dashboard](docs/screenshots/mobile-dashboard.png).

### Interactive browser demo

![Schedulo browser demo](docs/screenshots/demo-overview.png)

The captures use fictional local data. To regenerate them on Windows, start the local API and web app with the seeded demo accounts, set SCHEDULO_SCREENSHOT_PASSWORD to the local demo password, and run node scripts/capture-screenshots.mjs from the repository root. Edge can be located through EDGE_PATH.

## Features

- **Client:** browse services and available slots, book appointments, review
  booking receipts and cancel eligible reservations.
- **Professional:** see assigned appointments, confirm or reject pending
  bookings, update a profile, and review daily activity and estimated earnings.
- **Administrator:** manage the service catalog and staff profiles, configure
  working hours and slot duration, filter reservations, record payments and
  review business analytics with CSV export.
- **Authentication:** signed HTTP-only session cookies, role checks and a local
  account allowlist with scrypt password hashes.
- **Persistence:** SQLite constraints and transactions prevent overlapping
  reservations and preserve historical booking information.

## Architecture

| Layer | Technology |
|---|---|
| Web | Next.js, React, TypeScript |
| API | NestJS, TypeScript, modular monolith |
| Data | SQLite via Node.js, no ORM |
| Contracts | Shared TypeScript package, npm workspaces |
| Testing | Jest, Supertest, temporary SQLite databases |
| CI | GitHub Actions workflow template (activation pending) |

The Next.js server resolves authenticated sessions and forwards same-origin
browser requests to the NestJS API. Only the API accesses persistent business
data. See [architecture and trade-offs](docs/ARCHITECTURE.md).

## Run locally

Requires the Node.js version in `.nvmrc` (22.22.3 or later) and npm.

```bash
npm ci
npm run demo:setup
```

The setup script creates a local, ignored `.env` with a random session secret
and three fictional accounts. It prints the generated password once and never
overwrites an existing configuration.

Start the API in one terminal:

```bash
npm run dev:api
```

Once the API starts and creates the database, seed the demo in another terminal:

```bash
npm run demo:seed
npm run dev:web
```

- Web: http://localhost:3010
- API: http://localhost:3011/api/v1
- Health: http://localhost:3011/api/v1/health

| Local demo account | Role |
|---|---|
| admin@example.com | Administrator |
| professional@example.com | Professional |
| client@example.com | Client |

Use the password printed by setup. The demo contains fictional services,
professionals, appointments and payment records. Currency is ARS and the
business timezone is America/Argentina/Buenos_Aires. The app records payment
receipts for business bookkeeping; it does not process real payments.

## Hosting

A Dockerfile and Render blueprint are provided for hosting the actual Next.js and NestJS application. See [deployment instructions](docs/DEPLOYMENT.md). The public browser demo above remains separate.

## Quality checks

```bash
npm test
npm run test:integration
npm run test:typecheck --workspace=@schedulo/api
npm run build
node demo/verify.mjs
```

Integration tests use temporary databases and do not require a running API.
The [CI workflow template](docs/ci-workflow.example.yml) configures the same checks in GitHub Actions; activation is pending repository workflow authorization. See
[verification status](docs/VERIFICATION.md) for the adaptation's actual checks.

## Repository layout

```text
apps/web          Next.js UI and server-side proxy
apps/api          NestJS business modules and persistence
packages/shared   Public API contracts and roles
scripts           Local demo setup and development helpers
demo/public       Standalone interactive browser demo
docs              Architecture, verification and portfolio notes
```

## Scope and limitations

This is a portfolio demonstration, not a production service. Full user
registration, password recovery, full-stack production deployment and rating persistence
are not implemented. The database and enum values are isolated from the
original project; do not point the application at the original database.

## Attribution

Adapted from [AgendaApp](https://github.com/axelschein/agenda-app), a collaborative
MIT-licensed project. The upstream source and full contributor/commit history
remain available at that repository. The adaptation retains the original MIT
license and focuses on English localization, standalone configuration and
portfolio presentation. No claim of production deployment or sole authorship
is made.
