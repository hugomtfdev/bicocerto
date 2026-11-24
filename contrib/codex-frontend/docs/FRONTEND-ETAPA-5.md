# Frontend — Etapa 5: tipos, tokens e componentes compartilhados

Data: 15/11/2026. Escopo: frontend web. Preservados Next.js, Tailwind, Supabase, rotas e estrutura web/backend/mobile. Sem nova biblioteca, alteração de schema ou contrato de autorização do backend.

## Revisão das quatro etapas anteriores

- As proteções de cadastro incompleto, cursor de GET, polling serial, identidade da sessão, mutações por recurso, recuperação de rede e rascunhos foram preservadas. As 34 regressões anteriores continuam aprovadas.
- Papéis de usuário e resumos de avaliação eram declarados em mais de um lugar. Valores de categoria eram repetidos na união de tipos, no cadastro, no perfil e nos validadores de rascunho.
- Os mesmos limites numéricos apareciam nos controles e no armazenamento local; tempos de rede e validade do rascunho também estavam espalhados.
- Cartões de pedidos repetiam status, data, pessoa, categoria e descrição nas duas listas. Categorias e feedback de carregamento/erro também repetiam markup.
- A classe bg-creme era usada nos cartões/chat sem existir no tema. As cores dos avatares estavam em hexadecimal no componente, fora da paleta CSS.
- A revisão encontrou uma lacuna da Etapa 4: somente a primeira ação do painel considerava offline no disabled. As demais eram barradas pelo cliente HTTP, mas ainda apareciam habilitadas. A política visual foi unificada para todas as ações.

## Decisões

### 1. Tipos e domínio

web/src/lib/types.ts concentra os valores de papel/categoria/status e deriva as respectivas uniões TypeScript. UserProfile descreve os campos necessários ao web; ReviewSummary é reutilizado na relação de avaliação e em WorkerReview. WorkerPresentation descreve somente os campos devolvidos/utilizados no salvamento da apresentação.

Os nomes snake_case e os formatos da API continuam iguais. A união objeto/lista/null da relação Supabase foi preservada. Não foi criado um pacote compartilhado entre web, backend e mobile; cada projeto continua independente.

O catálogo CATEGORIAS reúne rótulo, exemplos, ícone e subcategorias. A lista de opções deriva da ordem dos valores de domínio. Cadastro, perfil e filtros passam a consumir a mesma fonte. A validação de categoria no rascunho usa a mesma enumeração, mantendo o formato/versionamento dos dados locais.

Funções de apresentação de solicitação ficam em service-requests.ts: disponibilidade do chat, possibilidade de cancelamento e normalização da avaliação. Elas não autorizam operações: servidor continua conferindo papel, participante e estado. O destino inicial por papel fica em navigation.ts e é reutilizado por login, cadastro e barreira de acesso.

### 2. Políticas locais e tokens

policies.ts reúne limites de edição/rascunho, timeout, intervalo/backoff máximo e validade dos rascunhos. Valores de rede e armazenamento não mudaram: 15 segundos por requisição, polling normal de três segundos, máximo de 30 segundos, versão 1 e 24 horas para restauração. Prefixo/chaves persistidos continuam compatíveis com a Etapa 4; não é necessária migração ou limpeza dos rascunhos existentes.

FORM_LIMITS é consumido por atributos dos campos, validações locais, mensagens e validadores de rascunhos. O máximo de 5.000 caracteres da descrição de pedido permanece uma política local do web, sem impor um novo limite na API. A bio do cadastro passa a usar o mesmo máximo de 500 caracteres já usado no editor, evitando criar uma apresentação que depois não caiba no formulário de edição.

A paleta fica em globals.css: as seis cores dos avatares foram preservadas, com referências CSS no componente. O token creme é um alias do fundo creme existente. Isso corrige a ausência da classe gerada, em vez de introduzir outra cor de marca.

A classe campo-formulario reúne borda, raio, padding horizontal e cor de foco de inputs/textareas. Dimensões, labels, autocomplete e layout continuam no consumidor. Não foi criado um componente genérico de campo que esconda atributos nativos ou regras particulares dos formulários.

### 3. Componentes controlados e de apresentação

- SeletorCategorias: fieldset, legend, checkboxes e exemplos únicos. Recebe seleção/onToggle/disabled; não guarda estado ou rascunho. Cadastro e perfil mantêm suas atualizações funcionais. Seleção de papel/categoria fica bloqueada durante o envio de cadastro.
- PedidoCard: compartilha apenas a estrutura visual do pedido. Recebe dados da pessoa e children para ações, erros e avaliação. As páginas mantêm POST/PATCH, travas, rascunhos e atualização local por ID. O nome passa a ter heading consistente, com link quando aplicável, e a data usa time/dateTime.
- AcoesTrabalhador: define os botões oferecidos por status e uma única regra disabled = busy ou offline. A página continua executando a mutação e fornecendo a trava do pedido. Nenhum avanço automático ou repetição foi acrescentado.
- ResourceFeedback: distingue carregamento, falha e ausência de feedback; oferece tentativa explícita quando configurada. Erros de GET são passivos por padrão. O fluxo de carga do pedido preserva sua opção de focar erro; polling e reconexão não ganham captura de foco.

As mensagens vazias e CTAs específicos de trabalhador/contratante permanecem nas telas. Os executores de leitura mais recente e de mutações por chave continuam separados porque têm contratos de concorrência diferentes. Não foram fundidos em um gerenciador genérico de requisições.

Pequenas padronizações visuais são intencionais: espaçamento do seletor, base dos campos, heading/link do cartão e aplicação efetiva do fundo creme. Isso não é uma promessa de equivalência pixel a pixel; a proposta visual e as cores existentes foram mantidas.

## Rastreabilidade

| Arquivo/grupo | Mudança |
| --- | --- |
| web/src/lib/types.ts | Domínio único de papéis/categorias/status; UserProfile, ReviewSummary e WorkerPresentation; formatos existentes preservados |
| web/src/lib/categorias.ts | Catálogo com exemplos/ícones e opções derivadas, eliminando listas locais |
| web/src/lib/policies.ts | Fonte de limites e políticas locais, com unidades e limites de responsabilidade documentados |
| web/src/lib/navigation.ts | Destino inicial único por papel |
| web/src/lib/service-requests.ts | Regras de apresentação de chat/cancelamento e normalização da avaliação |
| web/src/lib/session-state.ts, components/session-provider.tsx, lib/use-exigir-login.ts | Consomem tipos/destinos canônicos sem mudar observação de sessão ou invalidação por token |
| web/src/lib/form-drafts.ts | Usa domínio e limites compartilhados mantendo os formatos e aceitação de rascunhos existentes |
| web/src/lib/network.ts e async-requests.ts | Defaults vêm da política; cancelamento, timeout e serialização preservados |
| web/src/lib/session-drafts.ts e components/draft-status.tsx | Versão, prefixo, validade e texto de recuperação derivam da mesma política |
| web/src/app/globals.css e components/avatar.tsx | Tema creme, paleta CSS e base de campos; cores determinísticas dos avatares mantidas |
| web/src/components/seletor-categorias.tsx | Seleção controlada usada no cadastro e perfil |
| web/src/components/pedido-card.tsx | Estrutura comum às duas listas de solicitação, sem estado ou rede |
| web/src/components/acoes-trabalhador.tsx | Política única de ações/disabled no painel, corrigindo estados offline inconsistentes |
| web/src/components/resource-feedback.tsx | Feedback comum de carga/erro/nova tentativa, com foco opt-in |
| web/src/app/(auth)/login/page.tsx e cadastro/page.tsx | Tipos/destino/campos consolidados; cadastro usa seletor comum e limite de bio consistente |
| web/src/app/meu-perfil/page.tsx | Seletor, feedback, limites e tipo de retorno do PUT comuns; mutações/rascunhos independentes mantidos |
| web/src/app/painel/page.tsx | Usa cartão, ações e feedback comuns; mantém trava, erro e merge por pedido |
| web/src/app/minhas-solicitacoes/page.tsx | Usa cartão, feedback e resumo de avaliação comuns; preserva rascunho/lock do formulário |
| web/src/app/trabalhadores/page.tsx | Filtros derivados do catálogo e feedback comum |
| web/src/app/trabalhadores/[id]/page.tsx | Feedback comum de consulta |
| web/src/app/trabalhadores/[id]/pedido/page.tsx | Feedback de carga, limites/mensagem e estilo de campos consolidados |
| web/src/app/pedidos/[id]/page.tsx | Limite do texto, políticas do polling e estilo do campo compartilhados; cursor/log/rascunho mantidos |
| web/src/components/exigir-login.tsx | Reutiliza tipo de papel e feedback passivo, sem mudar montagem por userId |
| web/tests/load-typescript.cjs | Resolve aliases/relativos TS e TSX pela origem e preserva identidade dos módulos dentro de cada execução |
| web/tests/step5.test.cjs e web/package.json | Novos contratos de componentes/CSS e comando test:step5; sem framework novo |
| README.md e docs/FRONTEND-ETAPA-4.md | Índice e continuidade do histórico técnico |

## Validação executada

- npm test: aprovado, 40 testes (34 anteriores e seis novos), zero falhas.
- TypeScript completo: node node_modules/typescript/bin/tsc --noEmit --incremental false, aprovado.
- npm run lint: aprovado, sem erros ou avisos.
- git diff --check: aprovado.
- Busca de duplicações confirmou que não restam uniões locais de papel, listas locais de seleção de categoria ou limites numéricos literais em maxLength/minLength dos campos tratados. As cores hexadecimais customizadas ficam no CSS.
- Package-lock e versões de dependências preservados.

Novas regressões:

1. Ações do trabalhador ficam indisponíveis offline ou ocupadas em todos os estados editáveis; estados terminais não oferecem escrita.
2. Feedback distingue carga/erro, oferece botão nativo sem submit e mantém erro passivo salvo opção explícita de foco.
3. Seletor mantém seleção recebida sem mutar seu valor e preserva legend/disabled do fieldset.
4. Cartão preserva pessoa/link/contexto e ações recebidas, sem assumir a lógica de negócio da tela.
5. Relação de avaliação objeto/lista/vazia preserva o resumo confirmado; regras de apresentação continuam coerentes nos estados verificados.
6. Compilação real de globals.css com o Tailwind instalado verifica bg-creme, paleta de avatar e base/foco dos campos.

A compilação CSS foi executada com @tailwindcss/node já presente na cadeia instalada do projeto. É uma validação de geração das regras, não medição de desempenho em produção.

## Verificação manual pendente e limites

Não houve execução em navegador ou teste com leitor de tela nesta etapa. Renderização HTML dos componentes e compilação CSS não validam por si só rolagem, foco efetivo, layout ou fluxos reais com Supabase.

Roteiro: comparar cadastro/perfil com as mesmas categorias; conferir cartões nas duas listas e links corretos; provocar erro de GET e de formulário para observar a diferença de foco; testar todas as ações do trabalhador offline; confirmar restauração dos rascunhos anteriores; conferir foco/fundo creme e layout estreito do chat.

Esta consolidação não acrescenta cache, novas políticas de autorização, compartilhamento de código entre projetos ou retry de escrita. As limitações de idempotência, sinal de rede e storage registradas nas etapas anteriores permanecem.

Próximo bloco: Etapa 6 — compilar para produção, medir com metodologia reproduzível, registrar números e limitações e corrigir problemas demonstrados pelas medições.

## Continuidade
O build de produção, as medições locais e a validação pública no navegador estão registrados em [FRONTEND-ETAPA-6.md](FRONTEND-ETAPA-6.md), com resultados brutos em performance/production.json. A medição não equivale a validação autenticada ou Core Web Vitals.
