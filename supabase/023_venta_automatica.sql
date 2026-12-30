-- Venta automática: un local paga con Mercado Pago o Flow y recibe el acceso para crear su página.
-- La plata llega a la cuenta de quien administra la plataforma; sus claves quedan cifradas en Vault
create table public.ag_sale(
  id boolean primary key default true check (id), sale_on boolean not null default false, cuotas int not null default 12 check (cuotas between 1 and 24),
  mp_key uuid, flow_key uuid, flow_secret uuid, flow_sandbox boolean not null default false);
insert into public.ag_sale default values;
create table public.ag_plans(
  id uuid primary key default gen_random_uuid(), name text not null check (length(name) between 2 and 40), price int not null check (price between 1000 and 5000000),
  months int not null default 0 check (months between 0 and 36), note text not null default '' check (length(note) <= 160), active boolean not null default true, created_at timestamptz not null default now());
create table public.ag_orders(
  id uuid primary key default gen_random_uuid(), token text not null unique default replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''),
  plan text not null, price int not null check (price > 0), months int not null, rubro text not null check (rubro in ('barberia','belleza')),
  name text not null check (length(name) between 2 and 60), shop text not null check (length(shop) between 2 and 60), phone text not null,
  email text not null check (length(email) <= 120 and email ~ '^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$'),
  provider text not null check (provider in ('mp','flow')), status text not null default 'pending' check (status in ('pending','paid','void')),
  ref text, provider_payment text, method text not null default '', cuotas int, site text not null, code text references public.ag_codes(code) on delete set null,
  renews uuid references public.ag_businesses on delete set null, created_at timestamptz not null default now(), paid_at timestamptz);
create index on public.ag_orders(created_at desc); create index on public.ag_orders(code); create index on public.ag_orders(renews);
alter table public.ag_businesses add column paid_until date;   -- vacío: sin vencimiento. Es solo informativo, no apaga la página
do $$ declare t text; begin foreach t in array array['sale','plans','orders'] loop
  execute format('alter table public.ag_%s enable row level security', t); execute format('revoke all on public.ag_%s from anon, authenticated', t); end loop; end $$;

create function public.ag__sale_keys(p_provider text) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('key',(select decrypted_secret from vault.decrypted_secrets where id=case p_provider when 'mp' then s.mp_key else s.flow_key end),
    'secret',(select decrypted_secret from vault.decrypted_secrets where id=case p_provider when 'flow' then s.flow_secret end),'sandbox',s.flow_sandbox) from public.ag_sale s $$;

-- ───── Panel del administrador
create function public.ag_sale_admin() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin perform public.ag__admin(); return (select jsonb_build_object('on',s.sale_on,'cuotas',s.cuotas,'mp',s.mp_key is not null,'flow',s.flow_key is not null,'sandbox',s.flow_sandbox,
  'plans',coalesce((select jsonb_agg(to_jsonb(p)-'created_at' order by p.price) from public.ag_plans p),'[]'),
  'orders',coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'plan',o.plan,'price',o.price,'months',o.months,'rubro',o.rubro,'name',o.name,'shop',o.shop,'phone',o.phone,'email',o.email,
      'provider',o.provider,'status',o.status,'method',o.method,'cuotas',o.cuotas,'code',o.code,'token',o.token,'used',k.used_at is not null,'renews',o.renews is not null,'payment',o.provider_payment,'at',coalesce(o.paid_at,o.created_at)) order by coalesce(o.paid_at,o.created_at) desc)
    from (select * from public.ag_orders x where x.status<>'pending' or x.created_at > now()-interval '7 days' order by coalesce(x.paid_at,x.created_at) desc limit 60) o left join public.ag_codes k on k.code=o.code),'[]'),
  'month',(select coalesce(sum(o.price),0) from public.ag_orders o where o.status='paid' and o.paid_at > now()-interval '30 days'),
  'ends',coalesce((select jsonb_agg(jsonb_build_object('name',b.name,'slug',b.slug,'phone',b.phone,'until',b.paid_until) order by b.paid_until) from public.ag_businesses b where b.paid_until is not null),'[]'))
  from public.ag_sale s); end $$;
create function public.ag_save_sale(p_on boolean, p_cuotas int) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__admin();
  if coalesce(p_cuotas,0) not between 1 and 24 then raise exception 'Elige entre 1 y 24 cuotas.'; end if;
  if p_on then
    if not exists (select 1 from public.ag_sale where mp_key is not null or flow_key is not null) then raise exception 'Primero conecta Mercado Pago o Flow.'; end if;
    if not exists (select 1 from public.ag_plans where active) then raise exception 'Primero crea un plan con su precio.'; end if; end if;
  update public.ag_sale set sale_on=coalesce(p_on,false), cuotas=p_cuotas where id; end $$;
create function public.ag_save_sale_gateway(p_provider text, p_on boolean, p_key text default null, p_secret text default null, p_sandbox boolean default false) returns void language plpgsql security definer set search_path='' as $$
declare k uuid; s uuid; begin perform public.ag__admin();
  if p_provider not in ('mp','flow') then raise exception 'Pasarela desconocida.'; end if;
  if p_on then
    if length(trim(coalesce(p_key,''))) not between 10 and 300 then raise exception '%', case p_provider when 'mp' then 'Pega el Access Token de Mercado Pago.' else 'Pega la API Key de Flow.' end; end if;
    if p_provider='flow' and length(trim(coalesce(p_secret,''))) not between 10 and 300 then raise exception 'Pega la Secret Key de Flow.'; end if; end if;
  delete from vault.secrets where id in (select unnest(case p_provider when 'mp' then array[x.mp_key] else array[x.flow_key,x.flow_secret] end) from public.ag_sale x);
  if p_on then k := vault.create_secret(trim(p_key)); if p_provider='flow' then s := vault.create_secret(trim(p_secret)); end if; end if;
  if p_provider='mp' then update public.ag_sale set mp_key=k where id; else update public.ag_sale set flow_key=k, flow_secret=s, flow_sandbox=p_on and coalesce(p_sandbox,false) where id; end if;
  update public.ag_sale set sale_on=false where mp_key is null and flow_key is null; end $$;
create function public.ag_save_plan(p_id uuid, p_name text, p_price int, p_months int, p_note text, p_active boolean) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__admin();
  if p_id is null then
    if (select count(*) from public.ag_plans) >= 4 then raise exception 'Puedes tener hasta 4 planes.'; end if;
    insert into public.ag_plans(name,price,months,note,active) values (trim(p_name),p_price,p_months,trim(coalesce(p_note,'')),coalesce(p_active,true));
  else update public.ag_plans set name=trim(p_name), price=p_price, months=p_months, note=trim(coalesce(p_note,'')), active=coalesce(p_active,true) where id=p_id; end if;
  update public.ag_sale set sale_on=false where not exists (select 1 from public.ag_plans where active);
exception when check_violation or not_null_violation then raise exception 'Revisa el nombre, y que el precio esté entre $1.000 y $5.000.000.'; end $$;
create function public.ag_del_plan(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__admin(); delete from public.ag_plans where id=p_id; update public.ag_sale set sale_on=false where not exists (select 1 from public.ag_plans where active); end $$;
-- Si se devuelve la plata antes de crear la página, el acceso deja de servir. La devolución se hace en Mercado Pago o Flow
create function public.ag_order_void(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare o public.ag_orders; begin perform public.ag__admin(); select * into o from public.ag_orders where id=p_id for update;
  if o.id is null or o.status<>'paid' then raise exception 'Esta venta no se puede anular.'; end if;
  if o.renews is not null or exists (select 1 from public.ag_codes where code=o.code and used_at is not null) then raise exception 'Ya usó su acceso. Pausa su página desde la lista de locales.'; end if;
  update public.ag_orders set status='void' where id=p_id; delete from public.ag_codes where code=o.code and used_at is null; end $$;

-- ───── Lo que ve quien compra
create function public.ag_sale_info(p_renew text default null) returns jsonb language sql stable security definer set search_path='' as $$
  select case when s.sale_on then jsonb_build_object('on',true,'cuotas',s.cuotas,'mp',s.mp_key is not null,'flow',s.flow_key is not null,
    'plans',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'price',p.price,'months',p.months,'note',p.note) order by p.price),'[]') from public.ag_plans p where p.active and (p_renew is null or p.months>0)),
    'renew',(select jsonb_build_object('name',b.name,'slug',b.slug,'rubro',b.rubro) from public.ag_businesses b where b.slug=lower(p_renew))) else jsonb_build_object('on',false) end from public.ag_sale s $$;
create function public.ag_order(p_token text) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('status',o.status,'plan',o.plan,'price',o.price,'months',o.months,'rubro',o.rubro,'shop',o.shop,'email',o.email,'renews',o.renews is not null,
    'code',case when o.status='paid' and k.used_at is null then o.code end,'used',k.used_at is not null) from public.ag_orders o left join public.ag_codes k on k.code=o.code where o.token=p_token $$;

-- ───── Solo para la función ag-sale (service_role)
create function public.ag_sale_start(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.ag_sale; l public.ag_plans; o public.ag_orders; r uuid; v text := p->>'provider'; m text := lower(trim(coalesce(p->>'email',''))); begin
  select * into s from public.ag_sale;
  if not s.sale_on then raise exception 'La compra en línea no está disponible por ahora. Escríbenos por WhatsApp.'; end if;
  if not coalesce((p->>'consent')::boolean,false) then raise exception 'Falta aceptar las condiciones.'; end if;
  if v is null or not ((v='mp' and s.mp_key is not null) or (v='flow' and s.flow_key is not null)) then raise exception 'Esa forma de pago no está disponible.'; end if;
  if not exists (select 1 from public.ag_sites where url=p->>'site') then raise exception 'Los pagos no están habilitados en esta dirección.'; end if;
  select * into l from public.ag_plans where id=(p->>'plan')::uuid and active;
  if l.id is null then raise exception 'Ese plan ya no está disponible. Recarga la página.'; end if;
  if coalesce(p->>'renew','')<>'' then select id into r from public.ag_businesses where slug=lower(p->>'renew'); if r is null or l.months=0 then raise exception 'No encontramos ese local para renovar.'; end if; end if;
  if (select count(*) from public.ag_orders where created_at > now()-interval '10 minutes') >= 40 or (select count(*) from public.ag_orders where email=m and created_at > now()-interval '1 hour') >= 8 then raise exception 'Hubo muchos intentos. Espera un rato e intenta de nuevo.'; end if;
  insert into public.ag_orders(plan,price,months,rubro,name,shop,phone,email,provider,site,renews)
    values (l.name,l.price,l.months,case when p->>'rubro'='belleza' then 'belleza' else 'barberia' end,trim(p->>'name'),trim(p->>'shop'),public.ag__phone(p->>'phone'),m,v,p->>'site',r) returning * into o;
  return jsonb_build_object('id',o.id,'token',o.token,'amount',o.price,'email',o.email,'cuotas',s.cuotas,'title',left('Level App, '||o.plan,100),'back',o.site||'comprar?c='||o.token) || public.ag__sale_keys(v);
exception when check_violation or not_null_violation then raise exception 'Revisa tu nombre, el de tu local y tu correo.'; when invalid_text_representation then raise exception 'Elige un plan.'; end $$;
create function public.ag_sale_get(p_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',o.id,'provider',o.provider,'amount',o.price,'status',o.status,'ref',o.ref,'back',o.site||'comprar?c='||o.token) || public.ag__sale_keys(o.provider) from public.ag_orders o where o.id=p_id $$;
create function public.ag_sale_key(p_provider text) returns jsonb language sql stable security definer set search_path='' as $$ select public.ag__sale_keys(p_provider) $$;
create function public.ag_sale_ref(p_id uuid, p_ref text) returns void language sql security definer set search_path='' as $$ update public.ag_orders set ref=left(p_ref,200) where id=p_id $$;
create function public.ag_sale_pending(p_token text) returns uuid language sql stable security definer set search_path='' as $$ select id from public.ag_orders where token=p_token and status='pending' and ref is not null and created_at > now()-interval '10 days' $$;
create function public.ag_sale_done(p_id uuid, p_payment text, p_amount numeric, p_method text, p_cuotas int) returns void language plpgsql security definer set search_path='' as $$
declare o public.ag_orders; k text; begin
  select * into o from public.ag_orders where id=p_id for update;
  if o.id is null then raise exception 'Compra desconocida.'; end if;
  if o.status<>'pending' then return; end if;                    -- los avisos repetidos no entregan dos accesos
  if p_amount is null or p_amount < o.price then raise exception 'El monto pagado no coincide.'; end if;
  if o.renews is null then k := public.ag__newcode(); insert into public.ag_codes(code,kind,note) values (k,'shop',left('Pagado: '||o.shop,60));
  else update public.ag_businesses set paid_until=(greatest(coalesce(paid_until,current_date),current_date)+make_interval(months=>o.months))::date where id=o.renews; end if;
  update public.ag_orders set status='paid', paid_at=now(), provider_payment=left(p_payment,100), method=left(coalesce(p_method,''),40), cuotas=p_cuotas, code=k where id=o.id;
  begin insert into public.ag_notes(kind,title,body,url) values ('lead',case when o.renews is null then 'Nueva venta: ' else 'Renovación: ' end||public.ag__clp(o.price),left(o.shop||', de '||o.name||', pagó '||o.plan||'.'||case when o.renews is null then ' Ya puede crear su página.' else '' end,200),'/?aviso=1#panel-plataforma');
  exception when others then raise warning 'aviso: %', sqlerrm; end; end $$;

-- Al crear la página con un plan que tiene plazo, el tiempo corre desde ese día
create function public.ag__sale_used() returns trigger language plpgsql security definer set search_path='' as $$
declare n int; begin select months into n from public.ag_orders where code=new.code and status='paid';
  if n > 0 then update public.ag_businesses b set paid_until=(current_date+make_interval(months=>n))::date where b.created_at=now() and exists (select 1 from public.ag_members m where m.business_id=b.id and m.user_id=new.used_by and m.role='owner'); end if;
  return null; end $$;
create trigger ag_sale_used after update of used_at on public.ag_codes for each row when (old.used_at is null and new.used_at is not null and new.kind='shop') execute function public.ag__sale_used();

do $$ declare f record; begin
  for f in select p.oid::regprocedure sig, p.proname n from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in ('ag__sale_keys','ag__sale_used','ag_sale_admin','ag_save_sale','ag_save_sale_gateway','ag_save_plan','ag_del_plan','ag_order_void','ag_sale_info','ag_order','ag_sale_start','ag_sale_get','ag_sale_ref','ag_sale_pending','ag_sale_done','ag_sale_key') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.n in ('ag_sale_info','ag_order') then execute format('grant execute on function %s to anon, authenticated', f.sig);
    elsif f.n in ('ag_sale_start','ag_sale_get','ag_sale_ref','ag_sale_pending','ag_sale_done','ag_sale_key') then execute format('grant execute on function %s to service_role', f.sig);
    elsif f.n not like 'ag\_\_%' then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop; end $$;
