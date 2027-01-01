alter table public.profiles add column restricted_until timestamptz;
revoke update(restricted_until),insert(restricted_until) on public.profiles from public,anon,authenticated;
create function private.eligible() returns boolean language sql stable security definer set search_path='' as $$
  select exists(select from public.profiles where id=auth.uid() and onboarding_complete and not is_admin
    and deactivated_at is null and (restricted_until is null or restricted_until <= now()))
$$;
create function private.compatible(x uuid,y uuid) returns boolean language sql stable security definer set search_path='' as $$
  select exists(select from public.profiles a join public.profiles b on b.id=y
    where a.id=x and a.onboarding_complete and b.onboarding_complete
    and a.deactivated_at is null and b.deactivated_at is null
    and (a.age < 18)=(b.age < 18)
    and (a.restricted_until is null or a.restricted_until<=now())
    and (b.restricted_until is null or b.restricted_until<=now()))
$$;
revoke all on function private.eligible(),private.compatible(uuid,uuid) from public,anon,authenticated;
grant execute on function private.eligible() to authenticated;
alter table public.campus_groups add column hidden boolean not null default false;
create policy visible_groups on public.campus_groups as restrictive for select to authenticated using(not hidden);
create policy visible_members on public.group_members as restrictive for all to authenticated
  using(exists(select from public.campus_groups g where g.id=group_id))
  with check(exists(select from public.campus_groups g where g.id=group_id));
create policy eligible_groups on public.campus_groups as restrictive for all to authenticated using(private.eligible()) with check(private.eligible());
create policy eligible_members on public.group_members as restrictive for all to authenticated using(private.eligible()) with check(private.eligible());
create policy eligible_group_messages on public.group_messages as restrictive for all to authenticated using(private.eligible()) with check(private.eligible());
create policy eligible_presence on realtime.messages as restrictive for all to authenticated using(private.eligible()) with check(private.eligible());

create or replace function private.request_visible(room uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select from public.conversations c
    join public.profiles a on a.id=c.a and a.deactivated_at is null
    join public.profiles b on b.id=c.b and b.deactivated_at is null
    where c.id=room and private.compatible(c.a,c.b) and not c.hidden and auth.uid() in (c.a,c.b)
      and (not c.declined or c.starter=auth.uid())
  )
$$;
create or replace function public.deck(p_round uuid,p_queued uuid[])
returns table(id uuid, name text, age integer, hobbies text[], course text, avatar text)
language sql security definer set search_path='' as $$
  select p.id,p.name,p.age,p.hobbies,p.course,p.avatar
  from public.profiles p left join public.swipes s
    on s.swiper_id=auth.uid() and s.target_id=p.id
  where exists(select from public.profiles me where me.id=auth.uid() and me.onboarding_complete and me.deactivated_at is null and not me.discovery_paused)
    and p.onboarding_complete and p.deactivated_at is null and not p.discovery_paused and p.id<>auth.uid() and private.compatible(auth.uid(),p.id) and not private.blocked(auth.uid(),p.id)
    and (s.direction is null or (s.direction='left' and s.round_id<>p_round))
    and not (p.id=any(p_queued))
  order by (s.direction is not null),random() limit 10
$$;

-- Also protect direct RPCs and cards already loaded before a pause.
create or replace function private.require_ready_pair() returns trigger
language plpgsql security definer set search_path='' as $$
declare ready integer;
begin
  if not private.compatible(new.swiper_id,new.target_id) then raise exception 'Profile unavailable'; end if;
  if new.direction='right' and (select count(*) from public.swipes where swiper_id=new.swiper_id and direction='right' and created_at>now()-interval '1 minute')>=20 then
    raise exception 'Slow down and try again.';
  end if;
  perform id from public.profiles
    where id in (new.swiper_id,new.target_id)
      and onboarding_complete and deactivated_at is null and not discovery_paused
    order by id for share;
  get diagnostics ready = row_count;
  if ready <> 2 then raise exception 'Profile unavailable'; end if;
  return new;
end $$;
create function private.keep_age_band() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if old.age is not null and (new.age is null or (old.age<18)<>(new.age<18)) and auth.uid() is not null
    then raise exception 'Contact the owner to change age group'; end if;
  return new;
end $$;
revoke all on function private.keep_age_band() from public,anon,authenticated;
create trigger age_band before update of age on public.profiles for each row execute function private.keep_age_band();

create table public.safety_cases (
 id uuid primary key default gen_random_uuid(),
 reporter uuid references public.profiles on delete set null,
 subject uuid references public.profiles on delete set null,
 kind text not null check(kind in ('profile','avatar','message','photo','group','group_message','appeal')),
 target uuid not null,
 reason text not null check(char_length(btrim(reason)) between 3 and 500),
 evidence text,
 created_at timestamptz not null default now(),
 outcome text check(outcome in ('dismiss','suspend','ban','restore','hide_group')),
 resolved_at timestamptz,
 reviewer uuid references public.profiles on delete set null
);
create unique index pending_case on public.safety_cases(reporter,kind,target) where outcome is null;
create index case_queue on public.safety_cases(created_at) where outcome is null;
alter table public.safety_cases enable row level security;
revoke all on public.safety_cases from anon,authenticated,public;
grant select on public.safety_cases to authenticated;
create policy admin_queue on public.safety_cases for select to authenticated using (exists(select from public.admin_dashboard));
create function public.submit_case(p_kind text,p_target uuid,p_reason text) returns uuid
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); accused uuid; excerpt text; result uuid;
begin
  if me is null or p_target is null or p_reason is null or char_length(btrim(p_reason)) not between 3 and 500 then raise exception 'Invalid report'; end if;
  perform pg_advisory_xact_lock(hashtextextended(me::text,4));
  if p_kind='appeal' then
    select id into accused from public.profiles where id=me and id=p_target and restricted_until>now();
    if accused is null then raise exception 'No restriction'; end if;
  else
    if not private.eligible() then raise exception 'Unavailable'; end if;
    if (select count(*) from public.safety_cases where reporter=me and kind<>'appeal' and created_at>now()-interval '1 hour')>=8 then raise exception 'Report limit'; end if;
    if p_kind in ('profile','avatar') then
      select id,case when p_kind='avatar' then avatar else name end into accused,excerpt from public.profiles
      where id=p_target and private.compatible(me,id) and not private.blocked(me,id)
      and (not discovery_paused or exists(select from public.conversations c where me in(c.a,c.b) and p_target in(c.a,c.b) and private.request_visible(c.id)));
    elsif p_kind in ('message','photo') then
      select sender,coalesce(body,image) into accused,excerpt from public.messages
        where id=p_target and private.member(conversation_id) and (image is not null)=(p_kind='photo');
    elsif p_kind='group_message' then
      select sender,body into accused,excerpt from public.group_messages where id=p_target
        and exists(select from public.campus_groups g where g.id=group_id and not g.hidden) and private.group_chat_member(group_id) and private.group_sender_visible(sender);
    elsif p_kind='group' then
      select name into excerpt from public.campus_groups where id=p_target and not hidden;
    end if;
    if excerpt is null or accused=me then raise exception 'Unavailable'; end if;
  end if;
  insert into public.safety_cases(reporter,subject,kind,target,reason,evidence) values(me,accused,p_kind,p_target,btrim(p_reason),excerpt) returning id into result;
  return result;
end $$;
create function public.decide_case(p_case uuid,p_action text) returns boolean
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); item public.safety_cases;
begin
  if not exists(select from public.profiles where id=me and is_admin and deactivated_at is null) then raise exception 'Forbidden'; end if;
  select * into item from public.safety_cases where id=p_case and outcome is null for update;
  if not found or p_action is null or p_action not in ('dismiss','suspend','ban','restore','hide_group') then return false; end if;
  if p_action='hide_group' then
    if item.kind<>'group' then return false; end if;
    update public.campus_groups set hidden=true where id=item.target and not hidden;
    if not found then return false; end if;
  elsif p_action<>'dismiss' then
    if (item.kind='appeal')<>(p_action='restore') or item.subject is null then return false; end if;
    update public.profiles set restricted_until=case when p_action='restore' then null
      when p_action='ban' then 'infinity'::timestamptz else greatest(restricted_until,now()+interval '7 days') end
      where id=item.subject and not is_admin and (p_action<>'restore' or not exists(select from public.safety_cases newer where newer.subject=item.subject and newer.outcome in ('ban','suspend') and newer.resolved_at>item.created_at));
    if not found then return false; end if;
  end if;
  update public.safety_cases set outcome=p_action,reviewer=me,resolved_at=now() where id=p_case;
  return true;
end $$;
revoke all on function public.submit_case(text,uuid,text),public.decide_case(uuid,text) from public,anon;
grant execute on function public.submit_case(text,uuid,text),public.decide_case(uuid,text) to authenticated;
