# Frontend — Etapa 6: build e medição em produção

Data: 15/11/2026. Escopo: revisar a entrega das Etapas 1–5, validar o build real e estabelecer uma linha de base local reproduzível. Nenhuma alteração na premissa, nas tecnologias, nas rotas ou no schema do projeto.

## Revisão e resultado

As cinco etapas anteriores concentram recuperação do cadastro, cursor correto, polling serial, invalidação de respostas, sessão por pessoa, mutações por recurso, recuperação de rede, rascunhos, acessibilidade e componentes/tipos/tokens comuns. Todos os 40 testes anteriores continuam aprovados; foram acrescentados quatro testes da metodologia de medição.

O build padrão de Next.js 16.3.1 com Turbopack passou, incluindo TypeScript e geração de páginas. Não foi preciso trocar compilador, ignorar erros de tipos ou desabilitar validações.

A primeira compilação direta observada levou 41.278 ms. A execução reproduzível posterior levou 16233 ms, reutilizando o cache local já produzido. Esses dois tempos não representam comparação antes/depois da refatoração; refletem execuções/cache diferentes. A tentativa inicial com launcher node -e foi descartada porque o próprio launcher introduziu execArgv incompatível com o worker do Next. O script usa o arquivo CLI diretamente e evita essa interferência.

Não houve problema demonstrado que exigisse alterar o código funcional da aplicação nesta etapa. Não se afirma melhora percentual de desempenho sem uma linha de base anterior equivalente.

## Metodologia reproduzível

Comando na pasta web:

~~~sh
npm ci
npm run perf:production
~~~

npm ci é necessário apenas para instalar/restaurar dependências. O comando de medição faz:

1. Calcula SHA-256 de src, next.config.ts, postcss.config.mjs, tsconfig.json, package.json e package-lock.json, sem ler credenciais.
2. Executa o CLI padrão next build e registra saída, código e tempo total de parede.
3. Confere se as fontes permaneceram iguais durante o build.
4. Inicia next start em 127.0.0.1, com porta local temporária, e aguarda a primeira resposta HTTP 200.
5. Faz dois aquecimentos e 20 GETs sequenciais por rota, sem sessão/cookies, totalizando 240 amostras medidas em 12 rotas. Não segue redirects e não envia POST/PUT/PATCH/DELETE.
6. Mede tempo até receber cabeçalhos (proxy local de TTFB) e até terminar o corpo, com nova conexão TCP por requisição e Accept-Encoding: identity.
7. Inventaria JS moderno, legado nomodule e CSS referenciados no HTML. Deduplica por URL e calcula tamanho em disco e estimativa gzip nível 9. Arquivos precisam pertencer ao próprio .next/static; não busca assets externos.
8. Registra valores brutos, mínimo, mediana, p95 por nearest-rank e máximo. Amostras inválidas ou status inesperados interrompem a medição.
9. Confere novamente as fontes, grava docs/performance/production.json e encerra o servidor criado, inclusive em caso de erro.

Para manter outra execução separada:

~~~sh
npm run perf:production -- --output=../docs/performance/nova-execucao.json
~~~

O relatório padrão é sobrescrito intencionalmente pelo comando. Use output diferente quando precisar preservar a linha de base. O comando deve rodar sem outra compilação alterando .next ao mesmo tempo. Ele inicia um servidor apenas em loopback e não muda configurações de publicação.

## Ambiente e proveniência

- Windows x64, Node v24.16.0, Next 16.3.1.
- Nenhum arquivo de ambiente de produção/local e nenhuma configuração Supabase herdada no processo observado. O aviso de placeholder no build era esperado.
- Build ID e hashes completos estão no JSON. Hash das fontes medidas: c819080f2953c255cd1d443572012c743926ccc958690c419bc8eb75cd081d57.
- O próprio script tem hash separado para vincular o relatório à metodologia executada.
- Os testes e a configuração ESLint não entram no hash da aplicação; o script de medição tem seu próprio hash. Fontes/configuração de runtime/build e lockfile são os itens verificados antes/depois.
- Os tempos são locais, com cache de build existente, sem limitação artificial de CPU/rede. Não há baseline anterior à refatoração ou comparação entre máquinas.

## Números observados

- Build reproduzível: 16.233 s.
- Servidor pronto para responder ao probe: 3.240 s, incluindo inicialização e espera/poll do probe. Não é tempo de carregamento no navegador.
- CSS referenciado nas páginas normais: 20.3 KiB bruto; 5.3 KiB gzip estimado.
- JS moderno referenciado na home: 689.6 KiB bruto; 196.6 KiB gzip estimado.

| Rota | HTTP | TTFB mediana (ms) | TTFB p95 (ms) | JS moderno gzip estimado (KiB) |
| --- | --- | --- | --- | --- |
| / | 200 | 4.02 | 6.71 | 196.6 |
| /login | 200 | 3.62 | 5.07 | 198.3 |
| /cadastro | 200 | 3.18 | 4.18 | 200.1 |
| /trabalhadores | 200 | 3.65 | 4.91 | 200.3 |
| /painel | 200 | 3.23 | 5.03 | 201.6 |
| /minhas-solicitacoes | 200 | 3.65 | 4.83 | 203.1 |
| /meu-perfil | 200 | 3.51 | 4.72 | 203.4 |
| /pedidos/medicao | 200 | 12.32 | 17.11 | 201.3 |
| /trabalhadores/medicao | 200 | 9.75 | 11.22 | 200.4 |
| /trabalhadores/medicao/pedido | 200 | 9.74 | 10.91 | 202.1 |
| /solicitar | 307 | 2.99 | 4.08 | — |
| /rota-inexistente-medicao | 404 | 3.74 | 6.92 | 193.1 |

Os tamanhos da tabela são soma dos arquivos únicos referenciados no HTML, não a transferência observada de uma navegação. Não incluem o ganho de cache entre páginas e não medem chunks adicionais carregados por navegação/prefetch. Legado nomodule fica separado no JSON. O corpo de redirect pode referenciar JS, mas o navegador segue o Location; por isso a tabela não apresenta esse corpo como carga de página.

Rotas privadas medem somente a barreira SSR sem sessão (Verificando acesso), não listas preenchidas, chat, autenticação ou consultas ao banco. Os IDs medicao são identificadores sintéticos para exercitar o roteamento dinâmico; não representam registros reais. O redirecionamento HTTP de solicitar e o 404 esperado foram conferidos separadamente.

TTFB local baixo não demonstra boa experiência móvel nem atende por si só a uma meta de Core Web Vitals. A faixa de JS registrada passa a ser uma linha de base para mudanças futuras. O provider global compartilha código de Auth entre páginas, mas não foi feita uma mudança arquitetural especulativa sem medir custo de execução/hidratação no cliente.

## Validação no navegador de produção

Foi usada a navegação do Computer Use no servidor next start local, com o mesmo código funcional da aplicação. O navegador não recebeu credenciais e nenhuma conta/pedido/mensagem foi criado.

Observado:

- Home e login renderizados, sem erros JavaScript nos logs consultados.
- Cadastro muda entre os papéis; categoria marcada mantém estado controlado.
- Viewport móvel solicitado de 390 × 844: clientWidth e scrollWidth de 375px no cadastro, sem rolagem horizontal. A diferença corresponde à área útil observada com scrollbar.
- Um main no estado observado.
- Acionar o link de salto pelo teclado colocou o foco em conteudo-principal.
- Abrir painel sem sessão terminou em /login.
- Viewport temporário restaurado e servidor encerrado após a validação.

Evidências: [browser-qa.json](performance/browser-qa.json) e [captura do cadastro móvel](performance/cadastro-mobile.jpg).

A ferramenta de navegador não expôs Performance Timeline no escopo de avaliação disponível. Não foram inventados valores de FCP/LCP/CLS/INP, score Lighthouse ou custo de hidratação. Inspeção de árvore de acessibilidade/foco não substitui um teste com leitor de tela.

## Arquivos e decisões

| Arquivo | Responsabilidade |
| --- | --- |
| web/scripts/measure-production.cjs | Build, servidor temporário, GETs, inventário local, estatísticas, hashes, relatório e cleanup reproduzíveis |
| web/package.json | Comando perf:production; build/start existentes preservados |
| web/tests/step6.test.cjs | Regressões de mediana/p95, rejeição de amostras inválidas, separação/deduplicação de assets e restrição ao build local |
| web/eslint.config.mjs | Exceção CommonJS estendida apenas aos scripts locais; regras do código do aplicativo mantidas |
| docs/performance/production.json | Amostras e resultados brutos da execução, sem HTML de usuário, cookies ou credenciais |
| docs/performance/browser-qa.json | Escopo, verificações observadas e limites da validação no navegador |
| docs/performance/cadastro-mobile.jpg | Evidência visual sem dados pessoais preenchidos |
| README.md e docs/FRONTEND-ETAPA-5.md | Índice e continuidade da entrega |

## Verificações finais

- npm test: aprovado, 44 testes (40 anteriores + quatro da medição), zero falhas.
- npm run lint: aprovado, sem erros ou avisos.
- TypeScript completo sem emissão/incremental: aprovado.
- next build padrão: aprovado; relatório reproduzível registra exitCode 0.
- 12 rotas × 20 GETs: status esperados, incluindo redirect/404.
- git diff --check: aprovado.
- Nenhuma versão de dependência ou package-lock.json alterado.

## Estado final e validações que exigem outro ambiente

As seis etapas previstas estão implementadas e documentadas. O build e as verificações locais passaram, com medição reproduzível disponível para novas execuções.

Continuam necessários, antes de afirmar validação ponta a ponta: configuração de Supabase/API em ambiente de teste, cenários autenticados com dados próprios de teste e leituras concorrentes em navegador; auditoria com leitor de tela; medição de Core Web Vitals/Lighthouse em dispositivo/rede representativos e na hospedagem pretendida. Esses itens não foram aprovados implicitamente pelos testes unitários ou pelos tempos de loopback.

Não foram acrescentados retry automático de escrita, desativação de autenticação ou alteração do contrato do backend para facilitar medições. As limitações de confirmação incerta, idempotência entre abas/dispositivos e armazenamento local das etapas anteriores permanecem explícitas.
