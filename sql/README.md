# SafetyCoreV R8 PostgreSQL Foundation

R8 keeps Firebase Authentication and document storage, while PostgreSQL becomes the durable operational system of record.

## Apply the schema
Run migrations in order:

1. `sql/migrations/001_r8_foundation.sql`
2. `sql/migrations/002_r8_managed_safety.sql`

Migration 002 adds the managed-safety operating layer: consultant/carrier service assignments, remote communication evidence, driver holds, application and DQ requirement instances, paper-application provenance, VOE attempt history, auditable progress snapshots, dispatch-readiness hard gates, and an integration outbox.

## Dependency-free R8 bridge
The server includes `server/postgresRest.ts`. It talks to a PostgREST-compatible endpoint backed by PostgreSQL (for example a Supabase project's REST endpoint) using Node's built-in `fetch`, so the current repository does not need a new npm package to begin durable SQL synchronization.

Set `FIREBASE_PROJECT_ID` for server-side Firebase ID-token verification, then set either:

- `POSTGREST_URL` (the exact PostgREST REST root) + `POSTGREST_SERVICE_KEY`, or
- `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`

The browser never receives the service key. R8 state calls go through `/api/r8/state` on the SafetyCoreV server.

The compatibility table `r8_state_documents` lets the current R8 workflows durable-sync immediately. The normalized tables in the same migration are the target model; move domains from JSON state into normalized repositories incrementally rather than performing a big-bang rewrite.

## Security lock
R8 now requires a valid Firebase ID token whenever PostgreSQL is configured. The server verifies the RS256 signature, audience, issuer, expiration and subject using Google's Firebase signing certificates, then requires an active `platform_users` record plus an active matching `carrier_memberships` row (or tenant-wide membership with `carrier_id` null) before each SQL read/write.

Provision each authorized Firebase user into `platform_users.firebase_uid` and `carrier_memberships` before enabling SQL for that carrier. The browser never receives the database service key. Keep the PostgREST/Supabase service credential server-only.

The browser cache remains a development/fallback cache when the SQL bridge is not configured or the authenticated user has not yet been provisioned; it is not the production system of record.
