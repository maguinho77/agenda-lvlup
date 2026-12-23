-- Pagos en línea con Mercado Pago y Flow. Cada barbería usa su propia cuenta; las claves quedan cifradas en Vault.
alter table public.ag_businesses
  add column pay_local boolean not null default true, add column mp_on boolean not null default false,
  add column flow_on boolean not null default false, add column flow_sandbox boolean not null default false;
alter table public.ag_appointments add column paid_amount int not null default 0;

create table public.ag_pay_keys(
  business_id uuid not null references public.ag_businesses on delete cascade, provider text not null check (provider in ('mp','flow')),
  key_id uuid not null, secret_id uuid, primary key (business_id, provider));
create table public.ag_payments(
  id uuid primary key default gen_random_uuid(), business_id uuid not null references public.ag_businesses on delete cascade,
  appointment_id uuid not null references public.ag_appointments on delete cascade, provider text not null check (provider in ('mp','flow')),
  amount int not null check (amount > 0), status text not null default 'pending' check (status in ('pending','paid')),
  ref text, provider_payment text, site text not null, created_at timestamptz not null default now(), paid_at timestamptz);
create index on public.ag_payments(appointment_id, created_at desc);
create index on public.ag_payments(business_id);
create table public.ag_sites(url text primary key check (url ~ '^https://[^\s"<>?#]+/$'));
insert into public.ag_sites values ('https://agenda-lvlup.lvlcutz.workers.dev/');
do $$ declare t text; begin foreach t in array array['pay_keys','payments','sites'] loop
  execute format('alter table public.ag_%s enable row level security', t); execute format('revoke all on public.ag_%s from anon, authenticated', t); end loop; end $$;

-- Borra las claves guardadas de una pasarela
create function public.ag__drop_keys(p_biz uuid, p_provider text) returns void language plpgsql security definer set search_path='' as $$
begin delete from vault.secrets where id in (select key_id from public.ag_pay_keys where business_id=p_biz and provider=p_provider union select secret_id from public.ag_pay_keys where business_id=p_biz and provider=p_provider);
  delete from public.ag_pay_keys where business_id=p_biz and provider=p_provider; end $$;
create function public.ag__keys(p_biz uuid, p_provider text) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('key',(select decrypted_secret from vault.decrypted_secrets where id=k.key_id),'secret',(select decrypted_secret from vault.decrypted_secrets where id=k.secret_id),
    'sandbox',(select flow_sandbox from public.ag_businesses where id=p_biz)) from public.ag_pay_keys k where k.business_id=p_biz and k.provider=p_provider $$;

create function public.ag_save_gateway(p_biz uuid, p_provider text, p_on boolean, p_key text default null, p_secret text default null, p_sandbox boolean default false) returns void language plpgsql security definer set search_path='' as $$
declare k uuid; s uuid; begin perform public.ag__need(p_biz,true);
  if p_provider not in ('mp','flow') then raise exception 'Pasarela desconocida.'; end if;
  if p_on then
    if length(trim(coalesce(p_key,''))) < 10 or length(p_key) > 300 then raise exception '%', case p_provider when 'mp' then 'Pega el Access Token de Mercado Pago.' else 'Pega la API Key de Flow.' end; end if;
    if p_provider='flow' and (length(trim(coalesce(p_secret,''))) < 10 or length(p_secret) > 300) then raise exception 'Pega la Secret Key de Flow.'; end if;
    perform public.ag__drop_keys(p_biz,p_provider);
    k := vault.create_secret(trim(p_key)); if p_provider='flow' then s := vault.create_secret(trim(p_secret)); end if;
    insert into public.ag_pay_keys values (p_biz,p_provider,k,s);
  else perform public.ag__drop_keys(p_biz,p_provider); end if;
  if p_provider='mp' then update public.ag_businesses set mp_on=p_on where id=p_biz;
  else update public.ag_businesses set flow_on=p_on, flow_sandbox=p_on and coalesce(p_sandbox,false) where id=p_biz; end if;
  -- Sin pasarelas, el pago en el local vuelve a estar disponible
  update public.ag_businesses set pay_local=true where id=p_biz and not mp_on and not flow_on;
end $$;
create function public.ag_save_paylocal(p_biz uuid, p_on boolean) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need(p_biz,true);
  if not p_on and not (select mp_on or flow_on from public.ag_businesses where id=p_biz) then raise exception 'Conecta Mercado Pago o Flow antes de quitar el pago en el local.'; end if;
  update public.ag_businesses set pay_local=p_on where id=p_biz; end $$;

create or replace function public.ag_save_pay(p_biz uuid, p_deposit int, p_info text, p_review text) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need(p_biz,true);
  if coalesce(p_deposit,0) > 0 and length(trim(coalesce(p_info,''))) < 5 and not (select mp_on or flow_on from public.ag_businesses where id=p_biz) then raise exception 'Conecta una forma de pago en línea o escribe tus datos de transferencia.'; end if;
  update public.ag_businesses set deposit=coalesce(p_deposit,0), pay_info=trim(coalesce(p_info,'')), review_url=trim(coalesce(p_review,'')) where id=p_biz;
exception when check_violation then raise exception 'Revisa el monto, y que el link de reseñas empiece con https://'; end $$;

-- Si no se acepta pago en el local, la reserva en línea queda pendiente por el total
create or replace function public.ag__set_deposit() returns trigger language plpgsql security definer set search_path='' as
$$ begin if new.source='web' then select case when b.pay_local then least(new.price,b.deposit) else new.price end into new.deposit from public.ag_businesses b where b.id=new.business_id; end if; return new; end $$;

-- Al cambiar de dueño se borran las claves y datos de pago del anterior
create function public.ag__owner_left() returns trigger language plpgsql security definer set search_path='' as $$
begin if old.role='owner' then perform public.ag__drop_keys(old.business_id,'mp'); perform public.ag__drop_keys(old.business_id,'flow');
  update public.ag_businesses set mp_on=false, flow_on=false, flow_sandbox=false, pay_local=true, deposit=0, pay_info='' where id=old.business_id; end if; return old; end $$;
create trigger ag_owner_left after delete on public.ag_members for each row execute function public.ag__owner_left();

create or replace function public.ag__appt_json(a public.ag_appointments) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',a.id,'barber_id',a.barber_id,'barber',r.name,'service_id',a.service_id,'service',a.service_name,'price',a.price,
    'd',((a.starts_at at time zone b.tz)::date)::text,'m',public.ag__min(b.tz,a.starts_at),
    'dur',(extract(epoch from a.ends_at-a.starts_at)/60)::int,'status',a.status,'notes',a.notes,'source',a.source,'sure',a.sure_at is not null,'deposit',a.deposit,'paid',a.paid_at is not null,
    'paid_amount',a.paid_amount,'provider',(select p.provider from public.ag_payments p where p.appointment_id=a.id and p.status='paid' order by p.paid_at desc limit 1))
  from public.ag_businesses b, public.ag_barbers r where b.id=a.business_id and r.id=a.barber_id $$;

create or replace function public.ag_paid(p_id uuid, p_on boolean) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need((select business_id from public.ag_appointments where id=p_id));
  if exists (select 1 from public.ag_payments where appointment_id=p_id and status='paid') then raise exception 'Este pago se confirmó en línea y no se puede cambiar a mano.'; end if;
  update public.ag_appointments set paid_at=case when p_on then coalesce(paid_at,now()) end, paid_amount=case when p_on then deposit else 0 end where id=p_id; end $$;

alter function public.ag_shop(text) rename to ag__shop_base;
revoke all on function public.ag__shop_base(text) from public, anon, authenticated;
create function public.ag_shop(p_slug text) returns jsonb language sql stable security definer set search_path='' as $$
  select public.ag__shop_base(p_slug) || (select jsonb_build_object('pay_local',pay_local,'mp',mp_on,'flow',flow_on) from public.ag_businesses where slug=lower(p_slug)) $$;

-- ───────── Solo para la función ag-pay (service_role) ─────────
create function public.ag_pay_start(p_token text, p_provider text, p_full boolean, p_site text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.ag_appointments; b public.ag_businesses; n int; i uuid; begin
  select * into a from public.ag_appointments where token=p_token for update;
  if a.id is null then raise exception 'No encontramos esa reserva.'; end if;
  if a.status<>'confirmed' or a.starts_at < now() then raise exception 'Esta reserva ya no se puede pagar en línea.'; end if;
  select * into b from public.ag_businesses where id=a.business_id;
  if not ((p_provider='mp' and b.mp_on) or (p_provider='flow' and b.flow_on)) then raise exception 'Esa forma de pago no está disponible.'; end if;
  if not exists (select 1 from public.ag_sites where url=p_site) then raise exception 'Los pagos no están habilitados en esta dirección.'; end if;
  n := case when p_full then a.price else a.deposit end - a.paid_amount;
  if n <= 0 then raise exception 'Esta reserva ya está pagada.'; end if;
  if (select count(*) from public.ag_payments where appointment_id=a.id and created_at > now()-interval '1 hour') >= 10 then raise exception 'Hiciste muchos intentos. Espera un rato.'; end if;
  insert into public.ag_payments(business_id,appointment_id,provider,amount,site) values (b.id,a.id,p_provider,n,p_site) returning id into i;
  return jsonb_build_object('id',i,'amount',n,'title',left(a.service_name||' en '||b.name,100),'back',p_site||'?b='||b.slug||'&pago=1#c-'||a.token) || public.ag__keys(b.id,p_provider);
end $$;
create function public.ag_pay_get(p_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',p.id,'provider',p.provider,'amount',p.amount,'status',p.status,'ref',p.ref,'back',p.site||'?b='||b.slug||'&pago=1#c-'||a.token) || coalesce(public.ag__keys(p.business_id,p.provider),'{}')
  from public.ag_payments p join public.ag_businesses b on b.id=p.business_id join public.ag_appointments a on a.id=p.appointment_id where p.id=p_id $$;
create function public.ag_pay_ref(p_id uuid, p_ref text) returns void language sql security definer set search_path='' as $$ update public.ag_payments set ref=left(p_ref,200) where id=p_id $$;
create function public.ag_pay_pending(p_token text) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(x.id),'[]') from (select p.id from public.ag_payments p join public.ag_appointments a on a.id=p.appointment_id where a.token=p_token and p.status='pending' and p.ref is not null and p.created_at > now()-interval '2 days' order by p.created_at desc limit 3) x $$;
create function public.ag_pay_done(p_id uuid, p_payment text, p_amount numeric) returns void language plpgsql security definer set search_path='' as $$
declare p public.ag_payments; begin
  select * into p from public.ag_payments where id=p_id for update;
  if p.id is null then raise exception 'Pago desconocido.'; end if;
  if p.status='paid' then return; end if;                       -- los avisos repetidos no suman dos veces
  if p_amount is null or p_amount < p.amount then raise exception 'El monto pagado no coincide.'; end if;
  update public.ag_payments set status='paid', provider_payment=left(p_payment,100), paid_at=now() where id=p_id;
  update public.ag_appointments set paid_amount=paid_amount+p.amount, paid_at=coalesce(paid_at,now()) where id=p.appointment_id;
end $$;
create function public.ag_pay_keys_for(p_biz uuid, p_provider text) returns jsonb language sql stable security definer set search_path='' as $$ select public.ag__keys(p_biz,p_provider) $$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure sig, p.proname n from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in ('ag__drop_keys','ag__keys','ag__owner_left','ag_save_gateway','ag_save_paylocal','ag_shop','ag_pay_start','ag_pay_get','ag_pay_ref','ag_pay_pending','ag_pay_done','ag_pay_keys_for') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.n='ag_shop' then execute format('grant execute on function %s to anon, authenticated', f.sig);
    elsif f.n like 'ag\_pay\_%' then execute format('grant execute on function %s to service_role', f.sig);
    elsif f.n like 'ag\_save\_%' then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop; end $$;
