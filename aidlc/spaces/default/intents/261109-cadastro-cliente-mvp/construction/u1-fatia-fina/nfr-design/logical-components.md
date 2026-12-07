# Componentes Lógicos — u1-fatia-fina

Fontes: `tech-stack-decisions.md`, `performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md`, `functional-spec.md` e `contract-summary.md`. Liga o desenho não funcional a Infrastructure Design, que escolhe onde cada componente roda.

## Visão

```mermaid
flowchart LR
  NAV["Navegador (React)"] -->|HTTPS| INT["Servidor de interfaces"]
  INT -->|HTTPS C1| NEG["Programa de negócio"]
  NEG -->|TLS| BD[("PostgreSQL")]
  NEG -->|"TLS e IAM (C2)"| TOP["Tópico Amazon MSK"]
  COF["Cofre de segredos"] -.-> INT
  COF -.-> NEG
  CAR["Carga externa de contas"] -->|TLS| BD
  REC["Roteiro de recuperação"] -->|"leitura (IAM)"| TOP
  REC -->|TLS| BD
  BD -.-> COP[("Cópias do banco")]
  INT -.-> LOG["Logs e métricas"]
  NEG -.-> LOG
  MON["Monitoramento"] -.->|saúde| INT
  MON -.->|saúde| NEG
```

<!-- Text fallback: o navegador fala por HTTPS com o servidor de interfaces, que fala com o programa de negocio. O negocio usa o PostgreSQL e publica no topico MSK com IAM. Os dois programas leem segredos do cofre e enviam logs. A carga externa grava contas no banco. O roteiro de recuperacao le o topico e ajusta o banco. O banco gera copias. O monitoramento chama a saude dos dois programas. -->

## Inventário

| Componente | Papel | Onde se aplicam os padrões |
|---|---|---|
| Aplicação no navegador | Telas; junta a consulta de CPF; lê a sessão atual ao recarregar e ao receber 403; guarda o formulário só na memória durante novo login | Prazos sem repetição, `idConsulta`, texto nunca como HTML, perfis lidos só para o menu |
| Servidor de interfaces | Entrega a aplicação e repassa; sem regra de negócio | Proteção contra requisição forjada, cabeçalhos, limite de corpo, `idPedido`, prazos, formato de erro |
| Programa de negócio | Acesso, Clientes, Processos, Historico e Publicacao | Autorização, validação, limitador de senha, prazos, transações, limite de publicações |
| PostgreSQL | Dados, sessões, tentativas e consultas | Índices e restrições, papéis, logs sem detalhe, cifra, cópias |
| Tópico MSK | Saída para as áreas | Replicação, retenção, IAM, chave por Id Cliente |
| Cofre de segredos | Credenciais do banco e certificados necessários | Leitura na inicialização |
| Logs e métricas | Registros e medidas derivadas | Lista fechada de campos |
| Cópias do banco | Recuperação | Separadas e cifradas |
| Carga externa de contas | Contas, perfis e desativações | Papel próprio no banco |
| Roteiro de recuperação | Reconciliação após restaurar | Identidade própria no tópico e no banco |
| Monitoramento | Chama a saúde | Acesso restrito às rotas de saúde |

## Dentro do programa de negócio

Publicacao é o único bloco que conhece o Kafka: expõe "publicar o cadastro aceito" e devolve confirmada ou não confirmada. Assim, a troca de biblioteca ou de tópico fica nele. Autorização, validação de entrada, registro de logs e prazos ficam em uma camada comum das rotas, usada por todos os blocos.

## Domínios de falha

| Componente que falha | Alcance | Para o quê continua |
|---|---|---|
| Servidor de interfaces | Todos os usuários | Nada pela tela |
| Programa de negócio | Todos os usuários | A aplicação carrega e mostra erro |
| Gravação final do aceite (só ela) | Um aceite | Nada além dele; o processo fica pendente com a marca e o novo aceite resolve (NFR8.5) |
| PostgreSQL | Todas as operações, inclusive entrar | Programas de pé, saúde em falha, volta sozinho |
| Tópico | Só o aceite | Entrar, consultar, cadastrar, enviar e fila |
| Cofre de segredos | Impede iniciar ou reiniciar | O que já está de pé |
| Logs e métricas | Perde visibilidade | Os pedidos seguem; a escrita de log não bloqueia a resposta |
| Carga externa | Contas novas e desativações atrasam | Contas existentes |
| Monitoramento | Disponibilidade deixa de ser medida | O sistema |

## Recursos compartilhados

| Recurso | Quem disputa | Proteção |
|---|---|---|
| Processador do negócio | Cálculo de senha e demais pedidos | Limite de 2 cálculos |
| Conexões do banco (10) | Todas as operações e a limpeza | Prazo de 1 s; nenhuma transação aberta durante senha ou publicação |
| Produtor do tópico | Aceites simultâneos | No máximo 5 publicações |
| Linha do processo | Aceites simultâneos do mesmo processo | Marca condicionada a status e versão, sem mudar `versao` (NFR8.4) |

## Pontos únicos de falha aceitos

Uma instância de cada programa e um banco (NFR1.2). O risco é aceito para a meta de 99% no horário comercial; a replicação do banco não é exigida, e a recuperação segue NFR2.2 e NFR2.3.

## Para Infrastructure Design

1. Onde rodam os dois programas, com reinício automático guiado por `/saude/vivo`.
2. Rede de NFR4.13, a exposição das interfaces e as rotas de saúde restritas.3. Balanceador, se houver: prazo acima de 15 s, sem repetição de pedidos e sem registrar corpo ou cookie.
4. Parâmetros do PostgreSQL de `security-design.md`, cópias e restauração.
5. Modelo e custo do MSK, que precisa aceitar IAM, com a configuração de `reliability-design.md`.
6. Papéis IAM, cofre de segredos e coleta de logs.
7. O caminho do verificador de disponibilidade: nas interfaces, pela entrada dos usuários com `/saude` liberada só para ele; no negócio, pela rede privada (`observability-design.md`).

## Assumptions & Open Questions

- Pergunta aberta: a exposição das interfaces depende de decisão da equipe técnica, ainda sem responsável nomeado.
