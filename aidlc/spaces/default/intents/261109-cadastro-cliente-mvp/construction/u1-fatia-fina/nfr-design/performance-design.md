# Desenho de Desempenho — u1-fatia-fina

Fontes: `performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md`, `tech-stack-decisions.md`, `functional-spec.md` e `contract-summary.md`.

## Estratégia

Para o volume da U1 não há cache de dados, fila de processamento nem réplica de leitura (NFR1.1). A meta se cumpre com índices, poucas idas ao banco e conexões reaproveitadas. Cache foi recusado porque sessão, perfil e situação da conta precisam ser lidos a cada chamada (BR1.9).

## Orçamento de tempo (NFR3.1, 95% das ações)

| Parte | Ações de leitura e envio |
|---|---|
| Interface: repasse | até 100 ms |
| Sessão e perfil | até 100 ms |
| Operação no banco | até 500 ms |
| Resposta e desenho da tela | até 500 ms |
| Folga | o restante dos 2 segundos |

São limites de projeto para achar onde está a demora, não metas separadas de aprovação [assumption]. Na consulta de CPF, as duas chamadas somam no mesmo orçamento.

## Leitura da sessão atual e fila com remetente (NFR3.5)

- **Leitura da sessão atual** (`GET /sessoes/atual`, BR1.10): meta de até 1 segundo em 95% das vezes. É uma leitura só, por chave (`Sessao(idSessao)`) com a conta e os perfis do usuário, sem gravação (não renova o prazo, `security-design.md`) e sem cálculo de senha, então cabe com folga no orçamento de 100 ms de sessão e perfil mais o repasse. Roda a cada recarga de página e a cada 403, volume pequeno para 20 usuários [assumption].
- **Fila com o nome de quem enviou** (BR4.6): continua em **uma** consulta, com o último envio de cada processo e o nome do usuário (`Usuario(idUsuario)`) por junção, sem consulta por processo. Entra na meta de 2 segundos de NFR3.1. O índice `Envio(idProcesso, enviadoEm)` serve ao último envio, e a junção usa a chave de `Usuario`.

## Entrada (NFR3.2)

O custo principal é o Argon2id (`security-design.md`). No ambiente publicado, cada cálculo precisa ficar em até 150 ms, para a rajada de 20 entradas caber no limitador [assumption]. Os parâmetros não descem abaixo dos definidos lá; se o tempo não couber, aumenta-se o processador. A conferência é feita antes da primeira carga de contas.

## Aceite (NFR3.3)

| Parte | Prazo |
|---|---|
| Negócio: prazo total | 14 s |
| Publicação | 10 s no máximo |
| Interfaces: espera pelo negócio | 14,5 s |
| Navegador: espera pelas interfaces | 15 s |

Com o tópico respondendo, a meta é 3 s em 95% das vezes. O produtor fica conectado desde o início do programa, e os metadados do tópico são carregados antes do primeiro aceite, para o primeiro não pagar a conexão. A regra de uso do prazo está em `reliability-design.md`.

## Banco

| Consulta | Índice ou restrição |
|---|---|
| Cliente por CPF | única em `Cliente(cpf)` |
| Processos de um cliente | `Processo(idCliente)` |
| Um processo aberto por cliente (BR4.5) | única parcial em `Processo(idCliente)` para os status abertos |
| Fila (BR4.6) | parcial em `Processo` para `enviadoParaBackoffice`; `Envio(idProcesso, enviadoEm)` |
| Sessão | chave em `Sessao(idSessao)` |
| Consulta feita (BR2.4) | única em `ConsultaRealizada(idSessao, cpf)` |
| Login | única no login de `Usuario` e em `ControleDeTentativas(loginInformado)` |

- A fila vem em **uma** consulta que já traz o último envio e quem enviou, sem uma consulta por processo.
- O histórico do envio e do aceite é gravado em uma única inserção com várias linhas.
- Não há paginação na U1. A métrica de tamanho da fila (`observability-design.md`) avisa ao passar de 200 pendentes [assumption].

## Conexões

| Recurso | Valor [assumption] |
|---|---|
| Conjunto de conexões do banco | máximo 10, mínimo 2, ociosa fechada em 10 min |
| Interfaces para o negócio | conexões HTTP mantidas abertas e reaproveitadas |
| Produtor do tópico | um por instância, de longa duração |

Nenhuma transação fica aberta durante o cálculo de senha ou a publicação.

## Entrega da aplicação

Arquivos gerados pelo Vite com nome com resumo do conteúdo, cache longo e compressão; a página inicial não é guardada em cache. As respostas da API não vão para cache.

## Teste de carga (NFR3.4)

- k6 contra o ambiente publicado igual ao de produção, com o MSK real, base de 1.000 cadastros gerados e 20 usuários virtuais.
- **Amostra mínima de 200 para todas as ações com meta de 95%**, inclusive entrada e aceite. Para isso, cada ciclo de usuário virtual entra de novo, e a prova roda pelo menos 4 horas no ritmo de 50 cadastros completos por hora, o que dá 200 aceites [assumption].
- A consulta de CPF é medida como um grupo com as duas chamadas.
- Um roteiro Playwright, durante a carga, mede pelo menos 30 vezes cada ação, da ação até a tela.
- Aprovação: percentil 95 até 2 s (ações de NFR3.1 e entrada) e até 3 s (aceite), nas duas medições.
- Amostras da leitura da sessão atual (mínimo de 200, em recargas simuladas e a cada 403) e da fila com remetente; aprovação: leitura da sessão até 1 s e fila até 2 s, no percentil 95 (NFR3.5).
- À parte: 20 entradas disparadas ao mesmo tempo, repetidas 10 vezes; nenhuma recebe `SERVICO_OCUPADO` e 95% respondem em até 2 s [assumption].
- À parte: tópico sem resposta, para conferir o fim do aceite dentro dos prazos.

## Assumptions & Open Questions

- [assumption] Os itens marcados acima são padrões deste desenho.
- Limite conhecido: 1.000 cadastros não comprovam a meta com um ano de uso; o teste se repete quando a base passar disso.
