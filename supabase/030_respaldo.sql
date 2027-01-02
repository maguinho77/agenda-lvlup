-- Respaldo para quien administra la plataforma. Sin contraseñas, claves de pago, códigos de activación ni llaves de acceso (token)
create function public.ag_admin_backup() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare t text; j jsonb; r jsonb := '{}'; begin perform public.ag__admin();
  foreach t in array array['ag_businesses','ag_covers','ag_icons','ag_barbers','ag_hours','ag_blocks','ag_services','ag_works','ag_customers','ag_appointments','ag_card_events','ag_waitlist','ag_reviews','ag_gifts','ag_gift_uses','ag_payments','ag_plans','ag_orders','ag_trials','ag_hand_sales','ag_leads'] loop
    execute format('select coalesce(jsonb_agg(to_jsonb(x) - ''token''%s),''[]'') from public.%I x', case when t in ('ag_orders','ag_trials') then ' - ''code''' else '' end, t) into j;
    r := r || jsonb_build_object(t,j);
  end loop;
  select coalesce(jsonb_agg(to_jsonb(m) || jsonb_build_object('email',u.email)),'[]') into j from public.ag_members m left join auth.users u on u.id=m.user_id;
  return jsonb_build_object('app','Level App','version',1,'at',now(),'data',r || jsonb_build_object('ag_members',j)); end $$;
revoke all on function public.ag_admin_backup() from public, anon, authenticated; grant execute on function public.ag_admin_backup() to authenticated;
