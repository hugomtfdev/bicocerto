# Cadastro: correção de Failed to fetch e configuração inicial

Data: 15/11/2026.

## Diagnóstico confirmado

Não existem web/.env.local nem backend/.env neste workspace, apenas arquivos .example. O responsável confirmou que ainda não criou um projeto Supabase. O cliente antigo usava https://placeholder.supabase.co quando faltava configuração e acabava expondo Failed to fetch no cadastro. O build aprovado anteriormente não demonstrava autenticação real; a Etapa 6 já registrava a ausência do serviço configurado.

## Correção implementada

- web/src/lib/supabase-config.ts: valida configuração ausente, valores de exemplo, URL/protocolo inválidos e chave secret no frontend. Guarda de transporte impede fetch usando o fallback. Tradução de falha de transporte Auth mantém erros específicos, como e-mail já cadastrado.
- web/src/lib/supabase.ts: fallback existe somente para permitir instanciar o cliente no prerender. Runtime exige configuração válida, inclusive no fetch do SDK. Referências NEXT_PUBLIC_* continuam diretas para serem incorporadas pelo Next no build.
- web/src/app/(auth)/cadastro/page.tsx e login/page.tsx: mostram a configuração ausente, bloqueiam submit sem configuração e verificam a guarda antes de Auth. Campos e comportamento de recuperação de perfil foram preservados.
- web/src/lib/api.ts: falha de configuração é detectada antes de consultar sessão/rede.
- web/src/components/session-provider.tsx: erro de configuração é um estado explícito; não inicia observador nem permanece indefinidamente em checking após tentar novamente.
- web/.env.local.example: esclarece uso de chave pública e preenchimento real.
- web/tests/supabase-config.test.cjs: cinco regressões de configuração, guarda de rede/API e mensagens. Mocks existentes em step2/3/4 foram atualizados com a guarda explícita, mantendo seus cenários.

Isso corrige a falha de diagnóstico e impede chamadas ao endereço fictício. Não cria um serviço Supabase ou torna o cadastro funcional sem infraestrutura configurada.

## Configuração necessária para cadastrar de verdade

1. Criar conta/projeto no [painel Supabase](https://supabase.com/dashboard). Aguardar o projeto ficar disponível.
2. Abrir o SQL Editor do projeto novo e executar o bloco SQL já existente em [DER.md](DER.md), que define as tabelas do BicoCerto. Não executar scripts de inicialização indiscriminadamente em bancos já usados.
3. Obter Project URL e chave pública publishable/anon no projeto. Criar web/.env.local a partir de web/.env.local.example:

~~~dotenv
NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=COLOQUE_A_CHAVE_PUBLICA_DO_PROJETO
NEXT_PUBLIC_API_URL=http://localhost:3333
~~~

O nome ANON_KEY é o nome usado por este projeto; aceita a chave publishable atual ou a anon legada. Os valores acima são instruções de preenchimento, não uma configuração utilizável.

4. Criar backend/.env a partir de backend/.env.example e preencher localmente:

~~~dotenv
PORT=3333
SUPABASE_URL=https://SEU-PROJETO.supabase.co
SUPABASE_SERVICE_ROLE_KEY=COLOQUE_A_CHAVE_SECRET_OU_SERVICE_ROLE_SOMENTE_AQUI
WEB_ORIGIN=http://localhost:3000
~~~

Não enviar a chave de backend em chat nem copiá-la para o frontend. O backend é necessário para concluir o perfil após criar a identidade no Auth. Usar apenas o frontend deixaria essa segunda etapa indisponível.

5. Reiniciar o backend com npm run dev na pasta backend e o web com npm run dev na pasta web. Manter a origem do navegador igual a WEB_ORIGIN; se usar 127.0.0.1 no navegador, configurar essa origem correspondente no backend. Conferir GET http://localhost:3333/health.
6. Se estiver usando npm start, gerar um novo npm run build depois de preencher NEXT_PUBLIC_*. Reiniciar apenas npm start não substitui as variáveis já incorporadas no bundle.
7. Testar cadastro. Se a confirmação de e-mail estiver habilitada, confirmar a mensagem e entrar para concluir o perfil, conforme o fluxo já implementado.

Fontes oficiais consultadas: [Next.js quickstart](https://supabase.com/docs/guides/getting-started/quickstarts/nextjs), [API keys](https://supabase.com/docs/guides/getting-started/api-keys). Não é necessário recriar o aplicativo com o template oficial; basta configurar o projeto atual.

## Verificações e limites

49 testes aprovados; TypeScript e lint aprovados. O teste de transporte demonstra zero chamadas de rede quando a configuração é ausente/de exemplo; a API também para antes de consultar sessão. O build sem credenciais continua permitido para validação de compilação, mas o aplicativo informa que Auth não está configurado.

Cadastro real e conectividade com um projeto válido não foram testados: o projeto Supabase ainda não existe. Após configurá-lo, problemas de DNS/rede/projeto pausado ou erros da API podem exigir diagnóstico adicional. Não foram criadas contas, inventadas credenciais ou alterado o banco nesta correção.

Os resultados de performance/production.json e a captura da Etapa 6 são históricos do código anterior a esta correção. Seus hashes não representam esta revisão. Execute npm run perf:production para produzir uma nova medição após configurar e recompilar o ambiente desejado.
