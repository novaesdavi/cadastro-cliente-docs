# Diagramas curados

Este arquivo alimenta as páginas C4, Sequência e Estados do site (`index.html`). Cada seção começa com um prefixo que o site reconhece: `## C4 — `, `## Sequência — ` e `## Estado — `. Edite aqui e rode `node aidlc/spaces/default/knowledge/aidlc-site/generate.mjs` (ou conclua a próxima etapa, que roda o hook). O diagrama de componentes (C4 nível 3) não está aqui: o site o gera a partir do catálogo YAML de `components.md`.

Origem: Domain Design (`components.md`, ADR-001 a ADR-008), Units Generation, Contract Design (C1 e C2) e requisitos FR1 a FR10. Os diagramas de sequência e de estado são desenhos de trabalho; Functional Design os detalha e deve atualizá-los.

## C4 — Contexto

Nível 1: quem usa o sistema e com quem ele conversa.

```mermaid
flowchart LR
  cad(["Setor de Cadastro<br/>pessoa"])
  bo(["Backoffice<br/>pessoa"])
  tec(["Equipe técnica<br/>pessoa"])
  sis["Sistema de Cadastro de Novos Clientes<br/>cadastra, envia, decide e publica"]
  areas["Áreas que recebem o tópico<br/>sistemas externos"]
  mail["Provedor de e-mail<br/>sistema externo"]
  cad -->|"cadastra e envia clientes"| sis
  bo -->|"analisa, aceita ou devolve"| sis
  tec -->|"carrega contas e recebe alertas"| sis
  sis -->|"publica o cadastro aceito (C2)"| areas
  sis -->|"redefinição de senha e alerta"| mail
  mail -.->|"e-mail"| tec
```

## C4 — Contêineres

Nível 2: os dois programas publicáveis (decisão Q2 de Units Generation) e o que eles usam.

```mermaid
flowchart LR
  cad(["Setor de Cadastro"])
  bo(["Backoffice"])
  subgraph sistema["Sistema de Cadastro de Novos Clientes"]
    ui["Programa de interfaces<br/>InterfaceComum, InterfaceCadastro, InterfaceBackoffice"]
    neg["Programa de negócio<br/>Acesso, Clientes, Processos, Historico, Publicacao, Notificacoes"]
    db[("Banco de dados<br/>contas, clientes, processos, histórico")]
  end
  topico[["Tópico de publicação<br/>externo"]]
  mail["Provedor de e-mail<br/>externo"]
  cad --> ui
  bo --> ui
  ui -->|"C1: HTTP e JSON (REST)"| neg
  neg --> db
  neg -->|"C2: mensagem CadastroAceito v1"| topico
  neg -->|"e-mail"| mail
```

## Sequência — Entrar no sistema e trocar a senha inicial

US1.1, FR1.1 e FR1.6. Unidade U1.

```mermaid
sequenceDiagram
  actor U as Usuário
  participant I as Interface
  participant N as Negócio (Acesso)
  U->>I: informa login e senha
  I->>N: POST /sessoes
  alt credenciais inválidas, conta bloqueada ou desativada
    N-->>I: 401 CREDENCIAIS_INVALIDAS (mesma mensagem)
    I-->>U: mostra a mensagem de login inválido
  else primeiro acesso
    N-->>I: 200 Sessao (trocaDeSenhaObrigatoria = true)
    I-->>U: pede a nova senha
    U->>I: nova senha
    I->>N: POST /senhas/troca
    N-->>I: 204
    I-->>U: entra no sistema
  else acesso normal
    N-->>I: 200 Sessao (perfis)
    I-->>U: abre o menu do perfil
  end
```

## Sequência — Cadastrar, enviar, aceitar e publicar

Caminho feliz da fatia fina (U1): US2.1, US3.1, US4.1, US4.2, US5.2 e US6.1. Mostra a ordem de ADR-007: publicar antes de gravar o aceite.

```mermaid
sequenceDiagram
  actor C as Setor de Cadastro
  actor B as Backoffice
  participant I as Interface
  participant P as Processos
  participant K as Clientes
  participant H as Historico
  participant T as Publicacao
  participant X as Tópico
  C->>I: consulta o CPF
  I->>K: GET /clientes?cpf=
  K-->>I: semCadastro
  C->>I: preenche o cadastro e envia
  I->>P: POST /processos e POST /envios
  P->>K: abre cliente Novo
  P->>H: registra o envio
  P-->>I: processo em Enviado para Backoffice
  B->>I: abre a fila e aceita
  I->>P: POST /processos/{id}/decisoes (aceitar)
  P->>P: confere perfil e separação de funções
  P->>T: publicar CadastroAceito (idProcesso)
  T->>X: mensagem v1
  X-->>T: confirmada
  T-->>P: publicada
  P->>K: aplica dados novos, cliente Ativo
  P->>H: registra o aceite
  P-->>I: 200 Aceito e enviado para processamento
```

## Sequência — Aceite com falha ou resultado incerto na publicação

US6.3 e US6.4. Mostra a regra de ADR-007 e os achados abertos de Contract Design (publicação incerta, 503 e 504).

```mermaid
sequenceDiagram
  actor B as Backoffice
  participant I as Interface
  participant P as Processos
  participant T as Publicacao
  participant X as Tópico
  participant M as Notificacoes
  actor E as Equipe técnica
  B->>I: aceita o processo
  I->>P: POST /decisoes (aceitar)
  P->>T: publicar
  T->>X: mensagem
  alt tópico recusa ou não conecta
    X -->> T: falha (sem confirmação)
    T ->> M: alerta de falha (assíncrono)
    M ->> E: e-mail em até 1 minuto
    T-->>P: falhou
    P-->>I: 503 PUBLICACAO_FALHOU (nenhum status mudou)
    I-->>B: erro, aceitar de novo
  else passou de 10 segundos sem confirmação
    T ->> M: alerta de falha (assíncrono)
    M ->> E: e-mail
    T-->>P: incerto
    P-->>I: 504 PUBLICACAO_INCERTA (nenhum status mudou)
    I-->>B: erro, só é possível aceitar de novo
  end
```

## Sequência — Devolver e reenviar um processo

US5.1, US4.4, US5.3 e US10.1. Unidade U4.

```mermaid
sequenceDiagram
  actor B as Backoffice
  actor C as Setor de Cadastro
  participant I as Interface
  participant P as Processos
  participant H as Historico
  B->>I: devolve com motivo
  I->>P: POST /decisoes (devolver, motivo, versao)
  alt outro usuário já decidiu
    P-->>I: 409 PROCESSO_JA_DECIDIDO
  else quem enviou tenta devolver
    P-->>I: 403 SEPARACAO_DE_FUNCOES
  else válido
    P->>H: registra a devolução e o motivo
    P-->>I: Devolvido para correção
  end
  C->>I: corrige os dados e reenvia
  I->>P: POST /envios (dados, versao)
  alt alguém salvou antes
    P-->>I: 409 CONFLITO_DE_VERSAO
    I-->>C: avisa e pede para recarregar
  else versão atual
    P->>H: registra antes e depois
    P-->>I: Enviado para Backoffice
  end
```

## Sequência — Trocar o CPF de um cadastro Novo

US3.4, FR3.7 e FR3.8. Unidade U3. Os achados R-02 e R-10 estão abertos: o desenho final vem de Functional Design.

```mermaid
sequenceDiagram
  actor C as Setor de Cadastro
  participant I as Interface
  participant K as Clientes
  participant P as Processos
  C->>I: digita o CPF novo e pede para verificar
  I->>K: PUT /clientes/{id}/cpf (confirmaDescarte = false)
  alt sem cadastro
    K-->>I: cpfTrocado
  else cliente Ativo ou Cancelado
    K-->>I: perguntaAbrirPedido
    I-->>C: abrir pedido? o cadastro em edição será descartado
    C->>I: aceita
    I->>K: PUT /cpf (confirmaDescarte = true)
    K->>P: descarta o processo em edição
    K-->>I: cadastro descartado
    I->>K: POST /clientes/{id do outro}/pedidos
  else cadastro já iniciado
    K-->>I: 409 CADASTRO_JA_INICIADO
  end
```

## Sequência — Redefinir a senha

US1.2 e FR1.7. Unidade U2.

```mermaid
sequenceDiagram
  actor U as Usuário
  participant I as Interface
  participant A as Acesso
  participant M as Notificacoes
  participant E as Provedor de e-mail
  U->>I: esqueci minha senha (e-mail)
  I->>A: POST /senhas/redefinicao
  A-->>I: 202 (sempre a mesma resposta)
  A ->> M: pedir e-mail com link de uso único (1 hora)
  M->>E: envia
  E-->>U: link
  U->>I: abre o link e define a nova senha
  I->>A: PUT /senhas/redefinicao (token, novaSenha)
  A->>A: remove o bloqueio e encerra outras sessões
  A-->>I: 204
```

## Estado — Processo

Os cinco status do processo (FR3.6, FR5, FR8). Aceito e enviado para processamento e Alterações Descartadas são finais.

```mermaid
stateDiagram-v2
  [*] --> Rascunho: abrir cadastro ou pedido
  Rascunho --> Rascunho: Salvar
  Rascunho --> Enviado: Enviar para Backoffice
  Rascunho --> Descartado: descartar
  Enviado --> Aceito: Aceitar (publicação feita)
  Enviado --> Devolvido: Devolver para correção
  Devolvido --> Enviado: Corrigir e reenviar
  Devolvido --> Descartado: descartar, cancelar o cliente ou trocar o CPF
  Aceito --> [*]
  Descartado --> [*]
  state "Enviado para Backoffice" as Enviado
  state "Devolvido para correção" as Devolvido
  state "Aceito e enviado para processamento" as Aceito
  state "Alterações Descartadas" as Descartado
```

## Estado — Cliente

Os três status do cliente (FR7, FR8). O cliente Novo só existe até o primeiro aceite; se o primeiro processo é descartado, o cliente deixa de existir e o CPF fica livre.

```mermaid
stateDiagram-v2
  [*] --> Novo: primeiro processo aberto
  Novo --> Ativo: aceite do primeiro processo
  Novo --> [*]: primeiro processo descartado (CPF livre)
  Ativo --> Ativo: aceite de pedido de alteração
  Ativo --> Cancelado: aceite de pedido de cancelamento
  Cancelado --> Ativo: aceite de pedido de reabertura
```

## Estado — Conta de usuário

FR1.6 e FR1.7. A conta é criada pela equipe técnica, fora do sistema.

```mermaid
stateDiagram-v2
  [*] --> PrimeiroAcesso: conta carregada com senha inicial
  PrimeiroAcesso --> Ativa: troca a senha
  Ativa --> Bloqueada: 5 senhas erradas seguidas
  Bloqueada --> Ativa: passam 15 minutos ou redefine a senha
  Ativa --> Desativada: equipe técnica desativa
  PrimeiroAcesso --> Desativada: equipe técnica desativa
  Bloqueada --> Desativada: equipe técnica desativa
  Desativada --> [*]
  state "Primeiro acesso" as PrimeiroAcesso
```
