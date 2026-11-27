# BicoCerto · Validação e demonstração

Revisão local de 27/11/2026. Base `main` em `2bf71e9`, com alterações de trabalho posteriores ao commit. A conferência inicial encontrou 16 arquivos rastreados modificados e seis novos, incluindo telas Android de perfil, conversa e avaliação. O plano e o DER estavam disponíveis na pasta. O banner e o pré-projeto não acompanharam os arquivos. Os compromissos acadêmicos abaixo seguem o registro no plano.

O bundle Android/Hermes conferido foi `index-6c6d02b731c620cd74963793642e7626.hbc`. A assinatura SHA-256 dos 59 arquivos TS, TSX, CSS e SQL em `backend/src`, `backend/migrations`, `web/src` e `mobile/src` foi `5876c4081e7fc53120caa9895d13353b8f064a0046e0aa98c4914f3dfe120612`. O cálculo usa caminhos relativos com barra normal, na ordem dos caminhos no Windows, quebras LF e separador nulo após cada caminho e conteúdo.

## Percurso entregue

| Pessoa | O que consegue fazer |
|---|---|
| Visitante | Abrir o mural, usar os cinco atalhos, buscar por nome ou título de oferta e abrir um perfil por URL. Ver serviços, cidade, apresentação, avaliações e somente os contatos autorizados. |
| Trabalhador | Publicar o primeiro serviço pelo painel, completar a descrição depois, conferir o perfil e compartilhar o link web. Em Meu perfil, conferir o telefone com DDD, marcar os canais e salvar. |
| Morador com conta | Retomar o profissional escolhido após entrar, enviar o pedido, acompanhar o histórico, conversar após o aceite e avaliar o atendimento concluído. |
| Trabalhador com pedidos | Ver primeiro os pedidos pendentes, aceitar ou recusar e, após aceitar, abrir a conversa, iniciar e concluir o serviço. |

O morador pode cancelar enquanto o pedido está pendente ou aceito. Ligação e WhatsApp abrem o aplicativo correspondente. O histórico e a avaliação pertencem aos pedidos feitos pelo BicoCerto.

## Banco e compatibilidade

1. Em uma base de teste nova, crie o esquema inicial documentado no DER. Para uma base de teste já existente, confira se a tabela `public.workers` corresponde ao DER.
2. Execute integralmente o arquivo [20261126_contatos_publicos.sql](../backend/migrations/20261126_contatos_publicos.sql) no SQL Editor da **base de teste**. A transação acrescenta duas colunas booleanas com `NOT NULL DEFAULT false`. Perfis antigos recebem ambas desativadas. Reaplicar o arquivo preserva as escolhas já salvas.
3. Confira os resultados agregados logo após a primeira aplicação, antes de autorizar qualquer canal. Ambas as contagens devem ser zero.

```sql
select count(*) filter (where divulgar_ligacao) as com_ligacao,
       count(*) filter (where divulgar_whatsapp) as com_whatsapp
from public.workers;
```

4. Use a API nova com o esquema migrado, depois a web e o Android novos. As tabelas continuam com RLS. A leitura pública passa por `GET /api/workers` e `GET /api/workers/:id`. O mural omite números. O detalhe devolve `contatos: {}` quando ambos os canais estão desligados e envia somente os links autorizados quando ligados. O e-mail e o telefone bruto de cadastro ficam na conta privada.
5. As rotas anteriores de edição, cadastro e atendimento continuam disponíveis. O cliente antigo pode salvar a apresentação sem enviar preferências de contato. Antes de uma atualização em produção, repetir o ciclo de pedido com o APK instalado contra uma API de homologação. A versão do APK instalado não foi identificada neste ensaio.

O link compartilhado usa a rota HTTPS `/trabalhadores/<id>` no domínio web do projeto. Para um ensaio entre celulares antes da publicação, configure `NEXT_PUBLIC_WEB_URL` e `EXPO_PUBLIC_WEB_URL` com a mesma origem HTTPS de homologação no momento de gerar os clientes. Essa origem deve servir a web nova. Configure também os clientes para a API e o Supabase de homologação. O domínio padrão é `https://bicocerto.vercel.app`. A versão servida nesse domínio não fez parte do ensaio.

## Verificações executadas

Windows, Node 24.13.1, npm 11.8.0, Express 4.22.3 e cliente Supabase 2.112.3. Web com Next 16.4.6. Android com Expo 57.0.34, React Native 0.86.3 e TypeScript 6.0.3.

| Verificação | Ambiente e resultado |
|---|---|
| API e permissões | `npm test` no backend compilou a API e passou nos 10 testes contabilizados pelo Node. O roteador e os middlewares rodaram por HTTP em loopback. Auth e armazenamento foram simulados. Foram exercitados os dois canais em todas as combinações, a retirada do último contato, as rotas privadas e as regras de autoria. |
| Atendimento | Os testes percorreram pedido direcionado, aceite, mensagens dos dois participantes, início, conclusão, avaliação única e releitura do histórico. Também verificaram recusa, cancelamento, bloqueio de terceiros, avaliação antecipada e aceite concorrente após cancelamento. |
| Migração | O esquema do DER e o SQL da migração rodaram em PostgreSQL local em memória com PGlite 0.6.0, motor 19.0. Perfil anterior e perfil novo começaram com os contatos ocultos. A reaplicação preservou consentimento existente. Uma role de visitante com permissão de SELECT viu zero linhas sob RLS. |
| Web no navegador | Chrome 158, Playwright Core 1.65.1, duas sessões isoladas, build local e API Express com dados fictícios. A trabalhadora publicou a oferta e o teste capturou a URL do compartilhamento. O visitante abriu o caminho dessa URL no servidor local, buscou, verificou a presença e a retirada do WhatsApp, entrou e pediu ao profissional escolhido. As duas sessões conversaram e reabriram o histórico com a nota depois da conclusão. O envio de e-mail de confirmação e o seletor nativo de compartilhamento ficaram fora da simulação. |
| Acessibilidade web | As cinco telas de demonstração passaram na conferência de largura com viewport de 390 × 844 e texto a 200% do tamanho padrão do projeto. O teste percorreu o mural com Tab, verificou o contorno visível de foco e abriu o perfil com Enter. Uma quebra no cadastro de serviço foi corrigida e o percurso foi repetido. |
| Build web | ESLint e `npm run build` passaram. O build usa Webpack. Nesta máquina o Turbopack falhou ao iniciar o processo de CSS mesmo fora do sandbox. |
| Android | Tipagem aprovada. O mapa de dependências do SDK local indicou versões compatíveis em modo offline. O Expo exportou o bundle Android/Hermes. A inspeção de código cobriu rótulos, papéis e estado de seleção. |

### Como repetir os testes locais

Os testes da API rodam com `npm --prefix backend test` na raiz. Para Android, rode `npm --prefix mobile run typecheck` na raiz e `npx expo export --platform android` na pasta mobile. Para a web, use `npm --prefix web run lint` e `npm --prefix web run build`.

Os dois ensaios opcionais usam dependências temporárias fora do repositório. Para reproduzir no PowerShell, use uma pasta temporária própria e indique o executável do Chrome local. O teste web usa as portas locais 4381 (interceptada) e 4382 (Next). Ele cria as identidades em memória e bloqueia requisições de página a outras origens.

```powershell
$qa = Join-Path $env:TEMP ("bicocerto-qa-" + [guid]::NewGuid())
npm install --prefix $qa --ignore-scripts --no-audit --no-fund @electric-sql/pglite@0.6.0 playwright-core@1.65.1
$env:NODE_PATH = Join-Path $qa 'node_modules'
$env:BICOCERTO_BROWSER = 'C:\Program Files\Google\Chrome\Application\chrome.exe'
$env:NEXT_PUBLIC_API_URL = 'http://127.0.0.1:4381'
$env:NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:4381'
$env:NEXT_PUBLIC_SUPABASE_ANON_KEY = 'local-test-placeholder'
npm --prefix backend run build
npm --prefix web run build
node --test backend/tests/migracao.local.cjs backend/tests/web.local.cjs
```

## Roteiro de cinco minutos para a banca

Prepare duas contas fictícias em homologação. Use Lia Demonstração para a trabalhadora e Rui Demonstração para o morador. Use um número reservado ao ensaio. No teste automatizado o número é fictício e nenhuma chamada ou mensagem externa é enviada.

| Tempo | Ação | O que mostrar |
|---|---|---|
| 0:00–1:00 | No Android de Lia, abrir o painel vazio, tocar em **Adicionar serviço**, escolher **Encanamento**, digitar **Troca de torneira** e publicar. Em **Meu perfil**, conferir o número, autorizar somente WhatsApp e salvar. | Confirmação, **Ver como ficou** e **Compartilhar meu perfil**. |
| 1:00–1:45 | Abrir o link no navegador do morador, em sessão sem conta. Mostrar o serviço e o botão de WhatsApp. Voltar ao mural e buscar “torneira”. | Perfil direto, busca por oferta, ausência do botão Ligar e possibilidade de contato sem cadastro. |
| 1:45–2:30 | Escolher **Fazer pedido pelo BicoCerto**, entrar como Rui e descrever “A torneira da cozinha está pingando”. | Retorno ao mesmo profissional, oferta selecionada e pedido aguardando resposta. |
| 2:30–3:30 | No painel de Lia, aceitar e abrir a conversa. Enviar “Posso visitar à tarde”. Em Meus pedidos de Rui, abrir a conversa e responder “Combinado”. | Comunicação vinculada ao pedido e acesso pelos dois participantes. |
| 3:30–4:15 | No painel, tocar em **Iniciar serviço** e **Concluir serviço**. Confirmar a conclusão. | Próxima ação e mudança de estado por escrito. |
| 4:15–5:00 | Em Meus pedidos, avaliar com cinco estrelas e reabrir o histórico. Abrir o perfil público novamente. | Nota no histórico e avaliação pública do atendimento concluído. |

## Validação que exige aparelho ou participantes

- No Android instalado, testar fonte ampliada e TalkBack nas cinco telas. Registrar se o leitor anuncia o título, os campos e os canais marcados e se os botões continuam alcançáveis com o teclado aberto.
- Compartilhar pelo seletor nativo do Android e abrir o endereço em outro celular sem o app. Testar discador e WhatsApp, inclusive quando o aplicativo de contato estiver indisponível. Desativar cada opção, reabrir o perfil e repetir a consulta.
- Repetir o percurso entre Android e web contra o mesmo Supabase de homologação, com login e armazenamento reais de teste. Reabrir os aplicativos e o histórico. Se houver dois celulares, repetir também entre eles. Registrar versões dos aparelhos, do APK e da API.
- Pedir a uma pessoa que nunca usou o BicoCerto que publique a primeira oferta sem instruções. Registrar tempo, hesitações, erros e se conseguiu corrigi-los. A avaliação de utilidade pelo público de Morro Agudo e de impacto social depende dessa observação.
