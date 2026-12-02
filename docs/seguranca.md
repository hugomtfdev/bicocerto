# Segurança do BicoCerto

Revisão de 30 de novembro de 2026. Atualize este registro junto com mudanças de autenticação, permissões, campos públicos, armazenamento de sessão ou infraestrutura.

## Cadastro e sessão

A web e o app enviam e-mail e senha ao Supabase Auth. A pré-validação HTTP recebe os dados de perfil e o e-mail. A API ainda aceita o campo de senha dos clientes antigos. O pacote local `shared/cadastro` mantém as regras de senha e a normalização de telefone. Os três builds precisam ter acesso a essa pasta na instalação.

Para novas senhas, a política versionada em [config.toml](../supabase/config.toml) exige seis caracteres, maiúscula, minúscula e dígito. No projeto hospedado, configurar os mesmos valores em Authentication. Um símbolo continua permitido e o dígito é obrigatório. A validação decisiva ocorre no provedor.

O app nativo persiste sessões no Expo SecureStore. Na primeira leitura de uma sessão legada, copia o valor para o cofre do sistema e remove a cópia do AsyncStorage após a gravação. O logout remove as duas cópias. O navegador usa o armazenamento de sessão do cliente Supabase e depende da segurança da origem web. Distribuir um novo build nativo com o módulo SecureStore incluído.

### Recuperação de senha

Na web, **Esqueci minha senha** abre `/redefinir-senha`. O Supabase Auth envia o link pelo modelo padrão **Reset password**. A página valida a sessão do link em um cliente em memória, remove os tokens do endereço e permite definir uma nova senha. A web e o app usam a mesma conta do Supabase, então a senha nova vale nos dois.

No painel do Supabase, em **Authentication → URL Configuration → Redirect URLs**, adicione `https://bicocerto.vercel.app/redefinir-senha` para o site publicado. Para ensaiar na web local, adicione `http://localhost:3000/redefinir-senha` e abra o site nesse mesmo endereço. Use uma conta de teste com um e-mail autorizado da equipe do projeto, pois o envio padrão do Supabase é restrito a esses destinatários. [URLs de redirecionamento](https://supabase.com/docs/guides/auth/redirect-urls) · [Limites do envio padrão](https://supabase.com/docs/guides/auth/testing-auth-flows)

## Autorização e dados

A API valida o bearer token no Supabase Auth. As consultas de perfil próprio e leitura do chat usam o token do usuário e as políticas de linha do PostgreSQL. O chat exige participação no pedido e estado aceito, em andamento ou concluído. A API mantém o cliente administrativo no backend para as demais operações. Nessas operações, o controller responde pela autorização porque a chave administrativa ignora RLS.

O mural usa chave pública e uma função SQL com projeção explícita, busca no banco, agregação de notas e páginas de 30 profissionais. O telefone e o e-mail de cadastro pertencem ao perfil privado. A função pública usa um caminho de busca fixo e nomes de tabela qualificados. Alterações nas colunas de saída exigem revisão de privacidade.

O banco reserva um único papel por conta em uma tabela com chave primária. A reserva ocorre na transação de criação do perfil. Conflitos retornam 409. As falhas do banco têm mensagens públicas estáveis. O middleware trata JSON inválido com 400, excesso de tamanho com 413 e registra somente o evento e método para falhas inesperadas. Revisar separadamente a retenção e captura de corpos e cabeçalhos no proxy e na hospedagem.

A presença guarda o último sinal por conta com perfil. A função `registrar_presenca` só pode ser executada pelo papel autenticado e usa a identidade e o relógio do banco. A tabela tem RLS e a leitura é restrita ao backend. O endpoint de presença aplica a mesma autorização do chat e devolve apenas a atividade do outro participante.

## Implantação

1. Em um banco novo, executar os arquivos de [migrações](../backend/migrations) em ordem de nome. Em um banco existente, conferir o histórico e aplicar somente as migrações pendentes. O esquema inicial destina-se a bancos vazios.
2. A migração de segurança reverte integralmente se uma conta preexistente tiver dois papéis. Resolver a titularidade desses registros antes de reaplicar. Manter um backup recuperável antes da implantação.
3. Configurar no backend a URL do Supabase, a chave pública em `SUPABASE_ANON_KEY`, a chave administrativa em `SUPABASE_SERVICE_ROLE_KEY` e a origem da web. Web e mobile recebem somente chaves públicas. Usar HTTPS nos endpoints publicados.
4. Conferir a política de senha no Auth hospedado. Publicar primeiro o banco, depois a API e os clientes. Verificar no dispositivo a atualização sobre uma sessão antiga, a renovação do token e o logout.

## Evidências e limites

A suíte HTTP do backend usa identidades e dados fictícios. O teste `backend/tests/migracao.local.cjs` executa SQL real em PostgreSQL em memória e verifica exclusividade de papel, projeção do mural e RLS. Rodar ambos em mudanças de autorização. A configuração efetiva do Supabase hospedado, do proxy e do dispositivo precisa ser conferida em cada implantação.
