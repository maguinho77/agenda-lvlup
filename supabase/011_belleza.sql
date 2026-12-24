-- Level Glow: salones de belleza en la misma base. Solo agrega; las funciones de las barberías quedan igual
alter table public.ag_businesses add column rubro text not null default 'barberia' check (rubro in ('barberia','belleza'));

-- Crea el salón con el mismo código de siempre y luego le pone servicios, colores y premio de belleza
create function public.ag_use_code_belleza(p_code text, p_shop text default null, p_slug text default null, p_barber text default null, p_tipo text default 'todo') returns uuid language plpgsql security definer set search_path='' as $$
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
      ('unas','Pedicure spa','Exfoliación, masaje y esmaltado',20000,60),
      ('pestanas','Pestañas pelo a pelo','Set completo, efecto natural',28000,120),
      ('pestanas','Lifting de pestañas','Curva y tinte',20000,60),
      ('pestanas','Perfilado de cejas','Diseño con hilo o cera',9000,30),
      ('cabello','Corte y brushing','Lavado, corte y peinado',18000,60),
      ('cabello','Balayage','Incluye matiz e hidratación',75000,180),
      ('cabello','Hidratación de cabello','Mascarilla y sellado',24000,60)) s(t,n,d,p,m)
    where s.t=p_tipo or coalesce(p_tipo,'') not in ('unas','pestanas','cabello');
  return z; end $$;

-- Qué negocios son salones, entre los que la persona administra (o todos, si es quien administra la plataforma)
create function public.ag_belleza() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(b.id),'[]') from public.ag_businesses b where b.rubro='belleza' and (
    exists (select 1 from public.ag_members m where m.business_id=b.id and m.user_id=(select auth.uid())) or exists (select 1 from public.ag_platform p where p.user_id=(select auth.uid()))) $$;

revoke all on function public.ag_use_code_belleza(text,text,text,text,text), public.ag_belleza() from public, anon, authenticated;
grant execute on function public.ag_use_code_belleza(text,text,text,text,text), public.ag_belleza() to authenticated;

-- Direcciones desde donde se puede pagar en línea
insert into public.ag_sites values ('https://agenda-lvlup.lvlcutz.workers.dev/glow/'), ('https://level-glow.lvlcutz.workers.dev/') on conflict do nothing;
