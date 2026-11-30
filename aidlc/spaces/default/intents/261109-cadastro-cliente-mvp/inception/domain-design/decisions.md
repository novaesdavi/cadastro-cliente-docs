# Registro de Decisões de Arquitetura — Domain Design

Cada decisão segue o formato Contexto, Decisão, Consequências e Alternativas rejeitadas. Q1 a Q7 são as respostas de `domain-design-questions.md`; ADR-007 e ADR-008 vêm dos requisitos, sem pergunta.

## ADR-001: Seis blocos de negócio

- **Contexto:** o sistema reúne acesso, cliente, processos, histórico, publicação no tópico e e-mail. O volume é pequeno (até 20 usuários e 50 cadastros por dia, NFR1), então mais blocos significam mais chamadas sem ganho de desempenho. Fonte: Q1.
- **Decisão:** seis blocos de negócio: Acesso, Clientes, Processos, Historico, Publicacao e Notificacoes.
- **Consequências:** cada bloco muda por um motivo próprio e o histórico serve a toda alteração. Em troca há mais fronteiras para testar e para decidir, em Units Generation, como agrupar. Decisão reversível: blocos podem ser fundidos antes do agrupamento.
- **Alternativas rejeitadas:** (B) quatro blocos, com Cadastro reunindo cliente, processo e histórico: concentraria quase todas as 31 histórias em um bloco só. (C) três blocos, com Integrações reunindo publicação e e-mail: mistura duas fronteiras externas que mudam por motivos diferentes.

## ADR-002: Dados atuais no cliente, dados novos no processo

- **Contexto:** um pedido de alteração mostra o antes e o depois (FR4.4); no aceite os dados novos viram os atuais (FR5.2); o descarte de um pedido deixa o cliente intacto (FR8.2). Fonte: Q2.
- **Decisão:** Clientes é dono dos dados atuais, do CPF único e do status do cliente. Processos é dono dos dados novos propostos. No aceite, Processos pede a Clientes que aplique os dados novos.
- **Consequências:** descartar um processo nunca altera o cliente, e os dados atuais mudam por um único caminho. Em troca, um cliente Novo não tem dados atuais até o primeiro aceite; a tela de dados mostra os do processo em aberto (assumption registrada em `components.md`).
- **Alternativas rejeitadas:** (B) Processos guarda tudo e o cliente é só uma vista: o CPF único e o status do cliente passariam a depender de processos que podem ser descartados.

## ADR-003: Um só conceito de processo, com tipo

- **Contexto:** novo cadastro, alteração, cancelamento e reabertura têm o mesmo ciclo de status, e regras de abertura diferentes (FR7.1 a FR7.3). Fonte: Q3.
- **Decisão:** a entidade Processo tem um campo `tipo`. O fluxo de envio, devolução, aceite e descarte é escrito uma vez; as regras de abertura de cada tipo ficam em Processos.
- **Consequências:** uma mudança no fluxo vale para os quatro tipos, sem divergência. Em troca, o bloco concentra as regras dos quatro tipos e exige testes por tipo.
- **Alternativas rejeitadas:** (B) um conceito por tipo: repetiria o fluxo comum quatro vezes e permitiria que um tipo se afastasse dos outros.

## ADR-004: Perfil em Acesso, separação de funções em Processos

- **Contexto:** a regra por perfil (o Backoffice não cadastra, FR1.2) depende só do usuário; a separação de funções (FR1.3) depende de quem enviou o processo (FR4.2). Fonte: Q4.
- **Decisão:** Acesso responde se um perfil pode fazer a ação. Processos decide a separação de funções com a lista de envios que ele guarda. Cada bloco de negócio confere o perfil em Acesso, para a recusa valer mesmo em chamada direta.
- **Consequências:** cada regra fica junto do dado de que depende, e Acesso não conhece processos. Em troca, a autorização fica em dois lugares, e os testes de acesso têm de cobrir os dois.
- **Alternativas rejeitadas:** (B) Acesso decide tudo, consultando Processos: criaria uma dependência de Acesso em Processos e uma chamada a mais por ação.

## ADR-005: Um bloco de Notificações

- **Contexto:** há dois e-mails, o link de redefinição (FR1.7) e o alerta de falha na publicação (NFR7), este em até 1 minuto, a qualquer hora. Fonte: Q5.
- **Decisão:** Notificacoes envia os dois; Acesso e Publicacao pedem o envio de forma assíncrona e não esperam o resultado.
- **Consequências:** o provedor de e-mail, o modelo e o reenvio ficam em um lugar só, e uma falha do e-mail não trava o login nem a publicação. Em troca, há um bloco a mais para um MVP.
- **Alternativas rejeitadas:** (B) cada bloco envia o seu: o envio e o reenvio apareceriam em dois lugares.

## ADR-006: Três blocos de interface

- **Contexto:** os mockups têm 13 telas e 5 diálogos, usados por dois perfis, e um usuário pode ter os dois perfis (FR1.3). Fonte: Q6 e Q7.
- **Decisão:** InterfaceCadastro e InterfaceBackoffice têm só as telas do respectivo perfil; InterfaceComum reúne o que os dois usam (login e senhas, consulta de CPF, status, dados, histórico, menu, aviso de sessão e tabelas). Quem tem os dois perfis navega entre as duas interfaces pelo menu.
- **Consequências:** cada interface carrega só o que o perfil usa e cada tela comum existe em um lugar só. Em troca, são três blocos de interface, e o menu e a sessão precisam funcionar entre elas.
- **Alternativas rejeitadas:** (Q6 A) uma interface única: não foi escolhida pela pessoa. (Q6 C) telas dentro de cada bloco de negócio: espalharia menu e estilo. (Q7 B) repetir as telas comuns nas duas interfaces: toda mudança seria feita duas vezes.

## ADR-007: Publicar antes de confirmar o aceite

- **Contexto:** se a publicação falhar, nenhum status muda e o Backoffice aceita de novo (FR6.6). A entrega é pelo menos uma vez, com Id Processo para o consumidor ignorar a repetição (FR6.7, NFR8). Sem pergunta: os requisitos já decidem.
- **Decisão:** no aceite, Processos pede a Publicacao que publique, de forma síncrona. Só com a publicação feita, Processos muda o status do processo, aplica os dados a Clientes e registra o histórico. Se o sistema falhar depois de publicar e antes de gravar, o novo aceite publica de novo com o mesmo Id Processo.
- **Consequências:** uma falha de publicação não deixa meia mudança. Em troca, uma queda entre a publicação e a gravação gera uma mensagem repetida, aceita por FR6.7.
- **Alternativas rejeitadas:** gravar primeiro e publicar depois por uma fila de saída: o processo já estaria Aceito quando a publicação falhasse, o que FR6.6 proíbe. Publicação exatamente uma vez: o MVP não exige (FR6.7).

## ADR-008: O histórico é gravado na hora pelo bloco que muda o dado

- **Contexto:** toda alteração de campo ou de status precisa de registro com o antes e o depois, sem lacunas (NFR5, FR9.4). Não há infraestrutura de eventos escolhida. Sem pergunta: decisão derivada dos requisitos.
- **Decisão:** Clientes e Processos chamam Historico de forma síncrona ao mudar um dado. Historico não escuta eventos e só chama Acesso, para conferir o perfil na consulta.
- **Consequências:** nenhuma mudança fica sem registro, e não há ciclo entre os blocos. Em troca, uma falha ao gravar o histórico precisa desfazer a mudança de dados, e isso entra no desenho de Functional Design.
- **Alternativas rejeitadas:** Historico alimentado por eventos assíncronos: um evento perdido deixaria uma lacuna na auditoria, e ainda não há mecanismo de eventos escolhido.

## Assumptions & Open Questions

- [assumption] A regra de que a falha ao gravar o histórico desfaz a mudança (ADR-008) é a leitura mais segura de NFR5; Functional Design a detalha.
- Pergunta aberta: se o agrupamento dos blocos em Units Generation obrigar a tornar alguma chamada síncrona em chamada de rede, ADR-007 e ADR-008 precisam ser revistos.

## Sources

- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/domain-design/domain-design-questions.md`: Q1 a Q7.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/domain-design/components.md`: catálogo.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/requirements-analysis/requirements.md`: FR1.2, FR1.3, FR1.7, FR4.2, FR4.4, FR5.2, FR6.6, FR6.7, FR7.1 a FR7.3, FR8.2, FR9.4, NFR1, NFR5, NFR7, NFR8.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/refined-mockups/mockups.md`: telas e diálogos.
