# Por que esta ordem — Sistema de Cadastro de Novos Clientes (MVP)

Este documento explica a ordem das Bolts de `bolt-plan.md`. Uma **Bolt** é um passo de construção sobre uma unidade de trabalho que termina em algo que roda; a **fatia fina** (walking skeleton) é o menor pedaço do sistema que funciona de ponta a ponta.

## Método

- **Fatia fina primeiro** (prática do time, `team.md`): a U1 é a primeira porque nenhuma outra unidade existe sem ela.
- **Valor primeiro** para o resto (Q1, A): vêm antes as unidades com histórias Must; os pedidos (U5), quase todos Should, ficam por último.
- **Sem pontuação formal** (Q2, A): com 7 unidades e muitas ligadas por dependências, o grafo já restringe a ordem; a prioridade Must e Should, o risco e as dependências bastam, explicados em palavras abaixo.
- **Uma unidade por Bolt, uma de cada vez** (Q3 e Q5, A).
- **Risco tratado cedo onde cabe** (Q7, A): a publicação no tópico é a maior preocupação.

## A ordem e o motivo de cada posição

| Posição | Bolt | Motivo |
|---|---|---|
| 1 | B1 U1 | É a fatia fina. As demais dependem dela. |
| 2 | B2 U7 | Trata a falha e a incerteza da publicação, a maior preocupação (Q7, A) e o ponto mais incerto do desenho (ADR-007). U2, U6 e U5 dependem dela, então adiantá-la libera as três. As histórias dela são Must. |
| 3 | B3 U3 | Tem histórias Must (rascunho, retomada, troca de CPF) e U4 depende dela. |
| 4 | B4 U4 | Tem histórias Must (devolver, decisão simultânea, separação de funções). Resolve o achado R-01 do Domain Design (reservar o processo antes de publicar) e U5 depende dela. |
| 5 | B5 U6 | Pequena e Must (histórico); só depende de U1 e U7. Entra depois de U3 e U4 para o histórico já ter registros de rascunho e devolução para exibir. |
| 6 | B6 U2 | Pequena e Must (redefinir senha e alertas); só depende de U1 e U7. É a primeira a usar o provedor de e-mail; vir mais tarde dá tempo de acertar a dependência externa. |
| 7 | B7 U5 | Maior e quase toda Should (pedidos); depende de U1, U4 e U7. |

## Conferência com as dependências

A ordem respeita todas as arestas de `unit-of-work-dependency.md`: U7 depois de U1; U3 depois de U1; U4 depois de U1 e U3; U6 depois de U1 e U7; U2 depois de U1 e U7; U5 depois de U1, U4 e U7. Nenhuma Bolt foge da ordem topológica.

## Alternativas consideradas

- **Risco primeiro** (Q1, B): U3, U4 e U2 antes de histórico e pedidos. Descobre antes se a decisão completa funciona, mas atrasa o histórico, que é Must. A parte de maior risco, a publicação, já está em B2 sem precisar dessa ordem.
- **Mistura** (Q1, C): risco até U3 e U4, depois valor. Muito próxima da ordem escolhida; a diferença é só onde entram U6 e U2.
- **WSJF** (Q2, B): descartado por exigir notas de valor e urgência para pouco ganho com 7 unidades.
- **Paralelo** (Q5, B): U3 e U7 depois de U1, ou U2, U6 depois de U7. Mais rápido no total, mas U3, U4 e U5 estendem os mesmos blocos (Processos e Clientes) e juntar as mudanças custa. Escolhido serial.

## Riscos de sequência

| Risco | Efeito | O que fazer |
|---|---|---|
| A fatia fina (B1) leva mais que 3 semanas | Empurra tudo, o prazo de 13 semanas não tem folga | Medir ao fim de B1; se estourar, reavaliar o escopo de U5 (Should) |
| B2 revela que o tópico ou o formato das áreas é inviável | Muda o contrato C2 e a U1 | Descoberta cedo, é o objetivo da ordem; reabrir Contract Design se preciso |
| A marca de publicação incerta (R-11) | A U4 devolve algo que a U7 deixou incerto | B2 vem antes de B4; decidir em Functional Design se entra a aresta U4 para U7 |
| Congelamento de fim de ano (dezembro a 10 de janeiro) | Só correção urgente aprovada vai para um ambiente | Construir continua permitido; planejar publicações de teste fora da janela |
| Dependências externas atrasam (ver `external-dependency-map.md`) | A fatia fina fica sem tópico ou e-mail real | Usar tópico e e-mail simulados até a dependência chegar |

## Assumptions & Open Questions

- [assumption] Os portes (L, S, M, M, S, S, L) vêm de `unit-of-work.md`; as semanas por porte são estimativas.
- Pergunta aberta: se o histórico (B5) deve vir antes de U4, para ter registros de mais tipos. Hoje fica depois de B4 por escolha de ordem, não por dependência.

## Sources

- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/delivery-planning/delivery-planning-questions.md`: respostas Q1 a Q7.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/units-generation/unit-of-work-dependency.md`: arestas.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/units-generation/unit-of-work.md`: porte, notas e histórias.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/user-stories/stories.md`: prioridades Must e Should.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/domain-design/decisions.md`: ADR-007.
