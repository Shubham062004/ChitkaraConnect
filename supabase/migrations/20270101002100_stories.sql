create table public.stories (
 id uuid primary key,
 author uuid not null default auth.uid() references public.profiles on delete cascade,
 caption text not null check(length(caption)<=500),
 media text,
 kind text not null check(kind in ('text','photo','video')),
 audience text not null default 'connections' check(audience in ('connections','selected')),
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null default clock_timestamp()+interval '24 hours',
 removed boolean not null default false,
 check((kind='text' and media is null and length(btrim(caption))>0) or (kind<>'text' and media is not null))
);
create index story_window on public.stories(author,expires_at);
create table private.story_audience(story uuid references public.stories on delete cascade,student uuid references public.profiles on delete cascade,primary key(story,student));
create table private.story_views(story uuid references public.stories on delete cascade,student uuid references public.profiles on delete cascade,viewed_at timestamptz default clock_timestamp(),reaction text,primary key(story,student));
create table private.story_mutes(student uuid references public.profiles on delete cascade,author uuid references public.profiles on delete cascade,muted boolean not null default true,primary key(student,author));
alter table public.stories enable row level security;
alter table private.story_audience enable row level security;
alter table private.story_views enable row level security;
alter table private.story_mutes enable row level security;
revoke all on public.stories,private.story_views,private.story_audience,private.story_mutes from public,anon,authenticated;
grant select on public.stories to authenticated;

create function private.story_room(other_id uuid) returns uuid language sql stable security definer set search_path='' as $$
 select id from public.conversations c where c.a=least(auth.uid(),other_id) and c.b=greatest(auth.uid(),other_id)
 and private.member(c.id) and not private.blocked(c.a,c.b)
$$;
create function private.can_view_story(item uuid) returns boolean language sql stable security definer set search_path='' as $$
 select private.eligible() and exists(select from public.stories s where s.id=item and s.expires_at>now() and not s.removed and (
 s.author=auth.uid() or (private.story_room(s.author) is not null and (s.audience='connections'
 or exists(select from private.story_audience a where a.story=s.id and a.student=auth.uid()))
 and not exists(select from private.story_mutes m where m.student=auth.uid() and m.author=s.author and m.muted))))
$$;
revoke all on function private.story_room(uuid),private.can_view_story(uuid) from public,anon,authenticated;
grant execute on function private.can_view_story(uuid) to authenticated;
create policy story_view on public.stories for select to authenticated using(private.can_view_story(id));
create function private.story_file(path text,bucket text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.stories s where s.media=path and private.can_view_story(s.id) and
 bucket=case when s.kind='photo' then 'chat-images' else 'chat-files' end)
$$;
revoke all on function private.story_file(text,text) from public,anon;
grant execute on function private.story_file(text,text) to authenticated;
create policy publish_story_media on storage.objects for insert to authenticated with check(
 bucket_id in ('chat-images','chat-files') and private.eligible() and name ~ ('^stories/'||auth.uid()::text||'/[a-f0-9-]{36}$'));
create policy read_story_media on storage.objects for select to authenticated using(
 name like 'stories/%' and private.story_file(name,bucket_id));

create function public.publish_story(p_id uuid,p_caption text,p_kind text,p_selected uuid[] default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); path text; recipient uuid;
begin
 if not private.eligible() then raise exception 'Unavailable';end if;
 perform pg_advisory_xact_lock(hashtextextended(me::text,40));
 if (select count(*) from public.stories where author=me and created_at>now()-interval '24 hours')>=12 then raise exception 'Story limit reached';end if;
 if p_kind<>'text' then
 path:='stories/'||me::text||'/'||p_id::text;
 if not exists(select from storage.objects where name=path and owner_id=me::text and bucket_id=case when p_kind='photo' then 'chat-images' else 'chat-files' end) then raise exception 'Missing media';end if;
 end if;
 insert into public.stories(id,author,caption,kind,media,audience) values(p_id,me,btrim(p_caption),p_kind,path,case when p_selected is null then 'connections' else 'selected' end);
 if p_selected is not null then
 if cardinality(p_selected) not between 1 and 250 then raise exception 'Invalid audience';end if;
 foreach recipient in array p_selected loop
 if private.story_room(recipient) is null then raise exception 'Invalid audience';end if;
 insert into private.story_audience values(p_id,recipient);
 end loop;
 end if;
 return p_id;
end $$;
create function public.story_action(p_id uuid,p_action text,p_value text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); s public.stories; result jsonb;
begin
 if not private.eligible() then raise exception 'Unavailable';end if;
 if p_action in ('mute','unmute','muted') then
 if p_action='muted' then return coalesce((select jsonb_agg(author) from private.story_mutes where student=me and muted),'[]');end if;
 if private.story_room(p_id) is null then raise exception 'Unavailable';end if;
 insert into private.story_mutes values(me,p_id,p_action='mute') on conflict(student,author) do update set muted=excluded.muted;
 return 'true';
 end if;
 select * into s from public.stories where id=p_id and private.can_view_story(id) for update;
 if not found then raise exception 'Unavailable';end if;
 if s.author=me then
 if p_action='delete' then update public.stories set removed=true where id=p_id;return 'true';end if;
 if p_action<>'viewers' then raise exception 'Forbidden';end if;
 select jsonb_agg(jsonb_build_object('id',v.student,'name',p.name,'reaction',v.reaction) order by v.viewed_at desc) into result
 from private.story_views v join public.profiles p on p.id=v.student where v.story=p_id and private.story_room(v.student) is not null;
 return coalesce(result,'[]');
 end if;
 if p_action='view' then insert into private.story_views(story,student) values(p_id,me) on conflict do nothing;
 elsif p_action='react' and p_value in ('❤️','👏','😂') then
 insert into private.story_views(story,student,reaction) values(p_id,me,p_value) on conflict(story,student) do update set reaction=p_value;
 elsif p_action='reply' and length(btrim(p_value)) between 1 and 1000 then
 perform public.send_message(private.story_room(s.author),gen_random_uuid(),'Story reply · '||left(s.caption,60)||chr(10)||btrim(p_value),null);
 elsif p_action='report' and length(btrim(p_value)) between 3 and 500 then
 perform pg_advisory_xact_lock(hashtextextended(me::text,4));
 if (select count(*) from public.safety_cases where reporter=me and created_at>now()-interval '1 hour')>=8 then raise exception 'Report limit';end if;
 insert into public.safety_cases(reporter,subject,kind,target,reason,evidence) values(me,s.author,'profile',s.id,btrim(p_value),'Story ('||s.kind||') '||s.caption);
 else raise exception 'Forbidden';end if;
 return 'true';
end $$;
revoke all on function public.publish_story(uuid,text,text,uuid[]),public.story_action(uuid,text,text) from public,anon;
grant execute on function public.publish_story(uuid,text,text,uuid[]),public.story_action(uuid,text,text) to authenticated;
alter policy own_chat_file on storage.objects using(bucket_id='chat-files' and name not like 'stories/%' and owner_id=auth.uid()::text and split_part(name,'/',2)=auth.uid()::text);
