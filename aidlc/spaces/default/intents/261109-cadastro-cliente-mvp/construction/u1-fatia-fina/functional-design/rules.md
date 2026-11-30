# Regras de Negócio — u1-fatia-fina

Regras da fatia fina definida em `unit-of-work.md`. As fontes são os requisitos de `requirements.md`, os blocos de `components.md`, o contrato de `contract-summary.md` e as respostas Q1 a Q7 de `functional-design-questions.md`. Todas as regras valem no programa de negócio, mesmo quando a tela também as aplica.

## Fonte de verdade

```yaml
rules:
  - id: BR1.1
    statement: Login e senha corretos de conta ativa abrem uma sessão e levam à tela inicial do perfil.
    category: authorization
    appliesTo: Sessao
    trigger: pedido de entrada
    logic: "SE a conta existe, está ativa, não está bloqueada e a senha confere ENTÃO abrir sessão, zerar tentativasErradas e informar os perfis e se a troca de senha é obrigatória. Quem tem os dois perfis vê as ações dos dois."
    violation: ver BR1.2
    source: FR1.1, FR1.2
  - id: BR1.2
    statement: Toda recusa de entrada usa a mesma resposta.
    category: authorization
    appliesTo: Sessao
    trigger: pedido de entrada recusado
    logic: "SE o login não existe, a senha não confere, a conta está bloqueada ou desativada ENTÃO recusar com CREDENCIAIS_INVALIDAS e a mesma mensagem."
    violation: 401 CREDENCIAIS_INVALIDAS
    source: FR1.1, FR1.6, NFR4
  - id: BR1.3
    statement: Sem sessão válida nenhuma tela nem operação é entregue.
    category: authorization
    appliesTo: todas as operações, exceto entrar
    trigger: qualquer chamada
    logic: "SE não há sessão válida ENTÃO recusar; a interface leva ao login."
    violation: 401 SEM_SESSAO
    source: FR1.1
  - id: BR1.4
    statement: A senha inicial precisa ser trocada antes de qualquer outra função.
    category: constraint
    appliesTo: Usuario
    trigger: qualquer chamada com senhaTemporaria verdadeira
    logic: "SE senhaTemporaria ENTÃO aceitar só trocar a senha e sair. A troca exige a senha atual correta e uma nova com pelo menos 8 caracteres [assumption], diferente da atual [assumption]. Senha atual errada na troca não conta para o bloqueio [assumption]."
    violation: "403 TROCA_DE_SENHA_OBRIGATORIA; 400 SENHA_FORA_DA_REGRA (nova senha) ou CAMPO_INVALIDO (senha atual)"
    source: FR1.6
  - id: BR1.5
    statement: Cinco senhas erradas seguidas bloqueiam o login por 15 minutos.
    category: constraint
    appliesTo: Usuario, ControleDeTentativas
    trigger: senha errada
    logic: "SE é o quinto erro seguido ENTÃO bloquear até agora mais 15 minutos. Enquanto agora < bloqueadoAte, recusar sem conferir a senha e sem estender o prazo [assumption]. A partir de bloqueadoAte, liberar e recomeçar a contagem [assumption]. Acesso correto zera a contagem [assumption]. Logins que não existem seguem a mesma contagem [assumption]. Erros simultâneos são todos contados."
    violation: ver BR1.2
    source: FR1.6
  - id: BR1.6
    statement: A sessão encerra após 15 minutos sem uso.
    category: constraint
    appliesTo: Sessao
    trigger: qualquer chamada autenticada
    logic: "SE agora menos ultimaAtividadeEm >= 15 minutos ENTÃO a sessão acabou; SENÃO atualizar ultimaAtividadeEm. O aviso antes do fim é da U2."
    violation: 401 SEM_SESSAO
    source: FR1.5
  - id: BR1.7
    statement: Cada ação exige o perfil correspondente, conferido a cada chamada.
    category: authorization
    appliesTo: todas as operações
    trigger: qualquer ação
    logic: "Abrir e enviar cadastro: só setorDeCadastro. Ver a fila e aceitar: só backoffice. Consultar CPF, consultar os processos de um cliente e abrir um processo: os dois [assumption]. A ação sem permissão não é oferecida na tela e é recusada se chamada direto. Alterar, cancelar e reabrir não são oferecidos a ninguém na U1 e, quando existirem, não valem para o backoffice."
    violation: 403 SEM_PERMISSAO; nada muda
    source: FR1.2, FR5.3
  - id: BR1.8
    statement: Não há perfil nem tela de administração de usuários.
    category: policy
    appliesTo: Usuario
    trigger: sempre
    logic: "O sistema não oferece operação para criar conta, atribuir perfil ou desativar conta; isso é feito pela carga externa."
    violation: não aplicável (a função não existe)
    source: FR1.4
  - id: BR1.9
    statement: Situação e perfis da conta são lidos a cada chamada.
    category: authorization
    appliesTo: Sessao, Usuario
    trigger: qualquer chamada autenticada
    logic: "SE a conta foi desativada ENTÃO recusar mesmo com sessão aberta [assumption]. Mudança de perfil vale na chamada seguinte [assumption]."
    violation: 401 SEM_SESSAO ou 403 SEM_PERMISSAO
    source: FR1.2, FR1.6
  - id: BR2.1
    statement: CPF só é válido com 11 dígitos, não todos iguais, e dígitos verificadores corretos.
    category: validation
    appliesTo: Cliente.cpf
    trigger: consultar CPF e abrir cadastro
    logic: "A tela remove a pontuação. SE não há 11 dígitos, os 11 são iguais ou os verificadores não conferem ENTÃO 'CPF inválido'; não consultar nem permitir cadastrar."
    violation: 400 CPF_INVALIDO, inclusive para menos de 11 dígitos
    source: FR2.3
  - id: BR2.2
    statement: CPF sem cadastro permite ao Setor de Cadastro iniciar um novo cadastro.
    category: policy
    appliesTo: tela de consulta
    trigger: consulta sem cliente encontrado
    logic: "SE não há cliente ENTÃO mostrar que não há cadastro; oferecer iniciar o cadastro só a quem tem o perfil setorDeCadastro."
    violation: ver BR1.7
    source: FR2.1, FR2.2
  - id: BR2.3
    statement: A consulta considera só os cadastros deste sistema.
    category: policy
    appliesTo: Cliente
    trigger: consulta de CPF
    logic: "Nenhum outro sistema é consultado."
    violation: não aplicável
    source: FR2.1
  - id: BR2.4
    statement: Um cadastro só é aberto depois da consulta do mesmo CPF na sessão.
    category: constraint
    appliesTo: ConsultaRealizada, Processo
    trigger: abrir e enviar cadastro
    logic: "SE não há ConsultaRealizada para a sessão atual e o CPF ENTÃO recusar. Consulta de um CPF válido na mesma sessão basta [assumption]."
    violation: "400 CAMPO_INVALIDO no campo cpf, com a mensagem 'consulte o CPF antes de cadastrar' [assumption]"
    source: FR2.1
  - id: BR2.5
    statement: CPF com cliente Novo ou Ativo, ou com processo aberto, é cadastro já iniciado.
    category: policy
    appliesTo: tela de consulta
    trigger: consulta com cliente encontrado
    logic: "As telas comuns consultam o cliente (Clientes) e os processos dele (Processos) e juntam o resultado. SE o cliente é Novo ou Ativo, ou há processo aberto (mesmo com cliente Cancelado) ENTÃO mostrar status do cliente, status do processo aberto se houver, a mensagem 'cadastro já iniciado' e o link para os dados; não oferecer novo cadastro nem ação que abra outro processo. O destino do link é a tela da U7."
    violation: não aplicável (a ação não é oferecida; ver também BR4.5)
    source: FR2.4, FR2.6
  - id: BR2.6
    statement: Consulta incompleta não libera o cadastro.
    category: constraint
    appliesTo: tela de consulta
    trigger: falha em uma das duas chamadas
    logic: "SE a consulta do cliente ou a dos processos falhar ENTÃO mostrar o erro, oferecer tentar de novo e não oferecer novo cadastro."
    violation: não aplicável
    source: FR2.4
  - id: BR3.1
    statement: Nome e CPF são obrigatórios; os demais campos são opcionais.
    category: validation
    appliesTo: Processo.dadosNovos
    trigger: abrir e enviar cadastro
    logic: "Os textos perdem os espaços das pontas. SE o nome fica vazio ou falta o CPF ENTÃO recusar. Nenhum campo passa do tamanho máximo de entities.md [assumption]."
    violation: 400 CAMPO_INVALIDO com a lista dos campos
    source: FR3.1
  - id: BR3.2
    statement: E-mail informado segue o formato nome@dominio.
    category: validation
    appliesTo: Processo.dadosNovos.email
    trigger: e-mail preenchido
    logic: "SE não há um único @ com texto antes e depois, ou há espaço ENTÃO recusar."
    violation: 400 CAMPO_INVALIDO
    source: FR3.2
  - id: BR3.3
    statement: Telefone, data de nascimento, CEP e UF informados precisam ser válidos.
    category: validation
    appliesTo: Processo.dadosNovos
    trigger: campo preenchido
    logic: "Telefone, depois de retirar a pontuação: DDD de 2 dígitos sem zero, mais 8 dígitos ou 9 dígitos começando com 9; sem lista de DDDs. O número de 8 dígitos não tem outra restrição. Data de nascimento: data que existe e não posterior a hoje no horário de Brasília [assumption]; hoje é aceito. CEP: 8 dígitos. UF: uma das 27 siglas."
    violation: 400 CAMPO_INVALIDO com a mensagem de cada campo
    source: FR3.2
  - id: BR3.4
    statement: Endereço é tudo ou nada, com complemento sempre opcional.
    category: validation
    appliesTo: Processo.dadosNovos (endereço)
    trigger: algum campo de endereço preenchido, inclusive complemento
    logic: "SE qualquer campo de endereço está preenchido ENTÃO cep, logradouro, numero, bairro, cidade e uf são obrigatórios."
    violation: 400 CAMPO_INVALIDO com cada campo que falta
    source: FR3.2
  - id: BR3.5
    statement: O primeiro cadastro aceito pelo sistema cria um cliente Novo e o primeiro processo dele.
    category: policy
    appliesTo: Cliente, Processo
    trigger: abrir e enviar válido
    logic: "Criar Cliente com status novo, com o CPF e sem dados atuais, e Processo do tipo novoCadastro com idProcesso único no sistema. 'Processo 1' significa que é o primeiro processo do cliente; o número 1 não é guardado nem mostrado."
    violation: ver BR4.4 e BR4.5
    source: FR3.1, FR7.6
  - id: BR4.1
    statement: Abrir e enviar um cadastro novo é uma única operação, tudo ou nada.
    category: constraint
    appliesTo: Cliente, Processo, Envio, RegistroHistorico
    trigger: Enviar para Backoffice em cadastro novo
    logic: "Gravar juntos o cliente, o processo já em enviadoParaBackoffice, o envio e o histórico. SE qualquer parte falhar ENTÃO nada fica gravado e a tela mantém o que foi digitado. Reenvio a partir de Rascunho ou Devolvido para correção chega na U3 e na U4."
    violation: erro devolvido à tela; nada gravado
    source: FR3.4, FR4.1
  - id: BR4.2
    statement: Depois do envio a tela confirma o cadastro e o novo status.
    category: policy
    appliesTo: tela de cadastro
    trigger: envio concluído
    logic: "Mostrar o aviso de cadastro realizado, o status Enviado para Backoffice e o número do processo [assumption]. O botão para a tela de status chega com a U7."
    violation: não aplicável
    source: FR4.1
  - id: BR4.3
    statement: Todo envio registra quem enviou e quando.
    category: policy
    appliesTo: Envio
    trigger: envio concluído
    logic: "Criar um Envio com o usuário da sessão e o instante do servidor."
    violation: falha ao registrar desfaz o envio (BR4.1)
    source: FR4.2
  - id: BR4.4
    statement: Envio com dado inválido é recusado e mostra o que corrigir.
    category: validation
    appliesTo: Processo
    trigger: abrir e enviar
    logic: "Aplicar BR2.1 e BR3.1 a BR3.4 e devolver todos os erros de uma vez; a tela mantém o que foi digitado."
    violation: 400 com a lista de campos; nada gravado
    source: FR3.2, FR4.1
  - id: BR4.5
    statement: Um CPF tem um único cliente e um cliente tem no máximo um processo aberto.
    category: constraint
    appliesTo: Cliente.cpf, Processo
    trigger: abrir e enviar
    logic: "SE já existe cliente com o CPF ENTÃO recusar, inclusive quando dois envios do mesmo CPF chegam juntos ou o botão é acionado duas vezes: só o primeiro grava."
    violation: 409 CADASTRO_JA_INICIADO
    source: FR7.5, FR7.6
  - id: BR4.6
    statement: A fila do Backoffice mostra todos os processos em Enviado para Backoffice, e só eles.
    category: policy
    appliesTo: Processo
    trigger: abrir a fila
    logic: "Listar de qualquer usuário, do envio mais antigo ao mais novo, desempatando pelo idProcesso [assumption]. Processo decidido sai da fila. Fila vazia mostra mensagem própria, diferente de erro. Sem paginação na U1 [assumption]."
    violation: não aplicável
    source: FR4.3
  - id: BR4.7
    statement: Qualquer usuário do Backoffice analisa qualquer processo da fila.
    category: authorization
    appliesTo: Processo
    trigger: abrir um processo da fila
    logic: "Não há atribuição nem reserva para abrir. A análise mostra os dados propostos, só para leitura."
    violation: não aplicável
    source: FR4.3, FR5.3
  - id: BR4.8
    statement: A fila é exclusiva do perfil Backoffice.
    category: authorization
    appliesTo: Processo
    trigger: pedir a lista por status
    logic: "SE o pedido é a lista de enviadoParaBackoffice sem idCliente e falta o perfil backoffice ENTÃO recusar [assumption]. A lista dos processos de um cliente (com idCliente) vale para os dois perfis. Lista sem nenhum filtro não é aceita na U1 [assumption]."
    violation: "403 SEM_PERMISSAO; sem filtro: 400 CAMPO_INVALIDO"
    source: FR1.2, FR4.3
  - id: BR5.1
    statement: Aceitar um novo cadastro conclui o processo, ativa o cliente e torna atuais os dados propostos.
    category: policy
    appliesTo: Processo, Cliente
    trigger: aceite com publicação confirmada
    logic: "Na mesma gravação: processo para aceitoEnviadoParaProcessamento com decididoPor e decididoEm, publicacaoIncerta falsa, versao mais 1; cliente para ativo com os dados de dadosNovos, versao mais 1; histórico (BR6.6). Aceite de pedidos é da U5."
    violation: SE a gravação falhar, nada dela fica e a marca continua
    source: FR5.2
  - id: BR5.2
    statement: Só um processo em Enviado para Backoffice, na versão vista, pode ser aceito.
    category: constraint
    appliesTo: Processo
    trigger: pedido de aceite
    logic: "Ordem das conferências: sessão, perfil, processo existe, processo já decidido, versao igual. SE já aceito ENTÃO PROCESSO_JA_DECIDIDO mesmo com versao antiga."
    violation: "404 NAO_ENCONTRADO; 409 PROCESSO_JA_DECIDIDO ou CONFLITO_DE_VERSAO; nada publicado"
    source: FR5.2, FR5.4
  - id: BR5.3
    statement: Só uma gravação de aceite vale por processo.
    category: constraint
    appliesTo: Processo
    trigger: gravação do aceite
    logic: "Gravar só se o processo ainda está em enviadoParaBackoffice na mesma versao. Dois aceites simultâneos podem publicar duas mensagens com o mesmo idProcesso; só o primeiro grava, e o segundo recebe PROCESSO_JA_DECIDIDO. A reserva antes de publicar, necessária quando houver devolução, é da U4."
    violation: 409 PROCESSO_JA_DECIDIDO
    source: FR5.4, FR6.7
  - id: BR6.1
    statement: O aceite do primeiro processo publica todos os dados do cadastro.
    category: policy
    appliesTo: mensagem CadastroAceito
    trigger: aceite
    logic: "Mensagem do contrato C2 com versaoDaMensagem 1, idProcesso, tipo novoCadastro, publicadoEm e o cliente completo com status ativo; campos não preenchidos são omitidos; sem mudancas."
    violation: ver BR6.5
    source: FR6.1
  - id: BR6.2
    statement: Toda mensagem leva o idProcesso, único no sistema.
    category: constraint
    appliesTo: mensagem CadastroAceito
    trigger: publicação
    logic: "Quem consome ignora repetição do mesmo idProcesso. Dois processos nunca têm o mesmo idProcesso."
    violation: não aplicável
    source: FR6.7, NFR8
  - id: BR6.3
    statement: Nada é publicado fora do aceite.
    category: policy
    appliesTo: Publicacao
    trigger: sempre
    logic: "A única chamada de publicação é a do aceite, depois das conferências de BR5.2. Enviar, consultar ou deixar o processo parado não publica."
    violation: não aplicável
    source: FR6.5
  - id: BR6.4
    statement: Aceitar de novo publica outra vez com o mesmo idProcesso.
    category: policy
    appliesTo: mensagem CadastroAceito
    trigger: novo aceite depois de falha de publicação ou de gravação
    logic: "A entrega é pelo menos uma vez. A nova mensagem tem o mesmo idProcesso e os mesmos dados; só publicadoEm muda."
    violation: não aplicável
    source: FR6.7, NFR8
  - id: BR6.5
    statement: A marca de publicação incerta é gravada antes de publicar, e publicação não confirmada não muda nenhum status.
    category: constraint
    appliesTo: Processo.publicacaoIncerta, TentativaPublicacao
    trigger: aceite
    logic: "1) Gravar publicacaoIncerta verdadeira, em gravação própria; SE falhar, não publicar. 2) Publicar, esperando no máximo 10 segundos [assumption]. 3) Registrar a tentativa. SE não houve confirmação (recusa, erro ou prazo) ENTÃO devolver PUBLICACAO_FALHOU, dizendo que a entrega não foi confirmada e que é preciso aceitar novamente; status inalterados e marca mantida. A marca só sai com o aceite concluído. Não há repetição automática."
    violation: 503 PUBLICACAO_FALHOU
    source: FR6.6, FR6.7
  - id: BR6.6
    statement: Toda mudança de campo ou de status entra no histórico na mesma gravação da mudança.
    category: policy
    appliesTo: RegistroHistorico
    trigger: abrir e enviar, e aceite
    logic: "No envio: status do cliente (vazio para novo), status do processo (vazio para enviadoParaBackoffice) e um campoProposto por campo preenchido. No aceite: status do processo, status do cliente (novo para ativo) e um campoAtual por campo preenchido. Cada registro leva usuário e instante. SE o histórico falhar, a mudança é desfeita. A marca de publicação e as sessões não são dados do cadastro e não entram."
    violation: a operação inteira falha
    source: NFR5, FR9.4
```

## Resumo das regras

| Grupo | Regras | Assunto |
|---|---|---|
| BR1 | BR1.1 a BR1.9 | Entrada, senha, bloqueio, sessão e perfis |
| BR2 | BR2.1 a BR2.6 | Consulta de CPF |
| BR3 | BR3.1 a BR3.5 | Dados do cadastro e criação do cliente |
| BR4 | BR4.1 a BR4.8 | Envio ao Backoffice e fila |
| BR5 | BR5.1 a BR5.3 | Aceite |
| BR6 | BR6.1 a BR6.6 | Publicação no tópico e histórico |

Os itens marcados `[assumption]` são padrões que adotei e que a pessoa pode corrigir.
