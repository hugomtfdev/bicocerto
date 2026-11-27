begin;

alter table public.workers
  add column if not exists divulgar_ligacao boolean not null default false,
  add column if not exists divulgar_whatsapp boolean not null default false;

commit;
