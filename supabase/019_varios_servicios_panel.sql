-- El equipo también puede agendar hasta 5 servicios en una misma hora desde el panel
drop function public.ag_staff_book(uuid,uuid,uuid,date,integer,text,text,text);
create function public.ag_staff_book(p_biz uuid, p_barber uuid, p_service uuid, p_d date, p_m integer, p_name text, p_phone text, p_notes text default '', p_extra uuid[] default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare s record; c record; a public.ag_appointments; t0 timestamptz; begin
  perform public.ag__need(p_biz);
  if p_service is null then raise exception 'Elige un servicio.'; end if;
  select * into s from public.ag__svcs(p_biz,p_service||coalesce(p_extra,'{}'));
  if s.ids is null then raise exception 'Revisa los servicios: son hasta 5 distintos y deben estar disponibles.'; end if;
  if not exists (select 1 from public.ag_barbers where id=p_barber and business_id=p_biz) then raise exception 'Elige un barbero.'; end if;
  select * into c from public.ag__customer(p_biz,p_name,p_phone,false);
  t0 := public.ag__ts((select tz from public.ag_businesses where id=p_biz),p_d,p_m);
  begin insert into public.ag_appointments(business_id,barber_id,service_id,extra_ids,customer_id,service_name,price,starts_at,ends_at,notes,source)
    values (p_biz,p_barber,s.ids[1],s.ids[2:],c.id,s.name,s.price,t0,t0+make_interval(mins=>s.duration),left(coalesce(p_notes,''),300),'panel') returning * into a;
  exception when exclusion_violation then raise exception 'Se topa con otra hora de ese barbero.'; end;
  return public.ag__appt_json(a)||jsonb_build_object('token',a.token);
end $$;
revoke all on function public.ag_staff_book(uuid,uuid,uuid,date,integer,text,text,text,uuid[]) from public, anon, authenticated;
grant execute on function public.ag_staff_book(uuid,uuid,uuid,date,integer,text,text,text,uuid[]) to authenticated;
