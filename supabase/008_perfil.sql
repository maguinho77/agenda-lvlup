-- Perfil del cliente: nombre, apellido, WhatsApp y foto opcional. Uno por número en cada barbería
alter table public.ag_customers add column last_name text not null default '' check (length(last_name) <= 40);
alter table public.ag_customers add column photo text not null default ''
  check (length(photo) <= 60000 and photo ~ '^(data:image/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+)?$');

create function public.ag__names(p_first text, p_last text, out name text, out last text) language plpgsql immutable set search_path='' as $$
declare f text := trim(regexp_replace(coalesce(p_first,''),'\s+',' ','g')); begin
  last := trim(regexp_replace(coalesce(p_last,''),'\s+',' ','g')); name := f||' '||last;
  if length(f) < 2 then raise exception 'Escribe tu nombre.'; end if;
  if length(last) < 2 then raise exception 'Escribe tu apellido.'; end if;
  if length(name) > 60 or length(last) > 40 then raise exception 'Tu nombre es muy largo. Usa un nombre y un apellido.'; end if;
end $$;

-- Si el número ya tiene perfil no se entrega ni se cambia nada: el acceso solo lo reenvía la barbería
create function public.ag_profile_create(p_slug text, p_first text, p_last text, p_phone text, p_photo text, p_consent boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare b public.ag_businesses; c record; n record; begin
  select * into b from public.ag_businesses where slug=lower(p_slug) and active;
  if b.id is null then raise exception 'No encontramos esta barbería.'; end if;
  if not coalesce(p_consent,false) then raise exception 'Falta aceptar el uso de tus datos.'; end if;
  if (select count(*) from public.ag_customers where business_id=b.id and created_at > now()-interval '10 minutes') >= 30 then
    raise exception 'Hay demasiados registros en este momento. Intenta en unos minutos.'; end if;
  select * into n from public.ag__names(p_first,p_last);
  select * into c from public.ag__customer(b.id,n.name,p_phone,true);
  if not c.is_new then return jsonb_build_object('exists',true); end if;
  update public.ag_customers set last_name=n.last, photo=coalesce(p_photo,'') where id=c.id;
  return jsonb_build_object('card',(select token from public.ag_customers where id=c.id));
exception when check_violation then raise exception 'No pudimos usar esa foto. Prueba con otra.'; end $$;

create function public.ag_profile(p_card text) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('slug',b.slug,'name',c.name,'phone',c.phone,'photo',c.photo,'consent',c.consent_at is not null)
    || case when c.last_name<>'' and right(c.name,length(c.last_name)+1)=' '||c.last_name
       then jsonb_build_object('first',left(c.name,-length(c.last_name)-1),'last',c.last_name)
       else jsonb_build_object('first',split_part(c.name,' ',1),'last',trim(substr(c.name,length(split_part(c.name,' ',1))+1))) end
  from public.ag_customers c join public.ag_businesses b on b.id=c.business_id where c.token=p_card $$;

create function public.ag_profile_save(p_card text, p_first text, p_last text, p_phone text, p_photo text, p_consent boolean) returns void language plpgsql security definer set search_path='' as $$
declare n record; begin
  if not coalesce(p_consent,false) then raise exception 'Falta aceptar el uso de tus datos.'; end if;
  select * into n from public.ag__names(p_first,p_last);
  update public.ag_customers set name=n.name, last_name=n.last, phone=public.ag__phone(p_phone), photo=coalesce(p_photo,''), consent_at=coalesce(consent_at,now()) where token=p_card;
  if not found then raise exception 'No encontramos tu perfil.'; end if;
exception when unique_violation then raise exception 'Ese WhatsApp ya tiene otro perfil en esta barbería.';
  when check_violation then raise exception 'No pudimos usar esa foto. Prueba con otra.'; end $$;

-- Equipo: ver la foto de un cliente, y quitarla si no corresponde
create function public.ag_customer_photo(p_id uuid, p_clear boolean default false) returns text language plpgsql security definer set search_path='' as $$
begin perform public.ag__need((select business_id from public.ag_customers where id=p_id));
  if p_clear then update public.ag_customers set photo='' where id=p_id; end if;
  return (select photo from public.ag_customers where id=p_id); end $$;

create or replace function public.ag_customers_list(p_biz uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin perform public.ag__need(p_biz);
  return coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'phone',c.phone,'code',c.code,'token',c.token,'stamps',c.stamps,'notes',c.notes,'photo',c.photo<>'','visits',v.n,'spent',v.s,'last',v.l,'noshow',v.x) order by c.name)
    from public.ag_customers c cross join lateral (select count(*) filter (where status='done') n, coalesce(sum(price) filter (where status='done'),0) s,
      max((starts_at at time zone b.tz)::date) filter (where status='done')::text l, count(*) filter (where status='no_show') x
      from public.ag_appointments a, public.ag_businesses b where a.customer_id=c.id and b.id=p_biz) v where c.business_id=p_biz),'[]');
end $$;

revoke all on function public.ag__names(text,text), public.ag_profile_create(text,text,text,text,text,boolean), public.ag_profile(text), public.ag_profile_save(text,text,text,text,text,boolean), public.ag_customer_photo(uuid,boolean) from public, anon, authenticated;
grant execute on function public.ag_profile_create(text,text,text,text,text,boolean), public.ag_profile(text), public.ag_profile_save(text,text,text,text,text,boolean) to anon, authenticated;
grant execute on function public.ag_customer_photo(uuid,boolean) to authenticated;
