-- Los locales sin logo también se guardan en la pantalla de inicio con un ícono propio (sus iniciales y colores)
create or replace function public.ag_save_icon(p_biz uuid, p_png text) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need(p_biz,true);
  insert into public.ag_icons values(p_biz,p_png) on conflict (business_id) do update set png=excluded.png;
  update public.ag_businesses set icon_v=left(md5(p_png),8) where id=p_biz;
exception when check_violation or not_null_violation then raise exception 'No pudimos crear el ícono con ese logo.'; end $$;

-- Las iniciales dependen del nombre y del segundo color: si cambian, se dibujan de nuevo
create function public.ag__icon_name() returns trigger language plpgsql set search_path='' as $$
begin if new.logo='' and (new.name is distinct from old.name or new.accent is distinct from old.accent) then new.icon_v := ''; end if; return new; end $$;
create trigger ag_icon_name before update of name, accent on public.ag_businesses for each row execute function public.ag__icon_name();
revoke all on function public.ag__icon_name() from public, anon, authenticated;
