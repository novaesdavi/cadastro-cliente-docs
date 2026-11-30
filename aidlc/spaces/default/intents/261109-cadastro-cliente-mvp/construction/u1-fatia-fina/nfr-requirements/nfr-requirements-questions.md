# Perguntas dos Requisitos Não Funcionais — u1-fatia-fina

Entram aqui só as metas e escolhas que os documentos aprovados deixaram em aberto. Volume (20 usuários, 50 cadastros por dia), tempo de resposta (2 segundos em 95% das ações), sessão, LGPD adiada e cobertura de testes já estão decididos.

## Q1. [Dono do produto] Horário em que o sistema precisa estar disponível

Os requisitos dizem "horário comercial" e dão "segunda a sexta, das 8h às 19h" só como exemplo. Qual é o horário?

A. Segunda a sexta, das 8h às 19h, horário de Brasília (Recommended)
B. Segunda a sábado, das 7h às 20h, horário de Brasília
C. O tempo todo, todos os dias
X. Other (please specify)

[Answer]: A

## Q2. [Dono do produto] Perda de dados e tempo de recuperação

Se o banco de dados falhar, quanto trabalho se pode perder e em quanto tempo o sistema precisa voltar? Isso define o tipo de cópia de segurança e o custo.

A. Perder no máximo 15 minutos de dados e voltar em até 4 horas do horário comercial (Recommended)
B. Perder no máximo 1 dia (cópia diária) e voltar em até 1 dia útil
C. Quase nenhuma perda e voltar em até 1 hora
X. Other (please specify)

[Answer]: B

## Q3. [Dono do produto] Tamanho da base no teste de carga

O tempo de resposta de 2 segundos é medido em teste de carga, mas falta o tamanho da base já cadastrada durante o teste. Com 50 cadastros por dia, um ano dá cerca de 12.500.

A. 15.000 cadastros, cerca de um ano de uso no volume máximo (Recommended)
B. 50.000 cadastros, cerca de quatro anos
C. 1.000 cadastros, só o começo do uso
X. Other (please specify)

[Answer]: C

## Q4. [Desenvolvedor] Linguagem dos dois programas

A linguagem e a stack ainda não foram escolhidas, e o perfil do time não foi informado. Qual usar no programa de interfaces e no de negócio?

A. TypeScript nos dois: React no de interfaces e Node.js no de negócio (Recommended)
B. Java com Spring Boot no negócio e React com TypeScript nas interfaces
C. C# com .NET no negócio e React com TypeScript nas interfaces
D. Python com FastAPI no negócio e React com TypeScript nas interfaces
X. Other (please specify)

[Answer]: A

## Q5. [Desenvolvedor] Banco de dados

O aceite grava processo, cliente e histórico em uma única transação, e o CPF e o processo aberto precisam ser únicos. Qual banco usar?

A. PostgreSQL (Recommended)
B. MySQL
C. DynamoDB
X. Other (please specify)

[Answer]: A

## Q6. [Operações] Tecnologia do tópico

O cadastro aceito vai para um tópico na conta AWS da empresa, com entrega pelo menos uma vez. As áreas que consomem ainda não foram identificadas. Qual tecnologia usar?

A. Amazon SNS, tópico padrão: simples, gerenciado, e cada área assina com a própria fila (Recommended)
B. Kafka gerenciado (Amazon MSK)
C. Amazon EventBridge
X. Other (please specify)

[Answer]: B

## Q7. [Dono do produto] O que fazer com o dia que pode ser perdido

Você aceitou perder até 1 dia de dados (Q2). Ao voltar a uma cópia antiga, os cadastros aceitos naquele dia já foram publicados no tópico, mas somem do sistema, junto com o histórico deles. Uma numeração sequencial também poderia repetir um Id Processo já publicado, e as outras áreas ignorariam a mensagem nova. Como tratar?

A. Manter 1 dia: o Id Processo passa a ser gerado de forma que nunca se repita mesmo após a restauração; os cadastros perdidos são redigitados à mão, e a falha no histórico desse período é um risco aceito e registrado (Recommended)
B. Mudar a Q2 para perder no máximo 15 minutos e voltar em até 4 horas (o Id Processo que nunca se repete vale do mesmo jeito)
C. Mudar a Q2 para quase nenhuma perda, voltando em até 1 hora
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Q1, disponibilidade: segunda a sexta, das 8h às 19h, horário de Brasília.
- Q2, recuperação: perder no máximo 1 dia de dados (cópia diária) e voltar em até 1 dia útil.
- Q3, teste de carga: base com 1.000 cadastros. Um ano no volume máximo daria cerca de 12.500, então o teste não mede o sistema com esse tamanho.
- Q4, linguagem: TypeScript nos dois programas, com React nas interfaces e Node.js no negócio.
- Q5, banco de dados: PostgreSQL.
- Q6, tópico: Kafka gerenciado (Amazon MSK). Para até 50 cadastros por dia, ele tem custo fixo e esforço de operação maiores que os do SNS.
- Q7, dia que pode ser perdido: o Id Processo é gerado de forma que nunca se repita, mesmo após restaurar uma cópia. Os cadastros perdidos são redigitados à mão. A falha no histórico desse período é um risco aceito e registrado.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
