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

- Node.js 20+
- Conta no [Supabase](https://supabase.com)
- Para testar no celular: app [Expo Go](https://expo.dev/go) (Android ou iOS)

## Setup

### 1. Supabase

1. Crie um projeto em [supabase.com](https://supabase.com).
2. Em **SQL Editor**, rode o script de `docs/DER.md` (cria as 3 tabelas).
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
npm install
npm run dev
```

API em `http://localhost:3333`. Healthcheck: `GET /health` → `{"status":"ok"}`.

### 3. Web

```bash
cd web
cp .env.local.example .env.local    # preencher com Project URL e Publishable key
npm install
npm run dev
```

Site em `http://localhost:3000`.

### 4. Mobile

```bash
cd mobile
cp .env.example .env    # preencher com Project URL e Publishable key
npm install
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

1. Criar conta como contratante
2. Login → solicitar serviço (RF02)
3. Criar conta como trabalhador, mesma categoria
4. Login → painel do trabalhador (RF03), solicitação deve aparecer
5. Aceitar → Iniciar → Concluir

## Comandos

| Onde | Comando | Descrição |
|---|---|---|
| `backend/` | `npm run dev` | API com reload automático |
| `backend/` | `npx tsc --noEmit` | checagem de tipos |
| `web/` | `npm run dev` | site em modo desenvolvimento |
| `web/` | `npm run build` | build de produção |
| `mobile/` | `npx expo start` | Metro bundler (QR code) |