-- Recuperar el acceso de un cliente: solo quien administra la plataforma, y nunca para la cuenta de otro administrador
create function public.ag_owner_access(p_biz uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid; m text; f text; begin
  if not exists(select 1 from public.ag_platform where user_id=(select auth.uid())) then raise exception 'Solo para administradores.' using errcode='42501'; end if;
  select user_id into u from public.ag_members where business_id=p_biz and role='owner' order by user_id limit 1;
  if u is null then raise exception 'Ese local no tiene dueño con cuenta.'; end if;
  if exists(select 1 from public.ag_platform where user_id=u) then raise exception 'Ese local es tuyo. Cambia tu contraseña desde tu panel.'; end if;
  select email into m from auth.users where id=u; if m is null then raise exception 'Ese local no tiene dueño con cuenta.'; end if;
  f := coalesce((select phone from public.ag_trials where business_id=p_biz order by created_at desc limit 1),(select o.phone from public.ag_orders o join public.ag_codes c on c.code=o.code where c.business_id=p_biz and o.status='paid' order by o.created_at desc limit 1),'');
  return jsonb_build_object('email',m,'phone',f); end $$;
revoke all on function public.ag_owner_access(uuid) from public, anon, authenticated; grant execute on function public.ag_owner_access(uuid) to authenticated;
