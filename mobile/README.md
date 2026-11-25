# Aplicativo BicoCerto

Projeto Expo independente. Usar a versão de Expo Go para **SDK 57** nos Androids:
https://expo.dev/go?sdkVersion=57&platform=android&device=true

## Preparação

1. Instalar dependências com `npm ci` dentro desta pasta.
2. Copiar `.env.example` para `.env` somente se o arquivo local ainda não existir.
3. Preencher URL e chave pública do Supabase. Configurar `EXPO_PUBLIC_API_URL` com `http://IP-DO-PC:3333` para celular físico.
4. Iniciar o backend e conferir `/health` no navegador do celular.
5. Executar `npm run check` para conferir compatibilidade nativa e TypeScript.
6. Executar `npm start -- --lan` e escanear o QR com o Expo Go compatível.

Após trocar dependências nativas: parar o Expo e iniciar com `npm start -- --lan --clear`; fechar e reabrir o projeto no celular para carregar o novo bundle.

## Dependências nativas

Preferir `npx expo install nome-do-pacote`, que seleciona versões compatíveis com o SDK. Não escolher a versão mais recente do npm sem conferir a compatibilidade com o módulo nativo incluído no Expo Go.

Em 11/11/2026, AsyncStorage 3.1.1 causou `Native module is null, cannot access legacy storage`. Corrigido para 2.2.0, versão esperada pelo SDK 57. Também foram alinhados Expo (57.0.32), React Native (0.86.3), Safe Area Context (~5.7.0) e Screens (~4.26.0). O projeto permanece no SDK 57.

Verificações de computador não substituem testes no celular. Validar o fluxo entre contas, persistência de sessão, recusa e cancelamento nos dispositivos usados para a apresentação.

## Ensaio com dois Androids

Para testar as alterações deste código em um APK, gere uma nova build a partir da pasta `mobile` com `npx eas-cli build --platform android --profile preview`. O perfil usa a API publicada. Configure `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY` no ambiente `preview` do EAS, fora do Git. Instale a mesma build nos dois aparelhos e use duas contas de teste distintas (trabalhador e contratante).

1. No contratante, escolha a categoria atendida pelo trabalhador de teste e envie um pedido com uma descrição identificável. No painel do trabalhador, puxe para atualizar e confira se o pedido aparece como pendente. Confirme que o botão **Abrir conversa** ainda não aparece em nenhum aparelho.
2. Aceite no painel do trabalhador. No contratante, puxe para atualizar o histórico e confirme o status **Aceito**. Abra a conversa nos dois aparelhos e envie uma mensagem de teste de cada lado, usando dados fictícios. Cada mensagem deve aparecer uma vez no outro aparelho após a atualização automática.
3. Volte ao painel do trabalhador, toque em **Iniciar** e depois em **Concluir**. Após cada ação, atualize o histórico no contratante e confira **Em andamento** e **Concluído**. Reabra a conversa do pedido concluído e confira se as mensagens continuam disponíveis.
4. Em pedidos separados, confira a recusa de um pedido pendente pelo trabalhador e o cancelamento de um pedido pendente ou aceito pelo contratante. Atualize as listas e confirme o status final e a ausência do botão de conversa.

Registre a identificação da build, os modelos e versões do Android, a etapa, o resultado observado e a evidência, sem incluir credenciais ou dados pessoais. A publicação e a seleção de uma oferta do catálogo e a avaliação após a conclusão continuam disponíveis na web e ficam pendentes no Android. No passo 1, o pedido Android é feito diretamente ao trabalhador filtrado por categoria.
