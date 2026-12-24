-- Avisa al celular de quien administra la plataforma cuando alguien pide una demostración en la página de venta.
-- Ese aviso no es de ninguna barbería: va con business_id vacío, así llega aunque ya haya traspasado todas las suyas
alter table public.ag_push alter column business_id drop not null;
alter table public.ag_notes alter column business_id drop not null;
create unique index ag_push_platform_u on public.ag_push(endpoint) where business_id is null;
alter table public.ag_push add constraint ag_push_platform_check check (business_id is not null or user_id is not null);
alter table public.ag_notes drop constraint ag_notes_kind_check;
alter table public.ag_notes add constraint ag_notes_kind_check check (kind in ('staff','client','promo','soon','lead')),
  add constraint ag_notes_lead_check check ((kind='lead') = (business_id is null));

create function public.ag__push_lead() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if exists (select 1 from public.ag_push p join public.ag_platform a on a.user_id=p.user_id where p.business_id is null) then
    insert into public.ag_notes(kind,title,body,url) values ('lead','Piden una demostración',left(new.name||', de '||new.shop||case when new.note<>'' then ' ('||new.note||')' else '' end||'. Toca para escribirle por WhatsApp.',200),'/?aviso=1#panel-plataforma'); end if;
  return null;
exception when others then raise warning 'aviso: %', sqlerrm; return null; end $$;
revoke all on function public.ag__push_lead() from public, anon, authenticated;
create trigger ag_push_lead_new after insert on public.ag_leads for each row execute function public.ag__push_lead();

create or replace function public.ag__push_put(p_biz uuid, p_user uuid, p_customer uuid, p_endpoint text, p_p256dh text, p_auth text, p_promo boolean) returns uuid language plpgsql security definer set search_path='' as $$
declare i uuid; begin
  update public.ag_push set user_id=p_user, customer_id=p_customer, p256dh=p_p256dh, auth=p_auth, promo=p_promo where endpoint=p_endpoint and business_id is not distinct from p_biz and (user_id is null)=(p_user is null);
  if found then return null; end if;
  insert into public.ag_push(business_id,user_id,customer_id,endpoint,p256dh,auth,promo) values (p_biz,p_user,p_customer,p_endpoint,p_p256dh,p_auth,p_promo) on conflict do nothing returning id into i; return i;
exception when check_violation then raise exception 'Este navegador no permite notificaciones. Prueba con Chrome o Safari.'; end $$;

-- El dueño activa de una vez todas sus barberías; quien administra la plataforma, además, los avisos de interesados
create or replace function public.ag_push_staff(p_endpoint text, p_p256dh text, p_auth text) returns int language plpgsql security definer set search_path='' as $$
declare m record; i uuid; n int := 0; first uuid; fb uuid; boss boolean := exists (select 1 from public.ag_platform where user_id=(select auth.uid())); begin
  for m in select business_id from public.ag_members where user_id=(select auth.uid()) and role='owner' limit 200 loop
    i := public.ag__push_put(m.business_id,(select auth.uid()),null,p_endpoint,p_p256dh,p_auth,false); n := n+1; if i is not null and first is null then first := i; fb := m.business_id; end if; end loop;
  if n=0 and not boss then raise exception 'Solo el dueño recibe estas notificaciones.'; end if;
  if first is not null and n = (select count(*) from public.ag_push where endpoint=p_endpoint and user_id is not null and business_id is not null and created_at > now()-interval '10 seconds') then
    insert into public.ag_notes(business_id,kind,push_id,title,body,url) select id,'staff',first,'Notificaciones activadas','Te avisaremos de nuevas horas, clientes y pagos.','/?b='||slug||'&aviso=1#panel-agenda' from public.ag_businesses where id=fb; end if;
  if boss then
    i := public.ag__push_put(null,(select auth.uid()),null,p_endpoint,p_p256dh,p_auth,false);
    if i is not null and n=0 then insert into public.ag_notes(kind,push_id,title,body,url) values ('lead',i,'Notificaciones activadas','Te avisaremos cuando alguien pida una demostración.','/?aviso=1#panel-plataforma'); end if;
  else delete from public.ag_push where endpoint=p_endpoint and business_id is null; end if;   -- el celular pasó a otra cuenta
  return n; end $$;

create or replace function public.ag_push_off(p_endpoint text, p_slug text default null) returns void language sql security definer set search_path='' as $$
  delete from public.ag_push p where p.endpoint=p_endpoint and case when p_slug is null then p.user_id is not null else p.customer_id is not null and p.business_id=(select id from public.ag_businesses where slug=lower(p_slug)) end $$;

create or replace function public.ag_push_claim() returns jsonb language sql volatile security definer set search_path='' as $$
  with n as (update public.ag_notes set sent_at=now() where id in (select id from public.ag_notes where sent_at is null and created_at > now()-interval '1 hour' order by id limit 50 for update skip locked) returning *)
  select jsonb_build_object('n',(select count(*) from n),'items',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'endpoint',p.endpoint,'p256dh',p.p256dh,'auth',p.auth,'kind',n.kind,'title',n.title,
      'body',n.body,'url',n.url,'tag',n.id::text,'shop',b.name,'icon',case when b.icon_v<>'' then '/app/'||b.slug||'/'||b.icon_v||'.png' else '/img/icon-192.png' end))
    from n left join public.ag_businesses b on b.id=n.business_id join public.ag_push p on p.business_id is not distinct from n.business_id and (n.push_id is null or n.push_id=p.id) and case n.kind
      when 'lead' then exists (select 1 from public.ag_platform a where a.user_id=p.user_id)
      when 'staff' then p.user_id is not null and exists (select 1 from public.ag_members m where m.business_id=p.business_id and m.user_id=p.user_id and m.role='owner')
      when 'promo' then p.customer_id=n.customer_id and p.promo else p.customer_id=n.customer_id end),'[]')) $$;

-- Los celulares donde el administrador ya activó las notificaciones quedan listos sin hacer nada
insert into public.ag_push(user_id,endpoint,p256dh,auth) select distinct on (p.endpoint) p.user_id,p.endpoint,p.p256dh,p.auth
  from public.ag_push p join public.ag_platform a on a.user_id=p.user_id order by p.endpoint,p.created_at desc;
