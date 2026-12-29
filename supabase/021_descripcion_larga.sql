-- Descripciones de servicios de hasta 400 letras (antes 140)
alter table public.ag_services drop constraint ag_services_description_check;
alter table public.ag_services add constraint ag_services_description_check check (length(description) <= 400);
