-- El equipo puede agregar o quitar servicios de una hora ya agendada: se recalculan nombre, precio y duración
create function public.ag_staff_services(p_id uuid, p_services uuid[]) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.ag_appointments; s record; begin
  select * into a from public.ag_appointments where id=p_id for update; perform public.ag__need(a.business_id);
  if a.status <> 'confirmed' then raise exception 'Solo se cambian horas confirmadas.'; end if;
  select * into s from public.ag__svcs(a.business_id,p_services);
  if s.ids is null then raise exception 'Revisa los servicios: son hasta 5 distintos y deben estar disponibles.'; end if;
  -- Un abono sin pagar nunca supera el total, y si se pedía el total sigue siendo el total. Lo ya pagado no se toca
  begin update public.ag_appointments set service_id=s.ids[1], extra_ids=s.ids[2:], service_name=s.name, price=s.price, ends_at=starts_at+make_interval(mins=>s.duration),
      deposit=case when paid_at is not null or deposit=0 then deposit when deposit>=price then s.price else least(deposit,s.price) end
    where id=a.id returning * into a;
  exception when exclusion_violation then raise exception 'No alcanza el tiempo: se topa con la hora siguiente. Mueve la hora o quita un servicio.'; end;
  return public.ag__appt_json(a);
end $$;
revoke all on function public.ag_staff_services(uuid,uuid[]) from public, anon, authenticated;
grant execute on function public.ag_staff_services(uuid,uuid[]) to authenticated;
