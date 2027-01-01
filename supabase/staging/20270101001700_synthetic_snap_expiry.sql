-- Staging only. Never include this scheduler in a production migration.
create extension if not exists pg_cron;
select cron.schedule('synthetic-snap-expiry','* * * * *',$job$
  delete from private.snap_payloads s using public.messages m, public.profiles p
  where s.expires_at <= now() and m.expires_at <= now() and m.snap_once is not null
    and m.id=s.id and m.sender=p.id and p.email like 'synthetic-%@chitkara.edu.in';
$job$);
