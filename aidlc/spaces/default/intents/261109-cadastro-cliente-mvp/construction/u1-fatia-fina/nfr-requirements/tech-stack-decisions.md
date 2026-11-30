# Decisões de Tecnologia — u1-fatia-fina

Fontes: `requirements.md` (NFR9, restrições), `functional-spec.md`, `rules.md`, `contract-summary.md` e `nfr-requirements-questions.md` (Q4 a Q6). Estas escolhas valem também para as unidades seguintes, que estendem os mesmos programas.

## Escolhas da pessoa

### Linguagem: TypeScript nos dois programas (Q4)

- **O que é:** React no programa de interfaces e Node.js no de negócio.
- **Programa de interfaces [assumption]:** é um processo de servidor em Node.js. Ele entrega a aplicação React ao navegador e repassa as chamadas ao programa de negócio. O navegador não fala direto com o negócio. Esse servidor não decide regras e é quem cria o identificador de pedido de NFR7.1 e grava os logs e a verificação de saúde das interfaces. Erros que acontecem só no navegador são mostrados na tela e não são coletados na U1.
- **Consequências:** uma só linguagem, e os tipos dos contratos podem ser compartilhados. Não há verificação de tipos na execução, então toda entrada precisa de validação explícita (NFR4.9).
- **Alternativas recusadas:** Java com Spring Boot, C# com .NET e Python com FastAPI no negócio, todas com duas linguagens no projeto.
- **Segurança:** o ecossistema tem muitas dependências; NFR4.12 se aplica.

### Banco de dados: PostgreSQL (Q5)

- **Consequências:** transação única no envio e no aceite, CPF único e um só processo aberto por cliente garantidos pelo próprio banco.
- **Alternativas recusadas:** MySQL (a regra do processo aberto exige um contorno) e DynamoDB (transações e unicidade exigem desenho próprio).
- **Segurança:** cifra em repouso e em trânsito, e permissões restritas no histórico (NFR5.1, NFR6.2).

### Tópico: Kafka gerenciado, Amazon MSK (Q6)

- **Consequências:** ordem por partição e guarda das mensagens por um período, útil na recuperação (NFR2.5). Para até 50 cadastros por dia, o custo fixo e o esforço de operação são maiores que os de um tópico simples. As áreas que consomem precisam saber usar Kafka, e elas ainda não foram identificadas.
- **Alternativas recusadas:**
  - Amazon SNS (era a recomendação): custo por uso e quase nenhuma operação; não guarda as mensagens para reler, e a ordem exige a variante com fila ordenada.
  - Amazon EventBridge: custo por uso, regras de roteamento e possibilidade de arquivar e reenviar; ordem não garantida.
- **Acréscimo ao contrato C2:** a chave da mensagem é o Id Cliente (ver `scalability-requirements.md`). O contrato aprovado não a define, e ela precisa ser combinada com as áreas.
- **Segurança:** conexão cifrada e identidade própria com permissão mínima (NFR4.7, NFR4.11); o mecanismo é decidido em NFR Design.
- **Reversibilidade:** a troca fica restrita ao bloco Publicacao, mas muda o combinado com quem consome. Confirme com as áreas antes da primeira publicação em produção.

## Ferramentas propostas [assumption]

São padrões usuais que adotei; a pessoa pode trocar qualquer um.

| Uso | Proposta | Alternativa considerada |
|---|---|---|
| Versões | Node.js em versão de suporte longo vigente; todas as versões fixadas na geração do código | Versão mais nova sem suporte longo |
| Servidor do negócio | Fastify | NestJS |
| Interfaces | React com Vite para a aplicação, entregue por um servidor Fastify que repassa as chamadas | Next.js |
| Biblioteca de Kafka (as repetições internas respeitam NFR8.2) | `@confluentinc/kafka-javascript`; NFR Design confere se atende à autenticação escolhida | KafkaJS |
| Banco: acesso e migrações | `pg` (node-postgres) e `node-pg-migrate` | Prisma |
| Teste de carga | k6, com Playwright para medir o tempo na tela | Artillery |
| Proteção de senha (NFR4.2) | Argon2id | bcrypt |
| Testes de unidade e integração, com cobertura | Vitest | Jest |
| Testes de ponta a ponta | Playwright | Cypress |
| Formatador e linter (NFR9) | Prettier e ESLint, com a verificação estrita de tipos do TypeScript | Biome |
| Dependências locais | PostgreSQL e Kafka em contêineres; os testes não precisam de conta AWS | Substitutos em memória |

Onde os programas são hospedados, o modelo do MSK, a ferramenta de infraestrutura e a de CI são decididos em Infrastructure Design e CI Pipeline. O transporte da sessão é de NFR Design.

## Qualidade do código (NFR9)

| ID | Requisito | Como se verifica |
|---|---|---|
| NFR9.1 | Cobertura mínima de 80% das linhas, escrevendo os testes de cada camada logo depois de implementá-la. | A CI falha abaixo do piso |
| NFR9.2 | Testes, verificação de tipos, formatador e linter passam antes do merge. | A falha bloqueia o merge |
