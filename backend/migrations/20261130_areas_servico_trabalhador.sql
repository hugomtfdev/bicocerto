begin;

alter table public.workers
  add column if not exists subcategorias text[] not null default '{}';

-- Perfis antigos: aproveita as áreas já publicadas no cardápio de serviços.
update public.workers w
set subcategorias = coalesce((
  select array_agg(distinct s.subcategoria order by s.subcategoria)
  from public.worker_services s
  where s.trabalhador_id = w.id
), '{}')
where cardinality(w.subcategorias) = 0;

commit;
