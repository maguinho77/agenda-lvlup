-- Lista de espera, confirmación de asistencia, comisiones y avisos de reservas nuevas
alter table public.ag_appointments add column sure_at timestamptz;
alter table public.ag_barbers add column commission int not null default 0 check (commission between 0 and 100);

create table public.ag_waitlist(
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.ag_businesses on delete cascade,
  service_id uuid not null references public.ag_services on delete cascade,
  barber_id uuid references public.ag_barbers on delete cascade,
  d date not null, name text not null check (length(name) between 2 and 60), phone text not null,
  created_at timestamptz not null default now(), unique (business_id, d, phone));
create index on public.ag_waitlist(service_id);
create index on public.ag_waitlist(barber_id);
alter table public.ag_waitlist enable row level security;
revoke all on public.ag_waitlist from anon, authenticated;

-- Si la hora se mueve, el cliente debe confirmar de nuevo
create function public.ag__reset_sure() returns trigger language plpgsql set search_path='' as
$$ begin if new.starts_at <> old.starts_at then new.sure_at := null; end if; return new; end $$;
create trigger ag_reset_sure before update of starts_at on public.ag_appointments for each row execute function public.ag__reset_sure();
-- Al eliminar un cliente también sale de la lista de espera
create function public.ag__forget_wait() returns trigger language plpgsql security definer set search_path='' as
$$ begin delete from public.ag_waitlist where business_id=old.business_id and phone=old.phone; return old; end $$;
create trigger ag_forget_wait after delete on public.ag_customers for each row execute function public.ag__forget_wait();

create or replace function public.ag__appt_json(a public.ag_appointments) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',a.id,'barber_id',a.barber_id,'barber',r.name,'service_id',a.service_id,'service',a.service_name,'price',a.price,
    'd',((a.starts_at at time zone b.tz)::date)::text,'m',public.ag__min(b.tz,a.starts_at),
    'dur',(extract(epoch from a.ends_at-a.starts_at)/60)::int,'status',a.status,'notes',a.notes,'source',a.source,'sure',a.sure_at is not null)
  from public.ag_businesses b, public.ag_barbers r where b.id=a.business_id and r.id=a.barber_id $$;

create function public.ag_confirm(p_token text) returns void language plpgsql security definer set search_path='' as $$
begin update public.ag_appointments set sure_at=coalesce(sure_at,now()) where token=p_token and status='confirmed' and starts_at > now();
  if not found then raise exception 'Esta reserva ya no se puede confirmar.'; end if; end $$;

create function public.ag_wait(p_slug text, p_service uuid, p_barber uuid, p_d date, p_name text, p_phone text, p_consent boolean) returns void language plpgsql security definer set search_path='' as $$
declare b public.ag_businesses; t date; begin
  select * into b from public.ag_businesses where slug=lower(p_slug) and active;
  if b.id is null then raise exception 'No encontramos esta barbería.'; end if;
  if not coalesce(p_consent,false) then raise exception 'Falta aceptar el uso de tu nombre y teléfono.'; end if;
  t := (now() at time zone b.tz)::date;
  if p_d is null or p_d < t or p_d > t + b.max_days then raise exception 'Elige un día dentro de los próximos % días.', b.max_days; end if;
  if not exists (select 1 from public.ag_services where id=p_service and business_id=b.id and active) then raise exception 'Elige un servicio.'; end if;
  if p_barber is not null and not exists (select 1 from public.ag_barbers where id=p_barber and business_id=b.id and active) then raise exception 'Elige un barbero.'; end if;
  if length(trim(coalesce(p_name,''))) not between 2 and 60 then raise exception 'Escribe tu nombre.'; end if;
  if (select count(*) from public.ag_waitlist where business_id=b.id and created_at > now()-interval '10 minutes') >= 20 then raise exception 'Hay demasiadas solicitudes en este momento. Intenta en unos minutos.'; end if;
  insert into public.ag_waitlist(business_id,service_id,barber_id,d,name,phone) values (b.id,p_service,p_barber,p_d,trim(p_name),public.ag__phone(p_phone))
   on conflict (business_id,d,phone) do nothing;
end $$;

create function public.ag_waits(p_biz uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin perform public.ag__need(p_biz);
  return coalesce((select jsonb_agg(jsonb_build_object('id',w.id,'d',w.d::text,'name',w.name,'phone',w.phone,'service',s.name,'barber',r.name) order by w.d,w.created_at)
    from public.ag_waitlist w join public.ag_businesses b on b.id=w.business_id join public.ag_services s on s.id=w.service_id left join public.ag_barbers r on r.id=w.barber_id
    where w.business_id=p_biz and w.d >= (now() at time zone b.tz)::date),'[]'); end $$;
create function public.ag_wait_done(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need((select business_id from public.ag_waitlist where id=p_id)); delete from public.ag_waitlist where id=p_id; end $$;

create function public.ag_commission(p_barber uuid, p_pct int) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need((select business_id from public.ag_barbers where id=p_barber),true);
  if p_pct is null or p_pct not between 0 and 100 then raise exception 'La comisión va de 0 a 100.'; end if;
  update public.ag_barbers set commission=p_pct where id=p_barber; end $$;

-- Reservas en línea desde el último aviso; null = solo devuelve la hora del servidor
create function public.ag_news(p_biz uuid, p_since timestamptz) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin perform public.ag__need(p_biz);
  return jsonb_build_object('at',now(),'items',coalesce((select jsonb_agg(public.ag__appt_json(a)||jsonb_build_object('name',c.name) order by a.created_at)
    from public.ag_appointments a join public.ag_customers c on c.id=a.customer_id
    where a.business_id=p_biz and a.source='web' and a.status='confirmed' and a.created_at > p_since),'[]')); end $$;

create or replace function public.ag_panel(p_biz uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin perform public.ag__need(p_biz);
  return (select to_jsonb(b) || jsonb_build_object('role',public.ag__role(p_biz),
    'services',coalesce((select jsonb_agg(to_jsonb(s) order by s.sort,s.name) from public.ag_services s where s.business_id=b.id),'[]'),
    'barbers',coalesce((select jsonb_agg((to_jsonb(r) - case when public.ag__role(p_biz)='owner' then '' else 'commission' end)||jsonb_build_object(
        'hours',coalesce((select jsonb_agg(jsonb_build_object('dow',h.dow,'from',h.from_min,'to',h.to_min) order by h.dow,h.from_min) from public.ag_hours h where h.barber_id=r.id),'[]'),
        'has_user',exists(select 1 from public.ag_members m where m.barber_id=r.id),
        'invite',case when public.ag__role(p_biz)='owner' then (select code from public.ag_codes k where k.barber_id=r.id and k.used_at is null limit 1) end) order by r.sort,r.name)
      from public.ag_barbers r where r.business_id=b.id),'[]'))
  from public.ag_businesses b where b.id=p_biz);
end $$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure sig, p.proname n from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in ('ag__reset_sure','ag__forget_wait','ag_confirm','ag_wait','ag_waits','ag_wait_done','ag_commission','ag_news') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.n in ('ag_confirm','ag_wait') then execute format('grant execute on function %s to anon, authenticated', f.sig);
    elsif f.n not like 'ag\_\_%' then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop; end $$;
