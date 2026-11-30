# Histórias de Usuário — Sistema de Cadastro de Novos Clientes (MVP)

Este documento transforma os requisitos de `requirements.md` (FR1 a FR10, NFR1 a NFR9) em histórias, a partir das respostas Q1 a Q8 de `user-stories-questions.md`. Há 31 histórias, em 10 grupos que seguem a jornada (Q2, opção A). As personas são **Carla, Analista do Setor de Cadastro** (Cadastro) e **Bruno, Analista do Backoffice** (Backoffice), definidas em `personas.md`.

Legenda: cada história tem o identificador `US{grupo}.{n}`; cada critério de aceite, `AC{grupo}.{história}.{critério}`. A prioridade é MoSCoW (Q4, opção A) e só informa o corte que Delivery Planning fará: o escopo do MVP continua sendo todo o PRD v7. "Esqueleto" marca as histórias da primeira fatia ponta a ponta (entrar, cadastrar, enviar, aceitar e publicar), conforme `team-practices.md`.

## Resumo

| Grupo | Histórias | Prioridade |
|---|---|---|
| 1. Acesso e perfis | US1.1 a US1.5 | Must (US1.2: Should) |
| 2. Consulta de CPF | US2.1 a US2.3 | Must (US2.3: Should) |
| 3. Cadastro e rascunho | US3.1 a US3.4 | Must (US3.4: Could) |
| 4. Envio e correção | US4.1 a US4.4 | Must (US4.3: Should) |
| 5. Decisão do Backoffice | US5.1 a US5.3 | Must (US5.3: Should) |
| 6. Publicação no tópico | US6.1 a US6.4 | Must (US6.2: Should) |
| 7. Pedidos de alteração, cancelamento e reabertura | US7.1 a US7.3 | Should |
| 8. Descarte | US8.1 e US8.2 | Should |
| 9. Status, dados e histórico | US9.1 e US9.2 | Must |
| 10. Edição simultânea | US10.1 | Should |

### Por que cada Must fora da lista da Q4 é Must

- **US1.3 (sessão por inatividade):** é a proteção de acesso de NFR4 e da Q6 do Requisitos; sem ela, o perfil e a autenticação ficam incompletos.
- **US6.4 (alerta de falha):** a falha na publicação é o principal risco do fluxo (FR6.6); sem alerta ninguém sabe que o cadastro não chegou às outras áreas.
- **US9.1 (status e dados):** é o destino do botão de consulta de status que todo envio mostra (FR4.1) e faz parte do esqueleto.
- **US9.2 (histórico):** é a auditoria de NFR5; os registros se acumulam desde o primeiro envio e não podem ser reconstruídos depois.
- **US4.4 (corrigir e reenviar):** fecha o ciclo devolver, corrigir e reenviar do primeiro processo.

---

## Grupo 1 — Acesso e perfis

### US1.1 — Entrar no sistema
**História:** Como analista do Setor de Cadastro ou do Backoffice, quero entrar com meu login e minha senha, para usar o sistema com as funções do meu perfil.
**Prioridade:** Must (esqueleto). **Requisitos:** FR1.1, FR1.4, FR1.6, NFR4. **Dependências:** nenhuma; a conta já foi carregada pela equipe técnica.
**INVEST:** independente (primeira tela do fluxo); testável por login válido e inválido.
**Critérios de aceite:**
- **AC1.1.1** — Dado que tenho uma conta carregada pela equipe técnica com um perfil, quando entro com login e senha corretos, então o sistema abre a tela inicial do meu perfil.
- **AC1.1.2** — Dado que informo login ou senha incorretos, quando tento entrar, então o sistema recusa o acesso com uma mensagem que não diz qual dos dois está errado. [assumption] Motivo: boa prática de segurança; a Q7 não decidiu a mensagem e o dono do produto pode trocar.
- **AC1.1.3** — Dado que não tenho sessão válida, quando abro qualquer tela do sistema, então sou levado à tela de login.
- **AC1.1.4** — Dado que entro com a senha inicial definida na carga, quando acesso pela primeira vez, então o sistema exige que eu troque a senha antes de usar qualquer função.
- **AC1.1.5** — Dado que errei a senha 5 vezes seguidas, quando tento entrar de novo, então a conta fica bloqueada por 15 minutos e a tentativa é recusada. [assumption] Motivo: o contador de erros volta a zero depois de um acesso correto; vale também para logins que não existem; e a conta bloqueada recebe a mesma mensagem de AC1.1.2, para não revelar que o login existe. A Q7 não decidiu esses detalhes.
- **AC1.1.6** — Dado que a equipe técnica desativou a conta na carga, quando tento entrar, então o acesso é recusado.

### US1.2 — Recuperar a senha por e-mail
**História:** Como analista do Setor de Cadastro ou do Backoffice, quero pedir a redefinição da minha senha pela tela de login, para voltar a entrar sem depender da equipe técnica.
**Prioridade:** Should. **Requisitos:** FR1.7, FR1.6, NFR4 (FR1.6 e FR1.7 têm origem na Q7, opção B, e agora estão em `requirements.md`). **Dependências:** US1.1.
**INVEST:** independente de US1.1 na entrega, mas só faz sentido com a conta existente; negociável quanto ao prazo do link.
**Critérios de aceite:**
- **AC1.2.1** — Dado que tenho uma conta ativa com e-mail, quando peço "esqueci minha senha", então recebo um link de redefinição no e-mail da conta.
- **AC1.2.2** — Dado que recebi o link, quando defino uma nova senha com pelo menos 8 caracteres, então a senha é trocada e posso entrar com ela; com menos de 8 caracteres, a troca é recusada. [assumption] Motivo: a regra de senha (8 caracteres) não foi decidida; é o mínimo usual e consta de FR1.6.
- **AC1.2.3** — Dado que o e-mail informado não pertence a nenhuma conta, quando peço a redefinição, então o sistema mostra a mesma resposta de um pedido válido e não envia nada. [assumption] Motivo: evita revelar quais e-mails têm conta; a Q7 não decidiu.
- **AC1.2.4** — Dado que o link já foi usado ou tem mais de 1 hora, quando o abro, então o sistema recusa a redefinição e oferece um novo pedido. (O prazo de 1 hora é a suposição de FR1.7.)
- **AC1.2.5** — Dado que a conta está desativada, quando peço a redefinição, então nenhum link é enviado.
- **AC1.2.6** — Dado que a conta está bloqueada pelas 5 tentativas erradas, quando a senha é redefinida pelo link, então o bloqueio é removido e posso entrar. [assumption] Motivo: FR1.7; sem a decisão do dono do produto.
- **AC1.2.7** — Dado que a senha foi redefinida e há outra sessão aberta nessa conta, quando a troca termina, então a outra sessão é encerrada. [assumption] Motivo: FR1.7; sem a decisão do dono do produto.

### US1.3 — Sessão encerrada por inatividade
**História:** Como analista, quero que o sistema encerre a minha sessão depois de um tempo parado, para que ninguém use meus dados de acesso se eu me afastar do computador.
**Prioridade:** Must. **Requisitos:** FR1.5, NFR4. **Dependências:** US1.1.
**INVEST:** testável com relógio controlado; pequeno.
**Critérios de aceite:**
- **AC1.3.1** — Dado que estou sem ação há 15 minutos, quando faço a próxima ação, então o sistema pede novo login.
- **AC1.3.2** — Dado que estou na tela de cadastro com dados não salvos, quando faltam 2 minutos para os 15 minutos, então o sistema exibe um aviso antes de encerrar a sessão. [assumption] Motivo: a antecedência do aviso não foi decidida (lacuna R-04 da revisão de Requisitos); 2 minutos é o valor usado até a decisão.
- **AC1.3.3** — Dado que recebi o aviso, quando faço uma ação antes do prazo, então a sessão continua e a contagem recomeça.
- **AC1.3.4** — Dado que estou sem ação e sem dados não salvos, quando passam 15 minutos, então a sessão encerra sem aviso.

### US1.4 — Acesso conforme o perfil
**História:** Como Carla ou Bruno, quero que o sistema só me deixe fazer o que o meu perfil permite, para que o cadastro só chegue às outras áreas depois de verificado por quem deve.
**Prioridade:** Must (esqueleto). **Requisitos:** FR1.2, FR5.3. **Dependências:** US1.1.
**INVEST:** testável por matriz de permissões do PRD seção 3.
**Critérios de aceite:**
- **AC1.4.1** — Dado que tenho só o perfil Backoffice, quando tento iniciar um cadastro, alterar dados, cancelar ou reabrir um cliente, então a ação não é oferecida e, se chamada diretamente, é recusada.
- **AC1.4.2** — Dado que tenho só o perfil Setor de Cadastro, quando tento aceitar ou devolver um processo, então a ação não é oferecida e, se chamada diretamente, é recusada.
- **AC1.4.3** — Dado que tenho os dois perfis, quando uso o sistema, então vejo as ações dos dois perfis, sujeitas à segregação de US1.5.
- **AC1.4.4** — Dado que o sistema não tem perfil de administrador, quando procuro uma tela de criação de usuários ou de atribuição de perfis, então ela não existe.

### US1.5 — Segregação de funções
**História:** Como Bruno, quero que quem enviou um processo nunca o aceite nem o devolva, para que a verificação seja sempre feita por outra pessoa.
**Prioridade:** Must. **Requisitos:** FR1.3, FR4.2. **Dependências:** US1.4, US4.1.
**INVEST:** valioso (controle central do PRD); testável com um usuário de dois perfis.
**Critérios de aceite:**
- **AC1.5.1** — Dado que tenho os dois perfis e enviei um processo, quando tento aceitá-lo, então o sistema recusa e explica que quem enviou não pode decidir.
- **AC1.5.2** — Dado que tenho os dois perfis e enviei um processo, quando tento devolvê-lo, então o sistema recusa pelo mesmo motivo.
- **AC1.5.3** — Dado que enviei o processo na primeira vez e outra pessoa o reenviou depois da correção, quando tento aceitá-lo, então o sistema recusa, pois a regra vale para qualquer envio meu e não só o último.
- **AC1.5.4** — Dado que nunca enviei o processo, quando o aceito ou devolvo, então a decisão é aceita.

---

## Grupo 2 — Consulta de CPF

### US2.1 — Consultar um CPF
**História:** Como Carla, do Setor de Cadastro, quero consultar um CPF antes de cadastrar, para não criar um cliente que já existe.
**Prioridade:** Must (esqueleto). **Requisitos:** FR2.1, FR2.2, FR2.3. **Dependências:** US1.1.
**INVEST:** independente; a consulta e o cadastro são telas distintas.
**Critérios de aceite:**
- **AC2.1.1** — Dado que informo um CPF válido sem cadastro, quando consulto, então o sistema mostra que não há cadastro e oferece iniciar um novo cadastro.
- **AC2.1.2** — Dado que informo um CPF com menos de 11 dígitos ou com dígitos verificadores inválidos, quando consulto, então o sistema mostra "CPF inválido", não faz a consulta e não permite iniciar o cadastro.
- **AC2.1.3** — Dado que sou do Backoffice, quando consulto um CPF, então vejo o resultado, mas o sistema não oferece iniciar cadastro.
- **AC2.1.4** — Dado que o CPF tem cadastro em outro sistema e não neste, quando consulto, então o sistema considera só os cadastros deste sistema.
- **AC2.1.5** — Dado que não consultei o CPF, quando tento abrir um novo cadastro por outro caminho, então o sistema não permite: o cadastro só começa depois da consulta (RN01 do PRD). [assumption] Motivo: conta como "consulta feita" a consulta de um CPF válido na mesma sessão, para o mesmo CPF que será cadastrado; a regra de validade não foi decidida.

### US2.2 — Ver que o CPF já tem cadastro ou processo aberto
**História:** Como Carla, quero ser avisada quando o CPF já tem cadastro iniciado, para não duplicar nem atropelar um processo em andamento.
**Prioridade:** Must (esqueleto). **Requisitos:** FR2.4, FR7.5 (resultado da consulta). **Dependências:** US2.1.
**INVEST:** pequeno; testável por status do cliente e do processo.
**Critérios de aceite:**
- **AC2.2.1** — Dado que o CPF tem cliente Novo, quando consulto, então vejo o status, a mensagem "cadastro já iniciado" e um link para os dados cadastrais, e o novo cadastro é impedido.
- **AC2.2.2** — Dado que o CPF tem cliente Ativo, quando consulto, então vejo o mesmo conjunto de informações e o novo cadastro é impedido.
- **AC2.2.3** — Dado que o CPF tem cliente com processo aberto (Rascunho, Enviado para Backoffice ou Devolvido para correção), quando consulto, então vejo o status, a mensagem e o link, e não é oferecida nenhuma ação que abra outro processo.
- **AC2.2.4** — Dado que o cliente é Cancelado e tem um processo aberto (por exemplo, um pedido de reabertura), quando consulto, então ele aparece como cadastro já iniciado.

### US2.3 — Pedir mudança a partir da consulta
**História:** Como Carla, quero que a consulta de um cliente Ativo ou Cancelado me ofereça o pedido certo, para iniciar a alteração, o cancelamento ou a reabertura sem procurar em outra tela.
**Prioridade:** Should. **Requisitos:** FR2.5, FR2.6. **Dependências:** US2.1 (só nesse sentido: US7.1 a US7.3 dependem desta, não o contrário).
**INVEST:** esta história só oferece o pedido; o que acontece depois do clique é de US7.x. Negociável quanto à forma de oferecer.
**Critérios de aceite:**
- **AC2.3.1** — Dado que o cliente está Ativo e sem processo aberto, quando consulto, então a consulta oferece pedir alteração e pedir cancelamento.
- **AC2.3.2** — Dado que o cliente está Cancelado e sem processo aberto, quando consulto, então a consulta mostra que existe cadastro cancelado, com link para os dados, e oferece a reabertura.
- **AC2.3.3** — Dado que sou do Backoffice, quando consulto um cliente Ativo ou Cancelado, então nenhum desses pedidos é oferecido.
- **AC2.3.4** — Dado que o cliente está Cancelado e sem processo aberto, quando alguém abre a lista de pendências de qualquer setor, então ele não aparece como pendente.

---

## Grupo 3 — Cadastro e rascunho

### US3.1 — Preencher um novo cadastro
**História:** Como Carla, quero preencher os dados de um novo cliente com validações na hora, para que os erros de preenchimento não cheguem ao Backoffice.
**Prioridade:** Must (esqueleto). **Requisitos:** FR3.1, FR3.2. **Dependências:** US2.1.
**INVEST:** independente do envio; testável campo a campo.
**Critérios de aceite:**
- **AC3.1.1** — Dado que iniciei um cadastro pela consulta, quando preencho Nome e CPF, então o sistema aceita o cadastro mínimo; e-mail, telefone, data de nascimento e endereço são opcionais.
- **AC3.1.2** — Dado que informo e-mail fora do formato nome@dominio, quando valido, então o sistema recusa o campo com mensagem.
- **AC3.1.3** — Dado que informo telefone sem DDD ou inválido, data de nascimento inválida ou futura, CEP sem 8 dígitos ou UF fora das 27 siglas, quando valido, então o sistema recusa o campo com mensagem.
- **AC3.1.4** — Dado que preencho qualquer campo de endereço, quando valido, então os demais, exceto complemento, passam a ser obrigatórios.
- **AC3.1.5** — Dado que o cadastro é aceito pela primeira vez, quando é criado, então o cliente tem status Novo, com Id Processo 1.

### US3.2 — Salvar o rascunho
**História:** Como Carla, quero salvar o que preenchi como rascunho, para continuar depois sem perder o trabalho.
**Prioridade:** Must (esqueleto). **Requisitos:** FR3.3, FR3.4. **Dependências:** US3.1.
**INVEST:** pequeno; testável com e sem rascunho prévio.
**Critérios de aceite:**
- **AC3.2.1** — Dado que preenchi um cadastro válido, quando uso "Salvar", então o processo fica em Rascunho e o sistema mostra uma confirmação simples, sem o aviso de "cadastro realizado".
- **AC3.2.2** — Dado que há campo inválido ou endereço parcial, quando uso "Salvar", então o rascunho não é salvo e o sistema mostra o que corrigir; o Nome e as validações de US3.1 são exigidos já ao salvar.
- **AC3.2.3** — Dado que um rascunho ficou parado por qualquer tempo, quando volto a ele, então o cliente continua com os dados atuais e o rascunho não expira.
- **AC3.2.4** — Dado que preenchi um novo cadastro sem salvar, quando uso "Enviar para Backoffice", então o envio é feito sem exigir o salvamento antes.

### US3.3 — Retomar um rascunho de qualquer usuário do setor
**História:** Como Carla, quero retomar e editar um rascunho esquecido por outro colega do setor, para que nenhum cadastro fique preso por causa de uma pessoa ausente.
**Prioridade:** Must. **Requisitos:** FR3.5, FR3.6. **Dependências:** US3.2 (não depende do descarte).
**INVEST:** o título cobre só retomar e editar; o descarte de rascunho é de US8.1 e US8.2 (Should), o que remove a inversão entre Must e Should.
**Critérios de aceite:**
- **AC3.3.1** — Dado que um colega do Setor de Cadastro salvou um rascunho, quando eu abro o processo, então posso editá-lo e enviá-lo.
- **AC3.3.2** — Dado que o processo está em Rascunho ou Devolvido para correção, quando alguém do Setor de Cadastro o abre, então ele é editável.
- **AC3.3.3** — Dado que o processo está em Enviado para Backoffice, Aceito e enviado para processamento ou Alterações Descartadas, quando o Setor de Cadastro o abre, então ele não é editável.
- **AC3.3.4** — Dado que sou do Backoffice, quando abro um processo em Rascunho, então não posso editá-lo.

### US3.4 — Trocar o CPF de um cadastro Novo
**História:** Como Carla, quero corrigir o CPF de um cliente ainda Novo, para consertar um CPF digitado errado sem recomeçar o cadastro.
**Prioridade:** Could. **Requisitos:** FR3.7, FR3.8. **Dependências:** US3.1, US2.2, US8.1.
**INVEST:** Estimável e pequena apenas se tratada como história separada do cadastro; negociável: é a única de prioridade Could.
**Critérios de aceite:**
- **AC3.4.1** — Dado que o cliente está Novo, quando edito o CPF, então o sistema valida o CPF e confere se ele já tem cadastro; sem cadastro, aceita a troca.
- **AC3.4.2** — Dado que o CPF novo é de cliente Novo ou com processo aberto, quando o informo, então o sistema recusa com "cadastro já iniciado" e o link para os dados.
- **AC3.4.3** — Dado que o CPF novo é de cliente Ativo ou Cancelado sem processo aberto, quando o informo, então o sistema pergunta se quero abrir pedido de alteração, de cancelamento ou de reabertura; se eu recusar, o CPF digitado é recusado e a edição continua com o anterior.
- **AC3.4.4** — Dado que aceitei abrir outro processo na edição do CPF, quando confirmo o aviso, então o cadastro em edição termina em Alterações Descartadas, o cliente Novo deixa de existir e o CPF original fica livre.
- **AC3.4.5** — Dado que o cliente deixou de ser Novo, quando tento editar o CPF, então a edição é recusada.

---

## Grupo 4 — Envio e correção

### US4.1 — Enviar o processo ao Backoffice
**História:** Como Carla, quero enviar o processo ao Backoffice, para que um colega verifique os dados antes de eles irem para as outras áreas.
**Prioridade:** Must (esqueleto). **Requisitos:** FR4.1, FR4.2. **Dependências:** US3.1.
**INVEST:** valioso (passo central do fluxo); testável pelo status e pelo registro do envio.
**Critérios de aceite:**
- **AC4.1.1** — Dado que um processo está em Rascunho ou Devolvido para correção com dados válidos, quando uso "Enviar para Backoffice", então o processo passa a Enviado para Backoffice.
- **AC4.1.2** — Dado que o envio foi feito, quando termina, então o sistema mostra o aviso de que o cadastro foi realizado e um botão para consultar o status, em todo envio, inclusive nos pedidos.
- **AC4.1.3** — Dado que o envio foi feito, quando ele é registrado, então o sistema guarda o usuário que enviou e a data e a hora, para sustentar a segregação de funções.
- **AC4.1.4** — Dado que há campo inválido, quando uso "Enviar para Backoffice", então o envio é recusado e o sistema mostra o que corrigir.

### US4.2 — Ver a fila do Backoffice
**História:** Como Bruno, do Backoffice, quero uma lista única de processos esperando decisão, para escolher o que analisar sem depender de atribuição.
**Prioridade:** Must (esqueleto). **Requisitos:** FR4.3. **Dependências:** US4.1.
**INVEST:** pequeno; testável com vários processos e dois usuários.
**Critérios de aceite:**
- **AC4.2.1** — Dado que há processos em Enviado para Backoffice, quando abro a lista, então vejo todos eles, de qualquer usuário do Setor de Cadastro.
- **AC4.2.2** — Dado que sou do Backoffice, quando abro um processo da lista, então posso analisá-lo sem que ele tenha sido atribuído a mim.
- **AC4.2.3** — Dado que um processo foi aceito ou devolvido, quando abro a lista, então ele não aparece mais nela.
- **AC4.2.4** — Dado que sou do Setor de Cadastro apenas, quando procuro a lista de decisão do Backoffice, então não tenho acesso a ela. [assumption] Motivo: decorre de FR1.2 (aceitar e devolver são ações do perfil Backoffice); FR4.3 não diz isso de forma explícita.

### US4.3 — Ver o que o pedido muda
**História:** Como Bruno, quero ver o antes e o depois de cada campo num pedido de alteração, cancelamento ou reabertura, para decidir com base no que realmente muda.
**Prioridade:** Should. **Requisitos:** FR4.4. **Dependências:** US4.2, US7.1 a US7.3.
**INVEST:** depende dos pedidos (US7.x); testável por comparação de valores.
**Critérios de aceite:**
- **AC4.3.1** — Dado que um pedido de alteração está em Enviado para Backoffice, quando o abro, então vejo cada campo alterado com o valor atual e o novo valor.
- **AC4.3.2** — Dado que um pedido de cancelamento ou de reabertura está em Enviado para Backoffice, quando o abro, então vejo o status atual e o status pedido, com o motivo.
- **AC4.3.3** — Dado que o pedido está em Devolvido para correção, quando Carla o abre, então ela vê as mesmas alterações pedidas, com o antes e o depois.

### US4.4 — Corrigir e reenviar um processo devolvido
**História:** Como Carla, quero corrigir um processo devolvido e reenviá-lo, para que o Backoffice o analise de novo.
**Prioridade:** Must (esqueleto). **Requisitos:** FR3.6, FR4.1, FR5.1; origem Q5 opção B. **Dependências:** US5.1.
**INVEST:** testável pelo ciclo devolver, corrigir, reenviar.
**Critérios de aceite:**
- **AC4.4.1** — Dado que um processo está em Devolvido para correção, quando eu o abro, então vejo o motivo da devolução.
- **AC4.4.2** — Dado que corrigi os dados, quando uso "Enviar para Backoffice", então o processo volta a Enviado para Backoffice e o novo envio é registrado.
- **AC4.4.3** — Dado que corrigi os dados e saí sem reenviar, quando volto ao processo, então as correções não foram salvas e ele continua com os dados da devolução (a correção só vale no reenvio).
- **AC4.4.4** — Dado que o processo está em Devolvido para correção, quando o Backoffice abre a lista, então ele não aparece na lista de decisão.
- **AC4.4.5** — Dado que o processo está em Devolvido para correção, quando abro a tela de edição, então a ação "Salvar" não é oferecida; só "Enviar para Backoffice" e, quando aplicável, "Descartar".
- **AC4.4.6** — Dado que dois usuários do Setor de Cadastro abriram o mesmo processo Devolvido, quando o segundo tenta reenviar depois de o primeiro já ter reenviado, então vale o aviso de edição simultânea de US10.1.

---

## Grupo 5 — Decisão do Backoffice

### US5.1 — Devolver para correção
**História:** Como Bruno, quero devolver um processo com um motivo, para que o Setor de Cadastro corrija o que está errado.
**Prioridade:** Must (esqueleto). **Requisitos:** FR5.1. **Dependências:** US4.2.
**INVEST:** testável pela exigência do motivo.
**Critérios de aceite:**
- **AC5.1.1** — Dado que um processo está em Enviado para Backoffice, quando uso "Devolver para correção" com um motivo, então o processo passa a Devolvido para correção.
- **AC5.1.2** — Dado que não informei o motivo, quando uso "Devolver para correção", então a devolução não é feita e o sistema pede o motivo.
- **AC5.1.3** — Dado que devolvi um processo, quando Carla o abre, então o motivo está visível, inclusive quando é a orientação para cancelar.
- **AC5.1.4** — Dado que devolvi um processo, quando a devolução termina, então nada é publicado no tópico e o cliente mantém o status anterior.

### US5.2 — Aceitar o processo
**História:** Como Bruno, quero aceitar um processo, para que o cadastro verificado siga para as outras áreas.
**Prioridade:** Must (esqueleto). **Requisitos:** FR5.2. **Dependências:** US4.2 (US6.1 depende desta, não o contrário).
**INVEST:** valioso; esta história descreve a mudança de status do processo e do cliente. Aceite e publicação são uma única operação: se a publicação falhar, nenhum status muda (AC6.3.1). Por isso US5.2, US6.1 e US6.3 entram juntas na primeira fatia e não são entregues separadas.
**Critérios de aceite:**
- **AC5.2.1** — Dado que um processo de novo cadastro está em Enviado para Backoffice, quando o aceito, então ele passa a Aceito e enviado para processamento e o cliente passa a Ativo.
- **AC5.2.2** — Dado que o processo é um pedido de alteração, quando o aceito, então os dados novos passam a ser os dados atuais e o cliente continua Ativo.
- **AC5.2.3** — Dado que o processo é um pedido de cancelamento, quando o aceito, então o cliente passa a Cancelado.
- **AC5.2.4** — Dado que o processo é um pedido de reabertura, quando o aceito, então o cliente passa a Ativo, com os dados novos como dados atuais.

### US5.3 — Decisão simultânea no mesmo processo
**História:** Como Bruno, quero ser avisado quando outro colega já decidiu o mesmo processo, para não duplicar nem desfazer a decisão dele sem saber.
**Prioridade:** Should. **Requisitos:** FR5.4. **Dependências:** US5.1, US5.2.
**INVEST:** testável com duas sessões simultâneas.
**Critérios de aceite:**
- **AC5.3.1** — Dado que dois usuários do Backoffice abriram o mesmo processo, quando o primeiro o aceita, então o segundo, ao tentar decidir, vê um aviso de que o processo já foi decidido.
- **AC5.3.2** — Dado que o segundo usuário recebeu o aviso, quando tenta aceitar ou devolver, então a ação dele não é aplicada.
- **AC5.3.3** — Dado que o primeiro usuário devolveu o processo, quando o segundo tenta aceitá-lo, então a ação do segundo não é aplicada e nada é publicado.

---

## Grupo 6 — Publicação no tópico

### US6.1 — Publicar o cadastro aceito
**História:** Como as outras áreas, que recebem o tópico, quero receber o cadastro completo quando o Backoffice aceitar, para processar só dados verificados.
**Prioridade:** Must (esqueleto). **Requisitos:** FR6.1, FR6.5, FR6.7, NFR8. **Dependências:** US5.2 (este é o único sentido da dependência).
**INVEST:** testável publicando num tópico de teste; as outras áreas aparecem como consumidoras, sem persona (Q1).
**Critérios de aceite:**
- **AC6.1.1** — Dado que o Backoffice aceita o primeiro processo de um cliente, quando o aceite termina, então o sistema publica no tópico todos os dados do cadastro.
- **AC6.1.2** — Dado que a mensagem é publicada, quando a leio no tópico, então ela traz o Id Processo.
- **AC6.1.3** — Dado que o processo está pendente, devolvido, desfeito ou descartado, quando o tempo passa, então nada é publicado e o cadastro não vai às outras áreas.
- **AC6.1.4** — Dado que, num teste, a publicação deu certo e o sistema foi forçado a falhar antes de gravar o aceite, quando o Backoffice aceita de novo, então o cadastro é publicado outra vez com o mesmo Id Processo da primeira mensagem (o sistema não garante publicação única, conforme Q4 do Requisitos).

### US6.2 — Publicar alteração, cancelamento e reabertura
**História:** Como as outras áreas, quero receber o histórico do que mudou e os novos valores quando o Backoffice aceitar um pedido, para atualizar meus dados.
**Prioridade:** Should. **Requisitos:** FR6.2, FR6.3, FR6.4. **Dependências:** US5.2, US6.1 (e os pedidos US7.1 a US7.3 existem para serem aceitos).
**INVEST:** reúne três variações de dados da mesma publicação; ainda testável por tipo de pedido. Se Delivery Planning achar grande, divide-se por tipo.
**Critérios de aceite:**
- **AC6.2.1** — Dado que o Backoffice aceita um pedido de alteração, quando o aceite termina, então o sistema publica o histórico do que mudou e os novos valores dos campos.
- **AC6.2.2** — Dado que o Backoffice aceita um pedido de cancelamento de cadastro já aceito, quando o aceite termina, então a mensagem traz o histórico, os novos valores e a indicação do cancelamento.
- **AC6.2.3** — Dado que o Backoffice aceita um pedido de reabertura, quando o aceite termina, então a mensagem traz o histórico, os novos valores e a indicação da reabertura.
- **AC6.2.4** — Dado que o pedido foi devolvido ou descartado, quando o tempo passa, então nada é publicado.

### US6.3 — Falha na publicação
**História:** Como Bruno, quero que uma falha na publicação não mude nenhum status, para que eu possa aceitar de novo sem deixar o cadastro em estado errado.
**Prioridade:** Must. **Requisitos:** FR6.6, FR6.7. **Dependências:** US6.1.
**INVEST:** testável simulando o tópico indisponível.
**Critérios de aceite:**
- **AC6.3.1** — Dado que o tópico está indisponível, quando aceito um processo, então o processo continua em Enviado para Backoffice e o cliente mantém o status anterior.
- **AC6.3.2** — Dado que a publicação falhou, quando a tela responde, então vejo uma mensagem de erro e entendo que preciso aceitar novamente.
- **AC6.3.3** — Dado que a publicação falhou, quando aceito de novo e o tópico responde, então o processo é aceito e publicado normalmente.
- **AC6.3.4** — Dado que, num teste, o tópico falhou no primeiro aceite e voltou, quando o Backoffice aceita de novo, então a mensagem publicada traz o Id Processo do processo aceito (o mesmo que o processo tinha antes da falha).

### US6.4 — Alerta de falha na publicação
**História:** Como a equipe técnica, quero ser avisada quando a publicação no tópico falhar, para agir antes que alguém reclame.
**Prioridade:** Must. **Requisitos:** NFR7 (agora com a Q8 opção B em `requirements.md`). **Dependências:** US6.3.
**INVEST:** testável simulando a falha e conferindo o e-mail; a equipe técnica não tem persona (Q1).
**Critérios de aceite:**
- **AC6.4.1** — Dado que a publicação no tópico falhou, quando a falha é detectada, então o sistema registra o erro tecnicamente.
- **AC6.4.2** — Dado que a publicação falhou, quando a falha é registrada, então a equipe técnica recebe um e-mail de alerta em até 1 minuto, a qualquer hora (NFR7; o limite de 1 minuto é a suposição de NFR7).
- **AC6.4.3** — Dado que o alerta foi enviado, quando o leio, então ele traz o Id Processo e o horário da falha. [assumption] Motivo: a Q8 não definiu o conteúdo do alerta. Fica fora dele o CPF e os dados do cliente, por cautela, sem decidir a análise da LGPD, que NFR6 adiou.

---

## Grupo 7 — Pedidos de alteração, cancelamento e reabertura

### US7.1 — Pedir a alteração de dados de um cliente Ativo
**História:** Como Carla, quero pedir a alteração de dados de um cliente Ativo, para corrigir ou atualizar dados já aceitos com a verificação do Backoffice.
**Prioridade:** Should. **Requisitos:** FR7.1, FR7.4, FR7.5, FR7.6. **Dependências:** US2.3, US4.1.
**INVEST:** testável pelo ciclo alteração, envio, decisão.
**Critérios de aceite:**
- **AC7.1.1** — Dado que o cliente está Ativo e sem processo aberto, quando peço a alteração e informo o motivo, então abre-se um novo processo em Rascunho, com novo Id Processo, e o cliente continua Ativo.
- **AC7.1.2** — Dado que não informei o motivo, quando peço a alteração, então o pedido não é realizado.
- **AC7.1.3** — Dado que o cliente já tem um processo aberto, quando tento pedir a alteração, então o sistema não abre outro processo.
- **AC7.1.4** — Dado que o pedido foi realizado, quando consulto o histórico, então o motivo consta nele.

### US7.2 — Pedir o cancelamento de um cliente
**História:** Como Carla, quero pedir o cancelamento de um cliente Ativo, para que ele deixe de ser tratado como cliente depois da decisão do Backoffice.
**Prioridade:** Should. **Requisitos:** FR7.2, FR7.4, FR7.5. **Dependências:** US2.3, US4.1.
**INVEST:** inclui a exceção do processo devolvido; testável por cenário de estado.
**Critérios de aceite:**
- **AC7.2.1** — Dado que o cliente está Ativo e sem processo aberto, quando peço o cancelamento e informo o motivo, então abre-se um novo processo em Rascunho e o cliente continua Ativo até a aceitação.
- **AC7.2.2** — Dado que o cliente tem um processo em Devolvido para correção, quando peço o cancelamento com motivo, então o processo devolvido termina em Alterações Descartadas e o novo processo começa em Rascunho.
- **AC7.2.3** — Dado que o cliente está Novo ou tem um processo em Enviado para Backoffice, quando tento pedir o cancelamento, então o pedido não é oferecido.
- **AC7.2.4** — Dado que não informei o motivo, quando peço o cancelamento, então o pedido não é realizado.

### US7.3 — Pedir a reabertura de um cliente Cancelado
**História:** Como Carla, quero pedir a reabertura de um cliente Cancelado, para voltar a atendê-lo com o mesmo Id Cliente e o histórico preservado.
**Prioridade:** Should. **Requisitos:** FR7.3, FR7.4, FR7.6. **Dependências:** US2.3, US4.1.
**INVEST:** só o Setor de Cadastro inicia; testável pela conservação do Id Cliente.
**Critérios de aceite:**
- **AC7.3.1** — Dado que o cliente está Cancelado e sem processo aberto, quando peço a reabertura com motivo, então abre-se um novo processo em Rascunho, com o mesmo Id Cliente, Cancelado nos dados atuais e Ativo nos dados novos.
- **AC7.3.2** — Dado que o processo de reabertura está em Rascunho, quando o edito, então todos os campos são editáveis, exceto o CPF, e vêm preenchidos com todo o histórico.
- **AC7.3.3** — Dado que sou do Backoffice, quando procuro reabrir um cliente, então a ação não é oferecida.
- **AC7.3.4** — Dado que não informei o motivo, quando peço a reabertura, então o pedido não é realizado.

---

## Grupo 8 — Descarte

### US8.1 — Descartar o primeiro processo
**História:** Como Carla, quero descartar um cadastro novo que não vai adiante, para liberar o CPF sem deixar um cliente Novo parado.
**Prioridade:** Should. **Requisitos:** FR8.1, FR8.3. **Dependências:** US3.2.
**INVEST:** testável pelo CPF liberado.
**Critérios de aceite:**
- **AC8.1.1** — Dado que o primeiro processo está em Rascunho ou Devolvido para correção, quando uso "Descartar", então o processo termina em Alterações Descartadas e nada é publicado.
- **AC8.1.2** — Dado que descartei o primeiro processo, quando consulto o CPF, então o cliente deixa de existir como Novo e o CPF fica livre para um novo cadastro.
- **AC8.1.3** — Dado que descartei o processo, quando abro o histórico, então o histórico do cadastro descartado foi mantido.
- **AC8.1.4** — Dado que o processo está em Enviado para Backoffice, quando procuro descartá-lo, então a ação não é oferecida.
- **AC8.1.5** — Dado que um colega do Setor de Cadastro salvou o rascunho, quando eu o descarto, então o descarte é aceito, pois qualquer usuário do setor pode retomar ou descartar o rascunho de outro (FR3.5).

### US8.2 — Descartar um pedido
**História:** Como Carla, quero descartar um pedido de alteração, cancelamento ou reabertura que não vai adiante, para voltar o cliente ao estado anterior.
**Prioridade:** Should. **Requisitos:** FR8.1, FR8.2. **Dependências:** US7.1 a US7.3.
**INVEST:** testável por tipo de pedido.
**Critérios de aceite:**
- **AC8.2.1** — Dado que um pedido de alteração ou de cancelamento está em Rascunho ou Devolvido para correção, quando o descarto, então o processo termina em Alterações Descartadas e o cliente continua Ativo com os dados atuais.
- **AC8.2.2** — Dado que um pedido de reabertura está em Rascunho ou Devolvido para correção, quando o descarto, então o processo termina em Alterações Descartadas e o cliente continua Cancelado.
- **AC8.2.3** — Dado que descartei o pedido, quando consulto o histórico, então o que foi pedido permanece nele.
- **AC8.2.4** — Dado que descartei o pedido, quando verifico o tópico, então nada foi publicado.

---

## Grupo 9 — Status, dados e histórico

### US9.1 — Consultar status e dados cadastrais
**História:** Como Carla ou Bruno, quero ver o status de qualquer cadastro e abrir seus dados, para saber em que ponto está e conferir o que foi preenchido.
**Prioridade:** Must (esqueleto). **Requisitos:** FR9.1, FR9.2, FR9.3. **Dependências:** US1.1.
**INVEST:** testável por status; o botão do aviso de envio (US4.1) leva a esta tela.
**Critérios de aceite:**
- **AC9.1.1** — Dado que há cadastros de vários usuários, quando abro a tela de status, então vejo o status do cadastro (Novo, Ativo, Cancelado) e do processo (Rascunho, Enviado para Backoffice, Devolvido para correção, Aceito e enviado para processamento, Alterações Descartadas), de qualquer usuário do Setor de Cadastro.
- **AC9.1.2** — Dado que informo um CPF na tela de status, quando consulto, então vejo o cadastro daquele CPF.
- **AC9.1.3** — Dado que abro os dados cadastrais de um cliente, quando a tela carrega, então vejo todos os dados, sem mascaramento, com qualquer um dos dois perfis (decisão do MVP; análise da LGPD adiada, NFR6).

### US9.2 — Consultar o histórico de um cadastro
**História:** Como Carla ou Bruno, quero consultar o histórico de um cadastro, para saber quem fez cada mudança, quando e por quê.
**Prioridade:** Must. **Requisitos:** FR9.4, NFR5. **Dependências:** US9.1.
**INVEST:** testável por qualquer ação das outras histórias.
**Critérios de aceite:**
- **AC9.2.1** — Dado que um campo ou um status mudou, quando consulto o histórico, então vejo o antes e o depois, o usuário, a data e a hora.
- **AC9.2.2** — Dado que houve mensagem ou motivo (devolução, pedido), quando consulto o histórico, então o texto aparece no registro correspondente.
- **AC9.2.3** — Dado que o cadastro é de um cliente Novo descartado, quando consulto o histórico, então ele foi mantido.
- **AC9.2.4** — Dado que sou de qualquer um dos dois perfis, quando consulto o histórico de qualquer cadastro, então tenho acesso.

---

## Grupo 10 — Edição simultânea

### US10.1 — Aviso de edição simultânea
**História:** Como Carla, quero ser avisada quando outra pessoa salvou o cadastro antes de mim, para não sobrescrever o trabalho dela sem saber.
**Prioridade:** Should. **Requisitos:** FR10.1 (estendido ao reenvio de Devolvido; ver AC10.1.4). **Dependências:** US3.2, US4.4 (só neste sentido).
**INVEST:** testável com duas sessões simultâneas.
**Critérios de aceite:**
- **AC10.1.1** — Dado que dois usuários abriram o mesmo cadastro, quando o segundo tenta salvar depois de o primeiro ter salvado, então o sistema mostra um aviso.
- **AC10.1.2** — Dado que recebi o aviso, quando quero continuar, então o sistema exige que eu recarregue os dados antes.
- **AC10.1.3** — Dado que recarreguei, quando salvo de novo, então o que o primeiro usuário salvou não foi sobrescrito.
- **AC10.1.4** — Dado que dois usuários abriram o mesmo processo Devolvido, quando o segundo tenta reenviar depois de o primeiro já ter reenviado, então o sistema mostra o mesmo aviso e exige recarregar (em Devolvido não há "Salvar"; ver AC4.4.5).

---

## Assumptions & Open Questions

- Atualizado nesta etapa (a pedido da revisão): `requirements.md` e seu `traceability.json` receberam FR1.6 (credenciais) e FR1.7 (redefinição de senha), ambos de origem Q7 opção B; FR3.6 ganhou a decisão da Q5 opção B; NFR7 passou a refletir a Q8 opção B; e o "Fora do escopo" passou a listar o e-mail de redefinição e o alerta como exceções às notificações.
- Suposições com valor padrão, a confirmar pelo dono do produto: senha com pelo menos 8 caracteres (AC1.2.2); link de redefinição válido por 1 hora (AC1.2.4); redefinição remove o bloqueio (AC1.2.6) e encerra as outras sessões (AC1.2.7); aviso de sessão 2 minutos antes do fim (AC1.3.2); alerta em até 1 minuto (AC6.4.2); mensagem de login que não diz se o erro é do login ou da senha (AC1.1.2); mesma resposta para e-mail inexistente (AC1.2.3); lista do Backoffice inacessível ao Cadastro (AC4.2.4); conteúdo do alerta sem dados do cliente (AC6.4.3).
- Tensão registrada: o alerta a qualquer hora (NFR7) convive com a disponibilidade só em horário comercial (NFR2). Decidir em NFR Requirements.
- Pergunta aberta: o texto do e-mail de redefinição e a política de senha além do tamanho mínimo (reuso, complexidade).
- Pergunta aberta (lacuna R-02): o horário exato de NFR2; "de segunda a sexta, das 8h às 19h" é só exemplo.
- Pergunta aberta (lacuna R-04): o que conta como "uso" para a sessão de US1.3.
- Pergunta aberta (lacuna R-05): regra de validação do telefone e CPFs de dígitos repetidos (US2.1, US3.1).
- Pergunta aberta (lacuna R-07): tamanho da base para o teste de carga de NFR3. NFR1, NFR2 e NFR3 seguem adiados para NFR Requirements (nenhuma história os cobre).
- RN01 agora tem critério (AC2.1.5). RN18 do PRD (sem idade mínima e sem anexos) não gera história: é uma ausência de função; o sistema não valida idade mínima nem aceita anexos.
- Pergunta aberta (lacuna R-09): vários requisitos de `requirements.md` ainda não têm critério de aprovação; as histórias acima trazem critérios, mas o que eles não cobrem precisa de outra rodada.
- Pergunta aberta: AC2.1.4 interpreta "somente os cadastros do próprio sistema" (FR2.1) como "o CPF não é buscado em outros sistemas".

## Sources

- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/requirements-analysis/requirements.md`: FR1 a FR10, NFR1 a NFR9.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/practices-discovery/team-practices.md`: esqueleto ponta a ponta, test-after, piso de 80%.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/requirements-analysis/reviews/review-01.md`: lacunas R-01 a R-09.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/user-stories/user-stories-questions.md`: Q1 A, Q2 A, Q3 A, Q4 A, Q5 B, Q6 B, Q7 B, Q8 B.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/user-stories/personas.md`: Carla e Bruno.
- `aidlc/spaces/default/knowledge/documents/PRD.md` (PRD v7): seções 3, 5 e 8 a 10.
