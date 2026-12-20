begin;
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create function private.campus_only() returns trigger language plpgsql set search_path='' as $$
begin
 if new.email is null or new.email !~* '^[^@[:space:]]+@chitkara\.edu\.in$' or new.is_anonymous then
   raise exception 'Use your @chitkara.edu.in email.';
 end if;
 return new;
end $$;
create trigger campus_only before insert or update of email on auth.users
 for each row execute function private.campus_only();

create function private.valid_hobbies(items text[]) returns boolean language sql immutable set search_path='' as $$
 select cardinality(items) between 1 and 5 and array_ndims(items)=1
 and (select count(distinct lower(btrim(h))) from unnest(items) h
      where char_length(btrim(h)) between 1 and 24)=cardinality(items)
$$;

create table public.profiles(
 id uuid primary key references auth.users on delete cascade,
 name text not null check(char_length(btrim(name)) between 1 and 80),
 age int not null check(age between 16 and 60),
 hobbies text[] not null check(private.valid_hobbies(hobbies)),
 course text not null check(char_length(btrim(course)) between 1 and 80),
 avatar text not null check(avatar like id::text||'/%')
);
create table public.swipes(
 swiper_id uuid references public.profiles on delete cascade,
 target_id uuid references public.profiles on delete cascade,
 direction text not null check(direction in ('left','right')),
 round_id uuid not null, created_at timestamptz default now() not null,
 primary key(swiper_id,target_id), check(swiper_id<>target_id)
);
create index swipes_target on public.swipes(target_id);
create table public.blocks(
 blocker uuid references public.profiles on delete cascade,
 blocked uuid references public.profiles on delete cascade,
 primary key(blocker,blocked),check(blocker<>blocked)
);
create index blocked_idx on public.blocks(blocked);
create table public.conversations(
 id uuid primary key default gen_random_uuid(),
 a uuid not null references public.profiles on delete cascade,
 b uuid not null references public.profiles on delete cascade,
 starter uuid not null check(starter in (a,b)),
 hidden boolean not null default false,
 requested boolean not null default false,
 replied boolean not null default false,
 matched boolean not null default false,
 updated_at timestamptz not null default now(),
 unique(a,b),check(a<b)
);
create index conversations_b on public.conversations(b,updated_at desc);
create table public.matches(
 conversation_id uuid primary key references public.conversations on delete cascade,
 created_at timestamptz default now() not null
);
create table public.messages(
 id uuid primary key, conversation_id uuid not null references public.conversations on delete cascade,
 sender uuid not null references public.profiles on delete cascade,
 body text check(char_length(btrim(body)) between 1 and 2000),
 image text, created_at timestamptz default clock_timestamp() not null,
 delivered_at timestamptz, seen_at timestamptz,
 check(num_nonnulls(body,image)=1)
);
create index history on public.messages(conversation_id,created_at desc,id desc);
create index rate_window on public.messages(sender,created_at desc);

alter table public.profiles enable row level security;
alter table public.swipes enable row level security;
alter table public.blocks enable row level security;
alter table public.matches enable row level security;
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
revoke all on public.profiles,public.swipes,public.blocks,public.matches,public.conversations,public.messages from anon,authenticated,public;
grant select on public.profiles,public.swipes,public.blocks,public.matches,public.conversations,public.messages to authenticated;
grant all on public.profiles to service_role;

create function private.blocked(x uuid,y uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.blocks where (blocker,blocked) in ((x,y),(y,x)))
$$;
create function private.member(room uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select from public.conversations c where c.id=room and not hidden
   and auth.uid() in (a,b) and (matched or requested or starter=auth.uid()))
$$;

create policy own_swipes on public.swipes for select to authenticated using(swiper_id=(select auth.uid()));
create policy own_blocks on public.blocks for select to authenticated using(blocker=(select auth.uid()));
create policy participants on public.conversations for select to authenticated
 using(not hidden and (select auth.uid()) in (a,b) and (matched or requested or starter=(select auth.uid())));
create policy own_matches on public.matches for select to authenticated using(private.member(conversation_id));
create policy participants on public.messages for select to authenticated using(private.member(conversation_id));
create policy relevant_profiles on public.profiles for select to authenticated using(
 id=(select auth.uid()) or exists(select from public.conversations where profiles.id in (a,b))
);

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
select bucket,bucket,bucket='avatars',5242880,array['image/jpeg'] from unnest(array['avatars','chat-images']) bucket;
create policy avatar_read on storage.objects for select using(bucket_id='avatars');
create policy avatar_insert on storage.objects for insert to authenticated with check(
 bucket_id='avatars' and name ~ ('^'||auth.uid()::text||'/[a-f0-9-]{36}\.jpg$'));
create policy avatar_remove on storage.objects for delete to authenticated using(
 bucket_id='avatars' and (storage.foldername(name))[1]=auth.uid()::text and
 not exists(select from public.profiles p where p.id=auth.uid() and p.avatar=objects.name));
create policy room_upload on storage.objects for insert to authenticated with check(
 bucket_id='chat-images' and exists(select from public.conversations c
 where name ~ ('^'||c.id::text||'/'||auth.uid()::text||'/[a-f0-9-]{36}\.jpg$')
 and (matched or replied or not requested or starter<>auth.uid())));
create policy room_download on storage.objects for select to authenticated using(
 bucket_id='chat-images' and exists(select from public.messages m where m.image=objects.name));

create function public.save_profile(p_name text,p_age integer,p_hobbies text[],p_course text,p_avatar text)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not exists(select from storage.objects where bucket_id='avatars' and name=p_avatar and name like auth.uid()::text||'/%')
 then raise exception 'Upload your photo first.'; end if;
 insert into public.profiles values(auth.uid(),btrim(p_name),p_age,p_hobbies,btrim(p_course),p_avatar)
 on conflict(id) do update set name=excluded.name,age=excluded.age,hobbies=excluded.hobbies,
 course=excluded.course,avatar=excluded.avatar;
end $$;

-- A round persists across reloads. Only a new round can include a skip again.
create function public.deck(p_round uuid,p_queued uuid[]) returns setof public.profiles
language sql security definer set search_path='' as $$
 select p.* from public.profiles p left join public.swipes s
 on s.swiper_id=auth.uid() and s.target_id=p.id
 where exists(select from public.profiles where id=auth.uid())
 and p.id<>auth.uid() and not private.blocked(auth.uid(),p.id)
 and (s.direction is null or (s.direction='left' and s.round_id<>p_round))
 and not (p.id=any(p_queued))
 order by (s.direction is not null),random() limit 10
$$;

-- All pair mutations take the same lock, including simultaneous opposite swipes.
create function private.lock_pair(x uuid,y uuid) returns void language sql set search_path='' as $$
 select pg_advisory_xact_lock(hashtextextended(least(x,y)::text||greatest(x,y)::text,0))
$$;
create function public.swipe(p_target uuid,p_direction text,p_round uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); room uuid; mutual boolean;
begin
 perform private.lock_pair(me,p_target);
 if private.blocked(me,p_target) then raise exception 'Profile unavailable'; end if;
 insert into public.swipes values(me,p_target,p_direction,p_round,now())
 on conflict(swiper_id,target_id) do update set direction=excluded.direction,
 round_id=p_round,created_at=now() where swipes.direction='left';
 if p_direction='left' then return null; end if;
 insert into public.conversations(a,b,starter) values(least(me,p_target),greatest(me,p_target),me)
 on conflict(a,b) do nothing;
 select id into room from public.conversations where a=least(me,p_target) and b=greatest(me,p_target) and not hidden;
 if room is null then raise exception 'Conversation unavailable'; end if;
 select exists(select from public.swipes where swiper_id=p_target and target_id=me and direction='right') into mutual;
 if mutual then
   insert into public.matches(conversation_id) values(room) on conflict do nothing;
   update public.conversations set matched=true,updated_at=now() where id=room and not matched;
 end if;
 return jsonb_build_object('room',room,'matched',mutual);
end $$;

create function public.send_message(p_room uuid,p_id uuid,p_body text,p_image text)
returns public.messages language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); c public.conversations; m public.messages;
begin
 perform pg_advisory_xact_lock(hashtextextended(me::text,1));
 select * into c from public.conversations where id=p_room and me in (a,b) for update;
 if not found or c.hidden or not private.member(p_room) then raise exception 'Conversation unavailable'; end if;
 select * into m from public.messages where id=p_id and sender=me and conversation_id=p_room;
 if found then return m; end if;
 if not (c.matched or c.replied) and c.requested and me=c.starter then
   raise exception 'Wait for a reply or a match.'; end if;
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

create function public.acknowledge(p_open uuid) returns void language sql security definer set search_path='' as $$
 update public.messages set delivered_at=coalesce(delivered_at,now()),
 seen_at=case when conversation_id=p_open then now() else seen_at end
 where sender<>auth.uid() and (delivered_at is null or (conversation_id=p_open and seen_at is null))
 and private.member(conversation_id)
$$;
create function public.close_room(p_room uuid,p_block boolean) returns void
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); c public.conversations;
begin
 select * into c from public.conversations where id=p_room and private.member(id);
 if not found then raise exception 'Conversation unavailable'; end if;
 perform private.lock_pair(c.a,c.b);
 if p_block then
   insert into public.blocks values(me,case when c.a=me then c.b else c.a end) on conflict do nothing;
 elsif not c.matched then raise exception 'No match'; end if;
 delete from public.matches where conversation_id=p_room;
 update public.conversations set hidden=true,matched=false where id=p_room;
end $$;

-- Security invoker keeps participant policies in effect for every join.
create function public.inbox() returns table(room uuid,person jsonb,matched boolean,
 starter uuid,requested boolean,replied boolean,preview text,activity timestamptz,unread bigint)
language sql stable security invoker set search_path='' as $$
 select c.id,to_jsonb(p),c.matched,c.starter,c.requested,c.replied,
 (select coalesce(body,'Photo') from public.messages where conversation_id=c.id order by created_at desc,id desc limit 1),
 c.updated_at,(select count(*) from public.messages where conversation_id=c.id and sender<>auth.uid() and seen_at is null)
 from public.conversations c join public.profiles p on p.id=case when auth.uid()=c.a then c.b else c.a end
 order by c.updated_at desc
$$;

revoke execute on all functions in schema private from public,anon,authenticated;
grant execute on function private.member(uuid) to authenticated;
do $$
declare f regprocedure;
begin
 for f in select oid::regprocedure from pg_proc where pronamespace='public'::regnamespace
 and proname in ('save_profile','deck','swipe','send_message','acknowledge','close_room','inbox') loop
 execute format('revoke execute on function %s from public,anon',f);
 execute format('grant execute on function %s to authenticated',f);
 end loop;
end $$;
alter publication supabase_realtime add table public.messages,public.conversations;
-- Private room topics carry ephemeral typing events. Presence is shared by signed-in users.
create policy realtime_read on realtime.messages for select to authenticated using(
 (extension='presence' and realtime.topic()='campus') or
 (extension='broadcast' and exists(select from public.conversations where id::text=realtime.topic())));
create policy realtime_write on realtime.messages for insert to authenticated with check(
 (extension='presence' and realtime.topic()='campus') or
 (extension='broadcast' and exists(select from public.conversations where id::text=realtime.topic())));
commit;
