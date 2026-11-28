begin;

alter table public.workers
  add column if not exists prefere_whatsapp boolean not null default false;

commit;
