# Frontend — Etapa 1: cadastro recuperável e cursor do chat

Data: 15/11/2026. Escopo: web Next.js, preservando Tailwind, Supabase e a estrutura existente.

## Diagnóstico
- Auth e POST /api/users/profile são operações independentes. Uma falha na segunda deixava uma conta válida sem perfil, e o formulário repetia sign-up.
- Login tratava qualquer falha de GET /api/users/me como sucesso e encaminhava para trabalhadores, inclusive em caso de perfil ausente ou indisponibilidade.
- O cursor do chat era derivado da última mensagem exibida. Um POST posterior a uma mensagem ainda não consultada fazia o próximo GET ignorar essa mensagem intermediária.
- O filtro estrito de timestamp também ignorava mensagens distintas com o mesmo criado_em.

## Decisões e arquivos
- web/src/lib/api.ts: ApiError preserva o status HTTP para distinguir ausência (404), conflito (409) e indisponibilidade. Consumidores existentes continuam recebendo uma instância de Error.
- web/src/app/(auth)/cadastro/page.tsx: verifica sessão antes de habilitar envio e novamente no submit. Com sessão válida, conclui apenas o perfil; após falha da API, mantém dados no formulário e permite repetir. Uma trava por ref evita submissões duplicadas neste formulário. Senha não é persistida.
- web/src/lib/registration.ts: consulta perfil antes de criar; somente 404 permite POST. Um 409 exige nova leitura para reconhecer um perfil já criado, inclusive após perda da resposta anterior. O destino usa o papel devolvido pela API.
- Sem sessão após sign-up: orienta confirmar e-mail e entrar antes de concluir perfil. Nenhum POST autenticado é tentado nesse estado.
- web/src/app/(auth)/login/page.tsx: 404 encaminha para cadastro; outros erros exibem falha recuperável, sem navegar como se o perfil tivesse sido carregado.
- web/src/lib/chat-messages.ts e web/src/app/pedidos/[id]/page.tsx: cursor exclusivo de lotes GET, monotônico, reiniciado ao mudar pedido. POST apenas mescla a mensagem exibida. Merge por id, ordenado por timestamp original e id, sem reduzir a precisão do banco a milissegundos. A leitura inicial também mescla para preservar envios ocorridos durante a carga.
- backend/src/controllers/messages.controller.ts: ajuste mínimo do contrato existente, de gt para gte em depois_de. Releitura inclusiva de fronteira + deduplicação no web preserva mensagens com timestamp igual. Não altera schema ou autenticação. O timestamp de fronteira passa a ser relido; consumidores deste endpoint devem deduplicar por id. O fluxo mobile não foi validado nesta etapa.
- web/tests/step1.test.cjs e web/package.json: comando npm run test:step1, sem novo framework ou dependências.

## Validação executada
Quatro cenários passaram, executando os callbacks dos testes no runtime Node disponível com o TypeScript local:
1. Falha da criação do perfil após Auth, repetição e reconhecimento do perfil já concluído.
2. Consulta 503 não permite POST; conflito 409 relê perfil.
3. Mensagem intermediária antes do retorno de envio permanece recuperável; cursor não regride.
4. Timestamp compartilhado mantém mensagens distintas sem duplicatas; contrato gte conferido no controller.

Limitações do ambiente: o lançador de processos PowerShell falhou com acesso negado. A API local do compilador TypeScript foi executada, mas a verificação completa encontrou módulos/tipos de Next.js e Node ausentes na instalação local. A API do ESLint também foi tentada e falhou por módulo transitivo ausente (es-abstract/2024/UTF16SurrogatePairToCodePoint). Portanto compilação e lint completos não estão aprovados. Os testes acima exercitam helpers e contrato fonte, não substituem testes de integração ou navegador.

## Roteiro manual após restaurar dependências e iniciar API/web
1. Cadastrar trabalhador e contratante com falha no POST de perfil; restabelecer API e repetir. Confirmar que não ocorre outro sign-up.
2. Recarregar/entrar com conta sem perfil: concluir cadastro com os dados preenchidos novamente.
3. Ativar confirmação de e-mail: confirmar, entrar e concluir perfil.
4. Simular POST concluído com resposta perdida: repetição deve reconhecer perfil existente.
5. Em dois clientes, receber mensagem entre a última leitura e um envio; verificar sua presença após polling.
6. Executar npm run test:step1, npm run lint e npx tsc --noEmit em web.

## Limites e sequência
Não há rascunho persistente de dados pessoais: recarga exige preencher novamente os campos do perfil. A conta Auth é reutilizada após autenticação. Não há rollback da conta, nova tabela ou mudança na arquitetura.
A Etapa 2 ainda deve serializar polling e invalidar respostas antigas, inclusive envios durante troca de pedido. Esta entrega não resolve todas as corridas entre requisições. O cursor inclusivo pressupõe ordenação temporal existente; paginação e inserts retroativos exigiriam um contrato mais forte. Medição em build de produção permanece na Etapa 6.

## Continuidade
A revisão e as correções posteriores desta entrega estão registradas em [FRONTEND-ETAPA-2.md](FRONTEND-ETAPA-2.md). O registro de validação acima descreve o ambiente da primeira entrega, não o resultado das verificações posteriores.
