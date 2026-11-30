# Requisitos — Sistema de Cadastro de Novos Clientes (MVP)

Este documento organiza os requisitos do MVP a partir do PRD v7 (`aidlc/spaces/default/knowledge/documents/PRD.md`), da declaração de intenção (`ideation/intent-capture/intent-statement.md`), do documento de escopo (`ideation/scope-definition/scope-document.md`), das práticas do time (`inception/practices-discovery/team-practices.md`) e das respostas de `requirements-analysis-questions.md`. Cada requisito cita a fonte: um item do PRD (RF, RN ou seção), uma resposta (Q) ou um documento acima. Os identificadores `FR` e `NFR` são novos e permanentes; a coluna de fonte liga cada um ao identificador original do PRD.

Profundidade: Standard. Escopo: `mvp`.

## Análise da intenção

Objetivo: permitir que o setor de Cadastro registre novos clientes e que somente cadastros aceitos pelo Backoffice sejam publicados no tópico, para que as outras áreas recebam dados verificados, sem os erros de preenchimento de hoje (intent-statement.md, Problem Statement). O MVP cobre todo o PRD v7, exceto o que o PRD lista como fora do escopo (scope-document.md).

Como o MVP é aceito (scope-document.md; intent-statement.md, Success Metrics):

| Condição | Meta |
|---|---|
| Cadastros feitos pelo setor de Cadastro, aceitos pelo Backoffice e publicados no tópico | 10 cadastros, sem prazo |
| Reclamações sobre erros de preenchimento, colhidas fora do sistema | Nenhuma durante 60 dias |

## Requisitos funcionais

### FR1. Acesso, perfis e segregação de funções

- **FR1.1** — O sistema só pode ser usado após autenticação do usuário, com login próprio. Critério: uma tela do sistema aberta sem sessão válida redireciona para o login. Fonte: RF01; PRD seção 9; constraint-register.md C03.
- **FR1.2** — O sistema controla o acesso por perfil (Setor de Cadastro e Backoffice), conforme a tabela de permissões da seção 3 do PRD. Critério: uma ação que o perfil não possui é recusada, mesmo se chamada diretamente. Fonte: RF02; PRD seção 3.
- **FR1.3** — Um usuário que tenha os dois perfis não pode aceitar nem devolver um processo do qual fez qualquer envio, não só o último. Critério: o usuário que enviou o processo na primeira e na segunda vez é recusado ao aceitar ou devolver. Fonte: RF35; RN31; PRD seção 9.
- **FR1.4** — As contas e os perfis dos colaboradores entram no sistema por carga feita pela equipe técnica fora do sistema, por procedimento combinado, quando houver mudança. O sistema não tem tela de criação de usuários nem de atribuição de perfis. Critério: o sistema não oferece tela de administração de usuários; uma conta carregada consegue entrar com o perfil atribuído. Fonte: Q5, opção A; PRD seções 3 e 4.2.
- **FR1.5** — A sessão encerra após 15 minutos sem uso. A tela de cadastro com dados não salvos exibe aviso antes de a sessão encerrar. Critério: após 15 minutos sem ação, a próxima ação pede novo login; o aviso aparece antes do encerramento quando há dados não salvos. Fonte: Q6, opção A; `requirements-analysis-questions.md`, Q6.

- **FR1.6** — Credenciais das contas carregadas: a carga define uma senha inicial, que o usuário é obrigado a trocar no primeiro acesso; a senha nova tem pelo menos 8 caracteres [assumption]; 5 tentativas de senha erradas seguidas bloqueiam a conta por 15 minutos; a desativação de uma conta é feita pela equipe técnica, na carga. Critério: o primeiro acesso exige a troca de senha; a 6ª tentativa após 5 erros é recusada por 15 minutos; conta desativada não entra. Fonte: Q7 de `user-stories-questions.md` (opção B); lacuna R-03 da revisão de Requisitos.
- **FR1.7** — Redefinição de senha: a tela de login oferece "esqueci minha senha", que envia ao e-mail da conta um link de uso único, válido por 1 hora [assumption]. O link usado, vencido ou de conta desativada é recusado. A redefinição remove o bloqueio de FR1.6 [assumption] e encerra as outras sessões da conta [assumption]. Critério: link usado duas vezes é recusado na segunda; link com mais de 1 hora é recusado. Fonte: Q7 de `user-stories-questions.md` (opção B).

### FR2. Consulta de CPF

- **FR2.1** — Os dois perfis consultam um cliente pelo CPF, considerando somente os cadastros do próprio sistema. O setor de Cadastro consulta antes de iniciar um novo cadastro; o Backoffice não pode iniciar cadastro a partir da consulta. Fonte: RF03; RN01; RN02; RN04.
- **FR2.2** — A consulta e o preenchimento do cadastro são funções separadas, em telas distintas. Fonte: RF10.
- **FR2.3** — CPF inválido (menos de 11 dígitos ou dígitos verificadores inválidos) mostra a mensagem de CPF inválido, não faz a consulta e não permite iniciar o cadastro. Fonte: RF26; RN09; PRD seção 5.9.
- **FR2.4** — Se o CPF tem cliente Novo ou Ativo, ou qualquer cliente com processo aberto, o sistema mostra o status, a mensagem "cadastro já iniciado" e um link para os dados cadastrais, e impede o novo cadastro. Fonte: RF04; RN04; PRD seção 5.4.
- **FR2.5** — Se o cliente está Ativo sem processo aberto, a consulta oferece ao setor de Cadastro o pedido de alteração ou de cancelamento. Se está Cancelado sem processo aberto, mostra que existe cadastro cancelado, com link para os dados, e oferece a reabertura. Essas ações não são oferecidas ao Backoffice. Fonte: RF25; RF36; PRD seção 5.4.
- **FR2.6** — O cliente Cancelado aparece nas consultas de CPF e não aparece como pendente para nenhum setor, exceto quando há processo aberto, como um pedido de reabertura. Fonte: RF24.

### FR3. Cadastro de novo cliente e rascunho

- **FR3.1** — O setor de Cadastro preenche o cadastro de um novo cliente com os campos do PRD (seção 8): Nome e CPF obrigatórios; e-mail, telefone, data de nascimento e endereço opcionais. O primeiro processo (Id Processo 1) deixa o cliente com status Novo. Fonte: RF05; RN08; PRD seções 5.1 e 8.
- **FR3.2** — Validações dos campos: e-mail no formato nome@dominio; telefone com DDD e número válidos; data de nascimento válida e não futura; CEP com 8 dígitos; UF uma das 27 siglas válidas; se qualquer campo de endereço for preenchido, todos os demais, exceto complemento, passam a ser obrigatórios. Fonte: RN08; RN09; PRD seção 8.
- **FR3.3** — O setor de Cadastro salva o processo como rascunho pela ação "Salvar". O Nome e todas as validações de FR3.2 são exigidos já ao salvar; um rascunho não é salvo com campo inválido nem com endereço parcial. O sistema exibe uma confirmação simples de que foi salvo, sem o aviso de "cadastro realizado". Fonte: RF11; RF06; RN10.
- **FR3.4** — Um rascunho pode ficar parado indefinidamente e o cliente segue com os dados atuais. Um novo cadastro pode ser enviado ao Backoffice sem ter sido salvo antes. Fonte: PRD seção 5.2; RN13; RN34.
- **FR3.5** — Qualquer usuário do setor de Cadastro pode retomar ou descartar um rascunho do primeiro processo ou de pedido esquecido por outro usuário. Fonte: RF31.
- **FR3.6** — Só o setor de Cadastro edita processos com status Rascunho ou Devolvido para correção. Processos em Enviado para Backoffice, Aceito e enviado para processamento ou Alterações Descartadas não são editáveis pelo setor de Cadastro. Em Devolvido para correção, a ação "Salvar" não existe: as correções só valem quando o processo é reenviado, e sair sem reenviar mantém os dados da devolução. Fonte: RN07; PRD seção 3; Q5 de `user-stories-questions.md` (opção B).
- **FR3.7** — O CPF só pode ser alterado enquanto o cliente estiver Novo. A cada edição, o sistema valida o CPF e aplica a verificação do PRD 5.12: sem cadastro, aceita; cliente Ativo ou Cancelado sem processo aberto, pergunta se o usuário quer abrir pedido de alteração, de cancelamento ou de reabertura; cliente Novo ou com processo aberto, recusa com "cadastro já iniciado" e o link para os dados. Se o usuário recusar abrir o pedido, o CPF digitado é recusado e a edição continua com o anterior. Fonte: RF29; RN23; RN26; PRD seção 5.12.
- **FR3.8** — Se o usuário aceitar iniciar outro processo na edição do CPF, o sistema avisa antes e, com a confirmação, o cadastro em edição termina em Alterações Descartadas, o cliente Novo deixa de existir e o CPF original fica livre. Fonte: RF30; RN28.

### FR4. Envio ao Backoffice

- **FR4.1** — O setor de Cadastro envia o processo (novo, reenviado após correção, ou pedido) pela ação "Enviar para Backoffice"; o processo passa a Enviado para Backoffice. Em todo envio, o sistema exibe o aviso de que o cadastro foi realizado e um botão para consultar o status. Fonte: RF06; RF07; PRD seção 5.1.
- **FR4.2** — O sistema registra cada envio de um processo e o usuário que o fez, para sustentar FR1.3. Fonte: RF35; RN31 (derivado).
- **FR4.3** — O Backoffice tem uma lista única de processos em Enviado para Backoffice. Qualquer usuário do Backoffice pode analisar qualquer processo da lista, sem atribuição. Fonte: RF33; RN32.
- **FR4.4** — Enquanto um pedido de alteração, de cancelamento ou de reabertura estiver em Enviado para Backoffice ou Devolvido para correção, o sistema mostra as alterações pedidas, com o antes e o depois dos campos. Fonte: RF20; PRD seções 5.6 a 5.8.

### FR5. Decisão do Backoffice

- **FR5.1** — O Backoffice devolve um processo em Enviado para Backoffice pela ação "Devolver para correção", com o campo "motivo" obrigatório, que pode conter a orientação para cancelar. Sem motivo, a devolução não é feita. O motivo fica visível para quem corrige. Fonte: RF12; RN06; RN11.
- **FR5.2** — O Backoffice aceita um processo em Enviado para Backoffice. Ao aceitar, o processo passa a Aceito e enviado para processamento, o cliente assume o status do pedido (Ativo ou Cancelado) e os dados novos passam a ser os dados atuais. Fonte: RF13; RN03; RN20; PRD seção 5.5.
- **FR5.3** — O Backoffice não altera dados diretamente, não cancela diretamente, não cadastra clientes e não inicia reaberturas. Fonte: RN02; RN11; PRD seção 3.
- **FR5.4** — Se dois usuários do Backoffice agirem no mesmo processo, o segundo vê um aviso de que o processo já foi decidido e sua ação não é aplicada. Fonte: RF37; RN33.

### FR6. Publicação no tópico

- **FR6.1** — Ao aceitar o primeiro processo, o sistema publica no tópico todos os dados do cadastro. Fonte: RF22; PRD seção 10.
- **FR6.2** — Ao aceitar um pedido de alteração, publica o histórico do que mudou e os novos valores dos campos. Fonte: RF27.
- **FR6.3** — Ao aceitar um pedido de cancelamento de cadastro já aceito, publica o histórico do que mudou e os novos valores, indicando o cancelamento. Fonte: RF23; RN17.
- **FR6.4** — Ao aceitar um pedido de reabertura, publica o histórico do que mudou e os novos valores, indicando a reabertura. Fonte: RF32; RN30.
- **FR6.5** — Processo pendente, devolvido, desfeito ou descartado não publica nada. O cadastro não vai às outras áreas enquanto não sair do setor de Cadastro e do Backoffice. Fonte: RN15; RN16; RN17; RN21.
- **FR6.6** — Se a publicação falhar, nenhum status muda e o Backoffice vê uma mensagem de erro e precisa aceitar novamente. Critério: com o tópico indisponível, o processo continua em Enviado para Backoffice e o cliente mantém o status anterior. Fonte: RF28; RN22; PRD seção 5.11.
- **FR6.7** — Toda mensagem publicada traz o Id Processo, para que as áreas ignorem uma repetição. Se a publicação der certo mas o sistema falhar logo depois, o novo aceite pode publicar o mesmo cadastro outra vez; o sistema não precisa garantir uma única publicação por aceite. Critério: duas publicações do mesmo aceite carregam o mesmo Id Processo. Fonte: Q4, opção A; RF28.

### FR7. Pedidos de alteração, cancelamento e reabertura

- **FR7.1** — O setor de Cadastro pede a alteração de dados de um cliente Ativo sem processo aberto, informando o motivo. Abre-se um novo processo, em Rascunho, com novo Id Processo; o cliente continua Ativo. Fonte: RF18; RN14; PRD seção 5.8.
- **FR7.2** — O setor de Cadastro pede o cancelamento de um cliente Ativo sem processo aberto, ou com processo em Devolvido para correção, informando o motivo. Com processo devolvido, ele termina em Alterações Descartadas e o novo processo começa em Rascunho. Não se pede cancelamento de cliente Novo nem de processo em Enviado para Backoffice. Fonte: RF17; RN13; RN24; PRD seção 5.7.
- **FR7.3** — O setor de Cadastro pede a reabertura de um cliente Cancelado sem processo aberto, informando o motivo. Abre-se um novo processo, em Rascunho, com o mesmo Id Cliente, Cancelado nos dados atuais e Ativo nos dados novos, com os campos preenchidos e todo o histórico. Todos os campos são editáveis, exceto o CPF. Só o setor de Cadastro inicia a reabertura. Fonte: RF25; RN27; RN19; PRD seção 5.6.
- **FR7.4** — Os pedidos de alteração, de cancelamento e de reabertura exigem motivo, que entra no histórico. Sem motivo, o pedido não é realizado. Fonte: RN14.
- **FR7.5** — Cada cliente tem no máximo um processo aberto por vez (Rascunho, Enviado para Backoffice ou Devolvido para correção), salvo a exceção de FR7.2. Fonte: RN24; PRD seção 5.5.
- **FR7.6** — Cada cliente tem um Id Cliente que não muda, inclusive na reabertura, e cada mudança abre um processo com novo Id Processo. Cada CPF tem um único cliente. Fonte: RN19; RN04.

### FR8. Descarte de processos

- **FR8.1** — O setor de Cadastro descarta o primeiro processo ou um pedido de alteração, de cancelamento ou de reabertura, em Rascunho ou Devolvido para correção. O processo termina em Alterações Descartadas e nada é publicado. Fonte: RF19; RN15; PRD seção 5.10.
- **FR8.2** — No descarte de pedido de alteração ou de cancelamento, o cliente continua Ativo com os dados atuais; no de reabertura, continua Cancelado. O que foi pedido só permanece no histórico. Fonte: RN15.
- **FR8.3** — No descarte do primeiro processo, o cliente deixa de existir como Novo, o CPF fica livre para um novo cadastro e mantém-se apenas o histórico. Fonte: RN25.

### FR9. Status, dados cadastrais e histórico

- **FR9.1** — Uma tela de status mostra o status de cada cadastro (Novo, Ativo, Cancelado) e do processo (Rascunho, Enviado para Backoffice, Devolvido para correção, Aceito e enviado para processamento, Alterações Descartadas). Os dois perfis veem todos os cadastros, de qualquer usuário do setor de Cadastro. Fonte: RF09; PRD seção 5.5.
- **FR9.2** — A tela de status permite consultar um cadastro pelo CPF. Fonte: RF14.
- **FR9.3** — Os dois perfis abrem os dados cadastrais de um cliente. Nenhum dado é mascarado e os dois perfis veem todos os dados, no MVP. Fonte: RF15; PRD seção 9; Q7, opção A.
- **FR9.4** — Cada cadastro tem um histórico com mensagens, mudanças de status e o antes e o depois de toda alteração de campo ou de status. Cada registro guarda o usuário, a data e a hora, e a mensagem ou o motivo quando houver. Os dois perfis consultam o histórico de qualquer cadastro. O histórico de um cliente Novo descartado é mantido. Fonte: RF21; PRD seção 8.

### FR10. Edição simultânea

- **FR10.1** — Quando um usuário tenta salvar ou reenviar (processo Devolvido, onde não há "Salvar") um cadastro depois de outra pessoa já ter salvado, o sistema mostra um aviso e exige que ele recarregue os dados antes de continuar. Nenhuma alteração é sobrescrita sem que o usuário saiba. Fonte: RF34; RN29; PRD seção 5.13.

## Requisitos não funcionais

- **NFR1 — Volume.** O sistema suporta até 20 usuários e até 50 cadastros por dia no MVP. Fonte: Q1, opção A.
- **NFR2 — Disponibilidade.** O sistema precisa estar disponível em horário comercial (por exemplo, de segunda a sexta, das 8h às 19h), com parada permitida fora dele, inclusive para publicações manuais. Fonte: Q2, opção A; team-practices.md, Deployment.
- **NFR3 — Desempenho.** Até 2 segundos em 95% das ações de consultar CPF, salvar e abrir a tela de status, dentro do volume de NFR1. Critério: medido em teste de carga com o volume de NFR1. Fonte: Q3, opção A.
- **NFR4 — Segurança de acesso.** Autenticação obrigatória (FR1.1), controle por perfil (FR1.2), encerramento de sessão em 15 minutos (FR1.5), segregação de funções (FR1.3). Credenciais e segredos nunca ficam no código. Fonte: PRD seção 9; Q5; Q6; construction.md (guardrails).
- **NFR5 — Auditabilidade.** Toda alteração de campo ou de status, em qualquer momento, é registrada no histórico com usuário, data e hora e o antes e o depois (FR9.4). Fonte: PRD seção 9.
- **NFR6 — Dados pessoais e LGPD.** No MVP o sistema mantém o que o PRD define: nenhum dado mascarado, os dois perfis veem tudo e não há prazo de guarda nem exclusão automática. Uma análise da LGPD (mascaramento do CPF e dos contatos, prazo de guarda, base legal) fica registrada como pendência para uma etapa posterior. Fonte: Q7, opção A; PRD seção 9; feasibility-assessment.md.
- **NFR7 — Observabilidade.** O sistema registra tecnicamente os erros e, em até 1 minuto [assumption] depois de uma falha na publicação no tópico, envia um alerta por e-mail à equipe técnica, a qualquer hora, inclusive fora do horário comercial de NFR2. Fonte: Q8, opção A (registro e alerta); Q8 de `user-stories-questions.md`, opção B (destinatário e horário); operation.md (guardrails).
- **NFR8 — Consistência da publicação.** Entrega do tópico pelo menos uma vez, com Id Processo para o consumidor ignorar repetição (FR6.7). Fonte: Q4, opção A.
- **NFR9 — Qualidade do código.** Piso de cobertura de 80% das linhas, testes executados em CI antes do merge, formatador e linter padrão da linguagem escolhida com falha bloqueando o merge. Fonte: team-practices.md, Testing Posture e Code Style.

## Restrições

- **Tópico**: o envio às outras áreas é por publicação em tópico, restrição declarada pelo stakeholder. Fonte: PRD seção 10; constraint-register.md C01.
- **Publicação manual**: todos os ambientes são publicados à mão, e há congelamento de mudanças em dezembro e no início de janeiro, com só correção urgente aprovada. Fonte: team-practices.md, Deployment.
- **Infraestrutura**: a empresa tem conta AWS sem nenhum serviço de aplicação em uso; não há pipeline nem ambiente existentes. Fonte: team-practices.md; constraint-register.md C04.
- **Prazo**: há data-limite para liberar o MVP, em até 3 meses; se escopo e prazo não couberem, a data se move e o escopo fica. Fonte: scope-document.md; constraint-register.md C06 e C07.
- **Stack**: linguagem e stack ainda não escolhidas. Fonte: team-practices.md, Code Style; constraint-register.md C09.
- **Acesso**: sem perfil de administrador; contas por carga externa (FR1.4). Fonte: PRD seções 3 e 4.2.

## Suposições

- **A1** — [assumption] O volume do MVP (NFR1) é o dos primeiros meses; um crescimento além de 20 usuários ou 50 cadastros por dia exige revisão de NFR1 e NFR3. Motivo: a Q1 deu o teto do MVP, mas a meta de sucesso (10 cadastros) é muito menor.
- **A2** — [assumption] A "publicação manual" e a parada fora do horário comercial (NFR2) não exigem janela formal além do congelamento de fim de ano. Motivo: a Q2 permite parada fora do horário comercial.
- **A3** — [assumption] A medição de NFR3 considera o tempo até a tela responder, sem contar a lentidão da rede do usuário. Motivo: o PRD e a Q3 não definem onde se mede.
- **A4** — [assumption] A carga de contas (FR1.4) é de responsabilidade da equipe técnica e a frequência será combinada fora deste sistema. Motivo: a Q5 deixou o procedimento "combinado".

## Fora do escopo

Itens que o PRD lista como fora do escopo (seção 4.2; scope-document.md):

- Perfil de administrador e administração de usuários e perfis.
- Processamento do cadastro pelas áreas que recebem o tópico.
- Comunicação com o cliente (e-mail ou SMS de confirmação).
- Notificações aos usuários, com duas exceções: o e-mail de redefinição de senha (FR1.7) e o alerta de falha à equipe técnica (NFR7).
- Relatórios e painéis gerenciais.
- Aplicativo móvel.
- Acesso direto do cliente.
- Análise da LGPD (mascaramento, prazo de guarda): adiada, ver NFR6.

## Assumptions & Open Questions

- Pergunta aberta: de que data contam os 3 meses do prazo? Continua em aberto desde a viabilidade (scope-document.md; feasibility-assessment.md).
- Pergunta aberta: como as reclamações são contadas durante os 60 dias, por quem e por quais canais? (scope-document.md)
- Pergunta aberta: quem aprova uma nova data se o prazo e o escopo não couberem? O decisor ainda não tem nome. (intent-statement.md; team-practices.md, Deployment)
- Pergunta aberta: que linguagem e que stack serão usadas? (constraint-register.md C09)
- Pergunta aberta: qual é o prazo e a base legal de guarda de dados pessoais (LGPD)? Adiada pela Q7, opção A, e deve ser tratada antes de a guarda ou a visibilidade dos dados mudar.
- Pergunta aberta: a equipe técnica carrega as contas por qual procedimento e com que frequência? (Q5; ver A4)

## Sources

- `aidlc/spaces/default/knowledge/documents/PRD.md` (PRD v7, 2026-11-02): RF, RN e seções 3 a 10.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/ideation/intent-capture/intent-statement.md`: problema, métricas, escopo inicial.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/ideation/scope-definition/scope-document.md`: escopo do MVP, aceitação, prazo.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/practices-discovery/team-practices.md`: práticas de teste, entrega e estilo.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/requirements-analysis/requirements-analysis-questions.md`: respostas Q1 a Q8 (Q1 A, Q2 A, Q3 A, Q4 A, Q5 A, Q6 A, Q7 A, Q8 A).
- `ideation/feasibility/constraint-register.md` e `ideation/feasibility/feasibility-assessment.md`: restrições C01 a C09 e riscos de viabilidade.
- Descrição inicial: MVP utilizando o PRD do projeto como fonte dos dados.
