-- A null factor reserves an isolated, unprivileged operator identity.
-- Revocation clears the factor. Keep the row so it cannot become a student.
alter table private.recovery_admins alter column factor_id drop not null;
alter table private.recovery_admins add column must_change boolean not null default true;

create function private.guard_operator() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' and old.user_id<>new.user_id then raise exception 'Operator is immutable'; end if;
  if tg_op='INSERT' and (not new.must_change or new.factor_id is not null) then
    raise exception 'First password change required';
  end if;
  if not exists (select from public.profiles p where p.id=new.user_id and p.name is null
    and p.avatar is null and p.age is null and p.course is null and p.hobbies is null
    and not p.onboarding_complete) then raise exception 'Dedicated account required'; end if;
  if new.factor_id is not null and (new.must_change or not exists(
    select from auth.mfa_factors where user_id=new.user_id and id=new.factor_id
      and factor_type='totp' and status='verified'
  )) then raise exception 'Verified authenticator required'; end if;
  return new;
end $$;
create trigger guard_operator before insert or update on private.recovery_admins
  for each row execute function private.guard_operator();

create function private.isolate_operator() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists(select from private.recovery_admins where user_id=new.id)
    and (new.name is not null or new.avatar is not null or new.age is not null
      or new.course is not null or new.hobbies is not null or new.deactivated_at is not null)
    then raise exception 'Operator profiles are private'; end if;
  return new;
end $$;
create trigger isolate_operator before insert or update on public.profiles
  for each row execute function private.isolate_operator();

create function private.operator_credentials() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if old.email is distinct from new.email and exists
    (select from private.recovery_admins where user_id=new.id)
    then raise exception 'Operator address is locked'; end if;
  if old.encrypted_password is distinct from new.encrypted_password
    and nullif(new.encrypted_password,'') is not null then
    update private.recovery_admins set must_change=false where user_id=new.id and must_change;
  end if;
  return new;
end $$;
create trigger operator_credentials after update of email,encrypted_password on auth.users
  for each row execute function private.operator_credentials();
revoke all on function private.guard_operator(),private.isolate_operator(),
  private.operator_credentials() from public,anon,authenticated;

-- Expose only the caller's state. MFA and a live session are required for access.
create function public.operator_status() returns text language sql stable security definer
set search_path='' as $$
  select case
    when a.must_change then 'initial'
    when a.factor_id is null then 'unassigned'
    when auth.jwt()->>'aal'='aal2'
      and exists(select from auth.sessions s where s.id::text=auth.jwt()->>'session_id' and s.user_id=a.user_id)
      and exists(select from auth.mfa_factors f where f.user_id=a.user_id and f.id=a.factor_id
        and f.factor_type='totp' and f.status='verified') then 'authorized'
    else 'locked' end
  from private.recovery_admins a where a.user_id=auth.uid()
$$;
revoke all on function public.operator_status() from public,anon;
grant execute on function public.operator_status() to authenticated;

-- A null or revoked factor must not authorize a null caller-supplied value.
alter function public.recovery_command(text,jsonb) set schema private;
revoke all on function private.recovery_command(text,jsonb) from public,anon,authenticated,service_role;
create function public.recovery_command(op text,args jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
  if op not in ('request','redeem','valid','consume','limit') and not exists(
    select from private.recovery_admins a join auth.mfa_factors f
      on f.user_id=a.user_id and f.id=a.factor_id
    where a.user_id=(args->>'actor')::uuid and not a.must_change
      and f.factor_type='totp' and f.status='verified'
    for share of a
  ) then return 'false'; end if;
  return private.recovery_command(op,args);
end $$;
revoke all on function public.recovery_command(text,jsonb) from public,anon,authenticated;
grant execute on function public.recovery_command(text,jsonb) to service_role;
