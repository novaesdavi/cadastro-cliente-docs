# Desenho de Segurança — u1-fatia-fina

Fontes: `security-requirements.md`, `performance-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md`, `tech-stack-decisions.md`, `functional-spec.md`, `contract-summary.md` e `nfr-design-questions.md` (Q1 a Q3).

## Sessão e autenticação

### Transporte da sessão (Q1)

| Item | Decisão |
|---|---|
| Cookie | `__Host-sessao`, com `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/`, sem `Domain` e sem data de expiração |
| Identificador | 32 bytes de gerador criptográfico, em base64url. O banco guarda só o SHA-256 dele em `idSessao` [assumption] |
| Repasse | O servidor de interfaces repassa ao negócio apenas esse cookie, e ao navegador apenas o `Set-Cookie` dele, sem ler, guardar ou registrar o valor |
| Entrada | Cria sempre um identificador novo e encerra o que veio no pedido, se houver |
| Fim | Ao sair ou após 15 minutos sem uso (BR1.6), marcado no banco; sair também apaga o cookie |
| Prazo | Conferido e renovado em um único `UPDATE` condicional, com o relógio do programa de negócio, que é substituível nos testes [assumption] |

Nos ambientes locais, o acesso também é por HTTPS, com certificado de desenvolvimento, para o cookie se comportar como nos publicados [assumption].

**Alternativas recusadas:** identificador em cabeçalho guardado na memória (perde a sessão ao recarregar e fica ao alcance de scripts) e cookie convertido em cabeçalho no repasse (dois mecanismos sem ganho na U1).

### Proteção contra requisição forjada

Todas as condições valem para todo pedido que não seja `GET`, inclusive entrar, e são conferidas no servidor de interfaces:

1. `SameSite=Strict` no cookie.
2. Cabeçalho `Origin` igual ao endereço configurado do sistema; ausente ou diferente é recusado.
3. Cabeçalho próprio `X-Requisicao: interface` obrigatório.
4. Corpo aceito só como `application/json`.
5. CORS não é habilitado.

A recusa responde 403 `SEM_PERMISSAO` [assumption]. Nenhum `GET` muda dados; o único efeito é renovar o prazo da sessão.

### Senha (NFR4.2, NFR4.14)

- **Argon2id** com 19 MiB de memória, 2 iterações e paralelismo 1, com sal por senha, no formato PHC, que guarda os parâmetros [assumption]. A carga externa entrega a senha inicial nesse formato.
- **Limite de cálculos:** 2 ao mesmo tempo por instância, com fila de até 20 pedidos e espera máxima de 2 segundos. Com o cálculo calibrado em até 150 ms (`performance-design.md`), uma rajada de 20 entradas juntas, os 20 usuários no início do expediente, é toda atendida em cerca de 1,5 s; o conjunto de threads do Node.js é fixado em 8, para o cálculo não ocupar todas [assumption]. O limite é configurável.
- **Excedente:** responde 503 com o código novo `SERVICO_OCUPADO`, antes de consultar a conta. A resposta não depende do login, então não revela nada sobre ele (BR1.2 trata de recusas de credencial). Não conta como erro de senha.
- **Critério de aprovação:** durante 100 entradas por segundo com logins diferentes por 60 segundos, as demais operações continuam cumprindo NFR3.1 [assumption].
- A troca de senha usa o mesmo limitador.
- **Mesmos parâmetros sempre:** os hashes das contas e o resultado fixo de comparação usam exatamente o mesmo conjunto Argon2id configurado. O resultado fixo é gerado na partida, de um valor aleatório; o roteiro de carga recusa hash com parâmetros diferentes. A calibração é feita antes da primeira carga de contas; mudar os parâmetros depois exige um plano para os hashes existentes [assumption].

### Entrada e bloqueio (NFR4.4)

Fluxo único, para todo pedido de entrada:

1. Obter vaga no limitador; sem vaga no prazo, `SERVICO_OCUPADO`.
2. Ler a conta e o bloqueio (da conta ou de `ControleDeTentativas`), sem decidir a resposta.
3. Fazer **exatamente um** cálculo, sem transação aberta, e liberar a vaga: contra o hash da conta quando ela existe, está ativa e não está bloqueada; contra o resultado fixo nos demais casos [assumption].
4. Em uma transação curta, travar a linha da conta (ou de `ControleDeTentativas`, criada com `INSERT ... ON CONFLICT`), **reler situação e bloqueio** e decidir pela tabela.

| Caso na releitura | Efeito | Resposta |
|---|---|---|
| Bloqueado, visto no passo 2 ou agora | Não conta e não estende o prazo (BR1.5) | recusa |
| Login inexistente | Conta o erro em `ControleDeTentativas`; o quinto bloqueia | recusa |
| Conta desativada | Não conta [assumption] | recusa |
| Senha errada | Conta o erro; o quinto bloqueia | recusa |
| Senha certa, ativa e sem bloqueio | Zera a contagem e abre a sessão | sucesso |

Toda recusa é a mesma `CREDENCIAIS_INVALIDAS` (BR1.2) e passa pelos mesmos passos. Bloqueio já vencido recomeça a contagem (BR1.5). Se no passo 3 o cálculo usou o resultado fixo e na releitura o bloqueio já venceu ou a conta voltou a estar ativa, a entrada é recusada sem contar erro [assumption].

A releitura impede que uma rajada paralela abra sessão depois que o quinto erro já bloqueou: a entrada é recusada mesmo com a senha certa. Os erros simultâneos são contados até o bloqueio.

## Autorização (NFR4.1, NFR4.5, NFR4.6)

- Um único ponto no programa de negócio, antes do tratamento de cada rota, faz na ordem: sessão válida, conta ativa, troca de senha pendente e perfil (BR1.3, BR1.4, BR1.7, BR1.9).
- Cada rota **declara** os perfis permitidos. Rota sem declaração faz o programa falhar ao iniciar, então nada fica aberto por esquecimento [assumption].
- As únicas rotas sem sessão são entrar e as de saúde.
- A matriz de rota por perfil é gerada dessas declarações e comparada nos testes com a matriz esperada.
- Até a U4, o aceite não confere quem enviou (NFR4.6). A limitação é registrada no checkpoint da fatia fina, e a U1 não vai para produção com usuários reais antes da U4.

## CPF fora dos endereços (Q2, NFR4.10)

A consulta C1 muda:

| Como estava | Como fica |
|---|---|
| `GET /clientes?cpf=` | `POST /clientes/consultas`, corpo `{ "cpf": "<11 dígitos>" }` |

- A resposta 200 e os erros 400, 401 e 403 não mudam, incluído o ajuste já feito pelo desenho funcional (`encontrado`, `idCliente`, `statusDoCliente`). O 200 é mantido porque a consulta não cria um recurso que se possa ler depois.
- O programa de negócio é o dono de C1, e o único consumidor é o programa de interfaces, ainda não construído; por isso a mudança não exige transição.
- Regra para as próximas unidades: nenhum dado pessoal vai em caminho ou parâmetro de endereço.
- O contrato aprovado não é reescrito. Code Generation segue este ajuste, junto com a tabela de ajustes de `functional-spec.md`.

### Logs sem dados pessoais

| Ponto | Controle |
|---|---|
| Programas | O log de pedido padrão do Fastify é desligado. O registro próprio aceita só uma **lista fechada de campos** (`observability-design.md`); corpo, cabeçalhos, cookie e endereço completo nunca entram. Usa o modelo da rota, como `/processos/:idProcesso` |
| Erros do banco | Registra só o código SQLSTATE e o nome da restrição. `message`, `detail`, parâmetros e o objeto de erro inteiro nunca são registrados |
| Erros de validação | A resposta e o log levam o nome do campo e a mensagem fixa, nunca o valor recebido |
| Erros não previstos e da biblioteca do tópico | Registra tipo e código, sem a mensagem original nem o conteúdo publicado. A pilha só entra sem a linha da mensagem [assumption] |
| PostgreSQL | `log_statement=none`, `log_min_duration_statement=-1`, `log_error_verbosity=terse` (sem o detalhe que traria o CPF repetido) e `log_min_error_statement=panic`; extensões de auditoria desligadas [assumption] |
| Intermediários | Não registram corpo. O transporte da senha e do CPF é sempre no corpo |

**Teste:** executar o fluxo completo com um CPF, um nome, um login recusado e uma senha conhecidos, incluindo um CPF repetido e uma queda do banco, e procurar esses valores nos logs dos dois programas e do banco.

## Identidades no tópico (Q3, NFR4.11)

| Identidade (papel IAM) | Permissões, só no cluster, no tópico e no grupo indicados |
|---|---|
| Programa de negócio | `Connect`, `DescribeTopic`, `WriteData`, `WriteDataIdempotently` |
| Recuperação | `Connect`, `DescribeTopic`, `ReadData`, `DescribeGroup`, `AlterGroup`; assumida por pessoa autorizada só durante a recuperação, com o uso registrado |
| Infraestrutura | Criar e configurar o tópico; não é usada pelos programas |

- Conexão cifrada, autenticação IAM do MSK com token temporário (SASL/OAUTHBEARER) gerado por `aws-msk-iam-sasl-signer-js`. Não há senha de tópico no cofre.
- Code Generation confere a renovação do token com `@confluentinc/kafka-javascript`. Se não atender, usa KafkaJS, a alternativa já considerada, e registra a troca [assumption].
- O tópico local usa conexão sem IAM. O modo é escolhido por configuração, e o programa recusa iniciar sem IAM e cifra quando o ambiente é publicado.
- A criação automática de tópicos fica desligada.
- **Consequência para as áreas:** quem consumir precisará de uma identidade IAM com leitura, o que envolve permissão entre contas se a área usar outra conta AWS. Isso entra na conversa já pendente com as áreas.

## Transporte, dados em repouso e segredos

- TLS nos quatro trechos (NFR4.7). A conexão com o banco usa `verify-full` e o certificado da autoridade configurada.
- Banco, cópias e tópico cifrados em repouso (NFR6.2).
- Segredos lidos na inicialização, de um cofre nos publicados e de arquivo local fora do repositório no desenvolvimento (NFR4.8). A CI roda a verificação de segredos.
- A CI roda a auditoria de dependências e falha com vulnerabilidade crítica (NFR4.12). Versões fixadas e arquivo de trava no repositório.

## Entrada e saída (NFR4.9)

- Cada rota do negócio tem esquema fechado do corpo e dos parâmetros. A conversão automática de tipos e a remoção silenciosa de campos do Fastify ficam desligadas: campo desconhecido ou tipo errado é recusado.
- Corpo limitado a 32 KiB nos dois programas [assumption].
- As regras BR2.1 e BR3.1 a BR3.4 rodam no negócio.
- Todo SQL usa parâmetros. Nomes de coluna e de ordenação nunca vêm da entrada.
- O React mostra os textos como texto; inserir HTML cru é proibido por regra do linter.
- Cabeçalhos das interfaces: `Content-Security-Policy: default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`. Respostas da API levam `Cache-Control: no-store`.

## Permissões no banco (NFR4.15, NFR5.1)

| Papel | Pode |
|---|---|
| Migração | Alterar o esquema; usado só na publicação |
| Aplicação | Ler e gravar os dados de que precisa; em `RegistroHistorico`, **só ler e acrescentar**; sem alterar o esquema |
| Carga externa | Ler e criar contas e perfis; **`UPDATE` só nas colunas** `login`, `nome`, `email`, `perfis` e `situacao` (ou nas tabelas de perfil equivalentes); sem acesso às demais tabelas |
| Recuperação | Ler processos, atualizar só `publicacaoIncerta` e encerrar sessões |

O privilégio por coluna do PostgreSQL vale também em `INSERT ... ON CONFLICT DO UPDATE`. Assim, o banco impede a carga de alterar `senhaProtegida`, `senhaTemporaria`, `tentativasErradas` e `bloqueadoAte` de conta existente; ela só define a senha inicial ao criar a conta. Um teste confere que o banco recusa cada uma dessas alterações.

## Conformidade (NFR6.1, NFR6.3)

Não há mascaramento, prazo de guarda nem exclusão automática no MVP, e a análise da LGPD segue pendente e sem responsável. Ambientes que não são de produção usam dados gerados; não se copia a base de produção para eles.

## Rede (NFR4.13)

Banco e tópico sem acesso público; o negócio só recebe das interfaces e do monitoramento. A exposição das interfaces (internet ou rede da empresa) segue pendente para Infrastructure Design.

## Ajustes ao contrato C1 vindos deste desenho

| Item | Ajuste |
|---|---|
| Consulta de CPF | `POST /clientes/consultas` no lugar de `GET /clientes?cpf=` |
| Esquema de segurança | O cookie se chama `__Host-sessao` |
| Pedidos que não são `GET` | Exigem `X-Requisicao: interface` e `Origin` do sistema, entre navegador e interfaces |
| Códigos novos de `Erro` | `SERVICO_OCUPADO`, `SERVICO_INDISPONIVEL`, `ERRO_INTERNO` e `RESULTADO_DESCONHECIDO`, com os status e a classificação das rotas em "Contrato de erro" de `reliability-design.md`. Só acrescentam |

## Assumptions & Open Questions

- [assumption] Os itens marcados acima são padrões deste desenho.
- Risco aceito: sem limite por origem na U1, é possível bloquear o login de outra pessoa ou atrasar as entradas.
- Pergunta aberta: se as interfaces ficam na internet; a equipe técnica ainda não tem responsável nomeado.
- Pergunta aberta: como as áreas consumidoras obterão a identidade IAM de leitura.
