# Personas — Sistema de Cadastro de Novos Clientes (MVP)

Duas personas, conforme a resposta Q1 (opção A) de `user-stories-questions.md`. Os nomes são ilustrativos; as funções e permissões vêm do PRD v7 (seção 3) e de `requirements.md` (FR1). A equipe técnica (carga de contas, FR1.4; alerta de falha, NFR7) e as áreas que recebem o tópico (FR6) não usam as telas e, por isso, não têm persona: aparecem como critérios de aceite e restrições nas histórias.

## Persona 1 — Carla, Analista do Setor de Cadastro (prioridade 1)

- **Função**: registra novos clientes e conduz os pedidos de alteração, cancelamento e reabertura de clientes existentes. É a única que edita processos (Rascunho e Devolvido para correção).
- **Objetivos**:
  - Cadastrar um cliente sem repetir um CPF que já existe.
  - Enviar ao Backoffice um cadastro completo e correto, de modo que ele seja aceito na primeira vez.
  - Corrigir rápido o que o Backoffice devolver e saber em que ponto está cada processo.
- **Dores hoje**: erros de preenchimento que só aparecem depois, sistema de terceiro que não separa quem cadastra de quem aprova, dúvida sobre o status de um cadastro.
- **Contexto**: usa o sistema em horário comercial (NFR2), em até 20 usuários e 50 cadastros por dia no MVP (NFR1). Pode ter também o perfil Backoffice; nesse caso, não decide processos que ela mesma enviou (FR1.3).
- **Fontes**: PRD seção 3; `requirements.md`, FR1 a FR3, FR7 e FR8.

## Persona 2 — Bruno, Analista do Backoffice (prioridade 2)

- **Função**: analisa os processos enviados pelo Setor de Cadastro e decide: aceita (o que publica o cadastro no tópico) ou devolve para correção, com motivo. Não altera dados, não cancela diretamente, não cadastra clientes e não inicia reaberturas (FR5.3).
- **Objetivos**:
  - Ver numa lista única o que está esperando decisão e ver, num pedido, o antes e o depois de cada campo.
  - Devolver com um motivo claro ou aceitar com a certeza de que só dados verificados chegam às outras áreas.
  - Ter segurança de que uma falha na publicação não deixa o cadastro em estado errado.
- **Dores hoje**: dados chegam às outras áreas sem verificação e com erros de preenchimento.
- **Contexto**: qualquer usuário do Backoffice pode analisar qualquer processo da lista, sem atribuição (FR4.3); dois usuários podem agir no mesmo processo ao mesmo tempo (FR5.4).
- **Fontes**: PRD seção 3; `requirements.md`, FR4 a FR6.

## Relação e prioridade

- Carla inicia o fluxo e Bruno o conclui: o cadastro só vai às outras áreas depois que Carla envia e Bruno aceita. A mesma pessoa pode ter os dois perfis, mas a segregação de funções (FR1.3) impede que decida o que enviou.
- A prioridade das personas segue o esqueleto do time: o fluxo começa por Carla (entrar, consultar, cadastrar, enviar) e termina em Bruno (aceitar e publicar), conforme `team-practices.md`, Walking Skeleton.

## Assumptions & Open Questions

- Pergunta aberta: o PRD não traz dados de pesquisa com os usuários reais; as dores acima vêm do `intent-statement.md` e do PRD, não de entrevistas.

## Sources

- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/requirements-analysis/requirements.md`: perfis, permissões e requisitos FR1 a FR10.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/practices-discovery/team-practices.md`: esqueleto ponta a ponta.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/user-stories/user-stories-questions.md`: Q1, opção A.
- `aidlc/spaces/default/knowledge/documents/PRD.md` (PRD v7): seção 3.
