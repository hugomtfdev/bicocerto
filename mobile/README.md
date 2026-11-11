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
