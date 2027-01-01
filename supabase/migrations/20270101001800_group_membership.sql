alter table public.campus_groups
 add column owner_id uuid references public.profiles on delete set null,
 add column category text not null default 'General' check(length(btrim(category)) between 1 and 32),
 add column approval_required boolean not null default false,
 add column capacity integer not null default 250 check(capacity between 2 and 1000);
alter table public.campus_groups alter column owner_id set default auth.uid();
grant insert(category,approval_required,capacity) on public.campus_groups to authenticated;
alter table public.group_members
 add column state text not null default 'active' check(state in ('active','requested','invited','left','banned')),
 add column moderator boolean not null default false;

-- Lock the group for serialized joins. Direct client inserts must obey privacy too.
create function private.validate_membership() returns trigger language plpgsql security definer set search_path='' as $$
declare g public.campus_groups;
begin
 select * into g from public.campus_groups where id=new.group_id and not hidden for update;
 if not found then raise exception 'Group unavailable'; end if;
 if new.state='active' and (tg_op='INSERT' or old.state<>'active') then
  if g.member_count>=g.capacity and not exists(select from public.group_members where group_id=new.group_id and user_id=new.user_id and state='active') then raise exception 'Group full'; end if;
  if g.approval_required and new.user_id is distinct from g.owner_id and
   (tg_op='INSERT' or old.state not in ('invited','requested')) then raise exception 'Request required'; end if;
  new.joined_at:=clock_timestamp();
 end if;
 return new;
end $$;
revoke all on function private.validate_membership() from public,anon,authenticated;
create trigger validate_membership before insert or update on public.group_members for each row execute function private.validate_membership();
create or replace function private.update_group_count() returns trigger language plpgsql security definer set search_path='' as $$
declare delta integer:=0;
begin
 if tg_op<>'INSERT' and old.state='active' then delta:=delta-1; end if;
 if tg_op<>'DELETE' and new.state='active' then delta:=delta+1; end if;
 if delta<>0 then update public.campus_groups set member_count=member_count+delta where id=coalesce(new.group_id,old.group_id); end if;
 return null;
end $$;
create trigger change_group_count after update of state on public.group_members for each row execute function private.update_group_count();
create or replace function private.group_chat_member(group_id uuid) returns boolean
language sql stable security invoker set search_path='' as $$
 select private.eligible() and exists(select from public.group_members m where m.group_id=$1 and m.user_id=auth.uid() and m.state='active')
$$;
create or replace view public.group_directory with(security_invoker=true) as
 select g.id,g.name,g.description,g.member_count,case when m.state='active' then m.joined_at end as joined_at,
 g.category,g.approval_required,g.capacity,m.state as membership_state,g.owner_id=auth.uid() as owner,m.moderator
 from public.campus_groups g left join public.group_members m on m.group_id=g.id and m.user_id=auth.uid();

create function public.group_roster(p_group uuid) returns table(student uuid,display_name text,role_name text,member_state text)
language sql stable security definer set search_path='' as $$
 select m.user_id,p.name,case when g.owner_id=m.user_id then 'Owner' when m.moderator then 'Moderator' else 'Member' end,m.state
 from public.campus_groups g join public.group_members mine on mine.group_id=g.id and mine.user_id=auth.uid()
 join public.group_members m on m.group_id=g.id join public.profiles p on p.id=m.user_id
 where g.id=p_group and not g.hidden and mine.state='active' and private.eligible() and m.state<>'left'
 and (m.state='active' or mine.moderator or mine.user_id=g.owner_id)
 and p.deactivated_at is null and not private.blocked(auth.uid(),m.user_id)
 order by p.name,m.user_id
$$;

create function public.group_action(p_group uuid,p_action text,p_target uuid default null)
returns text language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); g public.campus_groups; mine public.group_members; other public.group_members; next_state text; owner boolean; manager boolean;
begin
 if not private.eligible() or me is null then raise exception 'Unavailable'; end if;
 select * into g from public.campus_groups where id=p_group and not hidden for update;
 if not found then raise exception 'Unavailable'; end if;
 select * into mine from public.group_members where group_id=p_group and user_id=me;
 owner:=coalesce(g.owner_id=me,false);
 manager:=coalesce(mine.state='active' and (owner or mine.moderator),false);
 if p_action='join' then
  if mine.state='banned' then raise exception 'Unavailable'; end if;
  if mine.state='active' then return 'active'; end if;
  next_state:=case when g.approval_required and mine.state is distinct from 'invited' then 'requested' else 'active' end;
  if mine.user_id is null then
    insert into public.group_members(group_id,user_id,state) values(p_group,me,next_state);
  else
    update public.group_members set state=next_state,moderator=false where group_id=p_group and user_id=me;
  end if;
  return next_state;
 elsif p_action='leave' and not owner and mine.state in ('active','requested','invited') then
  update public.group_members set state='left',moderator=false where user_id=me and group_id=p_group;
  return 'left';
 end if;
 if not manager then raise exception 'Forbidden'; end if;
 if p_action='delete' and owner then
  update public.campus_groups set hidden=true where id=p_group;
  return 'hidden';
 end if;
 if p_target is null or me=p_target or p_target=g.owner_id then raise exception 'Forbidden'; end if;
 select * into other from public.group_members where user_id=p_target and group_id=p_group;
 if other.moderator and not owner then raise exception 'Forbidden'; end if;
 if p_action='invite' and (other.user_id is null or other.state='left') and exists(
  select from public.conversations c where me in(c.a,c.b) and p_target in(c.a,c.b) and private.member(c.id)) then
  insert into public.group_members(group_id,user_id,state) values(p_group,p_target,'invited')
  on conflict(group_id,user_id) do update set state='invited';
 elsif p_action='transfer' and owner and other.state='active' then
  update public.campus_groups set owner_id=p_target where id=p_group;
  update public.group_members set moderator=false where group_id=p_group and user_id=p_target;
 elsif p_action='moderator' and owner and other.state='active' then
  update public.group_members set moderator=not moderator where user_id=p_target and group_id=p_group;
 elsif (p_action='approve' and other.state='requested') or (p_action in ('ban','remove') and other.state in ('active','requested','invited')) or (p_action='unban' and other.state='banned') then
  update public.group_members set state=case p_action when 'approve' then 'active' when 'ban' then 'banned' else 'left' end,moderator=false where user_id=p_target and group_id=p_group;
 else raise exception 'Unavailable'; end if;
 return p_action;
end $$;
revoke all on function public.group_action(uuid,text,uuid),public.group_roster(uuid) from public,anon;
grant execute on function public.group_action(uuid,text,uuid),public.group_roster(uuid) to authenticated;
