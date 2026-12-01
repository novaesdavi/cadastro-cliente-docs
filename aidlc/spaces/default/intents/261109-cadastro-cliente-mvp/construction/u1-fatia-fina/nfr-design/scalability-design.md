# Desenho de Escalabilidade — u1-fatia-fina

Fontes: `scalability-requirements.md`, `performance-requirements.md`, `security-requirements.md`, `reliability-requirements.md`, `observability-requirements.md`, `tech-stack-decisions.md`, `functional-spec.md` e `contract-summary.md`.

## Arquitetura

- Uma instância de cada programa e um banco (NFR1.2). Sem escala automática.
- Nenhum dos dois programas guarda estado de usuário na memória (NFR1.4): sessões, tentativas e consultas ficam no banco, então uma segunda instância não muda o desenho.
- Só o limitador de cálculos de senha é por instância. Com mais instâncias, o limite total cresce junto, e o balanceamento não precisa de afinidade de sessão.

**Alternativa recusada:** várias instâncias desde já. O custo não se justifica para 20 usuários, e a meta de disponibilidade não pede isso.

## Quando rever (NFR1.3)

| Sinal [assumption] | Ação |
|---|---|
| Mais de 20 usuários distintos ativos no dia | Rever NFR1 e NFR3 |
| Mais de 50 envios no dia | Rever NFR1 e NFR3 |
| Base acima de 1.000 cadastros | Repetir o teste de carga |
| Mais de 200 processos pendentes na fila | Paginar a fila |

Os sinais saem das métricas de `observability-design.md`; na U1 são conferidos por pessoas.

## Dados

- Sem particionamento. Cerca de 12.500 clientes e 375.000 registros de histórico por ano cabem com os índices de `performance-design.md`.
- O próprio programa apaga, de hora em hora e em lotes pequenos [assumption]:
  - sessões com `encerradaEm` há mais de 1 dia **ou** com `ultimaAtividadeEm` há mais de 1 dia mais 15 minutos (vencidas por inatividade e nunca mais usadas, sem `encerradaEm`), junto com suas consultas;
  - registros de `ControleDeTentativas` sem bloqueio vigente e com `ultimaTentativaEm` há mais de 1 dia. **`ultimaTentativaEm` é um atributo novo** (instante, obrigatório, atualizado a cada erro contado), acrescentado por este desenho ao modelo de `entities.md`.
- Falha na limpeza é registrada e não afeta os pedidos. A limpeza limita também o crescimento causado por tentativas com logins inventados.

## Identificadores (NFR2.4)

`idCliente` e `idProcesso` são gerados no programa de negócio como um número de até 19 dígitos: milissegundos desde 1970 multiplicados por 1.000.000, mais um valor aleatório de 0 a 999.999 de gerador criptográfico. Cabe em `bigint`, trafega como texto e tem restrição de unicidade; em colisão, gera outro e repete a gravação uma vez [assumption]. Não depende de contador no banco.

**Alternativa recusada:** UUID versão 7, que também atende, mas o desenho funcional e os requisitos tratam o identificador como número.

## Tópico

- Chave da mensagem: Id Cliente. 3 partições [assumption]. Aumentar partições depois muda a distribuição das chaves e pode quebrar a ordem por cliente, então exige combinar com as áreas.
- Capacidade: a menor que atenda a NFR8.1 e continue aceitando publicação com um nó fora. O modelo do MSK é de Infrastructure Design.

## Assumptions & Open Questions

- [assumption] Os itens marcados acima são padrões deste desenho.
