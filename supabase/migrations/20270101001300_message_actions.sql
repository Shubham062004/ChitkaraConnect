alter table public.messages
 add column reply_to uuid references public.messages on delete set null,
 add column edited_at timestamptz,
 add column removed_at timestamptz,
 add column reactions jsonb not null default '{}'::jsonb,
 add column revision integer not null default 0;

create function public.message_action(p_id uuid,p_action text,p_value text)
returns public.messages language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); m public.messages;
begin
 select * into m from public.messages where id=p_id and private.member(conversation_id) for update;
 if not found or me is null or m.removed_at is not null then raise exception 'Message unavailable'; end if;
 if p_action='react' and p_value in ('❤️','👍','😂','😮','😢','🙏') then
   m.reactions:=case when m.reactions->>me::text=p_value then m.reactions-me::text else m.reactions||jsonb_build_object(me::text,p_value) end;
 elsif m.sender=me and p_action='edit' and m.body is not null and length(btrim(p_value)) between 1 and 2000 then
   m.body:=btrim(p_value);m.edited_at:=clock_timestamp();
 elsif m.sender=me and p_action='remove' then
   m.body:='Message removed';m.image:=null;m.reactions:='{}';m.reply_to:=null;m.removed_at:=clock_timestamp();
 else raise exception 'Action unavailable';
 end if;
 update public.messages set body=m.body,image=m.image,reactions=m.reactions,reply_to=m.reply_to,edited_at=m.edited_at,removed_at=m.removed_at,revision=m.revision+1
 where id=p_id returning * into m;
 return m;
end $$;
create function public.send_reply(p_room uuid,p_id uuid,p_body text,p_image text,p_parent uuid)
returns public.messages language plpgsql security definer set search_path='' as $$
declare m public.messages;
begin
 if auth.uid() is null or not private.member(p_room) or not exists(select from public.messages where id=p_parent and conversation_id=p_room and removed_at is null) then raise exception 'Message unavailable'; end if;
 m:=public.send_message(p_room,p_id,p_body,p_image);
 if m.reply_to=p_parent then return m; end if;
 if m.id is null or m.reply_to is not null or m.id=p_parent or m.created_at<transaction_timestamp() then raise exception 'Invalid reply'; end if;
 update public.messages set reply_to=p_parent,revision=revision+1 where id=p_id returning * into m;
 return m;
end $$;
revoke all on function public.message_action(uuid,text,text),public.send_reply(uuid,uuid,text,text,uuid) from public,anon;
grant execute on function public.message_action(uuid,text,text),public.send_reply(uuid,uuid,text,text,uuid) to authenticated;
