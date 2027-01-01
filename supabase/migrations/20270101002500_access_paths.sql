-- Limit the public RPC surface. Keep the extension in the managed net schema.
revoke all on function public.claim_push(uuid),public.vapid_config(jsonb) from public,anon,authenticated;
revoke all on function private.queue_delivery(),private.notify_activity() from public,anon,authenticated;
-- Evaluate the caller identity once per statement on large inboxes.
alter policy personal_notices on public.notifications using(recipient=(select auth.uid()));
alter policy read_notice on public.notifications using(recipient=(select auth.uid())) with check(recipient=(select auth.uid()));
alter policy personal_settings on public.notification_settings using(student=(select auth.uid())) with check(student=(select auth.uid()));
alter policy private_preferences on public.chat_preferences using(student=(select auth.uid()) and private.member(room))
 with check(student=(select auth.uid()) and private.member(room));
alter policy eligible_groups on public.campus_groups using((select private.eligible())) with check((select private.eligible()));
alter policy eligible_members on public.group_members using((select private.eligible())) with check((select private.eligible()));
alter policy eligible_group_messages on public.group_messages using((select private.eligible())) with check((select private.eligible()));
create index safety_reporter_time on public.safety_cases(reporter,created_at desc);
create index safety_subject_time on public.safety_cases(subject,resolved_at desc);
create index safety_reviewer on public.safety_cases(reviewer);
create index direct_parent on public.messages(reply_to);
create index preference_room on public.chat_preferences(room);
create index group_ownership on public.campus_groups(owner_id);
create index post_parent on public.group_messages(parent);
create index post_mention on public.group_messages(mentioned);
create index story_selected on private.story_audience(student);
create index story_viewer on private.story_views(student);
create index story_muted_author on private.story_mutes(author);
create index notice_source on public.notifications(actor);
create index unseen_notifications on public.notifications(recipient) where not seen;
create index group_media_path on public.group_messages(media) where media is not null;
create index direct_photo_path on public.messages(image) where image is not null;
