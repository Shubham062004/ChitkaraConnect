begin;

alter table public.profiles add column deactivated_at timestamptz;

create function public.deactivate_my_account() returns void
language sql security definer set search_path='' as $$
  update public.profiles set deactivated_at=coalesce(deactivated_at, transaction_timestamp())
  where id=(select auth.uid())
$$;

create function public.reactivate_my_account() returns void
language sql security definer set search_path='' as $$
  update public.profiles p set deactivated_at=null
  where p.id=(select auth.uid()) and p.deactivated_at is not null
    and exists (
      select from auth.sessions s
      where s.user_id=p.id and s.id::text=(select auth.jwt()->>'session_id')
        and s.created_at>p.deactivated_at
    )
$$;
revoke all on function public.deactivate_my_account(),public.reactivate_my_account() from public,anon,authenticated;
grant execute on function public.deactivate_my_account(),public.reactivate_my_account() to authenticated;

create or replace function private.member(room uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(
    select from public.conversations c
    join public.profiles a on a.id=c.a and a.deactivated_at is null
    join public.profiles b on b.id=c.b and b.deactivated_at is null
    where c.id=room and not c.hidden
      and auth.uid() in (c.a,c.b) and (c.matched or c.requested or c.starter=auth.uid())
  )
$$;

alter policy participants on public.conversations using (private.member(id));

alter policy campus_directory on public.campus_groups using (
  exists (select from public.profiles where id=(select auth.uid()) and onboarding_complete and deactivated_at is null)
);
alter policy create_campus_group on public.campus_groups with check (
  exists (select from public.profiles where id=(select auth.uid()) and onboarding_complete and deactivated_at is null)
);
alter policy join_as_self on public.group_members with check (
  user_id=(select auth.uid()) and exists (
    select from public.profiles where id=(select auth.uid()) and onboarding_complete and deactivated_at is null
  )
);
alter policy update_own_profile on public.profiles using (id=(select auth.uid()) and deactivated_at is null);
alter policy avatar_insert on storage.objects with check (
  bucket_id='avatars' and name ~ ('^'||auth.uid()::text||'/[a-f0-9-]{36}\.jpg$')
  and exists (select from public.profiles where id=(select auth.uid()) and deactivated_at is null)
);

create function public.account_storage(p_user uuid)
returns table(bucket_id text,name text)
language sql stable security definer set search_path='' as $$
  select o.bucket_id,o.name from storage.objects o
  where (o.bucket_id='avatars' and split_part(o.name,'/',1)=p_user::text)
     or (o.bucket_id='chat-images' and o.owner_id=p_user::text)
  order by o.bucket_id,o.name limit 100
$$;
revoke all on function public.account_storage(uuid) from public,anon,authenticated;
grant execute on function public.account_storage(uuid) to service_role;

create or replace function public.deck(p_round uuid,p_queued uuid[])
returns table(id uuid, name text, age integer, hobbies text[], course text, avatar text)
language sql security definer set search_path='' as $$
  select p.id,p.name,p.age,p.hobbies,p.course,p.avatar
  from public.profiles p left join public.swipes s
    on s.swiper_id=auth.uid() and s.target_id=p.id
  where exists(select from public.profiles me where me.id=auth.uid() and me.onboarding_complete and me.deactivated_at is null)
    and p.onboarding_complete and p.deactivated_at is null and p.id<>auth.uid() and not private.blocked(auth.uid(),p.id)
    and (s.direction is null or (s.direction='left' and s.round_id<>p_round))
    and not (p.id=any(p_queued))
  order by (s.direction is not null),random() limit 10
$$;

create or replace function private.require_ready_pair() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if (select count(*) from public.profiles where id in (new.swiper_id,new.target_id)
      and onboarding_complete and deactivated_at is null) <> 2 then raise exception 'Profile unavailable'; end if;
  return new;
end $$;

commit;
