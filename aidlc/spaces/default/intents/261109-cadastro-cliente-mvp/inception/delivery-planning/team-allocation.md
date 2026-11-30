# Alocação das Bolts — Sistema de Cadastro de Novos Clientes (MVP)

Uma **Bolt** é um passo de construção sobre uma unidade de trabalho, que termina em algo que roda. Um **mob** é o grupo que constrói a Bolt junto. Este documento diz quem constrói cada Bolt de `bolt-plan.md`.

## Quem constrói

O estágio de formação de equipe não foi executado neste MVP, então não há times definidos. Todas as Bolts são construídas pelo agente de desenvolvimento (IA, `aidlc-developer-agent`), uma de cada vez (Q5, A: serial). As pessoas entram nas checagens e nas aprovações: a pessoa aprova o fim de cada unidade, o checkpoint da fatia fina e o comando de verificação.

| Bolt | Unidade | Mob | Aprovação humana |
|---|---|---|---|
| B1 Fatia fina | U1 | agente de desenvolvimento (IA) | checkpoint da fatia fina e do comando de verificação |
| B2 Falha e status | U7 | agente de desenvolvimento (IA) | fim da unidade |
| B3 Rascunho e CPF | U3 | agente de desenvolvimento (IA) | fim da unidade |
| B4 Devolução e decisão | U4 | agente de desenvolvimento (IA) | fim da unidade |
| B5 Histórico | U6 | agente de desenvolvimento (IA) | fim da unidade |
| B6 Acesso e alertas | U2 | agente de desenvolvimento (IA) | fim da unidade |
| B7 Pedidos | U5 | agente de desenvolvimento (IA) | fim da unidade |

## Observações

- Como é um único mob e a execução é serial, não há quadro de programa entre times (Program Board) a manter.
- A prática do time pede ramos longos por funcionalidade (`team.md`, Way of Working); como as Bolts são seriais, o ramo longo recebe cada unidade em ordem e volta ao `main` quando a funcionalidade termina.
- Se mais pessoas passarem a construir, as unidades sem aresta entre si (U3 e U7, depois de U1) poderiam ser feitas ao mesmo tempo, mas isso exige juntar mudanças nos mesmos blocos.

## Assumptions & Open Questions

- [assumption] O mob de todas as Bolts é o agente de desenvolvimento (IA), porque a formação de equipe não foi executada em MVP.
- Pergunta aberta: quem aprova o fim de cada unidade, além de quem conduz o PRD, que ainda não tem nome (`team.md`).

## Sources

- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/delivery-planning/bolt-plan.md`: as Bolts.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/delivery-planning/delivery-planning-questions.md`: Q3 e Q5.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/practices-discovery/team-practices.md`: ramos longos, aprovação de produção.
