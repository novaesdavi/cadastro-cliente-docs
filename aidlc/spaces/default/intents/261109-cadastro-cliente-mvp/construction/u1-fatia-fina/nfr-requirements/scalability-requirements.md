# Requisitos de Escalabilidade — u1-fatia-fina

Fontes: `requirements.md` (NFR1, suposição A1), `functional-spec.md`, `rules.md`, `contract-summary.md` e `nfr-requirements-questions.md`.

| ID | Requisito | Como se verifica |
|---|---|---|
| NFR1.2 | O sistema suporta até 20 usuários e 50 cadastros por dia com uma instância de cada programa e um banco. Não há meta de crescimento automático. | Teste de carga de NFR3.4 |
| NFR1.3 | Passar de 20 usuários ou de 50 cadastros por dia exige rever NFR1 e NFR3. | Acompanhamento do volume pelas métricas |
| NFR1.4 | O programa de negócio não guarda estado na memória: sessões, tentativas e consultas ficam no banco. Assim, é possível ter mais de uma instância sem mudar o desenho. | Revisão do código e teste com reinício no meio do fluxo |

## Crescimento dos dados (estimativa)

| Dado | Por dia no volume máximo | Por ano (cerca de 250 dias úteis) |
|---|---|---|
| Clientes e processos | até 50 | cerca de 12.500 |
| Registros de histórico, perto de 30 por cadastro novo aceito | até 1.500 | cerca de 375.000 |
| Mensagens no tópico, fora repetições | até 50 | cerca de 12.500 |

Esses números não exigem particionamento no banco. Sessões e consultas encerradas podem ser apagadas, porque não são dados do cadastro [assumption].

## Tópico

O volume é muito pequeno para um serviço Kafka. O dimensionamento deve ser o menor que atenda à disponibilidade e à segurança pedidas; o modelo (sob demanda ou com capacidade fixa) e o custo são decididos em Infrastructure Design. A chave de cada mensagem é o Id Cliente, para as mensagens de um mesmo cliente ficarem na mesma partição, na ordem em que foram publicadas [assumption]. Repetições continuam possíveis, e quem consome ignora o idProcesso repetido.
