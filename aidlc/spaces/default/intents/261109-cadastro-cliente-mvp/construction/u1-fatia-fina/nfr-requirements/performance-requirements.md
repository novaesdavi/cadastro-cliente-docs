# Requisitos de Desempenho — u1-fatia-fina

Fontes: `requirements.md` (NFR1, NFR3), `functional-spec.md` (fluxos F1 a F5), `rules.md` (BR1.10, BR4.6, BR6.5), `contract-summary.md` (tempos de C1 e C2) e `nfr-requirements-questions.md` (Q3).

| ID | Requisito | Como se verifica |
|---|---|---|
| NFR3.1 | Em 95% das ações, a resposta chega à tela em até 2 segundos: consultar CPF (as duas chamadas somadas), enviar um cadastro, abrir a fila e abrir a análise. | Teste de carga de NFR3.4, medido da ação até a tela responder, sem a rede do usuário [assumption] |
| NFR3.2 | A entrada no sistema responde em até 2 segundos em 95% das vezes, já com o custo da proteção de senha de NFR4.2 [assumption]. | Mesmo teste de carga |
| NFR3.3 | O aceite fica fora da meta de 2 segundos, porque depende do tópico. A espera pela publicação é limitada a 10 segundos [assumption], e a interface espera até 15 segundos pela resposta [assumption]. Com o tópico respondendo, o aceite leva até 3 segundos em 95% das vezes [assumption]. | Teste com o tópico normal e com o tópico sem resposta |
| NFR3.4 | O teste de carga usa uma base com 1.000 cadastros (Q3), 20 usuários ativos ao mesmo tempo [assumption] e ritmo de pelo menos 50 cadastros completos por hora [assumption]. Cada cadastro completo tem entrada quando necessária, consulta, envio, abertura da fila, análise e aceite. O teste dura 1 hora, ou mais até haver 200 amostras de cada ação de NFR3.1 [assumption], num ambiente publicado igual ao de produção, com o MSK real [assumption]. A ferramenta de carga mede as chamadas pelo programa de interfaces; durante a carga, um roteiro no navegador mede pelo menos 30 vezes cada ação, da ação até a tela [assumption]. As duas medições precisam cumprir a meta. | Roteiro de carga executado antes da primeira publicação em produção |
| NFR3.5 | A leitura da sessão atual (BR1.10), feita a cada recarga de página e ao receber 403, responde em até 1 segundo em 95% das vezes [assumption], e a fila com o nome de quem enviou (BR4.6) entra na meta de 2 segundos de NFR3.1. | Mesmo teste de carga, com amostras da leitura da sessão e da fila |
| NFR1.1 | A fatia fina atende 50 cadastros por dia sem fila de processamento nem cache. | Mesmo teste de carga |

## Limites conhecidos

- A base do teste (1.000 cadastros) é menor que um ano de uso no volume máximo, cerca de 12.500. A meta não fica comprovada nesse tamanho. Quando a base passar de 1.000, o teste precisa ser repetido [assumption].
- A fila não tem paginação na U1 (BR4.6). Se passar de 200 processos pendentes [assumption], ela precisa de paginação.
- Consulta por CPF, busca de processos por cliente e fila por status precisam de índices no banco.
