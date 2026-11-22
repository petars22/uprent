# UP RENT Smart Logistics Planner

A local pickup-and-delivery planner for transporting machines with two trucks. It searches for the highest attainable order coverage within its search budget, then minimizes the sum of the two trucks' driven distances. The interface and API messages are in Croatian.

## Run locally

Prerequisites are Node.js 22.18+, 24.11+, or 26+ on one of those release lines, npm, and a UTF-8 PostgreSQL database. Use a dedicated database for the application.

```powershell
Copy-Item .env.example .env
npm ci
```

On macOS or Linux use `cp .env.example .env`. Open `.env` and set `DATABASE_URL` to your local PostgreSQL database. The role needs rights to create tables and other schema objects in that database. Use URL encoding for special characters in the connection string.

If you want Compose to provide PostgreSQL, set `DATABASE_URL` to the Compose connection string in `.env.example` and run `npm run db:up`. Compose binds the database to loopback on port 54328, leaving port 5432 available for an existing installation.

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

Open [the planner](https://localhost:5173/) and choose **Registriraj se** to create an account. For separate terminals, use `npm run dev -w @up-rent/api` and `npm run dev -w @up-rent/web`.

Vite uses HTTPS and proxies `/api` to the loopback-only Express server (port 3001 by default). Keep `VITE_API_BASE_URL=/api` for this same-origin setup. The default `APP_ORIGINS` allow the Vite development and preview URLs. With a separate TLS terminator, configure the public HTTPS origin in `APP_ORIGINS`, have the loopback proxy overwrite `X-Forwarded-Proto` and `X-Forwarded-For`, and keep Express bound to loopback.

For browser development, set `TLS_CERT_FILE` and `TLS_KEY_FILE` to a trusted localhost PEM certificate and key. The paths are relative to the project root, and `TLS_KEY_PASSPHRASE` is optional for encrypted keys. Vite generates a self-signed fallback when a key pair is absent. With the .NET SDK on Windows, you can trust and export a development certificate as follows:

```powershell
New-Item -ItemType Directory -Force .certs | Out-Null
dotnet dev-certs https --trust
dotnet dev-certs https --export-path .certs/localhost.pem --format PEM --password '<choose a development key passphrase>'
```

Set the corresponding TLS values in `.env` and restart Vite. See the [Microsoft development certificate guide](https://learn.microsoft.com/en-us/dotnet/core/tools/dotnet-dev-certs).

To opt into the local-only demo account, run `npm run db:seed:admin` once after migrating. Both the username and password are `admin`. The command is repeatable and preserves an existing account with that username. Use registration to create regular accounts.

`npm run db:seed` restores the specified catalog by public code and preserves saved runs. To reset the entire demo with empty history, configure a new dedicated database, then apply the migration and seed to it. The database role and URL can be changed independently of the application code.

## Workspace layout

| Workspace            | Purpose                                                                                            |
| -------------------- | -------------------------------------------------------------------------------------------------- |
| `apps/web`           | React, Vite and Tailwind UI, shadcn/ui controls, TanStack Query, and the interactive Cartesian SVG |
| `apps/api`           | Express routes, Zod settings validation, planning service, and persistence adapter                 |
| `packages/shared`    | Shared contracts, default rules, and the canonical demo catalog                                    |
| `packages/optimizer` | Pure TypeScript search, route simulation, and independent solution validator                       |
| `packages/database`  | Prisma schema, versioned migration, client, and transactional seed                                 |

The API takes one repeatable-read catalog snapshot for optimization. It saves the run, normalized routes, stops, actions, and unassigned orders in one Prisma nested write. Frozen public codes, coordinates, vehicle capacities, order references, and rules let old results retain their meaning when the catalog changes. PostgreSQL stores mileage as integer tenths of a kilometer.

## Optimization

1. Validate the catalog, coordinates, references, and single depot. Precompute the rounded Euclidean distances between all locations.
2. Begin each truck at the depot. Evaluate all ordered positions for an order's pickup and delivery, up to the work budget. Simulate loading, ordered actions, driving, and the return leg for each route candidate.
3. Build a greedy plan that prioritizes orders with fewer feasible placements or eligible trucks, then applies regret-2. Additional starts choose among the leading greedy candidates using a reproducible pseudorandom seed.
4. Improve each starting plan by relocating pairs within or between trucks and swapping pairs between trucks. Try to insert remaining orders after those moves. A plan is better when it completes more orders, or when coverage is equal and its mileage is lower.
5. Independently replay the best plan before saving. The validator checks vehicle ownership, stop and action order, loads, time and distance calculations, starting and ending at the depot, and complete accounting of all input orders.

The output is the **best found solution** under a deterministic iteration and candidate-evaluation budget. A partial plan explains each unassigned order. The weight reason identifies a proven individual capacity conflict. The driving reason describes a failed standalone round trip and search outcome. Other reasons describe search outcomes. The search does not prove global optimality.

Every leg is rounded to 0.1 km before summing. Both trucks drive at 60 km/h. The 540-minute limit applies to driving, including the return to L0. Pickup and delivery add 20 minutes each to service and elapsed work time. Consecutive actions at one location share a stop and keep separate loads and service times. A truck given zero orders has a single zero-distance depot stop. The planner treats each order as one independent load unit.

## REST API

`GET /api/health` is public. The authentication and planning endpoints require HTTPS. State-changing requests also require a matching `Origin` header, and planning endpoints require a signed-in user.

| Method | Path                 | Purpose                                                                 |
| ------ | -------------------- | ----------------------------------------------------------------------- |
| POST   | `/api/auth/register` | Create an account and start a session with a JSON username and password |
| POST   | `/api/auth/login`    | Start a session with a JSON username and password                       |
| GET    | `/api/auth/me`       | Return the signed-in user's ID and username                             |
| POST   | `/api/auth/refresh`  | Rotate the access and refresh cookies                                   |
| POST   | `/api/auth/logout`   | Revoke the session and clear the cookies                                |

The access token lasts up to 15 minutes. A session can refresh for up to seven days from sign-in. The cookies are host-only, `Secure`, `HttpOnly`, and `SameSite=Strict`. PostgreSQL stores SHA-256 token digests and salted scrypt password hashes. Login and registration are rate-limited in memory. [OWASP password storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).

| Method | Path                         | Data in the response                                                                 |
| ------ | ---------------------------- | ------------------------------------------------------------------------------------ |
| GET    | `/api/health`                | Process health                                                                       |
| GET    | `/api/vehicles`              | Vehicle capacities                                                                   |
| GET    | `/api/machines`              | Machines and weights                                                                 |
| GET    | `/api/locations`             | Simulated coordinates and depot                                                      |
| GET    | `/api/orders`                | Orders, machines, and pickup/delivery locations                                      |
| POST   | `/api/orders`                | Create an order with `machineCode`, `pickupLocationCode`, and `deliveryLocationCode` |
| POST   | `/api/optimization-runs`     | Saved run with the input snapshot, routes, timings, and diagnostics                  |
| GET    | `/api/optimization-runs`     | Run summaries, newest first                                                          |
| GET    | `/api/optimization-runs/:id` | Full saved detail                                                                    |

POST accepts an empty request or an object with optional integer settings. Defaults are `seed: 42`, `maxIterations: 12` (local-search rounds), `starts: 6`, and `maxEvaluations: 75000`. The maximum evaluation budget is 300000. A successful POST returns HTTP 201 and `{ "data": { ... } }`. Inspect `data.status` for `COMPLETE` or `PARTIAL`, and `data.unassignedOrders` for coverage exceptions. Failures use `{ "error": { "code": "...", "message": "...", "details": ... } }` with an appropriate HTTP status.

```powershell
$origin = 'https://localhost:5173'
$headers = @{ Origin = $origin }
$credentials = @{ username = 'admin'; password = 'admin' } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "$origin/api/auth/login" -Headers $headers `
  -ContentType application/json -Body $credentials -SessionVariable planner
$plan = Invoke-RestMethod -Method Post -Uri "$origin/api/optimization-runs" -Headers $headers `
  -ContentType application/json -Body '{"seed":42}' -WebSession $planner
$plan.data | Select-Object status, completedOrderCount, totalDistanceKm
Invoke-RestMethod "$origin/api/optimization-runs/$($plan.data.id)" -WebSession $planner
```

On the untouched demo catalog, default settings produced `COMPLETE`, 10 completed orders, and 184.5 km. Truck A remained at L0. Truck B drove 184.5 minutes and performed 400 minutes of service, for 584.5 minutes of elapsed work. The first greedy solution completed the same orders in 191.3 km.

## Checks and demo

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

Run `npm run format` to apply Prettier. Vitest covers routing, the independent validator, and Supertest API tests using a mock repository. These tests run without PostgreSQL. Cases cover overweight and excess-count loads, pickup precedence, same-truck delivery, empty routes, depot return, the driving cap, per-leg rounding, multiple actions, heavy machines, order coverage, seeded reproducibility, local improvement, invalid references, and saved-run behavior.

For a demo, inspect the catalog under **Pregled**, go to **Planer ruta**, and select **Pokreni optimizaciju**. Compare the load before and after a grouped stop, select a repeated location in the SVG, and reopen the result under **Povijest**. Expand **Dijagnostika pretrage** to compare the initial and final distances.

The built API can be run with `npm run start -w @up-rent/api`. With the API running, use `npm run preview -w @up-rent/web` to serve the built UI locally.

## Limitations and AI disclosure

This prototype uses simulated Cartesian locations and a synchronous, bounded heuristic. Signed-in users share the planner, catalog, and saved runs. They can add orders using the existing machines and locations. Travel time windows and multiday scheduling are outside the prototype.

OpenAI Codex assisted with implementation, tests, and documentation. Automated business-rule and API tests, static checks, a production build, and a browser walkthrough were used to verify the work. The database migration and repeated seed were exercised on local PostgreSQL 18, and real API round trips verified persisted complete and partial runs and historical snapshots. The optional Compose file was checked with `docker compose config --quiet`.

Disclosure template for future changes: “AI tool used: ___. Assistance provided: ___. Independently verified by: ___.”

Implementation and verification took approximately 22 minutes of elapsed time from the initial workspace checks.

Implementation references: [Prisma 7 PostgreSQL setup](https://www.prisma.io/docs/v7/prisma-orm/quickstart/postgresql), [shadcn/ui Vite setup](https://ui.shadcn.com/docs/installation/vite).
