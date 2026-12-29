-- Banner de portada de cada local. cover_v: vacío = el de Level, '-' = sin banner, otro = foto propia
alter table public.ag_businesses add column cover_v text not null default '' check (cover_v ~ '^(-|[0-9a-f]{8})?$');
create table public.ag_covers (
  business_id uuid primary key references public.ag_businesses(id) on delete cascade,
  photo text not null check (length(photo) <= 260000 and photo ~ '^data:image/(webp|png|jpeg);base64,[A-Za-z0-9+/]+=*$'));
alter table public.ag_covers enable row level security;
revoke all on public.ag_covers from anon, authenticated;

create function public.ag_save_cover(p_biz uuid, p_photo text) returns text language plpgsql security definer set search_path='' as $$
declare v text := coalesce(p_photo,'');
begin perform public.ag__need(p_biz,true);
  if v in ('','-') then delete from public.ag_covers where business_id=p_biz;
  else insert into public.ag_covers values(p_biz,v) on conflict (business_id) do update set photo=excluded.photo; v := left(md5(v),8); end if;
  update public.ag_businesses set cover_v=v where id=p_biz; return v;
exception when check_violation then raise exception 'Usa una foto más liviana, en JPG o PNG.'; end $$;
create function public.ag_cover(p_slug text) returns text language sql stable security definer set search_path='' as $$
  select c.photo from public.ag_covers c join public.ag_businesses b on b.id=c.business_id where b.slug=lower(p_slug) $$;
revoke all on function public.ag_save_cover(uuid,text), public.ag_cover(text) from public, anon, authenticated;
grant execute on function public.ag_save_cover(uuid,text) to authenticated;
grant execute on function public.ag_cover(text) to anon, authenticated;

create or replace function public.ag_shop(p_slug text) returns jsonb language sql stable security definer set search_path='' as $$
  select public.ag__shop_base(p_slug) || (select jsonb_build_object('pay_local',pay_local,'mp',mp_on,'flow',flow_on,'icon_v',icon_v,'cover_v',cover_v,'works',public.ag__works(id),
    'promo_days',case when promo_on and (promo_until is null or promo_until >= (now() at time zone tz)::date) then promo_days end) from public.ag_businesses where slug=lower(p_slug)) $$;
