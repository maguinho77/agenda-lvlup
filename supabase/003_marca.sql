-- Marca de cada barbería: colores, logo y foto de los barberos
alter table public.ag_businesses
  add column color text not null default '#0f3d33' check (color ~ '^#[0-9a-f]{6}$'),
  add column accent text not null default '#d4ad3b' check (accent ~ '^#[0-9a-f]{6}$'),
  add column logo text not null default '' check (logo = '' or (length(logo) <= 90000 and logo ~ '^data:image/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$'));
alter table public.ag_barbers
  add column photo text not null default '' check (photo = '' or (length(photo) <= 30000 and photo ~ '^data:image/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+$'));

create function public.ag_save_brand(p_biz uuid, p_color text, p_accent text, p_logo text) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need(p_biz,true);
  update public.ag_businesses set color=lower(p_color), accent=lower(p_accent), logo=coalesce(p_logo,'') where id=p_biz;
exception when check_violation or not_null_violation then raise exception 'Revisa los colores y usa un logo más liviano.'; end $$;
create function public.ag_save_photo(p_barber uuid, p_photo text) returns void language plpgsql security definer set search_path='' as $$
begin perform public.ag__need((select business_id from public.ag_barbers where id=p_barber),true);
  update public.ag_barbers set photo=coalesce(p_photo,'') where id=p_barber;
exception when check_violation then raise exception 'Usa una foto más liviana.'; end $$;

create or replace function public.ag_shop(p_slug text) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',b.id,'slug',b.slug,'name',b.name,'about',b.about,'address',b.address,'phone',b.phone,'instagram',b.instagram,'color',b.color,'accent',b.accent,'logo',b.logo,
    'tz',b.tz,'slot_step',b.slot_step,'max_days',b.max_days,'cancel_hours',b.cancel_hours,'stamps_on',b.stamps_on,'stamps_need',b.stamps_need,'reward',b.reward,'active',b.active,
    'services',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'description',s.description,'price',s.price,'duration',s.duration,'gives_stamp',s.gives_stamp) order by s.sort,s.name)
       from public.ag_services s where s.business_id=b.id and s.active),'[]'),
    'barbers',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'name',r.name,'bio',r.bio,'photo',r.photo,'service_ids',r.service_ids) order by r.sort,r.name)
       from public.ag_barbers r where r.business_id=b.id and r.active),'[]'),
    'hours',coalesce((select jsonb_agg(jsonb_build_object('dow',x.dow,'from',x.f,'to',x.t) order by x.dow) from
       (select h.dow,min(h.from_min) f,max(h.to_min) t from public.ag_hours h join public.ag_barbers r on r.id=h.barber_id and r.active where r.business_id=b.id group by h.dow) x),'[]'))
  from public.ag_businesses b where b.slug=lower(p_slug) $$;

revoke all on function public.ag_save_brand(uuid,text,text,text), public.ag_save_photo(uuid,text) from public, anon, authenticated;
grant execute on function public.ag_save_brand(uuid,text,text,text), public.ag_save_photo(uuid,text) to authenticated;
