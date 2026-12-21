begin;

create table public.group_messages (
  id uuid primary key,
  group_id uuid not null references public.campus_groups on delete cascade,
  sender uuid not null default auth.uid() references public.profiles on delete cascade,
  sender_name text not null,
  body text not null check (char_length(body) between 1 and 2000 and body ~ '[^[:space:]]'),
  created_at timestamptz not null default clock_timestamp()
);
create index group_history on public.group_messages (group_id, created_at desc, id desc);
create index group_sends on public.group_messages (sender, created_at desc);
alter table public.group_messages enable row level security;
revoke all on public.group_messages from public, anon, authenticated;
grant select, insert(id,group_id,body) on public.group_messages to authenticated;

create function private.group_chat_member(group_id uuid) returns boolean
language sql stable security invoker set search_path='' as $$
  select exists(
    select from public.group_members m join public.profiles p on p.id=m.user_id
    where m.group_id=$1 and m.user_id=(select auth.uid())
      and p.onboarding_complete and p.deactivated_at is null
  )
$$;

create function private.group_sender_visible(sender uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and not private.blocked(auth.uid(),sender)
$$;

create policy read_joined_group on public.group_messages for select to authenticated
  using (private.group_chat_member(group_id) and private.group_sender_visible(sender));
create policy post_to_joined_group on public.group_messages for insert to authenticated
  with check (sender=(select auth.uid()) and private.group_chat_member(group_id));

create function private.prepare_group_post() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  select name into new.sender_name from public.profiles where id=auth.uid();
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,2));
  if (select count(*) from public.group_messages where sender=auth.uid()
      and created_at > clock_timestamp()-interval '15 seconds') >= 12 then
    raise exception 'Slow down and try again in a few seconds.';
  end if;
  return new;
end
$$;
create trigger prepare_group_post before insert on public.group_messages
  for each row execute function private.prepare_group_post();
revoke all on function private.prepare_group_post(),private.group_chat_member(uuid),
  private.group_sender_visible(uuid) from public,anon,authenticated;
grant execute on function private.group_chat_member(uuid),private.group_sender_visible(uuid) to authenticated;
alter publication supabase_realtime add table public.group_messages;
commit;
