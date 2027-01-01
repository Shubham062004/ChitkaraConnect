-- Optional installation for an environment authorized to purge expired snap media.
-- Requires the private_snaps migration. Do not install alongside the staging fixture job.
create extension if not exists pg_cron;
select cron.schedule('expire-private-snaps','* * * * *',$job$
  delete from private.snap_payloads s using public.messages m
  where s.id=m.id and m.snap_once is not null
    and s.expires_at<=now() and m.expires_at<=now();
$job$);
