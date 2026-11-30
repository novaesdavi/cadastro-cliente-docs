# Perguntas — Delivery Planning (Sistema de Cadastro de Novos Clientes, MVP)

Este estágio planeja a construção: em que ordem as 6 unidades de trabalho (U1 a U6, de Units Generation) serão construídas, e o que cada passo deve demonstrar. Vocabulário usado nas perguntas:

- **Bolt:** um passo de construção sobre um pedaço do trabalho (uma ou mais unidades), que termina em algo que roda e que se pode demonstrar.
- **Fatia fina (walking skeleton):** o menor pedaço do sistema que funciona de ponta a ponta. Para este projeto, é entrar, cadastrar, enviar ao Backoffice, aceitar e publicar no tópico (`team.md`). Ela é a primeira unidade (U1).

Fatos que já estão decididos e limitam as respostas:

- A U1 vem primeiro. As outras unidades só podem entrar depois dela, e U4 depende de U3, e U5 de U4 (`unit-of-work-dependency.md`).
- Como o projeto é MVP e não há formação de equipe, todas as Bolts são executadas pelo agente de desenvolvimento (IA), com checagens e aprovações humanas a cada unidade.
- O prazo é de até 3 meses, com congelamento de mudanças em dezembro e início de janeiro, quando só entram correções urgentes aprovadas (`team.md`, Deployment). Hoje é 30 de novembro de 2026.
- A publicação é toda manual, e a stack ainda não foi escolhida.

Responda com a letra da opção em cada `[Answer]:`. Toda pergunta aceita `X. Other (please specify)`.

## Q1. [Entrega] Depois da fatia fina, o que construir primeiro: o mais importante ou o mais arriscado?

Por que perguntamos: a ordem entre as Bolts depois de U1 é uma escolha de valor, que o grafo não decide. Pelas prioridades das histórias, U4 (devolução e decisão completa), U6 (histórico), U2 (alertas e senha) e U3 (rascunho) têm histórias Must; U5 (pedidos) é quase toda Should. Pelo risco, o ponto mais incerto é a publicação no tópico e a decisão simultânea (U4), cujo desenho ainda tem concerns abertos.

- A. Valor primeiro: depois de U1, as unidades com histórias Must (U3 e U4, U6, U2) e por último os pedidos (U5). **Recomendada:** entrega primeiro o que é imprescindível para o uso, e deixa por último o que é Should.
- B. Risco primeiro: depois de U1, a decisão completa e a publicação (U3 e U4) e os alertas (U2), e só então histórico e pedidos. Descobre cedo se a publicação funciona, mas atrasa a visibilidade do histórico.
- C. Uma mistura: o risco primeiro até a decisão completa (U3 e U4), depois valor primeiro (U6, U2, U5).
- X. Other (please specify)

[Answer]: A

## Q2. [Entrega] As Bolts devem ser ordenadas por uma pontuação formal?

Por que perguntamos: existe um método de pontuação (WSJF: valor mais urgência mais redução de risco, dividido pelo tamanho) para ordenar muitas coisas. Com só 6 unidades e 5 delas ligadas por dependências, o grafo já restringe a ordem; a pontuação pesaria pouco.

- A. Não: ordenar pela prioridade Must e Should das histórias, pelo risco e pelas dependências, explicando o motivo em palavras. **Recomendada:** é suficiente para 6 unidades.
- B. Sim: pontuar cada unidade com WSJF e ordenar pelo resultado, respeitando as dependências. Mais formal e rastreável, mas exige que você dê notas de valor e urgência a cada unidade.
- X. Other (please specify)

[Answer]: A

## Q3. [Entrega] Qual deve ser o tamanho de uma Bolt?

Por que perguntamos: cada unidade já é uma fatia de funcionalidade coerente, com seus testes e sua verificação ao fim. Agrupar unidades em uma Bolt reduz a cerimônia, mas junta mais código para revisar de uma vez.

- A. Uma unidade por Bolt (6 Bolts). **Recomendada:** cada Bolt termina com sua verificação e sua aprovação, e cada unidade já tem uma confirmação de que funciona.
- B. Unidades relacionadas juntas (por exemplo, U3 e U4 numa Bolt, U2 e U6 em outra). Menos Bolts, aprovações maiores.
- C. Fatias que cortam as unidades. Mais flexível, mas desfaz a divisão do Units Generation e exigiria revisá-la.
- X. Other (please specify)

[Answer]: A

## Q4. [Entrega] A U1 deve ser dividida?

Por que perguntamos: a U1 tem 11 das 31 histórias e é classificada como XL (a maior). A prática do time pede a menor fatia de ponta a ponta, e uma fatia grande atrasa a primeira demonstração. Dividir a U1 significa voltar a Units Generation e criar uma unidade a mais; a Bolt não pode dividir uma unidade.

- A. Manter a U1 inteira numa só Bolt. **Recomendada:** já inclui só o necessário para o ponto de partida (entrar, consultar, cadastrar, enviar, aceitar, publicar, falha, status), e a execução é feita pelo agente de desenvolvimento, que não sofre com o tamanho como uma equipe sofreria. O risco de tamanho fica registrado.
- B. Voltar a Units Generation e dividir a U1 em duas unidades: a fatia mínima (entrar, consultar CPF, cadastrar, enviar, aceitar, publicar) e um complemento (falha na publicação, status e dados). Primeira demonstração mais cedo, com um passo extra de aprovação.
- X. Other (please specify)

[Answer]: B (feito: a U1 foi dividida em Units Generation, nasceu a U7)

## Q5. [Entrega] As Bolts podem ser construídas ao mesmo tempo?

Por que perguntamos: U2, U3 e U6 não dependem entre si, e poderiam ser construídas ao mesmo tempo depois da U1. Mas U3, U4 e U5 estendem os mesmos blocos (Processos e Clientes), então construir juntas gera conflitos para juntar depois. Em modo serial, cada unidade termina e é verificada antes da seguinte.

- A. Uma de cada vez (serial). **Recomendada:** é o modo padrão, com uma verificação por unidade e sem conflitos de código para juntar. O custo é o tempo total maior.
- B. Em lotes de unidades independentes (U2, U3 e U6 juntas, por exemplo), com cada unidade em sua cópia do projeto. Mais rápido no total, mas exige juntar mudanças no mesmo código.
- X. Other (please specify)

[Answer]: A

## Q6. [Entrega] Algo fora do time pode atrasar a construção?

Por que perguntamos: levantei as dependências de fora que aparecem nos documentos anteriores. Quero saber se é só isso, para registrar dono, prazo e o que fazer se atrasar:

- as áreas que recebem o tópico e o formato que combinarão (bloqueia a U1);
- o provedor de e-mail e o endereço da equipe técnica que recebe o alerta (bloqueia a U2);
- a carga das contas de usuários pela equipe técnica (bloqueia o uso real, não a construção);
- quem conduz o PRD e aprova a publicação em produção, ainda sem nome (`team.md`);
- a conta AWS da empresa, sem nenhum serviço de aplicação em uso hoje.

- A. É só isso. **Recomendada** se esses itens cobrem o que você conhece.
- B. Há mais itens ou algum deles tem dono e prazo que você já conhece. Vou informar.
- X. Other (please specify)

[Answer]: A

## Q7. [Produto] O que mais preocupa você nesta construção, para tratarmos cedo?

Por que perguntamos: a Bolt que trata o ponto de maior preocupação deve vir cedo, e a Bolt de risco maior pode ganhar uma verificação extra.

- A. A publicação no tópico: falhar, repetir ou chegar incerta (FR6.6, ADR-007). É o ponto mais incerto do desenho.
- B. O prazo: 3 meses, com o congelamento de dezembro e janeiro, que reduz as datas em que dá para publicar.
- C. As regras de decisão: separação de funções e decisão simultânea do Backoffice.
- X. Other (please specify)

[Answer]: A

## Assumptions & Open Questions

- [assumption] O mob de todas as Bolts é o agente de desenvolvimento (IA), porque o estágio de formação de equipe não foi executado em MVP.
- [assumption] A verificação de cada unidade usará um comando de projeto escolhido por você mais tarde: a stack ainda não foi escolhida, então ainda não existe comando de teste real para registrar. O comando de verificação será proposto quando a stack existir, e a primeira verificação perguntará antes de rodar.
- Pergunta aberta: o congelamento de fim de ano impede publicações em dezembro e janeiro. Se a U1 precisar ser publicada em ambiente de teste nesse período, a aprovação de correção urgente se aplica?
- Pergunta aberta: de que data contam os 3 meses do prazo (herdada de `requirements.md`)?
- Pergunta aberta: quem conduz o PRD e aprova a publicação em produção ainda não tem nome.

## Sources

- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/units-generation/unit-of-work.md`: unidades U1 a U6, complexidade.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/units-generation/unit-of-work-dependency.md`: grafo de dependências.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/units-generation/unit-of-work-story-map.md`: histórias por unidade.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/user-stories/stories.md`: prioridades Must e Should.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/contract-design/contract-summary.md`: perguntas em aberto de U1 e U4.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/practices-discovery/team-practices.md`: fatia fina primeiro, publicação manual, congelamento de fim de ano.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/requirements-analysis/requirements.md`: prazo, restrições.

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

Resumo das respostas de Delivery Planning:

- Q1 (A, valor primeiro): depois da fatia fina, entram as unidades com histórias Must e, por último, os pedidos (U5).
- Q2 (A): sem pontuação formal; a ordem vem da prioridade Must e Should, do risco e das dependências, explicada em palavras.
- Q3 (A): uma unidade por Bolt (um passo de construção que termina em algo que roda).
- Q4 (B): a U1 foi dividida em Units Generation; nasceu a U7 (falha na publicação e status e dados). Total de 7 unidades e 7 Bolts.
- Q5 (A): uma Bolt de cada vez (serial).
- Q6 (A): as dependências de fora são só as cinco listadas (tópico e formato das áreas, provedor de e-mail e endereço de alerta, carga das contas, quem aprova produção, conta AWS).
- Q7 (A): a maior preocupação é a publicação no tópico; por isso a U7 vem logo depois da fatia fina.
- Ordem proposta: B1 U1, B2 U7, B3 U3, B4 U4, B5 U6, B6 U2, B7 U5. Respeita as dependências (U2, U6 e U5 precisam da U7; U4 precisa da U3; U5 precisa da U4).
- Previsão de trabalho, que são estimativas minhas e você ajusta: U1 3 semanas, U7 1, U3 2, U4 2, U6 1, U2 1, U5 3, num total de 13 semanas a partir de 07/12/2026, com o congelamento de fim de ano no meio.

- Looks correct
- Request changes

[Answer]: Looks correct
