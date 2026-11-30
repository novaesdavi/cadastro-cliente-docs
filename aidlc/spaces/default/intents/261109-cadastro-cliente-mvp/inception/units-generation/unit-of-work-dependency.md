# Dependências entre Unidades — Sistema de Cadastro de Novos Clientes (MVP)

Este documento descreve só a topologia: quem depende de quem. Não escolhe a ordem de construção nem aponta um caminho crítico; isso é de Delivery Planning. Uma unidade depende de toda unidade cujo código ela precisa para compilar ou para passar nos testes.

## Bloco de arestas

```yaml
units:
  - name: u1-fatia-fina
    kind: service
    depends_on: []
  - name: u2-acesso-e-alertas
    kind: service
    depends_on: [u1-fatia-fina]
  - name: u3-rascunho-e-cpf
    kind: service
    depends_on: [u1-fatia-fina]
  - name: u4-devolucao-e-decisao
    kind: service
    depends_on: [u1-fatia-fina, u3-rascunho-e-cpf]
  - name: u5-pedidos
    kind: service
    depends_on: [u1-fatia-fina, u4-devolucao-e-decisao]
  - name: u6-historico
    kind: service
    depends_on: [u1-fatia-fina]
```

## Grafo

```mermaid
graph TD
  U1[U1 u1-fatia-fina]
  U2[U2 u2-acesso-e-alertas] --> U1
  U3[U3 u3-rascunho-e-cpf] --> U1
  U4[U4 u4-devolucao-e-decisao] --> U1
  U4 --> U3
  U5[U5 u5-pedidos] --> U1
  U5 --> U4
  U6[U6 u6-historico] --> U1
```

Texto alternativo: U1 não depende de ninguém. U2, U3 e U6 dependem só de U1. U4 depende de U1 e U3. U5 depende de U1 e U4. Não há ciclo.

## Por que cada aresta existe

| Aresta | Motivo |
|---|---|
| U2 depende de U1 | O alerta (US6.4) depende da falha na publicação (US6.3), que fica em U1; o aviso de sessão e a redefinição estendem o login de U1. |
| U3 depende de U1 | O rascunho e a troca de CPF estendem o cadastro, o cliente e o processo de U1. |
| U4 depende de U1 | A decisão completa estende a fila e o aceite de U1. |
| U4 depende de U3 | A edição simultânea (US10.1) cobre o salvar do rascunho (US3.2, U3) e o reenvio do devolvido (US4.4, U4). |
| U5 depende de U1 | Os pedidos estendem o cliente Ativo, o processo e a publicação de U1. |
| U5 depende de U4 | Os pedidos reusam devolver, corrigir, separação de funções e decisão simultânea (US5.1, US4.4, US1.5, US5.3), e o cancelamento com processo Devolvido (US7.2) precisa do estado que U4 cria. |
| U5 depende de U3 (por U4) | Os pedidos reusam o rascunho e o descarte de U3; a dependência vem pela aresta U5 depende de U4, que depende de U3, e não é declarada em separado. |
| U6 depende de U1 | O histórico lê os registros e os dados que nascem em U1. |

## Pontos de integração entre as unidades

| Ponto | Entre | O que cruza |
|---|---|---|
| Código compartilhado de Processos e Clientes | U1, U3, U4, U5 | Estas unidades estendem os mesmos dois blocos; mudanças no mesmo código são juntadas no merge. |
| Aceite, devolução e fila | U1, U4, U5 | U1 cria; U4 acrescenta separação de funções, devolução e decisão simultânea; U5 faz o mesmo valer para pedidos. É sobreposição de código, resolvida pela aresta U5 depende de U4. |
| Gravação do histórico | U1 e U3, U4, U5 | Toda mudança de dado grava um registro na hora (ADR-008). U6 só lê. |
| Publicação no tópico | U1, U2, U4, U5 | U1 publica o primeiro processo e trata a falha; U2 dispara o alerta a partir do sinal de falha; U4 acrescenta a reserva do processo antes de publicar; U5 publica os pedidos. A falha de publicação de um pedido (AC6.3.x) é verificada em U5, que reusa o tratamento de U1; o alerta por e-mail dessa falha (US6.4) é de U2 e só se exerce de ponta a ponta com os pedidos de U5, usando falhas preparadas, já que U5 não depende de U2. |
| Envio de e-mail | U2 | Só U2 usa o provedor de e-mail (redefinição e alerta). |
| Chamada entre os dois programas | todas | As telas chamam o programa de negócio; o contrato é de Contract Design. |

## Pares de unidades que mexem no mesmo bloco

| Bloco | Unidades que o estendem |
|---|---|
| Processos e Clientes | U1, U3, U4, U5 |
| Publicacao | U1, U2, U4 (a reserva do processo antes de publicar), U5 |
| Historico | U1 (gravação), U6 (consulta); U3, U4 e U5 gravam registros |
| InterfaceComum | U1, U2, U5, U6 |
| InterfaceCadastro | U1, U3, U4, U5 |
| InterfaceBackoffice | U1, U4, U5 |

## Possibilidades de desenvolvimento em paralelo

Sem dependência entre si, estas unidades poderiam ser construídas ao mesmo tempo, cada uma em sua cópia do projeto, **se** houver pessoas para isso (pergunta aberta: quantas pessoas constroem) e aceitando juntar no merge o código que mexe no mesmo bloco, listado acima:

- U2, U3 e U6, depois de U1.
- U4 junto de U2 e U6, depois de U3.

U4 e U5 não são paralelas: U5 depende de U4. Em qualquer caso, a escolha de ordem é de Delivery Planning, que pode agrupar unidades que mexem no mesmo bloco.

## U1 não depende de nenhuma unidade

U1 é a fatia fina de ponta a ponta: login, consulta de CPF, cadastro, envio, fila, aceite, publicação com tratamento da falha e a tela de status, com os dois programas e o armazenamento mínimo. Pode ser construída e testada sem as outras, que acrescentam regras e telas (rascunho, devolução, pedidos, histórico, e-mail) sobre blocos que U1 já deixa funcionando. A limitação é que o aceite ainda não confere a separação de funções (US1.5, em U4).

## Assumptions & Open Questions

- [assumption] Unidades sem aresta entre si podem ser construídas em paralelo se os trechos de código não se sobrepuserem; quando se sobrepõem, o conflito é resolvido no merge.
- Pergunta aberta: se o merge de várias unidades que estendem Processos for frequente, vale agrupá-las em uma unidade só? Decisão de Delivery Planning, com a pessoa que constrói.

## Sources

- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/units-generation/unit-of-work.md`: unidades e blocos.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/units-generation/units-generation-questions.md`: Q1 a Q5.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/domain-design/components.md`: dependências entre blocos.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/domain-design/decisions.md`: ADR-007 e ADR-008.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/user-stories/stories.md`: dependências entre histórias (US6.4 e US6.3, US10.1, US4.4 e US5.1, US7.2).
