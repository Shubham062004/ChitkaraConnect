-- V3 review only. Never run as a V2 migration. Preserve historical rows.
-- Retire obsolete entry points after confirming no old deployment depends on them.
drop trigger if exists cancel_recovery on auth.users;
drop trigger if exists operator_credentials on auth.users;
drop trigger if exists guard_operator on private.recovery_admins;
drop function if exists private.cancel_recovery();
drop function if exists private.operator_credentials();
drop function if exists private.guard_operator();
drop function if exists public.operator_status();
drop function if exists public.recovery_command(text,jsonb);
drop function if exists private.recovery_command(text,jsonb);
drop function if exists private.admit(text,integer,interval);
-- Keep isolate_operator, which now enforces profile role separation.
-- Retain the four RLS-protected historical tables until a retention policy is approved.
