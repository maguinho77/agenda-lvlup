-- Preguntas frecuentes, reseñas de clientes atendidos y gift cards
alter table public.ag_businesses
  add column faq jsonb not null default '[]' check (jsonb_typeof(faq)='array' and jsonb_array_length(faq) <= 10),
  add column gift_on boolean not null default false,
  add column gift_amounts int[] not null default '{10000,20000,30000}' check (cardinality(gift_amounts) between 1 and 6 and 1000 <= all(gift_amounts) and 500000 >= all(gift_amounts)),
  add column gift_months int not null default 0 check (gift_months in (0,6,12,24));   -- 0: no vence

-- Una reseña por hora atendida
create table public.ag_reviews(
  id uuid primary key default gen_random_uuid(), business_id uuid not null references public.ag_businesses on delete cascade,
  appointment_id uuid not null unique references public.ag_appointments on delete cascade, customer_id uuid not null references public.ag_customers on delete cascade,
  stars int not null check (stars between 1 and 5), body text not null default '' check (length(body) <= 400),
  reply text not null default '' check (length(reply) <= 400), hidden boolean not null default false, created_at timestamptz not null default now());
create index on public.ag_reviews(business_id, created_at desc); create index on public.ag_reviews(customer_id);

create table public.ag_gifts(
  id uuid primary key default gen_random_uuid(), business_id uuid not null references public.ag_businesses on delete cascade,
  code text not null unique, token text not null unique default replace(gen_random_uuid()::text,'-',''),
  amount int not null check (amount between 1000 and 500000), balance int not null check (balance between 0 and amount),
  from_name text not null check (length(from_name) between 2 and 40), to_name text not null check (length(to_name) between 2 and 40), message text not null default '' check (length(message) <= 140),
  phone text not null default '', status text not null default 'pending' check (status in ('pending','active','void')), months int not null default 0,
  source text not null default 'web' check (source in ('web','panel')), created_at timestamptz not null default now(), paid_at timestamptz, expires_on date);
create index on public.ag_gifts(business_id, created_at desc);
create table public.ag_gift_uses(
  id bigint generated always as identity primary key, gift_id uuid not null references public.ag_gifts on delete cascade,
  amount int not null check (amount > 0), note text not null default '', by_user uuid, created_at timestamptz not null default now(), undone_at timestamptz);
create index on public.ag_gift_uses(gift_id);
do $$ declare t text; begin foreach t in array array['reviews','gifts','gift_uses'] loop
  execute format('alter table public.ag_%s enable row level security', t); execute format('revoke all on public.ag_%s from anon, authenticated', t); end loop; end $$;

-- ───── Preguntas frecuentes
create function public.ag_save_faq(p_biz uuid, p_faq jsonb) returns void language plpgsql security definer set search_path='' as $$
declare l jsonb; begin perform public.ag__need(p_biz,true);
  if jsonb_typeof(p_faq) is distinct from 'array' or jsonb_array_length(p_faq) > 10 then raise exception 'Puedes tener hasta 10 preguntas.'; end if;
  if exists (select 1 from jsonb_array_elements(p_faq) x where length(trim(coalesce(x->>'q',''))) not between 3 and 100 or length(trim(coalesce(x->>'a',''))) not between 1 and 400) then raise exception 'Escribe la pregunta (hasta 100 letras) y su respuesta (hasta 400).'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('q',trim(x->>'q'),'a',trim(x->>'a')) order by n),'[]') into l from jsonb_array_elements(p_faq) with ordinality e(x,n);
  update public.ag_businesses set faq=l where id=p_biz; end $$;

-- ───── Reseñas
create function public.ag__review_json(r public.ag_reviews) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',r.id,'stars',r.stars,'body',case when r.hidden then '' else r.body end,'reply',case when r.hidden then '' else r.reply end,'at',r.created_at,
    'name',split_part(c.name,' ',1)||coalesce(' '||nullif(left(split_part(c.name,' ',2),1),'')||'.',''),'service',a.service_name)
  from public.ag_customers c, public.ag_appointments a where c.id=r.customer_id and a.id=r.appointment_id $$;
create function public.ag_review_save(p_token text, p_stars int, p_body text) returns void language plpgsql security definer set search_path='' as $$
declare a public.ag_appointments; n boolean; begin
  select * into a from public.ag_appointments where token=p_token;
  if a.id is null then raise exception 'No encontramos esa visita.'; end if;
  if a.status<>'done' then raise exception 'Podrás dejar tu reseña cuando te hayan atendido.'; end if;
  if a.starts_at < now()-interval '90 days' then raise exception 'Esta visita fue hace más de 90 días y ya no recibe reseñas.'; end if;
  if p_stars is null or p_stars not between 1 and 5 then raise exception 'Elige de 1 a 5 estrellas.'; end if;
  if length(trim(coalesce(p_body,''))) > 400 then raise exception 'Tu comentario puede tener hasta 400 letras.'; end if;
  n := not exists (select 1 from public.ag_reviews where appointment_id=a.id);
  insert into public.ag_reviews(business_id,appointment_id,customer_id,stars,body) values (a.business_id,a.id,a.customer_id,p_stars,trim(coalesce(p_body,'')))
    on conflict (appointment_id) do update set stars=excluded.stars, body=excluded.body;
  if n then perform public.ag__note(a.business_id,'staff',null,'Nueva reseña: '||p_stars||' de 5',a.service_name||case when trim(coalesce(p_body,''))<>'' then ': '||trim(p_body) else '' end,'&aviso=1#panel-ajustes-resenas'); end if;
end $$;
create function public.ag_reviews_all(p_slug text) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(public.ag__review_json(r) order by r.created_at desc),'[]') from (select v.* from public.ag_reviews v join public.ag_businesses b on b.id=v.business_id where b.slug=lower(p_slug) order by v.created_at desc limit 100) r $$;
create function public.ag_reviews_list(p_biz uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin perform public.ag__need(p_biz);
  return (select coalesce(jsonb_agg(public.ag__review_json(r)||jsonb_build_object('body',r.body,'reply',r.reply,'hidden',r.hidden) order by r.created_at desc),'[]') from (select * from public.ag_reviews where business_id=p_biz order by created_at desc limit 200) r); end $$;
create function public.ag_review_reply(p_id uuid, p_reply text) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need((select business_id from public.ag_reviews where id=p_id),true);
  if length(trim(coalesce(p_reply,''))) > 400 then raise exception 'La respuesta puede tener hasta 400 letras.'; end if;
  update public.ag_reviews set reply=trim(coalesce(p_reply,'')) where id=p_id; end $$;
-- Ocultar quita el comentario, pero la nota sigue contando en el promedio
create function public.ag_review_hide(p_id uuid, p_on boolean) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need((select business_id from public.ag_reviews where id=p_id),true); update public.ag_reviews set hidden=coalesce(p_on,false) where id=p_id; end $$;

-- ───── Gift cards
create function public.ag__gift_code() returns text language plpgsql volatile set search_path='' as $$
declare k text; h bytea; a text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; begin loop
  h := decode(replace(gen_random_uuid()::text||gen_random_uuid()::text,'-',''),'hex'); k := 'G';
  for i in 0..8 loop k := k||substr(a,1+(get_byte(h,i*3)*256+get_byte(h,i*3+1))%31,1); end loop;   -- 9 letras o números al azar
  exit when not exists (select 1 from public.ag_gifts where code=k); end loop; return k; end $$;
create function public.ag__gift_json(g public.ag_gifts) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('token',g.token,'amount',g.amount,'balance',g.balance,'from',g.from_name,'to',g.to_name,'message',g.message,'status',g.status,'code',case when g.status='active' then g.code end,
    'months',g.months,'expires',g.expires_on::text,'expired',coalesce(g.expires_on < (now() at time zone b.tz)::date,false),'slug',b.slug) from public.ag_businesses b where b.id=g.business_id $$;
create function public.ag__gift_on(p_id uuid) returns void language sql security definer set search_path='' as $$
  update public.ag_gifts g set status='active', paid_at=coalesce(g.paid_at,now()), expires_on=case when g.months>0 then ((now() at time zone b.tz)::date + make_interval(months => g.months))::date end from public.ag_businesses b where g.id=p_id and b.id=g.business_id $$;

create function public.ag_save_gift(p_biz uuid, p_on boolean, p_amounts int[], p_months int) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need(p_biz,true);
  update public.ag_businesses set gift_on=coalesce(p_on,false), gift_amounts=(select array_agg(distinct x order by x) from unnest(p_amounts) x), gift_months=coalesce(p_months,0) where id=p_biz;
exception when check_violation or not_null_violation then raise exception 'Escribe de 1 a 6 montos, entre $1.000 y $500.000.'; end $$;

create function public.ag_gift_buy(p_slug text, p_amount int, p_from text, p_to text, p_message text, p_phone text, p_consent boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare b public.ag_businesses; g public.ag_gifts; begin
  select * into b from public.ag_businesses where slug=lower(p_slug);
  if b.id is null or not b.active or not b.gift_on then raise exception 'Este local no está vendiendo gift cards por ahora.'; end if;
  if not coalesce(p_consent,false) then raise exception 'Falta aceptar el uso de tus datos.'; end if;
  if p_amount is null or not p_amount = any(b.gift_amounts) then raise exception 'Elige uno de los montos.'; end if;
  if (select count(*) from public.ag_gifts where business_id=b.id and source='web' and status='pending' and created_at > now()-interval '10 minutes') >= 10 then raise exception 'Hay muchos pedidos en este momento. Intenta en unos minutos.'; end if;
  delete from public.ag_gifts x where x.business_id=b.id and x.status='pending' and x.created_at < now()-interval '30 days' and not exists (select 1 from public.ag_payments p where p.gift_id=x.id);
  insert into public.ag_gifts(business_id,code,amount,balance,from_name,to_name,message,phone,months) values (b.id,public.ag__gift_code(),p_amount,p_amount,trim(p_from),trim(p_to),trim(coalesce(p_message,'')),public.ag__phone(p_phone),b.gift_months) returning * into g;
  perform public.ag__note(b.id,'staff',null,'Piden una gift card de '||public.ag__clp(g.amount),g.from_name||' la quiere para '||g.to_name||'. Falta el pago.','&aviso=1#panel-ajustes-gift');
  return public.ag__gift_json(g);
exception when check_violation or not_null_violation then raise exception 'Escribe quién la regala y para quién es.'; end $$;
create function public.ag_gift(p_token text) returns jsonb language sql stable security definer set search_path='' as $$
  select public.ag__gift_json(g)||jsonb_build_object('pay_info',case when g.status='pending' then b.pay_info else '' end) from public.ag_gifts g join public.ag_businesses b on b.id=g.business_id where g.token=p_token $$;

create function public.ag_gifts_list(p_biz uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin perform public.ag__need(p_biz,true);
  return (select coalesce(jsonb_agg(public.ag__gift_json(g)||jsonb_build_object('id',g.id,'code',g.code,'phone',g.phone,'at',g.created_at,'provider',(select p.provider from public.ag_payments p where p.gift_id=g.id and p.status='paid' limit 1),
    'uses',(select coalesce(jsonb_agg(jsonb_build_object('amount',u.amount,'at',u.created_at,'undone',u.undone_at is not null) order by u.id desc),'[]') from public.ag_gift_uses u where u.gift_id=g.id)) order by g.created_at desc),'[]')
    from (select * from public.ag_gifts where business_id=p_biz order by created_at desc limit 200) g); end $$;
-- Venta en el local: queda lista para usar de inmediato
create function public.ag_gift_new(p_biz uuid, p_amount int, p_from text, p_to text, p_message text, p_phone text) returns jsonb language plpgsql security definer set search_path='' as $$
declare g public.ag_gifts; begin perform public.ag__need(p_biz,true);
  insert into public.ag_gifts(business_id,code,amount,balance,from_name,to_name,message,phone,months,source) values (p_biz,public.ag__gift_code(),p_amount,p_amount,trim(p_from),trim(p_to),trim(coalesce(p_message,'')),case when trim(coalesce(p_phone,''))='' then '' else public.ag__phone(p_phone) end,(select gift_months from public.ag_businesses where id=p_biz),'panel') returning * into g;
  perform public.ag__gift_on(g.id); select * into g from public.ag_gifts where id=g.id; return public.ag__gift_json(g);
exception when check_violation or not_null_violation then raise exception 'Revisa el monto (entre $1.000 y $500.000) y los nombres.'; end $$;
create function public.ag_gift_paid(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare g public.ag_gifts; begin select * into g from public.ag_gifts where id=p_id for update; perform public.ag__need(g.business_id,true);
  if g.status<>'pending' then raise exception 'Esta gift card ya no está pendiente.'; end if; perform public.ag__gift_on(p_id); end $$;
create function public.ag_gift_void(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
declare g public.ag_gifts; begin select * into g from public.ag_gifts where id=p_id for update; perform public.ag__need(g.business_id,true);
  if g.status='void' then return; end if; if g.balance<g.amount then raise exception 'Ya se usó una parte: no se puede anular.'; end if; update public.ag_gifts set status='void' where id=p_id; end $$;
-- Cobrar con gift card: lo puede hacer cualquier persona del equipo
create function public.ag_gift_find(p_biz uuid, p_code text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare g public.ag_gifts; begin perform public.ag__need(p_biz); select * into g from public.ag_gifts where business_id=p_biz and code=upper(regexp_replace(coalesce(p_code,''),'[^A-Za-z0-9]','','g'));
  if g.id is null then raise exception 'No encontramos ese código en este local.'; end if;
  if g.status='pending' then raise exception 'Esta gift card todavía no está pagada.'; end if; if g.status='void' then raise exception 'Esta gift card está anulada.'; end if;
  return public.ag__gift_json(g)||jsonb_build_object('id',g.id); end $$;
create function public.ag_gift_use(p_id uuid, p_amount int) returns jsonb language plpgsql security definer set search_path='' as $$
declare g public.ag_gifts; begin select * into g from public.ag_gifts where id=p_id for update; perform public.ag__need(g.business_id);
  if g.status<>'active' then raise exception 'Esta gift card no se puede usar.'; end if;
  if g.expires_on < (select (now() at time zone tz)::date from public.ag_businesses where id=g.business_id) then raise exception 'Esta gift card venció el %.', to_char(g.expires_on,'DD-MM-YYYY'); end if;
  if p_amount is null or p_amount < 1 then raise exception 'Escribe cuánto quieres descontar.'; end if; if p_amount > g.balance then raise exception 'Solo le quedan %.', public.ag__clp(g.balance); end if;
  insert into public.ag_gift_uses(gift_id,amount,by_user) values (p_id,p_amount,(select auth.uid())); update public.ag_gifts set balance=balance-p_amount where id=p_id returning * into g;
  return public.ag__gift_json(g)||jsonb_build_object('id',g.id); end $$;
create function public.ag_gift_undo(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare g public.ag_gifts; u public.ag_gift_uses; begin select * into g from public.ag_gifts where id=p_id for update; perform public.ag__need(g.business_id);
  select * into u from public.ag_gift_uses where gift_id=p_id and undone_at is null and created_at > now()-interval '24 hours' order by id desc limit 1;
  if u.id is null then raise exception 'No hay descuentos de las últimas 24 horas para deshacer.'; end if;
  update public.ag_gift_uses set undone_at=now() where id=u.id; update public.ag_gifts set balance=balance+u.amount where id=p_id returning * into g; return public.ag__gift_json(g)||jsonb_build_object('id',g.id); end $$;

-- ───── Pago en línea de una gift card: usa la misma función ag-pay, con el token de la gift card
alter table public.ag_payments alter column appointment_id drop not null, add column gift_id uuid references public.ag_gifts on delete cascade,
  add constraint ag_payments_uno check ((appointment_id is null) <> (gift_id is null));
create index on public.ag_payments(gift_id);
create or replace function public.ag_pay_start(p_token text, p_provider text, p_full boolean, p_site text) returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.ag_appointments; g public.ag_gifts; b public.ag_businesses; n int; i uuid; begin
  select * into a from public.ag_appointments where token=p_token for update;
  if a.id is null then select * into g from public.ag_gifts where token=p_token for update; end if;
  if a.id is null and g.id is null then raise exception 'No encontramos esa reserva.'; end if;
  if g.id is not null and g.status<>'pending' then raise exception 'Esta gift card ya no está pendiente de pago.'; end if;
  if a.id is not null and (a.status<>'confirmed' or a.starts_at < now()) then raise exception 'Esta reserva ya no se puede pagar en línea.'; end if;
  select * into b from public.ag_businesses where id=coalesce(a.business_id,g.business_id);
  if not ((p_provider='mp' and b.mp_on) or (p_provider='flow' and b.flow_on)) then raise exception 'Esa forma de pago no está disponible.'; end if;
  if not exists (select 1 from public.ag_sites where url=p_site) then raise exception 'Los pagos no están habilitados en esta dirección.'; end if;
  n := case when g.id is not null then g.amount else case when p_full then a.price else a.deposit end - a.paid_amount end;
  if n <= 0 then raise exception 'Esta reserva ya está pagada.'; end if;
  if (select count(*) from public.ag_payments where (appointment_id=a.id or gift_id=g.id) and created_at > now()-interval '1 hour') >= 10 then raise exception 'Hiciste muchos intentos. Espera un rato.'; end if;
  insert into public.ag_payments(business_id,appointment_id,gift_id,provider,amount,site) values (b.id,a.id,g.id,p_provider,n,p_site) returning id into i;
  return jsonb_build_object('id',i,'amount',n,'title',left(coalesce(a.service_name,'Gift card')||' en '||b.name,100),'back',p_site||'?b='||b.slug||'&pago=1#'||case when g.id is not null then 'g-' else 'c-' end||p_token) || public.ag__keys(b.id,p_provider);
end $$;
create or replace function public.ag_pay_get(p_id uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',p.id,'provider',p.provider,'amount',p.amount,'status',p.status,'ref',p.ref,'back',p.site||'?b='||b.slug||'&pago=1#'||coalesce('c-'||a.token,'g-'||g.token)) || coalesce(public.ag__keys(p.business_id,p.provider),'{}')
  from public.ag_payments p join public.ag_businesses b on b.id=p.business_id left join public.ag_appointments a on a.id=p.appointment_id left join public.ag_gifts g on g.id=p.gift_id where p.id=p_id $$;
create or replace function public.ag_pay_pending(p_token text) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(x.id),'[]') from (select p.id from public.ag_payments p left join public.ag_appointments a on a.id=p.appointment_id left join public.ag_gifts g on g.id=p.gift_id where (a.token=p_token or g.token=p_token) and p.status='pending' and p.ref is not null and p.created_at > now()-interval '2 days' order by p.created_at desc limit 3) x $$;
create or replace function public.ag_pay_done(p_id uuid, p_payment text, p_amount numeric) returns void language plpgsql security definer set search_path='' as $$
declare p public.ag_payments; a public.ag_appointments; g public.ag_gifts; begin
  select * into p from public.ag_payments where id=p_id for update;
  if p.id is null then raise exception 'Pago desconocido.'; end if;
  if p.status='paid' then return; end if;                       -- los avisos repetidos no suman dos veces
  if p_amount is null or p_amount < p.amount then raise exception 'El monto pagado no coincide.'; end if;
  if p.gift_id is not null then
    select * into g from public.ag_gifts where id=p.gift_id for update;
    update public.ag_payments set status='paid', provider_payment=left(p_payment,100), paid_at=now() where id=p_id;
    if g.status='active' then perform public.ag__note(p.business_id,'staff',null,'Pago repetido: '||public.ag__clp(p.amount),'La gift card de '||g.from_name||' para '||g.to_name||' ya estaba pagada. Revisa si corresponde devolver.','&aviso=1#panel-ajustes-gift');
    else perform public.ag__gift_on(g.id); end if; return;
  end if;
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
    if new.gift_id is not null then select g.from_name f, g.to_name t into r from public.ag_gifts g where g.id=new.gift_id;
      perform public.ag__note(new.business_id,'staff',null,'Vendiste una gift card: '||public.ag__clp(new.amount),r.f||' la pagó con '||case new.provider when 'mp' then 'Mercado Pago' else 'Flow' end||' para '||r.t||'.','&aviso=1#panel-ajustes-gift'); return null; end if;
    select c.name, a.service_name s, a.starts_at t, a.status st, b.tz into r from public.ag_appointments a join public.ag_customers c on c.id=a.customer_id join public.ag_businesses b on b.id=a.business_id where a.id=new.appointment_id;
    perform public.ag__note(new.business_id,'staff',null,case when r.st='cancelled' then 'Pago sin hora: ' else 'Pago recibido: ' end||public.ag__clp(new.amount),
      r.name||' pagó con '||case new.provider when 'mp' then 'Mercado Pago' else 'Flow' end||' por '||r.s||', '||public.ag__when(r.tz,r.t)||'.'||case when r.st='cancelled' then ' Esa hora ya no es suya: ofrécele otra o devuelve el pago.' else '' end,
      '&aviso='||(r.t at time zone r.tz)::date||'#panel-agenda');
  end if; return null;
exception when others then raise warning 'aviso: %', sqlerrm; return null; end $$;

-- ───── Lo que ve el cliente
create or replace function public.ag_shop(p_slug text) returns jsonb language sql stable security definer set search_path='' as $$
  select public.ag__shop_base(p_slug) || (select jsonb_build_object('pay_local',pay_local,'mp',mp_on,'flow',flow_on,'icon_v',icon_v,'cover_v',cover_v,'works',public.ag__works(id),
    'promo_days',case when promo_on and (promo_until is null or promo_until >= (now() at time zone tz)::date) then promo_days end,
    'faq',faq,'review_url',review_url,'gift',case when gift_on then jsonb_build_object('amounts',to_jsonb(gift_amounts),'months',gift_months) end,
    'rating',(select jsonb_build_object('n',count(*),'avg',round(avg(r.stars),1)) from public.ag_reviews r where r.business_id=b.id),
    'reviews',(select coalesce(jsonb_agg(public.ag__review_json(r) order by r.created_at desc),'[]') from (select * from public.ag_reviews v where v.business_id=b.id and v.body<>'' and not v.hidden order by v.created_at desc limit 4) r))
    from public.ag_businesses b where slug=lower(p_slug)) $$;
create or replace function public.ag_my(p_card text) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('name',c.name,'code',c.code,'token',c.token,'stamps',c.stamps,'slug',b.slug,
    'appts',coalesce((select jsonb_agg(public.ag__appt_json(a)||jsonb_build_object('token',a.token,'stars',(select r.stars from public.ag_reviews r where r.appointment_id=a.id)) order by a.starts_at desc) from
       (select * from public.ag_appointments where customer_id=c.id order by starts_at desc limit 30) a),'[]'),
    'events',coalesce((select jsonb_agg(jsonb_build_object('id',e.id,'kind',e.kind,'label',e.label,'at',e.created_at) order by e.id desc) from
       (select * from public.ag_card_events where customer_id=c.id order by id desc limit 30) e),'[]'))
  from public.ag_customers c join public.ag_businesses b on b.id=c.business_id where c.token=p_card $$;
create or replace function public.ag_appt(p_token text) returns jsonb language sql stable security definer set search_path='' as $$
  select public.ag__appt_json(a)||jsonb_build_object('token',a.token,'name',split_part(c.name,' ',1),'slug',b.slug,
    'pay_info',case when a.deposit>0 and a.paid_at is null and a.status='confirmed' then b.pay_info else '' end,
    'pay_by',case when a.status='confirmed' and a.paid_at is null then public.ag__when(b.tz,a.pay_by) end,'released',a.released_at is not null,
    'stars',(select r.stars from public.ag_reviews r where r.appointment_id=a.id),'said',coalesce((select r.body from public.ag_reviews r where r.appointment_id=a.id),''))
  from public.ag_appointments a join public.ag_customers c on c.id=a.customer_id join public.ag_businesses b on b.id=a.business_id where a.token=p_token $$;

do $$ declare f record; begin
  for f in select p.oid::regprocedure sig, p.proname n from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in ('ag_save_faq','ag__review_json','ag_review_save','ag_reviews_all','ag_reviews_list','ag_review_reply','ag_review_hide',
    'ag__gift_code','ag__gift_json','ag__gift_on','ag_save_gift','ag_gift_buy','ag_gift','ag_gifts_list','ag_gift_new','ag_gift_paid','ag_gift_void','ag_gift_find','ag_gift_use','ag_gift_undo') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.n in ('ag_review_save','ag_reviews_all','ag_gift_buy','ag_gift') then execute format('grant execute on function %s to anon, authenticated', f.sig);
    elsif f.n not like 'ag\_\_%' then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop; end $$;
