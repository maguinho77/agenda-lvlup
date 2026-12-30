-- Prueba gratis: el local crea su página sin pagar. Al terminar, si no paga el plan que eligió, deja de recibir reservas hasta que pague.
-- No se guarda ninguna tarjeta ni se cobra solo. Los locales que ya existían no tienen prueba y no cambian
alter table public.ag_sale add column trial_days int not null default 5 check (trial_days between 0 and 60);
alter table public.ag_businesses add column trial_until timestamptz, add column trial_step smallint not null default 0;   -- 1: se avisó que termina, 2: terminó
create table public.ag_trials(
  id uuid primary key default gen_random_uuid(), token text not null unique default replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''), plan_id uuid references public.ag_plans on delete set null,
  plan text not null, price int not null, days int not null, rubro text not null check (rubro in ('barberia','belleza')), name text not null check (length(name) between 2 and 60), shop text not null check (length(shop) between 2 and 60),
  phone text not null, email text not null check (length(email) <= 120 and email ~ '^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$'), code text references public.ag_codes(code) on delete set null,
  business_id uuid references public.ag_businesses on delete cascade, created_at timestamptz not null default now());
create unique index on public.ag_trials(email); create unique index on public.ag_trials(phone); create index on public.ag_trials(business_id); create index on public.ag_trials(code); create index on public.ag_trials(plan_id); create index on public.ag_trials(created_at);
alter table public.ag_trials enable row level security; revoke all on public.ag_trials from anon, authenticated;

create function public.ag__admin_note(p_title text, p_body text) returns void language plpgsql security definer set search_path='' as $$
begin insert into public.ag_notes(kind,title,body,url) values ('lead',left(p_title,80),left(p_body,200),'/admin#ventas'); exception when others then raise warning 'aviso: %', sqlerrm; end $$;

-- Una prueba por correo y por teléfono. Si aún no crea su página, se le entrega el mismo acceso
create function public.ag_trial_start(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.ag_sale; l public.ag_plans; t public.ag_trials; m text := lower(trim(coalesce(p->>'email',''))); f text; k text; begin
  select * into s from public.ag_sale;
  if not s.sale_on or s.trial_days=0 then raise exception 'La prueba gratis no está disponible por ahora. Escríbenos por WhatsApp.'; end if;
  if not coalesce((p->>'consent')::boolean,false) then raise exception 'Falta aceptar las condiciones.'; end if;
  select * into l from public.ag_plans where id=(p->>'plan')::uuid and active; if l.id is null then raise exception 'Ese plan ya no está disponible. Recarga la página.'; end if;
  f := public.ag__phone(p->>'phone');
  select * into t from public.ag_trials where email=m or phone=f order by (email=m) desc limit 1;
  if t.id is not null then
    if t.email=m and t.phone=f and t.business_id is null and exists (select 1 from public.ag_codes where code=t.code and used_at is null) then return jsonb_build_object('code',t.code,'email',t.email,'shop',t.shop,'rubro',t.rubro,'days',t.days); end if;
    raise exception 'Ya hay una prueba con ese correo o teléfono. Entra a tu panel, o escríbenos por WhatsApp y te ayudamos.'; end if;
  if (select count(*) from public.ag_trials where created_at > now()-interval '1 hour') >= 15 or (select count(*) from public.ag_trials where created_at > now()-interval '1 day') >= 60 then raise exception 'Hay muchas solicitudes en este momento. Intenta más tarde o escríbenos por WhatsApp.'; end if;
  k := public.ag__newcode(); insert into public.ag_codes(code,kind,note) values (k,'shop',left('Prueba: '||trim(p->>'shop'),60));
  insert into public.ag_trials(plan_id,plan,price,days,rubro,name,shop,phone,email,code) values (l.id,l.name,l.price,s.trial_days,case when p->>'rubro'='belleza' then 'belleza' else 'barberia' end,trim(p->>'name'),trim(p->>'shop'),f,m,k) returning * into t;
  return jsonb_build_object('code',k,'email',m,'shop',t.shop,'rubro',t.rubro,'days',t.days);
exception when check_violation or not_null_violation then raise exception 'Revisa tu nombre, el de tu local y tu correo.'; when invalid_text_representation then raise exception 'Elige un plan.'; when unique_violation then raise exception 'Ya hay una prueba con ese correo o teléfono.'; end $$;

-- Cada pocos minutos: avisa un día antes y, al terminar, pausa las reservas en línea. La agenda, los clientes y los sellos quedan guardados
create function public.ag__trials() returns void language plpgsql security definer set search_path='' as $$
declare b record; begin
  for b in update public.ag_businesses set trial_step=1 where trial_until > now() and trial_until <= now()+interval '1 day' and trial_step=0 returning id,name loop
    perform public.ag__note(b.id,'staff',null,'Tu prueba termina mañana','Paga tu plan para que '||b.name||' siga recibiendo reservas.','&aviso=1#panel-agenda'); end loop;
  for b in update public.ag_businesses set trial_step=2, active=false where trial_until <= now() and trial_step<2 returning id,name loop
    perform public.ag__note(b.id,'staff',null,'Tu prueba terminó',b.name||' dejó de recibir reservas en línea. Paga tu plan y vuelve al instante.','&aviso=1#panel-agenda');
    perform public.ag__admin_note('Terminó una prueba',b.name||' aún no paga su plan. Toca para escribirle.'); end loop; end $$;
select cron.schedule('ag-pruebas','*/10 * * * *','select public.ag__trials()');

-- Más días de prueba para un local que ya la tenía
create function public.ag_admin_trial(p_biz uuid, p_days int) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__admin(); if coalesce(p_days,0) not between 1 and 60 then raise exception 'Elige entre 1 y 60 días.'; end if;
  update public.ag_businesses set trial_until=greatest(trial_until,now())+make_interval(days=>p_days), trial_step=0, active=true where id=p_biz and trial_until is not null;
  if not found then raise exception 'Ese local no está en prueba.'; end if; end $$;
-- Reactivar a mano un local con la prueba terminada lo deja funcionando sin prueba
create or replace function public.ag_admin_active(p_biz uuid, p_on boolean) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__admin(); update public.ag_businesses set active=p_on, trial_step=case when p_on and trial_until<=now() then 0 else trial_step end, trial_until=case when p_on and trial_until<=now() then null else trial_until end where id=p_biz; end $$;
drop function public.ag_save_sale(boolean,int);
create function public.ag_save_sale(p_on boolean, p_cuotas int, p_trial int default null) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__admin();
  if coalesce(p_cuotas,0) not between 1 and 24 then raise exception 'Elige entre 1 y 24 cuotas.'; end if;
  if p_trial is not null and p_trial not between 0 and 60 then raise exception 'La prueba puede durar entre 0 y 60 días.'; end if;
  if p_on then
    if not exists (select 1 from public.ag_sale where mp_key is not null or flow_key is not null) then raise exception 'Primero conecta Mercado Pago o Flow.'; end if;
    if not exists (select 1 from public.ag_plans where active) then raise exception 'Primero crea un plan con su precio.'; end if; end if;
  update public.ag_sale set sale_on=coalesce(p_on,false), cuotas=p_cuotas, trial_days=coalesce(p_trial,trial_days) where id; end $$;

create or replace function public.ag_sale_admin() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin perform public.ag__admin(); return (select jsonb_build_object('on',s.sale_on,'cuotas',s.cuotas,'mp',s.mp_key is not null,'flow',s.flow_key is not null,'sandbox',s.flow_sandbox,'trial',s.trial_days,
  'plans',coalesce((select jsonb_agg(to_jsonb(p)-'created_at' order by p.price) from public.ag_plans p),'[]'),
  'orders',coalesce((select jsonb_agg(jsonb_build_object('id',o.id,'plan',o.plan,'price',o.price,'months',o.months,'rubro',o.rubro,'name',o.name,'shop',o.shop,'phone',o.phone,'email',o.email,
      'provider',o.provider,'status',o.status,'method',o.method,'cuotas',o.cuotas,'code',o.code,'token',o.token,'used',k.used_at is not null,'renews',o.renews is not null,'payment',o.provider_payment,'at',coalesce(o.paid_at,o.created_at)) order by coalesce(o.paid_at,o.created_at) desc)
    from (select * from public.ag_orders x where x.status<>'pending' or x.created_at > now()-interval '7 days' order by coalesce(x.paid_at,x.created_at) desc limit 60) o left join public.ag_codes k on k.code=o.code),'[]'),
  'trials',coalesce((select jsonb_agg(jsonb_build_object('biz',b.id,'code',case when b.id is null then t.code end,'token',t.token,'name',t.name,'shop',coalesce(b.name,t.shop),'slug',b.slug,'phone',t.phone,'email',t.email,'rubro',t.rubro,'plan',t.plan,'price',t.price,'until',b.trial_until,'at',t.created_at) order by b.trial_until nulls last,t.created_at desc)
    from public.ag_trials t left join public.ag_businesses b on b.id=t.business_id left join public.ag_codes k on k.code=t.code where b.trial_until is not null or (t.business_id is null and k.code is not null and k.used_at is null and t.created_at>now()-interval '30 days')),'[]'),
  'month',(select coalesce(sum(o.price),0) from public.ag_orders o where o.status='paid' and o.paid_at > now()-interval '30 days'),
  'ends',coalesce((select jsonb_agg(jsonb_build_object('name',b.name,'slug',b.slug,'phone',b.phone,'until',b.paid_until) order by b.paid_until) from public.ag_businesses b where b.paid_until is not null),'[]'))
  from public.ag_sale s); end $$;
create or replace function public.ag_sale_info(p_renew text default null) returns jsonb language sql stable security definer set search_path='' as $$
  select case when s.sale_on then jsonb_build_object('on',true,'cuotas',s.cuotas,'mp',s.mp_key is not null,'flow',s.flow_key is not null,'trial',case when p_renew is null then s.trial_days else 0 end,
    'plans',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'price',p.price,'months',p.months,'note',p.note) order by p.price),'[]') from public.ag_plans p where p.active and (p_renew is null or p.months>0 or exists (select 1 from public.ag_businesses t where t.slug=lower(p_renew) and t.trial_until is not null))),
    'renew',(select jsonb_build_object('name',b.name,'slug',b.slug,'rubro',b.rubro,'trial',b.trial_until,'plan',(select t.plan_id from public.ag_trials t where t.business_id=b.id and b.trial_until is not null order by t.created_at desc limit 1)) from public.ag_businesses b where b.slug=lower(p_renew))) else jsonb_build_object('on',false) end from public.ag_sale s $$;
create or replace function public.ag_sale_start(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.ag_sale; l public.ag_plans; o public.ag_orders; r uuid; v text := p->>'provider'; m text := lower(trim(coalesce(p->>'email',''))); begin
  select * into s from public.ag_sale;
  if not s.sale_on then raise exception 'La compra en línea no está disponible por ahora. Escríbenos por WhatsApp.'; end if;
  if not coalesce((p->>'consent')::boolean,false) then raise exception 'Falta aceptar las condiciones.'; end if;
  if v is null or not ((v='mp' and s.mp_key is not null) or (v='flow' and s.flow_key is not null)) then raise exception 'Esa forma de pago no está disponible.'; end if;
  if not exists (select 1 from public.ag_sites where url=p->>'site') then raise exception 'Los pagos no están habilitados en esta dirección.'; end if;
  select * into l from public.ag_plans where id=(p->>'plan')::uuid and active;
  if l.id is null then raise exception 'Ese plan ya no está disponible. Recarga la página.'; end if;
  if coalesce(p->>'renew','')<>'' then select id into r from public.ag_businesses where slug=lower(p->>'renew'); if r is null or (l.months=0 and not exists (select 1 from public.ag_businesses where id=r and trial_until is not null)) then raise exception 'No encontramos ese local para renovar.'; end if; end if;
  if (select count(*) from public.ag_orders where created_at > now()-interval '10 minutes') >= 40 or (select count(*) from public.ag_orders where email=m and created_at > now()-interval '1 hour') >= 8 then raise exception 'Hubo muchos intentos. Espera un rato e intenta de nuevo.'; end if;
  insert into public.ag_orders(plan,price,months,rubro,name,shop,phone,email,provider,site,renews)
    values (l.name,l.price,l.months,case when p->>'rubro'='belleza' then 'belleza' else 'barberia' end,trim(p->>'name'),trim(p->>'shop'),public.ag__phone(p->>'phone'),m,v,p->>'site',r) returning * into o;
  return jsonb_build_object('id',o.id,'token',o.token,'amount',o.price,'email',o.email,'cuotas',s.cuotas,'title',left('Level App, '||o.plan,100),'back',o.site||'comprar?c='||o.token) || public.ag__sale_keys(v);
exception when check_violation or not_null_violation then raise exception 'Revisa tu nombre, el de tu local y tu correo.'; when invalid_text_representation then raise exception 'Elige un plan.'; end $$;
create or replace function public.ag_sale_done(p_id uuid, p_payment text, p_amount numeric, p_method text, p_cuotas int) returns void language plpgsql security definer set search_path='' as $$
declare o public.ag_orders; k text; begin
  select * into o from public.ag_orders where id=p_id for update;
  if o.id is null then raise exception 'Compra desconocida.'; end if;
  if o.status<>'pending' then return; end if;                    -- los avisos repetidos no entregan dos accesos
  if p_amount is null or p_amount < o.price then raise exception 'El monto pagado no coincide.'; end if;
  if o.renews is null then k := public.ag__newcode(); insert into public.ag_codes(code,kind,note) values (k,'shop',left('Pagado: '||o.shop,60));
  else update public.ag_businesses set paid_until=case when o.months>0 then (greatest(coalesce(paid_until,current_date),current_date,coalesce(trial_until,now())::date)+make_interval(months=>o.months))::date end,
    active=active or trial_until is not null, trial_until=null, trial_step=0 where id=o.renews; end if;
  update public.ag_orders set status='paid', paid_at=now(), provider_payment=left(p_payment,100), method=left(coalesce(p_method,''),40), cuotas=p_cuotas, code=k where id=o.id;
  begin insert into public.ag_notes(kind,title,body,url) values ('lead',case when o.renews is null then 'Nueva venta: ' else 'Renovación: ' end||public.ag__clp(o.price),left(o.shop||', de '||o.name||', pagó '||o.plan||'.'||case when o.renews is null then ' Ya puede crear su página.' else '' end,200),'/admin#ventas');
  exception when others then raise warning 'aviso: %', sqlerrm; end; end $$;
create or replace function public.ag__sale_used() returns trigger language plpgsql security definer set search_path='' as $$
declare n int; t public.ag_trials; z uuid; begin
  select * into t from public.ag_trials where code=new.code and business_id is null;
  if t.id is not null then
    select b.id into z from public.ag_businesses b where b.created_at=now() and exists (select 1 from public.ag_members m where m.business_id=b.id and m.user_id=new.used_by and m.role='owner') limit 1;
    if z is not null then update public.ag_businesses set trial_until=now()+make_interval(days=>t.days) where id=z; update public.ag_trials set business_id=z where id=t.id;
      perform public.ag__admin_note('Empezó una prueba',t.shop||', de '||t.name||', creó su página. Prueba de '||t.days||' días, plan elegido: '||t.plan||'.'); end if; return null; end if;
  select months into n from public.ag_orders where code=new.code and status='paid';
  if n > 0 then update public.ag_businesses b set paid_until=(current_date+make_interval(months=>n))::date where b.created_at=now() and exists (select 1 from public.ag_members m where m.business_id=b.id and m.user_id=new.used_by and m.role='owner'); end if;
  return null; end $$;
create or replace function public.ag_admin_sale_add(p_biz uuid, p_name text, p_amount int, p_method text, p_on date, p_until date default null) returns void language plpgsql security definer set search_path='' as $$
declare n text := trim(coalesce(p_name,'')); hoy date := (now() at time zone 'America/Santiago')::date; begin perform public.ag__admin();
  if p_biz is not null then select name into n from public.ag_businesses where id=p_biz; if n is null then raise exception 'No encontramos ese local.'; end if; end if;
  if p_on is null or p_on > hoy or p_on < date '2020-01-01' then raise exception 'Revisa la fecha: no puede ser futura.'; end if;
  if p_until is not null and p_until < p_on then raise exception 'La fecha de término no puede ser antes del pago.'; end if;
  insert into public.ag_hand_sales(business_id,name,amount,method,sold_on) values (p_biz,n,p_amount,p_method,p_on);
  if p_biz is not null and p_until is not null then update public.ag_businesses set paid_until=p_until where id=p_biz; end if;
  if p_biz is not null then update public.ag_businesses set active=true, trial_until=null, trial_step=0 where id=p_biz and trial_until is not null; end if;
exception when check_violation or not_null_violation then raise exception 'Revisa el nombre y el monto.'; end $$;

revoke all on function public.ag__admin_note(text,text), public.ag_trial_start(jsonb), public.ag__trials(), public.ag_admin_trial(uuid,int), public.ag_save_sale(boolean,int,int) from public, anon, authenticated;
grant execute on function public.ag_trial_start(jsonb) to anon, authenticated;
grant execute on function public.ag_admin_trial(uuid,int), public.ag_save_sale(boolean,int,int) to authenticated;
-- Lo que un local pagó al renovar o al terminar su prueba también cuenta en sus estadísticas
do $$ begin execute replace(pg_get_functiondef('public.ag_admin_stats()'::regprocedure),'+h.amount sold','+h.amount+(select coalesce(sum(y.price),0) from public.ag_orders y where y.renews=b.id and y.status=''paid'') sold'); end $$;
