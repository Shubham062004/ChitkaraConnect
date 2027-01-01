alter table public.group_messages
 add column parent uuid references public.group_messages on delete set null,
 add column announcement boolean not null default false,
 add column mentioned uuid references public.profiles on delete set null,
 add column pinned boolean not null default false,
 add column reactions jsonb not null default '{}'::jsonb,
 add column removed boolean not null default false;
grant insert(parent,announcement,mentioned) on public.group_messages to authenticated;
create function private.group_manager(g uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.campus_groups c join public.group_members m on m.group_id=c.id
 where c.id=g and not c.hidden and m.user_id=auth.uid() and m.state='active'
 and (c.owner_id=auth.uid() or m.moderator) and private.eligible())
$$;
create function private.validate_post() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.announcement and not private.group_manager(new.group_id) then raise exception 'Forbidden'; end if;
 if new.parent is not null and not exists(select from public.group_messages p where p.id=new.parent and p.group_id=new.group_id and not p.removed and private.group_sender_visible(p.sender)) then raise exception 'Invalid reply'; end if;
 if new.mentioned is not null and not exists(select from public.group_members m where m.group_id=new.group_id and m.user_id=new.mentioned and m.state='active' and private.group_sender_visible(m.user_id)) then raise exception 'Invalid mention'; end if;
 return new;
end $$;
create trigger validate_post before insert on public.group_messages for each row execute function private.validate_post();
revoke all on function private.group_manager(uuid),private.validate_post() from public,anon,authenticated;
create function public.group_post_action(p_id uuid,p_action text)
returns public.group_messages language plpgsql security definer set search_path='' as $$
declare m public.group_messages; me uuid:=auth.uid();
begin
 select * into m from public.group_messages where id=p_id and not removed and private.group_sender_visible(sender) for update;
 if not found or not private.group_chat_member(m.group_id) or not exists(select from public.campus_groups where id=m.group_id and not hidden) then raise exception 'Unavailable';end if;
 if p_action='pin' and private.group_manager(m.group_id) then m.pinned:=not m.pinned;
 elsif p_action='remove' and (m.sender=me or private.group_manager(m.group_id)) then
  m.body:='Post removed';m.removed:=true;m.pinned:=false;m.reactions:='{}';m.announcement:=false;m.mentioned:=null;m.parent:=null;
 elsif p_action in ('👍','❤️','😂') then
  m.reactions:=case when m.reactions->>me::text=p_action then m.reactions-me::text else m.reactions||jsonb_build_object(me::text,p_action) end;
 else raise exception 'Forbidden'; end if;
 update public.group_messages set body=m.body,removed=m.removed,pinned=m.pinned,reactions=m.reactions,announcement=m.announcement,mentioned=m.mentioned,parent=m.parent where id=p_id returning * into m;
 return m;
end $$;
revoke all on function public.group_post_action(uuid,text) from public,anon;
grant execute on function public.group_post_action(uuid,text) to authenticated;
