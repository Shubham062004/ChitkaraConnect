create table public.notifications(
 id uuid primary key default gen_random_uuid(),
 recipient uuid not null references public.profiles on delete cascade,
 actor uuid references public.profiles on delete cascade,
 category text not null check(category in ('request','message','group','story','security')),
 title text not null,
 link text not null,
 created_at timestamptz not null default clock_timestamp(),
 seen boolean not null default false
);
create index student_notices on public.notifications(recipient,created_at desc);
create table public.notification_settings(
 student uuid primary key default auth.uid() references public.profiles on delete cascade,
 request boolean not null default true,message boolean not null default true,
 "group" boolean not null default true,story boolean not null default true,security boolean not null default true
);
alter table public.notifications enable row level security;
alter table public.notification_settings enable row level security;
revoke all on public.notifications,public.notification_settings from anon,authenticated,public;
grant select,update(seen) on public.notifications to authenticated;
grant select,insert,update on public.notification_settings to authenticated;
create policy personal_notices on public.notifications for select to authenticated using(recipient=auth.uid());
create policy read_notice on public.notifications for update to authenticated using(recipient=auth.uid()) with check(recipient=auth.uid());
create policy personal_settings on public.notification_settings for all to authenticated using(student=auth.uid()) with check(student=auth.uid());
alter publication supabase_realtime add table public.notifications;

create function private.notify_user(dest uuid,source_id uuid,kind text,label text,url text) returns void
language plpgsql security definer set search_path='' as $$
begin
 if dest is null or dest=source_id or (source_id is not null and private.blocked(dest,source_id)) then return; end if;
 if not exists(select from public.profiles where id=dest and not is_admin and deactivated_at is null) then return;end if;
 if exists(select from public.notification_settings n where n.student=dest and (to_jsonb(n)->>kind)::boolean=false) then return; end if;
 insert into public.notifications(recipient,actor,category,title,link) values(dest,source_id,kind,label,url);
end $$;
create function private.notify_activity() returns trigger language plpgsql security definer set search_path='' as $$
declare dest uuid;
begin
 if tg_table_name='messages' then
 select case when c.a=new.sender then c.b else c.a end into dest from public.conversations c where c.id=new.conversation_id;
 if not exists(select from public.chat_preferences p where p.student=dest and p.room=new.conversation_id and (muted or archived)) then
 perform private.notify_user(dest,new.sender,'message','New direct message','/chats/'||new.conversation_id);end if;
 elsif tg_table_name='conversations' then
 dest:=case when new.starter=new.a then new.b else new.a end;
 if not new.hidden and new.requested and not new.matched and not new.declined and (tg_op='INSERT' or old.cancelled) then
 perform private.notify_user(dest,new.starter,'request','New connection request','/chats?tab=requests');
 elsif tg_op='UPDATE' and new.matched and not old.matched then
 perform private.notify_user(new.starter,dest,'request','Connection accepted','/chats/'||new.id);
 end if;
 elsif tg_table_name='group_messages' then
 for dest in select user_id from public.group_members where group_id=new.group_id and state='active' loop
 perform private.notify_user(dest,new.sender,'group',case when new.mentioned=dest then 'You were mentioned' when new.announcement then 'Group announcement' else 'New group message' end,'/groups/'||new.group_id);end loop;
 elsif tg_table_name='group_members' then
 if new.state='invited' then perform private.notify_user(new.user_id,auth.uid(),'group','Group invitation','/groups');
 elsif new.state='requested' then perform private.notify_user((select owner_id from public.campus_groups where id=new.group_id),new.user_id,'group','Group join request','/groups/'||new.group_id);
 elsif new.state='active' and tg_op='UPDATE' and old.state='requested' then perform private.notify_user(new.user_id,auth.uid(),'group','Group request accepted','/groups/'||new.group_id);end if;
 elsif tg_table_name='stories' then
 for dest in select case when c.a=new.author then c.b else c.a end from public.conversations c
 where new.author in (c.a,c.b) and private.member(c.id) loop
 if (new.audience='connections' or exists(select from private.story_audience where story=new.id and student=dest))
 and not exists(select from private.story_mutes where student=dest and author=new.author and muted)
 then perform private.notify_user(dest,new.author,'story','New connection story','/chats?story='||new.id);end if;
 end loop;
 elsif tg_table_name='users' then
 perform private.notify_user(new.id,null,'security','Your account password changed','/profile');
 end if;
 return null;
end $$;
revoke all on function private.notify_user(uuid,uuid,text,text,text),private.notify_activity() from public,anon,authenticated;
create trigger message_notice after insert on public.messages for each row execute function private.notify_activity();
create trigger request_notice after insert or update of matched,cancelled on public.conversations for each row execute function private.notify_activity();
create trigger group_notice after insert on public.group_messages for each row execute function private.notify_activity();
create trigger membership_notice after insert or update of state on public.group_members for each row execute function private.notify_activity();
create constraint trigger story_notice after insert on public.stories deferrable initially deferred for each row execute function private.notify_activity();
create trigger password_notice after update of encrypted_password on auth.users for each row when(old.encrypted_password is distinct from new.encrypted_password) execute function private.notify_activity();
