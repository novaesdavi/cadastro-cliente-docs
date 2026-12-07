# Especificação Funcional — u1-fatia-fina

Comportamento da fatia fina: entrar, consultar o CPF, cadastrar e enviar, ver a fila, aceitar e publicar. Implementa US1.1, US1.4, US2.1, US2.2, US3.1, US4.1, US4.2, US5.2 e US6.1. Parte de `unit-of-work.md`, `unit-of-work-story-map.md`, `stories.md`, `requirements.md`, `components.md`, `contract-summary.md` e das respostas Q1 a Q9 de `functional-design-questions.md`. Os dados estão em `entities.md` e as decisões em `rules.md`. Este documento é a fonte de verdade dos fluxos e dos estados.

## Fluxos

### F1 — Entrar e trocar a senha inicial

1. A pessoa informa login e senha.
2. Acesso confere bloqueio, conta e senha (BR1.2, BR1.5).
3. Com sucesso, abre a sessão e devolve os perfis e se a troca é obrigatória (BR1.1).
4. Com troca obrigatória, a única tela é a de troca; depois dela segue para a tela inicial (BR1.4).
5. A tela inicial é a do perfil: consulta de CPF para o Setor de Cadastro e fila para o Backoffice. Com os dois perfis, abre a consulta de CPF e o menu mostra as duas [assumption].
6. A cada chamada seguinte, Acesso confere sessão, conta e perfil (BR1.3, BR1.6, BR1.7, BR1.9). Ao sair, a sessão encerra.
7. Ao recarregar a página ou abrir outra aba, a tela lê a sessão atual (BR1.10): com sessão válida, recupera perfis e troca obrigatória e segue para a tela do perfil, sem renovar o prazo; sem sessão, leva ao login. A tela lê de novo ao receber 403 SEM_PERMISSAO, para o menu refletir a mudança de perfil.

Se a sessão acabar com o formulário de cadastro preenchido, a tela guarda o que foi digitado enquanto a pessoa entra de novo, só para o mesmo usuário e sem sair da página [assumption]. Depois do novo login [assumption]:

1. A tela leva à consulta de CPF e consulta sozinha o CPF guardado (BR2.4), sem a pessoa redigitar.
2. Sem cliente: volta ao cadastro com os campos preservados.
3. Com cadastro já iniciado: mostra o resultado de F2 e descarta o que foi guardado.
4. Falha na consulta: mostra o erro com a opção de tentar de novo (BR2.6) e mantém o que foi guardado.
5. O que foi guardado é descartado ao enviar com sucesso, ao sair, ao fechar a página ou quando entra outro usuário.

O aviso antes do fim é da U2.

### F2 — Consultar um CPF

1. A tela remove a pontuação e pede o cliente a Clientes.
2. Clientes valida o CPF (BR2.1). Se for válido, registra a consulta da sessão (BR2.4) e devolve o cliente, ou que não há nenhum (BR2.3).
3. Se não há cliente, a tela informa e oferece o cadastro só ao Setor de Cadastro (BR2.2).
4. Se há cliente, a tela pede a Processos os processos dele.
5. A tela junta as duas respostas (BR2.5):

| Cliente | Processo aberto | Resultado na tela |
|---|---|---|
| Não existe | — | Sem cadastro; oferece novo cadastro ao Setor de Cadastro |
| Novo ou Ativo | com ou sem | "Cadastro já iniciado", status e link para os dados |
| Cancelado | com | "Cadastro já iniciado", status e link para os dados |
| Cancelado | sem | "Existe cadastro cancelado" e link para os dados; a reabertura chega na U5 |

6. Falha em qualquer das chamadas mostra erro e não libera o cadastro (BR2.6). Uma resposta antiga que chegue depois de uma consulta nova é ignorada.

Na U1 não há cliente Cancelado. O link para os dados leva a uma tela que a U7 entrega; até lá, a tela da consulta mostra os status e o link fica indisponível, com aviso [assumption].

### F3 — Cadastrar e enviar

1. A partir de uma consulta sem cadastro, a tela de cadastro abre com o CPF consultado, que não pode ser editado nela.
2. A pessoa preenche e usa "Enviar para Backoffice". Não há "Salvar" na U1.
3. O botão fica desativado enquanto a chamada está em andamento.
4. Processos confere, nesta ordem, o perfil (BR1.7), os campos (BR2.1, BR3.1 a BR3.4, BR4.4), a consulta feita (BR2.4) e o CPF já cadastrado (BR4.5). Havendo erro de campo, todos voltam juntos e as demais conferências não rodam.
5. Em uma única gravação: Clientes cria o cliente Novo (BR3.5, BR4.5), Processos cria o processo em Enviado para Backoffice e o envio (BR4.1, BR4.3), e Historico grava os registros (BR6.6).
6. A tela mostra o cadastro realizado e o novo status (BR4.2).

Se a resposta se perder depois de gravar, uma nova tentativa recebe "cadastro já iniciado"; a consulta do CPF mostra que o processo está Enviado para Backoffice, e nada se duplica.

### F4 — Fila e análise

1. O Backoffice abre a fila (BR4.6, BR4.8).
2. A fila mostra, por processo, o nome e o CPF propostos, o nome de quem enviou (do envio mais recente, Q9) e quando [assumption].
3. Ao abrir um processo, vê todos os dados propostos, só para leitura (BR4.7), com a ação "Aceitar". Se `publicacaoIncerta` for verdadeira, a tela avisa que a entrega ao tópico não foi confirmada e que é preciso aceitar novamente.

### F5 — Aceitar e publicar

1. A pessoa confirma o aceite; o botão fica desativado durante a chamada.
2. Processos faz as conferências, na ordem de BR5.2. A decisão `devolver` é recusada com 400 `CAMPO_INVALIDO`.
3. Processos grava a marca `publicacaoIncerta`, sozinha, e só se o processo ainda estiver em Enviado para Backoffice na `versao` vista (BR6.5). Se a condição falhar, responde `PROCESSO_JA_DECIDIDO` ou `CONFLITO_DE_VERSAO` sem publicar; se a gravação falhar por outro motivo, o fluxo para sem publicar.
4. Processos entrega a Publicacao o `idProcesso`, o `idCliente` e os `dadosNovos`; Publicacao monta a mensagem do contrato C2 com o cliente em status `ativo` (BR6.1, BR6.2) e publica, esperando até 10 segundos.
5. Publicacao grava a TentativaPublicacao. Se essa gravação falhar, o erro é registrado tecnicamente e o fluxo segue com o resultado da publicação [assumption].
6. Sem confirmação: Processos relê o processo. Se já estiver aceito (outro aceite concluiu), responde `PROCESSO_JA_DECIDIDO`. Senão responde `PUBLICACAO_FALHOU`; processo e cliente ficam como estavam, com a marca (BR6.5). O erro é registrado tecnicamente, sem dados do cliente. O sinal de alerta é da U7 e o e-mail é da U2.
7. Com confirmação: em uma única gravação, Processos conclui o processo, Clientes aplica os dados e Historico registra (BR5.1, BR5.3, BR6.6).
8. Se o sistema falhar ou cair entre os passos 4 e 7, o processo continua em Enviado para Backoffice com a marca, e o novo aceite publica de novo com o mesmo idProcesso (BR6.4). Se a gravação do passo 7 falhar com a publicação já confirmada, a resposta é 500 `ERRO_INTERNO`, com a mensagem de que a mensagem foi publicada mas o aceite não foi gravado e é preciso aceitar novamente [assumption].

A gravação do passo 7 usa uma única transação, porque os blocos de negócio estão no mesmo programa (ADR-007, ADR-008). A marca do passo 3 e a tentativa do passo 5 ficam fora dela. Invariante: processo aceito nunca tem a marca, porque a marca só é gravada com a condição do passo 3 e o passo 7 a põe em falso.

### Chamadas entre os blocos na U1

| Chamada | Entrada | Resultado | Erros | Na transação |
|---|---|---|---|---|
| Acesso: abrir sessão | login, senha | idSessao, perfis, troca obrigatória | `CREDENCIAIS_INVALIDAS` | não (grava as tentativas à parte) |
| Acesso: conferir sessão | idSessao, perfil exigido, se renova | idUsuario, nome, perfis, troca obrigatória | `SEM_SESSAO`, `SEM_PERMISSAO`, `TROCA_DE_SENHA_OBRIGATORIA` | não |
| Acesso: nome do usuário | idUsuario | nome | — | não (leitura) |
| Clientes: consultar CPF | idSessao, cpf | encontrado, idCliente, statusDoCliente | `CPF_INVALIDO` | não (grava a ConsultaRealizada) |
| Clientes: consulta feita | idSessao, cpf | sim ou não | — | não (leitura) |
| Clientes: criar cliente novo | cpf | idCliente | `CADASTRO_JA_INICIADO` | sim |
| Clientes: aplicar dados | idCliente, dadosNovos, versao | cliente ativo | `CONFLITO_DE_VERSAO` | sim |
| Processos: abrir e enviar | idUsuario, idSessao, dados | idProcesso, status | os de BR4.4 e BR4.5 | sim (orquestra as três linhas acima e Historico) |
| Processos: listar | idCliente ou status | processos, com `enviadoPor` e `enviadoEm` na fila | os de BR4.8 | não |
| Processos: aceitar | idSessao, idProcesso, decisao, versao, idUsuario | processo aceito | os de BR5.2, BR6.5 | só o passo 7 |
| Historico: registrar | registros de BR6.6 | — | — | sim |
| Publicacao: publicar | idProcesso, idCliente, dadosNovos | confirmada ou não confirmada | — | não (grava a TentativaPublicacao à parte) |

## Estados

### Processo (tipo novoCadastro, na U1)

| De | Evento | Condição | Para |
|---|---|---|---|
| (não existe) | Enviar para Backoffice | BR4.4 e BR4.5 atendidas | Enviado para Backoffice |
| Enviado para Backoffice | Aceitar | publicação confirmada e gravação concluída | Aceito e enviado para processamento |
| Enviado para Backoffice | Aceitar | publicação não confirmada ou gravação falhou | Enviado para Backoffice (com `publicacaoIncerta`) |

Aceito e enviado para processamento é final. Rascunho e Alterações Descartadas chegam na U3; Devolvido para correção, na U4. Quando a devolução existir, um processo com `publicacaoIncerta` não poderá ser devolvido.

### Cliente

| De | Evento | Para |
|---|---|---|
| (não existe) | primeiro envio | Novo |
| Novo | aceite do primeiro processo | Ativo |

### Sessão

| De | Evento | Para |
|---|---|---|
| (não existe) | entrada correta | Aberta |
| Aberta | sair, ou 15 minutos sem uso | Encerrada (final) |

## Ajustes ao contrato C1 e a documentos aprovados

Os documentos aprovados não foram reescritos. Onde há diferença, este desenho vale para a U1 em diante, e Code Generation segue a tabela.

| Item | Como estava | Como fica | Origem |
|---|---|---|---|
| `POST /processos` | Abre o processo; o envio vem em `POST /processos/{id}/envios` | Recebe `dados` e `acao`; na U1 o único valor é `enviar`, e a operação cria cliente, processo e envio de uma vez, com 201 e o processo em `enviadoParaBackoffice`. A U3 acrescenta o valor para salvar. `/envios` passa a servir só a processos existentes (U3 e U4) e não é entregue na U1 | Q2 |
| `GET /clientes?cpf=` | Responde `ConsultaCpf` com situação, status do processo e ações | Responde `encontrado` e, quando houver cliente, `idCliente` e `statusDoCliente` | Q5 |
| `GET /processos` | Filtro só por `status` | Aceita `idCliente` ou `status`, nas combinações e com a permissão de BR4.8; as demais combinações e o pedido sem filtro respondem 400 `CAMPO_INVALIDO` (resposta nova no contrato) | Q5 |
| Schema `Processo` | Sem marca de publicação | Ganha `publicacaoIncerta`; `enviadoPor` (nome do usuário do envio mais recente) e `enviadoEm` vêm na fila e em `GET /processos/{idProcesso}` | Q6, Q9 |
| `503` na U1 | "A mensagem não foi entregue" | "A entrega não foi confirmada": vale para qualquer publicação sem confirmação, inclusive uma recusa clara, porque a marca fica depois dela. A U4 e a U7 leem o `503` como "pode ter sido entregue" | Q6 |
| `PUBLICACAO_PENDENTE` | Só para publicação incerta (`504`) | Vale para qualquer processo com a marca `publicacaoIncerta`, quando a devolução existir (U4). Não é devolvido na U1 | Q6 |
| `decisoes` com `devolver` | Aceita `devolver` | Na U1 `devolver` responde 400 `CAMPO_INVALIDO`, sem publicar; a decisão chega na U4 | Q2 |
| `POST /processos` e `POST /processos/{id}/decisoes`, falha da gravação | Sem caso definido | Com a publicação confirmada e a gravação final falha: 500 `ERRO_INTERNO` pedindo novo aceite. Erros de campo: `codigo` `CPF_INVALIDO` quando o CPF está entre eles, senão `CAMPO_INVALIDO`, com os nomes de `campos` no formato do contrato (`endereco.cep`) | Q2 |
| `GET /sessoes/atual` | Entregue na U2 | A U1 entrega a leitura: devolve perfis e troca obrigatória e não renova o prazo; o aviso antes do fim continua na U2 | Q8 |
| C2 `idProcesso` | Sem definição de unicidade | Único no sistema inteiro; o formato do payload não muda | Q1 |
| AC3.1.5 e telas | "Id Processo 1" | Primeiro processo do cliente; o número 1 não aparece | Q1 |
| `components.md`, consulta de CPF | Clientes responde a situação completa | InterfaceComum junta Clientes e Processos; as proibições continuam valendo no negócio (BR2.4, BR4.5) | Q5 |

`PUT /clientes/{idCliente}/cpf` (U3) usa `ConsultaCpf`; a U3 revê essa resposta com base na Q5. O achado R-02 do Domain Design (quem orquestra a troca de CPF) é da U3. O achado R-01 (reservar o processo antes de publicar) é da U4. A escolha da Q6 dispensa a aresta de U4 para U7 que o plano deixou em aberto, porque a marca já nasce na U1.

## Casos de canto

| Situação | Comportamento |
|---|---|
| Dois envios do mesmo CPF ao mesmo tempo | Só um grava (BR4.5) |
| Duplo acionamento de "Aceitar" ou dois analistas aceitando | Uma gravação vale; mensagem repetida com o mesmo idProcesso (BR5.3). Se A conclui antes de B gravar a marca, B para no passo 3 com `PROCESSO_JA_DECIDIDO`, sem publicar e sem marcar o processo aceito. Se B já gravou a marca e publicou, a gravação de B é recusada e B recebe `PROCESSO_JA_DECIDIDO`; o aceite de A põe a marca em falso |
| Banco de dados indisponível | A operação falha com erro genérico, sem gravação parcial; o que foi digitado fica na tela |
| Tópico lento ou fora | Prazo de 10 segundos; nenhum status muda (BR6.5). A interface espera até 15 segundos (contract-summary.md) |
| Nome com acento, apóstrofo ou marcação | Guardado como digitado e mostrado como texto, nunca interpretado |
| CPF e dados pessoais | Não vão para endereços de log nem mensagens de erro técnicas. A consulta C1 passa o CPF na URL; NFR Design decide como não registrá-lo |
| Primeira execução, sem dados | Fila vazia com mensagem própria; só entram contas carregadas |

## Telas da unidade

Login e troca de senha (S01, S11), leitura da sessão ao recarregar (sem tela própria), consulta de CPF (S03), cadastro (S04, sem "Salvar" e sem "Descartar"), fila (S07), análise (S08, só dados propostos) e aceite (S09, sem devolver). O menu mostra apenas o que o perfil pode usar. Os mockups com "Salvar", devolução, status e histórico se completam nas unidades seguintes.

## Diagrama de entidades (derivado de entities.md)

```mermaid
erDiagram
  Usuario ||--o{ Sessao : abre
  Sessao ||--o{ ConsultaRealizada : registra
  Cliente ||--o{ Processo : tem
  Processo ||--|{ Envio : recebe
  Cliente ||--o{ RegistroHistorico : acumula
  Processo |o--o{ RegistroHistorico : origina
  Processo ||--o{ TentativaPublicacao : sofre
```

<!-- Text fallback: Usuario abre Sessoes; cada Sessao registra consultas de CPF; Cliente tem Processos; cada Processo tem um ou mais Envios, pode originar registros de historico (um registro pode nao ter processo) e pode ter tentativas de publicacao; Cliente acumula registros de historico. ControleDeTentativas nao tem relacoes. -->

## Resumo das regras (derivado de rules.md)

| Fluxo | Regras |
|---|---|
| F1 Entrada | BR1.1 a BR1.10 |
| F2 Consulta | BR2.1 a BR2.6 |
| F3 Cadastro e envio | BR3.1 a BR3.5, BR4.1 a BR4.5, BR6.6 |
| F4 Fila | BR4.6 a BR4.8 |
| F5 Aceite e publicação | BR5.1 a BR5.3, BR6.1 a BR6.6 |

## Assumptions & Open Questions

- [assumption] Os itens marcados em `rules.md`, `entities.md` e nos fluxos acima são padrões adotados por este desenho.
- [assumption] Para um cliente Novo, os dados atuais ficam vazios até o primeiro aceite (herdado de `components.md`).
- [assumption] AC2.2.1 pede o link para os dados, mas a tela de destino é da U7; na U1 o link fica indisponível.
- [assumption] Até a U4, o aceite não confere a separação de funções (limitação já registrada em `unit-of-work.md`).
- Pergunta aberta: o prazo de 10 segundos e os 8 caracteres de senha seguem sem confirmação do dono do produto.
- Pergunta aberta: quem fala pelas áreas que consomem o tópico e confirma que o idProcesso único no sistema atende (`contract-summary.md`).
