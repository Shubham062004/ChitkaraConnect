alter table public.campus_groups add column photo text, add column cover text;
alter table public.group_messages add column media text;
grant insert(media) on public.group_messages to authenticated;
create or replace view public.group_directory with(security_invoker=true) as
 select g.id,g.name,g.description,g.member_count,case when m.state='active' then m.joined_at end as joined_at,
 g.category,g.approval_required,g.capacity,m.state as membership_state,g.owner_id=auth.uid() as owner,m.moderator,g.photo,g.cover
 from public.campus_groups g left join public.group_members m on m.group_id=g.id and m.user_id=auth.uid();


-- Avoid profiles -> storage -> group_members -> profiles recursion.
create function private.group_asset_allowed(path text,uploading boolean)
returns boolean language sql stable security definer set search_path='' as $$
 select private.eligible() and exists(
  select from public.campus_groups g left join public.group_members m
   on m.group_id=g.id and m.user_id=auth.uid() and m.state='active'
  where not g.hidden and (
   (not uploading and path in(g.photo,g.cover))
   or (m.user_id is not null and (
    (uploading and path ~ ('^groups/'||g.id::text||'/'||auth.uid()::text||'/[a-f0-9-]{36}\.jpg$'))
    or (not uploading and exists(select from public.group_messages p where p.group_id=g.id and not p.removed and p.media=path and private.group_sender_visible(p.sender)))
   ))
  )
 )
$$;
revoke all on function private.group_asset_allowed(text,boolean) from public,anon;
grant execute on function private.group_asset_allowed(text,boolean) to authenticated;
create policy group_image_send on storage.objects for insert to authenticated
 with check(bucket_id='chat-images' and private.group_asset_allowed(name,true));
create policy group_image_read on storage.objects for select to authenticated
 using(bucket_id='chat-images' and name like 'groups/%' and private.group_asset_allowed(name,false));
create function private.check_group_media() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.media is not null and not exists(select from storage.objects where bucket_id='chat-images'
 and name=new.media and owner_id=auth.uid()::text and name like 'groups/'||new.group_id::text||'/'||auth.uid()::text||'/%')
 then raise exception 'Invalid media'; end if;
 return new;
end $$;
create trigger check_group_media before insert on public.group_messages for each row execute function private.check_group_media();
revoke all on function private.check_group_media() from public,anon,authenticated;
create function public.group_picture(p_group uuid,p_cover boolean,p_path text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not private.group_manager(p_group) or not exists(select from storage.objects
 where bucket_id='chat-images' and name=p_path and owner_id=auth.uid()::text and name like 'groups/'||p_group::text||'/'||auth.uid()::text||'/%')
 then return false; end if;
 update public.campus_groups set photo=case when p_cover then photo else p_path end,
 cover=case when p_cover then p_path else cover end where id=p_group;
 return found;
end $$;
revoke all on function public.group_picture(uuid,boolean,text) from public,anon;
grant execute on function public.group_picture(uuid,boolean,text) to authenticated;
