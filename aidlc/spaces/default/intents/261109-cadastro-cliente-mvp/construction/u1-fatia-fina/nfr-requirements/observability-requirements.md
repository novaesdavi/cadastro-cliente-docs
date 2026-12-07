# Requisitos de Observabilidade — u1-fatia-fina

Fontes: `requirements.md` (NFR7, NFR2, NFR3), `functional-spec.md` (F5), `rules.md` (BR6.5) e `contract-summary.md`.

| ID | Requisito | Como se verifica |
|---|---|---|
| NFR7.1 | Os dois programas gravam logs estruturados com instante, nível, operação, resultado, duração e um identificador que acompanha o pedido da interface até o negócio. Sem dados pessoais (NFR4.10). | Teste que segue um pedido nos dois programas |
| NFR7.2 | Todo erro é registrado. Cada publicação não confirmada gera um registro de erro com idProcesso, instante e motivo técnico, além da TentativaPublicacao (BR6.5). | Teste com o tópico parado |
| NFR7.3 | Cada programa tem uma verificação de saúde. A do negócio informa separadamente o banco e o tópico, e o tópico fora não o marca como indisponível (NFR2.6). | Teste com cada dependência parada |
| NFR7.4 | Métricas mínimas: por operação, quantidade, taxa de erro e tempo no percentil 95; publicações tentadas e não confirmadas; entradas recusadas e bloqueios; usuários distintos ativos por dia, para NFR1.3. | Conferência das métricas após o teste de carga |
| NFR7.6 | Cada aceite com publicação confirmada e gravação final falha gera um registro de erro de nível alto, com idProcesso e instante e sem dados pessoais, e uma métrica própria; esse é o único caso em que o tópico pode ter recebido uma mensagem que o banco não registrou (NFR8.5). Cada recusa por `PROCESSO_JA_DECIDIDO` ou `CONFLITO_DE_VERSAO` no aceite também é contada, para mostrar aceites simultâneos. | Teste que derruba a gravação final depois da publicação confirmada e teste de dois aceites simultâneos |
| NFR7.5 | Eventos de segurança são registrados: entrada, recusa, bloqueio e acesso negado por perfil, com o idUsuario quando existir. | Testes de segurança |

## Indicadores e metas

| Indicador | Meta | Aviso antes de estourar [assumption] |
|---|---|---|
| Disponibilidade no horário de NFR2.1, medida como lá | 99% em 30 dias, sem contar a recuperação do banco [assumption] | 1 hora de indisponibilidade acumulada |
| Ações de NFR3.1 em até 2 segundos, medidas no programa de interfaces, com a consulta de CPF contada pelas duas chamadas | 95% em cada período de 30 dias [assumption] | Menos de 97% em um dia |
| Erros inesperados: respostas de falha do servidor, exceto `PUBLICACAO_FALHOU`, que é medido à parte; o `ERRO_INTERNO` depois de publicação confirmada (NFR7.6) conta aqui e também tem a métrica própria | menos de 1% dos pedidos em um dia [assumption] | 0,5% |

A medida em uso real não inclui o tempo de desenhar a tela; a meta completa de NFR3.1 é comprovada no teste de carga (NFR3.4).

## O que fica para depois

- O sinal de falha de publicação para alertas é da U7, e o e-mail à equipe técnica em até 1 minuto é da U2. **Na U1 ninguém é avisado automaticamente**: a falha aparece na tela do Backoffice, nos logs e nas métricas.
- O envio das metas e dos avisos, os painéis e o prazo de guarda dos logs são definidos nas etapas de infraestrutura e operação.
- Rastreamento distribuído completo não é exigido; o identificador de NFR7.1 basta para dois programas.
