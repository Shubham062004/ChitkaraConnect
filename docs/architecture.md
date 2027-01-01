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
```

The diagram shows the main relationships. Migration files define all constraints and RLS policies. The admin dashboard checks the active user's profile role on the server and reads through a security-invoker view under RLS.

## Contracts for future clients

- [Generated database types](../src/lib/database.types.ts) describe the public Supabase schema. Regenerate after a migration using the CLI types generator for the `public` schema on the validated project. [Supabase type generation](https://supabase.com/docs/guides/api/rest/generating-types)
- `src/lib/schema.ts`, `inbox.ts`, `messages.ts`, and `groups.ts` define app validation. Keep the input and output schemas auditable before sharing a contract with a mobile client.
- Direct browser or mobile calls use the publishable key and the signed-in user's session. Respect the RLS and RPC permissions. Sensitive server operations use server-only credentials.

## Performance

The app uses paged message queries, bounded discovery batches, and Supabase Realtime with a refresh fallback. PostgreSQL statistics on a local synthetic authenticated render showed that the chat layout and room now share one inbox RPC per render, down from two.
