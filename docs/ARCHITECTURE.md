# Architecture and engineering decisions

## System boundaries

```mermaid
flowchart LR
  Browser -->|same-origin HTTP| Web["Next.js web / server proxy"]
  Web -->|REST + signed session| API["NestJS API"]
  API --> Auth["Authentication and role guards"]
  API --> Booking["Reservations and availability"]
  API --> Catalog["Services and staff"]
  API --> Reports["Reports and payment records"]
  Booking --> DB[(SQLite)]
  Catalog --> DB
  Reports --> DB
  Shared["Shared TypeScript contracts"] -.-> Web
  Shared -.-> API
```

The backend is a modular monolith rather than a distributed system. Shared
contracts describe API payloads; business rules and database access stay
inside the API. Next.js server-rendered session resolution avoids an additional
client authentication request after initial page rendering.

## Key decisions

| Decision | Rationale and trade-off |
|---|---|
| npm workspaces | One dependency graph and shared contracts; requires coordinated package builds. |
| Modular NestJS API | Clear business capabilities without network overhead between services; deployment scales as a single API. |
| SQLite | Reproducible local setup and relational constraints; a production deployment needs an explicit persistence and backup strategy. |
| Transactional reservation workflow | Avoid conflicting inserts and preserve service/price snapshots. Existing bookings retain their allocated duration. |
| Signed HTTP-only cookies | Keep session tokens out of browser JavaScript; production requires HTTPS and robust secret configuration. |
| Role-based guard | Restrict client, professional and admin workflows; server verifies access, not just UI visibility. |
| Idempotent request identifiers | Repeated booking or payment requests can be detected; request identifiers do not replace authorization. |
| CSV export | Portable reporting with escaping to reduce spreadsheet formula injection. |

## Demonstration scenario

1. Administrator configures services, working hours and staff.
2. Client selects a service, professional, date and available slot.
3. API validates availability and records a pending reservation transactionally.
4. Professional confirms or rejects assigned reservations.
5. Administrator reviews activity and records payment outside the app.
6. Reports aggregate appointments and recorded payment amounts.

## Localization scope

Presentation strings, status values, exported report headings, routing labels,
branding, demo data and primary documentation are English. Existing Spanish
domain identifiers and some historical tests are intentionally retained to limit
unnecessary API schema changes. The original history is linked in the README.

## Roadmap

- Automated browser smoke tests and screenshots.
- Internationalization dictionary and configurable business locale.
- Production-grade account lifecycle and observability.
- Hosted demo with isolated, disposable data.
