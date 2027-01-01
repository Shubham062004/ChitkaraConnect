-- The caller cannot supply another user's id. Never export incoming content or credentials.
create function public.export_records(p_section text, p_after uuid default null)
returns table(cursor_id uuid, record_data jsonb) language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if not exists(select from public.profiles where id=me and deactivated_at is null and not is_admin) then raise exception 'Unavailable'; end if;
 case p_section
 when 'profile' then return query select p.id,jsonb_build_object('id',p.id,'email',p.email,'name',p.name,'age',p.age,'hobbies',p.hobbies,'course',p.course,'avatar',p.avatar,'discovery_paused',p.discovery_paused)
   from public.profiles p where p.id=me and p_after is null;
 when 'messages' then return query select m.id,jsonb_build_object('id',m.id,'room',m.conversation_id,'text',m.body,'photo',m.image,'sent',m.created_at)
   from public.messages m where m.sender=me and (p_after is null or m.id>p_after) order by m.id limit 100;
 when 'group_posts' then return query select g.id,jsonb_build_object('id',g.id,'group',g.group_id,'text',g.body,'sent',g.created_at)
   from public.group_messages g where g.sender=me and (p_after is null or g.id>p_after) order by g.id limit 100;
 when 'memberships' then return query select m.group_id,jsonb_build_object('group',m.group_id,'joined',m.joined_at)
   from public.group_members m where m.user_id=me and (p_after is null or m.group_id>p_after) order by m.group_id limit 100;
 when 'swipes' then return query select s.target_id,jsonb_build_object('target',s.target_id,'direction',s.direction,'time',s.created_at)
   from public.swipes s where s.swiper_id=me and (p_after is null or s.target_id>p_after) order by s.target_id limit 100;
 when 'blocks' then return query select b.blocked,jsonb_build_object('blocked',b.blocked)
   from public.blocks b where b.blocker=me and (p_after is null or b.blocked>p_after) order by b.blocked limit 100;
 when 'submissions' then return query select r.id,jsonb_build_object('id',r.id,'type',r.kind,'submitted',r.created_at,'reason',r.reason,'resolved',r.resolved_at)
   from public.safety_cases r where r.reporter=me and (p_after is null or r.id>p_after) order by r.id limit 100;
 else raise exception 'Unknown section';
 end case;
end $$;
revoke all on function public.export_records(text,uuid) from public,anon,authenticated;
grant execute on function public.export_records(text,uuid) to authenticated;
