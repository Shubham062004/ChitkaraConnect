begin;

-- Remove only the unused group chat. Keep directory, memberships and direct messages.
lock table public.group_messages in access exclusive mode;
do $$
begin
  if exists (select 1 from public.group_messages) then
    raise exception 'Group messages exist. Preserve them before removing group chat.';
  end if;
end $$;

drop table public.group_messages;
drop function private.prepare_group_post();
drop function private.visible_group_sender(uuid);

commit;
