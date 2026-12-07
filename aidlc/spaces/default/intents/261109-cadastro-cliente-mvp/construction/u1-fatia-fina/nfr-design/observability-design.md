# Desenho de Observabilidade — u1-fatia-fina

Fontes: `observability-requirements.md`, `performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `tech-stack-decisions.md`, `functional-spec.md` e `contract-summary.md`.

## Logs (NFR7.1, NFR7.2)

JSON em uma linha, na saída padrão, com `pino`, que acompanha o Fastify. A coleta é de Infrastructure Design.

**Lista fechada de campos.** Só estes podem ser registrados:

| Campo | Conteúdo |
|---|---|
| `instante`, `nivel`, `programa`, `evento` | sempre |
| `idPedido` | identificador do pedido |
| `idConsulta` | une as duas chamadas da consulta de CPF |
| `operacao` | método e modelo da rota |
| `resultado`, `codigoHttp`, `codigoErro`, `duracaoMs` | desfecho |
| `idUsuario`, `idProcesso`, `idCliente` | quando existirem |
| `tipoErro`, `codigoBanco`, `restricao`, `motivoTecnico`, `pilha` | diagnóstico, nas regras de `security-design.md` |
| `contagem` | valor de medida periódica |

Um teste falha se o registrador receber campo fora da lista [assumption]. `motivoTecnico` é um código de um conjunto fechado: `recusada`, `semResposta`, `semConexao`, `autenticacao`, `outro`.

- **Correlação:** as interfaces criam `idPedido` (aleatório), ignorando o que vier do navegador, e o enviam no cabeçalho `X-Id-Pedido`. O negócio o usa em todos os logs e o devolve na resposta.
- Todo erro é registrado uma vez, no ponto que o trata.
- Cada publicação não confirmada gera um registro de nível erro com `idProcesso`, instante e `motivoTecnico`, além da TentativaPublicacao (BR6.5). Esse evento, `publicacao.naoConfirmada`, é a fonte do sinal de alerta da U7.

### Aceite com publicação confirmada e gravação final falha (NFR7.6, NFR8.5)

- Evento `aceite.publicadoSemGravacao`, nível alto (acima de erro comum), com `idProcesso` e instante, **sem dados pessoais** e só com campos da lista fechada, `motivoTecnico` do conjunto fechado. É registrado uma vez, no ponto que trata a falha, antes de responder 500 `ERRO_INTERNO`.
- É o **único caso** em que o tópico pode ter recebido uma mensagem que o banco não registrou; por isso tem métrica própria e entra também na taxa de erros inesperados.
- Cada recusa de aceite por `PROCESSO_JA_DECIDIDO` ou `CONFLITO_DE_VERSAO` gera o evento `aceite.recusado`, com o `codigoErro`, para mostrar aceites simultâneos.

## Consulta de CPF como uma ação (NFR3.1)

A tela cria um `idConsulta` aleatório e o envia em `X-Id-Consulta` nas duas chamadas; as interfaces aceitam só o formato UUID e o registram. A duração da ação é calculada, para cada `idConsulta`, do início da primeira chamada ao fim da última, nas interfaces; sem a segunda chamada (CPF sem cadastro), é a da única. O percentil 95 é calculado sobre essas durações, nunca somando percentis [assumption].

## Métricas (NFR7.4)

Derivadas dos logs estruturados pelo serviço de logs, sem servidor de métricas próprio [assumption]. **Alternativa recusada:** expor um ponto de métricas em cada programa, que pede mais um componente para coletar.

| Métrica | Origem |
|---|---|
| Quantidade, taxa de erro e percentil 95 por operação | evento de fim de pedido, nos dois programas |
| Duração da consulta de CPF | `idConsulta`, acima |
| Publicações tentadas e não confirmadas | `publicacao.tentada`, `publicacao.naoConfirmada` |
| Entradas recusadas, bloqueios e excedentes do limitador | eventos de segurança |
| Usuários distintos ativos por dia | `idUsuario` distinto nos fins de pedido |
| Envios por dia | fim de pedido de envio com sucesso |
| Tamanho da fila | `fila.tamanho`, a cada abertura da fila |
| Aceites publicados sem gravação final | `aceite.publicadoSemGravacao` (NFR7.6) |
| Aceites recusados por simultaneidade | `aceite.recusado` com `PROCESSO_JA_DECIDIDO` ou `CONFLITO_DE_VERSAO` (NFR7.6) |
| Leitura da sessão atual | fim de pedido de `GET /sessoes/atual`, para o percentil 95 de NFR3.5 |
| Erros inesperados | respostas 5xx, exceto `PUBLICACAO_FALHOU`, sobre o total; `SERVICO_OCUPADO` entra e é mostrado também em separado; o `ERRO_INTERNO` depois de publicação confirmada entra aqui e também tem a métrica própria acima |

## Eventos de segurança (NFR7.5)

`seguranca.entrada`, `seguranca.recusa`, `seguranca.bloqueio`, `seguranca.acessoNegado` e `seguranca.limiteDeSenha`, com `idUsuario` quando o login existir. O login digitado nunca é registrado. A recusa de origem forjada entra como `seguranca.acessoNegado` [assumption].

## Rastreamento

Não há rastreamento distribuído: `idPedido` basta para dois programas. A publicação é a única saída externa e é registrada com duração e `idProcesso`.

## Saúde (NFR7.3)

Respostas só com estados, sem versões, endereços ou mensagens de erro. Sem sessão, alcançáveis só pela rede interna e pelo monitoramento; **o servidor de interfaces não repassa a saúde do negócio ao navegador**, e a rota de saúde das interfaces não é publicada para fora (Infrastructure Design).

| Rota | Resposta | Código |
|---|---|---|
| Negócio `/saude/vivo` | `{"programa":"ok"}` | 200 |
| Negócio `/saude` | `{"programa":"ok","banco":"ok|falha","topico":"ok|falha"}` | 503 só com banco em falha; tópico em falha mantém 200 |
| Interfaces `/saude/vivo` | `{"programa":"ok"}` | 200 |
| Interfaces `/saude` | `{"programa":"ok","negocio":"ok|falha"}` | 503 se não alcança o negócio (usa o `/saude/vivo` dele) |

O banco é conferido com uma consulta mínima de prazo de 1 s. O tópico é conferido pelos metadados, com prazo de 2 s, e o resultado vale por 30 s [assumption].

**Por onde o verificador entra** [assumption]. O verificador chama as duas rotas `/saude` a cada minuto do horário de NFR2.1:

- **Interfaces:** pelo **mesmo caminho de entrada dos usuários** (mesmo endereço, balanceador e certificado), com uma regra que libera `/saude` só para o verificador. Para os demais, a rota não existe. Assim, a medida percebe a queda do acesso, e não só do processo. Se as interfaces ficarem só na rede da empresa, o verificador fica dentro dela.
- **Negócio:** pela rede privada, com regra de rede que admite o verificador.

Limite da medida: uma queda só na rede de um grupo de usuários, fora do caminho do verificador, não é percebida.

## Indicadores, metas e avisos

| Indicador | Meta | Aviso [assumption] |
|---|---|---|
| Disponibilidade no horário de NFR2.1, classificada como em `reliability-design.md` | 99% em 30 dias | 1 hora acumulada |
| Ações de NFR3.1 em até 2 s | 95% em 30 dias | menos de 97% em um dia |
| Erros inesperados | menos de 1% dos pedidos em um dia | 0,5% |

**Na U1 ninguém é avisado automaticamente.** O e-mail de falha de publicação é da U2 e o sinal de alerta, da U7. Envio de avisos, painéis, prazo de guarda dos logs e escalonamento ficam para as etapas de infraestrutura e operação.

## Painel mínimo (para Observability Setup)

Disponibilidade no horário; percentil 95 por ação; erros inesperados; publicações não confirmadas; aceites publicados sem gravação final e aceites recusados por simultaneidade; recusas e bloqueios; usuários e envios por dia; tamanho da fila.

## Assumptions & Open Questions

- [assumption] Os itens marcados acima são padrões deste desenho.
- Pergunta aberta: quem recebe os avisos quando existirem.
