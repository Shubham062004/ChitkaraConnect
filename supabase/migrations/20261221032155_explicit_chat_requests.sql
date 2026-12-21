begin;

alter table public.conversations add column declined boolean not null default false;
alter table public.conversations add constraint declined_requests_are_closed
  check (not declined or (not matched and not replied));

-- Both participants see pending requests. A declined request remains visible to its sender.
create function private.request_visible(room uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select exists (
    select from public.conversations c
    join public.profiles a on a.id=c.a and a.deactivated_at is null
    join public.profiles b on b.id=c.b and b.deactivated_at is null
    where c.id=room and not c.hidden and auth.uid() in (c.a,c.b)
      and (not c.declined or c.starter=auth.uid())
  )
$$;
revoke all on function private.request_visible(uuid) from public,anon,authenticated;
grant execute on function private.request_visible(uuid) to authenticated;

-- Direct messages, receipts, photos and typing require an open conversation.
create or replace function private.member(room uuid) returns boolean
language sql stable security definer set search_path='' as $$
  select private.request_visible(room) and exists (
    select from public.conversations c where c.id=room and (c.matched or c.replied)
  )
$$;

alter policy participants on public.conversations using (private.request_visible(id));
alter policy room_upload on storage.objects with check (
  bucket_id='chat-images' and exists (
    select from public.conversations c where private.member(c.id)
      and name ~ ('^'||c.id::text||'/'||auth.uid()::text||'/[a-f0-9-]{36}\.jpg$')
  )
);
alter policy realtime_read on realtime.messages using (
  (extension='presence' and realtime.topic()='campus')
  or (extension='broadcast' and exists (
    select from public.conversations c where c.id::text=realtime.topic() and private.member(c.id)
  ))
);
alter policy realtime_write on realtime.messages with check (
  (extension='presence' and realtime.topic()='campus')
  or (extension='broadcast' and exists (
    select from public.conversations c where c.id::text=realtime.topic() and private.member(c.id)
  ))
);

create or replace function public.swipe(p_target uuid,p_direction text,p_round uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); room uuid;
begin
  if me is null or p_target is null or me=p_target then raise exception 'Profile unavailable'; end if;
  perform private.lock_pair(me,p_target);
  if private.blocked(me,p_target) then raise exception 'Profile unavailable'; end if;
  insert into public.swipes values(me,p_target,p_direction,p_round,now())
  on conflict(swiper_id,target_id) do update set direction=excluded.direction,
    round_id=p_round,created_at=now() where swipes.direction='left';
  if p_direction='left' then return null; end if;
  insert into public.conversations(a,b,starter,requested)
    values(least(me,p_target),greatest(me,p_target),me,true)
    on conflict(a,b) do nothing;
  select c.id into room from public.conversations c
    where c.a=least(me,p_target) and c.b=greatest(me,p_target)
      and not c.hidden and not c.declined;
  if room is null then raise exception 'Conversation unavailable'; end if;
  return jsonb_build_object('room',room);
end
$$;

create function public.respond_to_chat_request(p_room uuid,p_accept boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
  if me is null or p_accept is null then return false; end if;
  update public.conversations c set matched=p_accept,declined=not p_accept,updated_at=now()
    where c.id=p_room and me in (c.a,c.b) and c.starter<>me
      and not c.hidden and not c.declined and not c.matched and not c.replied
      and private.request_visible(c.id) and not private.blocked(c.a,c.b);
  return found;
end
$$;
revoke all on function public.respond_to_chat_request(uuid,boolean) from public,anon,authenticated;
grant execute on function public.respond_to_chat_request(uuid,boolean) to authenticated;

create or replace function public.send_message(p_room uuid,p_id uuid,p_body text,p_image text)
returns public.messages language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); c public.conversations; m public.messages;
begin
 perform pg_advisory_xact_lock(hashtextextended(me::text,1));
 select * into c from public.conversations where id=p_room and me in (a,b) for update;
 if not found or c.hidden or not private.member(p_room) then raise exception 'Conversation unavailable'; end if;
 select * into m from public.messages where id=p_id and sender=me and conversation_id=p_room;
 if found then return m; end if;
 if (select count(*) from public.messages where sender=me and created_at>clock_timestamp()-interval '15 seconds')>=12
 then raise exception 'Slow down and try again in a few seconds.'; end if;
 if p_image is not null and (p_image<>p_room::text||'/'||me::text||'/'||p_id::text||'.jpg' or
 not exists(select from storage.objects where bucket_id='chat-images' and name=p_image))
 then raise exception 'Image unavailable'; end if;
 insert into public.messages(id,conversation_id,sender,body,image) values(p_id,p_room,me,btrim(p_body),p_image)
 returning * into m;
 update public.conversations set requested=true,replied=replied or me<>starter,updated_at=m.created_at where id=p_room;
 return m;
end $$;

create or replace function public.close_room(p_room uuid,p_block boolean) returns void
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); c public.conversations;
begin
 select * into c from public.conversations where id=p_room and private.member(id);
 if not found then raise exception 'Conversation unavailable'; end if;
 perform private.lock_pair(c.a,c.b);
 if p_block then
   insert into public.blocks values(me,case when c.a=me then c.b else c.a end) on conflict do nothing;
 end if;
 delete from public.matches where conversation_id=p_room;
 update public.conversations set hidden=true,matched=false where id=p_room;
end $$;

drop function public.inbox();
create function public.inbox() returns table(room uuid,person jsonb,matched boolean,
 starter uuid,requested boolean,replied boolean,preview text,activity timestamptz,unread bigint,request_status text)
language sql stable security definer set search_path='' as $$
  select c.id,jsonb_build_object('id',p.id,'name',p.name,'age',p.age,'hobbies',p.hobbies,
    'course',p.course,'avatar',p.avatar),c.matched,c.starter,c.requested,c.replied,
    case when c.matched or c.replied then (select coalesce(m.body,'Photo') from public.messages m where m.conversation_id=c.id
     order by m.created_at desc,m.id desc limit 1) end,
    c.updated_at,case when c.matched or c.replied then (select count(*) from public.messages m where m.conversation_id=c.id
      and m.sender<>auth.uid() and m.seen_at is null) else 0 end,
    case when c.declined then 'declined' when c.matched or c.replied then 'accepted' else 'pending' end
  from public.conversations c join public.profiles p
    on p.id=case when auth.uid()=c.a then c.b else c.a end
  where private.request_visible(c.id) and p.onboarding_complete
  order by c.updated_at desc
$$;

revoke all on function public.inbox() from public,anon,authenticated;
grant execute on function public.inbox() to authenticated;
commit;
