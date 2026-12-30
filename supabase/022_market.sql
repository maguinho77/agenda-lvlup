-- Level Market: vitrina pública de los locales. Cada dueño decide si aparece; se muestra la comuna, no la dirección
alter table public.ag_businesses add column market_on boolean not null default false,
  add column comuna text not null default '' check (length(comuna) <= 40);

create function public.ag_save_market(p_biz uuid, p_on boolean, p_comuna text) returns void language plpgsql security definer set search_path='' as $$
declare c text := regexp_replace(trim(coalesce(p_comuna,'')),'\s+',' ','g');
begin perform public.ag__need(p_biz,true);
  if length(c) > 40 or c ~ '[<>]' then raise exception 'Escribe solo el nombre de tu comuna.'; end if;
  if coalesce(p_on,false) then
    if length(c) < 3 then raise exception 'Escribe tu comuna para que te encuentren.'; end if;
    if not exists (select 1 from public.ag_services s where s.business_id=p_biz and s.active) then raise exception 'Agrega al menos un servicio antes de aparecer.'; end if;
  end if;
  update public.ag_businesses set market_on=coalesce(p_on,false), comuna=c where id=p_biz; end $$;

create function public.ag_market() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(to_jsonb(x) - 'created_at' order by x.rating desc nulls last, x.n desc, x.created_at),'[]') from (
    select b.slug, b.name, left(b.about,140) about, b.rubro, b.comuna, b.color, b.accent, b.icon_v, b.cover_v, b.created_at,
      (select round(avg(r.stars),1) from public.ag_reviews r where r.business_id=b.id) rating,
      (select count(*) from public.ag_reviews r where r.business_id=b.id) n,
      (select min(s.price) from public.ag_services s where s.business_id=b.id and s.active) desde,
      (select jsonb_agg(s.name order by s.sort, s.name) from public.ag_services s where s.business_id=b.id and s.active) services
    from public.ag_businesses b where b.active and b.market_on
      and exists (select 1 from public.ag_services s where s.business_id=b.id and s.active)
    order by b.created_at limit 500) x $$;
revoke all on function public.ag_save_market(uuid,boolean,text), public.ag_market() from public, anon, authenticated;
grant execute on function public.ag_save_market(uuid,boolean,text) to authenticated;
grant execute on function public.ag_market() to anon, authenticated;
