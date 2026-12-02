# ADR-006: Redis caching and live updates

Date: 2 December 2026.

Status: Accepted, at the owner's request to use Redis to reduce database traffic and add real-time updates. Supersedes the Redis guidance in ADR-001 item 9 for cache and queue.

## Context

PostgreSQL carried every cache read and write (including login and form rate limiting), the queue (workers poll the jobs table every few seconds), every request's session, and data that rarely changes but is read on every public page: landing page display settings and the NIR province/LGU lists. Business pages also parsed a 390 KB boundary file for each map outline. The enterprise Offers page polled the server every 30 seconds for new reservations.

ADR-001 required a measured need and a tested fallback before introducing Redis.

## Decision

- **Cache and queue use Redis with automatic fallback.** `CACHE_STORE=failover` and `QUEUE_CONNECTION=failover` try Redis first and use PostgreSQL while Redis is unreachable. The Redis connect timeout is 1 second (`REDIS_TIMEOUT`), so an outage slows requests instead of failing them. A second, slow worker drains the database queue so jobs that fell back are not stranded. The Redis queue blocks for new jobs instead of polling.
- **Sessions stay in PostgreSQL.** Account suspension, password changes and membership removal sign users out by deleting their rows from the sessions table. Redis sessions would silently break that.
- **Hot, rarely changing data is cached with explicit invalidation.** Display settings (cleared when the settings row is saved), province and LGU lists (cleared when a region, province or LGU is saved or deleted) and individual map outlines (keyed by the boundary file's modification time). Cached values are plain arrays because the cache refuses to unserialize objects.
- **Live updates use Laravel Reverb and Inertia live props.** A reservation that is created or changes status broadcasts `ReservationUpdated` on two private channels: the enterprise's and the tourist's. The payload holds only the reservation reference and status; pages reload their own authorized props. Channel rules mirror the pages: the approved owner of an approved enterprise, and the tourist's own active account.
- **Polling remains the fallback.** The Offers page polls only while the WebSocket is not connected, including builds without Reverb keys.
- `predis` is the Redis client, so no PHP extension is required on Windows (Memurai) or in containers.

## Consequences

Public pages and signed-in requests no longer query the display settings or geography tables on each request, rate limiting no longer writes to PostgreSQL, idle queue workers no longer poll the jobs table, and open Offers pages no longer poll every 30 seconds. Operations must run Redis (or accept the slower fallback), the Reverb server and both queue workers. The production Compose stack (`compose.production.yaml`, see [DigitalOcean deployment](../deployment-digitalocean.md)) runs Redis, Reverb behind Caddy over wss, and both workers; the development `compose.yaml` still uses the database drivers and does not run Reverb. Multiple Reverb servers can share connections through Redis by enabling `REVERB_SCALING_ENABLED`.
