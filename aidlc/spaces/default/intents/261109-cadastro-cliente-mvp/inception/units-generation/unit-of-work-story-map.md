# Mapa de Histórias por Unidade — Sistema de Cadastro de Novos Clientes (MVP)

Cada história das 31 de `stories.md` tem uma unidade responsável. Toda unidade tem pelo menos uma linha.

## Mapa

| Story | Unit ID | Directory |
|---|---|---|
| US1.1 | U1 | u1-fatia-fina |
| US1.2 | U2 | u2-acesso-e-alertas |
| US1.3 | U2 | u2-acesso-e-alertas |
| US1.4 | U1 | u1-fatia-fina |
| US1.5 | U4 | u4-devolucao-e-decisao |
| US2.1 | U1 | u1-fatia-fina |
| US2.2 | U1 | u1-fatia-fina |
| US2.3 | U5 | u5-pedidos |
| US3.1 | U1 | u1-fatia-fina |
| US3.2 | U3 | u3-rascunho-e-cpf |
| US3.3 | U3 | u3-rascunho-e-cpf |
| US3.4 | U3 | u3-rascunho-e-cpf |
| US4.1 | U1 | u1-fatia-fina |
| US4.2 | U1 | u1-fatia-fina |
| US4.3 | U5 | u5-pedidos |
| US4.4 | U4 | u4-devolucao-e-decisao |
| US5.1 | U4 | u4-devolucao-e-decisao |
| US5.2 | U1 | u1-fatia-fina |
| US5.3 | U4 | u4-devolucao-e-decisao |
| US6.1 | U1 | u1-fatia-fina |
| US6.2 | U5 | u5-pedidos |
| US6.3 | U7 | u7-falha-e-status |
| US6.4 | U2 | u2-acesso-e-alertas |
| US7.1 | U5 | u5-pedidos |
| US7.2 | U5 | u5-pedidos |
| US7.3 | U5 | u5-pedidos |
| US8.1 | U3 | u3-rascunho-e-cpf |
| US8.2 | U5 | u5-pedidos |
| US9.1 | U7 | u7-falha-e-status |
| US9.2 | U6 | u6-historico |
| US10.1 | U4 | u4-devolucao-e-decisao |

## Verificação de cobertura

| Unidade | Histórias | Quantidade |
|---|---|---|
| U1 | US1.1, US1.4, US2.1, US2.2, US3.1, US4.1, US4.2, US5.2, US6.1 | 9 |
| U2 | US1.2, US1.3, US6.4 | 3 |
| U3 | US3.2, US3.3, US3.4, US8.1 | 4 |
| U4 | US1.5, US4.4, US5.1, US5.3, US10.1 | 5 |
| U5 | US2.3, US4.3, US6.2, US7.1, US7.2, US7.3, US8.2 | 7 |
| U6 | US9.2 | 1 |
| U7 | US6.3, US9.1 | 2 |
| Total | | 31 |

As 31 histórias aparecem uma vez cada, e as 7 unidades têm linhas.

## Critérios que cruzam unidades

Cada história tem uma unidade responsável, mas alguns critérios só se exercem com código de outra unidade. A tabela diz em qual unidade cada um é verificado:

| Critério | Verificado em | Por quê |
|---|---|---|
| AC5.2.2 a AC5.2.4 (aceitar alteração, cancelamento e reabertura) | U5 | Só existem com os pedidos. |
| Devolver, corrigir, separação de funções e decisão simultânea aplicados a pedidos (US5.1, US4.4, US1.5, US5.3) | U5 | Os pedidos só existem em U5; U5 depende de U4. |
| US7.2 com cliente que tem processo Devolvido | U5 | O estado Devolvido vem de U4; U5 depende de U4. |
| AC8.1.1, ramo "Devolvido" (descartar o primeiro processo devolvido) | U4, com os dados de U3 | O estado Devolvido vem de U4; em U3 se verifica com um processo Devolvido preparado nos dados. |
| Falha de publicação de pedidos (AC6.3.x) e o alerta dela (US6.4) | U5 verifica a falha; U2 dispara o alerta | U5 não depende de U2; o alerta de ponta a ponta com pedidos usa falhas preparadas. |
| US1.4 (acesso por perfil) | U1, para cada tela e ação nova | Vale para toda unidade nova. |
| US6.3 e US6.4 (falha e alerta) | U7 trata a falha; U2 dispara o alerta | U2 consome o sinal de falha e não altera o caminho. |
| US5.2 (aceitar) e US6.3 (falha) | U1 faz o aceite e não muda status se a publicação não for confirmada; U7 acrescenta mensagem própria e sinal de falha | Segundo AC6.3.1, aceite, publicação e falha são uma operação só; U1 entrega a operação com erro genérico. |
| AC4.1.2 (botão de status depois do envio) | U1 confirma o status na própria tela; U7 entrega a tela de status e dados (US9.1) | Precisa de confirmação. |
| US5.2 (aceitar) | U1 | U4 acrescenta a regra de US1.5 sobre o mesmo aceite. |
| US10.1 (edição simultânea) | U4 | Cobre o salvar de U3 e o reenvio de U4. |
| US9.2 (histórico) com edições de rascunho, devoluções, pedidos e cliente Novo descartado | U6, com registros preparados | Os registros completos só nascem com U3, U4 e U5. |

## Dependências entre histórias da mesma unidade

Dependências declaradas em `stories.md` dentro de cada unidade. Não são uma ordem de construção: a ordem é decidida em Delivery Planning.

| Unidade | Dependências |
|---|---|
| U1 | US1.4 e US2.1 dependem de US1.1; US2.2 e US3.1 dependem de US2.1; US4.1 depende de US3.1; US4.2 depende de US4.1; US5.2 depende de US4.2; US6.1 depende de US5.2 |
| U2 | US1.2 e US1.3 dependem de US1.1 (U1); US6.4 depende de US6.3 (U7) |
| U3 | US3.3 e US8.1 dependem de US3.2; US3.4 depende de US8.1, US3.1 e US2.2 |
| U4 | US4.4 depende de US5.1; US5.3 depende de US5.1 e US5.2 (U1); US1.5 depende de US1.4 e US4.1 (U1); US10.1 depende de US3.2 (U3) e US4.4 |
| U5 | US7.1 a US7.3 dependem de US2.3 e US4.1; US4.3 depende de US7.1 a US7.3; US8.2 depende de US7.1 a US7.3; US6.2 depende de US5.2 e US6.1 (U1) |
| U6 | US9.2 depende de US9.1 (U7) |
| U7 | US6.3 depende de US6.1 (U1); US9.1 depende de US1.1 (U1) |

## Assumptions & Open Questions

- [assumption] US1.1 (entrar) fica inteira em U1, inclusive a primeira troca de senha e o bloqueio por tentativas, porque são critérios da mesma história.
- [assumption] US2.3 (pedir mudança a partir da consulta) fica em U5 e não em U1, porque o botão só faz sentido com os pedidos prontos. A consulta de U1 não oferece essas ações.
- Pergunta aberta: US3.2, US4.4 e US5.1 levam a marca "esqueleto" em `stories.md` e ficam fora de U1; a marca é lida como "Must da primeira entrega". Delivery Planning confirma o que o esqueleto demonstra.

## Sources

- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/user-stories/stories.md`: as 31 histórias e suas dependências.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/units-generation/unit-of-work.md`: unidades U1 a U6.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/units-generation/unit-of-work-dependency.md`: dependências.
