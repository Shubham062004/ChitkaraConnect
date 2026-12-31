-- V2.1 staging only. Existing profile RLS limits edits to the owner.
alter table public.profiles add column discovery_paused boolean not null default false;
grant update(discovery_paused) on public.profiles to authenticated;

create or replace function public.deck(p_round uuid,p_queued uuid[])
returns table(id uuid, name text, age integer, hobbies text[], course text, avatar text)
language sql security definer set search_path='' as $$
  select p.id,p.name,p.age,p.hobbies,p.course,p.avatar
  from public.profiles p left join public.swipes s
    on s.swiper_id=auth.uid() and s.target_id=p.id
  where exists(select from public.profiles me where me.id=auth.uid() and me.onboarding_complete and me.deactivated_at is null and not me.discovery_paused)
    and p.onboarding_complete and p.deactivated_at is null and not p.discovery_paused and p.id<>auth.uid() and not private.blocked(auth.uid(),p.id)
    and (s.direction is null or (s.direction='left' and s.round_id<>p_round))
    and not (p.id=any(p_queued))
  order by (s.direction is not null),random() limit 10
$$;

-- Also protect direct RPCs and cards already loaded before a pause.
create or replace function private.require_ready_pair() returns trigger
language plpgsql security definer set search_path='' as $$
declare ready integer;
begin
  perform id from public.profiles
    where id in (new.swiper_id,new.target_id)
      and onboarding_complete and deactivated_at is null and not discovery_paused
    order by id for share;
  get diagnostics ready = row_count;
  if ready <> 2 then raise exception 'Profile unavailable'; end if;
  return new;
end $$;
