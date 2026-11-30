# Catálogo de Componentes — Sistema de Cadastro de Novos Clientes (MVP)

Este documento define os **blocos lógicos** do sistema: o código que será escrito, cada bloco com regras, dados e ciclo de vida próprios. Bancos de dados, o tópico e o provedor de e-mail são dependências dos blocos, não blocos. Como os blocos serão agrupados para publicação é decidido em Units Generation, e a tecnologia, nas etapas de NFR e infraestrutura. Os atributos das entidades aparecem só por nome; tipos, validações e cardinalidade ficam para Functional Design.

As decisões vêm das respostas Q1 a Q7 de `domain-design-questions.md` (todas na opção A, exceto Q6 na opção B) e estão justificadas em `decisions.md`. Profundidade: Standard. Escopo: `mvp`.

## Catálogo (fonte de verdade)

```yaml
components:
  - name: Acesso
    summary: Contas, senhas, sessão e perfis dos usuários.
    behaviour: >
      Autentica o usuário com login e senha. Na primeira entrada exige a troca da senha inicial
      (mínimo de 8 caracteres [assumption]). Bloqueia a conta por 15 minutos após 5 senhas erradas
      seguidas. Conta desativada pela equipe técnica não entra, com a mesma mensagem de login
      inválido. Encerra a sessão após 15 minutos sem uso e informa quando falta pouco para isso.
      Redefinição de senha por link de uso único válido por 1 hora [assumption], que remove o
      bloqueio e encerra as outras sessões. Responde se um usuário tem o perfil Setor de Cadastro
      ou Backoffice, ou os dois. Não cria contas nem atribui perfis: as contas entram por carga
      externa (FR1.4).
    responsibilities:
      - Autenticar, abrir e encerrar sessões.
      - Aplicar bloqueio, desativação e troca obrigatória de senha.
      - Gerar e validar o link de redefinição de senha.
      - Responder se um perfil pode executar uma ação (a regra por perfil de FR1.2).
    depends_on:
      - component: Notificacoes
        interaction: Pedir o envio do e-mail com o link de redefinição de senha.
        style: async
    dependents:
      - component: Clientes
        interaction: Confere o perfil do usuário antes de cada ação.
      - component: Processos
        interaction: Confere o perfil do usuário antes de cada ação.
      - component: Historico
        interaction: Confere o perfil do usuário antes de consultar o histórico.
      - component: InterfaceComum
        interaction: Login, troca e redefinição de senha, e sessão.
      - component: InterfaceCadastro
        interaction: Identifica o usuário e o perfil nas telas do Setor de Cadastro.
      - component: InterfaceBackoffice
        interaction: Identifica o usuário e o perfil nas telas do Backoffice.
    external_dependencies:
      - name: Banco de dados
        kind: database
        purpose: Guardar contas, tentativas de senha, sessões e links de redefinição.
    entities:
      - name: Usuario
        identifier: idUsuario
        attributes: [login, nome, email, perfis, situacao, senhaTemporaria, tentativasErradas, bloqueadoAte]
      - name: Sessao
        identifier: idSessao
        attributes: [idUsuario, iniciadaEm, ultimaAtividadeEm, encerradaEm]
      - name: TokenRedefinicao
        identifier: idToken
        attributes: [idUsuario, criadoEm, expiraEm, usadoEm]

  - name: Clientes
    summary: O cliente, o CPF único e os dados atuais.
    behaviour: >
      Guarda cada cliente com o CPF único (FR7.6), o Id Cliente que não muda, o status do cliente
      (Novo, Ativo ou Cancelado) e os dados atuais. Valida o CPF (11 dígitos e dígitos
      verificadores) e responde à consulta por CPF: sem cadastro, cadastro já iniciado, ou cliente
      Ativo ou Cancelado sem processo aberto. Aplica os dados novos de um processo aceito, a pedido
      de Processos, e muda o status do cliente. Permite trocar o CPF só enquanto o cliente é Novo
      (FR3.7) e remove o cliente Novo quando o primeiro processo é descartado (FR8.3). Para um
      cliente Novo, os dados atuais ficam vazios até o primeiro aceite; enquanto isso a tela mostra
      os dados do processo em aberto [assumption].
    responsibilities:
      - Ser o único dono do CPF, do Id Cliente, do status do cliente e dos dados atuais.
      - Consultar clientes por CPF.
      - Aplicar dados novos no aceite e mudar o status do cliente.
      - Trocar o CPF de cliente Novo e liberar o CPF no descarte.
    depends_on:
      - component: Acesso
        interaction: Conferir o perfil antes de consultar ou mudar um cliente.
        style: sync
      - component: Historico
        interaction: Registrar o antes e o depois de cada mudança de campo ou de status do cliente.
        style: sync
    dependents:
      - component: Processos
        interaction: Pede a aplicação dos dados novos no aceite, consulta o cliente e o seu status.
      - component: InterfaceComum
        interaction: Consulta de CPF, status e dados cadastrais.
      - component: InterfaceCadastro
        interaction: Consulta de CPF antes de cadastrar e troca do CPF de cliente Novo.
      - component: InterfaceBackoffice
        interaction: Mostra os dados atuais do cliente na análise.
    external_dependencies:
      - name: Banco de dados
        kind: database
        purpose: Guardar clientes e dados atuais.
    entities:
      - name: Cliente
        identifier: idCliente
        attributes: [cpf, nome, email, telefone, dataNascimento, cep, logradouro, numero, complemento, bairro, cidade, uf, status, versao]

  - name: Processos
    summary: Cada processo (novo cadastro, alteração, cancelamento, reabertura) e o seu fluxo.
    behaviour: >
      Guarda cada processo com o tipo, o status (Rascunho, Enviado para Backoffice, Devolvido para
      correção, Aceito e enviado para processamento, Alterações Descartadas), os dados novos
      propostos, o motivo e o motivo da devolução. Aplica as regras de abertura de cada tipo
      (FR7.1 a FR7.5) e permite no máximo um processo aberto por cliente. Controla quem pode editar
      cada status (FR3.6) e registra cada envio com o usuário que o fez, para a separação de funções:
      quem enviou o processo em qualquer vez não aceita nem devolve (FR1.3). Decide o aceite, a
      devolução com motivo obrigatório, o descarte e a decisão simultânea de dois usuários do
      Backoffice (FR5.4). Detecta a edição simultânea pela versão do processo (FR10.1). No aceite,
      pede a Publicacao que publique e só então muda o processo, o cliente e o histórico (ADR-007).
    responsibilities:
      - Ser o único dono do processo, dos seus status, dos dados novos e dos envios.
      - Aplicar o fluxo comum de envio, devolução, aceite e descarte aos quatro tipos.
      - Aplicar a separação de funções com base nos envios registrados.
      - Coordenar o aceite: publicar, aplicar ao cliente e registrar o histórico.
      - Montar a lista do Backoffice e o antes e o depois de um pedido.
    depends_on:
      - component: Acesso
        interaction: Conferir o perfil e identificar o usuário em cada ação.
        style: sync
      - component: Clientes
        interaction: Consultar o cliente, abrir e liberar clientes Novos, e aplicar os dados novos no aceite.
        style: sync
      - component: Historico
        interaction: Registrar mudanças de status, motivos e mensagens.
        style: sync
      - component: Publicacao
        interaction: Publicar o cadastro no tópico antes de confirmar o aceite.
        style: sync
    dependents:
      - component: InterfaceComum
        interaction: Lista de status e consulta de processos.
      - component: InterfaceCadastro
        interaction: Cadastro, rascunho, envio, correção, pedidos e descarte.
      - component: InterfaceBackoffice
        interaction: Fila, análise, devolução e aceite.
    external_dependencies:
      - name: Banco de dados
        kind: database
        purpose: Guardar processos e envios.
    entities:
      - name: Processo
        identifier: idProcesso
        attributes: [tipo, status, dadosNovos, motivo, motivoDevolucao, criadoPor, criadoEm, decididoPor, decididoEm, versao]
        references:
          - entity: Cliente
            owned_by: Clientes
            relationship: cada Processo pertence a um Cliente
      - name: Envio
        identifier: idEnvio
        attributes: [idProcesso, idUsuario, enviadoEm]

  - name: Historico
    summary: Registro de tudo o que muda em cada cadastro.
    behaviour: >
      Guarda, para cada cliente, um registro por mudança de campo ou de status, com o antes e o
      depois, o usuário, a data e a hora e a mensagem ou o motivo quando houver (FR9.4, NFR5).
      O registro nunca é alterado nem apagado, e é mantido mesmo quando o cliente Novo é descartado.
      Os dois perfis consultam o histórico de qualquer cadastro.
    responsibilities:
      - Gravar registros que os blocos Clientes e Processos enviam.
      - Responder à consulta do histórico de um cadastro.
    depends_on:
      - component: Acesso
        interaction: Conferir o perfil antes de consultar o histórico.
        style: sync
    dependents:
      - component: Clientes
        interaction: Grava o antes e o depois das mudanças do cliente.
      - component: Processos
        interaction: Grava mudanças de status, motivos e mensagens.
      - component: InterfaceComum
        interaction: Tela do histórico do cadastro.
    external_dependencies:
      - name: Banco de dados
        kind: database
        purpose: Guardar os registros do histórico.
    entities:
      - name: RegistroHistorico
        identifier: idRegistro
        attributes: [idCliente, idProcesso, tipoRegistro, campo, valorAntes, valorDepois, idUsuario, dataHora, mensagem]
        references:
          - entity: Cliente
            owned_by: Clientes
            relationship: cada registro diz respeito a um Cliente
          - entity: Processo
            owned_by: Processos
            relationship: cada registro pode estar ligado a um Processo
          - entity: Usuario
            owned_by: Acesso
            relationship: cada registro foi feito por um Usuario

  - name: Publicacao
    summary: Envio do cadastro aceito ao tópico.
    behaviour: >
      Monta a mensagem do cadastro aceito (todos os dados no primeiro processo; o histórico do que
      mudou e os novos valores nos demais, indicando cancelamento ou reabertura) com o Id Processo,
      publica no tópico e devolve o resultado a Processos (FR6.1 a FR6.4, FR6.7). Entrega pelo menos
      uma vez: pode haver publicação repetida com o mesmo Id Processo (NFR8). Não publica processo
      pendente, devolvido, desfeito ou descartado (FR6.5). Se a publicação falhar, devolve a falha
      sem mudar nenhum status, registra a tentativa e pede a Notificacoes o alerta à equipe técnica
      em até 1 minuto [assumption], a qualquer hora (NFR7).
    responsibilities:
      - Montar e publicar a mensagem no tópico.
      - Registrar cada tentativa de publicação e o seu resultado.
      - Disparar o alerta de falha.
    depends_on:
      - component: Notificacoes
        interaction: Pedir o alerta de falha na publicação à equipe técnica.
        style: async
    dependents:
      - component: Processos
        interaction: Pede a publicação antes de confirmar o aceite.
    external_dependencies:
      - name: Tópico de publicação
        kind: queue
        purpose: Entregar o cadastro aceito às outras áreas.
      - name: Banco de dados
        kind: database
        purpose: Guardar as tentativas de publicação.
    entities:
      - name: TentativaPublicacao
        identifier: idTentativa
        attributes: [idProcesso, resultado, erro, tentadaEm]
        references:
          - entity: Processo
            owned_by: Processos
            relationship: cada tentativa diz respeito a um Processo

  - name: Notificacoes
    summary: Envio dos dois e-mails do sistema.
    behaviour: >
      Envia o e-mail com o link de redefinição de senha e o alerta de falha na publicação à equipe
      técnica. É a única exceção às notificações que o MVP deixa fora do escopo. Guarda cada pedido
      de envio e tenta de novo se o provedor falhar, para que o alerta chegue em até 1 minuto
      [assumption] também fora do horário comercial.
    responsibilities:
      - Enviar e-mails e registrar o resultado.
      - Repetir o envio quando o provedor de e-mail falha.
    depends_on: []
    dependents:
      - component: Acesso
        interaction: Pede o e-mail de redefinição de senha.
      - component: Publicacao
        interaction: Pede o alerta de falha na publicação.
    external_dependencies:
      - name: Provedor de e-mail
        kind: third-party-api
        purpose: Entregar os e-mails.
      - name: Banco de dados
        kind: database
        purpose: Guardar pedidos de envio e tentativas.
    entities:
      - name: Notificacao
        identifier: idNotificacao
        attributes: [tipo, destinatario, assunto, situacao, tentativas, criadaEm, enviadaEm]

  - name: InterfaceComum
    summary: Telas que os dois perfis usam.
    behaviour: >
      Reúne o login, a troca e a redefinição de senha (S01, S11, S12, S13), a consulta de CPF (S03),
      a lista de status (S02), os dados cadastrais (S05) e o histórico (S06), além do menu, do aviso
      de sessão (D01) e das tabelas ordenáveis. Mostra o menu conforme o perfil; quem tem os dois
      perfis vê os dois e navega entre as duas interfaces. Não guarda dados nem decide regras:
      chama os blocos de negócio e mostra o resultado.
    responsibilities:
      - Telas, menu, mensagens e acessibilidade comuns.
      - Entregar o usuário à interface do seu perfil.
    depends_on:
      - component: Acesso
        interaction: Login, senha e sessão.
        style: sync
      - component: Clientes
        interaction: Consulta de CPF e dados cadastrais.
        style: sync
      - component: Processos
        interaction: Lista de status.
        style: sync
      - component: Historico
        interaction: Tela do histórico.
        style: sync
    dependents:
      - component: InterfaceCadastro
        interaction: Usa o menu, o aviso de sessão e as tabelas comuns.
      - component: InterfaceBackoffice
        interaction: Usa o menu, o aviso de sessão e as tabelas comuns.
    external_dependencies: []
    entities: []

  - name: InterfaceCadastro
    summary: Telas próprias do Setor de Cadastro.
    behaviour: >
      Cadastro do cliente (S04), pedidos de alteração, cancelamento e reabertura (S10), correção de
      processo devolvido, envio ao Backoffice, descarte e os diálogos D02 a D05 do fluxo do Setor
      de Cadastro. Mostra o aviso de dados não salvos e a troca de CPF com confirmação.
    responsibilities:
      - Telas e diálogos do trabalho do Setor de Cadastro.
    depends_on:
      - component: InterfaceComum
        interaction: Menu, aviso de sessão e tabelas.
        style: sync
      - component: Acesso
        interaction: Identificar o usuário e o perfil.
        style: sync
      - component: Clientes
        interaction: Consulta de CPF e troca do CPF de cliente Novo.
        style: sync
      - component: Processos
        interaction: Salvar, enviar, corrigir, pedir e descartar.
        style: sync
    dependents: []
    external_dependencies: []
    entities: []

  - name: InterfaceBackoffice
    summary: Telas próprias do Backoffice.
    behaviour: >
      Lista de processos enviados (S07), análise do processo com o antes e o depois do pedido (S08),
      a janela de devolução ou de aceite (S09) e o aviso de decisão simultânea e de falha na
      publicação. Só leitura nos dados do cliente.
    responsibilities:
      - Telas e diálogos do trabalho do Backoffice.
    depends_on:
      - component: InterfaceComum
        interaction: Menu, aviso de sessão e tabelas.
        style: sync
      - component: Acesso
        interaction: Identificar o usuário e o perfil.
        style: sync
      - component: Clientes
        interaction: Mostrar os dados atuais do cliente.
        style: sync
      - component: Processos
        interaction: Fila, análise, devolução e aceite.
        style: sync
    dependents: []
    external_dependencies: []
    entities: []
```

## Diagrama de componentes

```mermaid
graph TD
  InterfaceCadastro -->|telas do perfil| InterfaceComum
  InterfaceBackoffice -->|telas do perfil| InterfaceComum
  InterfaceCadastro -->|salvar, enviar, pedir| Processos
  InterfaceBackoffice -->|fila, devolver, aceitar| Processos
  InterfaceCadastro -->|consulta de CPF| Clientes
  InterfaceBackoffice -->|dados atuais| Clientes
  InterfaceComum -->|status| Processos
  InterfaceComum -->|CPF e dados| Clientes
  InterfaceComum -->|tela do histórico| Historico
  InterfaceComum -->|login e sessão| Acesso
  InterfaceCadastro -->|usuário e perfil| Acesso
  InterfaceBackoffice -->|usuário e perfil| Acesso
  Processos -->|perfil e usuário| Acesso
  Processos -->|aplicar dados no aceite| Clientes
  Processos -->|registrar mudanças| Historico
  Processos -->|publicar antes de confirmar| Publicacao
  Clientes -->|perfil| Acesso
  Clientes -->|antes e depois| Historico
  Historico -->|perfil| Acesso
  Publicacao -->|alerta de falha| Notificacoes
  Acesso -->|e-mail de redefinição| Notificacoes
```

Texto alternativo: as três interfaces ficam no alto (Cadastro e Backoffice usam a Comum). Elas chamam Processos, Clientes, Historico e Acesso. Processos chama Acesso, Clientes, Historico e Publicacao. Clientes e Historico chamam Acesso (e Clientes chama Historico). Publicacao e Acesso chamam Notificacoes. Nenhuma seta volta para cima, então não há ciclo.

## Resumo dos componentes

| Componente | Propósito | Depende de | Dependentes | Entidades que possui |
|---|---|---|---|---|
| Acesso | Contas, senhas, sessão e perfis | Notificacoes | Clientes, Processos, Historico, InterfaceComum, InterfaceCadastro, InterfaceBackoffice | Usuario, Sessao, TokenRedefinicao |
| Clientes | Cliente, CPF único e dados atuais | Acesso, Historico | Processos, InterfaceComum, InterfaceCadastro, InterfaceBackoffice | Cliente |
| Processos | Processo e seu fluxo (quatro tipos) | Acesso, Clientes, Historico, Publicacao | InterfaceComum, InterfaceCadastro, InterfaceBackoffice | Processo, Envio |
| Historico | Registro do que muda | Acesso | Clientes, Processos, InterfaceComum | RegistroHistorico |
| Publicacao | Envio ao tópico | Notificacoes | Processos | TentativaPublicacao |
| Notificacoes | E-mails do sistema | — | Acesso, Publicacao | Notificacao |
| InterfaceComum | Telas dos dois perfis | Acesso, Clientes, Processos, Historico | InterfaceCadastro, InterfaceBackoffice | — |
| InterfaceCadastro | Telas do Setor de Cadastro | InterfaceComum, Acesso, Clientes, Processos | — | — |
| InterfaceBackoffice | Telas do Backoffice | InterfaceComum, Acesso, Clientes, Processos | — | — |

## Propriedade das entidades

| Entidade | Componente dono | Identificador | Atributos | Referências |
|---|---|---|---|---|
| Usuario | Acesso | idUsuario | login, nome, email, perfis, situacao, senhaTemporaria, tentativasErradas, bloqueadoAte | — |
| Sessao | Acesso | idSessao | idUsuario, iniciadaEm, ultimaAtividadeEm, encerradaEm | Usuario (mesmo componente) |
| TokenRedefinicao | Acesso | idToken | idUsuario, criadoEm, expiraEm, usadoEm | Usuario (mesmo componente) |
| Cliente | Clientes | idCliente | cpf, nome, email, telefone, dataNascimento, cep, logradouro, numero, complemento, bairro, cidade, uf, status, versao | — |
| Processo | Processos | idProcesso | tipo, status, dadosNovos, motivo, motivoDevolucao, criadoPor, criadoEm, decididoPor, decididoEm, versao | Cliente (Clientes) |
| Envio | Processos | idEnvio | idProcesso, idUsuario, enviadoEm | Processo (mesmo componente) |
| RegistroHistorico | Historico | idRegistro | idCliente, idProcesso, tipoRegistro, campo, valorAntes, valorDepois, idUsuario, dataHora, mensagem | Cliente (Clientes), Processo (Processos), Usuario (Acesso) |
| TentativaPublicacao | Publicacao | idTentativa | idProcesso, resultado, erro, tentadaEm | Processo (Processos) |
| Notificacao | Notificacoes | idNotificacao | tipo, destinatario, assunto, situacao, tentativas, criadaEm, enviadaEm | — |

## Dependências externas

| Componente | Dependência | Tipo | Propósito |
|---|---|---|---|
| Acesso | Banco de dados | database | Contas, tentativas, sessões e links de redefinição |
| Clientes | Banco de dados | database | Clientes e dados atuais |
| Processos | Banco de dados | database | Processos e envios |
| Historico | Banco de dados | database | Registros do histórico |
| Publicacao | Tópico de publicação | queue | Entregar o cadastro aceito às outras áreas |
| Publicacao | Banco de dados | database | Tentativas de publicação |
| Notificacoes | Provedor de e-mail | third-party-api | Entregar os e-mails |
| Notificacoes | Banco de dados | database | Pedidos de envio e tentativas |

## Justificativa

| Componente | Por que é um bloco separado |
|---|---|
| Acesso | Concern distinto (identidade e credenciais) e dados próprios (contas, senhas, sessões); muda por motivos de segurança, não de negócio. |
| Clientes | Dona do CPF único e dos dados atuais, que só mudam por um caminho (o aceite); ciclo de vida do cliente (Novo, Ativo, Cancelado) diferente do ciclo do processo. |
| Processos | Concentra o fluxo que muda com mais frequência (status, tipos de pedido, separação de funções); o descarte de um processo não toca o cliente. |
| Historico | Serve a toda mudança (NFR5) e nunca é alterado; ciclo de vida de registro permanente. |
| Publicacao | Fronteira com o tópico, cujo formato muda por pedido das outras áreas, não do fluxo; isola a falha e o alerta (FR6.6). |
| Notificacoes | Fronteira com o provedor de e-mail; reenvio e modelo em um lugar só. |
| InterfaceComum | As telas e o menu usados pelos dois perfis existem em um só lugar. |
| InterfaceCadastro | Muda por pedido do Setor de Cadastro, com ritmo próprio. |
| InterfaceBackoffice | Muda por pedido do Backoffice, com ritmo próprio. |

### Decomposição escolhida e alternativas rejeitadas

- **Escolhida (Q1, opção A):** seis blocos de negócio mais três de interface (Q6 e Q7), nove no total.
- **Alternativa rejeitada:** quatro blocos (Acesso, Cadastro, Publicação, Notificações), por concentrar quase todas as 31 histórias em um só bloco. Reversível: dá para fundir blocos depois.
- **Alternativa rejeitada:** três blocos (Acesso, Cadastro, Integrações), pelo mesmo motivo e por misturar a publicação no tópico com o e-mail.
- **Sem ciclo entre componentes.** Historico e Notificacoes só recebem chamadas (Historico chama só Acesso, para o perfil); Acesso chama só Notificacoes. A direção das chamadas está no diagrama.

## Assumptions & Open Questions

- [assumption] Para um cliente Novo, os dados atuais ficam vazios até o primeiro aceite; os dados de um cadastro em Rascunho ficam em `dadosNovos` do Processo, e a tela de dados cadastrais mostra o processo em aberto. Precisa de confirmação no gate.
- [assumption] A senha tem pelo menos 8 caracteres, o link de redefinição vale 1 hora e o alerta sai em até 1 minuto (valores herdados de `requirements.md` e ainda sem confirmação do dono do produto).
- [assumption] O Historico é gravado na hora pelos blocos Clientes e Processos (ADR-008), sem fila de eventos.
- Pergunta aberta: o formato exato da mensagem do tópico é decidido em Contract Design.
- Pergunta aberta: como agrupar os nove blocos para publicação (um só programa ou vários) é decidido em Units Generation.
- Pergunta aberta: o campo `versao` de Cliente e Processo serve a FR10.1; o desenho exato da checagem fica para Functional Design.

## Sources

- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/domain-design/domain-design-questions.md`: Q1 a Q7 e a confirmação do resumo.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/requirements-analysis/requirements.md`: FR1 a FR10, NFR1, NFR5, NFR7, NFR8.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/user-stories/stories.md`: histórias US1.1 a US10.1.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/refined-mockups/mockups.md`: telas S01 a S13 e diálogos D01 a D05.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/practices-discovery/team-practices.md`: stack não escolhida, práticas do time.
