# Dependências de fora do time — Sistema de Cadastro de Novos Clientes (MVP)

Este documento lista o que está fora do time e pode atrasar a construção, e em que Bolt (passo de construção sobre uma unidade, ver `bolt-plan.md`) cada item pesa. Por Q6 (A), esta é a lista completa conhecida.

| # | Dependência | Dono | Prazo | Bolt que bloqueia | Se atrasar |
|---|---|---|---|---|---|
| D1 | Áreas que recebem o tópico e o formato da mensagem `CadastroAceito` | ainda sem nome (as áreas receptoras) | sem prazo combinado | B1 (a publicação) e B2 (falha e incerteza) | Usar um tópico simulado e o formato proposto em `contract-summary.md`; registrar o risco de o formato mudar |
| D2 | Provedor de e-mail e endereço da equipe técnica que recebe o alerta | ainda sem nome (equipe técnica) | sem prazo combinado | B6 (acesso e alertas) | Usar envio simulado; só B6 fica sem o e-mail real |
| D3 | Carga das contas de usuário pela equipe técnica | equipe técnica | antes do uso real | uso real do sistema, não a construção | Usar contas de teste; atrasa só a entrada em uso |
| D4 | Quem conduz o PRD e aprova a publicação em produção | ainda sem nome (`team.md`, Deployment) | antes da primeira publicação em produção | publicação em produção, depois da construção | A publicação em produção espera a nomeação |
| D5 | Conta AWS da empresa, sem serviço de aplicação em uso hoje (C04) | ainda sem nome | antes de qualquer ambiente real | publicação em qualquer ambiente, não a construção local | Construir e testar localmente; ambientes esperam a decisão de stack e de conta |

## Observações

- A stack ainda não foi escolhida (C09). Isso não é uma dependência externa, mas bloqueia o comando de verificação e a conta AWS de fato; precisa ser decidida antes de B1 começar a gerar código.
- Nenhuma dependência impede o início da construção se tópico e e-mail forem simulados.

## Assumptions & Open Questions

- [assumption] Nenhum dos donos acima tem nome nem prazo; precisam ser confirmados pela pessoa.
- Pergunta aberta: o congelamento de fim de ano (dezembro a 10 de janeiro) impede publicações; se D1 chegar nesse período, a integração real só entra depois.

## Sources

- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/delivery-planning/delivery-planning-questions.md`: Q6.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/contract-design/contract-summary.md`: tópico, e-mail e perguntas em aberto.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/practices-discovery/team-practices.md`: congelamento, aprovação de produção, conta AWS.
