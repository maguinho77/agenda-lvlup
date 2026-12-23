-- Traspasar una barbería a su comprador, que crea su propia cuenta con un código
alter table public.ag_codes drop constraint ag_codes_kind_check;
alter table public.ag_codes add constraint ag_codes_kind_check check (kind in ('shop','barber','owner'));

create function public.ag_transfer(p_biz uuid) returns text language plpgsql security definer set search_path='' as $$
declare k text := public.ag__newcode(); begin
  perform public.ag__admin();
  if not exists (select 1 from public.ag_businesses where id=p_biz) then raise exception 'No encontramos esa barbería.'; end if;
  delete from public.ag_codes where business_id=p_biz and kind='owner' and used_at is null;
  insert into public.ag_codes(code,kind,business_id,note) values (k,'owner',p_biz,'Traspaso'); return k; end $$;

create or replace function public.ag_code_ok(p_code text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.ag_codes where code=upper(trim(p_code)) and used_at is null and (kind<>'owner' or created_at > now()-interval '7 days')) $$;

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
      (z,'Corte','Corte a tijera o máquina, con lavado',12000,30,1),(z,'Corte + barba','Corte completo y arreglo de barba',18000,60,2),(z,'Barba','Perfilado con navaja y toalla caliente',8000,30,3);
    if k.platform then insert into public.ag_platform values (u) on conflict do nothing; end if;
  end if;
  update public.ag_codes set used_by=u, used_at=now() where code=k.code; return z;
end $$;

revoke all on function public.ag_transfer(uuid) from public, anon, authenticated;
grant execute on function public.ag_transfer(uuid) to authenticated;
