alter table public.profiles add column admin_scope text not null default 'owner' check(admin_scope in ('owner','moderator'));
revoke update(admin_scope),insert(admin_scope) on public.profiles from public,anon,authenticated;
create table public.site_settings(
 singleton boolean primary key default true check(singleton),
 maintenance boolean not null default false,
 stories boolean not null default true,
 new_groups boolean not null default true,
 announcement text not null default '' check(length(announcement)<=300)
);
insert into public.site_settings default values;
alter table public.site_settings enable row level security;
revoke all on public.site_settings from public,anon,authenticated;
grant select on public.site_settings to authenticated;
create policy read_settings on public.site_settings for select to authenticated using(true);
create table private.admin_audit(
 id bigint generated always as identity primary key,actor uuid,action text not null,target uuid,
 created_at timestamptz not null default clock_timestamp()
);
alter table private.admin_audit enable row level security;
revoke all on private.admin_audit from public,anon,authenticated;
create function private.audit_decision() returns trigger language plpgsql security definer set search_path='' as $$
begin
 insert into private.admin_audit(actor,action,target) values(new.reviewer,'review/'||new.outcome,new.id);
 return new;
end $$;
revoke all on function private.audit_decision() from public,anon,authenticated;
create trigger audit_decision after update of outcome on public.safety_cases for each row when(new.outcome is not null) execute function private.audit_decision();
create function public.manage_site(p_action text,p_target uuid default null,p_value text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); scope text; result jsonb;
begin
 select admin_scope into scope from public.profiles where id=me and is_admin and deactivated_at is null;
 if scope is null then raise exception 'Forbidden';end if;
 if p_action='summary' then
 return jsonb_build_object('scope',scope,'students',(select count(*) from public.profiles where onboarding_complete),
 'groups',(select count(*) from public.campus_groups where not hidden),
 'open',(select count(*) from public.safety_cases where outcome is null),
 'appeals',(select count(*) from public.safety_cases where kind='appeal' and outcome is null),
 'restricted',(select count(*) from public.profiles where restricted_until>now()),
 'posts24h',(select count(*) from public.group_messages where created_at>now()-interval '1 day'),
 'dbTime',clock_timestamp(),'rls',not exists(select from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity),
 'realtime',exists(select from pg_publication_tables where pubname='supabase_realtime' and tablename='messages'),
 'settings',(select to_jsonb(s) from public.site_settings s));
 end if;
 if scope<>'owner' then raise exception 'Owner required';end if;
 if p_action='audit' then
 select jsonb_agg(to_jsonb(r)) into result from (select actor,action,target,created_at from private.admin_audit order by id desc limit 100) r;
 return coalesce(result,'[]');
 elsif p_action='students' then
 select jsonb_agg(to_jsonb(r)) into result from (select id,name,restricted_until>now() as limited from public.profiles where not is_admin and onboarding_complete
 and (coalesce(p_value,'')='' or position(lower(p_value) in lower(name))>0 or id::text=p_value) order by name limit 50) r;
 return coalesce(result,'[]');
 elsif p_action='groups' then
 select jsonb_agg(to_jsonb(r)) into result from (select id,name,hidden as limited from public.campus_groups
 where coalesce(p_value,'')='' or position(lower(p_value) in lower(name))>0 or id::text=p_value order by name limit 50) r;
 return coalesce(result,'[]');
 elsif p_action in ('maintenance','new_groups','stories','announcement') then
 update public.site_settings set maintenance=case when p_action='maintenance' then p_value::boolean else maintenance end,
 new_groups=case when p_action='new_groups' then p_value::boolean else new_groups end,
 stories=case when p_action='stories' then p_value::boolean else stories end,
 announcement=case when p_action='announcement' then btrim(p_value) else announcement end where singleton;
 elsif p_action in ('hide','restore_group') then
 update public.campus_groups set hidden=p_action='hide' where id=p_target;
 elsif p_action in ('ban','suspend','restore') then
 update public.profiles set restricted_until=case when p_action='restore' then null when p_action='ban' then 'infinity'::timestamptz else greatest(restricted_until,now()+interval '7 days') end
 where id=p_target and onboarding_complete and not is_admin;
 else raise exception 'Unknown action';end if;
 if not found then raise exception 'Unavailable';end if;
 insert into private.admin_audit(actor,action,target) values(me,case when p_action in ('maintenance','new_groups','stories') then p_action||'/'||p_value::boolean::text else p_action end,p_target);
 return 'true';
end $$;
revoke all on function public.manage_site(text,uuid,text) from public,anon;
grant execute on function public.manage_site(text,uuid,text) to authenticated;
create policy allow_new_groups on public.campus_groups as restrictive for insert to authenticated with check(exists(select from public.site_settings where new_groups and not maintenance));
create policy active_stories on public.stories as restrictive for select to authenticated using(exists(select from public.site_settings where stories and not maintenance));
create function private.feature_available(flag text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.site_settings where not maintenance and (flag<>'stories' or stories))
$$;
revoke all on function private.feature_available(text) from public,anon,authenticated;
grant execute on function private.feature_available(text) to authenticated;
create or replace function private.eligible() returns boolean language sql stable security definer set search_path='' as $$
  select private.feature_available('app') and exists(select from public.profiles where id=auth.uid() and onboarding_complete and not is_admin
    and deactivated_at is null and (restricted_until is null or restricted_until <= now()))
$$;
create or replace function private.compatible(x uuid,y uuid) returns boolean language sql stable security definer set search_path='' as $$
  select private.feature_available('app') and exists(select from public.profiles a join public.profiles b on b.id=y
    where a.id=x and a.onboarding_complete and b.onboarding_complete
    and a.deactivated_at is null and b.deactivated_at is null
    and (a.age < 18)=(b.age < 18)
    and (a.restricted_until is null or a.restricted_until<=now())
    and (b.restricted_until is null or b.restricted_until<=now()))
$$;
create or replace function private.can_view_story(item uuid) returns boolean language sql stable security definer set search_path='' as $$
 select private.feature_available('stories') and private.eligible() and exists(select from public.stories s where s.id=item and s.expires_at>now() and not s.removed and (
 s.author=auth.uid() or (private.story_room(s.author) is not null and (s.audience='connections'
 or exists(select from private.story_audience a where a.story=s.id and a.student=auth.uid()))
 and not exists(select from private.story_mutes m where m.student=auth.uid() and m.author=s.author and m.muted))))
$$;
create function private.check_stories_enabled() returns trigger language plpgsql security definer set search_path='' as $$
begin if not private.feature_available('stories') then raise exception 'Stories disabled';end if;return new;end $$;
revoke all on function private.check_stories_enabled() from public,anon,authenticated;
create trigger check_story_feature before insert on public.stories for each row execute function private.check_stories_enabled();
