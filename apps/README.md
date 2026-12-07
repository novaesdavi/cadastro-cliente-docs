# Cadastro de clientes: guia de execução (U1, fatia fina)

A fatia fina percorre: entrar, consultar um CPF, cadastrar e enviar ao Backoffice, abrir a fila, aceitar e publicar no tópico. São dois programas em TypeScript (o Node 24 executa os arquivos `.ts` direto):

| Pasta                | O que é                                                                                                                               |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/contratos` | Esquemas de C1 e C2, códigos de erro, validação de CPF, registrador de logs, leitura de configuração                                  |
| `apps/negocio`       | Programa de negócio (Fastify, PostgreSQL, Kafka): acesso, clientes, processos, histórico, publicação, migrações e rotinas de operação |
| `apps/interfaces`    | Servidor de interfaces (Fastify) e a aplicação React (Vite)                                                                           |
| `scripts`            | Certificados de desenvolvimento, preparo local, verificação de ponta a ponta                                                          |
| `infra/terraform`    | Terraform dos ambientes publicados (**não validado**, ver o fim)                                                                      |

## Requisitos

- Node 24.11 ou mais novo e npm.
- Docker só para quem quiser um Kafka e um PostgreSQL de verdade (`compose.yaml`). Sem Docker, os testes e a verificação usam um PostgreSQL temporário (pacote `embedded-postgres`) e, se pedido, um tópico em memória.

```
npm ci
```

## Verificar tudo

```
npm run format:check   # Prettier
npm run lint           # ESLint (inclui a proibição de HTML cru)
npm run typecheck      # TypeScript estrito, servidor e aplicação web
npm run coverage       # todos os testes, com piso de 80% das linhas
```

Só os testes da unidade (sem cobertura):

```
npx vitest run --passWithNoTests packages/contratos/test apps/negocio/test apps/interfaces/test
```

Os testes de banco criam, cada arquivo, o próprio banco. Para usar um PostgreSQL seu (só de testes), defina `TEST_DATABASE_URL` com a URL de um administrador.

## Verificação de ponta a ponta

```
npm run verificar-esqueleto -- --topico-simulado
```

Sobe os dois programas por HTTPS, com certificados descartáveis e banco temporário, e percorre entrar, trocar a senha inicial, consultar, cadastrar, enviar, fila e aceitar. **Com `--topico-simulado` a publicação real não é comprovada**: o resultado diz isso.

```
KAFKA_BROKERS=localhost:9092 npm run verificar-esqueleto
```

Cria um tópico próprio, publica de verdade e lê a mensagem de volta. Sem `KAFKA_BROKERS` e sem `--topico-simulado`, a verificação falha de propósito.

## Rodar localmente, com Docker

```
POSTGRES_PASSWORD=<escolha> docker compose up -d
npm run certificados                       # .certs/ (ignorada pelo git)
npm run build:web                          # aplicação web em apps/interfaces/dist/web
POSTGRES_PASSWORD=<a mesma> node scripts/preparar-local.mjs
```

O último comando cria os papéis e o esquema, aplica as migrações, carrega duas contas fictícias e grava `.certs/negocio.env`, `.certs/interfaces.env` e `.certs/contas-de-exemplo.txt` (login e senha inicial; a troca é pedida no primeiro acesso). Crie o tópico e inicie os programas em duas janelas:

```
TOPICO_REPLICACAO=1 TOPICO_PARTICOES=1 node --env-file=.certs/negocio.env apps/negocio/src/operacao/tarefa.ts criar-topico
node --env-file=.certs/negocio.env apps/negocio/src/main.ts
node --env-file=.certs/interfaces.env apps/interfaces/src/servidor/main.ts
```

Abra `https://localhost:3443`. O navegador avisará do certificado de desenvolvimento. Sem Docker, defina `TOPICO_SIMULADO=sim` no ambiente do negócio (só vale no ambiente `local`) para usar um tópico em memória.

## Configuração

Todo valor vem de variável de ambiente ou de um arquivo indicado em `NOME_ARQUIVO`, e a partida falha mostrando todos os problemas juntos. Nenhum segredo vai no repositório (`.env.example` só mostra os nomes).

- Negócio: `AMBIENTE` (`local`, `homologacao`, `producao`), `HOST`, `PORTA`, `TLS_CERTIFICADO`, `TLS_CHAVE`, `BANCO_HOST`, `BANCO_PORTA`, `BANCO_NOME`, `BANCO_USUARIO`, `BANCO_SENHA`, `BANCO_TLS` (`verify-full` obrigatório fora do local) e `BANCO_CA`, `TOPICO_BROKERS`, `TOPICO_NOME`, `TOPICO_AUTENTICACAO` (`iam` obrigatório fora do local), `AWS_REGION`, `ARGON2_*` (podem subir, nunca descer abaixo do desenho), `LIMITADOR_*`.
- Interfaces: `AMBIENTE`, `HOST`, `PORTA`, `TLS_CERTIFICADO`, `TLS_CHAVE`, `ORIGEM_PUBLICA` (origem https, sem barra final), `NEGOCIO_URL`, `NEGOCIO_CA`, `NEGOCIO_NOME_TLS`, `DIRETORIO_WEB`.

## Rotinas de operação

`node apps/negocio/src/operacao/tarefa.ts <rotina>`, uma por tarefa avulsa, cada uma com as credenciais do próprio papel:

| Rotina            | Para que serve                                                                                                                                                               |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `preparar-banco`  | Cria os cinco papéis e o esquema; grava as senhas geradas no Secrets Manager                                                                                                 |
| `migrar`          | Aplica as migrações (papel Migração), antes de cada versão nova                                                                                                              |
| `criar-topico`    | Cria e descreve o tópico (a criação automática fica desligada)                                                                                                               |
| `carregar-contas` | Carga externa de contas (`ARQUIVO_DE_CONTAS`, JSON); nunca regrava senha de conta existente                                                                                  |
| `recuperar`       | Passo 5 do roteiro de restauração: lê o tópico e marca `publicacaoIncerta` só nos processos que continuam em Enviado para Backoffice (`--confirmar` grava; sem ele só lista) |

## Imagens

```
docker build -f apps/negocio/Dockerfile -t cadastro-negocio:<commit> .
docker build -f apps/interfaces/Dockerfile -t cadastro-interfaces:<commit> .
docker build -f apps/negocio/operacao.Dockerfile -t cadastro-operacao:<commit> .
```

## Contratos

`apps/negocio/contratos/c1-openapi.yaml` (C1) e `c2-asyncapi.yaml` (C2) são gerados dos mesmos esquemas que o código usa (`npm run contratos`); um teste falha se estiverem fora de dia. O programa de negócio é o dono dos contratos.

## O que não foi validado nesta máquina

Sem Docker, sem Terraform e sem Kafka aqui, estes itens foram escritos mas **não executados**:

- Os três Dockerfiles e o `compose.yaml` (conferir o build e a subida na CI ou numa máquina com Docker).
- Todo o Terraform em `infra/terraform` (`terraform fmt`, `validate` e revisão do `plan` antes de qualquer `apply`; nada foi aplicado). Pendências conhecidas: domínio e certificado ACM, conta e CIDR, endereço de conexão do MSK (`topico_brokers`), papéis IAM das pessoas que acionam a carga e a redefinição, e a estimativa de custo em `sa-east-1` antes do primeiro `apply`.
- A publicação real no Kafka e a renovação do token IAM do MSK pela biblioteca (`@confluentinc/kafka-javascript`): o publicador real só foi testado contra um endereço sem conexão; a verificação com `KAFKA_BROKERS` precisa ser rodada onde houver um Kafka.
- As rotinas `criar-topico`, `recuperar` (leitura do tópico) e `preparar-banco` (Secrets Manager) contra serviços reais.
