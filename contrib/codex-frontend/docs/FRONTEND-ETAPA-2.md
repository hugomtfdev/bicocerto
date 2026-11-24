# Frontend — Etapa 2: polling serial e validade de respostas

Data: 15/11/2026. Continuação da Etapa 1; Next.js, Tailwind, Supabase e divisão web/backend/mobile preservados.

## Revisão da entrega anterior

| Item | Resultado da análise | Ação nesta etapa |
| --- | --- | --- |
| Recuperação de cadastro | Consulta antes do POST e reutilização da sessão permanecem válidas | Mantidas; formatação e comentários revisados |
| Login | A chamada Auth estava fora do try/finally; uma rejeição inesperada deixaria o formulário ocupado | Chamada movida para o bloco protegido e mensagem recuperável ajustada |
| Cursor | Só GET avança, mas comparar strings presume o mesmo fuso e precisão textual | Comparador normaliza o instante e desempata a fração sem perder microssegundos |
| Fronteira inclusiva | Releitura por gte é necessária para timestamps iguais | Mantida; merge de IDs conhecidos agora preserva a referência da lista, evitando renders/sort sem novidades |
| Testes anteriores | Exercitavam helpers; execução anterior usou callbacks no runtime | Loader comum preserva esses testes; a suite passa a ser executável pelo runner Node real |
| Concorrência geral | Painéis, avaliações e catálogo ainda usam flags globais e recargas concorrentes | Registrada como trabalho da Etapa 3, sem declarar esses fluxos resolvidos |

## Diagnóstico da Etapa 2

- O setInterval iniciava novas leituras sem aguardar a carga inicial ou o polling anterior.
- Trocas rápidas de filtro disparavam consultas que aplicavam sucesso, erro e finally sem conferir se ainda pertenciam ao filtro selecionado.
- Perfis e formulários por ID mantinham dados da rota anterior até terminar a nova consulta.
- O envio do chat podia concluir depois de trocar o pedido e limpar o texto/alterar o estado da conversa atual. O envio de pedido também podia navegar após a saída do formulário.
- Um envio concluído apagava inclusive um texto novo digitado enquanto a requisição estava em trânsito.

## Solução e rastreabilidade por arquivo

### Controle de requisições

- web/src/lib/async-requests.ts: createLatestRequest cancela a operação anterior com AbortController e valida a identidade antes de sucesso, erro e onSettled. A proteção funciona mesmo se o transporte ignorar o cancelamento. cancel invalida callbacks e pode ser chamado no cleanup.
- No mesmo arquivo, startSerialPolling executa a carga inicial imediatamente e agenda a próxima leitura com setTimeout somente depois da conclusão da anterior. Falhas também respeitam o intervalo de três segundos. Cleanup cancela a operação em andamento e remove o timer pendente.
- web/src/lib/use-api-resource.ts: encapsula GET com cleanup e resultado associado à URL. A troca de URL descarta dados/erro anteriores já no render; a transição A → B → A também retorna ao carregamento. Não adiciona cache ou biblioteca de estado.

### Aplicação nos fluxos existentes

- web/src/app/trabalhadores/page.tsx: filtro dirige a URL de uma única consulta por efeito. Respostas antigas não alteram resultado, erro ou carregamento da seleção atual.
- web/src/app/trabalhadores/[id]/page.tsx: aplica o mesmo ciclo ao perfil público.
- web/src/app/trabalhadores/[id]/pedido/page.tsx: formulário isolado por key do trabalhador, leitura com cleanup e envio com callbacks invalidados ao desmontar. Uma trava síncrona evita duplicar o envio nesta tela. O retorno antigo não navega após a troca de rota.
- web/src/app/pedidos/[id]/page.tsx: conversa isolada por key do pedido; perfil inicial e mensagens são consultados dentro da sequência serial. O perfil é reutilizado após uma leitura bem-sucedida. Cursor é local à sequência e avança somente no GET válido. Erros de leitura e envio têm estados distintos para que um polling bem-sucedido não oculte falha de envio. O rascunho só é limpo se ainda corresponder ao texto enviado. Envio é bloqueado antes de identificar o usuário.
- web/src/lib/chat-messages.ts: ordenação por instante com precisão fracionária e desempate por ID; releitura de mensagens imutáveis conhecidas não recria a lista.
- web/src/app/(auth)/login/page.tsx e cadastro/page.tsx: revisão da Etapa 1 descrita acima. Nenhuma persistência de senha ou novo armazenamento de dados pessoais.

### Testes

- web/tests/load-typescript.cjs: loader compartilhado do fonte TypeScript real, sem novo framework ou dependência.
- web/tests/step1.test.cjs: mantém os quatro cenários anteriores usando o loader comum.
- web/tests/step2.test.cjs: respostas de filtro invertidas, erro/finally obsoletos, cleanup de envio, polling inicial lento, retomada após falha, cancelamento de timer, timestamps com precisões/fusos diferentes e propagação de AbortSignal/status em apiFetch.
- web/package.json: npm test executa todas as regressões; npm run test:step1 e npm run test:step2 permitem executar cada bloco isoladamente.
- web/eslint.config.mjs: exceção à regra no-require-imports restrita a tests/**/*.cjs, pois os testes usam o runner Node e loader CommonJS; regras do aplicativo preservadas.
- README.md e docs/FRONTEND-ETAPA-1.md: links para este registro e distinção entre a validação histórica e a atual.

## Validação

- npm test: aprovado, 11 testes, zero falhas, execução real do node:test (Node 24.16.0).
- npm run lint: aprovado, zero erros e avisos.
- TypeScript (node node_modules/typescript/bin/tsc --noEmit --incremental false): aprovado no frontend completo.
- git diff --check: aprovado.

A instalação local inicial estava incompleta. Uma tentativa de npm ci pela rede falhou com EACCES no registro npm; em seguida, os pacotes disponíveis no cache local foram copiados para um cache temporário gravável e npm ci --offline concluiu com sucesso (366 pacotes). Nenhuma versão de dependência ou package-lock.json foi alterado. Isso removeu os bloqueios de lint e tipos registrados historicamente na Etapa 1.

Não houve validação manual em navegador ou integração com Supabase/API reais. Não foi realizada medição de desempenho nem build de produção nesta etapa.

Os testes de concorrência controlam promessas e relógio com node:test e executam os helpers utilizados pelas telas. Não equivalem a testes de navegador, autenticação real ou banco Supabase.

## Roteiro manual

1. Atrasar a primeira leitura do chat por mais de três segundos: não deve existir outra leitura de mensagens desta conversa em paralelo.
2. Selecionar dois filtros rapidamente e liberar a resposta anterior por último: somente a seleção atual deve aparecer; erro antigo também não deve aparecer.
3. Navegar entre perfis e formulários de trabalhadores: não exibir nem permitir envio com dados do trabalhador anterior.
4. Enviar mensagem e digitar outro rascunho antes da resposta: preservar o novo texto.
5. Trocar a conversa durante um envio ou sair do formulário de pedido: o retorno antigo não deve alterar a tela atual nem redirecionar.
6. Desmontar a conversa enquanto há leitura ou timer: nenhuma atualização/agendamento posterior deve ocorrer.

## Limites e próxima etapa

Cancelar uma requisição de escrita no navegador não desfaz uma gravação já recebida pelo servidor. Não há retry automático de POST, pois ele poderia duplicar mensagens ou pedidos. Idempotência no servidor continua fora desta etapa.

O cursor temporal continua sujeito ao contrato existente do backend (sem paginação explícita ou garantia contra inserts retroativos). O fluxo mobile não foi alterado. O polling mantém intervalo fixo; backoff, eventos online/offline e recuperação de rascunhos pertencem à Etapa 4.

Próxima etapa: gestão da sessão e seus erros, concorrência entre ações de pedidos/avaliações/catálogo e estados de erro/vazio nos demais fluxos. Consolidação ampla fica na Etapa 5; medição de produção, na Etapa 6.

## Continuidade
A revisão e a implementação de sessão, mutações e estados de erro/vazio estão registradas em [FRONTEND-ETAPA-3.md](FRONTEND-ETAPA-3.md). A validação acima descreve esta entrega histórica; os resultados posteriores estão no novo registro.
