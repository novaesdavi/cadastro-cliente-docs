# Modelo de Entidades — u1-fatia-fina

Dados que a fatia fina grava. Parte de `unit-of-work.md` (U1), `components.md` (blocos e donos), `requirements.md` e `contract-summary.md`. Os tipos são lógicos, sem escolha de tecnologia. `TokenRedefinicao` e `Notificacao` chegam na U2.

## Fonte de verdade

```yaml
entities:
  - name: Usuario
    owner: Acesso
    description: Conta de um colaborador, carregada pela equipe técnica fora do sistema.
    attributes:
      - { name: idUsuario, type: identificador, required: true, unique: true }
      - { name: login, type: texto, required: true, unique: true, constraints: "comparado sem diferenciar maiúsculas e sem espaços nas pontas [assumption]" }
      - { name: nome, type: texto, required: true }
      - { name: email, type: texto, required: true }
      - { name: perfis, type: lista, required: true, allowed: [setorDeCadastro, backoffice], min: 1, max: 2 }
      - { name: situacao, type: enumeração, required: true, allowed: [ativa, desativada] }
      - { name: senhaProtegida, type: texto, required: true, constraints: "forma irreversível; a senha nunca é guardada nem registrada em claro" }
      - { name: senhaTemporaria, type: booleano, required: true, default: true }
      - { name: tentativasErradas, type: inteiro, required: true, default: 0, min: 0 }
      - { name: bloqueadoAte, type: instante, required: false }
    constraints:
      - Nenhuma função do sistema cria contas nem altera perfis ou situação.
    relationships: []

  - name: ControleDeTentativas
    owner: Acesso
    description: Contagem de erros para um login que não existe, para o bloqueio não revelar quais logins existem.
    attributes:
      - { name: loginInformado, type: texto, required: true, unique: true, constraints: "normalizado como Usuario.login: sem diferenciar maiúsculas e sem espaços nas pontas [assumption]" }
      - { name: tentativasErradas, type: inteiro, required: true, default: 0 }
      - { name: bloqueadoAte, type: instante, required: false }
    constraints: []
    relationships: []

  - name: Sessao
    owner: Acesso
    description: Sessão aberta por um usuário.
    attributes:
      - { name: idSessao, type: identificador, required: true, unique: true, constraints: "não adivinhável" }
      - { name: idUsuario, type: identificador, required: true, references: Usuario }
      - { name: iniciadaEm, type: instante, required: true }
      - { name: ultimaAtividadeEm, type: instante, required: true }
      - { name: encerradaEm, type: instante, required: false }
    constraints:
      - Válida só sem encerradaEm e com menos de 15 minutos desde ultimaAtividadeEm.
    relationships:
      - { to: Usuario, cardinality: "N:1", direction: "Sessao pertence a Usuario" }

  - name: ConsultaRealizada
    owner: Clientes
    description: Registro de que um CPF válido foi consultado em uma sessão.
    attributes:
      - { name: idSessao, type: identificador, required: true, references: Sessao }
      - { name: cpf, type: texto, required: true, constraints: "11 dígitos" }
      - { name: consultadoEm, type: instante, required: true }
    constraints:
      - Uma por par idSessao e cpf; uma nova consulta atualiza consultadoEm.
      - Deixa de valer quando a sessão encerra.
    relationships:
      - { to: Sessao, cardinality: "N:1", direction: "ConsultaRealizada pertence a Sessao" }

  - name: Cliente
    owner: Clientes
    description: Cliente identificado por um CPF único. Os dados atuais ficam vazios enquanto o cliente é Novo.
    attributes:
      - { name: idCliente, type: identificador, required: true, unique: true, constraints: "nunca muda" }
      - { name: cpf, type: texto, required: true, unique: true, constraints: "11 dígitos, sem pontuação" }
      - { name: status, type: enumeração, required: true, allowed: [novo, ativo, cancelado], default: novo }
      - { name: nome, type: texto, required: false, max: 150 }
      - { name: email, type: texto, required: false, max: 254 }
      - { name: telefone, type: texto, required: false, constraints: "só dígitos, 10 ou 11" }
      - { name: dataNascimento, type: data, required: false }
      - { name: cep, type: texto, required: false, constraints: "8 dígitos" }
      - { name: logradouro, type: texto, required: false, max: 150 }
      - { name: numero, type: texto, required: false, max: 20 }
      - { name: complemento, type: texto, required: false, max: 100 }
      - { name: bairro, type: texto, required: false, max: 100 }
      - { name: cidade, type: texto, required: false, max: 100 }
      - { name: uf, type: enumeração, required: false, allowed: [AC, AL, AP, AM, BA, CE, DF, ES, GO, MA, MT, MS, MG, PA, PB, PR, PE, PI, RJ, RN, RS, RO, RR, SC, SP, SE, TO] }
      - { name: versao, type: inteiro, required: true, default: 1 }
    constraints:
      - Em cliente ativo, nome é obrigatório.
      - Os dados atuais só mudam pelo aceite de um processo.
    relationships: []

  - name: Processo
    owner: Processos
    description: Pedido que passa pelo Backoffice. Na U1 só existe o tipo novoCadastro.
    attributes:
      - { name: idProcesso, type: identificador, required: true, unique: true, constraints: "número único no sistema inteiro, nunca reutilizado; vai na mensagem do tópico; pode haver saltos na sequência [assumption]" }
      - { name: idCliente, type: identificador, required: true, references: Cliente }
      - { name: tipo, type: enumeração, required: true, allowed: [novoCadastro, alteracao, cancelamento, reabertura] }
      - { name: status, type: enumeração, required: true, allowed: [rascunho, enviadoParaBackoffice, devolvidoParaCorrecao, aceitoEnviadoParaProcessamento, alteracoesDescartadas] }
      - { name: dadosNovos, type: "grupo de dados do cadastro", required: true, constraints: "os campos cpf, nome, email, telefone, dataNascimento, cep, logradouro, numero, complemento, bairro, cidade e uf de Cliente (status e versao ficam de fora), com nome e cpf obrigatórios" }
      - { name: motivo, type: texto, required: false }
      - { name: motivoDevolucao, type: texto, required: false }
      - { name: publicacaoIncerta, type: booleano, required: true, default: false, constraints: "verdadeiro desde antes da primeira tentativa de publicar até o aceite concluído; mudar a marca não muda versao; processo aceito nunca tem a marca (BR5.1)" }
      - { name: criadoPor, type: identificador, required: true, references: Usuario }
      - { name: criadoEm, type: instante, required: true }
      - { name: decididoPor, type: identificador, required: false, references: Usuario }
      - { name: decididoEm, type: instante, required: false }
      - { name: versao, type: inteiro, required: true, default: 1 }
    constraints:
      - No máximo um processo aberto (rascunho, enviadoParaBackoffice ou devolvidoParaCorrecao) por cliente.
      - dadosNovos.cpf é igual a Cliente.cpf; Cliente é o dono do CPF.
    relationships:
      - { to: Cliente, cardinality: "N:1", direction: "Processo pertence a Cliente" }

  - name: Envio
    owner: Processos
    description: Cada envio de um processo ao Backoffice.
    attributes:
      - { name: idEnvio, type: identificador, required: true, unique: true }
      - { name: idProcesso, type: identificador, required: true, references: Processo }
      - { name: idUsuario, type: identificador, required: true, references: Usuario }
      - { name: enviadoEm, type: instante, required: true }
    constraints:
      - Nunca é alterado nem apagado.
    relationships:
      - { to: Processo, cardinality: "N:1", direction: "Envio pertence a Processo" }

  - name: RegistroHistorico
    owner: Historico
    description: Uma mudança de campo ou de status de um cadastro.
    attributes:
      - { name: idRegistro, type: identificador, required: true, unique: true }
      - { name: idCliente, type: identificador, required: true, references: Cliente }
      - { name: cpfDoCliente, type: texto, required: true, constraints: "cópia no momento do registro, para achar o histórico mesmo sem o cliente [assumption]" }
      - { name: idProcesso, type: identificador, required: false, references: Processo }
      - { name: tipoRegistro, type: enumeração, required: true, allowed: [statusDoCliente, statusDoProcesso, campoProposto, campoAtual] }
      - { name: campo, type: texto, required: true, constraints: "`status` nos registros de status; nos demais, o nome do atributo de dadosNovos (cpf incluído), como em BR6.6" }
      - { name: valorAntes, type: texto, required: false }
      - { name: valorDepois, type: texto, required: false }
      - { name: idUsuario, type: identificador, required: true, references: Usuario }
      - { name: dataHora, type: instante, required: true }
      - { name: mensagem, type: texto, required: false }
    constraints:
      - Só se acrescenta; nunca é alterado nem apagado.
    relationships:
      - { to: Cliente, cardinality: "N:1", direction: "registro diz respeito a Cliente" }
      - { to: Processo, cardinality: "N:0..1", direction: "registro pode estar ligado a Processo" }

  - name: TentativaPublicacao
    owner: Publicacao
    description: Cada tentativa de publicar um processo no tópico.
    attributes:
      - { name: idTentativa, type: identificador, required: true, unique: true }
      - { name: idProcesso, type: identificador, required: true, references: Processo }
      - { name: resultado, type: enumeração, required: true, allowed: [confirmada, naoConfirmada] }
      - { name: erro, type: texto, required: false, constraints: "sem CPF nem outros dados do cliente" }
      - { name: tentadaEm, type: instante, required: true }
    constraints:
      - Gravada à parte da gravação do aceite, para continuar existindo se o aceite não for concluído.
    relationships:
      - { to: Processo, cardinality: "N:1", direction: "tentativa diz respeito a Processo" }
```

## Resumo

| Entidade | Bloco dono | Para que serve |
|---|---|---|
| Usuario | Acesso | Conta, senha protegida, perfis e bloqueio |
| ControleDeTentativas | Acesso | Bloqueio de logins que não existem |
| Sessao | Acesso | Sessão com limite de 15 minutos sem uso |
| ConsultaRealizada | Clientes | Prova de que o CPF foi consultado antes do cadastro |
| Cliente | Clientes | CPF único, status e dados atuais |
| Processo | Processos | Fluxo, dados propostos e marca de publicação incerta |
| Envio | Processos | Quem enviou e quando |
| RegistroHistorico | Historico | Antes e depois de cada mudança |
| TentativaPublicacao | Publicacao | Resultado de cada publicação |

Os instantes são guardados com fuso. Os atributos `senhaProtegida`, `publicacaoIncerta` e `cpfDoCliente` e as entidades `ControleDeTentativas` e `ConsultaRealizada` não estavam em `components.md`; foram acrescentados por este desenho.
