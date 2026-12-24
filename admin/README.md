# Configurar o painel de administração

O painel não funciona até o Firebase estar configurado. Não guardes dados de
clientes enquanto as regras de segurança não estiverem publicadas e testadas.

1. Cria um projeto na [consola Firebase](https://console.firebase.google.com/) e
   regista uma aplicação Web. Copia a configuração da aplicação para
   `firebase-config.js`. A configuração Web não é uma palavra-passe; nunca
   coloques chaves privadas ou credenciais de serviço nesse ficheiro.
2. Em **Authentication > Sign-in method**, ativa o fornecedor **Google**.
   Em **Settings > Authorized domains**, adiciona o domínio do site e, para
   testes locais, o domínio usado no navegador, como `localhost`.
3. Cria uma base de dados **Cloud Firestore** em modo de produção, com as
   regras iniciais que impedem o acesso. Publica os ficheiros do painel ou
   usa um servidor HTTP local e inicia sessão com a tua conta Google.
   Em **Authentication > Users**, copia o UID da conta que acabou de entrar.
4. Nas regras
   do Firestore, copia o conteúdo de `firestore.rules`, substitui
   `SUBSTITUIR_PELO_UID_DO_ADMINISTRADOR` pelo UID do teu utilizador e publica
   as regras. Não uses regras abertas nem regras que permitam acesso a todos
   os utilizadores autenticados.
5. No simulador de regras, confirma que o teu UID com o fornecedor Google pode
   ler, criar e atualizar documentos
   em `websites` e que um utilizador sem sessão ou com outro UID é bloqueado.
6. Abre `/admin/` pelo site e verifica que consegues consultar os websites.
   Abrir o ficheiro diretamente não carrega os módulos.

O painel usa Authentication para o login e Firestore para guardar os websites.
As regras são a proteção dos dados: esconder a página ou exigir login apenas na
interface não substitui as regras. A sessão termina ao fechar o navegador.
O link Admin na navegação aparece apenas quando a sessão pode consultar
`websites` segundo as regras do Firestore.
A navegação guarda o último aspeto no navegador para evitar mudanças visuais
ao carregar; o acesso continua a ser verificado pelo Firebase.
Não guardes palavras-passe, chaves Stripe ou outros segredos nas notas.
O painel permite criar, consultar e editar websites; a remoção ainda não está
disponível.

### Mensagem pública

`mouse.html` mostra a última mensagem partilhada e permite que qualquer visitante
a substitua, sem iniciar sessão. Para ativar a página, acrescenta a regra
`publicMessages/latest` de `firestore.rules` às regras publicadas, preservando
as restantes regras e o UID real do administrador. Publica-as na consola
Firebase e confirma no simulador que apenas esse documento pode ser lido ou
escrito publicamente, que a listagem e eliminação são bloqueadas e que textos
vazios ou com mais de 500 caracteres são rejeitados.

As mensagens são públicas e não são moderadas. Qualquer pessoa pode sobrescrevê-las
ou gerar tráfego e custos no Firestore; as regras não limitam a frequência dos
pedidos. Avalia a proteção contra abuso e os custos antes de publicar. O documento
contém apenas a mensagem atual; backups ou configurações de histórico do Firestore
podem conservar versões anteriores.

### Listagem de contas

Em **Accounts**, o painel lista as contas do Firebase Authentication, mesmo
quando ainda não têm telefone. A lista é carregada em páginas de 20 contas;
o telefone vem de `accountProfiles`. O acesso passa pelo Worker, que exige
simultaneamente um UID autorizado em `ADMIN_UIDS` e um token Firebase válido
com permissão de leitura de `websites` nas regras do Firestore. Mantém essa
permissão restrita aos administradores.

Para ativar a listagem, configura no Worker:

- `FIREBASE_PROJECT_ID`, `FIREBASE_SERVICE_ACCOUNT_EMAIL` e o secret
  `FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY` da mesma conta de serviço usada pelo
  Worker para o Firestore.
- `ADMIN_UIDS` com os UIDs dos administradores separados por vírgulas. Usa os
  UIDs de **Authentication > Users**, não emails.
- Na Google Cloud, concede à conta de serviço a permissão
  `firebaseauth.users.get` para listar contas, além das permissões Firestore já
  necessárias. Usa um papel personalizado mínimo, sem permissões para ler
  hashes de palavras-passe nem gerir contas.

Publica o Worker e o painel juntos. Confirma com uma conta administradora que
os dados e a paginação funcionam; testa também que um utilizador normal e um
pedido sem sessão não conseguem aceder a `/api/admin/accounts`. Cada página
consulta até 20 perfis no Firestore e está sujeita às respetivas quotas.

### Telefone da conta

O perfil guarda o número de contacto em `accountProfiles/{uid}`. Não é um
número verificado e não deve ser usado para autenticação. Para ativar a
funcionalidade, acrescenta a regra `accountProfiles` de `firestore.rules` às
regras atualmente publicadas, preservando as restantes regras e o UID real do
administrador; publica-as na consola Firebase. No simulador, confirma que cada
utilizador só pode ler e alterar o seu próprio documento e que outros
utilizadores e visitantes sem sessão são bloqueados, incluindo ao listar
documentos. Testa também a criação e alteração do número no perfil.

## Checkout Stripe em teste

O fluxo normal de `plans.html` continua a abrir o email. O checkout embebido
está acessível apenas com `?stripe_test=1` e avisa que não há cobrança real.
O Worker só aceita chaves Stripe de teste e não implementa pagamentos reais
nem cobrança automática dos 20 €/ano. O domínio indicado é guardado para
tratamento manual, não é registado automaticamente.

Antes de ativar o teste:

1. O `wrangler.jsonc` configura o Worker `tiagodev`, o `worker.js` e os assets
   estáticos da raiz, além do domínio personalizado `tiagodev.com` já associado
   a esse Worker. O workflow de GitHub Actions publica o código e o site juntos
   e mantém esse domínio; não altera o DNS.
2. No Firestore `tiagodev-28744`, verifica que as regras bloqueiam acesso
   público à coleção `pendingPlanPayments`. Configura uma política TTL para
   o campo `expiresAt` dessa coleção antes de testar: os dados pendentes
   expiram após 14 dias e o Firestore elimina-os de forma assíncrona.
   Confirma também que o painel só é acessível ao administrador.
3. Cria uma conta de serviço Google dedicada, com as permissões Firestore
   necessárias para criar, ler e eliminar documentos. Contas de serviço usam
   IAM e ignoram as regras do Firestore; restringe o seu acesso ao mínimo e
   protege a chave privada. Os testes criam websites identificados como
   **Teste — sem cobrança real** no mesmo projeto usado pelo painel.
4. Configura no Worker as variáveis `FIREBASE_PROJECT_ID`,
   `FIREBASE_SERVICE_ACCOUNT_EMAIL` e `STRIPE_PUBLISHABLE_KEY` (`pk_test_…`).
   Guarda como **secrets**, nunca no Git ou no chat, a chave privada em
   `FIREBASE_SERVICE_ACCOUNT_PRIVATE_KEY`, a chave Stripe de teste em
   `stripe_secret_key` e, após o passo seguinte, `STRIPE_WEBHOOK_SECRET`.
5. Na Stripe em modo de teste, cria um webhook para
   `https://tiagodev.tiagorgc2002.workers.dev/api/plans/test-webhook`,
   com snapshot events `checkout.session.completed` e
   `checkout.session.async_payment_succeeded`, usando a versão de API
   `2026-11-18.endive`. Guarda o signing secret desse endpoint como o secret
   `STRIPE_WEBHOOK_SECRET`. Não uses credenciais nem eventos live.
6. Adiciona o binding de rate limiting `PLAN_TEST_RATE_LIMITER`, com um
   `namespace_id` numérico exclusivo na conta e `simple` com `limit: 5` e
   `period: 60`. É aplicado por localização, globalmente e por IP, pelo que
   não constitui um limite global estrito. A configuração equivalente no
   Wrangler usa `ratelimits`; não substituas a configuração existente do
   Worker sem a rever. Verifica também a proteção contra abuso e o custo.
7. Só depois de configurar e verificar tudo, define `PAYMENTS_TEST_ENABLED`
   como `true`. A sua ausência ou `false` impede novos checkouts; mantém o
   webhook e os seus secrets configurados até todos os pagamentos pendentes
   terem sido processados.
8. Abre `https://tiagodev.com/plans.html?stripe_test=1`, escolhe um plano e
   usa os dados de teste da Stripe. Confirma que o webhook foi entregue e que
   o registo aparece no painel como teste. Testa também falhas de pagamento
   e entregas duplicadas. O teste não altera nem elimina os websites existentes.

O Worker permite pedidos do site e dos portos locais listados no próprio
ficheiro. Se o servidor local usar outro porto, ajusta a lista antes de testar.
Para produção são necessários uma implementação live separada, proteção
adequada contra abuso e testes completos antes de aceitar cobranças reais.

## Publicação automática do Worker

O workflow `.github/workflows/deploy-worker.yml` testa e publica o Worker e os
assets estáticos da raiz em cada push para `main`; também pode ser iniciado
manualmente em GitHub Actions. Usa Wrangler e a configuração
`wrangler.jsonc`, incluindo as exclusões de `.assetsignore`. O segredo
`CLOUDFLARE_API_TOKEN` tem de estar configurado no repositório, com acesso de
edição limitado ao Worker `tiagodev`; sem ele, o deploy falha antes de contactar
a Cloudflare. Wrangler mantém os secrets existentes e `keep_vars` preserva as
variáveis do Dashboard. Não publiques até verificares o workflow e as rotas.
