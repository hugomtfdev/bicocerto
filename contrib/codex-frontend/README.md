# BicoCerto

Plataforma que conecta trabalhadores informais a moradores de Morro Agudo
(SP) que precisam de manutenção residencial ou serviços domésticos. TCC —
Universidade de Franca, Ciência da Computação.

Modelo de dados e SQL do banco: `docs/DER.md`.

## Estrutura

Três projetos independentes — sem monorepo, cada um com seu próprio
`package.json` e `node_modules`:

```
bicocerto/
├── backend/   → API (Node + Express + TypeScript)
├── web/       → site (Next.js)
├── mobile/    → app (Expo / React Native)
└── docs/      → modelo de dados
```

## Pré-requisitos

- Node.js 22.13 ou mais recente (recomendado Node 24 LTS para o aplicativo)
- Conta no [Supabase](https://supabase.com)
- Para testar nos Androids: [Expo Go compatível com SDK 57](https://expo.dev/go?sdkVersion=57&platform=android&device=true)

## Setup

### 1. Supabase

1. Crie um projeto em [supabase.com](https://supabase.com).
2. Se o banco ainda não existir, em **SQL Editor**, rode o script de `docs/DER.md` (cria seis tabelas). Para usar um projeto já configurado, preserve o banco existente.
3. Em **Settings**, anote:
   - **API Keys → Publishable and secret API keys**: `Publishable key`
     (`sb_publishable_...`) e `Secret key` (`sb_secret_...`)
   - **API Settings**: `Project URL` (`https://xxxxx.supabase.co`)

   Projetos criados antes de 2026 podem exibir só a aba "Legacy anon,
   service_role API keys" — os valores equivalem a `Publishable key` (=
   `anon public key`) e `Secret key` (= `service_role key`).

### 2. Backend

```bash
cd backend
cp .env.example .env    # preencher com Project URL e Secret key
npm ci
npm run dev
```

API em `http://localhost:3333`. Healthcheck: `GET /health` → `{"status":"ok"}`.

### 3. Web

```bash
cd web
cp .env.local.example .env.local    # preencher com Project URL e Publishable key
npm ci
npm run dev
```

Site em `http://localhost:3000`.

### 4. Mobile

```bash
cd mobile
cp .env.example .env    # preencher com Project URL e Publishable key
npm ci
npm run check
npx expo start
```

Escaneie o QR code com o Expo Go.

## Notas conhecidas

- **`localhost` recusando conexão no Windows:** use `127.0.0.1` no lugar
  (problema de resolução IPv6/IPv4, não indica falha no servidor).
- **Celular físico não acessa o backend:** o `EXPO_PUBLIC_API_URL` precisa
  do IP da máquina na rede local (`ipconfig`/`ifconfig`), não `localhost`.
  Se a rede bloquear a conexão (firewall ou isolamento de AP), alternativa:
  `ngrok http 3333` para o backend e `npx expo start --tunnel` para o Expo.

## Fluxo de teste

1. Criar uma conta de trabalhador, selecionando a categoria atendida.
2. Em outra sessão, entrar como contratante, escolher categoria, tipo e trabalhador e enviar uma descrição (RF02).
3. No painel do trabalhador escolhido (RF03), puxar a lista para atualizar e conferir o pedido recebido.
4. Aceitar → Iniciar → Concluir. O trabalhador também pode recusar pedido pendente.
5. Como contratante, atualizar o histórico para acompanhar. Pedidos pendentes ou aceitos podem ser cancelados pelo contratante.

Web e aplicativo compartilham a mesma API e banco. O site já inclui conversa, avaliações e edição do perfil/catálogo; esses complementos ainda não estão implementados no aplicativo. No celular, o cadastro trata confirmação de e-mail quando exigida e permite completar um perfil ausente após login.

Se o Turbopack apresentar erro neste Windows, usar `npm run dev -- --webpack` ou `npm run build -- --webpack` na pasta web. Depois de alterar dependências mobile, reiniciar o Expo com `npm start -- --lan --clear`. A versão do Expo Go precisa corresponder ao SDK 57.

## Comandos

| Onde | Comando | Descrição |
|---|---|---|
| `backend/` | `npm run dev` | API com reload automático |
| `backend/` | `npx tsc --noEmit` | checagem de tipos |
| `backend/` | `npm test` | compila e testa regras de status com banco simulado |
| `web/` | `npm run dev` | site em modo desenvolvimento |
| `web/` | `npm run build` | build de produção |
| `web/` | `npm test` | regressões das etapas 1–6 |
| `web/` | `npm run perf:production` | build + medição HTTP/assets local, com relatório e cleanup |
| `mobile/` | `npx expo start` | Metro bundler (QR code) |
| `mobile/` | `npm run check` | compatibilidade de dependências e TypeScript |
| `mobile/` | `npx expo export --platform android` | gera bundle Android com Hermes |

## Refatoração do frontend web

Histórico técnico, decisões, limites e validações por etapa:

- [Etapa 1 — cadastro recuperável e cursor do chat](docs/FRONTEND-ETAPA-1.md)
- [Etapa 2 — polling serial e validade de respostas](docs/FRONTEND-ETAPA-2.md)
- [Etapa 3 — sessão, mutações concorrentes e erro/vazio](docs/FRONTEND-ETAPA-3.md)
- [Etapa 4 — recuperação de rede e acessibilidade](docs/FRONTEND-ETAPA-4.md)
- [Etapa 5 — tipos, tokens e componentes compartilhados](docs/FRONTEND-ETAPA-5.md)
- [Etapa 6 — build e medição em produção](docs/FRONTEND-ETAPA-6.md)

Na pasta `web`, executar `npm test` para as regressões das seis etapas. `npm run perf:production` gera uma nova medição local em [production.json](docs/performance/production.json). A metodologia e os limites — incluindo ausência de validação autenticada/Core Web Vitals nesta execução — estão no registro da Etapa 6.

## Cadastro exibindo Failed to fetch

O cadastro exige um projeto Supabase real, web/.env.local e backend/.env configurados. Arquivos .example não ativam a integração. Consulte o [diagnóstico e roteiro de configuração](docs/CADASTRO-SUPABASE.md).
