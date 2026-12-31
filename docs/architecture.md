# Architecture

The Next.js App Router serves the web UI. The proxy handles session refresh and page redirects. Server Actions and Supabase row policies enforce permissions when requests reach the application or database directly. Private reads are scoped to the request. Realtime updates browser state between navigation requests.

```mermaid
erDiagram
  AUTH_USERS ||--o| PROFILES : owns
  PROFILES ||--o{ SWIPES : sends
  PROFILES ||--o{ CONVERSATIONS : participates
  CONVERSATIONS ||--o{ MESSAGES : contains
  PROFILES ||--o{ GROUP_MEMBERS : joins
  CAMPUS_GROUPS ||--o{ GROUP_MEMBERS : has
  CAMPUS_GROUPS ||--o{ GROUP_MESSAGES : contains
  AUTH_USERS ||--o| RECOVERY_ADMINS : reserves
  AUTH_USERS ||--o{ RECOVERIES : requests
  RECOVERIES ||--o{ RECOVERY_EVENTS : records
```

The diagram shows the main relationships. Migration files define all constraints and RLS policies. Recovery records live in the private schema. Their service-role command checks operator authorization and never belongs in a browser or mobile client.

## Contracts for future clients

- [Generated database types](../src/lib/database.types.ts) describe the public Supabase schema. Regenerate after a migration using the CLI types generator for the `public` schema on the validated project. [Supabase type generation](https://supabase.com/docs/guides/api/rest/generating-types)
- `src/lib/schema.ts`, `inbox.ts`, `messages.ts`, and `groups.ts` define app validation. Keep the input and output schemas auditable before sharing a contract with a mobile client.
- Direct browser or mobile calls use the publishable key and the signed-in user's session. Respect the RLS and RPC permissions. Sensitive server operations use server-only credentials.

## Performance

The app uses paged message queries, bounded discovery batches, and Supabase Realtime with a refresh fallback. PostgreSQL statistics on a local synthetic authenticated render showed that the chat layout and room now share one inbox RPC per render, down from two. For end-to-end latency, measure request timings by route with the same dataset and warmed services before drawing latency conclusions.

The local Supabase comparison used two synthetic students and one accepted request. After five warm-up pairs, 40 pairs alternated the order of two concurrent inbox calls and two consumers of one shared call. Both returned identical data. Median latency was 38.85 ms with two calls and 31.97 ms shared. The 95th percentiles were 99.07 ms and 55.11 ms. These timings measure loopback API calls only. Hosted rendering and network conditions still need a separate comparison.
