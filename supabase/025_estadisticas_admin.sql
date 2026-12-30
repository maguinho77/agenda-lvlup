-- Level Admin: crear un local en un solo paso y ver cómo va cada uno
create function public.ag_admin_create(p_tipo text, p_shop text, p_slug text, p_barber text) returns uuid language plpgsql security definer set search_path='' as $$
declare k text; begin perform public.ag__admin();
  if p_tipo is null or p_tipo not in ('barberia','todo','unas','pestanas','cabello') then raise exception 'Elige qué quieres crear.'; end if;
  k := public.ag_admin_code('Creada por mí');   -- si algo falla, el código tampoco queda
  return case when p_tipo='barberia' then public.ag_use_code(k,p_shop,p_slug,p_barber) else public.ag_use_code_belleza(k,p_shop,p_slug,p_barber,p_tipo) end; end $$;

-- Solo cuentas, nunca nombres ni teléfonos de clientes. Los ingresos se muestran nada más que en los locales propios: los de un cliente son asunto suyo
create function public.ag_admin_stats() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare z text := 'America/Santiago'; hoy date := (now() at time zone z)::date; u uuid := (select auth.uid()); begin perform public.ag__admin();
  return jsonb_build_object(
    'shops',(select coalesce(jsonb_agg(to_jsonb(x) order by x.d30 desc, x.total desc, x.name),'[]') from (
      select b.id,b.name,b.slug,b.rubro,b.active,b.phone,b.created_at created,b.paid_until until,m.mine,o.price sold,o.plan,
        (select count(*) from public.ag_barbers r where r.business_id=b.id and r.active) staff,c.clients,c.c30,a.total,a.d30,a.p30,a.online,a.last,s.done,s.noshow,s.cancelled,case when m.mine then s.money end money,
        (select jsonb_agg((select count(*) from public.ag_appointments y where y.business_id=b.id and (y.created_at at time zone z)::date between w.d and w.d+6) order by w.d) from (select hoy-6-7*g d from generate_series(0,11) g) w) weeks
      from public.ag_businesses b
      cross join lateral (select exists (select 1 from public.ag_members y where y.business_id=b.id and y.user_id=u and y.role='owner') mine) m
      cross join lateral (select count(*) clients,count(*) filter (where y.created_at>now()-interval '30 days') c30 from public.ag_customers y where y.business_id=b.id) c
      cross join lateral (select count(*) total,count(*) filter (where y.created_at>now()-interval '30 days') d30,count(*) filter (where y.created_at>now()-interval '60 days' and y.created_at<=now()-interval '30 days') p30,
        count(*) filter (where y.source='web' and y.created_at>now()-interval '30 days') online,max(y.created_at) last from public.ag_appointments y where y.business_id=b.id) a
      cross join lateral (select count(*) filter (where y.status='done') done,count(*) filter (where y.status='no_show') noshow,count(*) filter (where y.status='cancelled') cancelled,coalesce(sum(y.price) filter (where y.status='done'),0) money
        from public.ag_appointments y where y.business_id=b.id and y.starts_at>now()-interval '30 days' and y.starts_at<=now()) s
      left join lateral (select y.price,y.plan from public.ag_codes k join public.ag_orders y on y.code=k.code and y.status='paid' where k.kind='shop' and k.used_at=b.created_at limit 1) o on true) x),
    'months',(select jsonb_agg(jsonb_build_object('m',q.d,'appts',(select count(*) from public.ag_appointments y where (y.created_at at time zone z)::date>=q.d and (y.created_at at time zone z)::date<q.d+interval '1 month'),
      'shops',(select count(*) from public.ag_businesses y where (y.created_at at time zone z)::date>=q.d and (y.created_at at time zone z)::date<q.d+interval '1 month'),
      'sold',(select coalesce(sum(y.price),0) from public.ag_orders y where y.status='paid' and (y.paid_at at time zone z)::date>=q.d and (y.paid_at at time zone z)::date<q.d+interval '1 month')) order by q.d)
      from (select (date_trunc('month',hoy)-make_interval(months=>g))::date d from generate_series(0,5) g) q),
    'sales',(select jsonb_build_object('n',count(*),'total',coalesce(sum(price),0)) from public.ag_orders where status='paid')); end $$;
revoke all on function public.ag_admin_create(text,text,text,text), public.ag_admin_stats() from public, anon, authenticated;
grant execute on function public.ag_admin_create(text,text,text,text), public.ag_admin_stats() to authenticated;
