-- Ícono de la pantalla de inicio: se genera en el panel a partir del logo de cada barbería
alter table public.ag_businesses add column icon_v text not null default '';
create table public.ag_icons (
  business_id uuid primary key references public.ag_businesses(id) on delete cascade,
  png text not null check (length(png) <= 300000 and png ~ '^data:image/png;base64,[A-Za-z0-9+/=]+$'));
alter table public.ag_icons enable row level security;
revoke all on public.ag_icons from anon, authenticated;

-- Si cambia el logo o el color de fondo, el ícono anterior deja de usarse
create function public.ag__icon_old() returns trigger language plpgsql set search_path='' as $$
begin if new.logo is distinct from old.logo or new.color is distinct from old.color then new.icon_v := ''; end if; return new; end $$;
create trigger ag_icon_old before update of logo, color on public.ag_businesses for each row execute function public.ag__icon_old();

create function public.ag_save_icon(p_biz uuid, p_png text) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need(p_biz,true);
  insert into public.ag_icons values(p_biz,p_png) on conflict (business_id) do update set png=excluded.png;
  update public.ag_businesses set icon_v=left(md5(p_png),8) where id=p_biz and logo<>'';
exception when check_violation or not_null_violation then raise exception 'No pudimos crear el ícono con ese logo.'; end $$;

create function public.ag_icon(p_slug text) returns text language sql stable security definer set search_path='' as $$
  select i.png from public.ag_businesses b join public.ag_icons i on i.business_id=b.id where b.slug=lower(p_slug) and b.active and b.icon_v<>'' $$;

create or replace function public.ag_shop(p_slug text) returns jsonb language sql stable security definer set search_path='' as $$
  select public.ag__shop_base(p_slug) || (select jsonb_build_object('pay_local',pay_local,'mp',mp_on,'flow',flow_on,'icon_v',icon_v) from public.ag_businesses where slug=lower(p_slug)) $$;

revoke all on function public.ag__icon_old(), public.ag_save_icon(uuid,text), public.ag_icon(text) from public, anon, authenticated;
grant execute on function public.ag_save_icon(uuid,text) to authenticated;
grant execute on function public.ag_icon(text) to anon, authenticated;
