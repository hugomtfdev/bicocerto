begin;

-- Cada canal guarda o valor e a autorização de publicação juntos. NULL indica
-- que o canal nunca foi configurado. Um valor removido fica registrado como vazio.
alter table public.workers
  add column if not exists contato_telefone jsonb,
  add column if not exists contato_whatsapp jsonb,
  add column if not exists contato_instagram jsonb,
  add column if not exists contato_facebook jsonb;

commit;
