# DER — BicoCerto

Modelo de dados implementado (RF01 a RF05). 6 tabelas.

## Entidades e relacionamentos

```
auth.users (Supabase Auth)
     │ 1
     ├──────────────< workers      (1 usuário pode ser 1 trabalhador)
     └──────────────< contractors  (1 usuário pode ser 1 contratante)

workers         (1) ──────< worker_services   (N)   um trabalhador oferece vários serviços
contractors     (1) ──────< service_requests  (N)   um contratante envia várias propostas
workers         (1) ──────< service_requests  (N)   um trabalhador recebe várias propostas
worker_services (1) ──────< service_requests  (N)   a proposta pode citar um serviço (opcional)
service_requests(1) ──────< messages          (N)   cada solicitação tem sua conversa
service_requests(1) ────── reviews        (0..1)    cada solicitação tem no máximo 1 avaliação
```

Cada usuário do Supabase Auth corresponde a uma linha em `workers` ou em
`contractors`, nunca as duas — decidido no cadastro (RF01).

## Tabelas

**workers** (perfil de trabalhador)

| coluna | tipo | observação |
|---|---|---|
| id | uuid | PK, igual ao id em `auth.users` |
| nome | text | |
| email | text | |
| telefone | text | Privado. |
| prefere_whatsapp | boolean | Preferência opcional no perfil, padrão falso |
| cidade | text | |
| categorias | text[] | ex.: `{manutencao_residencial}` |
| bio | text | opcional |
| criado_em | timestamptz | |

**contractors** (perfil de contratante)

| coluna | tipo | observação |
|---|---|---|
| id | uuid | PK, igual ao id em `auth.users` |
| nome | text | |
| email | text | |
| telefone | text | |
| cidade | text | |
| criado_em | timestamptz | |

**worker_services** (serviços que o trabalhador oferece)

| coluna | tipo | observação |
|---|---|---|
| id | uuid | PK |
| trabalhador_id | uuid | FK → workers.id |
| categoria | text | `manutencao_residencial` ou `servicos_domesticos` |
| subcategoria | text | ex.: `eletrica` |
| titulo | text | ex.: "Troca de chuveiro" |
| descricao | text | opcional |
| criado_em | timestamptz | |

**service_requests** (proposta do contratante para um trabalhador — RF02 + RF03)

| coluna | tipo | observação |
|---|---|---|
| id | uuid | PK |
| contratante_id | uuid | FK → contractors.id |
| trabalhador_id | uuid | FK → workers.id, trabalhador que recebeu a proposta |
| servico_id | uuid | FK → worker_services.id, `null` quando a descrição é livre |
| categoria | text | `manutencao_residencial` ou `servicos_domesticos` |
| subcategoria | text | ex.: `eletrica`, `faxina` |
| descricao | text | |
| status | text | `pendente` → `aceito` → `em_andamento` → `concluido` (ou `recusado` / `cancelado`) |
| criado_em | timestamptz | |
| atualizado_em | timestamptz | atualizado a cada mudança de status |

**messages** (chat da solicitação — RF04)

| coluna | tipo | observação |
|---|---|---|
| id | uuid | PK |
| solicitacao_id | uuid | FK → service_requests.id |
| autor_id | uuid | FK → auth.users.id (trabalhador ou contratante) |
| texto | text | |
| criado_em | timestamptz | |

**reviews** (avaliação do atendimento — RF05)

| coluna | tipo | observação |
|---|---|---|
| id | uuid | PK |
| solicitacao_id | uuid | FK → service_requests.id, única |
| trabalhador_id | uuid | FK → workers.id (avaliado) |
| contratante_id | uuid | FK → contractors.id (avaliador) |
| nota | int | de 1 a 5 |
| comentario | text | opcional |
| criado_em | timestamptz | |

## Esquema inicial

Após o script inicial, aplique a [migração da preferência por WhatsApp](../backend/migrations/20261128_preferencia_whatsapp.sql). A migração também atende uma base que já contém as seis tabelas abaixo.

Executado no SQL Editor do Supabase (Project → SQL Editor → New query).

```sql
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

-- Allow the backend to use the base tables when automatic Data API grants are disabled.
grant select, insert, update, delete on table public.workers, public.contractors,
  public.worker_services, public.service_requests, public.messages, public.reviews to service_role;
```

## Worker form extension

The [worker form migration](../backend/migrations/20261129_worker_profile_forms.sql) adds `service_neighborhoods` and `profile_revision` to `workers`. It adds `worker_form_drafts` and `worker_media`, both keyed to the owner's `auth.users` account. Draft and media records have row-level security. The API returns signed photo URLs only after applying the draft or public-profile authorization rules. See the [setup and rollback guide](worker-profile-forms.md).

## Open service request extension

The [open request migration](../backend/migrations/20261129_service_posts.sql) extends `service_requests` with a request kind, open post status values, presentation fields, area, schedule and revision. The related tables hold proposals, explicitly shared contact information, media metadata, reports and rate-limit counters. See [the service post guide](service-posts.md).
