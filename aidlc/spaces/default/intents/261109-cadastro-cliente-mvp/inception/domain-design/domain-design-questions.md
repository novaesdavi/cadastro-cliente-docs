# Perguntas — Domain Design (Sistema de Cadastro de Novos Clientes, MVP)

Este estágio define os **blocos lógicos** do sistema: partes do código com regras, dados e ciclo de vida próprios. Não decide como os blocos são publicados (isso é a etapa de Units Generation) nem a tecnologia (stack ainda não escolhida). Bancos de dados, a fila de e-mail e o tópico são dependências dos blocos, não blocos.

Insumos: `requirements.md` (FR1 a FR10, NFR1 a NFR9), `stories.md` (31 histórias, US1.1 a US10.1) e `team-practices.md`. Responda com a letra da opção em cada `[Answer]:`. Toda pergunta aceita `X. Other (please specify)`.

## Q1. [Arquitetura] Quantos blocos de negócio terá o sistema?

Por que perguntamos: o sistema reúne acesso e contas, o cliente, os processos (cadastro, envio, devolução, aceite, pedidos, descarte), o histórico, a publicação no tópico e o envio de e-mail. Agrupar muito deixa um bloco grande demais; separar demais cria chamadas entre blocos que um MVP de até 20 usuários e 50 cadastros por dia (NFR1) não precisa. Esta decisão é reversível: os blocos podem ser fundidos ou separados depois, antes de decidir como publicar o sistema.

- A. Seis blocos: Acesso (contas, senhas, sessão, perfis), Clientes (o cliente e seus dados atuais), Processos (cada processo e o fluxo de envio, devolução e aceite), Histórico (registro de tudo o que muda), Publicação (envio ao tópico) e Notificações (e-mail). **Recomendada:** cada bloco tem um motivo claro para mudar, e o Histórico separado serve a toda alteração (NFR5, FR9.4) sem ficar preso ao fluxo de processos.
- B. Quatro blocos: Acesso, Cadastro (cliente, processo e histórico juntos), Publicação e Notificações. Menos chamadas entre blocos, mas o bloco Cadastro concentra a maior parte das 31 histórias.
- C. Três blocos: Acesso, Cadastro (cliente, processo e histórico juntos) e Integrações (publicação e e-mail juntas). O mais simples, com o maior bloco central.
- X. Other (please specify)

[Answer]: A

## Q2. [Arquitetura] Quem é dono dos "dados atuais" e dos "dados novos" do cliente?

Por que perguntamos: um cliente Ativo tem dados atuais; um pedido de alteração carrega os dados novos propostos (FR4.4 mostra o antes e o depois). No aceite (FR5.2), os dados novos viram os atuais. É preciso um único dono para cada coisa, e dizer quem aplica a troca.

- A. O bloco do cliente guarda os dados atuais e o status do cliente (Novo, Ativo, Cancelado); o bloco de processo guarda os dados novos propostos. No aceite, o processo pede ao cliente que aplique os dados novos. **Recomendada:** o processo pode ser descartado sem tocar no cliente (FR8.2), e os dados atuais só mudam por um caminho.
- B. O bloco do processo guarda tudo (dados atuais e novos) e o cliente é só uma vista dele. Um dono só, mas o cliente deixa de existir como conceito próprio, e o CPF único (FR7.6) passa a depender do processo.
- X. Other (please specify)

[Answer]: A

## Q3. [Arquitetura] Os quatro tipos de processo são um conceito só ou quatro?

Por que perguntamos: o primeiro cadastro, o pedido de alteração, o de cancelamento e o de reabertura têm o mesmo ciclo (Rascunho, Enviado para Backoffice, Devolvido para correção, Aceito e enviado para processamento, Alterações Descartadas), mas regras de abertura diferentes (FR7.1 a FR7.3).

- A. Um único conceito Processo, com um campo "tipo" (novo cadastro, alteração, cancelamento, reabertura). As regras de abertura de cada tipo ficam no mesmo bloco. **Recomendada:** o fluxo de envio, devolução e aceite é igual para os quatro, e escrevê-lo uma vez evita divergências.
- B. Um conceito por tipo, cada um com seu fluxo. Cada regra fica isolada, mas o fluxo comum (envio, devolução, aceite, descarte) é repetido quatro vezes.
- X. Other (please specify)

[Answer]: A

## Q4. [Arquitetura] Quem decide se uma ação é permitida para o usuário?

Por que perguntamos: há duas regras diferentes. Uma depende só do perfil (o Backoffice não cadastra clientes, FR1.2). A outra depende do histórico do processo: quem enviou um processo, em qualquer das vezes, não pode aceitá-lo nem devolvê-lo (FR1.3, FR4.2).

- A. O bloco de Acesso decide pelo perfil; o bloco de Processos decide a separação de funções, porque só ele sabe quem enviou cada processo. **Recomendada:** cada regra fica junto do dado de que depende.
- B. O bloco de Acesso decide tudo, consultando o bloco de Processos para saber quem enviou. Um só lugar para as permissões, com uma chamada a mais e uma dependência de Acesso em Processos.
- X. Other (please specify)

[Answer]: A

## Q5. [Arquitetura] Como o sistema envia e-mails (redefinição de senha e alerta de falha)?

Por que perguntamos: há dois e-mails, ambos exceções às notificações fora do escopo: o link de redefinição de senha (FR1.7) e o alerta de falha na publicação à equipe técnica, em até 1 minuto, a qualquer hora (NFR7). Quem envia?

- A. Um bloco de Notificações envia os dois; Acesso e Publicação o chamam. **Recomendada:** o modelo, o provedor de e-mail e as tentativas de reenvio ficam em um lugar só.
- B. Cada bloco envia o seu: Acesso envia a redefinição e Publicação envia o alerta. Sem bloco extra, mas o envio de e-mail aparece em dois lugares.
- X. Other (please specify)

[Answer]: A

## Q6. [Design] Como ficam as telas em relação aos blocos?

Por que perguntamos: os mockups têm 13 telas (S01 a S13) e 5 diálogos (D01 a D05), usados pelos dois perfis (Cadastro e Backoffice), com o mesmo menu, a mesma consulta de CPF e a mesma lista de status em várias telas.

- A. Um bloco de Interface Web único, que usa os blocos de negócio. **Recomendada:** o menu, o aviso de sessão (D01) e as tabelas ordenáveis são comuns, e os mockups já tratam as telas como um conjunto só.
- B. Uma interface por perfil: uma para o Setor de Cadastro e outra para o Backoffice. Cada perfil só carrega suas telas, mas o menu, o login e a consulta de CPF são repetidos.
- C. Cada bloco de negócio traz suas próprias telas. Alinha tela e regra, mas espalha o menu e o estilo comuns por vários blocos.
- X. Other (please specify)

[Answer]: B

## Q7. [Design] Onde ficam as telas que os dois perfis usam e o usuário com os dois perfis? (follow-up de Q6)

Por que perguntamos: com uma interface por perfil (Q6, B), as telas de login e senha (S01, S11, S12, S13), consulta de CPF, status, dados cadastrais e histórico aparecem nas duas. E um usuário com os dois perfis (FR1.3) vê os dois menus numa só sessão, como nos mockups.

- A. Um terceiro bloco "Interface Comum" com login, senhas, consulta de CPF, status, dados e histórico; as interfaces de Cadastro e de Backoffice têm só as telas próprias do perfil. O usuário com os dois perfis navega entre as duas pelo menu. **Recomendada:** cada tela existe em um lugar só.
- B. As duas interfaces repetem as telas comuns. Cada uma é independente, mas toda mudança numa tela comum é feita duas vezes.
- X. Other (please specify)

[Answer]: A

## Assumptions & Open Questions

- [assumption] Banco de dados, tópico, provedor de e-mail e o relógio das sessões são dependências externas dos blocos, não blocos (regra do estágio).
- [assumption] A ordem do aceite (publicar no tópico antes de gravar a mudança de status) vem de FR6.6 e FR6.7 e será registrada em um ADR, sem pergunta.
- Pergunta aberta: o formato exato da mensagem do tópico é decidido em Contract Design, não aqui.

## Sources

- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/requirements-analysis/requirements.md`: FR1 a FR10, NFR1, NFR5, NFR7.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/user-stories/stories.md`: histórias US1.1 a US10.1.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/refined-mockups/mockups.md`: telas S01 a S13 e diálogos D01 a D05.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/practices-discovery/team-practices.md`: stack não escolhida, práticas do time.

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
