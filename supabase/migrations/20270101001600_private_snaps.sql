-- Only metadata travels through the message feed. Payloads have no public URL.
alter table public.messages add column snap_once boolean,add column opened_at timestamptz,add column expires_at timestamptz;
create table private.snap_payloads(
 id uuid primary key references public.messages on delete cascade,
 expires_at timestamptz not null,
 mime text not null check(mime in ('image/jpeg','video/mp4','video/webm')),
 content bytea not null check(octet_length(content) between 12 and 2097152)
);
create index snap_expiry on private.snap_payloads(expires_at);
alter table private.snap_payloads enable row level security;
revoke all on private.snap_payloads from public,anon,authenticated;
create function public.send_snap(p_room uuid,p_id uuid,p_once boolean,p_mime text,p_base64 text)
returns public.messages language plpgsql security definer set search_path='' as $$
declare m public.messages; raw bytea;
begin
 if auth.uid() is null or not private.member(p_room) or p_once is null or p_base64 is null or length(p_base64)>2796204 then raise exception 'Snap unavailable'; end if;
 raw:=decode(p_base64,'base64');
 if not ((p_mime='image/jpeg' and substring(raw,1,3)=decode('ffd8ff','hex')) or
         (p_mime='video/mp4' and substring(raw,5,4)=decode('66747970','hex')) or
         (p_mime='video/webm' and substring(raw,1,4)=decode('1a45dfa3','hex'))) then raise exception 'Invalid media'; end if;
 perform pg_advisory_xact_lock(12700931);
 if (select coalesce(sum(octet_length(content)),0) from private.snap_payloads)+octet_length(raw)>50331648 then raise exception 'Snap storage full'; end if;
 m:=public.send_message(p_room,p_id,case when p_once then 'View-once snap' else '24-hour snap' end,null);
 if m.snap_once is not null then return m; end if;
 if m.id is null or m.created_at<transaction_timestamp() then raise exception 'Invalid snap';end if;
 update public.messages set snap_once=p_once,expires_at=created_at+interval '24 hours',revision=revision+1
 where id=p_id returning * into m;
 insert into private.snap_payloads values(p_id,m.expires_at,p_mime,raw);
 return m;
end $$;
create function public.open_snap(p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.messages; result jsonb;
begin
 if auth.uid() is null then raise exception 'Unavailable'; end if;
 select * into m from public.messages where id=p_id and sender<>auth.uid() and private.member(conversation_id)
 and removed_at is null and snap_once is not null for update;
 if not found or m.expires_at<=clock_timestamp() or (m.snap_once and m.opened_at is not null) then return null; end if;
 select jsonb_build_object('mime',s.mime,'payload',encode(s.content,'base64')) into result
 from private.snap_payloads s where s.id=m.id and s.expires_at>clock_timestamp();
 if result is null then return null; end if;
 if m.opened_at is null then
  update public.messages set opened_at=clock_timestamp(),revision=revision+1 where id=p_id;
 end if;
 return result;
end $$;
revoke all on function public.send_snap(uuid,uuid,boolean,text,text),public.open_snap(uuid) from public,anon;
grant execute on function public.send_snap(uuid,uuid,boolean,text,text),public.open_snap(uuid) to authenticated;
