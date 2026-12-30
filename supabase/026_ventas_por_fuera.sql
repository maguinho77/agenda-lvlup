-- Ventas cobradas por fuera (transferencia o efectivo), anotadas a mano por el administrador
create table public.ag_hand_sales(
  id uuid primary key default gen_random_uuid(), business_id uuid references public.ag_businesses on delete set null, name text not null check (length(name) between 2 and 60),
  amount int not null check (amount between 1 and 50000000), method text not null check (method in ('transferencia','efectivo','otro')), sold_on date not null, created_at timestamptz not null default now());
create index on public.ag_hand_sales(business_id);
alter table public.ag_hand_sales enable row level security; revoke all on public.ag_hand_sales from anon, authenticated;

create function public.ag_admin_sale_add(p_biz uuid, p_name text, p_amount int, p_method text, p_on date, p_until date default null) returns void language plpgsql security definer set search_path='' as $$
declare n text := trim(coalesce(p_name,'')); hoy date := (now() at time zone 'America/Santiago')::date; begin perform public.ag__admin();
  if p_biz is not null then select name into n from public.ag_businesses where id=p_biz; if n is null then raise exception 'No encontramos ese local.'; end if; end if;
  if p_on is null or p_on > hoy or p_on < date '2020-01-01' then raise exception 'Revisa la fecha: no puede ser futura.'; end if;
  if p_until is not null and p_until < p_on then raise exception 'La fecha de término no puede ser antes del pago.'; end if;
  insert into public.ag_hand_sales(business_id,name,amount,method,sold_on) values (p_biz,n,p_amount,p_method,p_on);
  if p_biz is not null and p_until is not null then update public.ag_businesses set paid_until=p_until where id=p_biz; end if;
exception when check_violation or not_null_violation then raise exception 'Revisa el nombre y el monto.'; end $$;
create function public.ag_admin_sale_del(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__admin(); delete from public.ag_hand_sales where id=p_id; end $$;
revoke all on function public.ag_admin_sale_add(uuid,text,int,text,date,date), public.ag_admin_sale_del(uuid) from public, anon, authenticated;
grant execute on function public.ag_admin_sale_add(uuid,text,int,text,date,date), public.ag_admin_sale_del(uuid) to authenticated;

create or replace function public.ag_admin_stats() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare z text := 'America/Santiago'; hoy date := (now() at time zone z)::date; u uuid := (select auth.uid()); begin perform public.ag__admin();
  return jsonb_build_object(
    'shops',(select coalesce(jsonb_agg(to_jsonb(x) order by x.d30 desc, x.total desc, x.name),'[]') from (
      select b.id,b.name,b.slug,b.rubro,b.active,b.phone,b.created_at created,b.paid_until until,m.mine,coalesce(o.price,0)+h.amount sold,o.plan,
        (select count(*) from public.ag_barbers r where r.business_id=b.id and r.active) staff,c.clients,c.c30,a.total,a.d30,a.p30,a.online,a.last,s.done,s.noshow,s.cancelled,case when m.mine then s.money end money,
        (select jsonb_agg((select count(*) from public.ag_appointments y where y.business_id=b.id and (y.created_at at time zone z)::date between w.d and w.d+6) order by w.d) from (select hoy-6-7*g d from generate_series(0,11) g) w) weeks
      from public.ag_businesses b
      cross join lateral (select exists (select 1 from public.ag_members y where y.business_id=b.id and y.user_id=u and y.role='owner') mine) m
      cross join lateral (select count(*) clients,count(*) filter (where y.created_at>now()-interval '30 days') c30 from public.ag_customers y where y.business_id=b.id) c
      cross join lateral (select count(*) total,count(*) filter (where y.created_at>now()-interval '30 days') d30,count(*) filter (where y.created_at>now()-interval '60 days' and y.created_at<=now()-interval '30 days') p30,
        count(*) filter (where y.source='web' and y.created_at>now()-interval '30 days') online,max(y.created_at) last from public.ag_appointments y where y.business_id=b.id) a
      cross join lateral (select count(*) filter (where y.status='done') done,count(*) filter (where y.status='no_show') noshow,count(*) filter (where y.status='cancelled') cancelled,coalesce(sum(y.price) filter (where y.status='done'),0) money
        from public.ag_appointments y where y.business_id=b.id and y.starts_at>now()-interval '30 days' and y.starts_at<=now()) s
      left join lateral (select y.price,y.plan from public.ag_codes k join public.ag_orders y on y.code=k.code and y.status='paid' where k.kind='shop' and k.used_at=b.created_at limit 1) o on true
      cross join lateral (select coalesce(sum(y.amount),0) amount from public.ag_hand_sales y where y.business_id=b.id) h) x),
    'months',(select jsonb_agg(jsonb_build_object('m',q.d,'appts',(select count(*) from public.ag_appointments y where (y.created_at at time zone z)::date>=q.d and (y.created_at at time zone z)::date<q.d+interval '1 month'),
      'shops',(select count(*) from public.ag_businesses y where (y.created_at at time zone z)::date>=q.d and (y.created_at at time zone z)::date<q.d+interval '1 month'),
      'sold',(select coalesce(sum(y.price),0) from public.ag_orders y where y.status='paid' and (y.paid_at at time zone z)::date>=q.d and (y.paid_at at time zone z)::date<q.d+interval '1 month')+(select coalesce(sum(y.amount),0) from public.ag_hand_sales y where y.sold_on>=q.d and y.sold_on<q.d+interval '1 month')) order by q.d)
      from (select (date_trunc('month',hoy)-make_interval(months=>g))::date d from generate_series(0,5) g) q),
    'sales',(select jsonb_build_object('n',count(*),'total',coalesce(sum(price),0)) from public.ag_orders where status='paid'),
    'hand',(select coalesce(jsonb_agg(jsonb_build_object('id',y.id,'biz',y.business_id,'name',y.name,'amount',y.amount,'method',y.method,'on',y.sold_on) order by y.sold_on desc,y.created_at desc),'[]') from public.ag_hand_sales y)); end $$;
