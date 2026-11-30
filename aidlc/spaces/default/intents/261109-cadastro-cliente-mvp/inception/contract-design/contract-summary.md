# Resumo dos Contratos — Sistema de Cadastro de Novos Clientes (MVP)

Este documento fixa os contratos do sistema: o que cruza cada fronteira, em que formato, e o que acontece quando algo falha. As decisões vêm das respostas Q1 a Q6 de `contract-design-questions.md`. Há duas fronteiras reais, mapeadas a partir do Units Generation:

- **Interface e negócio:** o programa de interfaces chama o programa de negócio, em todas as unidades (Q2 de Units Generation: dois programas publicáveis).
- **Tópico:** o programa de negócio publica o cadastro aceito para as áreas que ficam fora do sistema.

As unidades U1 a U7 não têm contrato entre si, porque estendem os mesmos blocos no mesmo programa. As interfaces entre os blocos dentro do programa de negócio ficam para Functional Design. O e-mail e o banco de dados são dependências, não contratos que o sistema oferece.

## Contratos

| # | Provider Unit | Consumer | Mechanism | Owner |
|---|---|---|---|---|
| C1 | Programa de negócio: U1 (base), estendido por U2 a U7 | Programa de interfaces (InterfaceComum, InterfaceCadastro, InterfaceBackoffice) | HTTP com mensagens JSON, estilo REST (OpenAPI) | Programa de negócio |
| C2 | Programa de negócio: U1 (primeiro cadastro), estendido por U5 (pedidos) | External: áreas que recebem o tópico | Mensagem publicada em tópico, entrega pelo menos uma vez (AsyncAPI) | Programa de negócio |

## C1 — API entre interfaces e negócio

Decisões: Q1 (REST com JSON), Q3 (o programa de negócio é o dono). Cada operação mostra em `x-unidade` as unidades que a entregam ou acrescentam comportamento. Os campos e as regras seguem `requirements.md`; os nomes dos campos seguem as entidades de `components.md`.

Regras gerais da API:

- Toda operação exige sessão, exceto abrir sessão e a redefinição de senha. O mecanismo pelo qual a sessão viaja (cookie ou token) é decidido em NFR Design; o esquema abaixo usa um cookie só como marcador.
- Enquanto `trocaDeSenhaObrigatoria` for verdadeiro (primeiro acesso, FR1.6), só `POST /senhas/troca` e `DELETE /sessoes` são aceitos. As demais operações respondem `403` com `TROCA_DE_SENHA_OBRIGATORIA`.
- `GET /sessoes/atual` não conta como uso: não renova o prazo de 15 minutos de inatividade (FR1.5). Qualquer outra operação renova.
- Em `decisoes`, se o processo já foi decidido, a resposta é `PROCESSO_JA_DECIDIDO`, mesmo que a `versao` também esteja desatualizada. `CONFLITO_DE_VERSAO` vale para as demais operações.
- Um tempo limite do cliente HTTP da interface deve ser maior que os 10 segundos de espera pela publicação (proposta: 15 segundos), para que a interface veja a resposta `504` e não o próprio tempo limite.

```yaml
openapi: 3.0.3
info:
  title: API de negócio do Sistema de Cadastro de Novos Clientes
  version: 1.0.0
  description: >
    Contrato entre o programa de interfaces e o programa de negócio. Cada operação confere o
    perfil do usuário (Acesso) e, quando for o caso, a separação de funções (Processos).
servers:
  - url: /api/v1
security:
  - sessao: []
paths:
  /sessoes:
    post:
      summary: Entrar no sistema (US1.1)
      x-unidade: U1
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: '#/components/schemas/Credenciais' }
      responses:
        '200': { description: 'Sessão aberta; informa se a troca da senha inicial é obrigatória e quais são os perfis', content: { application/json: { schema: { $ref: '#/components/schemas/Sessao' } } } }
        '401': { description: 'CREDENCIAIS_INVALIDAS: credenciais inválidas, conta bloqueada ou desativada (mesma mensagem para as três)', content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } } }
    delete:
      summary: Sair do sistema (US1.1)
      x-unidade: U1
      responses:
        '204': { description: Sessão encerrada }
        '401': { $ref: '#/components/responses/SemSessao' }
  /sessoes/atual:
    get:
      summary: Ver a sessão e quanto falta para ela encerrar; não renova o prazo (US1.3)
      x-unidade: U2
      responses:
        '200': { description: Situação da sessão, content: { application/json: { schema: { $ref: '#/components/schemas/Sessao' } } } }
        '401': { $ref: '#/components/responses/SemSessao' }
  /senhas/troca:
    post:
      summary: Trocar a senha (obrigatória no primeiro acesso) (US1.1)
      x-unidade: U1
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: '#/components/schemas/TrocaDeSenha' }
      responses:
        '204': { description: Senha trocada }
        '400': { $ref: '#/components/responses/Invalido' }
        '401': { $ref: '#/components/responses/SemSessao' }
  /senhas/redefinicao:
    post:
      summary: Pedir o e-mail de redefinição de senha (US1.2)
      x-unidade: U2
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema: { type: object, required: [email], properties: { email: { type: string } } }
      responses:
        '202': { description: 'Aceito. A resposta é sempre a mesma, exista ou não a conta' }
    put:
      summary: Definir a nova senha com o link recebido (US1.2)
      x-unidade: U2
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema: { type: object, required: [token, novaSenha], properties: { token: { type: string }, novaSenha: { type: string } } }
      responses:
        '204': { description: 'Senha redefinida, bloqueio removido e outras sessões encerradas' }
        '400': { $ref: '#/components/responses/Invalido' }
  /clientes:
    get:
      summary: Consultar um CPF (US2.1, US2.2)
      x-unidade: U1
      parameters:
        - { name: cpf, in: query, required: true, schema: { $ref: '#/components/schemas/Cpf' } }
      responses:
        '200': { description: Situação do CPF, content: { application/json: { schema: { $ref: '#/components/schemas/ConsultaCpf' } } } }
        '400': { $ref: '#/components/responses/Invalido' }
        '401': { $ref: '#/components/responses/SemSessao' }
        '403': { $ref: '#/components/responses/SemPermissao' }
  /clientes/{idCliente}:
    get:
      summary: Dados cadastrais e status (US9.1)
      x-unidade: U7
      parameters: [ { $ref: '#/components/parameters/idCliente' } ]
      responses:
        '200': { description: Cliente, content: { application/json: { schema: { $ref: '#/components/schemas/Cliente' } } } }
        '401': { $ref: '#/components/responses/SemSessao' }
        '403': { $ref: '#/components/responses/SemPermissao' }
        '404': { $ref: '#/components/responses/NaoEncontrado' }
  /clientes/{idCliente}/cpf:
    put:
      summary: Trocar o CPF de um cadastro Novo (US3.4); só o Setor de Cadastro
      x-unidade: U3
      parameters: [ { $ref: '#/components/parameters/idCliente' } ]
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              required: [cpf, confirmaDescarte, versao]
              properties:
                cpf: { $ref: '#/components/schemas/Cpf' }
                confirmaDescarte: { type: boolean, description: 'Verdadeiro quando a pessoa aceitou abrir outro processo e descartar o cadastro em edição (FR3.8)' }
                versao: { type: integer, description: 'Versão do Cliente (campo versao de Cliente)' }
      responses:
        '200': { description: 'Resultado da troca. Veja o campo resultado', content: { application/json: { schema: { $ref: '#/components/schemas/TrocaDeCpf' } } } }
        '400': { $ref: '#/components/responses/Invalido' }
        '401': { $ref: '#/components/responses/SemSessao' }
        '403': { $ref: '#/components/responses/SemPermissao' }
        '404': { $ref: '#/components/responses/NaoEncontrado' }
        '409': { description: 'CADASTRO_JA_INICIADO, PROCESSO_EM_ANALISE ou CONFLITO_DE_VERSAO', content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } } }
  /clientes/{idCliente}/historico:
    get:
      summary: Histórico do cadastro (US9.2)
      x-unidade: U6
      parameters: [ { $ref: '#/components/parameters/idCliente' } ]
      responses:
        '200': { description: Registros em ordem de data, content: { application/json: { schema: { type: array, items: { $ref: '#/components/schemas/RegistroHistorico' } } } } }
        '401': { $ref: '#/components/responses/SemSessao' }
        '403': { $ref: '#/components/responses/SemPermissao' }
        '404': { $ref: '#/components/responses/NaoEncontrado' }
  /clientes/{idCliente}/pedidos:
    post:
      summary: Pedir alteração, cancelamento ou reabertura (US7.1 a US7.3); só o Setor de Cadastro
      description: >
        Alteração e reabertura exigem cliente sem processo aberto. Cancelamento também aceita cliente
        com processo em Devolvido para correção: o processo devolvido termina em Alterações Descartadas
        e o novo começa em Rascunho (FR7.2, exceção de FR7.5); a resposta traz o idProcessoDescartado.
        Cliente Novo e cliente com processo em Enviado para Backoffice não aceitam cancelamento.
      x-unidade: U5
      parameters: [ { $ref: '#/components/parameters/idCliente' } ]
      requestBody:
        required: true
        content:
          application/json:
            schema: { type: object, required: [tipo, motivo], properties: { tipo: { type: string, enum: [alteracao, cancelamento, reabertura] }, motivo: { type: string } } }
      responses:
        '201': { description: Processo aberto em Rascunho, content: { application/json: { schema: { $ref: '#/components/schemas/PedidoAberto' } } } }
        '400': { $ref: '#/components/responses/Invalido' }
        '401': { $ref: '#/components/responses/SemSessao' }
        '403': { $ref: '#/components/responses/SemPermissao' }
        '404': { $ref: '#/components/responses/NaoEncontrado' }
        '409': { description: 'PROCESSO_ABERTO (alteração ou reabertura com processo aberto), CLIENTE_NOVO_SEM_PEDIDO (cliente Novo) ou PROCESSO_EM_ANALISE (processo em Enviado para Backoffice)', content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } } }
  /processos:
    post:
      summary: Abrir um novo cadastro (US3.1); só o Setor de Cadastro
      x-unidade: U1
      requestBody:
        required: true
        content:
          application/json:
            schema: { $ref: '#/components/schemas/DadosDoCliente' }
      responses:
        '201': { description: Processo aberto e cliente Novo, content: { application/json: { schema: { $ref: '#/components/schemas/Processo' } } } }
        '400': { $ref: '#/components/responses/Invalido' }
        '401': { $ref: '#/components/responses/SemSessao' }
        '403': { $ref: '#/components/responses/SemPermissao' }
        '409': { description: 'CADASTRO_JA_INICIADO', content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } } }
    get:
      summary: Fila do Backoffice e lista de processos (US4.2, US9.1)
      x-unidade: U1
      parameters:
        - { name: status, in: query, schema: { $ref: '#/components/schemas/StatusDoProcesso' } }
      responses:
        '200': { description: Lista, content: { application/json: { schema: { type: array, items: { $ref: '#/components/schemas/Processo' } } } } }
        '401': { $ref: '#/components/responses/SemSessao' }
        '403': { $ref: '#/components/responses/SemPermissao' }
  /processos/{idProcesso}:
    get:
      summary: Ver um processo, com o antes e o depois do pedido (US4.3)
      x-unidade: U1 (processo), U5 (antes e depois do pedido)
      parameters: [ { $ref: '#/components/parameters/idProcesso' } ]
      responses:
        '200': { description: Processo, content: { application/json: { schema: { $ref: '#/components/schemas/Processo' } } } }
        '401': { $ref: '#/components/responses/SemSessao' }
        '403': { $ref: '#/components/responses/SemPermissao' }
        '404': { $ref: '#/components/responses/NaoEncontrado' }
    put:
      summary: Salvar o rascunho (US3.2); só o Setor de Cadastro, e não existe em Devolvido (FR3.6)
      x-unidade: U3 (salvar), U4 (aviso de edição simultânea, US10.1)
      parameters: [ { $ref: '#/components/parameters/idProcesso' } ]
      requestBody:
        required: true
        content:
          application/json:
            schema: { type: object, required: [dados, versao], properties: { dados: { $ref: '#/components/schemas/DadosDoCliente' }, versao: { type: integer, description: Versão do Processo } } }
      responses:
        '200': { description: Salvo, content: { application/json: { schema: { $ref: '#/components/schemas/Processo' } } } }
        '400': { $ref: '#/components/responses/Invalido' }
        '401': { $ref: '#/components/responses/SemSessao' }
        '403': { $ref: '#/components/responses/SemPermissao' }
        '404': { $ref: '#/components/responses/NaoEncontrado' }
        '409': { description: 'CONFLITO_DE_VERSAO (alguém salvou antes) ou PROCESSO_EM_ANALISE (o processo não está em Rascunho)', content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } } }
    delete:
      summary: Descartar o processo (US8.1, US8.2); só o Setor de Cadastro, em Rascunho ou Devolvido
      x-unidade: U3 (primeiro processo), U5 (pedidos)
      parameters: [ { $ref: '#/components/parameters/idProcesso' } ]
      responses:
        '204': { description: 'Processo em Alterações Descartadas; nada é publicado' }
        '401': { $ref: '#/components/responses/SemSessao' }
        '403': { $ref: '#/components/responses/SemPermissao' }
        '404': { $ref: '#/components/responses/NaoEncontrado' }
        '409': { description: 'PROCESSO_EM_ANALISE (processo em Enviado para Backoffice ou já aceito)', content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } } }
  /processos/{idProcesso}/envios:
    post:
      summary: Enviar ao Backoffice, ou reenviar depois de corrigir (US4.1, US4.4); só o Setor de Cadastro
      x-unidade: U1 (envio), U4 (reenvio de Devolvido e aviso de edição simultânea, US10.1)
      parameters: [ { $ref: '#/components/parameters/idProcesso' } ]
      requestBody:
        required: true
        content:
          application/json:
            schema: { type: object, required: [versao], properties: { dados: { $ref: '#/components/schemas/DadosDoCliente' }, versao: { type: integer, description: Versão do Processo } } }
      responses:
        '200': { description: Enviado, content: { application/json: { schema: { $ref: '#/components/schemas/Processo' } } } }
        '400': { $ref: '#/components/responses/Invalido' }
        '401': { $ref: '#/components/responses/SemSessao' }
        '403': { $ref: '#/components/responses/SemPermissao' }
        '404': { $ref: '#/components/responses/NaoEncontrado' }
        '409': { description: 'CONFLITO_DE_VERSAO ou PROCESSO_EM_ANALISE', content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } } }
  /processos/{idProcesso}/decisoes:
    post:
      summary: Aceitar ou devolver (US5.1, US5.2, US5.3); só o Backoffice
      x-unidade: U1 (aceitar; na U1 a publicação não confirmada devolve 503 no mesmo esquema Erro, com o limite de 10 s), U7 (distinção entre 503 e 504 e a marca de publicação incerta, US6.3), U4 (devolver, separação de funções, decisão simultânea)
      parameters: [ { $ref: '#/components/parameters/idProcesso' } ]
      requestBody:
        required: true
        content:
          application/json:
            schema: { type: object, required: [decisao, versao], properties: { decisao: { type: string, enum: [aceitar, devolver] }, motivo: { type: string, description: Obrigatório ao devolver }, versao: { type: integer, description: Versão do Processo } } }
      responses:
        '200': { description: 'Decisão aplicada; ao aceitar, a publicação foi feita', content: { application/json: { schema: { $ref: '#/components/schemas/Processo' } } } }
        '400': { description: 'MOTIVO_OBRIGATORIO (devolver sem motivo) ou CAMPO_INVALIDO', content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } } }
        '401': { $ref: '#/components/responses/SemSessao' }
        '403': { description: 'SEM_PERMISSAO (perfil sem permissão) ou SEPARACAO_DE_FUNCOES (o usuário enviou o processo em alguma vez, US1.5)', content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } } }
        '404': { $ref: '#/components/responses/NaoEncontrado' }
        '409': { description: 'PROCESSO_JA_DECIDIDO (outro usuário decidiu antes, US5.3), CONFLITO_DE_VERSAO ou PUBLICACAO_PENDENTE (ao devolver, depois de uma publicação incerta)', content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } } }
        '503': { description: 'PUBLICACAO_FALHOU: o tópico recusou ou não respondeu; a mensagem não foi entregue; nenhum status mudou (US6.3)', content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } } }
        '504': { description: 'PUBLICACAO_INCERTA: passou de 10 s e não se sabe se a mensagem foi entregue; nenhum status mudou, e a única decisão permitida em seguida é aceitar de novo', content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } } }
components:
  securitySchemes:
    sessao:
      type: apiKey
      in: cookie
      name: sessao
      description: Marcador. O mecanismo final (cookie ou token) é decidido em NFR Design.
  parameters:
    idCliente: { name: idCliente, in: path, required: true, schema: { type: string } }
    idProcesso: { name: idProcesso, in: path, required: true, schema: { type: string } }
  responses:
    SemSessao: { description: 'SEM_SESSAO: sem sessão válida ou sessão encerrada; a interface leva ao login', content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } } }
    SemPermissao: { description: 'SEM_PERMISSAO ou TROCA_DE_SENHA_OBRIGATORIA: o perfil não tem a ação, ou a troca da senha inicial está pendente', content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } } }
    Invalido: { description: 'Campo inválido, com a lista dos campos e a mensagem de cada um', content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } } }
    NaoEncontrado: { description: 'NAO_ENCONTRADO', content: { application/json: { schema: { $ref: '#/components/schemas/Erro' } } } }
  schemas:
    Cpf:
      type: string
      pattern: '^[0-9]{11}$'
      description: 11 dígitos, sem pontuação; a interface remove a pontuação antes de enviar. Dígitos verificadores inválidos dão CPF_INVALIDO.
    StatusDoProcesso:
      type: string
      enum: [rascunho, enviadoParaBackoffice, devolvidoParaCorrecao, aceitoEnviadoParaProcessamento, alteracoesDescartadas]
    Credenciais:
      type: object
      required: [login, senha]
      properties: { login: { type: string }, senha: { type: string } }
    TrocaDeSenha:
      type: object
      required: [senhaAtual, novaSenha]
      properties: { senhaAtual: { type: string }, novaSenha: { type: string } }
    Sessao:
      type: object
      properties:
        idUsuario: { type: string }
        perfis: { type: array, items: { type: string, enum: [setorDeCadastro, backoffice] } }
        trocaDeSenhaObrigatoria: { type: boolean }
        segundosParaEncerrar: { type: integer }
    Endereco:
      type: object
      properties: { cep: { type: string }, logradouro: { type: string }, numero: { type: string }, complemento: { type: string }, bairro: { type: string }, cidade: { type: string }, uf: { type: string } }
    DadosDoCliente:
      type: object
      required: [nome, cpf]
      properties:
        nome: { type: string }
        cpf: { $ref: '#/components/schemas/Cpf' }
        email: { type: string }
        telefone: { type: string }
        dataNascimento: { type: string, format: date }
        endereco: { $ref: '#/components/schemas/Endereco' }
    Cliente:
      type: object
      properties:
        idCliente: { type: string }
        status: { type: string, enum: [novo, ativo, cancelado] }
        dados: { $ref: '#/components/schemas/DadosDoCliente' }
        versao: { type: integer }
    Processo:
      type: object
      properties:
        idProcesso: { type: string }
        idCliente: { type: string }
        tipo: { type: string, enum: [novoCadastro, alteracao, cancelamento, reabertura] }
        status: { $ref: '#/components/schemas/StatusDoProcesso' }
        dadosNovos: { $ref: '#/components/schemas/DadosDoCliente' }
        mudancas: { type: array, items: { $ref: '#/components/schemas/Mudanca' } }
        motivo: { type: string }
        motivoDevolucao: { type: string }
        versao: { type: integer }
    PedidoAberto:
      type: object
      properties:
        processo: { $ref: '#/components/schemas/Processo' }
        idProcessoDescartado: { type: string, description: Presente só no cancelamento de cliente com processo Devolvido (FR7.2) }
    Mudanca:
      type: object
      properties: { campo: { type: string }, valorAntes: { type: string }, valorDepois: { type: string } }
    ConsultaCpf:
      type: object
      properties:
        situacao: { type: string, enum: [semCadastro, cadastroJaIniciado, ativoSemProcessoAberto, canceladoSemProcessoAberto] }
        idCliente: { type: string }
        statusDoCliente: { type: string }
        statusDoProcesso: { type: string }
        acoesOferecidas: { type: array, items: { type: string, enum: [pedirAlteracao, pedirCancelamento, pedirReabertura] } }
    TrocaDeCpf:
      type: object
      required: [resultado]
      properties:
        resultado: { type: string, enum: [cpfTrocado, perguntaAbrirPedido, recusado], description: 'cpfTrocado: o CPF novo vale. perguntaAbrirPedido: o CPF novo tem cliente Ativo ou Cancelado, e a interface pergunta se abre o pedido (FR3.7). recusado: cadastro já iniciado ou o usuário recusou, e o CPF anterior continua.' }
        consulta: { $ref: '#/components/schemas/ConsultaCpf' }
    RegistroHistorico:
      type: object
      properties: { idRegistro: { type: string }, tipoRegistro: { type: string }, campo: { type: string }, valorAntes: { type: string }, valorDepois: { type: string }, idUsuario: { type: string }, dataHora: { type: string, format: date-time }, mensagem: { type: string } }
    Erro:
      type: object
      required: [codigo, mensagem]
      properties:
        codigo:
          type: string
          enum: [CREDENCIAIS_INVALIDAS, SEM_SESSAO, TROCA_DE_SENHA_OBRIGATORIA, SENHA_FORA_DA_REGRA, LINK_INVALIDO, SEM_PERMISSAO, SEPARACAO_DE_FUNCOES, CAMPO_INVALIDO, CPF_INVALIDO, MOTIVO_OBRIGATORIO, CADASTRO_JA_INICIADO, PROCESSO_ABERTO, CLIENTE_NOVO_SEM_PEDIDO, PROCESSO_EM_ANALISE, CONFLITO_DE_VERSAO, PROCESSO_JA_DECIDIDO, PUBLICACAO_PENDENTE, PUBLICACAO_FALHOU, PUBLICACAO_INCERTA, NAO_ENCONTRADO]
        mensagem: { type: string }
        campos: { type: array, items: { type: object, properties: { campo: { type: string }, mensagem: { type: string } } } }
```

## C2 — Mensagem publicada no tópico

Decisões: Q3 (o programa de negócio é o dono), Q4 (sem formato prévio; definido aqui), Q5 (dados completos mais a lista do que mudou), Q6 (número de versão). A tecnologia do tópico e o nome real do canal são decididos em NFR Design e Infrastructure Design; o nome abaixo é provisório.

Regra de leitura para quem consome: a mensagem com um `idProcesso` é a decisão do sistema de que aquele processo foi aceito. Depois de uma publicação incerta (`504`, passou de 10 segundos), o sistema só permite aceitar de novo aquele processo, e nunca devolvê-lo; assim, uma mensagem que tenha chegado ao tópico continua verdadeira. Esta regra é uma suposição da especificação e precisa de confirmação (ver as perguntas em aberto).

```yaml
asyncapi: 2.6.0
info:
  title: Cadastro de clientes publicado
  version: 1.0.0
  description: >
    Uma mensagem por aceite de processo. Entrega pelo menos uma vez: a mesma mensagem pode chegar
    mais de uma vez, com o mesmo idProcesso, e quem consome ignora a repetição (FR6.7, NFR8).
    Nada é publicado para processo pendente, devolvido, desfeito ou descartado (FR6.5).
channels:
  cadastro.clientes.publicados:
    description: Canal provisório; o nome, a tecnologia, a autenticação e a criptografia do tópico ficam para NFR Design.
    publish:
      operationId: publicarCadastroAceito
      message:
        name: CadastroAceito
        contentType: application/json
        payload:
          type: object
          required: [versaoDaMensagem, idProcesso, tipo, publicadoEm, cliente]
          properties:
            versaoDaMensagem:
              type: integer
              description: 1 neste contrato. Campo opcional novo não muda a versão; mudar ou remover campo cria a versão 2.
            idProcesso:
              type: string
              description: Identificador do processo aceito. Quem consome ignora uma mensagem repetida com o mesmo idProcesso.
            tipo:
              type: string
              enum: [novoCadastro, alteracao, cancelamento, reabertura]
            publicadoEm:
              type: string
              format: date-time
              description: Data e hora da publicação.
            cliente:
              type: object
              description: Dados completos do cliente após o aceite (Q5, opção A).
              required: [idCliente, cpf, nome, status]
              properties:
                idCliente: { type: string }
                cpf: { type: string, pattern: '^[0-9]{11}$' }
                nome: { type: string }
                email: { type: string }
                telefone: { type: string }
                dataNascimento: { type: string, format: date }
                endereco:
                  type: object
                  properties: { cep: { type: string }, logradouro: { type: string }, numero: { type: string }, complemento: { type: string }, bairro: { type: string }, cidade: { type: string }, uf: { type: string } }
                status:
                  type: string
                  enum: [ativo, cancelado]
                  description: Status do cliente depois do aceite.
            mudancas:
              type: array
              description: Presente nos pedidos (alteracao, cancelamento, reabertura); ausente em novoCadastro.
              items:
                type: object
                properties: { campo: { type: string }, valorAntes: { type: string }, valorDepois: { type: string } }
            motivo:
              type: string
              description: Motivo do pedido, quando houver.
```

## Falhas, tempos e repetições

| Fronteira | Situação | Comportamento |
|---|---|---|
| C1 | Sem sessão válida | `401` `SEM_SESSAO`; a interface leva ao login. |
| C1 | Primeiro acesso com a troca de senha pendente | `403` `TROCA_DE_SENHA_OBRIGATORIA` em tudo, exceto trocar a senha e sair. |
| C1 | Perfil sem permissão | `403` `SEM_PERMISSAO`; a ação não é aplicada. |
| C1 | Usuário que enviou o processo tenta aceitar ou devolver | `403` `SEPARACAO_DE_FUNCOES`. |
| C1 | Dois usuários salvam ou reenviam ao mesmo tempo | `409` `CONFLITO_DE_VERSAO`; nada é sobrescrito. |
| C1 | Dois usuários do Backoffice decidem o mesmo processo | `409` `PROCESSO_JA_DECIDIDO` para o segundo, mesmo que a versão também esteja desatualizada. |
| C1 | Campo inválido, motivo que falta ou CPF inválido | `400` com a lista de campos e a mensagem de cada um. |
| C1 | Consulta, salvar ou abrir a tela de status | Até 2 segundos em 95% das ações, dentro do volume de NFR1 (NFR3). |
| C2 | Publicação recusada ou sem resposta (o tópico falhou) | Nenhum status muda; `503` `PUBLICACAO_FALHOU` ao aceite; a mensagem não foi entregue; alerta por e-mail à equipe técnica em até 1 minuto [assumption]; o Backoffice aceita de novo. |
| C2 | Publicação passa de 10 segundos (proposta de Q2) | Nenhum status muda; `504` `PUBLICACAO_INCERTA`; **não se sabe se a mensagem foi entregue**; alerta à equipe técnica; o processo só pode ser aceito de novo (devolver dá `409` `PUBLICACAO_PENDENTE`). Sem repetição automática. |
| C2 | Publicação feita e o sistema falha antes de gravar | O novo aceite publica de novo; a mensagem repetida leva o mesmo `idProcesso` (FR6.7). |

## Regras de propriedade e mudança

- O programa de negócio é dono de C1 e de C2 (Q3, opção A) e guarda as duas especificações junto do seu código.
- Mudança que só acrescenta um campo opcional é segura: quem consome ignora campos que não conhece. Em C2, isso não muda `versaoDaMensagem`. Acrescentar um código novo de erro em C1 também só acrescenta, e a interface trata um código desconhecido como erro genérico.
- Mudança que quebra (remover ou renomear um campo, mudar o tipo ou o sentido de um campo, exigir um campo novo) é combinada antes com quem consome: com a interface em C1, e com as áreas em C2. Em C2 ela cria `versaoDaMensagem` 2, e as duas versões podem coexistir durante a transição, sem prazo definido.
- A interface e as áreas não alteram as especificações; pedem a mudança ao dono.

## Perguntas em aberto

| Contrato | Pergunta | Bloqueia |
|---|---|---|
| C2 | Quem são as áreas que recebem o tópico e quem fala por elas para combinar o formato antes de construir? | U1 (a publicação) |
| C2 | Depois de uma publicação incerta (`504`), a regra "só aceitar de novo, nunca devolver" é aceita? Ela exige que o processo guarde essa marca, e é uma suposição desta especificação. A alternativa é aceitar o risco de as áreas receberem um aceite de processo que depois foi devolvido, com dono e prazo para tratar. Com a divisão da U1, a marca nasce na U7 e a devolução com `PUBLICACAO_PENDENTE` é da U4, mas U4 não depende de U7 no grafo (ressalva R-11 de Units Generation, aceita como risco): decidir em Functional Design se a marca fica na U1 ou se entra a aresta U4 para U7. | U1, U4 e U7 |
| C2 | A ordem das mensagens de um mesmo cliente é garantida? Duas mensagens seguidas (por exemplo, um novo cadastro e logo uma alteração) podem chegar fora de ordem, e `idProcesso` só evita repetição, não ordena. | U5 |
| C2 | Os dados pessoais seguem sem máscara no tópico (NFR6, LGPD adiada). Alguma área consumidora exige máscara ou restringe campos? | U1 |
| C2 | Quem pode assinar o tópico, como se autentica e se o canal é criptografado? Decidido em NFR Design, junto com a análise da LGPD. | U1 |
| C1 | Como o programa de interfaces se identifica perante o de negócio (cookie de sessão, token)? Decidido em NFR Design, junto com a segurança. | U1 |
| C1 | Os 10 segundos de Q2 e os 15 segundos do cliente HTTP vêm de propostas minhas. Qual é o tempo que o Backoffice aceita esperar? | U1 |
| C1 | Quem decide a reserva do processo antes de publicar (achado R-01 do Domain Design)? Muda o que `decisoes` devolve em decisão simultânea. | U4 |

## Assumptions & Open Questions

- [assumption] O tempo de espera de 10 segundos (Q2) e o limite de 15 segundos do cliente HTTP são propostas minhas, sem base nos requisitos; precisam de confirmação.
- [assumption] Depois de uma publicação incerta, o processo só pode ser aceito de novo, nunca devolvido, para as mensagens do tópico continuarem verdadeiras. É uma suposição desta especificação, não está nos requisitos nem em ADR-007.
- [assumption] O nome do canal `cadastro.clientes.publicados` e os nomes de caminhos e campos são provisórios; os campos seguem `components.md`, e o desenho final fica para Functional Design.
- [assumption] A versão da API é `v1` no caminho e a mensagem tem `versaoDaMensagem` 1; a regra de quebra segue Q6, opção A.
- [assumption] A resposta a `POST /senhas/redefinicao` é sempre a mesma, exista ou não a conta, para não revelar quais e-mails existem; isso vem de uma boa prática, não dos requisitos.
- [assumption] O CPF trafega só com os 11 dígitos, sem pontuação; a interface remove a pontuação antes de enviar.
- Pergunta aberta: os contratos entre os blocos dentro do programa de negócio (por exemplo, Processos chamando Clientes) ficam para Functional Design.
- Pergunta aberta: a tabela "Perguntas em aberto" acima lista o que bloqueia cada unidade.

## Sources

- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/contract-design/contract-design-questions.md`: Q1 a Q6.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/units-generation/unit-of-work.md`: unidades e programas.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/units-generation/unit-of-work-dependency.md`: pontos de integração.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/domain-design/components.md`: entidades e atributos.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/domain-design/decisions.md`: ADR-007 e ADR-008.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/requirements-analysis/requirements.md`: FR1.5 a FR1.7, FR2, FR3, FR4, FR5, FR6, FR7, FR10, NFR3, NFR6, NFR7, NFR8.
- `aidlc/spaces/default/knowledge/documents/PRD.md`: seção 10 (tópico).
