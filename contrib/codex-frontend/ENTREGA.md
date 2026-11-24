# Entrega aditiva — BicoCerto frontend

Esta branch adiciona uma cópia da versão desenvolvida em `contrib/codex-frontend/`, preservando integralmente todos os caminhos existentes no commit base `670932b167542297abaf4b4b96562ac8c3a53633`. A branch main não foi alterada.

## Conteúdo e uso

- `web/`: Next.js, fontes refatorados, testes e scripts de medição.
- `backend/`: API compatível, incluindo releitura inclusiva do cursor de mensagens.
- `docs/`: seis etapas, resultados históricos e configuração do Supabase.
- O mobile original continua na raiz do repositório, fora desta cópia.
- `manifest.json`: origem, destino e SHA-256 dos arquivos incluídos.

Para executar esta versão, abra dois terminais a partir da raiz do clone:

```sh
cd contrib/codex-frontend/backend
npm ci
# Copiar .env.example para .env e preencher localmente.
npm run dev
```

```sh
cd contrib/codex-frontend/web
npm ci
# Copiar .env.local.example para .env.local e preencher localmente.
npm test
npm run dev
```

As URLs/portas e o CORS precisam corresponder ao navegador utilizado. Consulte [a configuração do Supabase](docs/CADASTRO-SUPABASE.md).

## Validação desta publicação

49 testes passaram; lint e TypeScript passaram. O snapshot mantém o conteúdo das fontes locais. A instalação nesta pasta separada exige npm ci; node_modules e builds não foram copiados.

Os relatórios de produção existentes são históricos e possuem suas próprias limitações/hashes. Não demonstram cadastro real ou Core Web Vitals. Configuração e teste ponta a ponta com Supabase/API reais ainda precisam ser confirmados.

## Integração futura

Esta cópia é intencionalmente paralela. Ela não substitui automaticamente o web/backend originais. Uma integração posterior deve revisar as diferenças e ter seu próprio commit/PR. Nenhum arquivo existente foi modificado ou removido nesta entrega.

Credenciais reais, dependências instaladas e artefatos de build foram excluídos. Os arquivos .example contêm somente instruções/valores de exemplo.
