-- Recordatorio al cliente una hora antes. soon_for guarda para qué hora se avisó: si la hora cambia, se avisa de nuevo
alter table public.ag_appointments add column soon_for timestamptz;
alter table public.ag_notes drop constraint ag_notes_kind_check;
alter table public.ag_notes add constraint ag_notes_kind_check check (kind in ('staff','client','promo','soon'));

create function public.ag__soon() returns int language plpgsql security definer set search_path='' as $$
declare n int; begin
  with due as (
    update public.ag_appointments a set soon_for=a.starts_at
    where a.status='confirmed' and a.starts_at > now()+interval '5 minutes' and a.starts_at <= now()+interval '60 minutes'
      and a.soon_for is distinct from a.starts_at and a.created_at <= a.starts_at-interval '90 minutes'
      and exists (select 1 from public.ag_push p where p.customer_id=a.customer_id)
    returning a.*)
  insert into public.ag_notes(business_id,kind,customer_id,title,body,url)
  select b.id,'soon',d.customer_id,
    case when d.starts_at > now()+interval '52 minutes' then 'Tu hora es en 1 hora' else 'Tu hora es en '||round(extract(epoch from d.starts_at-now())/60)::int||' minutos' end,
    left('Te esperamos a las '||to_char(d.starts_at at time zone b.tz,'HH24:MI')||': '||d.service_name||' con '||r.name||'.'||case when b.address<>'' then ' '||b.address||'.' else '' end,200),
    '/?b='||b.slug||'#c-'||d.token
  from due d join public.ag_businesses b on b.id=d.business_id and b.active join public.ag_barbers r on r.id=d.barber_id;
  get diagnostics n = row_count; return n; end $$;
revoke all on function public.ag__soon() from public, anon, authenticated;
select cron.schedule('ag-una-hora','*/5 * * * *','select public.ag__soon()');
select cron.schedule('ag-limpieza','30 8 * * *','delete from cron.job_run_details where end_time < now()-interval ''3 days''');

-- Solo despierta al servicio cuando de verdad hay avisos nuevos
drop trigger ag_poke on public.ag_notes;
create or replace function public.ag__poke() returns trigger language plpgsql security definer set search_path='' as $$
begin if exists (select 1 from nuevos) then
  begin perform net.http_post(url := (select fn_url from public.ag_push_cfg), body := '{}'::jsonb); exception when others then raise warning 'ag-push: %', sqlerrm; end; end if; return null; end $$;
create trigger ag_poke after insert on public.ag_notes referencing new table as nuevos for each statement execute function public.ag__poke();
