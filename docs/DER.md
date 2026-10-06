# DER — BicoCerto

Modelo de dados implementado (RF01, RF02, RF03). 3 tabelas, relação simples.

## Entidades e relacionamentos

```
auth.users (Supabase Auth)
     │ 1
     ├──────────────< workers      (1 usuário pode ser 1 trabalhador)
     └──────────────< contractors  (1 usuário pode ser 1 contratante)

contractors (1) ──────< service_requests (N)   um contratante cria várias solicitações
workers     (1) ──────< service_requests (N)   um trabalhador atende várias solicitações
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
| telefone | text | |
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

**service_requests** (RF02 + RF03)

| coluna | tipo | observação |
|---|---|---|
| id | uuid | PK |
| contratante_id | uuid | FK → contractors.id |
| trabalhador_id | uuid | FK → workers.id, `null` até alguém aceitar |
| categoria | text | `manutencao_residencial` ou `servicos_domesticos` |
| subcategoria | text | ex.: `eletrica`, `faxina` |
| descricao | text | |
| status | text | `pendente` → `aceito` → `em_andamento` → `concluido` (ou `cancelado`) |
| criado_em | timestamptz | |
| atualizado_em | timestamptz | atualizado a cada mudança de status |

## Script SQL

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

create table service_requests (
  id uuid primary key default gen_random_uuid(),
  contratante_id uuid not null references contractors (id) on delete cascade,
  trabalhador_id uuid references workers (id) on delete set null,
  categoria text not null check (categoria in ('manutencao_residencial', 'servicos_domesticos')),
  subcategoria text not null,
  descricao text not null,
  status text not null default 'pendente'
    check (status in ('pendente', 'aceito', 'em_andamento', 'concluido', 'cancelado')),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

-- RLS ativado sem policies: bloqueia acesso via anon key, permitindo
-- apenas o backend (service_role key) ler/escrever nessas tabelas.
alter table workers enable row level security;
alter table contractors enable row level security;
alter table service_requests enable row level security;
```

---

## Extensão futura (não implementada)

O escopo abaixo foi esboçado durante o planejamento, mas está **fora do
que foi implementado** no MVP (RF01–RF03). Mantido aqui como referência
para uma eventual seção de trabalhos futuros, não como parte do sistema
atual: contratante escolhendo um trabalhador específico por um catálogo de
serviços (`worker_services`), chat entre as partes (`messages`) e
avaliação pós-atendimento (`reviews`, nota de 1 a 5). O modelo envolveria
4 tabelas novas e uma alteração em `service_requests` (campo `servico_id`
e status adicional `recusado`) — detalhamento mantido em notas de
planejamento, caso seja retomado.