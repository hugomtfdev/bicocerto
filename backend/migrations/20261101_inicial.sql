begin;

create table workers (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null,
  email text not null,
  telefone text not null,
  cidade text not null default 'Morro Agudo - SP',
  categorias text[] not null,
  bio text,
  criado_em timestamptz not null default now()
);

create table contractors (
  id uuid primary key references auth.users (id) on delete cascade,
  nome text not null,
  email text not null,
  telefone text not null,
  cidade text not null default 'Morro Agudo - SP',
  criado_em timestamptz not null default now()
);

create table worker_services (
  id uuid primary key default gen_random_uuid(),
  trabalhador_id uuid not null references workers (id) on delete cascade,
  categoria text not null check (categoria in ('manutencao_residencial', 'servicos_domesticos')),
  subcategoria text not null,
  titulo text not null,
  descricao text,
  criado_em timestamptz not null default now()
);

create table service_requests (
  id uuid primary key default gen_random_uuid(),
  contratante_id uuid not null references contractors (id) on delete cascade,
  trabalhador_id uuid references workers (id) on delete set null,
  servico_id uuid references worker_services (id) on delete set null,
  categoria text not null check (categoria in ('manutencao_residencial', 'servicos_domesticos')),
  subcategoria text not null,
  descricao text not null,
  status text not null default 'pendente'
    check (status in ('pendente', 'aceito', 'recusado', 'em_andamento', 'concluido', 'cancelado')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table messages (
  id uuid primary key default gen_random_uuid(),
  solicitacao_id uuid not null references service_requests (id) on delete cascade,
  autor_id uuid not null references auth.users (id) on delete cascade,
  texto text not null,
  criado_em timestamptz not null default now()
);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  solicitacao_id uuid not null unique references service_requests (id) on delete cascade,
  trabalhador_id uuid not null references workers (id) on delete cascade,
  contratante_id uuid not null references contractors (id) on delete cascade,
  nota int not null check (nota between 1 and 5),
  comentario text,
  criado_em timestamptz not null default now()
);

-- RLS ativado sem policies: bloqueia acesso via anon key, permitindo
-- apenas o backend (service_role key) ler/escrever nessas tabelas.
alter table workers enable row level security;
alter table contractors enable row level security;
alter table worker_services enable row level security;
alter table service_requests enable row level security;
alter table messages enable row level security;
alter table reviews enable row level security;
commit;
