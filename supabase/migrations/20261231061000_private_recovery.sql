-- The trusted server verifies a fresh password and the pinned MFA factor.
-- Neither ordinary clients nor recovery browsers can call this API.
create table private.recovery_admins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  factor_id uuid unique not null
);
create table private.recoveries (
  id uuid primary key default gen_random_uuid(),
  subject uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check(status in
    ('pending','approved','issued','sent','redeemed','consumed','rejected','revoked','expired')),
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  digest text unique check(digest ~ '^[0-9a-f]{64}$'),
  attempts integer not null default 0 check(attempts between 0 and 5),
  check ((status in ('issued','sent','redeemed')) = (digest is not null)),
  check (digest is null or expires_at is not null)
);
create unique index recovery_one_open on private.recoveries(subject)
  where status in ('pending','approved','issued','sent','redeemed');
create index recovery_recent on private.recoveries(created_at desc,id);
create index recovery_subject on private.recoveries(subject);
create table private.recovery_events (
  id bigint generated always as identity primary key,
  request_id uuid not null,
  actor uuid,
  event text not null,
  occurred_at timestamptz not null default clock_timestamp()
);
create index recovery_history on private.recovery_events(request_id,id desc);
create table private.attempt_windows (
  bucket text primary key,
  until timestamptz not null,
  hits int not null
);
create index attempt_expiry on private.attempt_windows(until);
alter table private.attempt_windows enable row level security;
alter table private.recoveries enable row level security;
alter table private.recovery_events enable row level security;
alter table private.recovery_admins enable row level security;
revoke all on private.attempt_windows, private.recoveries, private.recovery_events,
  private.recovery_admins from public, anon, authenticated, service_role;

create function private.admit(k text, cap int, span interval) returns boolean
language plpgsql set search_path = '' as $$
declare total int;
begin
  if k is null or length(k)>128 then return false; end if;
  delete from private.attempt_windows where bucket in
    (select bucket from private.attempt_windows where until < now() limit 50 for update skip locked);
  insert into private.attempt_windows as w values(k,now()+span,1)
    on conflict(bucket) do update set
      hits=case when w.until<=now() then 1 else least(w.hits+1,cap+1) end,
      until=case when w.until<=now() then now()+span else w.until end
    returning hits into total;
  return total<=cap;
end $$;
revoke all on function private.admit(text,int,interval) from public,anon,authenticated;

create function public.recovery_command(op text, args jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  actor_id uuid := (args->>'actor')::uuid;
  target uuid;
  r private.recoveries;
  result jsonb;
  next_state text;
  addr text := lower(args->>'email');
  key_hash text := args->>'hash';
  ttl int := coalesce((args->>'minutes')::int,30);
  factor uuid;
begin
  if op='limit' then
    return to_jsonb(private.admit('auth:'||(args->>'bucket'),8,interval '1 minute'));
  end if;
  if op in ('request','redeem') then
    if addr is null or length(addr)>254 or addr !~ '^[^@[:space:]]+@chitkara[.]edu[.]in$'
      or not private.admit(op||':ip:'||(args->>'source'),30,interval '15 minutes')
      or not private.admit(op||':id:'||md5(addr),case when op='request' then 3 else 10 end,interval '15 minutes')
    then return 'false'; end if;
    select id into target from auth.users u where lower(email)=addr
      and not exists(select from private.recovery_admins a where a.user_id=u.id);
    if target is null then return 'false'; end if;
    select * into r from private.recoveries where subject=target
      and status in ('pending','approved','issued','sent','redeemed') for update;
    if r.expires_at<=now() then
      update private.recoveries set status='expired',digest=null where id=r.id;
      insert into private.recovery_events(request_id,event) values(r.id,'expired');
      r.id := null;
    end if;
    if op='request' then
      if r.id is null then
        insert into private.recoveries(subject) values(target)
          on conflict do nothing returning id into r.id;
        if r.id is not null then
          insert into private.recovery_events(request_id,event) values(r.id,'requested');
        end if;
      end if;
      return 'true';
    end if;
    if r.id is null or r.status<>'sent' then return 'false'; end if;
    if r.digest is distinct from key_hash then
      update private.recoveries set attempts=attempts+1,
        status=case when attempts>=4 then 'revoked' else status end,
        digest=case when attempts>=4 then null else digest end where id=r.id;
      insert into private.recovery_events(request_id,event)
        values(r.id,case when r.attempts>=4 then 'locked' else 'failed' end);
      return 'false';
    end if;
    update private.recoveries set status='redeemed',digest=args->>'session',
      expires_at=least(expires_at,now()+interval '10 minutes') where id=r.id;
    insert into private.recovery_events(request_id,event) values(r.id,'redeemed');
    return 'true';
  end if;

  if op in ('consume','valid') then
    select * into r from private.recoveries where digest=key_hash and status='redeemed'
      and expires_at>now() and not exists
      (select from private.recovery_admins a where a.user_id=subject) for update;
    if not found then return 'false'; end if;
    if op='valid' then return 'true'; end if;
    update private.recoveries set status='consumed',digest=null where id=r.id;
    insert into private.recovery_events(request_id,event) values(r.id,'consumed');
    return to_jsonb(r.subject);
  end if;

  select factor_id into factor from private.recovery_admins where user_id=actor_id;
  if not found then return 'false'; end if;
  if op='factor' then return to_jsonb(factor); end if;
  if factor is distinct from (args->>'factor')::uuid then return 'false'; end if;
  if op='list' then
    with expired as (
      update private.recoveries set status='expired',digest=null
      where digest is not null and expires_at<=now() returning id
    ) insert into private.recovery_events(request_id,event) select id,'expired' from expired;
    select coalesce(jsonb_agg(t),'[]') into result from (
      select x.id,u.email,x.created_at,x.status,x.expires_at,
        (select jsonb_agg(jsonb_build_object('event',e.event,'at',e.occurred_at,'actor',e.actor)
          order by e.id desc) from private.recovery_events e where request_id=x.id) as history
      from private.recoveries x join auth.users u on u.id=x.subject
      where strpos(lower(u.email),lower(coalesce(args->>'search','')))>0
        and (coalesce(args->>'filter','')='' or x.status=args->>'filter')
      order by x.created_at desc,x.id limit 25 offset greatest(0,(args->>'offset')::int)
    ) t;
    return result;
  end if;
  select * into r from private.recoveries where id=(args->>'id')::uuid for update;
  if not found or r.expires_at<=now() or exists
    (select from private.recovery_admins where user_id=r.subject) then return 'false'; end if;
  next_state := case
    when op='approve' and r.status='pending' then 'approved'
    when op='reject' and r.status in ('pending','approved') then 'rejected'
    when op='issue' and r.status='approved' and ttl between 1 and 60 then 'issued'
    when op='sent' and r.status='issued' then 'sent'
    when op='revoke' and r.status in ('issued','sent','redeemed') then 'revoked'
  end;
  if next_state is null then return 'false'; end if;
  update private.recoveries set status=next_state,
    digest=case op when 'issue' then key_hash when 'sent' then digest else null end,
    expires_at=case when op='issue' then now()+make_interval(mins=>ttl) else expires_at end
    where id=r.id;
  insert into private.recovery_events(request_id,actor,event) values(r.id,actor_id,next_state);
  if op='issue' then return (select to_jsonb(email) from auth.users where id=r.subject); end if;
  return 'true';
end $$;
revoke all on function public.recovery_command(text,jsonb) from public,anon,authenticated;
grant execute on function public.recovery_command(text,jsonb) to service_role;

-- Cancel outstanding requests when the account's email or password changes.
create function private.cancel_recovery() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  with changed as (
    update private.recoveries set status='revoked',digest=null where subject=new.id
      and status in ('pending','approved','issued','sent','redeemed') returning id
  ) insert into private.recovery_events(request_id,event) select id,'account_changed' from changed;
  return new;
end $$;
revoke all on function private.cancel_recovery() from public,anon,authenticated;
create trigger cancel_recovery after update of email,encrypted_password on auth.users
  for each row when (old.email is distinct from new.email or
    old.encrypted_password is distinct from new.encrypted_password)
  execute function private.cancel_recovery();
