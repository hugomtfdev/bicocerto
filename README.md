# BicoCerto

TCC — Universidade de Franca, Ciência da Computação. Plataforma que conecta
trabalhadores informais a moradores de Morro Agudo (SP) que precisam de
manutenção residencial ou serviços domésticos.

> Veja `CONTEXTO.md` pra entender as decisões de arquitetura e o que já
> está pronto. Veja `docs/DER.md` pro modelo de dados e o SQL do banco.
> Se for usar uma IDE com agente de IA (Antigravity, Claude Code etc.),
> veja `AGENTS.md` — tem as regras do projeto que o agente deve seguir.

## Estrutura

Três projetos **independentes** (cada um com seu próprio `package.json` e
`node_modules` — não é um monorepo, de propósito, pra ficar simples):

```
bicocerto/
├── backend/   → API (Node + Express + TypeScript)
├── web/       → site (Next.js)
├── mobile/    → app (Expo / React Native)
└── docs/      → DER.md (modelo do banco)
```

## Pré-requisitos

- Node.js 20 ou mais novo
- Uma conta grátis no [Supabase](https://supabase.com)
- Pro celular: o app [Expo Go](https://expo.dev/go) instalado (Android ou iOS)

## Passo a passo (primeira vez)

### 1. Criar o projeto no Supabase
1. Crie um projeto novo em [supabase.com](https://supabase.com)
2. Vá em **SQL Editor** e rode o script que está em `docs/DER.md` (cria as 3 tabelas)
3. Anote 3 valores, em duas telas diferentes de **Settings**:
   - Na aba **API Keys**, sub-aba "Publishable and secret API keys": a
     **Publishable key** (`sb_publishable_...`) e a **Secret key**
     (`sb_secret_...`)
   - Na aba **API Settings** (ao lado de "API Keys"): o **Project URL**
     (`https://xxxxx.supabase.co`)

   > A Supabase mudou os nomes das chaves em 2026. `Publishable key` é o
   > equivalente atual da antiga `anon public key`, e `Secret key` é o
   > equivalente da antiga `service_role key`. Se seu projeto só mostrar a
   > aba "Legacy anon, service_role API keys", use essas mesmas — funcionam
   > igual.

### 2. Configurar o backend
```bash
cd backend
cp .env.example .env
# abra o .env e cole a Project URL e a Secret key (equivalente à service_role)
npm install
npm run dev
```
A API sobe em `http://localhost:3333`. Teste abrindo `http://localhost:3333/health`
no navegador — deve responder `{"status":"ok"}`.

> Se `localhost` não abrir mas o terminal disser que o servidor subiu,
> tenta `http://127.0.0.1:3333/health` — é um problema comum de tradução
> localhost↔IPv6 no Windows, não é erro no código.

### 3. Configurar o web
```bash
cd web
cp .env.local.example .env.local
# abra o .env.local e cole a Project URL e a Publishable key (NUNCA a Secret key)
npm install
npm run dev
```
Abre em `http://localhost:3000` (ou `http://127.0.0.1:3000`, mesmo caso acima).

### 4. Configurar o mobile
```bash
cd mobile
cp .env.example .env
# abra o .env e cole a Project URL e a Publishable key
npm install
npx expo start
```
Escaneie o QR code com o app **Expo Go** no celular.

> **Testando no celular físico ou emulador Android:** troque `localhost` no
> `EXPO_PUBLIC_API_URL` do `.env` pelo IP da sua máquina na rede Wi-Fi
> (ex.: `http://192.168.0.10:3333`) — celular não enxerga "localhost" do seu PC.
> Descubra o IP com `ipconfig` (Windows) ou `ifconfig`/`ip a` (Mac/Linux).
>
> **Se mesmo assim o celular não conseguir acessar** (erro "Failed to
> download remote update", ou `/health` não abre no navegador do celular):
> é provável que o roteador esteja isolando Wi-Fi de Ethernet, ou o Firewall
> do Windows esteja bloqueando conexões de outros aparelhos na rede.
> Confirme testando `http://SEU-IP:3333/health` no navegador do próprio
> celular antes de abrir o app. Se não resolver com uma regra de Firewall
> pra porta 3333 (TCP, todos os perfis), use modo túnel como alternativa:
> `ngrok http 3333` pra expor o backend, e `npx expo start --tunnel` pro
> Expo — aí o celular não depende mais da rede local.

## Testando o fluxo completo

1. Abra o web ou o mobile e crie uma conta como **contratante**
2. Faça login e solicite um serviço (RF02)
3. Crie uma segunda conta, agora como **trabalhador**, escolhendo a mesma categoria
4. Entre no painel do trabalhador (RF03) — a solicitação deve aparecer
5. Clique em "Aceitar" → "Iniciar" → "Concluir" e acompanhe o status mudar

## Comandos úteis

| Onde | Comando | O que faz |
|---|---|---|
| `backend/` | `npm run dev` | sobe a API com recarregamento automático |
| `backend/` | `npx tsc --noEmit` | só verifica erros de tipo, sem rodar nada |
| `web/` | `npm run dev` | sobe o site em modo desenvolvimento |
| `web/` | `npm run build` | gera a versão de produção (bom pra checar erros antes da apresentação) |
| `mobile/` | `npx expo start` | abre o Metro bundler (QR code pro Expo Go) |
