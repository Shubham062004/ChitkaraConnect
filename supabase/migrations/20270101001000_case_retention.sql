-- Keep the audit record intact. App reviewers only need open submissions.
create policy open_case_review on public.safety_cases as restrictive
  for select to authenticated using (outcome is null);
