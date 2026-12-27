# Verification — 2026-12-27

## Full-stack application

Validated after upgrading Next.js to 16.5.3 and applying non-breaking dependency updates.

| Check | Result |
| --- | --- |
| API unit tests | 41 passed, 7 suites |
| API HTTP integration tests | 29 passed |
| API test TypeScript check | Passed |
| NestJS and Next.js production build | Passed |
| SQLite schema, seed idempotency, integrity, occupancy, overlap guard | Passed |
| npm audit --omit=dev | 0 reported vulnerabilities |
| npm audit (including dev tools) | 19 moderate findings in development tooling |

The full-stack app ran locally: API health endpoint returned 200; Next.js BFF
login and logout worked for all three seeded roles; all 15 role-specific pages
returned 200 with authenticated server-rendered content. Anonymous access and
client/professional access to the admin page redirected as expected. Started
Next.js with an explicit loopback hostname due to the execution sandbox's
network interface restriction.

## Public interactive demo

[Open the live demo](https://schedulo-axel-demo.jauntydecor512.chatgpt.site/).

Browser verification: switched between all three roles, requested a fictional
appointment as a client, saw it appear as pending, confirmed it as administrator,
and restored the seeded demo. Model tests passed for availability, overlap
prevention, role restrictions, state transitions, duplicate payment prevention,
reporting and safe CSV serialization. Run `node demo/verify.mjs` to reproduce.

The public demo is a separate browser-local implementation with synthetic data,
not a deployment of the authenticated Next.js/NestJS server. Its payment records
are simulated bookkeeping only. Full visual/browser E2E coverage of every
full-stack screen and production hosting of the backend remain pending.

The original repository remains unchanged. The new repository is prepared for
publication; only user-authorized GitHub access can push and pin it.

## Publication preparation

Captured four real full-stack screenshots after verifying the three login flows.
Corrected a missing closing CSS media-query brace; desktop and mobile dashboard
styles now apply. Rebuilt the web and API workspaces successfully.
Tested the hosted Node launcher with a fresh temporary SQLite database, private
random demo password and signed Secure/HttpOnly cookies. The health route and
all three authenticated server-rendered role pages responded successfully.
Docker image build and cloud provider deployment have not yet been verified.

The repository code and screenshots are published on GitHub. The CI workflow
requires additional GitHub authorization; a non-running template is provided
under docs/ci-workflow.example.yml until it can be activated.
