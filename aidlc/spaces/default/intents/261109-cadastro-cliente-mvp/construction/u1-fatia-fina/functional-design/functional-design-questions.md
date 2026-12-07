# Perguntas do Functional Design — u1-fatia-fina

Só entram aqui os pontos que os documentos aprovados não resolvem e que mudam o desenho da fatia fina (entrar, consultar CPF, cadastrar, enviar, ver a fila, aceitar e publicar).

## Q1. [Dono do produto] Numeração do Id Processo

O PRD (seção 8) diz que há um Id Processo novo a cada mudança do cadastro e que "o novo cadastro começa no processo 1". A mensagem do tópico (contrato C2) usa só o `idProcesso` para quem consome ignorar uma repetição. Se a numeração for por cliente, o primeiro cadastro de todos os clientes terá o Id Processo 1. Como o Id Processo é numerado?

A. Os dois: um número por cliente (1, 2, 3...), mostrado nas telas, e um identificador único no sistema inteiro, que vai no `idProcesso` da mensagem do tópico (Recommended)
B. Só por cliente (1, 2, 3...): quem consome passa a reconhecer a repetição pelo par Id Cliente e Id Processo
C. Só um número único no sistema inteiro: "processo 1" no PRD quer dizer apenas o primeiro processo do cliente, sem esse número aparecer
X. Other (please specify)

[Answer]: C

## Q2. [Dono do produto] Falha no meio do primeiro envio

Na fatia fina ainda não existe "Salvar" nem retomar um processo (chegam na U3). Pelo contrato, "Enviar para Backoffice" em um cadastro novo faz duas chamadas: abrir o processo e depois enviar. Se a segunda falhar e a pessoa sair da tela, sobra um cliente Novo preso, que a consulta mostra como "cadastro já iniciado". O que a fatia fina faz?

A. Abrir e enviar viram uma única operação, tudo ou nada: se falhar, nada fica gravado; o contrato C1 ganha essa forma (Recommended)
B. Ficam duas chamadas: a tela guarda o processo aberto e repete só o envio; se a pessoa sair, o cliente preso é uma limitação aceita até a U3
C. Ficam duas chamadas e a U1 já permite abrir o processo preso pela consulta de CPF e enviá-lo
X. Other (please specify)

[Answer]: A

## Q3. [Dono do produto] CPF com todos os dígitos iguais

O PRD valida o CPF por ter 11 dígitos e dígitos verificadores válidos. Sequências como 111.111.111-11 passam nessa conta, mas não são CPFs reais. O sistema deve recusá-las?

A. Sim, recusar como "CPF inválido" as sequências de 11 dígitos iguais (Recommended)
B. Não, valem só os 11 dígitos e os dígitos verificadores, como está no PRD
X. Other (please specify)

[Answer]: A

## Q4. [Dono do produto] Regra do telefone

O PRD pede "DDD e número válidos", sem dizer o que é válido. Qual é a regra?

A. DDD de 2 dígitos, sem zero, mais um número de 8 dígitos (fixo) ou de 9 dígitos começando com 9 (celular); sem conferir uma lista de DDDs existentes (Recommended)
B. O mesmo formato, e o DDD precisa existir na lista oficial de DDDs do Brasil
C. Só conferir a quantidade: 10 ou 11 dígitos no total
X. Other (please specify)

[Answer]: A

## Q5. [Desenvolvedor] Quem responde à consulta de CPF

A resposta da consulta precisa do cliente (bloco Clientes) e de saber se há processo aberto (bloco Processos). O catálogo de componentes diz que Clientes responde, mas Clientes não conhece Processos (achado R-03 da revisão do Domain Design). Quem monta a resposta?

A. O bloco Processos: ele já depende de Clientes e junta as duas informações (Recommended)
B. As telas comuns: consultam Clientes e Processos e juntam o resultado
C. O bloco Clientes, passando a consultar Processos (cria uma dependência nos dois sentidos)
X. Other (please specify)

[Answer]: B

## Q6. [Desenvolvedor] Publicação não confirmada na fatia fina

Na U1, se o tópico não confirmar a publicação, o aceite não muda status e devolve um erro genérico. A mensagem pode ter chegado mesmo assim. A devolução (U4) não pode devolver um processo nessa situação, e o plano deixou para esta etapa decidir onde nasce a marca de "publicação incerta".

A. A marca nasce na U1: é gravada no processo antes de publicar e sai só com o aceite concluído. A U1 devolve `PUBLICACAO_FALHOU` avisando que a entrega não foi confirmada. A U7 acrescenta a distinção entre 503 e 504 (Recommended)
B. A U1 não grava marca: ela nasce na U7, e a U4 passa a depender da U7
X. Other (please specify)

[Answer]: A

## Q7. [Desenvolvedor] Fim da sessão na fatia fina

O encerramento da sessão depois de 15 minutos sem uso é da história US1.3, que está na U2. A fatia fina já tem login. O que a U1 faz?

A. A U1 já encerra a sessão após 15 minutos sem uso; a U2 acrescenta o aviso antes do fim e o resto da US1.3 (Recommended)
B. Na U1 a sessão só termina quando a pessoa sai; todo o prazo de inatividade chega na U2
X. Other (please specify)

[Answer]: A

## Q8. [Desenvolvedor] Perfis e troca de senha ao recarregar a página

Só a resposta do login traz os perfis e se a troca de senha é obrigatória. A leitura da sessão atual (`GET /sessoes/atual`) está na U2. Ao recarregar a página ou abrir outra aba, a interface não teria como recuperar esses dados, nem refletir uma mudança de perfil (BR1.9). O que a U1 faz?

A. A U1 antecipa a leitura da sessão atual: devolve perfis e troca obrigatória, e não renova o prazo de 15 minutos (Recommended)
B. A interface guarda os dados do login; ao recarregar, volta ao login
X. Other (please specify)

[Answer]: A

## Q9. [Dono do produto] "Quem enviou" na fila

A fila mostra quem enviou o cadastro, mas o contrato C1 não diz se isso é o nome, o login ou o identificador do usuário. O que a fila mostra?

A. O nome do usuário, obtido de Acesso, do envio mais recente (Recommended)
B. O login do usuário
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Q1, Id Processo: um número único no sistema inteiro, que vai na mensagem do tópico. "Processo 1" quer dizer só o primeiro processo do cliente, e o número 1 não aparece. O critério AC3.1.5 e os exemplos das telas passam a ser lidos assim.
- Q2, primeiro envio: abrir e enviar um cadastro novo é uma única operação, tudo ou nada. O contrato C1 ganha essa forma.
- Q3, CPF: sequências de 11 dígitos iguais são recusadas como "CPF inválido".
- Q4, telefone: DDD de 2 dígitos sem zero, mais 8 dígitos (fixo) ou 9 começando com 9 (celular), sem lista de DDDs.
- Q5, consulta de CPF: as telas comuns consultam Clientes e Processos e juntam o resultado. O contrato C1 precisa de uma resposta separada para cada consulta.
- Q6, publicação não confirmada: a marca de "publicação incerta" nasce na U1, gravada antes de publicar e removida só com o aceite concluído. A U1 devolve `PUBLICACAO_FALHOU` avisando que a entrega não foi confirmada.
- Q7, sessão: a U1 já encerra a sessão após 15 minutos sem uso; a U2 acrescenta o aviso e o resto da US1.3.
- Q8, recarregar a página: a U1 antecipa a leitura da sessão atual, que devolve perfis e troca obrigatória e não renova o prazo de 15 minutos. O contrato C1 ganha essa operação na U1.
- Q9, "quem enviou": a fila mostra o nome do usuário, obtido de Acesso, do envio mais recente.
- Correções da revisão sem pergunta, adotadas como `[assumption]`: gravar a marca de publicação só se o processo ainda estiver em Enviado para Backoffice na versão vista; fechar as lacunas de permissão da lista de processos, ordem e códigos de erro do envio, resposta a `devolver`, fluxo de nova consulta após novo login, tabela de interfaces entre blocos, definições de entidades e inconsistências do diagrama.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
