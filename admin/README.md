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
