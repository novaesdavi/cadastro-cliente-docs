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
| Prazo | Nas operações comuns, conferido e renovado em um único `UPDATE` condicional, com o relógio do programa de negócio, que é substituível nos testes [assumption]. A leitura da sessão atual (abaixo) só confere, sem renovar |

### Leitura da sessão atual (BR1.10, NFR4.3, NFR4.5)

`GET /sessoes/atual` é usado pela tela ao recarregar a página, ao abrir outra aba e ao receber 403 `SEM_PERMISSAO`, para recuperar perfis e troca de senha obrigatória.

| Item | Decisão |
|---|---|
| Prazo | **Não renova.** Usa um `SELECT` com a mesma condição de validade do `UPDATE` (não encerrada e com menos de 15 minutos desde `ultimaAtividadeEm`), sem gravar nada. Uma página aberta e sem ação da pessoa não mantém a sessão viva [assumption] |
| Ponto de conferência | Passa pelo mesmo ponto único de autorização, com o indicador "não renova"; o único `UPDATE` de prazo fica fora desse caminho |
| Conteúdo | Só `idUsuario`, `nome`, `perfis` e troca obrigatória; nunca o identificador da sessão nem o hash da senha |
| Sem sessão ou vencida | 401 `SEM_SESSAO`; a tela leva ao login |
| Valor para a autorização | **Só informa o menu.** Cada operação confere de novo o perfil no negócio (NFR4.5); o que a tela recuperou nunca substitui essa conferência |
| Cache | `Cache-Control: no-store`, como toda resposta da API |
| Teste | Ler a sessão atual várias vezes e conferir que `ultimaAtividadeEm` não muda e que a sessão ainda vence no prazo original; ler com a conta desativada ou perfil removido e conferir que a resposta já reflete a mudança |

Nos ambientes locais, o acesso também é por HTTPS, com certificado de desenvolvimento, para o cookie se comportar como nos publicados [assumption].

**Alternativas recusadas:** identificador em cabeçalho guardado na memória (perde a sessão ao recarregar e fica ao alcance de scripts) e cookie convertido em cabeçalho no repasse (dois mecanismos sem ganho na U1).

### Proteção contra requisição forjada

Todas as condições valem para todo pedido que não seja `GET`, inclusive entrar, e são conferidas no servidor de interfaces:

1. `SameSite=Strict` no cookie.
2. Cabeçalho `Origin` igual ao endereço configurado do sistema; ausente ou diferente é recusado.
3. Cabeçalho próprio `X-Requisicao: interface` obrigatório.
4. Corpo aceito só como `application/json`.
5. CORS não é habilitado.

A recusa responde 403 `SEM_PERMISSAO` [assumption]. Nenhum `GET` muda dados. Os `GET` das demais rotas renovam o prazo da sessão; a leitura da sessão atual não renova.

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

O login tem no máximo 100 caracteres no esquema da rota; maior que isso é recusado como campo inválido, sem criar linha em `ControleDeTentativas` [assumption]. As linhas vencidas são apagadas pela limpeza de `scalability-design.md`, e o crescimento por logins inventados fica limitado por ela e pelo limitador de cálculos.

Toda recusa é a mesma `CREDENCIAIS_INVALIDAS` (BR1.2) e passa pelos mesmos passos. Bloqueio já vencido recomeça a contagem (BR1.5). Se no passo 3 o cálculo usou o resultado fixo e na releitura o bloqueio já venceu ou a conta voltou a estar ativa, a entrada é recusada sem contar erro [assumption].

A releitura impede que uma rajada paralela abra sessão depois que o quinto erro já bloqueou: a entrada é recusada mesmo com a senha certa. Os erros simultâneos são contados até o bloqueio.

## Autorização (NFR4.1, NFR4.5, NFR4.6)

- Um único ponto no programa de negócio, antes do tratamento de cada rota, faz na ordem: sessão válida, conta ativa, troca de senha pendente e perfil (BR1.3, BR1.4, BR1.7, BR1.9).
- **Isenção da troca de senha pendente:** a declaração de cada rota também diz se ela **exige troca de senha concluída** (padrão: exige). `GET /sessoes/atual`, `DELETE /sessoes` e `POST /senhas/troca` são declaradas como isentas, porque a primeira devolve justamente esse indicador (BR1.10) e as outras duas são o caminho para sair ou resolver a troca. As demais conferências (sessão válida, conta ativa) continuam valendo para elas. A matriz de rotas e os testes incluem um usuário com troca pendente chamando cada uma das três (deve funcionar) e uma rota comum (deve responder `TROCA_DE_SENHA_OBRIGATORIA`).
- Cada rota **declara** os perfis permitidos. Rota sem declaração faz o programa falhar ao iniciar, então nada fica aberto por esquecimento [assumption].
- **Perfis recuperados pela tela não são fonte de confiança** (NFR4.5): `GET /sessoes/atual` só alimenta o menu, e uma chamada direta com perfil insuficiente é recusada mesmo que a tela a ofereça. Ao receber 403 `SEM_PERMISSAO`, a tela lê a sessão atual de novo para o menu refletir a mudança de perfil.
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
- **Formulário guardado durante um novo login** (`functional-spec.md`, F2): os dados digitados ficam só na memória da página, sem sair dela. Nunca vão para `localStorage`, `sessionStorage`, cookie, endereço ou registro. São descartados ao enviar com sucesso, ao sair, ao fechar a página ou quando entra outro usuário (comparando `idUsuario` da nova sessão com o guardado); o CPF guardado só é consultado depois de nova entrada válida [assumption].
- O React mostra os textos como texto; inserir HTML cru é proibido por regra do linter.
- Cabeçalhos das interfaces: `Content-Security-Policy: default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`, `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`. Respostas da API levam `Cache-Control: no-store`.

## Permissões no banco (NFR4.15, NFR5.1)

| Papel | Pode |
|---|---|
| Migração | Alterar o esquema; usado só na publicação |
| Aplicação | Ler e gravar os dados de que precisa; em `RegistroHistorico`, **só ler e acrescentar**; sem alterar o esquema |
| Carga externa | Ler e criar contas e perfis; **`UPDATE` só nas colunas** `login`, `nome`, `email`, `perfis` e `situacao` (ou nas tabelas de perfil equivalentes); sem acesso às demais tabelas |
| Redefinição de senha inicial | Só após restauração (`reliability-design.md`, passo 6): `UPDATE` das colunas `senhaProtegida` e `senhaTemporaria` de uma conta, com uso registrado; assumido por pessoa autorizada, nunca pela aplicação ou pela carga |
| Recuperação | Ler processos, atualizar só `publicacaoIncerta` e encerrar sessões. O privilégio por coluna não restringe por valor de linha: **quem garante** que só processos em Enviado para Backoffice recebem a marca (NFR8.4) é o roteiro, com a condição de status no próprio `UPDATE`; um teste do roteiro confere que um processo aceito não é marcado |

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
| Leitura da sessão atual | `GET /sessoes/atual` é entregue na U1 (já prevista no contrato para a U2), sem renovar o prazo; o aviso antes do fim continua na U2 |
| Pedidos que não são `GET` | Exigem `X-Requisicao: interface` e `Origin` do sistema, entre navegador e interfaces |
| Códigos novos de `Erro` | `SERVICO_OCUPADO`, `SERVICO_INDISPONIVEL`, `ERRO_INTERNO` e `RESULTADO_DESCONHECIDO`, com os status e a classificação das rotas em "Contrato de erro" de `reliability-design.md`. Só acrescentam |

## Assumptions & Open Questions

- [assumption] Os itens marcados acima são padrões deste desenho.
- Risco aceito: sem limite por origem na U1, é possível bloquear o login de outra pessoa ou atrasar as entradas.
- Pergunta aberta: se as interfaces ficam na internet; a equipe técnica ainda não tem responsável nomeado.
- Pergunta aberta: como as áreas consumidoras obterão a identidade IAM de leitura.
