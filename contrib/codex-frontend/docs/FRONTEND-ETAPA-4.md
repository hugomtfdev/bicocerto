# Frontend — Etapa 4: recuperação de rede e acessibilidade

Data: 15/11/2026. Escopo: web Next.js. Mantidos Tailwind, Supabase, rotas e divisão dos projetos. Nenhuma dependência nova ou alteração de backend/schema/mobile nesta etapa.

## Revisão das três etapas anteriores

- Cadastro recuperável, cursor exclusivo de GET, deduplicação, validade de respostas, barreira de sessão e mutações por recurso foram mantidos. Os 21 testes anteriores continuam passando.
- O polling já era serial, mas insistia a cada três segundos em qualquer falha e não reagia à reconexão.
- Uma requisição pendente indefinidamente podia bloquear aquela sequência. O cliente HTTP ainda expunha erros de transporte sem distinguir um envio possivelmente gravado de uma tentativa que nem chegou à rede.
- As telas preservavam os campos em memória após falhas, mas a recarga perdia o trabalho. Ainda não existia armazenamento de rascunhos por pessoa/formulário.
- O chat precisava de região de mensagens anunciável, navegação por teclado, controle de rolagem e adaptação do campo a telas estreitas. Erros dos formulários já tinham role=alert, mas não recebiam foco para facilitar correção.
- A revisão também preservou a independência entre ações: cancelar o formulário de avaliação verifica apenas sua própria trava, sem bloquear por mutação de outro pedido.

## Decisões e comportamento

### Recuperação de rede

navigator.onLine é um indício, não garantia de acesso à API. Quando o navegador informa offline, os campos continuam editáveis e os botões de escrita ficam indisponíveis. O cliente HTTP também verifica esse estado antes de Auth/rede, para cobrir corrida entre clique e atualização da interface.

O aviso global é uma região de status. Reconexão comunica que os dados devem ser conferidos e qualquer envio deve ser confirmado. Nenhuma reconexão repete POST/PUT/PATCH/DELETE automaticamente.

O chat mantém uma única sequência de GETs. Offline remove o timer e cancela/invalida a leitura atual. Online solicita leitura imediata; se um transporte cancelado ainda estiver em andamento, espera sua conclusão antes de iniciar outro. Falhas transitórias usam esperas de 3, 6, 12, 24 e no máximo 30 segundos; sucesso restaura três segundos. Falhas definitivas, como 403/404/409, param a repetição automática e oferecem tentativa manual. Erro de envio permanece separado do erro de leitura.

Consultas de recursos só se recuperam automaticamente na reconexão se a última leitura falhou por motivo transitório. Uma consulta já carregada não é repetida nesse evento: evita desmontar editores ou substituir campos preenchidos. Falha transitória no bootstrap da sessão também pode ser reavaliada na reconexão. Credenciais/permissões inválidas não entram em ciclo automático.

O prazo de 15 segundos no cliente API inclui obter sessão, fetch e ler o corpo. O AbortSignal do chamador é combinado com esse prazo. Cancelamento por navegação mantém a semântica das etapas anteriores. O limite libera o consumidor mesmo se o transporte ignorar abort; após obter Auth tardiamente, o signal impede iniciar uma escrita da API já cancelada.

Se a conexão/prazo falha depois de iniciar uma escrita, a mensagem informa resultado incerto e orienta conferir antes de repetir. Corpo inválido após resposta de sucesso de uma escrita recebe a mesma orientação. Isso não prova que a gravação ocorreu ou falhou; apenas impede apresentar uma falsa certeza. Login/sign-up também têm prazo de espera do consumidor; timeout no cadastro orienta conferir e-mail/entrar antes de repetir, pois a operação Auth pode concluir tardiamente.

### Rascunhos nesta aba

Armazenamento em sessionStorage, com chave versionada que inclui userId e contexto do formulário. Não há localStorage de rascunhos nem persistência de senha, e-mail de login, token ou dados do formulário de autenticação. Supabase mantém sua própria gestão de sessão existente.

Rascunhos cobrem:

- Chat por pedido: texto, sem compartilhar entre conversas.
- Pedido por trabalhador: serviço/categoria/subcategoria/descrição.
- Apresentação do trabalhador: bio/categorias.
- Novo serviço: categoria/subcategoria/título/descrição.
- Avaliação: pedido selecionado/nota/comentário; o formulário atual é recuperado apenas na listagem correspondente.

Leitura valida versão, formato e idade máxima de 24 horas desde a última edição. Expiração é lógica para restauração: não apaga campos que continuam abertos. Dados inválidos/expirados não são restaurados; permanecem sujeitos à limpeza da aba/logout ou próxima gravação. Opções de serviço/categoria/subcategoria que mudaram são reconciliadas com o perfil atual, preservando a descrição digitada.

A escrita do rascunho acontece no evento de edição, sem efeito que possa recriar dados já apagados após confirmação. Só um resultado confirmado limpa o snapshot enviado. Se houve edição posterior, ele é preservado. Perfil mantém seus campos visíveis após salvar; chat/novo serviço/avaliação podem limpar os campos correspondentes após sucesso. Cancelar explicitamente a avaliação descarta esse rascunho.

Logout, sessão invalidada ou outra pessoa autenticada limpam os rascunhos da aplicação que não pertencem à pessoa atual. Outras chaves de sessionStorage são preservadas. Se o navegador bloquear storage ou faltar cota, a edição continua em memória e a tela informa para permanecer aberta. Não existe armazenamento remoto de rascunhos.

Após recarga offline, a barreira de sessão/perfil continua valendo: os campos são restaurados quando o acesso e os dados necessários puderem ser validados. A entrega não transforma o produto em uma aplicação offline completa.

### Acessibilidade

- Link para pular ao conteúdo principal; mains com destino único e foco programático (tabIndex=-1).
- Indicador de foco com anel claro/escuro para manter visibilidade em superfícies diferentes.
- FormError anuncia erro e recebe foco apenas quando a mensagem muda. Falhas periódicas de leitura/rede usam status, sem roubar foco a cada tentativa.
- Formulários indicam envio em andamento com aria-busy e associam descrições/erros quando disponíveis.
- Cadastro acrescenta autocomplete de nome/telefone e limites mínimos compatíveis com validação existente; catálogo mantém limites de texto compatíveis com a API.
- Avaliação dá nomes explícitos aos botões de nota; remover serviço identifica o título correspondente.
- Chat usa role=log, anúncios polidos de adições, horários com time/dateTime e região rolável focalizável. A rolagem acompanha novas mensagens apenas quando a pessoa já está perto do fim. Um botão permite ir explicitamente à última mensagem sem mover o foco do campo por causa de polling.
- Campo e botão do chat passam a se organizar verticalmente em telas estreitas; textos longos quebram sem ampliar a página.

## Rastreabilidade dos arquivos

| Arquivo | Responsabilidade nesta etapa |
| --- | --- |
| web/src/lib/network.ts | Estado/eventos de conectividade, erro de transporte/resultado incerto, classificação de leituras recuperáveis e prazo/cancelamento composto |
| web/src/lib/api.ts | Aplica offline/prazo ao cliente HTTP, preserva 401 e diferencia falha de rede antes/depois de enviar; sem replay de escrita |
| web/src/lib/async-requests.ts | Estende polling serial com pausa, reconexão, backoff, classificação terminal e tentativa manual; contrato anterior sem opções preservado |
| web/src/lib/use-network-status.ts | Snapshot React de conectividade com fallback de renderização no servidor |
| web/src/lib/use-api-resource.ts | Recupera somente GET falho na reconexão, com cleanup do listener e invalidação existentes |
| web/src/lib/session-state.ts | Registra se o erro de bootstrap é recuperável, sem confundir rede com perfil ausente |
| web/src/components/session-provider.tsx | Reavalia bootstrap falho na reconexão e limpa rascunhos na saída/troca de pessoa |
| web/src/lib/session-drafts.ts | Chaves, versão, expiração lógica, leitura/escrita tolerante a falhas e limpeza condicionada ao snapshot |
| web/src/lib/use-session-draft.ts | Estado React e persistência por evento, com retorno de disponibilidade e limpeza que não apaga edição posterior |
| web/src/lib/form-drafts.ts | Formatos e validadores restritos aos campos recuperáveis de cada formulário |
| web/src/components/network-status.tsx | Aviso global offline/reconectado em região de status |
| web/src/components/draft-status.tsx | Explica armazenamento nesta aba, confirmação e fallback sem storage |
| web/src/components/form-error.tsx | Resumo de erro anunciável e focalizável |
| web/src/app/layout.tsx | Link de salto e aviso de rede dentro dos providers existentes |
| web/src/app/globals.css | Foco com contraste em duas cores |
| web/src/components/exigir-login.tsx e mains das páginas web | Destino do link de salto, preservando o bloqueio de conteúdo protegido |
| web/src/app/pedidos/[id]/page.tsx | Polling recuperável, identidade do contexto, rascunho por pedido, log acessível, status, navegação/rolagem e layout estreito |
| web/src/app/trabalhadores/[id]/pedido/page.tsx | Separa carga do editor para restaurar opções com perfil atual; usa rascunho, feedback de erro e bloqueio de escrita offline |
| web/src/app/meu-perfil/page.tsx | Rascunhos independentes para apresentação e novo serviço, preservados durante operações de catálogo; feedback, nomes acessíveis e bloqueio offline |
| web/src/app/minhas-solicitacoes/page.tsx | Rascunho da avaliação, feedback/descrições/notas acessíveis e controle offline de escrita |
| web/src/app/painel/page.tsx | Feedback de erro por pedido e ações de escrita indisponíveis offline |
| web/src/app/(auth)/login/page.tsx e cadastro/page.tsx | Prazo de espera, guarda offline, resumo de erro e metadados dos formulários; sem persistir credenciais |
| web/tests/load-typescript.cjs | Suporte a imports relativos do fonte e TSX para regressões sem framework adicional |
| web/tests/step2.test.cjs | Ajusta teste de AbortSignal ao signal composto; o cancelamento do pai é coberto na Etapa 4 |
| web/tests/step4.test.cjs e web/package.json | Novas regressões e comando test:step4; npm test mantém todas as etapas |
| README.md e docs/FRONTEND-ETAPA-3.md | Índice e continuidade do histórico |

## Validação executada

- npm test: aprovado, 34 testes (21 anteriores e 13 novos), sem falhas no runner real do Node.
- node node_modules/typescript/bin/tsc --noEmit --incremental false: aprovado no frontend completo.
- npm run lint: aprovado, sem erros ou avisos.
- git diff --check: aprovado.
- Package-lock e versões de dependências preservados.

Novos testes cobrem offline/reconexão/cleanup; backoff e reset; erro terminal sem repetição; reconexão durante transporte que ignora abort; prazo e cancelamento do pai; preenchimento salvo durante desconexão e recarga sem replay; resposta perdida/inválida de POST; Auth tardio sem iniciar escrita após prazo; contexto/validade dos rascunhos; edição posterior e limpeza por usuário; storage indisponível; HTML focalizável de feedback e aviso de rascunho.

São testes dos helpers reais usados nas telas e da renderização HTML dos componentes de feedback. Não houve navegação automatizada, teste de leitor de tela, integração com Supabase/API reais ou medição de desempenho. O HTML semântico verificado não constitui certificação de acessibilidade.

## Roteiro manual pendente

1. Preencher pedido, cortar conexão, editar descrição e recarregar. Reconectar/validar sessão e confirmar que os campos reaparecem; nenhum POST deve acontecer sozinho.
2. Derrubar a API com navegador online: chat deve espaçar tentativas até 30 segundos, manter mensagens/rascunho e voltar a três segundos após sucesso.
3. Offline/online durante GET lento: não sobrepor leituras nem aplicar a resposta cancelada.
4. Perder resposta de envio: mostrar possibilidade de gravação e manter dados; conferir listagem/chat antes de reenviar.
5. Editar outro texto durante envio no chat: sucesso anterior não deve apagar o rascunho novo.
6. Reabrir apresentação, novo serviço e avaliação após recarga; salvar/confirmar e conferir limpeza somente do formulário confirmado.
7. Bloquear sessionStorage: campos devem continuar editáveis com aviso de fallback.
8. Sair ou trocar de conta: não restaurar rascunhos da pessoa anterior; preservar preferências externas à aplicação.
9. Usar somente Tab/Shift+Tab/Enter: link de salto, erros, controles de nota e log do chat devem ser alcançáveis com foco visível.
10. Com leitor de tela, validar anúncios de mensagem nova, carga inicial, status de rede e foco do resumo de erro; conferir que polling não captura foco.
11. Em viewport estreito, testar texto longo e campo/botão do chat sem rolagem horizontal.

## Limites e sequência

O sinal online não prova disponibilidade do backend. Limites de espera e abort não desfazem uma escrita recebida pelo servidor nem tornam POST idempotente. As chamadas do SDK de Auth podem concluir depois de o consumidor parar de esperá-las; callbacks de formulário são invalidados e o cadastro orienta verificar o resultado.

Rascunhos são locais à sessão da aba, não sincronizam entre dispositivos e não substituem confirmação no servidor. A sessão precisa ser validada antes de expor formulários protegidos. Sem storage, a recuperação depende de manter a tela aberta.

Próxima etapa: consolidar tipos, tokens e componentes duplicados, preservando esses comportamentos e testes. A medição em build de produção continua na Etapa 6.

## Continuidade
A revisão e a consolidação de tipos, políticas, tokens e componentes estão registradas em [FRONTEND-ETAPA-5.md](FRONTEND-ETAPA-5.md). Este registro permanece como histórico da Etapa 4; as verificações posteriores estão na nova etapa.
