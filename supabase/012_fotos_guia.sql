-- Fotos de trabajos (hasta 12 por negocio) y avance de la guía de inicio
alter table public.ag_businesses add column guide text[] not null default '{}';

create table public.ag_works (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.ag_businesses(id) on delete cascade,
  barber_id uuid references public.ag_barbers(id) on delete set null,
  caption text not null default '' check (length(caption) <= 60),
  photo text not null check (length(photo) <= 170000 and photo ~ '^data:image/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$'),
  created_at timestamptz not null default now());
create index ag_works_biz on public.ag_works(business_id, created_at desc);
create index ag_works_barber on public.ag_works(barber_id);
alter table public.ag_works enable row level security;
revoke all on public.ag_works from anon, authenticated;

-- La lista va sin las imágenes: cada foto se pide aparte y queda guardada en el celular del cliente
create function public.ag__works(p_biz uuid) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'caption',caption,'barber_id',barber_id) order by created_at desc, id),'[]') from public.ag_works where business_id=p_biz $$;

create function public.ag_work_list(p_biz uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin perform public.ag__need(p_biz); return public.ag__works(p_biz); end $$;

create function public.ag_work_photo(p_slug text, p_id uuid) returns text language sql stable security definer set search_path='' as $$
  select w.photo from public.ag_works w join public.ag_businesses b on b.id=w.business_id where w.id=p_id and b.slug=lower(p_slug) $$;

create function public.ag_work_add(p_biz uuid, p_photo text, p_caption text default '', p_barber uuid default null) returns uuid language plpgsql security definer set search_path='' as $$
declare z uuid; begin
  perform public.ag__need(p_biz,true);
  perform 1 from public.ag_businesses where id=p_biz for update;
  if (select count(*) from public.ag_works where business_id=p_biz) >= 12 then raise exception 'Ya tienes 12 fotos. Quita una para subir otra.'; end if;
  if p_barber is not null and not exists (select 1 from public.ag_barbers where id=p_barber and business_id=p_biz) then raise exception 'Elige a alguien de tu equipo.'; end if;
  insert into public.ag_works(business_id,barber_id,caption,photo) values(p_biz,p_barber,trim(coalesce(p_caption,'')),p_photo) returning id into z;
  return z;
exception when check_violation or not_null_violation then raise exception 'No pudimos usar esa foto. Prueba con otra.'; end $$;

create function public.ag_work_delete(p_id uuid) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need((select business_id from public.ag_works where id=p_id),true); delete from public.ag_works where id=p_id; end $$;

create function public.ag_guide(p_biz uuid, p_step text) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need(p_biz,true);
  if p_step is null or p_step not in ('local','marca','serv','equipo','avisos','link') then raise exception 'Ese paso no existe.'; end if;
  update public.ag_businesses set guide=array_append(guide,p_step) where id=p_biz and not p_step=any(guide); end $$;

revoke all on function public.ag__works(uuid), public.ag_work_list(uuid), public.ag_work_photo(text,uuid), public.ag_work_add(uuid,text,text,uuid), public.ag_work_delete(uuid), public.ag_guide(uuid,text) from public, anon, authenticated;
grant execute on function public.ag_work_photo(text,uuid) to anon, authenticated;
grant execute on function public.ag_work_list(uuid), public.ag_work_add(uuid,text,text,uuid), public.ag_work_delete(uuid), public.ag_guide(uuid,text) to authenticated;

-- La página de reservas recibe qué fotos hay
create or replace function public.ag_shop(p_slug text) returns jsonb language sql stable security definer set search_path='' as $$
  select public.ag__shop_base(p_slug) || (select jsonb_build_object('pay_local',pay_local,'mp',mp_on,'flow',flow_on,'icon_v',icon_v,'works',public.ag__works(id),
    'promo_days',case when promo_on and (promo_until is null or promo_until >= (now() at time zone tz)::date) then promo_days end) from public.ag_businesses where slug=lower(p_slug)) $$;
