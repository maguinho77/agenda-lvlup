-- Opcional y apagado al inicio (hold_on): una hora que exige pago o abono se libera si no se paga dentro del plazo.
-- Quien elige pagar en el local nunca tiene plazo, porque su reserva no exige pago.
-- Plazo acordado: 60 minutos si solo se paga en línea; 24 horas si el negocio acepta transferencia, porque esa la marca una persona.
-- Las reservas anteriores a esta migración quedan sin plazo (pay_by nulo) y nunca se liberan solas.
alter table public.ag_businesses
  add column hold_on boolean not null default false,
  add column hold_online int not null default 60 check (hold_online between 15 and 10080),        -- minutos
  add column hold_transfer int not null default 1440 check (hold_transfer between 15 and 10080);  -- minutos
alter table public.ag_appointments add column pay_by timestamptz, add column released_at timestamptz;
create index ag_por_liberar on public.ag_appointments(pay_by) where status='confirmed' and paid_at is null and pay_by is not null;

-- El plazo se fija al reservar. Si la hora es pronto vence 1 hora antes de ella, pero siempre deja al menos 30 minutos para pagar.
-- Corre después de ag_set_deposit: los disparadores van por orden alfabético
create function public.ag__set_pay_by() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.source='web' and new.deposit > 0 and new.paid_at is null then
    select greatest(now()+interval '30 minutes', least(now()+make_interval(mins=>case when b.pay_info<>'' then b.hold_transfer else b.hold_online end), new.starts_at-interval '1 hour'))
      into new.pay_by from public.ag_businesses b where b.id=new.business_id and b.hold_on;
  end if; return new; end $$;
create trigger ag_set_pay_by before insert on public.ag_appointments for each row execute function public.ag__set_pay_by();

-- Sin plazo desde que se paga o desde que el equipo recupera la hora: si no, se volvería a liberar al minuto siguiente
create function public.ag__clear_pay_by() returns trigger language plpgsql set search_path='' as $$
begin
  if new.paid_at is not null and old.paid_at is null then new.pay_by := null; end if;
  if old.status<>'confirmed' and new.status='confirmed' then new.pay_by := null; new.released_at := null; end if;
  return new; end $$;
create trigger ag_clear_pay_by before update of status, paid_at on public.ag_appointments for each row execute function public.ag__clear_pay_by();

-- Libera lo vencido. Un pago en línea que partió dentro del plazo tiene 10 minutos para terminar. Una hora que ya empezó no se toca
create function public.ag__release() returns int language plpgsql security definer set search_path='' as $$
declare a public.ag_appointments; n int := 0; z text; who text; w text; begin
  for a in select * from public.ag_appointments x where x.status='confirmed' and x.paid_at is null and x.pay_by <= now() and x.starts_at > now()
      and not exists (select 1 from public.ag_payments p where p.appointment_id=x.id and p.status='pending' and p.created_at <= x.pay_by and p.created_at > now()-interval '10 minutes')
    order by x.pay_by limit 200 for update skip locked loop
    update public.ag_appointments set status='cancelled', released_at=now() where id=a.id; n := n+1;
    select b.tz, c.name into z, who from public.ag_businesses b, public.ag_customers c where b.id=a.business_id and c.id=a.customer_id; w := a.service_name||', '||public.ag__when(z,a.starts_at);
    perform public.ag__note(a.business_id,'client',a.customer_id,'Tu hora se liberó','No recibimos tu abono a tiempo: '||w||'. Si todavía la quieres, reserva de nuevo.','#reservar');
    perform public.ag__note(a.business_id,'staff',null,'Hora liberada sin abono',who||' no pagó a tiempo: '||w||'.','&aviso='||(a.starts_at at time zone z)::date||'#panel-agenda');
  end loop; return n; end $$;
select cron.schedule('ag-liberar','* * * * *','select public.ag__release()');

-- Pago confirmado por la pasarela. Si llega tarde, recupera la hora cuando sigue libre; si no, el pago queda registrado y se avisa a los dos.
-- Recuperar la hora va antes de marcar el pago, para que el aviso al equipo ya sepa cómo quedó
create or replace function public.ag_pay_done(p_id uuid, p_payment text, p_amount numeric) returns void language plpgsql security definer set search_path='' as $$
declare p public.ag_payments; a public.ag_appointments; begin
  select * into p from public.ag_payments where id=p_id for update;
  if p.id is null then raise exception 'Pago desconocido.'; end if;
  if p.status='paid' then return; end if;                       -- los avisos repetidos no suman dos veces
  if p_amount is null or p_amount < p.amount then raise exception 'El monto pagado no coincide.'; end if;
  select * into a from public.ag_appointments where id=p.appointment_id for update;
  if a.status='cancelled' and a.released_at is not null and a.starts_at > now()
    and not exists (select 1 from public.ag_blocks k where k.business_id=a.business_id and (k.barber_id is null or k.barber_id=a.barber_id) and k.starts_at < a.ends_at and k.ends_at > a.starts_at) then
    begin update public.ag_appointments set status='confirmed' where id=a.id returning * into a;
    exception when exclusion_violation then null; end;          -- otra persona ya tomó la hora
  end if;
  update public.ag_payments set status='paid', provider_payment=left(p_payment,100), paid_at=now() where id=p_id;
  update public.ag_appointments set paid_amount=paid_amount+p.amount, paid_at=coalesce(paid_at,now()) where id=a.id;
  if a.status='cancelled' then perform public.ag__note(a.business_id,'client',a.customer_id,'Tu pago llegó, pero la hora ya no estaba','Recibimos '||public.ag__clp(p.amount)||' por '||a.service_name||'. Escríbele al local para elegir otra hora o pedir la devolución.','#c-'||a.token); end if;
end $$;

create or replace function public.ag__push_paid() returns trigger language plpgsql security definer set search_path='' as $$
declare r record; begin
  if old.status='pending' and new.status='paid' then
    select c.name, a.service_name s, a.starts_at t, a.status st, b.tz into r from public.ag_appointments a join public.ag_customers c on c.id=a.customer_id join public.ag_businesses b on b.id=a.business_id where a.id=new.appointment_id;
    perform public.ag__note(new.business_id,'staff',null,case when r.st='cancelled' then 'Pago sin hora: ' else 'Pago recibido: ' end||public.ag__clp(new.amount),
      r.name||' pagó con '||case new.provider when 'mp' then 'Mercado Pago' else 'Flow' end||' por '||r.s||', '||public.ag__when(r.tz,r.t)||'.'||case when r.st='cancelled' then ' Esa hora ya no es suya: ofrécele otra o devuelve el pago.' else '' end,
      '&aviso='||(r.t at time zone r.tz)::date||'#panel-agenda');
  end if; return null;
exception when others then raise warning 'aviso: %', sqlerrm; return null; end $$;

-- Quien reservó ve hasta cuándo puede pagar, o que su hora se liberó
create or replace function public.ag_appt(p_token text) returns jsonb language sql stable security definer set search_path='' as $$
  select public.ag__appt_json(a)||jsonb_build_object('token',a.token,'name',split_part(c.name,' ',1),'slug',b.slug,
    'pay_info',case when a.deposit>0 and a.paid_at is null and a.status='confirmed' then b.pay_info else '' end,
    'pay_by',case when a.status='confirmed' and a.paid_at is null then public.ag__when(b.tz,a.pay_by) end,'released',a.released_at is not null)
  from public.ag_appointments a join public.ag_customers c on c.id=a.customer_id join public.ag_businesses b on b.id=a.business_id where a.token=p_token $$;

-- El equipo ve las horas liberadas y puede recuperarlas
create or replace function public.ag_agenda(p_biz uuid, p_from date, p_to date) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare z text; begin perform public.ag__need(p_biz); select tz into z from public.ag_businesses where id=p_biz;
  if p_to - p_from > 100 then raise exception 'Rango demasiado largo.'; end if;
  return jsonb_build_object(
   'appts',coalesce((select jsonb_agg(public.ag__appt_json(a)||jsonb_build_object('token',a.token,'customer_id',c.id,'name',c.name,'phone',c.phone,'stamps',c.stamps,'released',a.released_at is not null) order by a.starts_at)
     from public.ag_appointments a join public.ag_customers c on c.id=a.customer_id
     where a.business_id=p_biz and a.starts_at >= public.ag__ts(z,p_from,0) and a.starts_at < public.ag__ts(z,p_to+1,0)),'[]'),
   'blocks',coalesce((select jsonb_agg(jsonb_build_object('id',k.id,'barber_id',k.barber_id,'reason',k.reason,'d',((k.starts_at at time zone z)::date)::text,'m',public.ag__min(z,k.starts_at),'dur',(extract(epoch from k.ends_at-k.starts_at)/60)::int) order by k.starts_at)
     from public.ag_blocks k where k.business_id=p_biz and k.starts_at < public.ag__ts(z,p_to+1,0) and k.ends_at > public.ag__ts(z,p_from,0)),'[]'));
end $$;

-- El dueño lo enciende o lo apaga. Al apagarlo, las horas que estaban esperando pago dejan de tener plazo
create function public.ag_save_hold(p_biz uuid, p_on boolean) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need(p_biz,true);
  update public.ag_businesses set hold_on=coalesce(p_on,false) where id=p_biz;
  if not coalesce(p_on,false) then update public.ag_appointments set pay_by=null where business_id=p_biz and pay_by is not null; end if; end $$;
revoke all on function public.ag_save_hold(uuid,boolean) from public, anon, authenticated;
grant execute on function public.ag_save_hold(uuid,boolean) to authenticated;

revoke all on function public.ag__set_pay_by(), public.ag__clear_pay_by(), public.ag__release() from public, anon, authenticated;
