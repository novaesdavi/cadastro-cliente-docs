# Unidades de Trabalho — Sistema de Cadastro de Novos Clientes (MVP)

Este documento define as unidades de trabalho: partes do sistema que podem ser construídas e testadas cada uma por si. As decisões vêm das respostas Q1 a Q5 de `units-generation-questions.md` e do plano aprovado. Os blocos citados são os 9 de `components.md` (Domain Design). Este documento descreve a estrutura. A ordem de construção e o que entregar primeiro são decididos em Delivery Planning.

## Decisões que moldam as unidades

- **Corte por fatia de funcionalidade (Q1, A).** Cada unidade atravessa os blocos de que precisa e termina com algo que funciona, em vez de uma unidade por bloco.
- **Dois programas publicáveis (Q2, B).** O programa de interfaces reúne InterfaceComum, InterfaceCadastro e InterfaceBackoffice. O programa de negócio reúne Acesso, Clientes, Processos, Historico, Publicacao e Notificacoes. Os seis blocos de negócio ficam no mesmo programa, então a unidade única de gravação que ADR-007 e ADR-008 supõem continua valendo. Entre os dois programas há uma chamada de rede, e o desenho do contrato fica em Contract Design. Cada unidade tem código nos dois programas.
- **Seis unidades (Q3, B).** Uma por assunto coerente das 31 histórias.
- **Clientes e Processos juntos (Q4, A).** Em toda unidade que toca um deles, os dois entram, para que a consulta e a troca de CPF (achados R-02 e R-03 do Domain Design) não cruzem a fronteira entre unidades. Quem responde a consulta e quem orquestra a troca é decidido em Functional Design.
- **Dependências mínimas (Q5, A).** Depois da primeira unidade, as dependências são só as que as histórias exigem: u2, u3 e u6 dependem só de u1; u4 depende de u1 e u3; u5 depende de u1 e u4. Unidades sem ligação entre si podem ser construídas ao mesmo tempo, se houver quem as construa (pergunta aberta abaixo).

## Tabela de unidades

| Unit ID | Directory | Nome | Tipo | Complexidade | Histórias |
|---|---|---|---|---|---|
| U1 | u1-fatia-fina | Fatia fina de ponta a ponta | service | XL | 11 |
| U2 | u2-acesso-e-alertas | Acesso complementar e alertas por e-mail | service | S | 3 |
| U3 | u3-rascunho-e-cpf | Rascunho, retomada e troca de CPF | service | M | 4 |
| U4 | u4-devolucao-e-decisao | Devolução, correção e decisão completa | service | M | 5 |
| U5 | u5-pedidos | Pedidos de alteração, cancelamento e reabertura | service | L | 7 |
| U6 | u6-historico | Consulta do histórico | service | S | 1 |

Todas são do tipo `service` (um programa que roda, com código nos dois programas publicáveis) e levam o desenho completo na Construção. Nenhuma é só contrato ou só biblioteca.

## U1 — u1-fatia-fina

- **Descrição:** a fatia fina de ponta a ponta que a prática do time pede (`team.md`, Walking Skeleton): entrar no sistema, consultar um CPF, cadastrar um cliente, enviar ao Backoffice, aceitar e publicar no tópico, com a falha de publicação tratada e a tela de status para onde o envio leva.
- **Blocos:** Acesso (login, primeira troca de senha, bloqueio por tentativas, perfis), Clientes, Processos, Historico (só a gravação), Publicacao (publicação e o tratamento da falha), InterfaceComum (login, consulta de CPF, status e dados, menu), InterfaceCadastro (cadastro e envio), InterfaceBackoffice (fila e aceite).
- **Responsabilidades:** o usuário entra com o perfil certo; o Setor de Cadastro consulta o CPF, preenche e envia um novo cadastro e vê o status; o Backoffice vê a fila e aceita; o aceite publica o cadastro no tópico com o Id Processo (ADR-007), grava o status e registra o histórico na hora (ADR-008); se a publicação falhar, nenhum status muda e o Backoffice vê o erro (US6.3).
- **Implantação:** os dois programas publicáveis, ambos começam aqui.
- **Complexidade:** XL. É a maior das seis, por três motivos: monta a estrutura dos dois programas e os blocos centrais; US6.3 entra aqui porque, segundo a US5.2, aceite, publicação e falha são uma operação só (AC6.3.1); e US9.1 entra aqui porque é o destino do botão de status que todo envio mostra (AC4.1.2).
- **Notas e limitações:**
  - O aceite ainda não confere a separação de funções (US1.5 chega em U4): um usuário com os dois perfis poderia aceitar o que enviou, até U4.
  - O histórico é só gravado; a tela de consulta é de U6.
  - O aceite de U1 cobre só o primeiro processo; os critérios de aceitar alteração, cancelamento e reabertura (AC5.2.2 a AC5.2.4) são verificados em U5.
  - **Tamanho:** 11 histórias é muito para "a menor fatia". Fica sinalizada a Delivery Planning como candidata a divisão, caso a fatia fina deva ficar menor. As histórias marcadas "esqueleto" em `stories.md` que não estão em U1 são US3.2 (U3), US4.4 e US5.1 (U4); ver a pergunta aberta.

## U2 — u2-acesso-e-alertas

- **Descrição:** o que falta do acesso (redefinir a senha, avisar a sessão que acaba) e o alerta por e-mail à equipe técnica quando a publicação falha.
- **Blocos:** Acesso (Sessao, TokenRedefinicao), Notificacoes, Publicacao (disparo do alerta a partir do sinal de falha que U1 já entrega), InterfaceComum (telas de senha e o aviso de sessão).
- **Responsabilidades:** link de redefinição de senha de uso único; aviso antes de a sessão acabar; e-mail de alerta em até 1 minuto, a qualquer hora [assumption].
- **Implantação:** os dois programas, estendendo U1.
- **Complexidade:** S.
- **Notas:** é a primeira unidade a usar o provedor de e-mail. O link de redefinição e o alerta compartilham o mecanismo de envio e de reenvio. O alerta (US6.4) depende da falha na publicação (US6.3), que fica em U1; U2 só consome esse sinal e não altera o caminho de falha.

## U3 — u3-rascunho-e-cpf

- **Descrição:** salvar o cadastro como rascunho, retomá-lo (inclusive o de outro colega do setor), trocar o CPF enquanto o cliente é Novo e descartar o primeiro processo.
- **Blocos:** Processos, Clientes (juntos, por Q4), Historico, InterfaceCadastro.
- **Responsabilidades:** rascunho com todas as validações; retomar rascunho de qualquer usuário; trocar o CPF com a verificação do PRD 5.12 e o aviso de descarte; descartar o primeiro processo e liberar o CPF.
- **Implantação:** os dois programas, estendendo U1.
- **Complexidade:** M.
- **Notas:** a decisão de quem orquestra a troca de CPF (achado R-02) é de Functional Design e fica dentro desta unidade.

## U4 — u4-devolucao-e-decisao

- **Descrição:** a decisão completa do Backoffice: devolver com motivo, corrigir e reenviar, a decisão simultânea de dois usuários e a separação de funções; mais o aviso de edição simultânea de quem salva ou reenvia.
- **Blocos:** Processos, Clientes (juntos), Historico, Publicacao (reserva do processo antes de publicar), InterfaceCadastro (correção do devolvido), InterfaceBackoffice (devolução e aceite).
- **Responsabilidades:** devolução com motivo obrigatório; correção só vale no reenvio; segunda decisão no mesmo processo é recusada com aviso; quem enviou o processo em qualquer vez não aceita nem devolve; aviso de edição simultânea.
- **Implantação:** os dois programas, estendendo U1 e U3.
- **Complexidade:** M.
- **Notas:** depende de U3 porque o aviso de edição simultânea (US10.1) cobre o salvar do rascunho (US3.2) e o reenvio (US4.4). O achado R-01 do Domain Design (reservar o processo antes de publicar) é resolvido aqui, em Functional Design. Os critérios de US5.1, US4.4, US1.5 e US5.3 aplicados a pedidos de alteração, cancelamento e reabertura são verificados em U5, que depende desta unidade.

## U5 — u5-pedidos

- **Descrição:** os pedidos de alteração, de cancelamento e de reabertura, o que cada pedido muda (o antes e o depois), o descarte de pedido e a publicação desses pedidos.
- **Blocos:** Processos, Clientes (juntos), Historico, Publicacao, InterfaceCadastro (tela do pedido), InterfaceBackoffice (o antes e o depois), InterfaceComum (o botão de pedir mudança na consulta).
- **Responsabilidades:** abrir cada tipo de pedido com motivo; um só processo aberto por cliente; publicar o histórico do que mudou e os novos valores; descartar pedido sem tocar no cliente.
- **Implantação:** os dois programas, estendendo U1 e U4.
- **Complexidade:** L.
- **Notas:** depende de U4 porque os pedidos reusam a devolução, a correção, a separação de funções e a decisão simultânea (US5.1, US4.4, US1.5, US5.3) e porque o cancelamento de um cliente com processo Devolvido (US7.2) precisa do estado Devolvido que U4 cria. Esta unidade também verifica o aceite de pedidos (AC5.2.2 a AC5.2.4), que só se exerce com os pedidos. Como U4 e U5 estendem o mesmo aceite e a mesma fila, são sobreposição de código, não paralelismo livre.

## U6 — u6-historico

- **Descrição:** a consulta do histórico de um cadastro, com o antes e o depois.
- **Blocos:** Historico (consulta), InterfaceComum (tela do histórico); lê Clientes e Processos, que vêm de U1.
- **Responsabilidades:** histórico de qualquer cadastro com o antes e o depois, usuário, data e hora, para os dois perfis.
- **Implantação:** os dois programas, estendendo U1.
- **Complexidade:** S.
- **Notas:** a tela existe com os registros que U1 grava (cadastro novo, envio, aceite). O antes e o depois de edições de rascunho, devoluções, pedidos e o cliente Novo descartado só se verificam por inteiro com registros que U3, U4 e U5 criam; até lá, a verificação usa registros preparados nos dados. O histórico de um cliente Novo descartado depende de como o histórico guarda o identificador (achado R-05 do Domain Design), a decidir em Functional Design.

## Assumptions & Open Questions

- [assumption] Todas as unidades são do tipo `service` e levam a matriz completa de artefatos de desenho; é a proposta do plano aprovado.
- [assumption] A separação de funções e a decisão simultânea ficam em U4 e não em U1, para a fatia fina não crescer mais; até U4, o aceite de U1 não confere quem enviou.
- [assumption] US6.3 e US9.1 entram em U1 porque `stories.md` as liga ao aceite e ao botão de status do envio. US3.2, US4.4 e US5.1 também levam a marca "esqueleto" em `stories.md`, mas ficam em U3 e U4; a marca é lida como "Must da primeira entrega", não como "dentro da primeira unidade". Precisa de confirmação.
- [assumption] Os valores herdados de `requirements.md` (senha de 8 caracteres, link de 1 hora, alerta em 1 minuto) seguem sem confirmação do dono do produto.
- Pergunta aberta: quantas pessoas vão construir o sistema ao mesmo tempo? Q5 pediu dependências mínimas para permitir paralelismo; Delivery Planning decide a ordem real.
- Pergunta aberta: o esqueleto é a fatia fina da prática do time (entrar, cadastrar, enviar, aceitar, publicar), ou inclui todas as histórias marcadas "esqueleto" em `stories.md` (também US3.2, US4.4 e US5.1)? Se incluir, U1 cresce e vale dividi-la. Delivery Planning confirma o que o esqueleto demonstra.
- Pergunta aberta: o contrato entre o programa de interfaces e o de negócio é definido em Contract Design.

## Sources

- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/units-generation/units-generation-questions.md`: Q1 a Q5 e o plano aprovado.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/domain-design/components.md`: os 9 blocos.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/domain-design/decisions.md`: ADR-001 a ADR-008.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/requirements-analysis/requirements.md`: FR1 a FR10, NFR1 a NFR8.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/user-stories/stories.md`: as 31 histórias.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/practices-discovery/team-practices.md`: fatia fina primeiro, ramos longos, publicação manual.
