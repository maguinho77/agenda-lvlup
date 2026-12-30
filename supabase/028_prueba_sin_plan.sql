-- Empezar la prueba sin elegir plan, precios visibles aunque la venta esté apagada y más servicios de ejemplo para los locales nuevos
alter table public.ag_trials alter column plan drop not null, alter column price drop not null;
create or replace function public.ag_trial_start(p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare s public.ag_sale; l public.ag_plans; t public.ag_trials; m text := lower(trim(coalesce(p->>'email',''))); f text; k text; begin
  select * into s from public.ag_sale;
  if not s.sale_on or s.trial_days=0 then raise exception 'La prueba gratis no está disponible por ahora. Escríbenos por WhatsApp.'; end if;
  if not coalesce((p->>'consent')::boolean,false) then raise exception 'Falta aceptar las condiciones.'; end if;
  if coalesce(p->>'plan','')<>'' then select * into l from public.ag_plans where id=(p->>'plan')::uuid and active; if l.id is null then raise exception 'Ese plan ya no está disponible. Recarga la página.'; end if; end if;   -- el plan se puede elegir al terminar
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
create or replace function public.ag__sale_used() returns trigger language plpgsql security definer set search_path='' as $$
declare n int; t public.ag_trials; z uuid; begin
  select * into t from public.ag_trials where code=new.code and business_id is null;
  if t.id is not null then
    select b.id into z from public.ag_businesses b where b.created_at=now() and exists (select 1 from public.ag_members m where m.business_id=b.id and m.user_id=new.used_by and m.role='owner') limit 1;
    if z is not null then update public.ag_businesses set trial_until=now()+make_interval(days=>t.days) where id=z; update public.ag_trials set business_id=z where id=t.id;
      perform public.ag__admin_note('Empezó una prueba',t.shop||', de '||t.name||', creó su página. Prueba de '||t.days||' días'||coalesce(', plan elegido: '||t.plan,'')||'.'); end if; return null; end if;
  select months into n from public.ag_orders where code=new.code and status='paid';
  if n > 0 then update public.ag_businesses b set paid_until=(current_date+make_interval(months=>n))::date where b.created_at=now() and exists (select 1 from public.ag_members m where m.business_id=b.id and m.user_id=new.used_by and m.role='owner'); end if;
  return null; end $$;
create or replace function public.ag__trials() returns void language plpgsql security definer set search_path='' as $$
declare b record; begin
  for b in update public.ag_businesses set trial_step=1 where trial_until > now() and trial_until <= now()+interval '1 day' and trial_step=0 returning id,name loop
    perform public.ag__note(b.id,'staff',null,'Tu prueba termina mañana','Elige tu plan para que '||b.name||' siga recibiendo reservas.','&aviso=1#panel-agenda'); end loop;
  for b in update public.ag_businesses set trial_step=2, active=false where trial_until <= now() and trial_step<2 returning id,name loop
    perform public.ag__note(b.id,'staff',null,'Tu prueba terminó',b.name||' dejó de recibir reservas en línea. Elige tu plan y vuelve al instante.','&aviso=1#panel-agenda');
    perform public.ag__admin_note('Terminó una prueba',b.name||' aún no elige su plan. Toca para escribirle.'); end loop; end $$;
create or replace function public.ag_sale_info(p_renew text default null) returns jsonb language sql stable security definer set search_path='' as $$
  select case when s.sale_on then jsonb_build_object('on',true,'cuotas',s.cuotas,'mp',s.mp_key is not null,'flow',s.flow_key is not null,'trial',case when p_renew is null then s.trial_days else 0 end,
    'plans',(select coalesce(jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'price',p.price,'months',p.months,'note',p.note) order by p.price),'[]') from public.ag_plans p where p.active and (p_renew is null or p.months>0 or exists (select 1 from public.ag_businesses t where t.slug=lower(p_renew) and t.trial_until is not null))),
    'renew',(select jsonb_build_object('name',b.name,'slug',b.slug,'rubro',b.rubro,'trial',b.trial_until,'plan',(select t.plan_id from public.ag_trials t where t.business_id=b.id and b.trial_until is not null order by t.created_at desc limit 1)) from public.ag_businesses b where b.slug=lower(p_renew))) else jsonb_build_object('on',false,'plans',(select coalesce(jsonb_agg(jsonb_build_object('name',p.name,'price',p.price,'months',p.months,'note',p.note) order by p.price),'[]') from public.ag_plans p where p.active)) end from public.ag_sale s $$;
create or replace function public.ag_use_code(p_code text, p_shop text default null, p_slug text default null, p_barber text default null) returns uuid language plpgsql security definer set search_path='' as $$
declare k public.ag_codes; u uuid := (select auth.uid()); z uuid; r uuid; begin
  if u is null then raise exception 'Inicia sesión primero.'; end if;
  select * into k from public.ag_codes where code=upper(trim(p_code)) and used_at is null and (kind<>'owner' or created_at > now()-interval '7 days') for update;
  if k.code is null then raise exception 'El código no existe, venció o ya se usó.'; end if;
  if k.kind='barber' then
    insert into public.ag_members(business_id,user_id,role,barber_id) values (k.business_id,u,'barber',k.barber_id) on conflict do nothing; z := k.business_id;
  elsif k.kind='owner' then
    -- El nuevo dueño reemplaza al anterior; el equipo, los clientes y la agenda quedan igual
    z := k.business_id;
    select barber_id into r from public.ag_members where business_id=z and role='owner' limit 1;
    delete from public.ag_members where business_id=z and role='owner' and user_id<>u;
    insert into public.ag_members(business_id,user_id,role,barber_id) values (z,u,'owner',r) on conflict (business_id,user_id) do update set role='owner';
  else
    begin insert into public.ag_businesses(name,slug) values (trim(p_shop),lower(trim(p_slug))) returning id into z;
    exception when unique_violation then raise exception 'Ese link ya está ocupado. Prueba con otro.';
      when check_violation or not_null_violation then raise exception 'Revisa el nombre y el link (minúsculas, números y guiones).'; end;
    begin insert into public.ag_barbers(business_id,name) values (z,trim(p_barber)) returning id into r;
    exception when check_violation or not_null_violation then raise exception 'Escribe tu nombre.'; end;
    insert into public.ag_members(business_id,user_id,role,barber_id) values (z,u,'owner',r);
    insert into public.ag_hours(barber_id,dow,from_min,to_min) select r,d,600,1200 from generate_series(1,6) d;
    insert into public.ag_services(business_id,name,description,price,duration,sort) values
      (z,'Corte','Corte a tijera o máquina, con lavado',12000,30,1),(z,'Corte + barba','Corte completo y arreglo de barba',18000,60,2),(z,'Barba','Perfilado con navaja y toalla caliente',8000,30,3),
      (z,'Perfilado','Contornos, cejas y nuca',5000,15,4),(z,'Corte niño','Hasta 10 años',9000,30,5);
    if k.platform then insert into public.ag_platform values (u) on conflict do nothing; end if;
  end if;
  update public.ag_codes set used_by=u, used_at=now() where code=k.code; return z;
end $$;
create or replace function public.ag_use_code_belleza(p_code text, p_shop text default null, p_slug text default null, p_barber text default null, p_tipo text default 'todo') returns uuid language plpgsql security definer set search_path='' as $$
declare k text; z uuid; begin
  select kind into k from public.ag_codes where code=upper(trim(p_code)) and used_at is null;
  z := public.ag_use_code(p_code,p_shop,p_slug,p_barber);
  if k is distinct from 'shop' then return z; end if;
  update public.ag_businesses set rubro='belleza', color='#ff94bb', accent='#c90f63', promo_days=21, promo_until=null,
    promo_text='¿Lista para un cambio? Reserva tu próxima visita en un minuto.',
    reward=case p_tipo when 'pestanas' then 'Perfilado de cejas gratis' when 'cabello' then 'Hidratación de cabello gratis' else 'Esmaltado permanente gratis' end where id=z;
  delete from public.ag_services where business_id=z;
  insert into public.ag_services(business_id,name,description,price,duration,sort)
    select z,s.n,s.d,s.p,s.m,row_number() over () from (values
      ('unas','Esmaltado permanente','Manicure, cutícula y color a elección',16000,60),
      ('unas','Kapping gel','Refuerza tu uña natural',22000,90),
      ('unas','Uñas soft gel','Largo y forma a tu gusto',28000,120),
      ('unas','Retiro de esmaltado','Sin dañar tu uña',6000,30),
      ('unas','Pedicure spa','Exfoliación, masaje y esmaltado',20000,60),
      ('pestanas','Pestañas pelo a pelo','Set completo, efecto natural',28000,120),
      ('pestanas','Lifting de pestañas','Curva y tinte',20000,60),
      ('pestanas','Perfilado de cejas','Diseño con hilo o cera',9000,30),
      ('cabello','Corte y brushing','Lavado, corte y peinado',18000,60),
      ('cabello','Balayage','Incluye matiz e hidratación',75000,180),
      ('cabello','Hidratación de cabello','Mascarilla y sellado',24000,60)) s(t,n,d,p,m)
    where s.t=p_tipo or coalesce(p_tipo,'') not in ('unas','pestanas','cabello');
  return z; end $$;
