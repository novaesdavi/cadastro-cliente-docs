# Especificação Funcional — u1-fatia-fina

Comportamento da fatia fina: entrar, consultar o CPF, cadastrar e enviar, ver a fila, aceitar e publicar. Implementa US1.1, US1.4, US2.1, US2.2, US3.1, US4.1, US4.2, US5.2 e US6.1. Parte de `unit-of-work.md`, `unit-of-work-story-map.md`, `stories.md`, `requirements.md`, `components.md`, `contract-summary.md` e das respostas Q1 a Q7 de `functional-design-questions.md`. Os dados estão em `entities.md` e as decisões em `rules.md`. Este documento é a fonte de verdade dos fluxos e dos estados.

## Fluxos

### F1 — Entrar e trocar a senha inicial

1. A pessoa informa login e senha.
2. Acesso confere bloqueio, conta e senha (BR1.2, BR1.5).
3. Com sucesso, abre a sessão e devolve os perfis e se a troca é obrigatória (BR1.1).
4. Com troca obrigatória, a única tela é a de troca; depois dela segue para a tela inicial (BR1.4).
5. A tela inicial é a do perfil: consulta de CPF para o Setor de Cadastro e fila para o Backoffice. Com os dois perfis, abre a consulta de CPF e o menu mostra as duas [assumption].
6. A cada chamada seguinte, Acesso confere sessão, conta e perfil (BR1.3, BR1.6, BR1.7, BR1.9). Ao sair, a sessão encerra.

Se a sessão acabar com o formulário de cadastro preenchido, a tela guarda o que foi digitado enquanto a pessoa entra de novo, só para o mesmo usuário e sem sair da página [assumption]. Depois do novo login, o CPF precisa ser consultado de novo (BR2.4); os demais campos são preservados. O aviso antes do fim é da U2.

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
4. Processos confere o perfil (BR1.7), a consulta feita (BR2.4) e os campos (BR2.1, BR3.1 a BR3.4, BR4.4).
5. Em uma única gravação: Clientes cria o cliente Novo (BR3.5, BR4.5), Processos cria o processo em Enviado para Backoffice e o envio (BR4.1, BR4.3), e Historico grava os registros (BR6.6).
6. A tela mostra o cadastro realizado e o novo status (BR4.2).

Se a resposta se perder depois de gravar, uma nova tentativa recebe "cadastro já iniciado"; a consulta do CPF mostra que o processo está Enviado para Backoffice, e nada se duplica.

### F4 — Fila e análise

1. O Backoffice abre a fila (BR4.6, BR4.8).
2. A fila mostra, por processo, o nome e o CPF propostos, quem enviou e quando [assumption].
3. Ao abrir um processo, vê todos os dados propostos, só para leitura (BR4.7), com a ação "Aceitar". Se `publicacaoIncerta` for verdadeira, a tela avisa que a entrega ao tópico não foi confirmada e que é preciso aceitar novamente.

### F5 — Aceitar e publicar

1. A pessoa confirma o aceite; o botão fica desativado durante a chamada.
2. Processos faz as conferências, na ordem de BR5.2.
3. Processos grava a marca `publicacaoIncerta`, sozinha (BR6.5). Se falhar, o fluxo para sem publicar.
4. Publicacao monta a mensagem a partir de `dadosNovos` (BR6.1, BR6.2) e publica, esperando até 10 segundos.
5. Publicacao grava a TentativaPublicacao. Se essa gravação falhar, o erro é registrado tecnicamente e o fluxo segue com o resultado da publicação [assumption].
6. Sem confirmação: responde `PUBLICACAO_FALHOU`; processo e cliente ficam como estavam, com a marca (BR6.5). O erro é registrado tecnicamente, sem dados do cliente. O sinal de alerta é da U7 e o e-mail é da U2.
7. Com confirmação: em uma única gravação, Processos conclui o processo, Clientes aplica os dados e Historico registra (BR5.1, BR5.3, BR6.6).
8. Se o sistema falhar ou cair entre os passos 4 e 7, o processo continua em Enviado para Backoffice com a marca, e o novo aceite publica de novo com o mesmo idProcesso (BR6.4).

A gravação do passo 7 usa uma única transação, porque os blocos de negócio estão no mesmo programa (ADR-007, ADR-008). A marca do passo 3 e a tentativa do passo 5 ficam fora dela.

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
| `GET /processos` | Filtro só por `status` | Aceita `idCliente` ou `status`; permissão conforme BR4.8 | Q5 |
| Schema `Processo` | Sem marca de publicação | Ganha `publicacaoIncerta`; na fila, o processo traz também `enviadoPor` e `enviadoEm` | Q6 |
| `503` na U1 | "A mensagem não foi entregue" | "A entrega não foi confirmada" (achado R-15 da revisão do Contract Design) | Q6 |
| C2 `idProcesso` | Sem definição de unicidade | Único no sistema inteiro; o formato do payload não muda | Q1 |
| AC3.1.5 e telas | "Id Processo 1" | Primeiro processo do cliente; o número 1 não aparece | Q1 |
| `components.md`, consulta de CPF | Clientes responde a situação completa | InterfaceComum junta Clientes e Processos; as proibições continuam valendo no negócio (BR2.4, BR4.5) | Q5 |

`PUT /clientes/{idCliente}/cpf` (U3) usa `ConsultaCpf`; a U3 revê essa resposta com base na Q5. O achado R-02 do Domain Design (quem orquestra a troca de CPF) é da U3. O achado R-01 (reservar o processo antes de publicar) é da U4. A escolha da Q6 dispensa a aresta de U4 para U7 que o plano deixou em aberto, porque a marca já nasce na U1.

## Casos de canto

| Situação | Comportamento |
|---|---|
| Dois envios do mesmo CPF ao mesmo tempo | Só um grava (BR4.5) |
| Duplo acionamento de "Aceitar" ou dois analistas aceitando | Uma gravação vale; mensagem repetida com o mesmo idProcesso (BR5.3) |
| Banco de dados indisponível | A operação falha com erro genérico, sem gravação parcial; o que foi digitado fica na tela |
| Tópico lento ou fora | Prazo de 10 segundos; nenhum status muda (BR6.5). A interface espera até 15 segundos (contract-summary.md) |
| Nome com acento, apóstrofo ou marcação | Guardado como digitado e mostrado como texto, nunca interpretado |
| CPF e dados pessoais | Não vão para endereços de log nem mensagens de erro técnicas. A consulta C1 passa o CPF na URL; NFR Design decide como não registrá-lo |
| Primeira execução, sem dados | Fila vazia com mensagem própria; só entram contas carregadas |

## Telas da unidade

Login e troca de senha (S01, S11), consulta de CPF (S03), cadastro (S04, sem "Salvar" e sem "Descartar"), fila (S07), análise (S08, só dados propostos) e aceite (S09, sem devolver). O menu mostra apenas o que o perfil pode usar. Os mockups com "Salvar", devolução, status e histórico se completam nas unidades seguintes.

## Diagrama de entidades (derivado de entities.md)

```mermaid
erDiagram
  Usuario ||--o{ Sessao : abre
  Sessao ||--o{ ConsultaRealizada : registra
  Cliente ||--o{ Processo : tem
  Processo ||--|{ Envio : recebe
  Cliente ||--o{ RegistroHistorico : acumula
  Processo ||--o{ RegistroHistorico : origina
  Processo ||--o{ TentativaPublicacao : sofre
```

<!-- Text fallback: Usuario abre Sessoes; cada Sessao registra consultas de CPF; Cliente tem Processos; cada Processo tem um ou mais Envios, origina registros de historico e pode ter tentativas de publicacao; Cliente acumula registros de historico. ControleDeTentativas nao tem relacoes. -->

## Resumo das regras (derivado de rules.md)

| Fluxo | Regras |
|---|---|
| F1 Entrada | BR1.1 a BR1.9 |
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
