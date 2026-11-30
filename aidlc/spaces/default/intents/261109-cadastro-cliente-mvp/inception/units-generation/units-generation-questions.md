# Perguntas — Units Generation (Sistema de Cadastro de Novos Clientes, MVP)

Este estágio agrupa os 9 blocos do Domain Design (Acesso, Clientes, Processos, Historico, Publicacao, Notificacoes, InterfaceComum, InterfaceCadastro, InterfaceBackoffice) em **unidades de trabalho**: partes que podem ser construídas e testadas cada uma por si. O estágio só descreve quem depende de quem. A ordem de construção e o que entregar primeiro são decididos em Delivery Planning.

Insumos: `components.md`, `decisions.md`, `requirements.md` e `stories.md` (31 histórias). A prática do time é construir primeiro uma fatia fina de ponta a ponta: entrar no sistema, cadastrar um cliente, enviar ao Backoffice, aceitar e publicar no tópico (`team.md`, Walking Skeleton). A stack ainda não foi escolhida. Responda com a letra da opção em cada `[Answer]:`. Toda pergunta aceita `X. Other (please specify)`.

## Q1. [Arquitetura] Como cortar o sistema em unidades?

Por que perguntamos: os 9 blocos podem virar unidades de duas formas. Uma unidade por bloco deixa cada unidade pequena, mas nenhuma roda sozinha: só se vê o sistema funcionando no fim. Uma unidade por fatia de funcionalidade atravessa vários blocos e entrega algo que funciona a cada unidade, como a prática do time pede.

- A. Fatias de funcionalidade: a primeira unidade é a fatia fina de ponta a ponta (entrar, cadastrar, enviar, aceitar e publicar). As seguintes completam o sistema por assunto (acesso completo, rascunho e troca de CPF, pedidos, decisão completa, status e histórico). **Recomendada:** cada unidade roda e pode ser demonstrada, e alinha com a fatia fina que o time quer primeiro.
- B. Um grupo de blocos por unidade: por exemplo, uma unidade de Acesso, uma de Clientes e Processos, uma de Publicação e Notificações, uma de interfaces. Fronteiras limpas, mas nenhuma unidade funciona sem as outras até quase o fim.
- C. Uma única unidade com todos os blocos. Sem fronteiras entre unidades e sem paralelismo; o risco é entregar tudo de uma vez.
- X. Other (please specify)

[Answer]: A

## Q2. [Arquitetura] Como o sistema é publicado: um programa ou vários?

Por que perguntamos: esta decisão estava reservada a este estágio (Domain Design não a tomou). O volume é pequeno (até 20 usuários e 50 cadastros por dia, NFR1), o horário é comercial (NFR2), a publicação é manual (`team.md`, Deployment) e a empresa não tem infraestrutura de aplicação em uso. Mais programas significam mais coisas para publicar à mão e mais chamadas pela rede.

- A. Um único programa publicável, com os 9 blocos como módulos internos separados. **Recomendada:** uma publicação manual só, chamadas simples entre blocos (isso mantém ADR-007 e ADR-008, que supõem uma só unidade de gravação), e o volume do MVP não pede mais. Os módulos continuam separados, e dá para dividir depois.
- B. Dois programas: um para as interfaces e outro para os blocos de negócio. Separa o que muda por motivos diferentes, mas há duas publicações e uma chamada de rede entre as duas partes.
- C. Um programa por bloco de negócio mais as interfaces. Máxima independência, mas muitas publicações manuais e o aceite passa a cruzar vários programas, o que exige repensar ADR-007 e ADR-008.
- X. Other (please specify)

[Answer]: B

## Q3. [Arquitetura] Quantas unidades?

Por que perguntamos: com fatias de funcionalidade, o número de unidades é uma escolha. Poucas unidades são fáceis de acompanhar, mas cada uma é grande e demora a mostrar algo. Muitas unidades mostram progresso cedo, mas cada uma precisa de seu próprio desenho e de seus próprios testes.

- A. Poucas e grandes (3 a 4 unidades). Menos cerimônia por unidade, entregas maiores.
- B. Médias (5 a 7 unidades), uma por assunto: a fatia fina, o acesso completo, o cadastro e o rascunho, os pedidos e o descarte, a decisão completa com falha de publicação, o status e o histórico. **Recomendada:** cada unidade cobre um grupo coerente das 31 histórias e termina com algo que se demonstra.
- C. Muitas e pequenas (8 ou mais unidades), quase uma por grupo de histórias. Progresso mais frequente, mas mais desenho e mais testes repetidos.
- X. Other (please specify)

[Answer]: B

## Q4. [Arquitetura] Onde ficam a consulta e a troca de CPF, que dependem de cliente e de processo?

Por que perguntamos: o revisor do Domain Design apontou que saber se um CPF tem processo aberto, e trocar o CPF de um cadastro Novo, dependem de Clientes e de Processos ao mesmo tempo (R-02 e R-03, aceitos como risco). Quem responde e quem orquestra será decidido em Functional Design, mas as unidades podem ou não separar os dois blocos.

- A. Clientes e Processos ficam sempre na mesma unidade, a cada unidade que os toca. **Recomendada:** o dono da consulta e da troca de CPF pode ser decidido depois sem atravessar a fronteira entre unidades.
- B. Clientes e Processos podem ficar em unidades diferentes. Mais flexível, mas a consulta e a troca de CPF cruzam a fronteira e exigem um contrato entre as unidades.
- X. Other (please specify)

[Answer]: A

## Q5. [Entrega] Deve-se desenhar as unidades para que várias possam ser construídas ao mesmo tempo?

Por que perguntamos: unidades sem dependência entre si podem ser construídas ao mesmo tempo, cada uma em uma cópia do projeto. Isso só vale a pena se mais de uma pessoa (ou mais de um trabalho) puder avançar junto, e custa mais contratos entre as unidades. O time trabalha com ramos longos por funcionalidade (`team.md`, Way of Working).

- A. Sim: minimizar as dependências para deixar o máximo de unidades independentes depois da fatia fina.
- B. Não: aceitar uma cadeia de dependências mais longa, com uma unidade de cada vez, para ter menos contratos entre unidades. **Recomendada** se uma pessoa só constrói o sistema; escolha A se houver duas ou mais.
- X. Other (please specify)

[Answer]: A

## Q6. [Arquitetura] Como dividir a U1, que ficou com 11 histórias e porte XL?

Por que perguntamos: ao planejar a entrega (Delivery Planning, Q4), a pessoa escolheu dividir a U1 em duas unidades para ter a primeira demonstração mais cedo. Esta pergunta registra o corte. Vale a proposta apresentada naquela pergunta: a fatia mínima fica na U1, e a falha na publicação e a consulta de status e dados vão para uma unidade nova (U7).

- A. Fatia mínima na U1 (entrar, acesso por perfil, consultar o CPF e ver o que já existe, preencher o cadastro, enviar, fila, aceitar e publicar: US1.1, US1.4, US2.1, US2.2, US3.1, US4.1, US4.2, US5.2, US6.1) e complemento na U7 (falha na publicação e consulta de status e dados: US6.3 e US9.1). **Escolhida** em Delivery Planning, Q4, opção B (mensagem 9bfa8183).
- B. Outro corte (por exemplo, tirar também a consulta do CPF da U1). Mais cedo ainda, mas a fatia deixa de ser demonstrável.
- X. Other (please specify)

[Answer]: A

## Assumptions & Open Questions

- [assumption] A primeira unidade é a fatia fina de ponta a ponta da prática do time (entrar, cadastrar, enviar, aceitar, publicar), já que `skeleton` se aplica ao MVP. O que entra nela, o que demonstra e como se verifica ficam para Delivery Planning.
- [assumption] Cada unidade recebe um tipo (`service`, `ui`, `library` etc.) que será proposto no plano e confirmado ali.
- Pergunta aberta: quem constrói o sistema e quantas pessoas trabalham ao mesmo tempo? A Q5 depende disso.
- Pergunta aberta: o formato dos contratos entre as unidades é decidido em Contract Design.

## Sources

- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/domain-design/components.md`: os 9 blocos.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/domain-design/decisions.md`: ADR-001 a ADR-008.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/domain-design/reviews/review-01.md`: achados R-01 a R-09.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/requirements-analysis/requirements.md`: NFR1, NFR2, FR2.4, FR3.7.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/user-stories/stories.md`: 31 histórias.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/practices-discovery/team-practices.md`: fatia fina primeiro, ramos longos, publicação manual.

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

Resumo das respostas, agora com a divisão da U1:

- Q1 a Q5 seguem como confirmadas (fatias de funcionalidade, dois programas, unidades médias, Clientes e Processos juntos, dependências mínimas).
- Q6: a U1 é dividida. A U1 fica com a fatia mínima (9 histórias: US1.1, US1.4, US2.1, US2.2, US3.1, US4.1, US4.2, US5.2, US6.1, porte L) e a nova U7 u7-falha-e-status recebe US6.3 e US9.1 (porte S).
- Total: 7 unidades. U2 (alertas) e U6 (histórico) passam a depender também da U7; U5 depende de U7 pela falha de publicação dos pedidos.

- Looks correct
- Request changes

[Answer]: Looks correct
