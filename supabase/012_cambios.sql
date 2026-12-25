-- Avisa al equipo cuando el cliente cancela o cambia su hora desde su link. Lo que hace el propio equipo en el panel no genera aviso
alter table public.ag_appointments
  add column client_change text check (client_change in ('cancel','move')),   -- último cambio hecho por el cliente
  add column changed_at timestamptz, add column moved_from timestamptz;       -- moved_from = la hora que tenía antes de cambiarla
create index on public.ag_appointments(business_id, changed_at) where changed_at is not null;

-- Notificación al celular. Si algo falla, la cancelación o el cambio siguen su curso
create function public.ag__push_change(a public.ag_appointments) returns void language plpgsql security definer set search_path='' as $$
declare z text; who text; barber text; begin
  select tz into z from public.ag_businesses where id=a.business_id; select name into who from public.ag_customers where id=a.customer_id; select name into barber from public.ag_barbers where id=a.barber_id;
  perform public.ag__note(a.business_id,'staff',null,case a.client_change when 'cancel' then 'Hora cancelada' else 'Cambio de hora' end,
    who||': '||a.service_name||' con '||barber||case a.client_change when 'cancel' then ', '||public.ag__when(z,a.starts_at)||'.'||case when a.paid_amount>0 then ' Había pagado '||public.ag__clp(a.paid_amount)||'.' else '' end
      else '. Nueva hora: '||public.ag__when(z,a.starts_at)||'. Antes: '||public.ag__when(z,a.moved_from)||'.' end,
    '&aviso='||(a.starts_at at time zone z)::date||'#panel-agenda');
exception when others then raise warning 'aviso: %', sqlerrm; end $$;
revoke all on function public.ag__push_change(public.ag_appointments) from public, anon, authenticated;

create or replace function public.ag_cancel(p_token text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.ag_appointments := public.ag__mine(p_token); begin
  update public.ag_appointments set status='cancelled', client_change='cancel', changed_at=now() where id=a.id returning * into a;
  perform public.ag__push_change(a); return public.ag__appt_json(a);
end $$;

create or replace function public.ag_move(p_token text, p_d date, p_m int) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.ag_appointments := public.ag__mine(p_token); t0 timestamptz; begin
  if not exists (select 1 from public.ag__free(a.business_id,a.service_id,a.barber_id,p_d,a.id) f where f.m=p_m) then raise exception 'Esa hora ya no está disponible. Elige otra.'; end if;
  t0 := public.ag__ts((select tz from public.ag_businesses where id=a.business_id),p_d,p_m);
  if t0 = a.starts_at then return public.ag__appt_json(a); end if;   -- eligió la misma hora: nada que avisar
  begin update public.ag_appointments set starts_at=t0, ends_at=t0+(ends_at-starts_at), client_change='move', changed_at=now(), moved_from=a.starts_at where id=a.id returning * into a;
  exception when exclusion_violation then raise exception 'Alguien acaba de tomar esa hora. Elige otra.'; end;
  perform public.ag__push_change(a); return public.ag__appt_json(a);
end $$;

-- Panel abierto: 'items' sigue siendo solo reservas nuevas, para no confundir a un panel sin actualizar; los cambios van en 'changes'
create or replace function public.ag_news(p_biz uuid, p_since timestamptz) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin perform public.ag__need(p_biz);
  return jsonb_build_object('at',now(),'items',coalesce((select jsonb_agg(public.ag__appt_json(a)||jsonb_build_object('name',c.name) order by a.created_at)
    from public.ag_appointments a join public.ag_customers c on c.id=a.customer_id
    where a.business_id=p_biz and a.source='web' and a.status='confirmed' and a.created_at > p_since),'[]'),
   'changes',coalesce((select jsonb_agg(public.ag__appt_json(a)||jsonb_build_object('name',c.name,'change',a.client_change,'from_d',((a.moved_from at time zone b.tz)::date)::text) order by a.changed_at)
    from public.ag_appointments a join public.ag_customers c on c.id=a.customer_id join public.ag_businesses b on b.id=a.business_id
    where a.business_id=p_biz and a.changed_at > p_since and (a.client_change='cancel' and a.status='cancelled'
      or a.client_change='move' and a.status='confirmed' and not (a.source='web' and a.created_at > p_since))),'[]')); end $$;
