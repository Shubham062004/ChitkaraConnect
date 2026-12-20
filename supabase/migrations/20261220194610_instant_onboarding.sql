begin;

-- Keep the existing avatar object path. Completion is derived and cannot be forged.
alter table public.profiles
  alter column name drop not null,
  alter column age drop not null,
  alter column hobbies drop not null,
  alter column course drop not null,
  alter column avatar drop not null,
  add column email text,
  add column onboarding_complete boolean generated always as (
    name is not null and age is not null and hobbies is not null
    and course is not null and avatar is not null
  ) stored,
  add constraint profile_all_or_empty check (
    num_nonnulls(name, age, hobbies, course, avatar) in (0, 5)
  ),
  add constraint profile_nonblank check (
    name ~ '[^[:space:]]' and course ~ '[^[:space:]]' and btrim(course) <> 'Other'
  );

-- The campus_only trigger already guards inserts and changes. Reinstall it
-- explicitly so the domain rule stays in effect on upgraded databases.
create or replace function private.campus_only() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.email is null or lower(new.email) !~ '^[^@[:space:]]+@chitkara\.edu\.in$'
     or new.is_anonymous is true then
    raise exception 'Use your @chitkara.edu.in email.';
  end if;
  return new;
end $$;
drop trigger if exists campus_only on auth.users;
create trigger campus_only before insert or update of email on auth.users
  for each row execute function private.campus_only();

create function private.sync_campus_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(id, email) values (new.id, new.email)
    on conflict (id) do update set email = excluded.email;
  return new;
end $$;
revoke all on function private.sync_campus_profile() from public, anon, authenticated;
create trigger sync_campus_profile after insert or update of email on auth.users
  for each row execute function private.sync_campus_profile();

insert into public.profiles(id, email)
  select id, email from auth.users
  on conflict (id) do update set email = excluded.email;
alter table public.profiles alter column email set not null;

-- The email is always sourced from Auth, even for an upsert of a missing row.
create function private.own_email() returns text
language sql stable security definer set search_path = '' as $$
  select email::text from auth.users where id = auth.uid()
$$;
revoke all on function private.own_email() from public, anon;
grant execute on function private.own_email(), private.valid_hobbies(text[]) to authenticated;
alter table public.profiles alter column email set default private.own_email();

drop policy relevant_profiles on public.profiles;
create policy own_profile on public.profiles for select to authenticated
  using (id = (select auth.uid()));
create policy insert_own_profile on public.profiles for insert to authenticated
  with check (id = (select auth.uid()) and exists (
    select from storage.objects o where o.bucket_id='avatars' and o.name=profiles.avatar
  ));
create policy update_own_profile on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()) and exists (
    select from storage.objects o where o.bucket_id='avatars' and o.name=profiles.avatar
  ));
grant insert(id, name, age, hobbies, course, avatar),
  update(name, age, hobbies, course, avatar) on public.profiles to authenticated;

create or replace function public.save_profile(
  p_name text, p_age integer, p_hobbies text[], p_course text, p_avatar text
) returns void language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.profiles(id, name, age, hobbies, course, avatar)
    values(auth.uid(), btrim(p_name), p_age, p_hobbies, btrim(p_course), p_avatar)
  on conflict(id) do update set name=excluded.name, age=excluded.age,
    hobbies=excluded.hobbies, course=excluded.course, avatar=excluded.avatar;
end $$;

-- Do not return email or unfinished profiles to other people.
drop function public.deck(uuid, uuid[]);
create function public.deck(p_round uuid,p_queued uuid[])
returns table(id uuid, name text, age integer, hobbies text[], course text, avatar text)
language sql security definer set search_path='' as $$
  select p.id,p.name,p.age,p.hobbies,p.course,p.avatar
  from public.profiles p left join public.swipes s
    on s.swiper_id=auth.uid() and s.target_id=p.id
  where exists(select from public.profiles me where me.id=auth.uid() and me.onboarding_complete)
    and p.onboarding_complete and p.id<>auth.uid() and not private.blocked(auth.uid(),p.id)
    and (s.direction is null or (s.direction='left' and s.round_id<>p_round))
    and not (p.id=any(p_queued))
  order by (s.direction is not null),random() limit 10
$$;
revoke all on function public.deck(uuid,uuid[]) from public,anon;
grant execute on function public.deck(uuid,uuid[]) to authenticated;

create or replace function public.inbox() returns table(room uuid,person jsonb,matched boolean,
 starter uuid,requested boolean,replied boolean,preview text,activity timestamptz,unread bigint)
language sql stable security definer set search_path='' as $$
  select c.id,jsonb_build_object('id',p.id,'name',p.name,'age',p.age,'hobbies',p.hobbies,
    'course',p.course,'avatar',p.avatar),c.matched,c.starter,c.requested,c.replied,
    (select coalesce(m.body,'Photo') from public.messages m where m.conversation_id=c.id
     order by m.created_at desc,m.id desc limit 1),
    c.updated_at,(select count(*) from public.messages m where m.conversation_id=c.id
      and m.sender<>auth.uid() and m.seen_at is null)
  from public.conversations c join public.profiles p
    on p.id=case when auth.uid()=c.a then c.b else c.a end
  where private.member(c.id) and p.onboarding_complete
  order by c.updated_at desc
$$;

create function private.require_ready_pair() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if (select count(*) from public.profiles where id in (new.swiper_id,new.target_id)
      and onboarding_complete) <> 2 then raise exception 'Profile unavailable'; end if;
  return new;
end $$;
revoke all on function private.require_ready_pair() from public,anon,authenticated;
create trigger ready_pair before insert or update on public.swipes
  for each row execute function private.require_ready_pair();

alter policy campus_directory on public.campus_groups using (
  exists (select from public.profiles where id=(select auth.uid()) and onboarding_complete)
);
alter policy create_campus_group on public.campus_groups with check (
  exists (select from public.profiles where id=(select auth.uid()) and onboarding_complete)
);
alter policy join_as_self on public.group_members with check (
  user_id=(select auth.uid()) and exists (
    select from public.profiles where id=(select auth.uid()) and onboarding_complete
  )
);
commit;
