# Requisitos de Confiabilidade — u1-fatia-fina

Fontes: `requirements.md` (NFR2, NFR8), `functional-spec.md` (F3, F5), `rules.md` (BR4.1, BR5.1, BR6.4, BR6.5), `contract-summary.md` (falhas de C2) e `nfr-requirements-questions.md` (Q1, Q2, Q7).

## Disponibilidade e recuperação

| ID | Requisito | Como se verifica |
|---|---|---|
| NFR2.1 | Disponível de segunda a sexta, das 8h às 19h, horário de Brasília (Q1). Meta de 99% desse horário em cada período de 30 dias [assumption]. A parada para recuperar o banco, tratada em NFR2.3, fica fora desse cálculo e é acompanhada em separado [assumption]. Paradas fora do horário são permitidas. Feriados contam como dias comuns [assumption]. | A cada minuto do horário, uma verificação externa chama a saúde dos dois programas; conta como indisponível o minuto em que um deles não responde ou o negócio não alcança o banco [assumption]. O tópico fora não conta (NFR2.6) e é medido pelas publicações não confirmadas. O agendamento dessa verificação é definido em Observability Setup |
| NFR2.2 | Perda máxima de 1 dia de dados (Q2): cópia do banco pelo menos a cada 24 horas, guardada por 7 dias [assumption] e separada do banco principal. O resultado de cada cópia é registrado. Até existir aviso automático, a equipe técnica o confere a cada dia útil [assumption]. | Registro das cópias; restauração testada antes da primeira publicação em produção e depois a cada 6 meses [assumption] |
| NFR2.3 | Volta em até 1 dia útil depois de uma falha do banco (Q2): até as 19h do dia útil seguinte ao da falha [assumption]. | Tempo medido no teste de restauração |
| NFR2.4 | O idProcesso e o idCliente nunca se repetem, nem depois de restaurar uma cópia antiga (Q7). Eles não vêm de um contador guardado no banco: são números formados pelo instante da criação e por uma parte aleatória, com restrição de unicidade no banco [assumption para o idCliente e para o formato]. Trafegam como texto, para não perder precisão. | Teste de unicidade e de criação após restauração |
| NFR2.5 | O tópico guarda as mensagens por pelo menos 7 dias [assumption], para servirem de fonte na recuperação. | Configuração conferida |

## O que acontece depois de restaurar

1. O sistema volta com os dados da cópia, e as sessões são encerradas.
2. Antes de liberar o uso, a equipe técnica compara as mensagens do tópico do período perdido com os dados restaurados [assumption]. Ela usa uma identidade própria, só de leitura (NFR4.11). Para cada processo que está na cópia aguardando decisão e aparece no tópico, o roteiro grava `publicacaoIncerta` como verdadeira, só nos que continuam em Enviado para Backoffice (um processo aceito nunca tem a marca, NFR8.4), e registra quem executou, quando e quais idProcesso foram marcados [assumption].
3. Cadastros perdidos são redigitados à mão (Q7). Eles recebem novos identificadores, e as áreas podem receber um segundo cadastro novo do mesmo CPF.
4. Um processo marcado no passo 2 só pode ser aceito de novo, com o mesmo idProcesso. Com a marca regravada, a devolução (U4) continua bloqueada para ele.

**Riscos aceitos (Q7):** o histórico do período perdido não é recuperado, o que deixa NFR5 sem atendimento nesse intervalo; e as áreas podem receber o mesmo CPF com dois identificadores. Falta combinar com as áreas como tratar o segundo caso, e nomear quem executa o roteiro.

## Tolerância a falhas

| ID | Requisito | Como se verifica |
|---|---|---|
| NFR8.1 | Nos ambientes publicados, o tópico tem fator de replicação 3 e mínimo de 2 réplicas sincronizadas. O produtor pede confirmação de todas as réplicas sincronizadas e é idempotente. A eleição de uma réplica não sincronizada como líder fica desligada [assumption]. A publicação só conta como confirmada com essa resposta. A entrega é pelo menos uma vez, porque um novo aceite publica de novo. O tópico local de teste pode ter 1 réplica, com o mesmo pedido de confirmação. O tópico não tem meta própria de disponibilidade; o dimensionamento é o menor que atenda a estes valores e continue aceitando publicação com um nó fora [assumption]. | Configuração de cada ambiente publicado igual a estes valores; teste de publicação com o tópico local |
| NFR8.2 | A tentativa inteira, incluídas as repetições internas da biblioteca do tópico, cabe em 10 segundos [assumption]. O programa não repete sozinho. Passado o prazo, o resultado é "não confirmado", mesmo que a mensagem ainda possa chegar (BR6.5). | Teste com o tópico parado e lento |
| NFR8.3 | Nenhuma falha deixa gravação parcial: o envio é uma transação (BR4.1) e a conclusão do aceite é outra (BR5.1). | Testes que interrompem cada etapa |
| NFR8.4 | Dois aceites ao mesmo tempo nunca deixam um processo aceito com a marca `publicacaoIncerta`. A gravação da marca só vale se o processo ainda estiver em Enviado para Backoffice na versão vista, e a conclusão do aceite põe a marca em falso (BR5.1, BR6.5). Se a marca não puder ser gravada, nada é publicado. Esse desenho depende de gravar a marca não mudar `versao` (entities.md): assim a gravação final do aceite que chegou primeiro continua válida, mesmo que o outro aceite já tenha gravado a marca. | Teste com dois aceites simultâneos nas duas ordens possíveis, e com a conclusão de um entre a marca e a publicação do outro; o teste confere que a gravação final do primeiro aceite continua válida depois de o segundo gravar a marca e que `versao` não muda com a marca |
| NFR8.5 | Quando a publicação é confirmada e a gravação final do aceite falha, o processo continua em Enviado para Backoffice com a marca, a resposta é 500 `ERRO_INTERNO` pedindo novo aceite (BR5.1) e o evento é registrado com idProcesso (NFR7.6). O novo aceite publica de novo com o mesmo idProcesso (BR6.4). | Teste que derruba a gravação final depois da publicação confirmada |
| NFR2.6 | Com o tópico fora, entrar, consultar, cadastrar, enviar e ver a fila continuam funcionando; só o aceite falha. | Teste com o tópico parado |
| NFR2.7 | Com o banco fora, as operações falham com mensagem de erro, e o sistema volta sozinho em até 1 minuto depois que o banco volta [assumption]. Obter uma conexão tem prazo de 1 segundo e cada comando no banco, de 2 segundos [assumption]. No aceite, o negócio responde em no máximo 14 segundos, antes dos 15 da interface [assumption]; estourado esse prazo, responde erro, e vale o que estiver gravado (BR6.4). | Teste de queda, lentidão e retorno do banco |
| NFR2.8 | Os dois programas, ambos processos de servidor (ver `tech-stack-decisions.md`), voltam sozinhos depois de reiniciar, sem passo manual. | Teste de reinício |

A publicação dos ambientes é manual e segue o congelamento de fim de ano registrado nas práticas do time.
