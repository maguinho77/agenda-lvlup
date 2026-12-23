-- Notificaciones en el celular (Web Push). Los hechos dejan un aviso en ag_notes y la función ag-push lo envía
do $$ begin
  if exists (select 1 from pg_available_extensions where name='pg_net') then create extension if not exists pg_net with schema extensions; end if;
  if exists (select 1 from pg_available_extensions where name='pg_cron') then create extension if not exists pg_cron with schema pg_catalog; end if;
end $$;

alter table public.ag_businesses
  add column promo_on boolean not null default true,
  add column promo_days int not null default 5 check (promo_days between 3 and 90),
  add column promo_text text not null default 'Con este calor de verano, un corte fresco se agradece. Reserva tu hora en un minuto.' check (length(promo_text) between 5 and 160),
  add column promo_until date default '2027-03-20';
alter table public.ag_customers add column promo_at timestamptz;

create table public.ag_push_cfg (one boolean primary key default true check (one), fn_url text, pub text, priv_id uuid);
insert into public.ag_push_cfg(fn_url) values ('https://xctkxpwnkbrelbkaniwj.supabase.co/functions/v1/ag-push');
-- Un celular puede recibir avisos de varias barberías, como cliente o como dueño
create table public.ag_push (
  id uuid primary key default gen_random_uuid(), business_id uuid not null references public.ag_businesses on delete cascade,
  user_id uuid references auth.users on delete cascade, customer_id uuid references public.ag_customers on delete cascade,
  endpoint text not null check (length(endpoint) <= 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|([a-z0-9-]+\.)+push\.apple\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)+notify\.windows\.com)/'),
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{80,100}$'), auth text not null check (auth ~ '^[A-Za-z0-9_-]{16,40}$'),
  promo boolean not null default false, created_at timestamptz not null default now(), check ((user_id is null) <> (customer_id is null)));
create unique index ag_push_staff_u on public.ag_push(endpoint, business_id) where user_id is not null;
create unique index ag_push_client_u on public.ag_push(endpoint, business_id) where customer_id is not null;
create index on public.ag_push(business_id); create index on public.ag_push(customer_id);
create table public.ag_notes (
  id bigint generated always as identity primary key, business_id uuid not null references public.ag_businesses on delete cascade,
  kind text not null check (kind in ('staff','client','promo')), customer_id uuid references public.ag_customers on delete cascade, push_id uuid references public.ag_push on delete cascade,
  title text not null, body text not null, url text not null, created_at timestamptz not null default now(), sent_at timestamptz);
create index on public.ag_notes(id) where sent_at is null;
alter table public.ag_push_cfg enable row level security; alter table public.ag_push enable row level security; alter table public.ag_notes enable row level security;
revoke all on public.ag_push_cfg, public.ag_push, public.ag_notes from anon, authenticated;

-- Despierta a la función que envía. Si algo falla, la reserva o el pago siguen su curso
create function public.ag__poke() returns trigger language plpgsql security definer set search_path='' as $$
begin begin perform net.http_post(url := (select fn_url from public.ag_push_cfg), body := '{}'::jsonb); exception when others then raise warning 'ag-push: %', sqlerrm; end; return null; end $$;
create trigger ag_poke after insert on public.ag_notes for each statement execute function public.ag__poke();

create function public.ag__note(p_biz uuid, p_kind text, p_customer uuid, p_title text, p_body text, p_url text) returns void language plpgsql security definer set search_path='' as $$
begin
  if exists (select 1 from public.ag_push p where p.business_id=p_biz and case when p_kind='staff' then p.user_id is not null else p.customer_id=p_customer end) then
    insert into public.ag_notes(business_id,kind,customer_id,title,body,url)
    select b.id,p_kind,p_customer,left(p_title,80),left(p_body,200),'/?b='||b.slug||p_url from public.ag_businesses b where b.id=p_biz; end if;
exception when others then raise warning 'aviso: %', sqlerrm; end $$;

create function public.ag__when(p_tz text, p_t timestamptz) returns text language sql stable set search_path='' as $$
  select case l::date - (now() at time zone p_tz)::date when 0 then 'hoy' when 1 then 'mañana' else
    'el '||(array['domingo','lunes','martes','miércoles','jueves','viernes','sábado'])[extract(dow from l)::int+1]||' '||extract(day from l)::int||' de '||
    (array['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'])[extract(month from l)::int] end || ' a las '||to_char(l,'HH24:MI')
  from (select p_t at time zone p_tz l) x $$;
create function public.ag__clp(p int) returns text language sql immutable set search_path='' as $$ select '$'||replace(to_char(p,'FM999,999,999'),',','.') $$;

-- Reservas: nueva hora, asistencia confirmada y abono recibido
create function public.ag__push_appt() returns trigger language plpgsql security definer set search_path='' as $$
declare tz text; who text; barber text; w text; d text; begin
  if new.status <> 'confirmed' or new.starts_at < now() then return null; end if;
  select b.tz into tz from public.ag_businesses b where b.id=new.business_id; select name into who from public.ag_customers where id=new.customer_id; select name into barber from public.ag_barbers where id=new.barber_id;
  w := public.ag__when(tz,new.starts_at); d := (new.starts_at at time zone tz)::date::text;
  if tg_op='INSERT' then
    if new.source='web' then perform public.ag__note(new.business_id,'staff',null,'Nueva hora reservada',who||': '||new.service_name||' con '||barber||', '||w||'.','&aviso='||d||'#panel-agenda'); end if;
    if new.deposit > 0 and new.paid_at is null then perform public.ag__note(new.business_id,'client',new.customer_id,'Falta tu abono','Abona '||public.ag__clp(least(new.deposit,new.price))||' para confirmar tu hora: '||new.service_name||', '||w||'.','#c-'||new.token);
    else perform public.ag__note(new.business_id,'client',new.customer_id,'Tu hora está confirmada',new.service_name||' con '||barber||', '||w||'.','#c-'||new.token); end if;
  else
    if old.sure_at is null and new.sure_at is not null then perform public.ag__note(new.business_id,'staff',null,who||' confirmó que viene',new.service_name||' con '||barber||', '||w||'.','&aviso='||d||'#panel-agenda'); end if;
    if old.paid_at is null and new.paid_at is not null then perform public.ag__note(new.business_id,'client',new.customer_id,'Pago recibido, hora confirmada',new.service_name||' con '||barber||', '||w||'.','#c-'||new.token); end if;
  end if; return null;
exception when others then raise warning 'aviso: %', sqlerrm; return null; end $$;
create trigger ag_push_appt_new after insert on public.ag_appointments for each row execute function public.ag__push_appt();
create trigger ag_push_appt_upd after update of sure_at, paid_at on public.ag_appointments for each row execute function public.ag__push_appt();

create function public.ag__push_paid() returns trigger language plpgsql security definer set search_path='' as $$
declare r record; begin
  if old.status='pending' and new.status='paid' then
    select c.name, a.service_name s, a.starts_at t, b.tz into r from public.ag_appointments a join public.ag_customers c on c.id=a.customer_id join public.ag_businesses b on b.id=a.business_id where a.id=new.appointment_id;
    perform public.ag__note(new.business_id,'staff',null,'Pago recibido: '||public.ag__clp(new.amount),r.name||' pagó con '||case new.provider when 'mp' then 'Mercado Pago' else 'Flow' end||' por '||r.s||', '||public.ag__when(r.tz,r.t)||'.','&aviso='||(r.t at time zone r.tz)::date||'#panel-agenda');
  end if; return null;
exception when others then raise warning 'aviso: %', sqlerrm; return null; end $$;
create trigger ag_push_paid after update of status on public.ag_payments for each row execute function public.ag__push_paid();

-- Clientes: perfil nuevo (solo si lo creó el propio cliente) y sello sumado
create function public.ag__push_cust() returns trigger language plpgsql security definer set search_path='' as $$
declare b public.ag_businesses; n int; begin
  if tg_op='INSERT' then if new.consent_at is not null then perform public.ag__note(new.business_id,'staff',null,'Nuevo cliente',new.name||' creó su perfil.','&aviso=1#panel-clientes'); end if; return null; end if;
  if new.stamps = old.stamps+1 then
    select * into b from public.ag_businesses where id=new.business_id; n := b.stamps_need-new.stamps;
    if b.stamps_on then perform public.ag__note(b.id,'client',new.id,case when n>0 then 'Sumaste un sello' else 'Completaste tu tarjeta' end,
      case when n>0 then 'Llevas '||new.stamps||' de '||b.stamps_need||'. '||case n when 1 then 'Te falta 1' else 'Te faltan '||n end||' para tu premio: '||lower(b.reward)||'.' else 'Ya ganaste tu premio: '||lower(b.reward)||'. Pídelo en tu próxima visita.' end,'#tarjeta'); end if;
  end if; return null;
exception when others then raise warning 'aviso: %', sqlerrm; return null; end $$;
create trigger ag_push_cust_new after insert on public.ag_customers for each row execute function public.ag__push_cust();
create trigger ag_push_cust_stamp after update of stamps on public.ag_customers for each row execute function public.ag__push_cust();

-- Recordatorio de corte: corre cada hora y envía a las 11:00 de cada barbería. Salta a quien ya tiene hora o acaba de venir
create function public.ag__promo(p_hour int default null) returns int language plpgsql security definer set search_path='' as $$
declare n int; begin
  delete from public.ag_notes where created_at < now()-interval '30 days';
  with due as (
    select c.id, b.id biz, b.slug, b.name, b.promo_text from public.ag_businesses b join public.ag_customers c on c.business_id=b.id
    where b.active and b.promo_on and coalesce(p_hour,extract(hour from now() at time zone b.tz)::int)=11 and (b.promo_until is null or (now() at time zone b.tz)::date <= b.promo_until)
      and (now() at time zone b.tz)::date - (coalesce(c.promo_at,(select min(p.created_at) from public.ag_push p where p.customer_id=c.id and p.promo)) at time zone b.tz)::date >= b.promo_days
      and exists (select 1 from public.ag_push p where p.customer_id=c.id and p.promo)
      and not exists (select 1 from public.ag_appointments a where a.customer_id=c.id and ((a.status='confirmed' and a.starts_at > now()) or (a.status='done' and a.starts_at > now()-make_interval(days=>b.promo_days))))),
  mark as (update public.ag_customers c set promo_at=now() from due where c.id=due.id returning c.id)
  insert into public.ag_notes(business_id,kind,customer_id,title,body,url) select biz,'promo',due.id,'¿Te toca corte?',promo_text,'/?b='||slug||'#reservar' from due join mark using (id);
  get diagnostics n = row_count; return n; end $$;
select cron.schedule('ag-avisos','0 * * * *','select public.ag__promo()');

create function public.ag_push_key() returns text language sql stable security definer set search_path='' as $$ select pub from public.ag_push_cfg $$;
create function public.ag__push_put(p_biz uuid, p_user uuid, p_customer uuid, p_endpoint text, p_p256dh text, p_auth text, p_promo boolean) returns uuid language plpgsql security definer set search_path='' as $$
declare i uuid; begin
  update public.ag_push set user_id=p_user, customer_id=p_customer, p256dh=p_p256dh, auth=p_auth, promo=p_promo where endpoint=p_endpoint and business_id=p_biz and (user_id is null)=(p_user is null);
  if found then return null; end if;
  insert into public.ag_push(business_id,user_id,customer_id,endpoint,p256dh,auth,promo) values (p_biz,p_user,p_customer,p_endpoint,p_p256dh,p_auth,p_promo) on conflict do nothing returning id into i; return i;
exception when check_violation then raise exception 'Este navegador no permite notificaciones. Prueba con Chrome o Safari.'; end $$;

create function public.ag_push_client(p_card text, p_endpoint text, p_p256dh text, p_auth text, p_promo boolean) returns void language plpgsql security definer set search_path='' as $$
declare c record; i uuid; begin
  select c0.id, c0.business_id biz, b.slug, b.stamps_on into c from public.ag_customers c0 join public.ag_businesses b on b.id=c0.business_id where c0.token=p_card;
  if c.id is null then raise exception 'No encontramos tu perfil.'; end if;
  i := public.ag__push_put(c.biz,null,c.id,p_endpoint,p_p256dh,p_auth,coalesce(p_promo,false)); if i is null then return; end if;
  delete from public.ag_push where id in (select id from public.ag_push where customer_id=c.id order by created_at desc offset 5);
  insert into public.ag_notes(business_id,kind,customer_id,push_id,title,body,url) values (c.biz,'client',c.id,i,'Notificaciones activadas','Te avisaremos cuando tu hora esté confirmada'||case when c.stamps_on then ' y cuando sumes un sello.' else '.' end,'/?b='||c.slug||'#perfil'); end $$;

-- El dueño activa de una vez todas sus barberías
create function public.ag_push_staff(p_endpoint text, p_p256dh text, p_auth text) returns int language plpgsql security definer set search_path='' as $$
declare m record; i uuid; n int := 0; first uuid; fb uuid; begin
  for m in select business_id from public.ag_members where user_id=(select auth.uid()) and role='owner' limit 200 loop
    i := public.ag__push_put(m.business_id,(select auth.uid()),null,p_endpoint,p_p256dh,p_auth,false); n := n+1; if i is not null and first is null then first := i; fb := m.business_id; end if; end loop;
  if n=0 then raise exception 'Solo el dueño recibe estas notificaciones.'; end if;
  if first is not null and n = (select count(*) from public.ag_push where endpoint=p_endpoint and user_id is not null and created_at > now()-interval '10 seconds') then
    insert into public.ag_notes(business_id,kind,push_id,title,body,url) select id,'staff',first,'Notificaciones activadas','Te avisaremos de nuevas horas, clientes y pagos.','/?b='||slug||'&aviso=1#panel-agenda' from public.ag_businesses where id=fb; end if;
  return n; end $$;

create function public.ag_push_off(p_endpoint text, p_slug text default null) returns void language sql security definer set search_path='' as $$
  delete from public.ag_push p using public.ag_businesses b where b.id=p.business_id and p.endpoint=p_endpoint and case when p_slug is null then p.user_id is not null else p.customer_id is not null and b.slug=lower(p_slug) end $$;

create function public.ag_save_promo(p_biz uuid, p_on boolean, p_days int, p_text text, p_until date) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need(p_biz,true);
  update public.ag_businesses set promo_on=p_on, promo_days=p_days, promo_text=trim(p_text), promo_until=p_until where id=p_biz;
exception when check_violation then raise exception 'Revisa el mensaje (5 a 160 letras) y los días (3 a 90).'; end $$;

create or replace function public.ag_shop(p_slug text) returns jsonb language sql stable security definer set search_path='' as $$
  select public.ag__shop_base(p_slug) || (select jsonb_build_object('pay_local',pay_local,'mp',mp_on,'flow',flow_on,'icon_v',icon_v,
    'promo_days',case when promo_on and (promo_until is null or promo_until >= (now() at time zone tz)::date) then promo_days end) from public.ag_businesses where slug=lower(p_slug)) $$;

-- Solo para la función ag-push
create function public.ag_push_init(p_pub text, p_priv text) returns void language plpgsql security definer set search_path='' as $$
begin perform 1 from public.ag_push_cfg for update; if (select pub from public.ag_push_cfg) is null then update public.ag_push_cfg set priv_id=vault.create_secret(p_priv,'ag_push'), pub=p_pub where one; end if; end $$;
create function public.ag_push_keys() returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('pub',c.pub,'priv',s.decrypted_secret) from public.ag_push_cfg c join vault.decrypted_secrets s on s.id=c.priv_id $$;
create function public.ag_push_claim() returns jsonb language sql volatile security definer set search_path='' as $$
  with n as (update public.ag_notes set sent_at=now() where id in (select id from public.ag_notes where sent_at is null and created_at > now()-interval '1 hour' order by id limit 50 for update skip locked) returning *)
  select jsonb_build_object('n',(select count(*) from n),'items',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'endpoint',p.endpoint,'p256dh',p.p256dh,'auth',p.auth,'kind',n.kind,'title',n.title,
      'body',n.body,'url',n.url,'tag',n.id::text,'shop',b.name,'icon',case when b.icon_v<>'' then '/app/'||b.slug||'/'||b.icon_v||'.png' else '/img/icon-192.png' end))
    from n join public.ag_businesses b on b.id=n.business_id join public.ag_push p on p.business_id=n.business_id and (n.push_id is null or n.push_id=p.id) and case n.kind
      when 'staff' then p.user_id is not null and exists (select 1 from public.ag_members m where m.business_id=p.business_id and m.user_id=p.user_id and m.role='owner')
      when 'promo' then p.customer_id=n.customer_id and p.promo else p.customer_id=n.customer_id end),'[]')) $$;
create function public.ag_push_gone(p_ids uuid[]) returns void language sql security definer set search_path='' as $$ delete from public.ag_push where id=any(p_ids) $$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure sig, p.proname n from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in ('ag__poke','ag__note','ag__when','ag__clp','ag__push_appt','ag__push_paid','ag__push_cust','ag__promo','ag__push_put','ag_push_key','ag_push_client','ag_push_staff','ag_push_off','ag_save_promo','ag_push_init','ag_push_keys','ag_push_claim','ag_push_gone') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.n in ('ag_push_key','ag_push_client','ag_push_off') then execute format('grant execute on function %s to anon, authenticated', f.sig);
    elsif f.n in ('ag_push_staff','ag_save_promo') then execute format('grant execute on function %s to authenticated', f.sig);
    elsif f.n in ('ag_push_init','ag_push_keys','ag_push_claim','ag_push_gone') then execute format('grant execute on function %s to service_role', f.sig); end if;
  end loop; end $$;
