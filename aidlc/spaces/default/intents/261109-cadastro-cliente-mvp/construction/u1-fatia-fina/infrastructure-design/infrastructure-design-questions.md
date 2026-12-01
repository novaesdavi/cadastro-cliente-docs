# Perguntas de Design de Infraestrutura — u1-fatia-fina

## Q1. [Rede] Como os usuários devem acessar o sistema em produção?

O desenho de segurança mantém o banco e o tópico sem acesso público e deixa pendente apenas a exposição das interfaces.

A. Pela internet, com HTTPS; os serviços internos, o banco e o tópico permanecem em redes privadas.
B. Somente pela rede corporativa, com acesso privado para usuários e para o verificador de disponibilidade.
C. Pelos dois caminhos, com controles de acesso separados.
X. Other (please specify)

[Answer]: A

## Q2. [Plataforma] Onde devem rodar os dois programas Node.js?

O servidor de interfaces e o programa de negócio precisam de acesso privado ao PostgreSQL e ao MSK; ainda não há serviços de aplicação na conta AWS.

A. ECS com Fargate (recomendado): tarefas gerenciadas sem manter servidores; custo-base potencialmente maior que compartilhar instâncias.
B. ECS sobre EC2: mais controle e possibilidade de otimizar custo com uso estável, com manutenção das instâncias.
C. Outra plataforma gerenciada de contêineres já padronizada pela empresa; informe qual.
X. Other (please specify)

[Answer]: A

## Q3. [Plataforma] Qual modelo usar para o Amazon MSK?

O tópico precisa de autenticação IAM, comunicação cifrada, três partições e tolerância à perda de um nó; o volume previsto é de até 50 cadastros por dia.

A. MSK Serverless: menos capacidade de broker para dimensionar e operar.
B. MSK provisionado em três zonas: controle da configuração dos brokers e custo de capacidade provisionada.
C. Seguir um padrão MSK já aprovado pela empresa; informe a configuração.
X. Other (please specify)

[Answer]: A

## Q4. [Arquitetura] Qual ferramenta de infraestrutura como código deve ser usada?

Ela será nova neste projeto; a aplicação usa TypeScript e a infraestrutura será AWS.

A. AWS CDK em TypeScript (recomendado): infraestrutura na mesma linguagem do projeto e integração direta com AWS.
B. Terraform: adequado se for o padrão da empresa ou se houver necessidade de gestão multicloud.
C. AWS CloudFormation: recurso AWS nativo, sem camada de abstração em TypeScript.
X. Other (please specify)

[Answer]: B

## Q5. [Operação] Qual região AWS está autorizada para produção?

A região define latência, custo e localização dos dados; ela não foi especificada nos documentos do projeto.

A. São Paulo (`sa-east-1`).
B. A região padrão aprovada pela empresa; informe o identificador.
C. Outra região aprovada; informe o identificador.
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Q1: Expor as interfaces pela internet usando HTTPS, mantendo serviços internos, banco e tópico em redes privadas.
- Q2: Hospedar os dois programas Node.js no ECS com Fargate.
- Q3: Usar Amazon MSK Serverless.
- Q4: Usar Terraform como ferramenta de infraestrutura como código.
- Q5: Usar a região AWS de São Paulo (`sa-east-1`) em produção.

Está tudo correto antes de eu gerar os artefatos?

- Looks correct
- Request changes

[Answer]: Looks correct
