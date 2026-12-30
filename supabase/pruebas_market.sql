-- Corre después de pruebas_confianza.sql, en la misma base
\set ON_ERROR_STOP 1
set client_min_messages=notice;
create function pg_temp.fails(q text, frag text) returns void language plpgsql as $$ begin execute q; raise exception 'NOFALLO: %',q;
 exception when others then if sqlerrm like 'NOFALLO%' or sqlerrm not like '%'||frag||'%' then raise exception 'MAL % => %',q,sqlerrm; end if; raise notice 'ok falla: %',left(sqlerrm,70); end $$;
create function pg_temp.ok(c boolean, n text) returns void language plpgsql as $$ begin if c is not true then raise exception 'MAL: %',n; end if; raise notice 'ok %',n; end $$;
create function pg_temp.como(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub',u,false) $$;
create temp table v(k text primary key, x text); grant all on v to public; create function pg_temp.g(q text) returns text language sql as $$ select x from v where k=q $$;
insert into v select 'z',id::text from ag_businesses where slug='confia'; insert into v select 'o',id::text from ag_businesses where slug='otro-local';
delete from ag_services where business_id=pg_temp.g('o')::uuid;
set role anon; select pg_temp.como(''); select pg_temp.ok(ag_market()='[]','nadie aparece sin pedirlo'); select pg_temp.fails($$select ag_save_market(pg_temp.g('z')::uuid,true,'Ñuñoa')$$,'permission denied');
set role authenticated; select pg_temp.como('00000000-0000-0000-0000-0000000000a2');
select pg_temp.fails($$select ag_save_market(pg_temp.g('z')::uuid,true,'Ñuñoa')$$,'No tienes acceso'); select pg_temp.fails($$select ag_save_market(pg_temp.g('o')::uuid,true,'Ñuñoa')$$,'al menos un servicio');
select pg_temp.como('00000000-0000-0000-0000-0000000000a1'); select pg_temp.fails($$select ag_save_market(pg_temp.g('z')::uuid,true,' ')$$,'Escribe tu comuna'); select pg_temp.fails($$select ag_save_market(pg_temp.g('z')::uuid,true,'<b>x</b>')$$,'solo el nombre');
select ag_save_market(pg_temp.g('z')::uuid,true,'  Viña   del Mar '); select pg_temp.ok(ag_panel(pg_temp.g('z')::uuid)->>'comuna'='Viña del Mar','comuna limpia en el panel');
set role anon; select pg_temp.como(''); select pg_temp.ok(jsonb_array_length(ag_market())=1 and ag_market()->0->>'slug'='confia' and jsonb_array_length(ag_market()->0->'services')>0,'aparece con sus servicios');
select pg_temp.ok(not (ag_market()->0) ?| array['id','address','phone','logo','pay_info','created_at'],'no entrega dirección, teléfono ni datos de pago');
reset role; update ag_businesses set active=false where slug='confia'; select pg_temp.ok(ag_market()='[]','un local pausado no aparece'); update ag_businesses set active=true where slug='confia';
set role authenticated; select pg_temp.como('00000000-0000-0000-0000-0000000000a1'); select ag_save_market(pg_temp.g('z')::uuid,false,'Viña del Mar'); select pg_temp.ok(ag_market()='[]','se puede salir cuando quiera');
