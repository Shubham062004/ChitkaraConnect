-- Staging only. Never expose the reverse block list or private profile fields.
create function public.my_blocks() returns table(user_id uuid, display_name text)
language sql stable security definer set search_path='' as $$
  select b.blocked, case when p.deactivated_at is null then p.name else null end
  from public.blocks b
  join public.profiles p on p.id=b.blocked
  join public.profiles me on me.id=b.blocker
  where b.blocker=auth.uid() and me.onboarding_complete and me.deactivated_at is null
  order by 2 nulls last, b.blocked
$$;

create function public.unblock_student(p_target uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
  if p_target is null or p_target=me or not exists(
    select from public.profiles where id=me and onboarding_complete and deactivated_at is null
  ) then return false; end if;
  perform private.lock_pair(me,p_target);
  -- Do not restore old rooms, photos, requests, swipes or matches.
  delete from public.blocks where blocker=me and blocked=p_target;
  return found;
end $$;
revoke all on function public.my_blocks(),public.unblock_student(uuid) from public,anon;
grant execute on function public.my_blocks(),public.unblock_student(uuid) to authenticated;
