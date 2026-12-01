begin;

-- Garante que eventos UPDATE incluam todas as colunas no WAL para filtros e RLS do Realtime.
alter table public.service_requests replica identity full;
alter table public.messages replica identity full;

-- Habilita Supabase Realtime para pedidos e mensagens de forma idempotente.
-- A checagem em pg_publication garante compatibilidade com ambientes locais (ex.: PGlite).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'service_requests'
    ) then
      alter publication supabase_realtime add table public.service_requests;
    end if;

    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'messages'
    ) then
      alter publication supabase_realtime add table public.messages;
    end if;
  end if;
end $$;

-- Índices para acelerar listagem de pedidos (morador e trabalhador) e histórico do chat.
create index if not exists idx_service_requests_contratante_criado
  on public.service_requests (contratante_id, criado_em desc);

create index if not exists idx_service_requests_trabalhador_criado
  on public.service_requests (trabalhador_id, criado_em desc);

create index if not exists idx_messages_solicitacao_criado
  on public.messages (solicitacao_id, criado_em asc);

commit;
