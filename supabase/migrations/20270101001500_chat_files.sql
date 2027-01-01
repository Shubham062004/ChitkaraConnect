insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('chat-files','chat-files',false,8388608,array['audio/webm','audio/mp4','audio/ogg','audio/mpeg','video/mp4','video/webm','application/pdf','text/plain']);
alter table public.messages add column attachment text, add column file_kind text;
create unique index private_file_path on public.messages(attachment) where attachment is not null;
create policy attach_in_chat on storage.objects for insert to authenticated
 with check(bucket_id='chat-files' and exists(select from public.conversations c where private.member(c.id)
 and name ~ ('^'||c.id::text||'/'||auth.uid()::text||'/[a-f0-9-]{36}$')));
create policy download_in_chat on storage.objects for select to authenticated
 using(bucket_id='chat-files' and exists(select from public.messages m where m.attachment=objects.name and m.removed_at is null));
-- The sender can verify their own pending upload. Only the recipient needs a message row.
create policy own_chat_file on storage.objects for select to authenticated
 using(bucket_id='chat-files' and owner_id=auth.uid()::text and split_part(name,'/',2)=auth.uid()::text);

create function public.send_attachment(p_room uuid,p_id uuid,p_label text,p_kind text,p_parent uuid)
returns public.messages language plpgsql security definer set search_path='' as $$
declare m public.messages; path text:=p_room::text||'/'||auth.uid()::text||'/'||p_id::text;
begin
 if auth.uid() is null or not private.member(p_room) or p_kind is null or p_kind not in ('audio','video','document')
 or p_label is null or length(btrim(p_label)) not between 1 and 120 or not exists(
 select from storage.objects where name=path and owner_id=auth.uid()::text and bucket_id='chat-files')
 then raise exception 'Attachment unavailable'; end if;
 if p_parent is null then m:=public.send_message(p_room,p_id,p_label,null);
 else m:=public.send_reply(p_room,p_id,p_label,null,p_parent); end if;
 if m.attachment=path then return m; end if;
 if m.created_at<transaction_timestamp() or m.removed_at is not null then raise exception 'Invalid attachment'; end if;
 update public.messages set attachment=path,file_kind=p_kind,revision=revision+1 where id=p_id returning * into m;
 return m;
end $$;
revoke all on function public.send_attachment(uuid,uuid,text,text,uuid) from public,anon;
grant execute on function public.send_attachment(uuid,uuid,text,text,uuid) to authenticated;
create or replace function public.account_storage(p_user uuid)
returns table(bucket_id text,name text)
language sql stable security definer set search_path='' as $$
  select o.bucket_id,o.name from storage.objects o
  where (o.bucket_id='avatars' and split_part(o.name,'/',1)=p_user::text)
     or (o.bucket_id in ('chat-images','chat-files') and o.owner_id=p_user::text)
  order by o.bucket_id,o.name limit 100
$$;
