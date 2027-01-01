create table public.chat_preferences(
 student uuid not null default auth.uid() references public.profiles on delete cascade,
 room uuid not null references public.conversations on delete cascade,
 pinned boolean not null default false,
 muted boolean not null default false,
 archived boolean not null default false,
 primary key(student,room)
);
alter table public.chat_preferences enable row level security;
revoke all on public.chat_preferences from anon,public,authenticated;
grant select,insert,update on public.chat_preferences to authenticated;
create policy private_preferences on public.chat_preferences for all to authenticated
 using(student=auth.uid() and private.member(room))
 with check(student=auth.uid() and private.member(room));
alter publication supabase_realtime add table public.chat_preferences;
