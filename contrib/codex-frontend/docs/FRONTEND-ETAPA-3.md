# Frontend — Etapa 3: sessão, mutações concorrentes e erro/vazio

Data: 15/11/2026. Continuidade das Etapas 1 e 2. Escopo: frontend web; sem alteração de schema, API do backend, mobile ou versões de dependências nesta etapa.

## Revisão das etapas anteriores

- Recuperação de perfil, cursor exclusivo de GET, comparação de timestamps, fronteira inclusiva e polling serial foram preservados. Os 11 testes anteriores continuam passando.
- A proteção contra respostas obsoletas funciona durante troca de rota, mas faltava desmontar o estado protegido também na troca de pessoa autenticada.
- O hook de login consultava sessão apenas ao montar; não tratava logout em outra aba, falha de leitura, perfil incompleto ou renovação de token. As telas já iniciavam seus próprios efeitos antes dessa verificação.
- O Navbar consultava perfil separadamente e ignorava a falha, podendo apresentar menu desatualizado. Logout ignorava o erro devolvido pelo Supabase.
- Painéis guardavam um único ID ocupado. Duas ações em pedidos diferentes sobrescreviam esse indicador e disparavam GETs completos com snapshots potencialmente antigos.
- Avaliação podia trocar de formulário durante envio; exclusões simultâneas do catálogo compartilhavam um único ID ocupado. Falhas de carregamento podiam aparecer junto com mensagens de lista vazia.
- Login/cadastro ainda permitiam callbacks de navegação após desmontagem; confirmação de e-mail era apresentada como falha, permitindo repetir sign-up sem necessidade.

## Decisões técnicas

### 1. Sessão observada e conteúdo protegido

Uma única instância de SessionProvider no layout mantém o estado de Auth e perfil para o web. É um contexto React local, sem nova biblioteca, sem mudança de rotas, sem middleware novo e sem mover as chamadas para outra arquitetura.

Estados explícitos: checking, anonymous, error, incomplete e ready. Somente ready monta as telas protegidas. O backend continua responsável por autorização; a barreira no cliente organiza a experiência e não substitui a validação do servidor.

O snapshot inicial e os eventos do Supabase disputam uma revisão monotônica: um snapshot atrasado não pode reabrir uma sessão após logout. A consulta de perfil é cancelada/invalida ao mudar a pessoa. Renovação de token da mesma pessoa já validada preserva formulários. Eventos de Auth apenas publicam estado/agendam trabalho; nenhuma chamada Supabase é aguardada dentro do callback de Auth.

- Sessão ausente: login.
- Perfil 404: conclusão do cadastro.
- Falha de rede/503: estado de erro com nova tentativa, sem simular ausência de perfil.
- Papel incompatível: destino do papel autenticado.
- Logout/troca de conta: conteúdo protegido desmontado. O estado dos filhos é associado ao userId.

Um 401 da API invalida somente o token usado naquela requisição. Um retorno antigo com token anterior não pode derrubar sessão renovada ou outra conta. Não há retry automático de escrita, limpeza silenciosa de sessão ou chamada extra de signOut como efeito do 401.

### 2. Escritas por recurso e atualização confirmada

Cada pedido ou serviço tem uma trava síncrona. Tentativas duplicadas da mesma chave são ignoradas antes de enviar outra requisição; operações com chaves diferentes podem ocorrer simultaneamente. Cleanup aborta transportes e invalida callbacks. A trava é do ciclo local, não uma garantia de idempotência no banco.

PATCH de pedido altera somente a linha correspondente com o retorno confirmado, preservando os joins da listagem. Avaliação confirma nota/comentário na linha correspondente sem recarregar toda a lista. As atualizações usam o estado anterior mais recente do React, portanto duas respostas invertidas não desfazem uma à outra.

Atualização manual de lista tem guarda síncrona e fica desabilitada enquanto houver mutações locais. A nova leitura limpa erros antigos e volta ao carregamento; evita sobrescrever escritas em curso. Em conflitos com outra aba/pessoa, a API mantém sua validação e o usuário pode reconciliar pelo botão Atualizar lista, sem repetir uma escrita automaticamente.

Perfil, adição de serviço e cada remoção têm chaves distintas. Salvar apresentação altera só bio/categorias devolvidas pelo PUT; adicionar/remover preserva as demais mudanças do catálogo. Campos do formulário enviado ficam indisponíveis até a conclusão para não apagar uma edição posterior. Avaliação não troca nem fecha por ação do usuário enquanto estiver em trânsito; falhas preservam os campos.

### 3. Carregamento, erro e vazio

Mensagens de ausência de pedidos aparecem somente após carregamento bem-sucedido. Erros de mutação ficam na linha do pedido/serviço; falhas de consulta ficam no estado de carregamento da página. Há nova tentativa nas consultas de busca, perfil público, formulário de pedido e perfil próprio. O chat mantém sua recuperação serial existente e não apresenta vazio durante falha de leitura.

Login/cadastro usam a invalidação de callbacks da Etapa 2 e travas síncronas. Após concluir perfil/login, revalidam o contexto antes da navegação. A confirmação de e-mail pendente tem aviso de status e bloqueia novo submit, orientando entrar para concluir o perfil. Senha permanece apenas em memória do formulário.

## Arquivos e responsabilidades

| Arquivo | Registro da mudança |
| --- | --- |
| web/src/lib/session-state.ts | Coordena snapshot, eventos, consulta de perfil, revisão, cancelamento e rejeição do token correto; tipos do estado de sessão/papel |
| web/src/lib/session-events.ts | Comunicação local entre resposta HTTP 401 e observador da sessão, identificada pelo token |
| web/src/components/session-provider.tsx | Integra observador ao ciclo React e oferece revalidação explícita após login/cadastro |
| web/src/app/layout.tsx | Monta o provider uma vez, mantendo estrutura e metadados existentes |
| web/src/lib/use-exigir-login.ts | Direciona sessão ausente/perfil incompleto/papel incompatível e retorna o estado observado |
| web/src/components/exigir-login.tsx | Bloqueia montagem antes da validação, apresenta erro/nova tentativa e associa filhos à pessoa atual |
| web/src/lib/api.ts | Exige sessão para chamadas do cliente autenticado, propaga erro de Auth, respeita abort antes da rede, normaliza Headers, preserva status HTTP e comunica 401 sem replay |
| web/src/components/navbar.tsx | Reutiliza papel do contexto; logout com trava, tratamento de erro e navegação apenas após sucesso |
| web/src/lib/keyed-mutations.ts | Executor de operações independentes por chave e invalidação no cleanup |
| web/src/lib/use-keyed-mutations.ts | Busy/errors por chave com atualizações funcionais; limpeza explícita de erros na atualização manual |
| web/src/lib/collection-updates.ts | Merge parcial por ID sem substituir lista/joins |
| web/src/lib/use-api-resource.ts | Nova tentativa com revisão própria e atualização funcional dos dados carregados |
| web/src/app/painel/page.tsx | Gate de trabalhador, PATCH local, erros por pedido, refresh protegido e vazio sem erro |
| web/src/app/minhas-solicitacoes/page.tsx | Gate de contratante, cancelamento/avaliação por pedido, formulário protegido e refresh sem concorrer com escrita |
| web/src/app/meu-perfil/page.tsx | Gate de trabalhador, consulta pela identidade validada, editor iniciado só após carga válida e mutações separadas de perfil/catálogo |
| web/src/app/trabalhadores/page.tsx e trabalhadores/[id]/page.tsx | Gate de sessão e nova tentativa de consulta |
| web/src/app/trabalhadores/[id]/pedido/page.tsx | Gate de contratante e nova tentativa da carga inicial; isolamento por trabalhador preservado |
| web/src/app/pedidos/[id]/page.tsx | Gate de sessão antes de montar a conversa; ciclo serial e cursor da Etapa 2 mantidos |
| web/src/app/(auth)/login/page.tsx e cadastro/page.tsx | Invalidação de callbacks, travas, sincronização do contexto e tratamento de confirmação de e-mail |
| web/tests/step2.test.cjs | Ajusta stub do cliente HTTP para o novo evento de sessão e interface Headers, preservando o cenário de regressão |
| web/tests/step3.test.cjs | Regressões de sessão, token, mutações concorrentes, cleanup e cliente HTTP |
| web/package.json | Acrescenta test:step3; npm test continua executando todas as etapas |
| README.md e docs/FRONTEND-ETAPA-2.md | Índice e continuidade do histórico técnico |

## Validação executada

- npm test: aprovado, 21 testes (11 anteriores + 10 novos), sem falhas, no runner real do Node.
- TypeScript completo: node node_modules/typescript/bin/tsc --noEmit --incremental false, aprovado.
- npm run lint: aprovado, sem erros ou avisos.
- git diff --check: aprovado.
- Sem dependências adicionadas ou alteração do package-lock.json nesta etapa.

Os novos testes controlam promessas/eventos reais dos helpers usados na UI:

1. Logout vence snapshot inicial atrasado, sem consultar perfil antigo.
2. Troca de conta e desmontagem descartam respostas de perfil anteriores.
3. Renovação preserva estado; 401 anterior é ignorado e 401 atual invalida acesso.
4. Perfil 404, 503, 401 e falha de leitura de sessão têm estados distintos.
5. Evento Auth síncrono também vence snapshot inicial.
6. Dois pedidos terminam em ordem invertida, preservando ambas as alterações, joins e travas independentes.
7. Falha libera só sua chave; desmontagem impede callbacks de escrita.
8. Duas remoções e uma criação de serviço preservam o resultado de todas as operações.
9. Erro/ausência de sessão e abort não enviam chamada de API; POST com 401 não é repetido.
10. Perfil incompleto pode ser reconsultado após conclusão; callback de Auth não chama API dentro do lock.

## Roteiro manual pendente

1. Abrir rota protegida deslogado: não montar formulários nem iniciar consultas da tela; direcionar ao login.
2. Derrubar somente a consulta de perfil: mostrar erro e recuperar pelo botão; não apresentar cadastro incompleto ou lista vazia.
3. Sair/trocar de conta em outra aba com uma consulta atrasada: não exibir dados nem executar navegação da pessoa anterior.
4. Renovar token com formulário preenchido: preservar campos. Rejeitar token atual: direcionar ao login.
5. Executar ações em dois pedidos, atrasando a primeira resposta: manter ambas as mudanças e indicadores corretos.
6. Simular 409 externo: mostrar erro na linha e reconciliar por Atualizar lista; não repetir PATCH sozinho.
7. Enviar avaliação com erro: manter nota/comentário; durante envio não permitir trocar o formulário.
8. Adicionar e remover dois serviços em paralelo: preservar o resultado confirmado de todas as operações.
9. Falhar logout: apresentar erro, liberar nova tentativa e não navegar por sucesso presumido.
10. Cadastro com confirmação de e-mail: mostrar orientação, confirmar, entrar e concluir perfil sem repetir sign-up.

## Limites e sequência

Não houve execução em navegador nem integração com Supabase/API reais. Testes de helpers não demonstram por si só todas as transições visuais e navegações; esse limite é explícito.

Abortar escrita não desfaz operação recebida pelo servidor. Travamento local não cobre abas/dispositivos diferentes nem torna POST idempotente. Controle de conflitos e autorização continuam na API; não foram acrescentadas transações ou alterações de schema.

A perda de sessão desmonta os formulários para não expor dados entre contas. Rascunhos persistentes, recuperação de rede, backoff e refinamento de acessibilidade pertencem à Etapa 4. Consolidação ampla de tipos/tokens/componentes permanece na Etapa 5; build e medição de produção, na Etapa 6.

## Continuidade
A recuperação de rede, rascunhos e acessibilidade foi implementada e registrada em [FRONTEND-ETAPA-4.md](FRONTEND-ETAPA-4.md). As limitações acima descrevem a entrega histórica da Etapa 3; a evolução e os resultados posteriores estão no novo registro.
