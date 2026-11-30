# Mockups Refinados — Sistema de Cadastro de Novos Clientes (MVP)

Este documento refina os rascunhos de `ideation/rough-mockups/wireframes.md` e o fluxo de `ideation/rough-mockups/user-flow.md`, a partir das 31 histórias de `inception/user-stories/stories.md`, dos requisitos de `inception/requirements-analysis/requirements.md` e das respostas Q1 a Q6 de `refined-mockups-questions.md`. Os textos são os reais, com acentos. Nomes, CPFs e datas são exemplos. Um protótipo navegável das telas principais está em `prototype/index.html`.

## O que mudou em relação aos rascunhos

| Mudança | Motivo |
|---|---|
| S01 ganha "Esqueci minha senha"; entram S11 (troca de senha no primeiro acesso), S12 (pedir redefinição) e S13 (definir nova senha) | FR1.6 e FR1.7; US1.1 e US1.2 |
| S10 e a correção de Devolvido perdem o botão "Salvar correção" | Q5 de `user-stories-questions.md`; AC4.4.5 |
| Novo diálogo D01, aviso de fim de sessão | US1.3; Q3 |
| Novo diálogo D02, confirmação ao sair sem reenviar | AC4.4.3; Q4 |
| Novos diálogos D03 (descartar) e D04 (cadastro realizado) | US8.1, US8.2 e US4.1 |
| S02 ganha ordenação pelos cabeçalhos, sem filtro por status | Q5 |
| Cores azul `#106EBE` e menta `#0FFCBE`; tela de 1280 px para o layout padrão, com reflow abaixo disso | Q2 e Q6 |
| S08 passa a mostrar o aceite e a publicação como uma operação, com o erro de publicação | US5.2, US6.3 |

## Quadro geral das telas

| Tela | Nome | Perfis | Histórias |
|---|---|---|---|
| S01 | Login | Todos | US1.1 |
| S11 | Troca de senha no primeiro acesso | Todos | US1.1 |
| S12 | Esqueci minha senha | Todos | US1.2 |
| S13 | Definir nova senha | Todos | US1.2 |
| S02 | Status dos cadastros | Cadastro, Backoffice | US9.1, US2.3 |
| S03 | Consulta de CPF | Cadastro, Backoffice | US2.1, US2.2, US2.3 |
| S04 | Cadastro do cliente | Cadastro | US3.1 a US3.4, US4.1, US8.1, US10.1 |
| S05 | Dados cadastrais | Cadastro, Backoffice | US9.1 |
| S06 | Histórico do cadastro | Cadastro, Backoffice | US9.2 |
| S07 | Processos enviados | Backoffice | US4.2 |
| S08 | Análise do processo | Backoffice | US4.3, US5.1 a US5.3, US6.1 a US6.3, US1.5 |
| S09 | Janela de motivo | Cadastro, Backoffice | US5.1, US7.1 a US7.3 |
| S10 | Processo com pedido ou devolvido | Cadastro | US4.4, US7.1 a US7.3, US8.2, US10.1 |
| D01 | Aviso de fim de sessão | Todos | US1.3 |
| D02 | Sair sem reenviar | Cadastro | US4.4 |
| D03 | Confirmar descarte | Cadastro | US8.1, US8.2 |
| D04 | Cadastro realizado | Cadastro | US4.1 |
| D05 | Pedir cancelamento com processo devolvido | Cadastro | US7.2 |

O quadro de quem vê o quê continua o de `user-flow.md`. O sistema é pensado para telas de pelo menos 1280 pixels de largura; abaixo disso, por zoom, o conteúdo se reorganiza (ver `interaction-spec.md`). Toda tela tem, no topo, a faixa do sistema com o nome da pessoa, o perfil e "Sair". Uma pessoa com os dois perfis vê "Ana Souza · Cadastro e Backoffice", o menu com os itens dos dois perfis e as ações dos dois, sujeita à segregação de funções (AC1.4.3, AC1.5.x). As cores seguem `design-system-mapping.md`.

---

## S01 Login (US1.1)

```
+----------------------------------------------------------------------------+
|  Sistema de Cadastro de Clientes                                           |
+----------------------------------------------------------------------------+
|                                                                            |
|            +--------------------------------------------+                  |
|            |  Entrar                                    |                  |
|            |                                            |                  |
|            |  Usuário                                   |                  |
|            |  [______________________________]          |                  |
|            |  Senha                                     |                  |
|            |  [______________________________]          |                  |
|            |                                            |                  |
|            |  [        Entrar        ]                  |                  |
|            |  Esqueci minha senha                       |                  |
|            +--------------------------------------------+                  |
+----------------------------------------------------------------------------+
```

| Estado | O que a pessoa vê |
|---|---|
| Padrão | O foco está em Usuário. |
| Carregando | O botão mostra "Entrando..." e fica desligado. |
| Credenciais erradas | Acima do formulário: "Usuário ou senha inválidos." Não diz qual dos dois está errado (AC1.1.2). |
| Conta bloqueada | A mesma mensagem de credenciais erradas, para não revelar que o login existe (AC1.1.5). |
| Conta desativada | A mesma mensagem de credenciais erradas (AC1.1.6). |
| Sessão encerrada | "Sua sessão terminou por inatividade. Entre de novo." (AC1.3.1) |

## S11 Troca de senha no primeiro acesso (US1.1, AC1.1.4)

```
+----------------------------------------------------------------------------+
|  Sistema de Cadastro de Clientes                                           |
+----------------------------------------------------------------------------+
|            +--------------------------------------------+                  |
|            |  Defina sua senha                          |                  |
|            |  Você entrou com a senha inicial. Troque-a |                  |
|            |  para continuar.                           |                  |
|            |  Nova senha     [_____________________]    |                  |
|            |  Confirmar      [_____________________]    |                  |
|            |  A senha deve ter pelo menos 8 caracteres. |                  |
|            |  [   Salvar nova senha   ]                 |                  |
|            +--------------------------------------------+                  |
+----------------------------------------------------------------------------+
```

Estados: com menos de 8 caracteres, o erro "A senha deve ter pelo menos 8 caracteres." aparece sob o campo e no topo; com confirmação diferente, "As senhas não são iguais." Enquanto a senha não é trocada, nenhuma outra tela abre.

## S12 Esqueci minha senha (US1.2)

```
+----------------------------------------------------------------------------+
|            +--------------------------------------------+                  |
|            |  Redefinir senha                           |                  |
|            |  Informe o e-mail da sua conta.            |                  |
|            |  E-mail  [____________________________]   |                  |
|            |  [  Enviar link  ]   Voltar para o login   |                  |
|            +--------------------------------------------+                  |
+----------------------------------------------------------------------------+
```

Estado depois de enviar, sempre o mesmo, exista ou não a conta (AC1.2.3): "Se o e-mail pertence a uma conta ativa, enviamos um link. Ele vale por 1 hora." A mensagem é anunciada por leitor de tela.

## S13 Definir nova senha, pelo link (US1.2)

```
+----------------------------------------------------------------------------+
|            +--------------------------------------------+                  |
|            |  Nova senha                                |                  |
|            |  Nova senha  [_______________________]     |                  |
|            |  Confirmar   [_______________________]     |                  |
|            |  [  Salvar nova senha  ]                   |                  |
|            +--------------------------------------------+                  |
+----------------------------------------------------------------------------+
```

| Estado | O que a pessoa vê |
|---|---|
| Link válido | O formulário acima. Ao salvar, a conta é desbloqueada se estava bloqueada (AC1.2.6) e as outras sessões da conta terminam (AC1.2.7). |
| Link usado ou com mais de 1 hora | "Este link não vale mais." e o botão "Pedir novo link" (AC1.2.4). |
| Senha curta | "A senha deve ter pelo menos 8 caracteres." (AC1.2.2) |

## S02 Status dos cadastros (US9.1, entrada dos dois perfis)

```
+----------------------------------------------------------------------------+
| Sistema de Cadastro de Clientes        Ana Souza · Cadastro      [ Sair ]  |
+----------------------------------------------------------------------------+
| [Status]  [Consulta de CPF]  [Processos enviados]*                         |
|  * só aparece para o perfil Backoffice                                     |
+----------------------------------------------------------------------------+
|  Status dos cadastros                                                      |
|                                                                            |
|  Buscar por CPF  [__________________]  [ Buscar ]                         |
|                                                                            |
|  CPF ▲▼           Nome ▲▼       Cliente ▲▼   Processo ▲▼        Id Proc ▲▼ |
|  ---------------  ------------  -----------  -----------------  ---------- |
|  111.222.333-44   Ana Souza     Novo         Rascunho           1  [Abrir] |
|  555.666.777-88   Rui Lima      Ativo        Enviado p/ BO      4  [Dados] |
|  333.444.555-66   Lia Matos     Ativo        Aceito             3  [Dados] |
|  222.333.444-55   Eva Costa     Ativo        Devolvido          2  [Abrir] |
|  444.555.666-77   Gil Nunes     Cancelado    Aceito             2  [Dados] |
|                                                                            |
|  Rascunho e Devolvido abrem a edição; os demais abrem os Dados cadastrais; |
|  de lá, o Histórico. Um cliente tem um só estado em todas as telas.        |
+----------------------------------------------------------------------------+
```

| Estado | O que a pessoa vê |
|---|---|
| Carregando | "Carregando cadastros..." anunciado por leitor de tela. |
| Vazio | "Ainda não há cadastros. Use Consulta de CPF para começar." (Cadastro) ou "Ainda não há cadastros." (Backoffice) |
| Busca sem resultado | "Nenhum cadastro com este CPF." e, para o Cadastro, o link "Consultar este CPF". |
| CPF inválido na busca | "CPF inválido." A busca não é feita (AC2.1.2). |
| Ordenação | Clicar num cabeçalho ordena por aquela coluna; clicar de novo inverte. O cabeçalho ativo mostra ▲ ou ▼ e a ordem é dita ao leitor de tela. Não há filtro por status (Q5). |
| Rascunhos | Os rascunhos de qualquer usuário do setor aparecem aqui, com processo "Rascunho"; abri-los leva à S04 (AC3.3.1). |

## S03 Consulta de CPF (US2.1, US2.2, US2.3)

```
+----------------------------------------------------------------------------+
| [Status]  [Consulta de CPF]  [Processos enviados]*                         |
+----------------------------------------------------------------------------+
|  Consulta de CPF                                                           |
|  CPF  [__________________]   [ Consultar ]                                 |
|                                                                            |
|  Resultado (um dos quatro):                                                |
|  a) CPF inválido.  A consulta não foi feita.                               |
|  b) Sem cadastro.            [ Iniciar cadastro ]  (só Cadastro)           |
|  c) Cadastro já iniciado.  Status: Novo · Rascunho        [ Ver dados ]    |
|     Se Ativo sem processo aberto (só Cadastro):                            |
|     [ Pedir alteração ]   [ Pedir cancelamento ]                          |
|  d) Existe um cadastro cancelado.                         [ Ver dados ]    |
|     Sem processo aberto (só Cadastro):   [ Reabrir cadastro ]              |
+----------------------------------------------------------------------------+
```

Estados: o resultado aparece numa região anunciada por leitor de tela. Quando o resultado é "cadastro já iniciado" e o processo aberto é Rascunho ou Devolvido, o resultado traz também "Abrir processo", que leva à S04 ou à S10 (é de lá que se pede o cancelamento sobre um Devolvido; ver S10). No Backoffice nenhum botão de ação aparece (AC2.1.3, AC2.3.3). O botão "Iniciar cadastro" só existe depois de uma consulta de CPF válido na mesma sessão e para o mesmo CPF (AC2.1.5). Quando o cliente Cancelado tem processo aberto, o resultado é o do caso c) (AC2.2.4).

## S04 Cadastro do cliente (US3.1 a US3.4, US4.1, US8.1, US10.1)

```
+----------------------------------------------------------------------------+
| [Status]  [Consulta de CPF]                                                |
+----------------------------------------------------------------------------+
|  Cadastro do cliente                                                       |
|  Cliente: Novo      Processo Id 1      Status: Rascunho                    |
|                                                                            |
|  Dados pessoais                                                            |
|  Nome *             [____________________________________]                |
|  CPF *              [_______________]  [ Verificar CPF ] (só cliente Novo)|
|  Data de nascimento [__/__/____]                                           |
|                                                                            |
|  Contato                                                                   |
|  E-mail             [____________________________________]                |
|  Telefone           [(__) _____-____]                                      |
|                                                                            |
|  Endereço   Se preencher um campo, os demais (menos complemento) são       |
|  exigidos.                                                                 |
|  CEP [________]  Rua [__________________]  Número [______]                 |
|  Complemento [______________]  Bairro [______________]                    |
|  Cidade [__________________]  UF [__]                                     |
|                                                                            |
|  [ Salvar ]   [ Enviar para Backoffice ]   [ Descartar ]                   |
+----------------------------------------------------------------------------+
```

| Estado | O que a pessoa vê |
|---|---|
| Rascunho salvo | Aviso discreto "Rascunho salvo." sem o texto de cadastro realizado (AC3.2.1). |
| Erro de campo | Texto sob o campo, ligado a ele, e o resumo "Corrija os campos marcados." no topo; o foco vai ao primeiro campo com erro (AC3.1.2 a AC3.1.4, AC3.2.2). |
| Cadastro realizado | Diálogo D04, depois do envio (AC4.1.2). |
| Outra pessoa salvou antes | Faixa de aviso "Este cadastro foi alterado por outra pessoa. Recarregue os dados antes de continuar." e o botão "Recarregar"; Salvar e Enviar ficam desligados até recarregar (AC10.1.1, AC10.1.2). |
| Troca de CPF de cliente Novo | Depois de digitar o CPF novo e clicar em "Verificar CPF", o sistema valida e confere o CPF. Sem cadastro, aceita; Novo ou com processo aberto, recusa com "cadastro já iniciado" e o link para os dados; Ativo ou Cancelado, pergunta "Abrir pedido de alteração, de cancelamento ou de reabertura?" e, se recusar, volta ao CPF anterior (AC3.4.1 a AC3.4.3). Se aceitar, aparece o aviso de que este cadastro será descartado e, com a confirmação, o processo termina em Alterações Descartadas (AC3.4.4). |
| CPF travado | Se o cliente deixou de ser Novo, o campo CPF fica só para leitura com a explicação "O CPF só pode ser alterado enquanto o cliente é Novo." (AC3.4.5) |
| Só leitura | Processo em Enviado, Aceito ou Descartado abre sem os botões, com o motivo em texto (AC3.3.3). |
| Rascunho de colega | Abre editável e mostra "Rascunho salvo por Leo em 02/11 10:15" (AC3.3.1). |
| Devolvido (primeiro cadastro, cliente Novo) | Sob o título, a faixa de atenção "Devolvido para correção. Motivo: ..." com o motivo do Backoffice (AC4.4.1). Os campos continuam editáveis, mas **não há "Salvar"**: os botões são só "Enviar para Backoffice" e "Descartar" (AC4.4.5), com a frase "As correções só valem quando o processo é reenviado." Sair com mudanças abre D02. |
| Perfil Backoffice abre um Rascunho | A tela abre em só leitura, com a faixa "Só o Setor de Cadastro edita este processo." e sem botões de ação (AC3.3.4). |
| Verificar o CPF novo | O campo CPF de um cliente Novo tem ao lado o botão "Verificar CPF". A conferência e a pergunta acima só acontecem quando a pessoa clica, nunca ao sair do campo (WCAG 3.2.2). |

## S05 Dados cadastrais (US9.1)

```
+----------------------------------------------------------------------------+
|  Dados cadastrais                                                          |
|  Cliente Id 7   Status: Ativo   CPF 333.444.555-66                         |
|                                                                            |
|  Nome Lia Matos             Nascimento 03/05/1988                          |
|  E-mail lia@exemplo.com     Telefone (11) 90000-0000                       |
|  Endereço Rua A, 100, Centro, São Paulo, SP, 01000-000                     |
|                                                                            |
|  Último processo: 3   Status: Aceito e enviado para processamento          |
|                                                                            |
|  [ Ver histórico ]                                                         |
|  Cadastro, Ativo sem processo aberto:  [ Pedir alteração ] [ Pedir cancelamento ] |
|  Cadastro, Cancelado sem processo aberto:  [ Reabrir cadastro ]            |
+----------------------------------------------------------------------------+
```

Todos os dados aparecem sem máscara, nos dois perfis (AC9.1.3). Os botões de pedido só aparecem para o Cadastro e quando não há processo aberto. Com processo aberto (Rascunho, Enviado ou Devolvido), os botões de pedido não aparecem e a tela mostra o link para o processo; o pedido de cancelamento de um cliente com processo Devolvido tem o seu caminho na S10 (AC7.2.2).

## S06 Histórico do cadastro (US9.2)

```
+----------------------------------------------------------------------------+
|  Histórico do cadastro                       Cliente Id 7 · 333.444.555-66 |
|                                                                            |
|  Data e hora    Usuário  Ação               Antes        Depois            |
|  -------------  -------  -----------------  -----------  -----------       |
|  02/11 10:15    Ana      Salvou rascunho    —            —                 |
|  02/11 10:40    Ana      Enviou             Rascunho     Enviado p/ BO     |
|  02/11 11:05    Rui      Aceitou            Enviado p/BO Aceito            |
|  (um registro de devolução mostraria também: Motivo: telefone sem DDD)     |
+----------------------------------------------------------------------------+
```

Estados: sem registros, "Este cadastro ainda não tem histórico."; carregando, "Carregando histórico...". Mostra as mudanças de campo e de status, as mensagens e os motivos. O histórico de um cliente Novo descartado continua acessível (AC9.2.3).

## S07 Processos enviados (US4.2, só Backoffice)

```
+----------------------------------------------------------------------------+
|  Processos enviados                                                        |
|  Enviado em ▲  Id Proc  CPF              Nome      Enviado por  Tipo       |
|  ------------  -------  ---------------  --------  -----------  ---------- |
|  02/11 10:40   4        555.666.777-88   Rui Lima  Ana          Alteração  |
|  02/11 11:20   1        777.888.999-00   Bia Reis  Leo          Novo       |
|  02/11 14:05   6        666.777.888-99   Teo Dias  Ana          Cancelamento|
|                                          Cada linha tem [Analisar]         |
|                                                                            |
|  Qualquer processo pode ser analisado, sem atribuição. Todas as colunas    |
|  ordenam; o padrão é "Enviado em", do mais antigo ao mais novo.            |
+----------------------------------------------------------------------------+
```

Estados: a lista começa pela coluna "Enviado em", dos mais antigos aos mais novos, e é ordenável pelos demais cabeçalhos (Q5; o Id Proc é um contador por cliente e não indica a ordem de chegada); vazia, "Nenhum processo esperando decisão."; processo decidido sai da lista (AC4.2.3). O perfil Cadastro não tem acesso (AC4.2.4).

## S08 Análise do processo (US4.3, US5.1 a US5.3, US6.1 a US6.3, US1.5)

```
+----------------------------------------------------------------------------+
|  Análise do processo                                                       |
|  Processo Id 4     Tipo: Alteração     Enviado por: Ana                    |
|                                                                            |
|  Campo           Antes               Depois                                |
|  --------------  ------------------  ------------------                    |
|  Telefone        (11) 90000-0000     (11) 91111-1111                       |
|  Endereço: UF    SP                  RJ                                    |
|                                                                            |
|  Motivo do pedido: telefone mudou                                          |
|                                                                            |
|  [ Aceitar ]     [ Devolver para correção ]     [ Voltar ]                 |
+----------------------------------------------------------------------------+
```

| Estado | O que a pessoa vê |
|---|---|
| Novo cadastro | Em vez da tabela antes e depois, os dados do cadastro em leitura. |
| Cancelamento ou reabertura | Status atual e status pedido, com o motivo (AC4.3.2). |
| Quem enviou | Os botões Aceitar e Devolver ficam desligados com o texto "Você enviou este processo e não pode decidi-lo." (AC1.5.1 a AC1.5.3) |
| Aceitando | O botão mostra "Aceitando e publicando..."; aceite e publicação são uma única operação (US5.2). |
| Falha na publicação | Faixa de erro "Não foi possível publicar. O processo continua em Enviado para Backoffice. Aceite novamente." O status não muda (AC6.3.1, AC6.3.2). |
| Já decidido | Faixa "Este processo já foi decidido por outra pessoa. Sua ação não foi aplicada." (AC5.3.1 a AC5.3.3) |
| Aceito | Faixa de sucesso "Processo aceito e publicado." e volta à lista. |

## S09 Janela de motivo (US5.1, US7.1 a US7.3)

```
+--------------------------------------------------+
|  Devolver para correção                     [X]  |
|  (a mesma janela pede alteração, cancelamento    |
|  ou reabertura)                                  |
|                                                  |
|  Motivo *                                        |
|  [____________________________________________]  |
|  [____________________________________________]  |
|                                                  |
|  [ Confirmar ]   [ Cancelar ]                    |
+--------------------------------------------------+
```

Estados: Confirmar fica sempre ligado. Sem motivo, ao clicar a janela não fecha, mostra "O motivo é obrigatório." sob o campo e leva o foco a ele (AC5.1.2, AC7.1.2, AC7.2.4, AC7.3.4). Um botão desligado sem explicação seria pior para leitor de tela. O título muda: "Devolver para correção", "Pedir alteração", "Pedir cancelamento" ou "Pedir reabertura".

## S10 Processo com pedido ou devolvido (US4.4, US7.1 a US7.3, US8.2)

```
+----------------------------------------------------------------------------+
|  Processo com pedido                                                       |
|  Cliente: Eva Costa · Ativo · 222.333.444-55                               |
|  Processo Id 2     Pedido: Alteração     Status: Devolvido para correção   |
|                                                                            |
|  Motivo da devolução (do Backoffice):                                      |
|  telefone sem DDD                                                          |
|                                                                            |
|  Alterações pedidas                                                        |
|  Campo           Antes               Depois                                |
|  --------------  ------------------  --------------------                  |
|  Telefone        (11) 90000-0000     [(11) 91111-1111]                     |
|                                                                            |
|  [ Enviar para Backoffice ]  [ Descartar ]  [ Pedir cancelamento ]         |
|  As correções só valem quando o processo é reenviado.                      |
|  O CPF não pode ser alterado em cliente Ativo ou reaberto.                 |
+----------------------------------------------------------------------------+
```

Esta tela não tem "Salvar" quando o processo está Devolvido (AC4.4.5). Em Rascunho, a tela é a mesma, sem a faixa de devolução e com "Salvar", "Enviar para Backoffice" e "Descartar". Ao tentar sair de um Devolvido com mudanças, abre o diálogo D02 (AC4.4.3). Se outra pessoa já reenviou, o reenvio mostra o aviso de edição simultânea e pede para recarregar (AC4.4.6, AC10.1.4).

### Conteúdo da S10 por tipo de pedido e por status

| Tipo | Campos mostrados | Rascunho | Devolvido para correção |
|---|---|---|---|
| Alteração | Tabela antes e depois dos campos que podem mudar; os campos pedidos são editáveis, exceto o CPF; motivo do pedido em leitura (AC7.1.1) | Salvar, Enviar para Backoffice, Descartar | Faixa com o motivo da devolução; Enviar para Backoffice, Descartar, Pedir cancelamento |
| Cancelamento | Sem campos editáveis. Mostra o status atual (Ativo), o status pedido (Cancelado) e o motivo do pedido (AC7.2.1) | Enviar para Backoffice, Descartar (não há o que salvar além do motivo, já guardado ao pedir) | Faixa com o motivo da devolução; Enviar para Backoffice, Descartar |
| Reabertura | Todos os campos editáveis, exceto o CPF, já preenchidos com o histórico; status atual Cancelado e pedido Ativo; motivo do pedido em leitura (AC7.3.1, AC7.3.2) | Salvar, Enviar para Backoffice, Descartar | Faixa com o motivo da devolução; Enviar para Backoffice, Descartar |
| Primeiro cadastro (cliente Novo) | Mesma tela da S04, com os dados do cadastro; ver o estado "Devolvido (primeiro cadastro)" da S04 | Salvar, Enviar para Backoffice, Descartar | Faixa com o motivo; Enviar para Backoffice, Descartar. Cliente Novo não pode pedir cancelamento (AC7.2.3) |

### Caminho do pedido de cancelamento sobre um processo Devolvido (AC7.2.2, AC5.1.3)

1. Quando o cliente é Ativo e o processo Devolvido é de alteração, a S10 mostra "Pedir cancelamento". O motivo da devolução pode conter essa orientação do Backoffice (AC5.1.3).
2. O botão abre o diálogo D05, que avisa que o processo devolvido será descartado.
3. Depois da confirmação, abre a janela S09 com o título "Pedir cancelamento". Com o motivo, o processo devolvido termina em Alterações Descartadas e abre-se um novo processo de cancelamento em Rascunho, na S10 do tipo Cancelamento.
4. Cancelar a janela ou o diálogo mantém tudo como estava.

Nem a S03 nem a S05 oferecem esse pedido, porque lá o cliente tem processo aberto e nenhuma ação que abra outro processo é oferecida (AC2.2.3). A exceção só vale na S10.

---

## Diálogos

### D01 Aviso de fim de sessão (US1.3, Q3)

```
+--------------------------------------------------+
|  Sua sessão vai terminar                         |
|  Faltam 1:58 para a sessão terminar por          |
|  inatividade. Há dados não salvos.               |
|                                                  |
|  [ Continuar conectado ]    [ Sair agora ]       |
+--------------------------------------------------+
```

Na S10 de um processo Devolvido, que não tem "Salvar", o texto é "Há correções ainda não enviadas." em vez de "Há dados não salvos.", e vale o mesmo aviso. [assumption] Motivo: AC1.3.2 só fala de dados não salvos; estender o aviso às correções não enviadas é decisão de desenho a confirmar. Aparece 2 minutos antes dos 15 minutos de inatividade, só quando há dados não salvos (AC1.3.2; os 2 minutos são suposição). O foco fica preso na janela e vai a "Continuar conectado"; o tempo restante é anunciado por leitor de tela de forma não repetitiva (a cada 30 segundos e no último minuto). Ao continuar, a contagem recomeça (AC1.3.3). Sem dados não salvos, a sessão termina sem aviso (AC1.3.4).

### D02 Sair sem reenviar (US4.4, Q4)

```
+--------------------------------------------------+
|  Sair sem reenviar?                              |
|  As correções não serão salvas. O processo       |
|  continua devolvido com os dados anteriores.     |
|                                                  |
|  [ Ficar e reenviar ]    [ Sair sem salvar ]     |
+--------------------------------------------------+
```

### D03 Confirmar descarte (US8.1, US8.2)

```
+--------------------------------------------------+
|  Descartar este processo?                        |
|  O processo termina em Alterações Descartadas e  |
|  nada é publicado. O histórico fica guardado.    |
|  (Cadastro novo: o CPF fica livre.)              |
|                                                  |
|  [ Descartar ]    [ Cancelar ]                   |
+--------------------------------------------------+
```

### D05 Pedir cancelamento com processo devolvido (US7.2, AC7.2.2)

```
+--------------------------------------------------+
|  Pedir cancelamento?                             |
|  O processo devolvido (Id 2) será descartado e   |
|  abriremos um pedido de cancelamento em          |
|  Rascunho. O que foi corrigido neste processo    |
|  não será enviado.                               |
|                                                  |
|  [ Continuar ]    [ Cancelar ]                   |
+--------------------------------------------------+
```

"Continuar" abre a janela S09 com o título "Pedir cancelamento". O foco inicial é "Cancelar".

### D04 Cadastro realizado (US4.1)

```
+--------------------------------------------------+
|  Cadastro realizado                              |
|  O processo foi enviado ao Backoffice.           |
|                                                  |
|  [ Consultar status ]    [ Fechar ]              |
+--------------------------------------------------+
```

"Consultar status" leva à S02 já buscando o CPF enviado. O aviso aparece em todo envio, inclusive nos pedidos (AC4.1.2).

---

## Assumptions & Open Questions

- [assumption] O texto das mensagens é um primeiro texto de design e pode ser trocado pelo dono do produto; só os significados vêm das histórias.
- [assumption] O botão "Iniciar cadastro" (S03) só habilita depois de consulta válida na mesma sessão para o mesmo CPF (AC2.1.5).
- [assumption] O aviso de sessão avisa o tempo restante de 30 em 30 segundos a leitor de tela, para não interromper a leitura.
- Pergunta aberta: o texto e o prazo do e-mail de redefinição de senha, que fica fora dos mockups (US1.2).
- Pergunta aberta: se a tela de status deve ter paginação; com até 50 cadastros por dia (NFR1), a lista pode crescer. Os mockups mostram só as primeiras linhas.
- Pergunta aberta: o logotipo e o nome do sistema; os mockups usam o nome provisório "Sistema de Cadastro de Clientes".

## Sources

- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/ideation/rough-mockups/wireframes.md`: telas S01 a S10 e decisões de design.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/ideation/rough-mockups/user-flow.md`: fluxos e quem vê o quê.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/user-stories/stories.md`: US1.1 a US10.1 e seus critérios.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/requirements-analysis/requirements.md`: FR1 a FR10 e NFR1 a NFR9.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/practices-discovery/team-practices.md`: a stack ainda não foi escolhida.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/refined-mockups/refined-mockups-questions.md`: Q1 B, Q2 outro (azul e menta), Q3 A, Q4 A, Q5 outro, Q6 B.
