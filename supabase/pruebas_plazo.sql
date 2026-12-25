-- Plazo del abono (013_plazo_abono.sql). Ejecutar solo en una base local vacía, igual que pruebas.sql pero en otra base
\set ON_ERROR_STOP 1
set client_min_messages=notice;
create function pg_temp.ok(c boolean, n text) returns void language plpgsql as $$ begin if c is not true then raise exception 'MAL: %',n; end if; raise notice 'ok %',n; end $$;
create temp table v(k text primary key, x text);
create function pg_temp.g(q text) returns text language sql as $$ select x from v where k=q $$;
create function pg_temp.a(q text) returns public.ag_appointments language sql as $$ select a from public.ag_appointments a where token=pg_temp.g(q) $$;
-- plpgsql y no sql: así consulta de nuevo y ve lo que cambió en la misma sentencia
create function pg_temp.libre(m int) returns boolean language plpgsql as $$ begin return ag_slots('plazo',pg_temp.g('s')::uuid,pg_temp.g('b')::uuid,pg_temp.g('d')::date) @> to_jsonb(m); end $$;
create function pg_temp.toma(q text, m int, fono text) returns void language sql as $$ insert into v select q, ag_book('plazo',pg_temp.g('s')::uuid,pg_temp.g('b')::uuid,pg_temp.g('d')::date,m,'Cliente '||q,fono,'',true)->>'token' $$;
create function pg_temp.vence(q text) returns void language sql as $$ update public.ag_appointments set pay_by=now()-interval '1 minute' where token=pg_temp.g(q) $$;
create function pg_temp.paga(q text) returns void language plpgsql as $$ begin perform ag_pay_done((select id from ag_payments where appointment_id=(pg_temp.a(q)).id and status='pending' order by created_at desc limit 1),'77',3000); end $$;
create function pg_temp.inicia(q text, hace interval) returns void language plpgsql as $$ declare i uuid; begin
  i := (ag_pay_start(pg_temp.g(q),'mp',false,'https://agenda-lvlup.lvlcutz.workers.dev/')->>'id')::uuid; update ag_payments set created_at=now()-hace where id=i; end $$;
create function pg_temp.u() returns text language sql as $$ select coalesce(string_agg(kind||'|'||title||'|'||body,E'\n' order by id),'') from public.ag_notes where sent_at is null $$;
create function pg_temp.z() returns void language sql as $$ update public.ag_notes set sent_at=now() where sent_at is null $$;

insert into auth.users(id) values ('00000000-0000-0000-0000-0000000000a1');
insert into ag_codes(code,kind) values ('PLAZO','shop'); select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000a1',false);
insert into v select 'z',ag_use_code('PLAZO','Plazo','plazo','Nico')::text;
insert into v select 's',id::text from ag_services where business_id=pg_temp.g('z')::uuid order by sort limit 1; insert into v select 'b',id::text from ag_barbers where business_id=pg_temp.g('z')::uuid;
insert into v values ('d',((now() at time zone 'America/Santiago')::date + (8-extract(dow from (now() at time zone 'America/Santiago')))::int + 7)::text);
update ag_businesses set deposit=3000 where id=pg_temp.g('z')::uuid; select ag_save_gateway(pg_temp.g('z')::uuid,'mp',true,'APP_USR-clave-prueba');

-- Apagado al inicio: sin plazo y nada se libera
select pg_temp.toma('off',1080,'911119999'); select pg_temp.ok((pg_temp.a('off')).pay_by is null and (pg_temp.a('off')).deposit=3000 and ag__release()=0,'apagado: con abono pendiente no hay plazo');
select ag_save_hold(pg_temp.g('z')::uuid,true); update ag_businesses set deposit=0 where id=pg_temp.g('z')::uuid; select pg_temp.toma('loc',1140,'911119998');
select pg_temp.ok((pg_temp.a('loc')).pay_by is null,'encendido: quien paga en el local no tiene plazo'); update ag_businesses set deposit=3000 where id=pg_temp.g('z')::uuid;
select pg_temp.toma('ap',1020,'911119997'); select pg_temp.ok((pg_temp.a('ap')).pay_by is not null,'encendido: con pago exigido hay plazo'); select ag_save_hold(pg_temp.g('z')::uuid,false); select pg_temp.ok((pg_temp.a('ap')).pay_by is null,'al apagarlo se quita el plazo');
select ag_save_hold(pg_temp.g('z')::uuid,true); update ag_appointments set status='cancelled' where business_id=pg_temp.g('z')::uuid; select pg_temp.z();

-- Plazo
select pg_temp.toma('a',600,'911110001');
select pg_temp.ok(abs(extract(epoch from (pg_temp.a('a')).pay_by-(pg_temp.a('a')).created_at)-3600)<1,'solo en línea: 60 minutos');
update ag_businesses set pay_info='Banco X 123' where id=pg_temp.g('z')::uuid; select pg_temp.toma('t',630,'911110002');
select pg_temp.ok(abs(extract(epoch from (pg_temp.a('t')).pay_by-(pg_temp.a('t')).created_at)-86400)<1,'con transferencia: 24 horas');
update ag_businesses set pay_info='' where id=pg_temp.g('z')::uuid;
insert into ag_appointments(business_id,barber_id,service_id,customer_id,service_name,price,starts_at,ends_at,token)
  select business_id,barber_id,service_id,customer_id,service_name,price,now()+x.i,now()+x.i+interval '5 minutes',x.k from ag_appointments a, (values ('pronto100',interval '100 minutes'),('pronto40',interval '40 minutes')) x(k,i) where a.token=pg_temp.g('a');
select pg_temp.ok(abs(extract(epoch from (select pay_by from ag_appointments where token='pronto100')-now())-2400)<5,'hora cercana: vence 1 hora antes'); select pg_temp.ok(abs(extract(epoch from (select pay_by from ag_appointments where token='pronto40')-now())-1800)<5,'nunca menos de 30 minutos para pagar');
delete from ag_appointments where token like 'pronto%';
select pg_temp.ok(ag_appt(pg_temp.g('a'))->>'pay_by' ~ ' a las \d\d:\d\d$' and not (ag_appt(pg_temp.g('a'))->>'released')::boolean,'quien reservó ve el plazo');
insert into v select 'pn',ag_staff_book(pg_temp.g('z')::uuid,pg_temp.g('b')::uuid,pg_temp.g('s')::uuid,pg_temp.g('d')::date,1140,'Del panel','911110009')->>'token';
select pg_temp.ok((pg_temp.a('pn')).pay_by is null,'la hora que agenda el equipo no tiene plazo');

-- Liberación
insert into ag_push(business_id,customer_id,endpoint,p256dh,auth) select pg_temp.g('z')::uuid,(pg_temp.a('a')).customer_id,'https://fcm.googleapis.com/a',repeat('A',87),repeat('a',22);
insert into ag_push(business_id,user_id,endpoint,p256dh,auth) values (pg_temp.g('z')::uuid,'00000000-0000-0000-0000-0000000000a1','https://fcm.googleapis.com/d',repeat('A',87),repeat('a',22)); select pg_temp.z();
select pg_temp.ok(ag__release()=0 and not pg_temp.libre(600),'dentro del plazo no se libera');
select pg_temp.vence('a'); select pg_temp.ok(ag__release()=1 and pg_temp.libre(600),'vencido el plazo la hora vuelve a estar disponible');
select pg_temp.ok((pg_temp.a('a')).status='cancelled' and (ag_appt(pg_temp.g('a'))->>'released')::boolean and ag_appt(pg_temp.g('a'))->>'pay_by' is null,'queda marcada como liberada');
select pg_temp.ok(pg_temp.u() like '%client|Tu hora se liberó|%' and pg_temp.u() like '%staff|Hora liberada sin abono|Cliente a %','avisa a los dos: '||replace(pg_temp.u(),E'\n',' // ')); select pg_temp.z();
select pg_temp.ok(ag__release()=0 and pg_temp.u()='','no se repite');
update ag_appointments set pay_by=null where token=pg_temp.g('t'); select pg_temp.ok(ag__release()=0 and (pg_temp.a('t')).status='confirmed','una reserva anterior, sin plazo, no se toca');
select pg_temp.toma('p',660,'911110003'); select ag_paid((pg_temp.a('p')).id,true); select pg_temp.ok((pg_temp.a('p')).pay_by is null,'pagar quita el plazo'); select ag_paid((pg_temp.a('p')).id,false); select pg_temp.ok(ag__release()=0,'quitar la marca de pago no libera la hora de golpe');
select pg_temp.toma('e',690,'911110004'); update ag_appointments set starts_at=now()-interval '10 minutes',ends_at=now()+interval '20 minutes',pay_by=now()-interval '1 minute' where token=pg_temp.g('e'); select pg_temp.ok(ag__release()=0,'una hora que ya empezó no se libera');
delete from ag_appointments where token=pg_temp.g('e');

-- Pago en curso
select pg_temp.toma('c',720,'911110005'); select pg_temp.inicia('c','5 minutes'); select pg_temp.vence('c'); select pg_temp.ok(ag__release()=0,'un pago en curso tiene 10 minutos para terminar');
update ag_payments set created_at=now()-interval '11 minutes' where appointment_id=(pg_temp.a('c')).id; select pg_temp.ok(ag__release()=1,'pasados los 10 minutos se libera');

-- Pago tardío, hora libre
insert into ag_push(business_id,customer_id,endpoint,p256dh,auth) select pg_temp.g('z')::uuid,(pg_temp.a('c')).customer_id,'https://fcm.googleapis.com/c',repeat('A',87),repeat('a',22); select pg_temp.z();
select pg_temp.paga('c'); select pg_temp.ok((pg_temp.a('c')).status='confirmed' and (pg_temp.a('c')).paid_amount=3000 and (pg_temp.a('c')).released_at is null and not pg_temp.libre(720),'pago tardío con la hora libre: la recupera');
select pg_temp.ok(pg_temp.u() like '%Pago recibido, hora confirmada%' and pg_temp.u() like '%staff|Pago recibido: $3.000%' and pg_temp.u() not like '%sin hora%','avisa que quedó confirmada'); select pg_temp.z(); select pg_temp.ok(ag__release()=0,'recuperada, no se vuelve a liberar');

-- Pago tardío, hora tomada por otra persona
select pg_temp.toma('x',780,'911110006'); select pg_temp.inicia('x','20 minutes'); select pg_temp.vence('x'); select pg_temp.ok(ag__release()=1,'x liberada'); select pg_temp.toma('y',780,'911110007');
insert into ag_push(business_id,customer_id,endpoint,p256dh,auth) select pg_temp.g('z')::uuid,(pg_temp.a('x')).customer_id,'https://fcm.googleapis.com/x',repeat('A',87),repeat('a',22); select pg_temp.z();
select pg_temp.paga('x'); select pg_temp.ok((pg_temp.a('x')).status='cancelled' and (pg_temp.a('x')).paid_amount=3000 and (pg_temp.a('y')).status='confirmed','pago tardío con la hora tomada: no se la quita a nadie y el pago queda registrado');
select pg_temp.ok(pg_temp.u() like '%client|Tu pago llegó, pero la hora ya no estaba|%' and pg_temp.u() like '%staff|Pago sin hora: $3.000|%devuelve el pago.%' and pg_temp.u() not like '%hora confirmada%','avisa a los dos: '||replace(pg_temp.u(),E'\n',' // ')); select pg_temp.z();
select pg_temp.ok((select (x->>'released')::boolean from jsonb_array_elements(ag_agenda(pg_temp.g('z')::uuid,pg_temp.g('d')::date,pg_temp.g('d')::date)->'appts') x where x->>'token'=pg_temp.g('x')),'el equipo la ve como liberada');

-- Pago tardío con el horario bloqueado después
select pg_temp.toma('k',840,'911110008'); select pg_temp.inicia('k','20 minutes'); select pg_temp.vence('k'); select ag__release(); select ag_block(pg_temp.g('z')::uuid,null,pg_temp.g('d')::date,840,pg_temp.g('d')::date,870,'Almuerzo');
select pg_temp.paga('k'); select pg_temp.ok((pg_temp.a('k')).status='cancelled','un bloqueo posterior también impide recuperarla');
-- Cancelada por el cliente y pagada después
select pg_temp.toma('q',900,'911110010'); select pg_temp.inicia('q','1 minute'); select ag_cancel(pg_temp.g('q')); select pg_temp.paga('q'); select pg_temp.ok((pg_temp.a('q')).status='cancelled','si la canceló el cliente, pagar no la revive');
-- El equipo recupera la hora
select ag_status((pg_temp.a('a')).id,'confirmed'); select pg_temp.ok(ag__release()=0 and (pg_temp.a('a')).status='confirmed','si el equipo la recupera, no se vuelve a liberar');
select pg_temp.ok(not has_function_privilege('anon','ag__release()','execute') and not has_function_privilege('authenticated','ag__release()','execute') and has_function_privilege('anon','ag_appt(text)','execute') and not has_function_privilege('anon','ag_agenda(uuid,date,date)','execute') and not has_function_privilege('authenticated','ag_pay_done(uuid,text,numeric)','execute'),'permisos');
select pg_temp.ok((select count(*)=1 from cron.job where jobname='ag-liberar'),'queda programada cada minuto');
