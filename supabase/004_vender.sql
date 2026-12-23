-- Abono al reservar, reseñas de Google y contactos de la página de venta
alter table public.ag_businesses
  add column deposit int not null default 0 check (deposit between 0 and 200000),
  add column pay_info text not null default '' check (length(pay_info) <= 400),
  add column review_url text not null default '' check (review_url = '' or (length(review_url) <= 300 and review_url ~ '^https://[^\s"<>]+$'));
alter table public.ag_appointments add column deposit int not null default 0, add column paid_at timestamptz;

create table public.ag_leads(
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 2 and 60), shop text not null check (length(shop) between 2 and 60),
  phone text not null, note text not null default '' check (length(note) <= 300), created_at timestamptz not null default now());
alter table public.ag_leads enable row level security;
revoke all on public.ag_leads from anon, authenticated;

-- Las reservas en línea quedan con el abono vigente ese día, sin pasar del precio
create function public.ag__set_deposit() returns trigger language plpgsql security definer set search_path='' as
$$ begin if new.source='web' then new.deposit := least(new.price,(select deposit from public.ag_businesses where id=new.business_id)); end if; return new; end $$;
create trigger ag_set_deposit before insert on public.ag_appointments for each row execute function public.ag__set_deposit();

create or replace function public.ag__appt_json(a public.ag_appointments) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',a.id,'barber_id',a.barber_id,'barber',r.name,'service_id',a.service_id,'service',a.service_name,'price',a.price,
    'd',((a.starts_at at time zone b.tz)::date)::text,'m',public.ag__min(b.tz,a.starts_at),
    'dur',(extract(epoch from a.ends_at-a.starts_at)/60)::int,'status',a.status,'notes',a.notes,'source',a.source,'sure',a.sure_at is not null,'deposit',a.deposit,'paid',a.paid_at is not null)
  from public.ag_businesses b, public.ag_barbers r where b.id=a.business_id and r.id=a.barber_id $$;

-- Los datos de pago solo se muestran a quien tiene una reserva pendiente de abono
create or replace function public.ag_appt(p_token text) returns jsonb language sql stable security definer set search_path='' as $$
  select public.ag__appt_json(a)||jsonb_build_object('token',a.token,'name',split_part(c.name,' ',1),'slug',b.slug,
    'pay_info',case when a.deposit>0 and a.paid_at is null and a.status='confirmed' then b.pay_info else '' end)
  from public.ag_appointments a join public.ag_customers c on c.id=a.customer_id join public.ag_businesses b on b.id=a.business_id where a.token=p_token $$;

create function public.ag_paid(p_id uuid, p_on boolean) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need((select business_id from public.ag_appointments where id=p_id));
  update public.ag_appointments set paid_at=case when p_on then coalesce(paid_at,now()) end where id=p_id; end $$;

create function public.ag_save_pay(p_biz uuid, p_deposit int, p_info text, p_review text) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need(p_biz,true);
  if coalesce(p_deposit,0) > 0 and length(trim(coalesce(p_info,''))) < 5 then raise exception 'Escribe cómo pagar el abono: datos de transferencia o un link de pago.'; end if;
  update public.ag_businesses set deposit=coalesce(p_deposit,0), pay_info=trim(coalesce(p_info,'')), review_url=trim(coalesce(p_review,'')) where id=p_biz;
exception when check_violation then raise exception 'Revisa el monto, y que el link de reseñas empiece con https://'; end $$;

create function public.ag_lead(p_name text, p_shop text, p_phone text, p_note text, p_consent boolean) returns void language plpgsql security definer set search_path='' as $$
begin
  if not coalesce(p_consent,false) then raise exception 'Falta aceptar que te contactemos.'; end if;
  if (select count(*) from public.ag_leads where created_at > now()-interval '10 minutes') >= 15 then raise exception 'Recibimos muchas solicitudes. Intenta en unos minutos.'; end if;
  insert into public.ag_leads(name,shop,phone,note) values (trim(p_name),trim(p_shop),public.ag__phone(p_phone),left(coalesce(p_note,''),300));
exception when check_violation or not_null_violation then raise exception 'Escribe tu nombre y el de tu barbería.'; end $$;
create function public.ag_leads_list() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin perform public.ag__admin(); return coalesce((select jsonb_agg(to_jsonb(l) order by l.created_at desc) from public.ag_leads l),'[]'); end $$;
create function public.ag_lead_done(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__admin(); delete from public.ag_leads where id=p_id; end $$;

create or replace function public.ag_shop(p_slug text) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',b.id,'slug',b.slug,'name',b.name,'about',b.about,'address',b.address,'phone',b.phone,'instagram',b.instagram,'color',b.color,'accent',b.accent,'logo',b.logo,'deposit',b.deposit,
    'tz',b.tz,'slot_step',b.slot_step,'max_days',b.max_days,'cancel_hours',b.cancel_hours,'stamps_on',b.stamps_on,'stamps_need',b.stamps_need,'reward',b.reward,'active',b.active,
    'services',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'description',s.description,'price',s.price,'duration',s.duration,'gives_stamp',s.gives_stamp) order by s.sort,s.name)
       from public.ag_services s where s.business_id=b.id and s.active),'[]'),
    'barbers',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'name',r.name,'bio',r.bio,'photo',r.photo,'service_ids',r.service_ids) order by r.sort,r.name)
       from public.ag_barbers r where r.business_id=b.id and r.active),'[]'),
    'hours',coalesce((select jsonb_agg(jsonb_build_object('dow',x.dow,'from',x.f,'to',x.t) order by x.dow) from
       (select h.dow,min(h.from_min) f,max(h.to_min) t from public.ag_hours h join public.ag_barbers r on r.id=h.barber_id and r.active where r.business_id=b.id group by h.dow) x),'[]'))
  from public.ag_businesses b where b.slug=lower(p_slug) $$;

revoke all on function public.ag__set_deposit(), public.ag_paid(uuid,boolean), public.ag_save_pay(uuid,int,text,text), public.ag_lead(text,text,text,text,boolean), public.ag_leads_list(), public.ag_lead_done(uuid) from public, anon, authenticated;
grant execute on function public.ag_lead(text,text,text,text,boolean) to anon, authenticated;
grant execute on function public.ag_paid(uuid,boolean), public.ag_save_pay(uuid,int,text,text), public.ag_leads_list(), public.ag_lead_done(uuid) to authenticated;
