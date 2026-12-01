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
| subcategorias | text[] | Áreas de serviço, ex.: `{eletrica,hidraulica}`. Cada área pertence a uma das `categorias` |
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

O [SQL inicial](../backend/migrations/20261101_inicial.sql) cria as tabelas e ativa RLS. A ordem de implantação está em [Segurança](seguranca.md).
