-- Keep historical rows intact. No browser or service RPC can operate the old queue.
revoke execute on function public.recovery_command(text,jsonb), public.operator_status()
  from public, anon, authenticated, service_role;
create or replace function private.cancel_recovery() returns trigger
language plpgsql set search_path='' as $$ begin return new; end $$;
create or replace function private.operator_credentials() returns trigger
language plpgsql set search_path='' as $$ begin return new; end $$;

alter table public.profiles add column is_admin boolean not null default false;
revoke insert(is_admin), update(is_admin) on public.profiles from public, anon, authenticated;

-- Migrate only already authorized dedicated accounts, never an email or user metadata.
update public.profiles p set is_admin=true
from private.recovery_admins a
where p.id=a.user_id and not a.must_change and a.factor_id is not null
  and p.deactivated_at is null and not p.onboarding_complete;

-- Keep dedicated admin profiles out of student listings and prevent self-promotion.
create or replace function private.isolate_operator() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.is_admin and (new.name is not null or new.avatar is not null or
      new.age is not null or new.hobbies is not null or new.course is not null)
  then raise exception 'Use a dedicated administrator profile'; end if;
  return new;
end $$;

create policy student_insert_only on public.profiles as restrictive
  for insert to authenticated with check (not is_admin);
create policy student_update_only on public.profiles as restrictive
  for update to authenticated using (not is_admin) with check (not is_admin);

-- The caller's own profile policy applies even when reading through this view.
create view public.admin_dashboard with (security_invoker=true) as
  select id from public.profiles
  where id=auth.uid() and is_admin and deactivated_at is null;
revoke all on public.admin_dashboard from public, anon, authenticated;
grant select on public.admin_dashboard to authenticated;
