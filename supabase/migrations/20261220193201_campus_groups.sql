begin;

create table public.campus_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name = btrim(name) and char_length(name) between 1 and 48 and name ~ '[^[:space:]]'),
  description text not null default '' check (char_length(description) <= 160),
  created_at timestamptz not null default now(),
  member_count integer not null default 0 check (member_count >= 0)
);
create unique index campus_groups_name on public.campus_groups (lower(name));
create table public.group_members (
  group_id uuid references public.campus_groups on delete cascade,
  user_id uuid default auth.uid() references public.profiles on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user on public.group_members (user_id, joined_at desc);

alter table public.campus_groups enable row level security;
alter table public.group_members enable row level security;
revoke all on public.campus_groups, public.group_members from public, anon, authenticated;
grant select, insert(name,description) on public.campus_groups to authenticated;
grant select, insert(group_id) on public.group_members to authenticated;

create policy campus_directory on public.campus_groups for select to authenticated
  using (exists (select from public.profiles where id = (select auth.uid())));
create policy create_campus_group on public.campus_groups for insert to authenticated
  with check (exists (select from public.profiles where id = (select auth.uid())));
create policy my_groups on public.group_members for select to authenticated
  using (user_id = (select auth.uid()));
create policy join_as_self on public.group_members for insert to authenticated
  with check (user_id = (select auth.uid()));

-- The caller creates their own membership in the same transaction.
create function private.join_created_group() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  insert into public.group_members(group_id) values (new.id);
  return new;
end $$;
create trigger join_created_group after insert on public.campus_groups
  for each row execute function private.join_created_group();

-- Publish accurate totals without making the membership roster public.
create function private.update_group_count() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.user_id is distinct from auth.uid() then raise exception 'Invalid member'; end if;
    update public.campus_groups set member_count = member_count + 1 where id = new.group_id;
  else
    update public.campus_groups set member_count = member_count - 1 where id = old.group_id;
  end if;
  return null;
end $$;
create trigger update_group_count after insert or delete on public.group_members
  for each row execute function private.update_group_count();

create view public.group_directory with (security_invoker=true) as
  select g.id, g.name, g.description, g.member_count, m.joined_at
  from public.campus_groups g left join public.group_members m
    on m.group_id = g.id and m.user_id = (select auth.uid());
revoke all on public.group_directory from public, anon, authenticated;
grant select on public.group_directory to authenticated;

create table public.group_messages (
  id uuid primary key default gen_random_uuid(),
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
grant select, insert(group_id,body) on public.group_messages to authenticated;

create function private.visible_group_sender(author uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and not private.blocked(auth.uid(),author)
$$;
create policy shared_group_history on public.group_messages for select to authenticated using (
  group_id in (select gm.group_id from public.group_members gm where gm.user_id = (select auth.uid()))
  and private.visible_group_sender(sender)
);
create policy post_to_joined_group on public.group_messages for insert to authenticated with check (
  sender=(select auth.uid()) and group_id in (
    select gm.group_id from public.group_members gm where gm.user_id = (select auth.uid())
  )
);

create function private.prepare_group_post() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  select name into new.sender_name from public.profiles where id = auth.uid();
  perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,2));
  if (select count(*) from public.group_messages where sender=auth.uid()
      and created_at > clock_timestamp()-interval '15 seconds') >= 12 then
    raise exception 'Slow down and try again in a few seconds.';
  end if;
  return new;
end $$;
create trigger prepare_group_post before insert on public.group_messages
  for each row execute function private.prepare_group_post();

revoke execute on function private.join_created_group(),private.update_group_count(),
  private.prepare_group_post(),private.visible_group_sender(uuid) from public,anon,authenticated;
grant execute on function private.visible_group_sender(uuid) to authenticated;
alter publication supabase_realtime add table public.group_messages;
commit;
