-- LvL Up Agenda · tablas, seguridad y funciones
-- Toda lectura y escritura pasa por funciones que revisan permisos. Las tablas quedan cerradas (RLS).
create extension if not exists btree_gist with schema extensions;

create table public.ag_businesses(
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  name text not null check (length(name) between 2 and 60),
  about text not null default '', address text not null default '',
  phone text not null default '', instagram text not null default '',
  tz text not null default 'America/Santiago',
  slot_step int not null default 30 check (slot_step in (10,15,20,30,60)),
  min_notice int not null default 60 check (min_notice between 0 and 2880),
  max_days int not null default 30 check (max_days between 1 and 90),
  cancel_hours int not null default 2 check (cancel_hours between 0 and 72),
  stamps_on boolean not null default true,
  stamps_need int not null default 10 check (stamps_need between 3 and 15),
  reward text not null default 'Corte gratis' check (length(reward) between 2 and 60),
  active boolean not null default true,
  created_at timestamptz not null default now());

create table public.ag_barbers(
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.ag_businesses on delete cascade,
  name text not null check (length(name) between 2 and 40),
  bio text not null default '' check (length(bio) <= 120),
  service_ids uuid[],                       -- null = hace todos los servicios
  active boolean not null default true, sort int not null default 0,
  unique (id, business_id));
create index on public.ag_barbers(business_id);

create table public.ag_members(
  business_id uuid not null references public.ag_businesses on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  role text not null check (role in ('owner','barber')),
  barber_id uuid references public.ag_barbers on delete set null,
  primary key (business_id, user_id));
create index on public.ag_members(user_id);
create index on public.ag_members(barber_id);

create table public.ag_services(
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.ag_businesses on delete cascade,
  name text not null check (length(name) between 2 and 50),
  description text not null default '' check (length(description) <= 140),
  price int not null check (price between 0 and 10000000),
  duration int not null check (duration between 5 and 480),
  gives_stamp boolean not null default true,
  active boolean not null default true, sort int not null default 0,
  unique (id, business_id));
create index on public.ag_services(business_id);

create table public.ag_hours(
  id bigint generated always as identity primary key,
  barber_id uuid not null references public.ag_barbers on delete cascade,
  dow int not null check (dow between 0 and 6),   -- 0 = domingo
  from_min int not null check (from_min between 0 and 1439),
  to_min int not null check (to_min between 1 and 1440), check (to_min > from_min));
create index on public.ag_hours(barber_id, dow);

create table public.ag_blocks(
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.ag_businesses on delete cascade,
  barber_id uuid references public.ag_barbers on delete cascade,   -- null = toda la barbería
  starts_at timestamptz not null, ends_at timestamptz not null check (ends_at > starts_at),
  reason text not null default '');
create index on public.ag_blocks(business_id, starts_at);
create index on public.ag_blocks(barber_id);

create table public.ag_customers(
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.ag_businesses on delete cascade,
  name text not null check (length(name) between 2 and 60),
  phone text not null,
  code text not null,
  token text not null unique default replace(gen_random_uuid()::text,'-',''),
  stamps int not null default 0 check (stamps >= 0),
  notes text not null default '' check (length(notes) <= 500),
  consent_at timestamptz, created_at timestamptz not null default now(),
  unique (business_id, phone), unique (business_id, code), unique (id, business_id));

create table public.ag_appointments(
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.ag_businesses on delete cascade,
  barber_id uuid not null, service_id uuid not null, customer_id uuid not null,
  service_name text not null, price int not null,
  starts_at timestamptz not null, ends_at timestamptz not null check (ends_at > starts_at),
  status text not null default 'confirmed' check (status in ('confirmed','done','no_show','cancelled')),
  notes text not null default '' check (length(notes) <= 300),
  source text not null default 'web' check (source in ('web','panel')),
  token text not null unique default replace(gen_random_uuid()::text,'-',''),
  created_at timestamptz not null default now(),
  foreign key (barber_id, business_id) references public.ag_barbers(id, business_id),
  foreign key (service_id, business_id) references public.ag_services(id, business_id),
  foreign key (customer_id, business_id) references public.ag_customers(id, business_id) on delete cascade,
  -- La base rechaza dos horas encimadas del mismo barbero, aunque dos personas reserven a la vez.
  constraint ag_sin_doble_reserva exclude using gist
    (barber_id with =, tstzrange(starts_at, ends_at) with &&) where (status in ('confirmed','done')));
create index on public.ag_appointments(business_id, starts_at);
create index on public.ag_appointments(customer_id, business_id);
create index on public.ag_appointments(service_id, business_id);
create index on public.ag_appointments(barber_id, business_id);

create table public.ag_card_events(
  id bigint generated always as identity primary key,
  business_id uuid not null references public.ag_businesses on delete cascade,
  customer_id uuid not null references public.ag_customers on delete cascade,
  appointment_id uuid references public.ag_appointments on delete set null,
  kind text not null check (kind in ('stamp','redeem','void')),
  qty int not null, label text not null default '',
  voids bigint unique references public.ag_card_events,
  by_user uuid, created_at timestamptz not null default now());
create index on public.ag_card_events(customer_id, id desc);
create index on public.ag_card_events(appointment_id);
create index on public.ag_card_events(business_id);

create table public.ag_platform(user_id uuid primary key references auth.users on delete cascade);
create table public.ag_codes(
  code text primary key, kind text not null check (kind in ('shop','barber')),
  platform boolean not null default false,
  business_id uuid references public.ag_businesses on delete cascade,
  barber_id uuid references public.ag_barbers on delete cascade,
  note text not null default '', used_by uuid, used_at timestamptz,
  created_at timestamptz not null default now());
create index on public.ag_codes(business_id);
create index on public.ag_codes(barber_id);

do $$ declare t text; begin
  foreach t in array array['businesses','barbers','members','services','hours','blocks','customers','appointments','card_events','platform','codes'] loop
    execute format('alter table public.ag_%s enable row level security', t);
    execute format('revoke all on public.ag_%s from anon, authenticated', t);
  end loop; end $$;

-- ───────── Ayudantes internos ─────────
create function public.ag__role(p_biz uuid) returns text language sql stable security definer set search_path='' as
$$ select role from public.ag_members where business_id=p_biz and user_id=(select auth.uid()) $$;

create function public.ag__need(p_biz uuid, p_owner boolean default false) returns void language plpgsql stable security definer set search_path='' as $$
declare r text := public.ag__role(p_biz); begin
  if r is null then raise exception 'No tienes acceso a esta barbería.'; end if;
  if p_owner and r <> 'owner' then raise exception 'Solo el dueño puede hacer este cambio.'; end if;
end $$;

create function public.ag__phone(p text) returns text language plpgsql immutable set search_path='' as $$
declare d text := regexp_replace(coalesce(p,''),'\D','','g'); begin
  if length(d)=8 then d := '569'||d; elsif length(d)=9 and d like '9%' then d := '56'||d; end if;
  if length(d) < 10 or length(d) > 15 then raise exception 'Revisa el teléfono: escribe 9 dígitos, por ejemplo 9 1234 5678.'; end if;
  return d;
end $$;

create function public.ag__ts(p_tz text, p_d date, p_m int) returns timestamptz language sql stable set search_path='' as
$$ select (p_d + make_interval(mins => p_m)) at time zone p_tz $$;
create function public.ag__min(p_tz text, p_t timestamptz) returns int language sql stable set search_path='' as
$$ select (extract(hour from p_t at time zone p_tz)*60 + extract(minute from p_t at time zone p_tz))::int $$;

create function public.ag__customer(p_biz uuid, p_name text, p_phone text, p_consent boolean, out id uuid, out is_new boolean)
language plpgsql security definer set search_path='' as $$
declare ph text := public.ag__phone(p_phone); nm text := trim(regexp_replace(coalesce(p_name,''),'\s+',' ','g')); begin
  if length(nm) < 2 or length(nm) > 60 then raise exception 'Escribe tu nombre.'; end if;
  is_new := false;
  select c.id into id from public.ag_customers c where c.business_id=p_biz and c.phone=ph;
  if id is null then
    insert into public.ag_customers(business_id,name,phone,code,consent_at)
    values (p_biz,nm,ph,'BB-'||upper(substr(md5(gen_random_uuid()::text),1,6)),case when p_consent then now() end)
    on conflict (business_id,phone) do nothing returning ag_customers.id into id;
    if id is not null then is_new := true;
    else select c.id into id from public.ag_customers c where c.business_id=p_biz and c.phone=ph; end if;
  end if;
end $$;

-- Horas libres de un día
create function public.ag__free(p_biz uuid, p_service uuid, p_barber uuid, p_d date, p_skip uuid default null)
returns table(m int, barber_id uuid) language sql stable security definer set search_path='' as $$
  with b as (select * from public.ag_businesses where id=p_biz and active),
  s as (select * from public.ag_services where id=p_service and business_id=p_biz and active)
  select g.m, r.id from b, s
  join public.ag_barbers r on r.business_id=p_biz and r.active and (p_barber is null or r.id=p_barber)
       and (r.service_ids is null or s.id = any(r.service_ids))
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

create function public.ag__appt_json(a public.ag_appointments) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',a.id,'barber_id',a.barber_id,'barber',r.name,'service_id',a.service_id,'service',a.service_name,'price',a.price,
    'd',((a.starts_at at time zone b.tz)::date)::text,'m',public.ag__min(b.tz,a.starts_at),
    'dur',(extract(epoch from a.ends_at-a.starts_at)/60)::int,'status',a.status,'notes',a.notes,'source',a.source)
  from public.ag_businesses b, public.ag_barbers r where b.id=a.business_id and r.id=a.barber_id $$;

-- ───────── Cliente (sin cuenta) ─────────
create function public.ag_shop(p_slug text) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',b.id,'slug',b.slug,'name',b.name,'about',b.about,'address',b.address,'phone',b.phone,'instagram',b.instagram,
    'tz',b.tz,'slot_step',b.slot_step,'max_days',b.max_days,'cancel_hours',b.cancel_hours,'stamps_on',b.stamps_on,'stamps_need',b.stamps_need,'reward',b.reward,'active',b.active,
    'services',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'description',s.description,'price',s.price,'duration',s.duration,'gives_stamp',s.gives_stamp) order by s.sort,s.name)
       from public.ag_services s where s.business_id=b.id and s.active),'[]'),
    'barbers',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'name',r.name,'bio',r.bio,'service_ids',r.service_ids) order by r.sort,r.name)
       from public.ag_barbers r where r.business_id=b.id and r.active),'[]'),
    'hours',coalesce((select jsonb_agg(jsonb_build_object('dow',x.dow,'from',x.f,'to',x.t) order by x.dow) from
       (select h.dow,min(h.from_min) f,max(h.to_min) t from public.ag_hours h join public.ag_barbers r on r.id=h.barber_id and r.active where r.business_id=b.id group by h.dow) x),'[]'))
  from public.ag_businesses b where b.slug=lower(p_slug) $$;

create function public.ag_days(p_slug text, p_service uuid, p_barber uuid, p_from date, p_n int, p_token text default null) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_object_agg(d::date::text, (select count(distinct f.m) from public.ag__free(b.id,p_service,p_barber,d::date,(select id from public.ag_appointments where token=p_token)) f)),'{}')
  from public.ag_businesses b, generate_series(p_from, p_from + least(greatest(p_n,1),14) - 1, interval '1 day') d where b.slug=lower(p_slug) $$;

create function public.ag_slots(p_slug text, p_service uuid, p_barber uuid, p_d date, p_token text default null) returns jsonb
language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(distinct f.m),'[]') from public.ag_businesses b,
    lateral public.ag__free(b.id,p_service,p_barber,p_d,(select id from public.ag_appointments where token=p_token)) f where b.slug=lower(p_slug) $$;

create function public.ag_book(p_slug text, p_service uuid, p_barber uuid, p_d date, p_m int, p_name text, p_phone text, p_notes text default '', p_consent boolean default false, p_card text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare b public.ag_businesses; s public.ag_services; who uuid; c record; a public.ag_appointments; t0 timestamptz; cu public.ag_customers; begin
  select * into b from public.ag_businesses where slug=lower(p_slug);
  if b.id is null then raise exception 'No encontramos esta barbería.'; end if;
  if not b.active then raise exception 'Esta barbería tiene las reservas en pausa.'; end if;
  if not coalesce(p_consent,false) then raise exception 'Falta aceptar el uso de tu nombre y teléfono para la reserva.'; end if;
  if (select count(*) from public.ag_appointments where business_id=b.id and source='web' and created_at > now()-interval '10 minutes') >= 30 then
    raise exception 'Hay demasiadas reservas en este momento. Intenta en unos minutos.'; end if;
  select * into s from public.ag_services where id=p_service and business_id=b.id and active;
  -- Sin barbero elegido: el que tenga menos horas ese día
  select f.barber_id into who from public.ag__free(b.id,p_service,p_barber,p_d) f where f.m=p_m
   order by (select count(*) from public.ag_appointments x where x.barber_id=f.barber_id and x.status in ('confirmed','done') and (x.starts_at at time zone b.tz)::date=p_d), random() limit 1;
  if who is null then raise exception 'Esa hora ya no está disponible. Elige otra.'; end if;
  select * into c from public.ag__customer(b.id,p_name,p_phone,true);
  perform 1 from public.ag_customers where id=c.id for update;
  if (select count(*) from public.ag_appointments where customer_id=c.id and status='confirmed' and starts_at>now()) >= 3 then
    raise exception 'Ya tienes 3 horas agendadas con este teléfono. Cancela una para reservar otra.'; end if;
  t0 := public.ag__ts(b.tz,p_d,p_m);
  begin
    insert into public.ag_appointments(business_id,barber_id,service_id,customer_id,service_name,price,starts_at,ends_at,notes)
    values (b.id,who,s.id,c.id,s.name,s.price,t0,t0+make_interval(mins=>s.duration),left(coalesce(p_notes,''),300)) returning * into a;
  exception when exclusion_violation then raise exception 'Alguien acaba de tomar esa hora. Elige otra.'; end;
  select * into cu from public.ag_customers where id=c.id;
  -- El acceso a la tarjeta solo se entrega a quien la crea o a quien ya la tenía en su celular.
  return public.ag__appt_json(a) || jsonb_build_object('token',a.token,'card',case when c.is_new or cu.token=p_card then cu.token end);
end $$;

create function public.ag_join(p_slug text, p_name text, p_phone text, p_consent boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare b public.ag_businesses; c record; begin
  select * into b from public.ag_businesses where slug=lower(p_slug) and active;
  if b.id is null then raise exception 'No encontramos esta barbería.'; end if;
  if not coalesce(p_consent,false) then raise exception 'Falta aceptar el uso de tu nombre y teléfono.'; end if;
  if (select count(*) from public.ag_customers where business_id=b.id and created_at > now()-interval '10 minutes') >= 30 then
    raise exception 'Hay demasiados registros en este momento. Intenta en unos minutos.'; end if;
  select * into c from public.ag__customer(b.id,p_name,p_phone,true);
  if not c.is_new then raise exception 'Ese teléfono ya tiene tarjeta. Pide en la barbería que te reenvíen tu link.'; end if;
  return jsonb_build_object('card',(select token from public.ag_customers where id=c.id));
end $$;

create function public.ag_my(p_card text) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('name',c.name,'code',c.code,'token',c.token,'stamps',c.stamps,'slug',b.slug,
    'appts',coalesce((select jsonb_agg(public.ag__appt_json(a)||jsonb_build_object('token',a.token) order by a.starts_at desc) from
       (select * from public.ag_appointments where customer_id=c.id order by starts_at desc limit 30) a),'[]'),
    'events',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'kind',e.kind,'label',e.label,'at',e.created_at) order by e.id desc) from
       (select * from public.ag_card_events where customer_id=c.id order by id desc limit 30) e),'[]'))
  from public.ag_customers c join public.ag_businesses b on b.id=c.business_id where c.token=p_card $$;

create function public.ag_appt(p_token text) returns jsonb language sql stable security definer set search_path='' as $$
  select public.ag__appt_json(a)||jsonb_build_object('token',a.token,'name',split_part(c.name,' ',1),'slug',b.slug)
  from public.ag_appointments a join public.ag_customers c on c.id=a.customer_id join public.ag_businesses b on b.id=a.business_id where a.token=p_token $$;

create function public.ag__mine(p_token text) returns public.ag_appointments language plpgsql security definer set search_path='' as $$
declare a public.ag_appointments; h int; begin
  select * into a from public.ag_appointments where token=p_token for update;
  if a.id is null then raise exception 'No encontramos esa reserva.'; end if;
  if a.status <> 'confirmed' then raise exception 'Esta reserva ya no se puede cambiar.'; end if;
  select cancel_hours into h from public.ag_businesses where id=a.business_id;
  if a.starts_at < now() + make_interval(hours=>h) then raise exception 'Faltan menos de % horas. Llama a la barbería para cambiarla.', h; end if;
  return a;
end $$;

create function public.ag_cancel(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.ag_appointments := public.ag__mine(p_token); begin
  update public.ag_appointments set status='cancelled' where id=a.id returning * into a; return public.ag__appt_json(a);
end $$;

create function public.ag_move(p_token text, p_d date, p_m int) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.ag_appointments := public.ag__mine(p_token); t0 timestamptz; begin
  if not exists (select 1 from public.ag__free(a.business_id,a.service_id,a.barber_id,p_d,a.id) f where f.m=p_m) then raise exception 'Esa hora ya no está disponible. Elige otra.'; end if;
  t0 := public.ag__ts((select tz from public.ag_businesses where id=a.business_id),p_d,p_m);
  begin update public.ag_appointments set starts_at=t0, ends_at=t0+(ends_at-starts_at) where id=a.id returning * into a;
  exception when exclusion_violation then raise exception 'Alguien acaba de tomar esa hora. Elige otra.'; end;
  return public.ag__appt_json(a);
end $$;

-- ───────── Equipo ─────────
create function public.ag_me() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('platform',exists(select 1 from public.ag_platform where user_id=(select auth.uid())),
   'shops',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'slug',b.slug,'name',b.name,'role',m.role,'barber_id',m.barber_id) order by b.created_at)
     from public.ag_members m join public.ag_businesses b on b.id=m.business_id where m.user_id=(select auth.uid())),'[]')) $$;

create function public.ag_panel(p_biz uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin perform public.ag__need(p_biz);
  return (select to_jsonb(b) || jsonb_build_object('role',public.ag__role(p_biz),
    'services',coalesce((select jsonb_agg(to_jsonb(s) order by s.sort,s.name) from public.ag_services s where s.business_id=b.id),'[]'),
    'barbers',coalesce((select jsonb_agg(to_jsonb(r)||jsonb_build_object(
        'hours',coalesce((select jsonb_agg(jsonb_build_object('dow',h.dow,'from',h.from_min,'to',h.to_min) order by h.dow,h.from_min) from public.ag_hours h where h.barber_id=r.id),'[]'),
        'has_user',exists(select 1 from public.ag_members m where m.barber_id=r.id),
        'invite',case when public.ag__role(p_biz)='owner' then (select code from public.ag_codes k where k.barber_id=r.id and k.used_at is null limit 1) end) order by r.sort,r.name)
      from public.ag_barbers r where r.business_id=b.id),'[]'))
  from public.ag_businesses b where b.id=p_biz);
end $$;

create function public.ag_agenda(p_biz uuid, p_from date, p_to date) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare z text; begin perform public.ag__need(p_biz); select tz into z from public.ag_businesses where id=p_biz;
  if p_to - p_from > 100 then raise exception 'Rango demasiado largo.'; end if;
  return jsonb_build_object(
   'appts',coalesce((select jsonb_agg(public.ag__appt_json(a)||jsonb_build_object('token',a.token,'customer_id',c.id,'name',c.name,'phone',c.phone,'stamps',c.stamps) order by a.starts_at)
     from public.ag_appointments a join public.ag_customers c on c.id=a.customer_id
     where a.business_id=p_biz and a.starts_at >= public.ag__ts(z,p_from,0) and a.starts_at < public.ag__ts(z,p_to+1,0)),'[]'),
   'blocks',coalesce((select jsonb_agg(jsonb_build_object('id',k.id,'barber_id',k.barber_id,'reason',k.reason,'d',((k.starts_at at time zone z)::date)::text,'m',public.ag__min(z,k.starts_at),'dur',(extract(epoch from k.ends_at-k.starts_at)/60)::int) order by k.starts_at)
     from public.ag_blocks k where k.business_id=p_biz and k.starts_at < public.ag__ts(z,p_to+1,0) and k.ends_at > public.ag__ts(z,p_from,0)),'[]'));
end $$;

create function public.ag_staff_book(p_biz uuid, p_barber uuid, p_service uuid, p_d date, p_m int, p_name text, p_phone text, p_notes text default '') returns jsonb
language plpgsql security definer set search_path='' as $$
declare s public.ag_services; c record; a public.ag_appointments; t0 timestamptz; begin
  perform public.ag__need(p_biz);
  select * into s from public.ag_services where id=p_service and business_id=p_biz;
  if s.id is null then raise exception 'Elige un servicio.'; end if;
  if not exists (select 1 from public.ag_barbers where id=p_barber and business_id=p_biz) then raise exception 'Elige un barbero.'; end if;
  select * into c from public.ag__customer(p_biz,p_name,p_phone,false);
  t0 := public.ag__ts((select tz from public.ag_businesses where id=p_biz),p_d,p_m);
  begin insert into public.ag_appointments(business_id,barber_id,service_id,customer_id,service_name,price,starts_at,ends_at,notes,source)
    values (p_biz,p_barber,s.id,c.id,s.name,s.price,t0,t0+make_interval(mins=>s.duration),left(coalesce(p_notes,''),300),'panel') returning * into a;
  exception when exclusion_violation then raise exception 'Se topa con otra hora de ese barbero.'; end;
  return public.ag__appt_json(a)||jsonb_build_object('token',a.token);
end $$;

create function public.ag_staff_move(p_id uuid, p_barber uuid, p_d date, p_m int) returns void language plpgsql security definer set search_path='' as $$
declare a public.ag_appointments; t0 timestamptz; begin
  select * into a from public.ag_appointments where id=p_id for update; perform public.ag__need(a.business_id);
  if a.status <> 'confirmed' then raise exception 'Solo se mueven horas confirmadas.'; end if;
  t0 := public.ag__ts((select tz from public.ag_businesses where id=a.business_id),p_d,p_m);
  begin update public.ag_appointments set barber_id=p_barber, starts_at=t0, ends_at=t0+(ends_at-starts_at) where id=a.id;
  exception when exclusion_violation then raise exception 'Se topa con otra hora de ese barbero.'; end;
end $$;

create function public.ag__void(p_ev public.ag_card_events) returns void language plpgsql security definer set search_path='' as $$
begin
  if p_ev.kind='stamp' and (select stamps from public.ag_customers where id=p_ev.customer_id for update) < p_ev.qty then
    raise exception 'Ese sello ya se usó en un canje. Deshaz primero el canje.'; end if;
  insert into public.ag_card_events(business_id,customer_id,appointment_id,kind,qty,label,voids,by_user)
   values (p_ev.business_id,p_ev.customer_id,p_ev.appointment_id,'void',-p_ev.qty,'Anulado: '||p_ev.label,p_ev.id,(select auth.uid()));
  update public.ag_customers set stamps=stamps-p_ev.qty where id=p_ev.customer_id;
end $$;

create function public.ag_status(p_id uuid, p_status text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.ag_appointments; e public.ag_card_events; n int; begin
  select * into a from public.ag_appointments where id=p_id for update; perform public.ag__need(a.business_id);
  begin update public.ag_appointments set status=p_status where id=p_id;
  exception when exclusion_violation then raise exception 'Esa hora ya la ocupa otro cliente.'; end;
  select * into e from public.ag_card_events x where x.appointment_id=p_id and x.kind='stamp' and not exists (select 1 from public.ag_card_events v where v.voids=x.id);
  if p_status='done' and e.id is null and (select stamps_on from public.ag_businesses where id=a.business_id) and (select gives_stamp from public.ag_services where id=a.service_id) then
    insert into public.ag_card_events(business_id,customer_id,appointment_id,kind,qty,label,by_user) values (a.business_id,a.customer_id,a.id,'stamp',1,a.service_name,(select auth.uid()));
    update public.ag_customers set stamps=stamps+1 where id=a.customer_id;
  elsif p_status<>'done' and e.id is not null then perform public.ag__void(e); end if;
  select stamps into n from public.ag_customers where id=a.customer_id;
  return jsonb_build_object('stamps',n);
end $$;

create function public.ag_customers_list(p_biz uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin perform public.ag__need(p_biz);
  return coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'phone',c.phone,'code',c.code,'token',c.token,'stamps',c.stamps,'notes',c.notes,'visits',v.n,'spent',v.s,'last',v.l,'noshow',v.x) order by c.name)
    from public.ag_customers c cross join lateral (select count(*) filter (where status='done') n, coalesce(sum(price) filter (where status='done'),0) s,
      max((starts_at at time zone b.tz)::date) filter (where status='done')::text l, count(*) filter (where status='no_show') x
      from public.ag_appointments a, public.ag_businesses b where a.customer_id=c.id and b.id=p_biz) v where c.business_id=p_biz),'[]');
end $$;

create function public.ag_customer_save(p_biz uuid, p_id uuid, p_name text, p_phone text, p_notes text) returns uuid language plpgsql security definer set search_path='' as $$
declare c record; begin perform public.ag__need(p_biz);
  if p_id is null then select * into c from public.ag__customer(p_biz,p_name,p_phone,false);
    if not c.is_new then raise exception 'Ya hay un cliente con ese teléfono.'; end if;
    update public.ag_customers set notes=coalesce(p_notes,'') where id=c.id; return c.id; end if;
  begin update public.ag_customers set name=trim(p_name),phone=public.ag__phone(p_phone),notes=coalesce(p_notes,'') where id=p_id and business_id=p_biz;
  exception when unique_violation then raise exception 'Ya hay un cliente con ese teléfono.'; when check_violation then raise exception 'Revisa el nombre y las notas.'; end;
  return p_id;
end $$;
create function public.ag_customer_delete(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need((select business_id from public.ag_customers where id=p_id),true);
  delete from public.ag_card_events where customer_id=p_id and voids is not null; delete from public.ag_customers where id=p_id; end $$;

create function public.ag_stamp(p_customer uuid, p_label text default 'Visita') returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.ag_customers; begin
  select * into c from public.ag_customers where id=p_customer for update; perform public.ag__need(c.business_id);
  if exists (select 1 from public.ag_card_events e where e.customer_id=c.id and e.kind='stamp' and e.created_at > now()-interval '30 minutes'
      and not exists (select 1 from public.ag_card_events v where v.voids=e.id)) then raise exception 'Ya recibió un sello hace menos de 30 minutos.'; end if;
  insert into public.ag_card_events(business_id,customer_id,kind,qty,label,by_user) values (c.business_id,c.id,'stamp',1,left(coalesce(p_label,'Visita'),60),(select auth.uid()));
  update public.ag_customers set stamps=stamps+1 where id=c.id; return jsonb_build_object('stamps',c.stamps+1);
end $$;
create function public.ag_redeem(p_customer uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.ag_customers; b public.ag_businesses; begin
  select * into c from public.ag_customers where id=p_customer for update; perform public.ag__need(c.business_id);
  select * into b from public.ag_businesses where id=c.business_id;
  if c.stamps < b.stamps_need then raise exception 'Le faltan % sellos para el premio.', b.stamps_need-c.stamps; end if;
  insert into public.ag_card_events(business_id,customer_id,kind,qty,label,by_user) values (b.id,c.id,'redeem',-b.stamps_need,b.reward,(select auth.uid()));
  update public.ag_customers set stamps=stamps-b.stamps_need where id=c.id; return jsonb_build_object('stamps',c.stamps-b.stamps_need);
end $$;
create function public.ag_undo(p_customer uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare c public.ag_customers; e public.ag_card_events; begin
  select * into c from public.ag_customers where id=p_customer for update; perform public.ag__need(c.business_id);
  select * into e from public.ag_card_events x where x.customer_id=c.id and x.kind<>'void' and x.created_at > now()-interval '24 hours'
    and not exists (select 1 from public.ag_card_events v where v.voids=x.id) order by x.id desc limit 1;
  if e.id is null then raise exception 'No hay movimientos de las últimas 24 horas para deshacer.'; end if;
  perform public.ag__void(e); return jsonb_build_object('stamps',(select stamps from public.ag_customers where id=c.id));
end $$;

create function public.ag_block(p_biz uuid, p_barber uuid, p_d date, p_m int, p_d2 date, p_m2 int, p_reason text) returns void language plpgsql security definer set search_path='' as $$
declare z text; begin perform public.ag__need(p_biz, p_barber is null); select tz into z from public.ag_businesses where id=p_biz;
  if p_barber is not null and not exists (select 1 from public.ag_barbers where id=p_barber and business_id=p_biz) then raise exception 'Elige un barbero.'; end if;
  if public.ag__ts(z,p_d2,p_m2) <= public.ag__ts(z,p_d,p_m) then raise exception 'El término debe ser después del inicio.'; end if;
  insert into public.ag_blocks(business_id,barber_id,starts_at,ends_at,reason) values (p_biz,p_barber,public.ag__ts(z,p_d,p_m),public.ag__ts(z,p_d2,p_m2),left(coalesce(p_reason,''),80));
end $$;
create function public.ag_unblock(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare k public.ag_blocks; begin select * into k from public.ag_blocks where id=p_id; perform public.ag__need(k.business_id, k.barber_id is null); delete from public.ag_blocks where id=p_id; end $$;

create function public.ag_save_business(p_biz uuid, p jsonb) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need(p_biz,true);
  update public.ag_businesses b set name=coalesce(p->>'name',b.name), about=left(coalesce(p->>'about',b.about),200), address=left(coalesce(p->>'address',b.address),120),
    phone=case when p ? 'phone' then case when trim(p->>'phone')='' then '' else public.ag__phone(p->>'phone') end else b.phone end,
    instagram=left(regexp_replace(coalesce(p->>'instagram',b.instagram),'[^A-Za-z0-9._]','','g'),40),
    slot_step=coalesce((p->>'slot_step')::int,b.slot_step), min_notice=coalesce((p->>'min_notice')::int,b.min_notice), max_days=coalesce((p->>'max_days')::int,b.max_days),
    cancel_hours=coalesce((p->>'cancel_hours')::int,b.cancel_hours), stamps_on=coalesce((p->>'stamps_on')::boolean,b.stamps_on),
    stamps_need=coalesce((p->>'stamps_need')::int,b.stamps_need), reward=coalesce(p->>'reward',b.reward) where b.id=p_biz;
exception when check_violation then raise exception 'Hay un valor fuera de rango. Revisa los datos.'; end $$;

create function public.ag_save_service(p_biz uuid, p jsonb) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need(p_biz,true);
  if p->>'id' is null then insert into public.ag_services(business_id,name,description,price,duration,gives_stamp,active,sort)
    values (p_biz,trim(p->>'name'),coalesce(p->>'description',''),(p->>'price')::int,(p->>'duration')::int,coalesce((p->>'gives_stamp')::boolean,true),coalesce((p->>'active')::boolean,true),(select coalesce(max(sort),0)+1 from public.ag_services where business_id=p_biz));
  else update public.ag_services set name=trim(p->>'name'),description=coalesce(p->>'description',''),price=(p->>'price')::int,duration=(p->>'duration')::int,
    gives_stamp=coalesce((p->>'gives_stamp')::boolean,true),active=coalesce((p->>'active')::boolean,true) where id=(p->>'id')::uuid and business_id=p_biz; end if;
exception when check_violation or not_null_violation or invalid_text_representation then raise exception 'Revisa nombre, precio y duración.'; end $$;

create function public.ag_save_barber(p_biz uuid, p jsonb) returns void language plpgsql security definer set search_path='' as $$
declare i uuid := (p->>'id')::uuid; ids uuid[]; begin perform public.ag__need(p_biz,true);
  if jsonb_typeof(p->'service_ids')='array' then select array_agg(x::uuid) into ids from jsonb_array_elements_text(p->'service_ids') x; end if;
  if i is null then insert into public.ag_barbers(business_id,name,bio,service_ids,active,sort)
     values (p_biz,trim(p->>'name'),coalesce(p->>'bio',''),ids,coalesce((p->>'active')::boolean,true),(select coalesce(max(sort),0)+1 from public.ag_barbers where business_id=p_biz)) returning id into i;
  else update public.ag_barbers set name=trim(p->>'name'),bio=coalesce(p->>'bio',''),service_ids=ids,active=coalesce((p->>'active')::boolean,true) where id=i and business_id=p_biz;
     if not found then raise exception 'No encontramos a ese barbero.'; end if; end if;
  if p ? 'hours' then delete from public.ag_hours where barber_id=i;
    insert into public.ag_hours(barber_id,dow,from_min,to_min) select i,(h->>'dow')::int,(h->>'from')::int,(h->>'to')::int from jsonb_array_elements(p->'hours') h; end if;
exception when check_violation or not_null_violation then raise exception 'Revisa el nombre y que cada horario termine después de empezar.'; end $$;

create function public.ag__newcode() returns text language sql volatile set search_path='' as
$$ select upper(substr(replace(gen_random_uuid()::text,'-',''),1,4)||'-'||substr(replace(gen_random_uuid()::text,'-',''),1,4)||'-'||substr(replace(gen_random_uuid()::text,'-',''),1,4)) $$;

create function public.ag_invite(p_barber uuid) returns text language plpgsql security definer set search_path='' as $$
declare z uuid; k text; begin select business_id into z from public.ag_barbers where id=p_barber; perform public.ag__need(z,true);
  if exists (select 1 from public.ag_members where barber_id=p_barber) then raise exception 'Ese barbero ya tiene acceso.'; end if;
  delete from public.ag_codes where barber_id=p_barber and used_at is null; k := public.ag__newcode();
  insert into public.ag_codes(code,kind,business_id,barber_id) values (k,'barber',z,p_barber); return k; end $$;
create function public.ag_revoke(p_barber uuid) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need((select business_id from public.ag_barbers where id=p_barber),true);
  delete from public.ag_members where barber_id=p_barber and role='barber'; delete from public.ag_codes where barber_id=p_barber and used_at is null; end $$;

create function public.ag_code_ok(p_code text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.ag_codes where code=upper(trim(p_code)) and used_at is null) $$;

create function public.ag_use_code(p_code text, p_shop text default null, p_slug text default null, p_barber text default null) returns uuid language plpgsql security definer set search_path='' as $$
declare k public.ag_codes; u uuid := (select auth.uid()); z uuid; r uuid; begin
  if u is null then raise exception 'Inicia sesión primero.'; end if;
  select * into k from public.ag_codes where code=upper(trim(p_code)) and used_at is null for update;
  if k.code is null then raise exception 'El código no existe o ya se usó.'; end if;
  if k.kind='barber' then
    insert into public.ag_members(business_id,user_id,role,barber_id) values (k.business_id,u,'barber',k.barber_id) on conflict do nothing; z := k.business_id;
  else
    begin insert into public.ag_businesses(name,slug) values (trim(p_shop),lower(trim(p_slug))) returning id into z;
    exception when unique_violation then raise exception 'Ese link ya está ocupado. Prueba con otro.';
      when check_violation or not_null_violation then raise exception 'Revisa el nombre y el link (minúsculas, números y guiones).'; end;
    begin insert into public.ag_barbers(business_id,name) values (z,trim(p_barber)) returning id into r;
    exception when check_violation or not_null_violation then raise exception 'Escribe tu nombre.'; end;
    insert into public.ag_members(business_id,user_id,role,barber_id) values (z,u,'owner',r);
    insert into public.ag_hours(barber_id,dow,from_min,to_min) select r,d,600,1200 from generate_series(1,6) d;
    insert into public.ag_services(business_id,name,description,price,duration,sort) values
      (z,'Corte','Corte a tijera o máquina, con lavado',12000,30,1),(z,'Corte + barba','Corte completo y arreglo de barba',18000,60,2),(z,'Barba','Perfilado con navaja y toalla caliente',8000,30,3);
    if k.platform then insert into public.ag_platform values (u) on conflict do nothing; end if;
  end if;
  update public.ag_codes set used_by=u, used_at=now() where code=k.code; return z;
end $$;

-- ───────── Administrador general de la plataforma ─────────
create function public.ag__admin() returns void language plpgsql stable security definer set search_path='' as
$$ begin if not exists (select 1 from public.ag_platform where user_id=(select auth.uid())) then raise exception 'Solo el administrador general puede ver esto.'; end if; end $$;
create function public.ag_admin() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin perform public.ag__admin(); return jsonb_build_object(
  'shops',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'name',b.name,'slug',b.slug,'active',b.active,'created',b.created_at,
     'month',(select count(*) from public.ag_appointments a where a.business_id=b.id and a.created_at>now()-interval '30 days')) order by b.created_at desc) from public.ag_businesses b),'[]'),
  'codes',coalesce((select jsonb_agg(jsonb_build_object('code',code,'note',note) order by created_at desc) from public.ag_codes where kind='shop' and used_at is null),'[]')); end $$;
create function public.ag_admin_code(p_note text) returns text language plpgsql security definer set search_path='' as $$
declare k text := public.ag__newcode(); begin perform public.ag__admin(); insert into public.ag_codes(code,kind,note) values (k,'shop',left(coalesce(p_note,''),60)); return k; end $$;
create function public.ag_admin_active(p_biz uuid, p_on boolean) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__admin(); update public.ag_businesses set active=p_on where id=p_biz; end $$;

-- ───────── Permisos de ejecución ─────────
do $$ declare f record; begin
  for f in select p.oid::regprocedure sig, p.proname n from pg_proc p where p.pronamespace='public'::regnamespace and p.proname like 'ag\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.n in ('ag_shop','ag_days','ag_slots','ag_book','ag_join','ag_my','ag_appt','ag_cancel','ag_move') then execute format('grant execute on function %s to anon, authenticated', f.sig);
    elsif f.n = 'ag_code_ok' then execute format('grant execute on function %s to service_role', f.sig);
    elsif f.n not like 'ag\_\_%' then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop; end $$;
