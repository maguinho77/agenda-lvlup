-- Varios servicios en una misma reserva: una sola especialista los hace seguidos; la duración y el precio se suman.
-- service_id sigue siendo el primer servicio y extra_ids guarda los demás. Quien no envía p_extra (Level Cutz) reserva igual que antes.
alter table public.ag_appointments add column extra_ids uuid[] not null default '{}';
alter table public.ag_waitlist add column extra_ids uuid[] not null default '{}';

-- Junta los servicios pedidos. No devuelve nada si alguno no existe, está apagado, se repite o son más de 5
create function public.ag__svcs(p_biz uuid, p_ids uuid[]) returns table(ids uuid[], name text, price int, duration int) language sql stable security definer set search_path='' as $$
  select array_agg(s.id order by u.n), string_agg(s.name,' + ' order by u.n), sum(s.price)::int, sum(s.duration)::int
  from unnest(p_ids) with ordinality u(id,n) join public.ag_services s on s.id=u.id and s.business_id=p_biz and s.active
  having count(*)=cardinality(p_ids) and count(distinct s.id)=cardinality(p_ids) and count(*) between 1 and 5 $$;

-- Horas libres de un día, con espacio para todos los servicios y solo de quien los hace todos
create function public.ag__free(p_biz uuid, p_services uuid[], p_barber uuid, p_d date, p_skip uuid default null)
returns table(m int, barber_id uuid) language sql stable security definer set search_path='' as $$
  with b as (select * from public.ag_businesses where id=p_biz and active),
  s as (select * from public.ag__svcs(p_biz,p_services))
  select g.m, r.id from b, s
  join public.ag_barbers r on r.business_id=p_biz and r.active and (p_barber is null or r.id=p_barber)
       and (r.service_ids is null or s.ids <@ r.service_ids)
  join public.ag_hours h on h.barber_id=r.id and h.dow=extract(dow from p_d)::int
  cross join lateral generate_series(h.from_min, h.to_min - s.duration, (select slot_step from public.ag_businesses where id=p_biz)) g(m)
  cross join lateral (select public.ag__ts((select tz from public.ag_businesses where id=p_biz), p_d, g.m) t0) x
  where x.t0 >= now() + make_interval(mins => b.min_notice)
    and p_d <= (now() at time zone b.tz)::date + b.max_days
    and not exists (select 1 from public.ag_appointments a where a.barber_id=r.id and a.status in ('confirmed','done')
        and a.id is distinct from p_skip
        and a.starts_at < x.t0 + make_interval(mins => s.duration) and a.ends_at > x.t0)
    and not exists (select 1 from public.ag_blocks k where k.business_id=p_biz and (k.barber_id is null or k.barber_id=r.id)
        and k.starts_at < x.t0 + make_interval(mins => s.duration) and k.ends_at > x.t0)
  order by 1 $$;

-- La forma anterior, con un solo servicio, la usa ag_move: al mover una reserva (p_skip) cuenta también sus otros servicios
create or replace function public.ag__free(p_biz uuid, p_service uuid, p_barber uuid, p_d date, p_skip uuid default null)
returns table(m int, barber_id uuid) language sql stable security definer set search_path='' as $$
  select * from public.ag__free(p_biz, p_service||coalesce((select extra_ids from public.ag_appointments where id=p_skip),'{}'), p_barber, p_d, p_skip) $$;

-- Al cambiar una reserva basta su token: los demás servicios se leen de ella, así las apps ya abiertas también calculan bien
drop function public.ag_days(text,uuid,uuid,date,int,text);
create function public.ag_days(p_slug text, p_service uuid, p_barber uuid, p_from date, p_n int, p_token text default null, p_extra uuid[] default null) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_object_agg(d::date::text, (select count(distinct f.m) from public.ag__free(b.id,p_service||coalesce(p_extra,a.extra_ids,'{}'),p_barber,d::date,a.id) f)),'{}')
  from public.ag_businesses b left join public.ag_appointments a on a.token=p_token,
    generate_series(p_from, p_from + least(greatest(p_n,1),14) - 1, interval '1 day') d where b.slug=lower(p_slug) $$;

drop function public.ag_slots(text,uuid,uuid,date,text);
create function public.ag_slots(p_slug text, p_service uuid, p_barber uuid, p_d date, p_token text default null, p_extra uuid[] default null) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(distinct f.m),'[]') from public.ag_businesses b left join public.ag_appointments a on a.token=p_token,
    lateral public.ag__free(b.id,p_service||coalesce(p_extra,a.extra_ids,'{}'),p_barber,p_d,a.id) f where b.slug=lower(p_slug) $$;

drop function public.ag_book(text,uuid,uuid,date,int,text,text,text,boolean,text);
create function public.ag_book(p_slug text, p_service uuid, p_barber uuid, p_d date, p_m int, p_name text, p_phone text, p_notes text default '', p_consent boolean default false, p_card text default null, p_extra uuid[] default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare b public.ag_businesses; s record; who uuid; c record; a public.ag_appointments; t0 timestamptz; cu public.ag_customers; begin
  select * into b from public.ag_businesses where slug=lower(p_slug);
  if b.id is null then raise exception 'No encontramos esta barbería.'; end if;
  if not b.active then raise exception 'Esta barbería tiene las reservas en pausa.'; end if;
  if not coalesce(p_consent,false) then raise exception 'Falta aceptar el uso de tu nombre y teléfono para la reserva.'; end if;
  if (select count(*) from public.ag_appointments where business_id=b.id and source='web' and created_at > now()-interval '10 minutes') >= 30 then
    raise exception 'Hay demasiadas reservas en este momento. Intenta en unos minutos.'; end if;
  select * into s from public.ag__svcs(b.id,p_service||coalesce(p_extra,'{}'));
  if s.ids is null and cardinality(p_extra) > 0 then raise exception 'Revisa los servicios que elegiste: son hasta 5 distintos y deben estar disponibles.'; end if;
  -- Sin barbero elegido: el que tenga menos horas ese día
  select f.barber_id into who from public.ag__free(b.id,s.ids,p_barber,p_d) f where f.m=p_m
   order by (select count(*) from public.ag_appointments x where x.barber_id=f.barber_id and x.status in ('confirmed','done') and (x.starts_at at time zone b.tz)::date=p_d), random() limit 1;
  if who is null then raise exception 'Esa hora ya no está disponible. Elige otra.'; end if;
  select * into c from public.ag__customer(b.id,p_name,p_phone,true);
  perform 1 from public.ag_customers where id=c.id for update;
  if (select count(*) from public.ag_appointments where customer_id=c.id and status='confirmed' and starts_at>now()) >= 3 then
    raise exception 'Ya tienes 3 horas agendadas con este teléfono. Cancela una para reservar otra.'; end if;
  t0 := public.ag__ts(b.tz,p_d,p_m);
  begin
    insert into public.ag_appointments(business_id,barber_id,service_id,extra_ids,customer_id,service_name,price,starts_at,ends_at,notes)
    values (b.id,who,s.ids[1],s.ids[2:],c.id,s.name,s.price,t0,t0+make_interval(mins=>s.duration),left(coalesce(p_notes,''),300)) returning * into a;
  exception when exclusion_violation then raise exception 'Alguien acaba de tomar esa hora. Elige otra.'; end;
  select * into cu from public.ag_customers where id=c.id;
  -- El acceso a la tarjeta solo se entrega a quien la crea o a quien ya la tenía en su celular.
  return public.ag__appt_json(a) || jsonb_build_object('token',a.token,'card',case when c.is_new or cu.token=p_card then cu.token end);
end $$;

-- Igual que antes, más service_ids: todos los servicios de la reserva, para poder repetirla
create or replace function public.ag__appt_json(a public.ag_appointments) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',a.id,'barber_id',a.barber_id,'barber',r.name,'service_id',a.service_id,'service_ids',a.service_id||a.extra_ids,'service',a.service_name,'price',a.price,
    'd',((a.starts_at at time zone b.tz)::date)::text,'m',public.ag__min(b.tz,a.starts_at),
    'dur',(extract(epoch from a.ends_at-a.starts_at)/60)::int,'status',a.status,'notes',a.notes,'source',a.source,'sure',a.sure_at is not null,'deposit',a.deposit,'paid',a.paid_at is not null,
    'paid_amount',a.paid_amount,'provider',(select p.provider from public.ag_payments p where p.appointment_id=a.id and p.status='paid' order by p.paid_at desc limit 1))
  from public.ag_businesses b, public.ag_barbers r where b.id=a.business_id and r.id=a.barber_id $$;

-- La visita suma un solo sello, si al menos uno de sus servicios suma
create or replace function public.ag_status(p_id uuid, p_status text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.ag_appointments; e public.ag_card_events; n int; begin
  select * into a from public.ag_appointments where id=p_id for update; perform public.ag__need(a.business_id);
  begin update public.ag_appointments set status=p_status where id=p_id;
  exception when exclusion_violation then raise exception 'Esa hora ya la ocupa otro cliente.'; end;
  select * into e from public.ag_card_events x where x.appointment_id=p_id and x.kind='stamp' and not exists (select 1 from public.ag_card_events v where v.voids=x.id);
  if p_status='done' and e.id is null and (select stamps_on from public.ag_businesses where id=a.business_id) and exists (select 1 from public.ag_services where id=any(a.service_id||a.extra_ids) and gives_stamp) then
    insert into public.ag_card_events(business_id,customer_id,appointment_id,kind,qty,label,by_user) values (a.business_id,a.customer_id,a.id,'stamp',1,a.service_name,(select auth.uid()));
    update public.ag_customers set stamps=stamps+1 where id=a.customer_id;
  elsif p_status<>'done' and e.id is not null then perform public.ag__void(e); end if;
  select stamps into n from public.ag_customers where id=a.customer_id;
  return jsonb_build_object('stamps',n);
end $$;

-- Lista de espera: el equipo ve todos los servicios que la persona quería
drop function public.ag_wait(text,uuid,uuid,date,text,text,boolean);
create function public.ag_wait(p_slug text, p_service uuid, p_barber uuid, p_d date, p_name text, p_phone text, p_consent boolean, p_extra uuid[] default null) returns void language plpgsql security definer set search_path='' as $$
declare b public.ag_businesses; t date; begin
  select * into b from public.ag_businesses where slug=lower(p_slug) and active;
  if b.id is null then raise exception 'No encontramos esta barbería.'; end if;
  if not coalesce(p_consent,false) then raise exception 'Falta aceptar el uso de tu nombre y teléfono.'; end if;
  t := (now() at time zone b.tz)::date;
  if p_d is null or p_d < t or p_d > t + b.max_days then raise exception 'Elige un día dentro de los próximos % días.', b.max_days; end if;
  if not exists (select 1 from public.ag__svcs(b.id,p_service||coalesce(p_extra,'{}'))) then raise exception 'Elige un servicio.'; end if;
  if p_barber is not null and not exists (select 1 from public.ag_barbers where id=p_barber and business_id=b.id and active) then raise exception 'Elige un barbero.'; end if;
  if length(trim(coalesce(p_name,''))) not between 2 and 60 then raise exception 'Escribe tu nombre.'; end if;
  if (select count(*) from public.ag_waitlist where business_id=b.id and created_at > now()-interval '10 minutes') >= 20 then raise exception 'Hay demasiadas solicitudes en este momento. Intenta en unos minutos.'; end if;
  insert into public.ag_waitlist(business_id,service_id,extra_ids,barber_id,d,name,phone) values (b.id,p_service,coalesce(p_extra,'{}'),p_barber,p_d,trim(p_name),public.ag__phone(p_phone))
   on conflict (business_id,d,phone) do nothing;
end $$;

create or replace function public.ag_waits(p_biz uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin perform public.ag__need(p_biz);
  return coalesce((select jsonb_agg(jsonb_build_object('id',w.id,'d',w.d::text,'name',w.name,'phone',w.phone,
      'service',(select string_agg(s.name,' + ' order by u.n) from unnest(w.service_id||w.extra_ids) with ordinality u(id,n) join public.ag_services s on s.id=u.id),'barber',r.name) order by w.d,w.created_at)
    from public.ag_waitlist w join public.ag_businesses b on b.id=w.business_id left join public.ag_barbers r on r.id=w.barber_id
    where w.business_id=p_biz and w.d >= (now() at time zone b.tz)::date),'[]'); end $$;

-- Las funciones que se crearon de nuevo pierden sus permisos: se devuelven los mismos de antes
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig, p.proname n from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in ('ag__svcs','ag__free','ag_days','ag_slots','ag_book','ag_wait') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.n not like 'ag\_\_%' then execute format('grant execute on function %s to anon, authenticated', f.sig); end if;
  end loop; end $$;
