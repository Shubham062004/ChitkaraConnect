create table private.push_devices (
 endpoint text primary key check(length(endpoint)<2048),
 student uuid not null references public.profiles on delete cascade,
 device jsonb not null,
 active boolean not null default true
);
create index push_owner on private.push_devices(student);
alter table private.push_devices enable row level security;
revoke all on private.push_devices from anon,authenticated,public;
create table private.push_delivery(
 token uuid primary key default gen_random_uuid(),
 notice uuid unique not null references public.notifications on delete cascade,
 claimed boolean not null default false,
 created_at timestamptz not null default clock_timestamp()
);
alter table private.push_delivery enable row level security;
revoke all on private.push_delivery from anon,authenticated,public;

create function public.save_push_device(p_device jsonb,p_enable boolean) returns boolean language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); dest text:=p_device->>'endpoint';
begin
 if not private.eligible() or me is null or p_enable is null or dest is null or length(p_device::text)>4096 or
 dest !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/[a-zA-Z0-9_:/?=&.%-]+$' then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended(me::text,55));
 if p_enable and (select count(*) from private.push_devices where student=me and active and endpoint<>dest)>=5 then return false;end if;
 insert into private.push_devices values(dest,me,p_device,p_enable)
 on conflict(endpoint) do update set active=excluded.active,device=excluded.device where push_devices.student=me;
 return found;
end $$;
revoke all on function public.save_push_device(jsonb,boolean) from public,anon;
grant execute on function public.save_push_device(jsonb,boolean) to authenticated;

create function public.claim_push(p_token uuid) returns setof jsonb language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
 update private.push_delivery set claimed=true where token=p_token and not claimed and created_at>now()-interval '3 minutes' returning notice into target;
 return query select d.device from public.notifications n join private.push_devices d on n.recipient=d.student
 join public.profiles p on p.id=n.recipient where n.id=target and d.active and not n.seen and p.deactivated_at is null and not p.is_admin;
end $$;
revoke all on function public.claim_push(uuid) from public,anon,authenticated;
grant execute on function public.claim_push(uuid) to service_role;

-- Local test databases omit hosted extensions. Store the signing pair only in Vault.
create function public.vapid_config(p_pair jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare pair jsonb;
begin
 perform pg_advisory_xact_lock(440755);
 select decrypted_secret::jsonb into pair from vault.decrypted_secrets where name='chitconnect_web_push';
 if pair is null then
 perform vault.create_secret(p_pair::text,'chitconnect_web_push');
 pair:=p_pair;
 end if;
 return pair;
end $$;
revoke all on function public.vapid_config(jsonb) from public,anon,authenticated;
grant execute on function public.vapid_config(jsonb) to service_role;
create table private.push_config(
 id boolean primary key default true check(id),endpoint text not null
);
alter table private.push_config enable row level security;
revoke all on private.push_config from public,anon,authenticated;
create function private.queue_delivery() returns trigger language plpgsql security definer set search_path='' as $$
declare job uuid; destination text;
begin
 if not exists(select from private.push_devices where student=new.recipient and active) then return null;end if;
 select endpoint into destination from private.push_config where id;
 if destination is null then return null;end if;
 insert into private.push_delivery(notice) values(new.id) returning token into job;
 perform net.http_post(url:=destination,body:=jsonb_build_object('token',job),timeout_milliseconds:=10000);
 return null;
exception when others then return null;
end $$;
revoke all on function private.queue_delivery() from public,anon,authenticated;
create trigger push_delivery after insert on public.notifications for each row execute function private.queue_delivery();
do $$begin
 if exists(select from pg_available_extensions where name='pg_net') then
 create extension if not exists pg_net;
 end if;
end $$;
