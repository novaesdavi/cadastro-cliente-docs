# Plano de Bolts — Sistema de Cadastro de Novos Clientes (MVP)

Uma **Bolt** é um passo de construção sobre um pedaço do trabalho (aqui, uma unidade), que termina em algo que roda e que se pode demonstrar. Este plano ordena as 7 unidades de `unit-of-work.md` em 7 Bolts, uma unidade por Bolt (Q3, A), construídas uma de cada vez (Q5, A). A ordem é de valor primeiro (Q1, A), puxando a unidade de publicação para o início por causa da maior preocupação da pessoa (Q7, A). O motivo da ordem está em `risk-and-sequencing-rationale.md`.

Por escolha da pessoa (Q4, B), a U1 foi dividida: a fatia mínima ficou na U1 e a falha na publicação e a consulta de status e dados formam a U7.

## Bolts

```yaml
execution: serial
bolts:
  - name: B1 Fatia fina
    units: [u1-fatia-fina]
    skeleton: true
    goal: entrar, consultar o CPF, cadastrar, enviar, aceitar e publicar de ponta a ponta
  - name: B2 Falha e status
    units: [u7-falha-e-status]
    goal: tratar a falha e o resultado incerto da publicação e consultar status e dados
  - name: B3 Rascunho e CPF
    units: [u3-rascunho-e-cpf]
    goal: salvar rascunho, retomar, trocar o CPF e descartar o primeiro processo
  - name: B4 Devolução e decisão
    units: [u4-devolucao-e-decisao]
    goal: devolver, corrigir e reenviar, com separação de funções e decisão simultânea
  - name: B5 Histórico
    units: [u6-historico]
    goal: consultar o histórico de um cadastro com o antes e o depois
  - name: B6 Acesso e alertas
    units: [u2-acesso-e-alertas]
    goal: redefinir a senha, avisar o fim da sessão e alertar a equipe técnica por e-mail
  - name: B7 Pedidos
    units: [u5-pedidos]
    goal: pedidos de alteração, cancelamento e reabertura, com antes e depois
```

## B1 — Fatia fina (u1-fatia-fina) · fatia fina de ponta a ponta

A **fatia fina** (walking skeleton) é o menor pedaço do sistema que funciona de ponta a ponta; aqui é a primeira unidade do grafo.

- **Unidades:** U1 (9 histórias: US1.1, US1.4, US2.1, US2.2, US3.1, US4.1, US4.2, US5.2, US6.1).
- **Marca de fatia fina:** sim. Prova a estrutura dos dois programas publicáveis, a chamada entre eles (C1), o armazenamento mínimo e a publicação no tópico (C2).
- **Demonstração esperada:** uma pessoa do Setor de Cadastro entra, consulta um CPF sem cadastro, preenche e envia o cadastro; uma pessoa do Backoffice entra, vê o processo na fila, aceita, e o cadastro aparece publicado no tópico.
- **Definição de pronto:** os critérios das 9 histórias passam; a verificação do projeto (comando a escolher quando a stack existir, ver `Assumptions & Open Questions`) demonstra o caminho de ponta a ponta; a pessoa aprova o checkpoint da fatia fina. Se a publicação não for confirmada, o aceite não muda nenhum status e devolve um erro genérico (limitação conhecida até B2).
- **O que ela prova:** que o desenho de dois programas com C1 e C2 funciona com os blocos centrais, e que a ordem do ADR-007 (publicar antes de gravar o aceite) é implementável.
- **Dono:** o agente de desenvolvimento (IA).

## B2 — Falha e status (u7-falha-e-status)

- **Unidades:** U7 (2 histórias: US6.3, US9.1). Depende de B1.
- **Demonstração esperada:** com o tópico simulado indisponível ou lento, o Backoffice vê "publicação falhou" (503) ou "resultado incerto" (504) e nenhum status muda; a tela de status e dados mostra o cadastro, e o botão de status do aviso de envio leva até ela.
- **Definição de pronto:** os critérios de US6.3 e US9.1 passam; os 503 e 504 seguem `contract-summary.md`.
- **O que ela prova:** o comportamento na falha e na incerteza da publicação, que é a maior preocupação da pessoa (Q7, A) e o ponto mais incerto do desenho (ADR-007). Se falhar aqui, descobre-se cedo.
- **Dono:** o agente de desenvolvimento (IA).

## B3 — Rascunho e CPF (u3-rascunho-e-cpf)

- **Unidades:** U3 (4 histórias: US3.2, US3.3, US3.4, US8.1). Depende de B1.
- **Demonstração esperada:** salvar um cadastro como rascunho, retomá-lo (inclusive o de outro colega), trocar o CPF de um cadastro Novo com o aviso de descarte e descartar o primeiro processo.
- **Definição de pronto:** os critérios das 4 histórias passam; o ramo "Devolvido" de AC8.1.1 é verificado depois, na B4, porque o estado Devolvido nasce lá.
- **O que ela prova:** que Clientes e Processos juntos suportam a consulta e a troca de CPF (achados R-02 e R-03 do Domain Design).
- **Dono:** o agente de desenvolvimento (IA).

## B4 — Devolução e decisão (u4-devolucao-e-decisao)

- **Unidades:** U4 (5 histórias: US1.5, US4.4, US5.1, US5.3, US10.1). Depende de B1 e B3.
- **Demonstração esperada:** o Backoffice devolve com motivo, o Setor de Cadastro corrige e reenvia; duas pessoas decidindo o mesmo processo ao mesmo tempo recebem aviso; quem enviou não aceita nem devolve.
- **Definição de pronto:** os critérios das 5 histórias passam, e o ramo "Devolvido" de AC8.1.1 é verificado com os dados de B3.
- **O que ela prova:** que a reserva do processo antes de publicar (achado R-01 do Domain Design) e a decisão simultânea funcionam. Aqui também se decide a ressalva R-11 de Units Generation: onde nasce a marca de publicação incerta (ver `Assumptions & Open Questions`).
- **Dono:** o agente de desenvolvimento (IA).

## B5 — Histórico (u6-historico)

- **Unidades:** U6 (1 história: US9.2). Depende de B1 e B2.
- **Demonstração esperada:** abrir o histórico de um cadastro com o antes e o depois, usuário, data e hora, nos dois perfis, com os registros que B1, B3 e B4 já criaram.
- **Definição de pronto:** US9.2 passa para os registros existentes; o histórico de cliente Novo descartado depende de como o histórico guarda o identificador (achado R-05 do Domain Design) e é verificado com o que B3 produz.
- **O que ela prova:** que a gravação do histórico na hora (ADR-008) entrega o que a consulta precisa.
- **Dono:** o agente de desenvolvimento (IA).

## B6 — Acesso e alertas (u2-acesso-e-alertas)

- **Unidades:** U2 (3 histórias: US1.2, US1.3, US6.4). Depende de B1 e B2.
- **Demonstração esperada:** redefinir a senha por link de uso único; ver o aviso antes de a sessão acabar; receber o e-mail de alerta em até 1 minuto quando a publicação falha.
- **Definição de pronto:** os critérios das 3 histórias passam, com o provedor de e-mail real ou simulado conforme a dependência externa (ver `external-dependency-map.md`).
- **O que ela prova:** que o envio de e-mail e o sinal de falha de B2 funcionam juntos. É a primeira Bolt a usar o provedor de e-mail.
- **Dono:** o agente de desenvolvimento (IA).

## B7 — Pedidos (u5-pedidos)

- **Unidades:** U5 (7 histórias: US2.3, US4.3, US6.2, US7.1, US7.2, US7.3, US8.2). Depende de B1, B4 e B2.
- **Demonstração esperada:** abrir pedido de alteração, de cancelamento e de reabertura, com o antes e o depois; aceitar ou devolver; descartar um pedido sem tocar no cliente; publicar o aceite do pedido.
- **Definição de pronto:** os critérios das 7 histórias passam, e também os que só se exercem com pedidos: AC5.2.2 a AC5.2.4, devolver, corrigir, separação de funções e decisão simultânea para pedidos, US7.2 com processo Devolvido e a falha de publicação de pedidos.
- **O que ela prova:** que os blocos estendidos por U1, U3, U4 e U7 aguentam os pedidos sem quebrar o cadastro novo.
- **Dono:** o agente de desenvolvimento (IA).

## Previsão de tempo (estimativa a ajustar)

Estimativas em semanas por porte, que são suposições da equipe de planejamento e ficam em `aidlc/spaces/default/knowledge/aidlc-site/estimativas.json`: S = 1, M = 2, L = 3.

| Bolt | Unidade | Porte | Semanas |
|---|---|---|---|
| B1 | U1 | L | 3 |
| B2 | U7 | S | 1 |
| B3 | U3 | M | 2 |
| B4 | U4 | M | 2 |
| B5 | U6 | S | 1 |
| B6 | U2 | S | 1 |
| B7 | U5 | L | 3 |
| Total | | | 13 |

Com início em 7 de dezembro de 2026, o total cai em 5 de março de 2027, dentro do prazo de 3 meses, sem folga. O congelamento de fim de ano (dezembro a 10 de janeiro) limita as publicações a correções urgentes aprovadas; construir continua permitido.

## Assumptions & Open Questions

- [assumption] Os portes e as semanas por porte são estimativas da equipe de planejamento, não vêm dos requisitos.
- [assumption] A Bolt B2 (U7) vem logo depois da fatia fina porque U2, U6 e U5 dependem dela e porque trata a maior preocupação da pessoa (Q7, A). Antes de B2, o aceite da U1 devolve erro genérico.
- [assumption] O botão de status do aviso de envio (AC4.1.2) só leva à tela completa na B2; em B1 o envio confirma o novo status na própria tela.
- Pergunta aberta: o comando que verifica cada unidade depende da stack, que não foi escolhida. O comando será proposto quando a stack existir, e a primeira verificação perguntará antes de rodar.
- Pergunta aberta (ressalva R-11 de Units Generation, aceita como risco): a devolução com `PUBLICACAO_PENDENTE` é da U4 (B4), mas a marca de publicação incerta nasce na U7 (B2) e U4 não depende de U7 no grafo. Como B2 vem antes de B4 neste plano, a ordem já respeita a marca; Functional Design decide se entra a aresta U4 para U7.
- Pergunta aberta: o congelamento de fim de ano impede publicações em dezembro e janeiro. Se a fatia fina precisar ir para um ambiente de teste nesse período, vale a aprovação de correção urgente?
- Pergunta aberta: de que data contam os 3 meses do prazo (herdada de `requirements.md`).

## Sources

- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/delivery-planning/delivery-planning-questions.md`: respostas Q1 a Q7.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/units-generation/unit-of-work.md`: unidades U1 a U7, histórias e porte.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/units-generation/unit-of-work-dependency.md`: arestas de dependência.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/units-generation/unit-of-work-story-map.md`: histórias por unidade e critérios que cruzam unidades.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/contract-design/contract-summary.md`: contratos C1 e C2, 503 e 504.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/practices-discovery/team-practices.md`: fatia fina primeiro, publicação manual, congelamento de fim de ano.
