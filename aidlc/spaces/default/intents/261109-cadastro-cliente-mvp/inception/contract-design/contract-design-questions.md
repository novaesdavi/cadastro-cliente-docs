# Perguntas — Contract Design (Sistema de Cadastro de Novos Clientes, MVP)

Este estágio fixa os **contratos**: o que cruza cada fronteira, em que formato, e o que acontece quando algo falha. Do Units Generation saem duas fronteiras reais:

- **Interface e negócio:** as telas (programa de interfaces) chamam o programa de negócio, em toda unidade. É uma fronteira entre dois programas publicáveis (decisão Q2 de Units Generation).
- **Tópico:** o programa de negócio publica o cadastro aceito para as outras áreas, que ficam fora do sistema. É uma fronteira externa (FR6.1 a FR6.7, NFR8).

As unidades U1 a U6 não se chamam entre si em tempo de execução: cada uma estende os mesmos blocos no mesmo programa. Por isso não há contrato entre unidades; as interfaces entre blocos dentro do programa de negócio ficam para Functional Design. O envio de e-mail e o banco de dados são dependências, não contratos que o sistema oferece.

Insumos: `unit-of-work.md`, `unit-of-work-dependency.md`, `components.md` e `requirements.md`. Responda com a letra da opção em cada `[Answer]:`. Toda pergunta aceita `X. Other (please specify)`.

## Q1. [Arquitetura] Como o programa de interfaces chama o programa de negócio?

Por que perguntamos: toda tela chama o negócio (consulta de CPF, salvar, enviar, aceitar). O volume é pequeno (até 20 usuários e 50 cadastros por dia, NFR1) e o tempo de resposta pedido é de 2 segundos em 95% das ações (NFR3). A stack ainda não foi escolhida, então o mecanismo deve ser comum e funcionar em qualquer linguagem.

- A. Chamadas HTTP com mensagens JSON, no estilo REST (um endereço por recurso: cliente, processo, histórico). **Recomendada:** é comum, funciona em qualquer stack, e é fácil de testar e de depurar.
- B. Chamadas de procedimento remoto com contrato tipado (como gRPC). Contrato mais rígido e rápido, mas exige ferramentas e geração de código que a stack ainda não definiu.
- X. Other (please specify)

[Answer]: A

## Q2. [Arquitetura] Quanto esperar pela publicação no tópico e o que fazer se falhar?

Por que perguntamos: o aceite só muda os status se a publicação der certo (FR6.6, ADR-007). Se o tópico demorar ou falhar, o Backoffice precisa de uma resposta. Repetir sozinho reduz o trabalho do Backoffice, mas pode gerar publicação repetida, que as áreas já ignoram pelo Id Processo (FR6.7). Os números abaixo são propostas minhas, sem base nos requisitos.

- A. Esperar até 10 segundos e, se falhar, não repetir sozinho: o Backoffice vê o erro e aceita de novo (FR6.6). Dispara o alerta à equipe técnica (NFR7). **Recomendada:** simples, e cada tentativa é uma ação consciente de uma pessoa.
- B. Repetir sozinho até 3 vezes, dentro de 30 segundos no total, e só então mostrar o erro. Menos falhas visíveis, mas o Backoffice espera mais e as repetições aumentam as mensagens duplicadas.
- X. Other (please specify)

[Answer]: A

## Q3. [Arquitetura] Quem é dono de cada contrato?

Por que perguntamos: um contrato precisa de um dono que o mantenha e que concorde com quem o consome antes de uma mudança que quebre. O programa de negócio é o único que fala com as duas fronteiras.

- A. O programa de negócio é dono dos dois contratos (a API das interfaces e a mensagem do tópico). Mudança que só acrescenta é livre; mudança que quebra é combinada antes com quem consome (as interfaces, ou as áreas do tópico). **Recomendada:** um dono só, e quem consome é ouvido antes de quebrar.
- B. A API das interfaces é do programa de negócio, mas a mensagem do tópico é decidida em conjunto com as áreas que a consomem, que também assinam cada mudança. Mais segurança para quem consome, mais coordenação.
- X. Other (please specify)

[Answer]: A

## Q4. [Produto] As áreas que recebem o tópico já esperam algum formato de mensagem?

Por que perguntamos: o tópico é uma restrição declarada pelo stakeholder (PRD seção 10, C01), mas os requisitos não dizem se as outras áreas já têm um formato definido. Se tiverem, o contrato deve seguir o delas; se não, definimos aqui.

- A. Não existe formato definido. Definimos aqui e combinamos com as áreas antes de construir. **Recomendada:** é o que os documentos mostram até agora.
- B. Existe um formato que as áreas já esperam. Vou informar o formato (ou onde ele está) e o contrato deve segui-lo.
- X. Other (please specify)

[Answer]: A

## Q5. [Produto] O que a mensagem do tópico leva em cada aceite?

Por que perguntamos: o primeiro processo publica todos os dados do cadastro (FR6.1). Os pedidos de alteração, cancelamento e reabertura publicam "o histórico do que mudou e os novos valores dos campos" (FR6.2 a FR6.4), o que pode ser lido de duas formas.

- A. Sempre os dados completos do cliente após o aceite, mais a lista do que mudou (campo, valor antes, valor depois) quando for pedido. **Recomendada:** as áreas sempre recebem o cliente por inteiro e não precisam guardar o estado anterior para reconstruir.
- B. Só os campos que mudaram e seus novos valores, mais a lista do que mudou. Mensagem menor, mas quem consome precisa ter o cliente anterior para completar os dados.
- X. Other (please specify)

[Answer]: A

## Q6. [Produto] Como a mensagem do tópico muda no futuro sem quebrar as áreas?

Por que perguntamos: a mensagem será consumida por áreas fora deste sistema, que podem não atualizar ao mesmo tempo. É preciso uma regra para acrescentar campos ou mudar o formato.

- A. A mensagem leva um número de versão. Acrescentar um campo opcional não muda a versão e quem consome ignora campos que não conhece. Mudar ou remover um campo vira uma versão nova, combinada com as áreas antes. **Recomendada:** o padrão simples e comum.
- B. Sem número de versão no MVP: qualquer mudança é combinada caso a caso com as áreas, fora do sistema. Menos coisa para construir, mais risco de uma área ser pega de surpresa.
- X. Other (please specify)

[Answer]: A

## Assumptions & Open Questions

- [assumption] Os números de Q2 (10 segundos; 3 tentativas em 30 segundos) são propostas minhas, sem base nos requisitos; a pessoa confirma ou muda ao responder.
- [assumption] As unidades U1 a U6 não têm contrato entre si, porque cada uma estende os mesmos blocos no mesmo programa; só há contrato nas duas fronteiras acima.
- Pergunta aberta: quem são as áreas que recebem o tópico e quem fala por elas na hora de combinar o formato? (depende de Q4)
- Pergunta aberta: como o programa de interfaces se identifica perante o programa de negócio (sessão, token)? Fica para NFR Design, que trata segurança.
- Pergunta aberta: a tecnologia do tópico (fila, serviço de mensagens) depende da stack e é decidida em NFR Design e Infrastructure Design.

## Sources

- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/units-generation/unit-of-work.md`: dois programas, unidades U1 a U6.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/units-generation/unit-of-work-dependency.md`: pontos de integração.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/domain-design/components.md`: entidades e dependências.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/domain-design/decisions.md`: ADR-007 (publicar antes de gravar) e ADR-008.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/requirements-analysis/requirements.md`: FR6.1 a FR6.7, NFR1, NFR3, NFR7, NFR8.
- `aidlc/spaces/default/knowledge/documents/PRD.md`: seção 10 (tópico).

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

Resumo das respostas (inalteradas) e do ajuste feito após a divisão da U1:

- Q1 a Q6 seguem como confirmadas: REST com JSON, 10 s sem repetição automática, o programa de negócio é o dono, sem formato prévio das áreas, dados completos mais o que mudou, número de versão.
- Ajuste: o contrato passa a conhecer a U7 (U1 a U7). Na U1, a publicação não confirmada devolve 503 no mesmo esquema de erro; a U7 acrescenta a distinção entre 503 e 504, a marca de publicação incerta e a tela de status e dados (`GET /clientes/{idCliente}`).
- Fica aberto, como risco aceito em Units Generation (R-11): a devolução com `PUBLICACAO_PENDENTE` é da U4, mas a marca nasce na U7 e U4 não depende dela.

- Looks correct
- Request changes

[Answer]: Looks correct
