alter table public.profiles
 add column campus text check(campus in ('Punjab','Himachal Pradesh')),
 add column affiliation text check(affiliation in ('Student','Alumni')),
 add column graduation_year integer check(graduation_year between 1980 and 2100),
 add column bio text check(char_length(bio)<=180),
 add column instagram text check(age>=18 and instagram ~ '^[a-zA-Z0-9_.]{1,30}$'),
 add column linkedin text check(age>=18 and linkedin ~ '^[a-zA-Z0-9-]{1,80}$');
grant update(campus,affiliation,graduation_year,bio,instagram,linkedin) on public.profiles to authenticated;

create function public.save_student_profile(p_name text,p_age integer,p_hobbies text[],p_course text,p_avatar text,
 p_campus text,p_affiliation text,p_graduation_year integer,p_bio text,p_instagram text,p_linkedin text)
returns void language plpgsql security invoker set search_path='' as $$
begin
 perform public.save_profile(p_name,p_age,p_hobbies,p_course,p_avatar);
 update public.profiles set campus=p_campus,affiliation=p_affiliation,graduation_year=p_graduation_year,
 bio=p_bio,instagram=p_instagram,linkedin=p_linkedin where id=auth.uid();
end $$;
revoke all on function public.save_student_profile(text,integer,text[],text,text,text,text,integer,text,text,text) from public,anon;
grant execute on function public.save_student_profile(text,integer,text[],text,text,text,text,integer,text,text,text) to authenticated;

create function private.card_details(p public.profiles) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('campus',p.campus,'affiliation',p.affiliation,'graduation_year',p.graduation_year,
 'bio',p.bio,'instagram',case when p.age>=18 then p.instagram end,'linkedin',case when p.age>=18 then p.linkedin end)
$$;
revoke all on function private.card_details(public.profiles) from public,anon,authenticated;
create or replace function public.inbox() returns table(room uuid,person jsonb,matched boolean,
 starter uuid,requested boolean,replied boolean,preview text,activity timestamptz,unread bigint,request_status text)
language sql stable security definer set search_path='' as $$
  select c.id,jsonb_build_object('id',p.id,'name',p.name,'age',p.age,'hobbies',p.hobbies,
    'course',p.course,'avatar',p.avatar)||private.card_details(p),c.matched,c.starter,c.requested,c.replied,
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

-- The caller cannot supply another user's id. Never export incoming content or credentials.
create or replace function public.export_records(p_section text, p_after uuid default null)
returns table(cursor_id uuid, record_data jsonb) language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();
begin
 if not exists(select from public.profiles where id=me and deactivated_at is null and not is_admin) then raise exception 'Unavailable'; end if;
 case p_section
 when 'profile' then return query select p.id,jsonb_build_object('id',p.id,'email',p.email,'name',p.name,'age',p.age,'hobbies',p.hobbies,'course',p.course,'avatar',p.avatar,'discovery_paused',p.discovery_paused)||private.card_details(p)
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
create function public.explore(p_round uuid,p_queued uuid[],p_campus text,p_course text,p_hobby text,p_min integer,p_max integer)
returns setof jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('id',p.id,'name',p.name,'age',p.age,'hobbies',p.hobbies,'course',p.course,'avatar',p.avatar)||private.card_details(p)
 from public.profiles me join public.profiles p on p.id<>me.id
 left join public.swipes s on s.swiper_id=me.id and s.target_id=p.id
 where me.id=auth.uid() and not me.discovery_paused and not p.discovery_paused
 and private.compatible(me.id,p.id) and not private.blocked(me.id,p.id)
 and (s.direction is null or (s.direction='left' and s.round_id<>p_round))
 and not (p.id=any(p_queued))
 and (p_campus is null or p.campus=p_campus)
 and (p_course is null or lower(p.course)=lower(p_course))
 and (p_hobby is null or exists(select from unnest(p.hobbies) h where lower(h)=lower(p_hobby)))
 and p.age between p_min and p_max
 order by (s.direction is not null),
 (select count(*) from unnest(p.hobbies) h where lower(h) in (select lower(v) from unnest(me.hobbies) v)) desc,random() limit 10
$$;
revoke all on function public.explore(uuid,uuid[],text,text,text,integer,integer) from public,anon;
grant execute on function public.explore(uuid,uuid[],text,text,text,integer,integer) to authenticated;
