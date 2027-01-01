alter table public.conversations add column cancelled boolean not null default false;
alter table public.swipes add column withdrawn boolean not null default false,add column last_request_at timestamptz;
create or replace function private.require_ready_pair() returns trigger
language plpgsql security definer set search_path='' as $$
declare ready integer;
begin
  if tg_op='UPDATE' and new.withdrawn then return new; end if;
  if new.direction='right' and exists(select from public.swipes s where s.swiper_id=new.swiper_id and s.target_id=new.target_id and s.last_request_at>now()-interval '1 minute' and (s.withdrawn or s.direction='left'))
    then raise exception 'Please wait before sending another request'; end if;
  if new.direction='right' then new.last_request_at:=now(); end if;
  if not private.compatible(new.swiper_id,new.target_id) then raise exception 'Profile unavailable'; end if;
  if new.direction='right' and (select count(*) from public.swipes where swiper_id=new.swiper_id and coalesce(last_request_at,case when direction='right' then created_at end)>now()-interval '1 minute')>=20 then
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
create or replace function public.swipe(p_target uuid,p_direction text,p_round uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); room uuid;
begin
  if me is null or p_target is null or me=p_target then raise exception 'Profile unavailable'; end if;
  perform private.lock_pair(me,p_target);
  if private.blocked(me,p_target) then raise exception 'Profile unavailable'; end if;
  insert into public.swipes values(me,p_target,p_direction,p_round,now())
  on conflict(swiper_id,target_id) do update set direction=excluded.direction,
    withdrawn=false,round_id=p_round,created_at=now() where swipes.direction='left' or swipes.withdrawn;
  if p_direction='left' then return null; end if;
  insert into public.conversations(a,b,starter,requested)
    values(least(me,p_target),greatest(me,p_target),me,true)
    on conflict(a,b) do update set starter=excluded.starter,hidden=false,cancelled=false,requested=true,updated_at=now()
      where conversations.cancelled and not conversations.declined and not conversations.matched and not conversations.replied;
  select c.id into room from public.conversations c
    where c.a=least(me,p_target) and c.b=greatest(me,p_target)
      and not c.hidden and not c.declined;
  if room is null then raise exception 'Conversation unavailable'; end if;
  return jsonb_build_object('room',room);
end
$$;
create function public.retract_swipe(p_target uuid,p_round uuid,p_room uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); choice public.swipes;
begin
 if me is null or p_target is null or me=p_target or not private.eligible() or (p_round is null and p_room is null) then return false; end if;
 perform private.lock_pair(me,p_target);
 select * into choice from public.swipes where swiper_id=me and target_id=p_target and not withdrawn for update;
 if not found or (p_round is not null and choice.round_id<>p_round) then return false; end if;
 if choice.direction='right' then
   update public.conversations c set hidden=true,cancelled=true,updated_at=now()
   where c.starter=me and p_target in(c.a,c.b) and (p_room is null or p_room=c.id)
     and not c.hidden and not c.matched and not c.replied and not c.declined;
   if not found then return false; end if;
 elsif p_room is not null then return false;
 end if;
 update public.swipes set withdrawn=true,round_id=gen_random_uuid()
 where swiper_id=me and target_id=p_target;
 return true;
end $$;
revoke all on function public.retract_swipe(uuid,uuid,uuid) from public,anon;
grant execute on function public.retract_swipe(uuid,uuid,uuid) to authenticated;
create or replace function public.deck(p_round uuid,p_queued uuid[])
returns table(id uuid, name text, age integer, hobbies text[], course text, avatar text)
language sql security definer set search_path='' as $$
  select p.id,p.name,p.age,p.hobbies,p.course,p.avatar
  from public.profiles p left join public.swipes s
    on s.swiper_id=auth.uid() and s.target_id=p.id
  where exists(select from public.profiles me where me.id=auth.uid() and me.onboarding_complete and me.deactivated_at is null and not me.discovery_paused)
    and p.onboarding_complete and p.deactivated_at is null and not p.discovery_paused and p.id<>auth.uid() and private.compatible(auth.uid(),p.id) and not private.blocked(auth.uid(),p.id)
    and (s.withdrawn or s.direction is null or (s.direction='left' and s.round_id<>p_round))
    and not (p.id=any(p_queued))
  order by (s.direction is not null),random() limit 10
$$;
create or replace function public.explore(p_round uuid,p_queued uuid[],p_campus text,p_course text,p_hobby text,p_min integer,p_max integer)
returns setof jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',p.id,'name',p.name,'age',p.age,'hobbies',p.hobbies,'course',p.course,'avatar',p.avatar)||private.card_details(p)
 from public.profiles me join public.profiles p on p.id<>me.id
 left join public.swipes s on s.swiper_id=me.id and s.target_id=p.id
 where me.id=auth.uid() and not me.discovery_paused and not p.discovery_paused
 and private.compatible(me.id,p.id) and not private.blocked(me.id,p.id)
 and (s.withdrawn or s.direction is null or (s.direction='left' and s.round_id<>p_round))
 and not (p.id=any(p_queued))
 and (p_campus is null or p.campus=p_campus)
 and (p_course is null or lower(p.course)=lower(p_course))
 and (p_hobby is null or exists(select from unnest(p.hobbies) h where lower(h)=lower(p_hobby)))
 and p.age between p_min and p_max
 order by (s.direction is not null),
 (select count(*) from unnest(p.hobbies) h where lower(h) in (select lower(v) from unnest(me.hobbies) v)) desc,random() limit 10
$$;
