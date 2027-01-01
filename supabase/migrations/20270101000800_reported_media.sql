-- Profile checks reference Storage. Avoid recursive RLS by checking the
-- reviewer and the exact evidence path together under a fixed search path.
create function private.review_photo(path text) returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from public.profiles p where p.id=auth.uid() and p.is_admin and p.deactivated_at is null)
    and exists(select from public.safety_cases c where c.kind='photo' and c.outcome is null and c.evidence=path)
$$;
revoke all on function private.review_photo(text) from public,anon,authenticated;
grant execute on function private.review_photo(text) to authenticated;
create policy review_reported_media on storage.objects for select to authenticated
  using (bucket_id='chat-images' and private.review_photo(name));
create index pending_photo_path on public.safety_cases(evidence)
  where kind='photo' and outcome is null;
