-- Los avisos del administrador abren su propia app (/admin), en la sección que corresponde
do $$ declare f text; begin
  foreach f in array array['public.ag__push_lead()','public.ag_push_staff(text,text,text)','public.ag_sale_done(uuid,text,numeric,text,integer)'] loop
    execute replace(pg_get_functiondef(f::regprocedure),'/?aviso=1#panel-plataforma',case when f like '%sale%' then '/admin#ventas' else '/admin#interesados' end); end loop; end $$;
