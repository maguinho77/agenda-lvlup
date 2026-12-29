-- Corre después de pruebas.sql, en la misma base (usa sus negocios 'el-filo' y 'casa-varios')
\set ON_ERROR_STOP 1
set client_min_messages=notice;
create function pg_temp.fails(q text, frag text) returns void language plpgsql as $$ begin execute q; raise exception 'NOFALLO: %',q;
 exception when others then if sqlerrm like 'NOFALLO%' or sqlerrm not like '%'||frag||'%' then raise exception 'MAL % => %',q,sqlerrm; end if; raise notice 'ok falla: %',left(sqlerrm,70); end $$;
create function pg_temp.ok(c boolean, n text) returns void language plpgsql as $$ begin if c is not true then raise exception 'MAL: %',n; end if; raise notice 'ok %',n; end $$;
create function pg_temp.como(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub',u,false) $$;
insert into auth.users(id) values ('00000000-0000-0000-0000-0000000000a1'),('00000000-0000-0000-0000-0000000000a2');
insert into ag_codes(code,kind) values ('CONF1','shop'),('CONF2','shop');
create temp table v(k text primary key, x text); grant all on v to public; create function pg_temp.g(q text) returns text language sql as $$ select x from v where k=q $$;
set role authenticated; select pg_temp.como('00000000-0000-0000-0000-0000000000a1'); insert into v select 'z',ag_use_code('CONF1','Confía','confia','Nico'); select pg_temp.como('00000000-0000-0000-0000-0000000000a2'); insert into v select 'o',ag_use_code('CONF2','Otro','otro-local','Leo');
reset role;
insert into v select 's',id::text from ag_services where business_id=pg_temp.g('z')::uuid order by sort limit 1; insert into v select 'b',id::text from ag_barbers where business_id=pg_temp.g('z')::uuid;
with c as (insert into ag_customers(business_id,name,phone,code) values (pg_temp.g('z')::uuid,'Ana Díaz','56911110000','XX-1') returning id)
 insert into ag_appointments(business_id,barber_id,service_id,customer_id,service_name,price,starts_at,ends_at,status,token) select pg_temp.g('z')::uuid,pg_temp.g('b')::uuid,pg_temp.g('s')::uuid,c.id,'Corte',10000,now()-x.d,now()-x.d+interval '30 min',x.st,x.tk from c,(values(interval '2 days','done','visita1'),(interval '3 days','done','visita2'),(interval '4 days','no_show','visita3'),(interval '200 days','done','visita4')) x(d,st,tk);
set role anon; select pg_temp.como('');
-- Reseñas
select pg_temp.fails($$select ag_review_save('visita3',5,'')$$,'cuando te hayan atendido'); select pg_temp.fails($$select ag_review_save('visita4',5,'')$$,'90 días'); select pg_temp.fails($$select ag_review_save('nada',5,'')$$,'No encontramos'); select pg_temp.fails($$select ag_review_save('visita1',6,'')$$,'1 a 5');
select pg_temp.ok(ag_shop('confia')->'rating'->>'n'='0' and ag_shop('confia')->'faq'='[]' and ag_shop('confia')->>'gift' is null,'un local nuevo no muestra nada inventado');
select ag_review_save('visita1',5,' Muy bueno '); select ag_review_save('visita2',2,'Esperé mucho'); select ag_review_save('visita1',4,'Muy bueno');
select pg_temp.ok(ag_shop('confia')->'rating'='{"n":2,"avg":3.0}' and ag_shop('confia')->'reviews'->0->>'name'='Ana D.','una reseña por visita, editable, con nombre e inicial'); select pg_temp.ok(ag_appt('visita1')->>'stars'='4' and ag_appt('visita3')->>'stars' is null,'la visita sabe si ya tiene reseña');
select pg_temp.fails($$select * from ag_reviews$$,'permission denied'); select pg_temp.fails($$select ag_review_hide(gen_random_uuid(),true)$$,'permission denied');
reset role; insert into v select 'r',id::text from ag_reviews where stars=2 and business_id=pg_temp.g('z')::uuid; set role authenticated; select pg_temp.como('00000000-0000-0000-0000-0000000000a2'); select pg_temp.fails($$select ag_review_hide(pg_temp.g('r')::uuid,true)$$,'No tienes acceso'); select pg_temp.fails($$select ag_reviews_list(pg_temp.g('z')::uuid)$$,'No tienes acceso');
select pg_temp.como('00000000-0000-0000-0000-0000000000a1'); select ag_review_reply(pg_temp.g('r')::uuid,'Lo sentimos'); select pg_temp.ok(ag_reviews_all('confia')::text like '%Lo sentimos%','la respuesta se publica');
select ag_review_hide(pg_temp.g('r')::uuid,true); select pg_temp.ok(ag_shop('confia')->'rating'->>'avg'='3.0' and ag_reviews_all('confia')::text not like '%Esperé%' and ag_reviews_list(pg_temp.g('z')::uuid)::text like '%Esperé%','ocultar quita el texto, no la nota');
-- Preguntas
select pg_temp.fails($$select ag_save_faq(pg_temp.g('o')::uuid,'[]')$$,'No tienes acceso'); select pg_temp.fails($$select ag_save_faq(pg_temp.g('z')::uuid,'[{"q":"¿Hay estacionamiento?","a":" "}]')$$,'Escribe la pregunta');
select ag_save_faq(pg_temp.g('z')::uuid,'[{"q":" ¿Uno? ","a":"Sí","x":1},{"q":"¿Dos?","a":"No"}]'); select pg_temp.ok(ag_shop('confia')->'faq'='[{"q":"¿Uno?","a":"Sí"},{"q":"¿Dos?","a":"No"}]','preguntas limpias y en orden');
-- Gift cards
set role anon; select pg_temp.fails($$select ag_gift_buy('confia',10000,'Ana','Luz','','912345678',true)$$,'no está vendiendo'); set role authenticated;
select pg_temp.fails($$select ag_save_gift(pg_temp.g('z')::uuid,true,'{500}',0)$$,'de 1 a 6 montos'); select pg_temp.fails($$select ag_save_gift(pg_temp.g('z')::uuid,true,'{}',0)$$,'de 1 a 6 montos'); select ag_save_gift(pg_temp.g('z')::uuid,true,'{20000,10000,10000}',12);
select pg_temp.ok(ag_shop('confia')->'gift'='{"amounts":[10000,20000],"months":12}','montos ordenados y sin repetir');
set role anon; select pg_temp.fails($$select ag_gift_buy('confia',15000,'Ana','Luz','','912345678',true)$$,'uno de los montos'); select pg_temp.fails($$select ag_gift_buy('confia',10000,'A','Luz','','912345678',true)$$,'quién la regala'); select pg_temp.fails($$select ag_gift_buy('confia',10000,'Ana','Luz','','912345678',false)$$,'aceptar');
insert into v select 'gt',ag_gift_buy('confia',10000,'Ana','Luz','Feliz día','912345678',true)->>'token';
select pg_temp.ok(ag_gift(pg_temp.g('gt'))->>'status'='pending' and ag_gift(pg_temp.g('gt'))->>'code' is null,'sin pagar no entrega el código'); select pg_temp.fails($$select ag_gifts_list(pg_temp.g('z')::uuid)$$,'permission denied'); select pg_temp.fails($$select * from ag_gifts$$,'permission denied');
reset role; insert into v select 'gi',id::text from ag_gifts where token=pg_temp.g('gt'); insert into v select 'gc',code from ag_gifts where token=pg_temp.g('gt'); select pg_temp.ok(pg_temp.g('gc') ~ '^G[A-HJKMNP-Z2-9]{9}$','código legible: '||pg_temp.g('gc'));
set role authenticated; select pg_temp.fails($$select ag_gift_find(pg_temp.g('z')::uuid,pg_temp.g('gc'))$$,'no está pagada'); select pg_temp.fails($$select ag_gift_use(pg_temp.g('gi')::uuid,1000)$$,'no se puede usar');
select pg_temp.como('00000000-0000-0000-0000-0000000000a2'); select pg_temp.fails($$select ag_gift_paid(pg_temp.g('gi')::uuid)$$,'No tienes acceso'); select pg_temp.fails($$select ag_gift_find(pg_temp.g('o')::uuid,pg_temp.g('gc'))$$,'No encontramos');
select pg_temp.como('00000000-0000-0000-0000-0000000000a1'); select ag_gift_paid(pg_temp.g('gi')::uuid); select pg_temp.fails($$select ag_gift_paid(pg_temp.g('gi')::uuid)$$,'ya no está pendiente');
select pg_temp.ok(ag_gift(pg_temp.g('gt'))->>'code'=pg_temp.g('gc') and (ag_gift(pg_temp.g('gt'))->>'expires')::date between current_date+360 and current_date+367,'pagada entrega el código y su vencimiento');
select pg_temp.ok(ag_gift_find(pg_temp.g('z')::uuid,lower(left(pg_temp.g('gc'),5)||'-'||substr(pg_temp.g('gc'),6)))->>'balance'='10000','el código se lee con guiones o minúsculas');
select pg_temp.ok(ag_gift_use(pg_temp.g('gi')::uuid,7000)->>'balance'='3000','descuenta y guarda el saldo'); select pg_temp.fails($$select ag_gift_use(pg_temp.g('gi')::uuid,3001)$$,'Solo le quedan $3.000'); select pg_temp.fails($$select ag_gift_use(pg_temp.g('gi')::uuid,-5)$$,'cuánto quieres'); select pg_temp.fails($$select ag_gift_void(pg_temp.g('gi')::uuid)$$,'no se puede anular');
select pg_temp.ok(ag_gift_undo(pg_temp.g('gi')::uuid)->>'balance'='10000','deshacer devuelve el saldo'); select pg_temp.fails($$select ag_gift_undo(pg_temp.g('gi')::uuid)$$,'No hay descuentos');
reset role; update ag_gifts set expires_on=current_date-2 where id=pg_temp.g('gi')::uuid; set role authenticated; select pg_temp.fails($$select ag_gift_use(pg_temp.g('gi')::uuid,1000)$$,'venció');
select ag_save_gift(pg_temp.g('z')::uuid,true,'{10000}',0); select pg_temp.ok(ag_gift_new(pg_temp.g('z')::uuid,25000,'Local','Eva','','')->>'expires' is null,'venta en el local, sin vencimiento'); select pg_temp.fails($$select ag_gift_new(pg_temp.g('z')::uuid,10,'Local','Eva','','')$$,'Revisa el monto');
-- Pago en línea de una gift card
select ag_save_gateway(pg_temp.g('z')::uuid,'mp',true,'APP_USR-123456789'); set role anon; select pg_temp.como(''); insert into v select 'g2',ag_gift_buy('confia',10000,'Ana','Sol','','912345678',true)->>'token';
reset role; set role service_role; insert into v select 'p',ag_pay_start(pg_temp.g('g2'),'mp',true,'https://agenda-lvlup.lvlcutz.workers.dev/')::text; select pg_temp.ok(j->>'amount'='10000' and j->>'title'='Gift card en Confía' and j->>'back' like '%?b=confia&pago=1#g-'||pg_temp.g('g2') and ag_pay_get((j->>'id')::uuid)->>'back'=j->>'back','el pago vuelve a la gift card') from (select pg_temp.g('p')::jsonb j) x;
select ag_pay_ref((pg_temp.g('p')::jsonb->>'id')::uuid,'ref'); select pg_temp.ok(jsonb_array_length(ag_pay_pending(pg_temp.g('g2')))=1,'se puede consultar el pago pendiente'); select pg_temp.fails($$select ag_pay_done((pg_temp.g('p')::jsonb->>'id')::uuid,'9',9999)$$,'no coincide');
select ag_pay_done((pg_temp.g('p')::jsonb->>'id')::uuid,'9',10000); select ag_pay_done((pg_temp.g('p')::jsonb->>'id')::uuid,'9',10000); select pg_temp.fails($$select ag_pay_start(pg_temp.g('g2'),'mp',true,'https://agenda-lvlup.lvlcutz.workers.dev/')$$,'ya no está pendiente');
reset role; select pg_temp.ok(ag_gift(pg_temp.g('g2'))->>'status'='active' and ag_gift(pg_temp.g('g2'))->>'balance'='10000','pagada en línea queda activa una sola vez');
select pg_temp.ok((select count(*) from ag_payments where (appointment_id is null)=(gift_id is null))=0,'cada pago es de una reserva o de una gift card'); set role authenticated; select pg_temp.fails($$select ag__gift_on(gen_random_uuid())$$,'permission denied'); reset role;
