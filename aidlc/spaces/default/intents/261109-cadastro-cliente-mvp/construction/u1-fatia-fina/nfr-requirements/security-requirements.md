# Requisitos de Segurança — u1-fatia-fina

Fontes: `requirements.md` (NFR4, NFR5, NFR6), `functional-spec.md`, `rules.md` (BR1.1 a BR1.10, BR6.6) e `contract-summary.md` (C1 e C2).

## Autenticação e sessão

| ID | Requisito | Como se verifica |
|---|---|---|
| NFR4.1 | Toda operação exige sessão válida, exceto entrar (BR1.3) e a verificação de saúde (NFR7.3). A saúde só é alcançada pela rede interna e pelo monitoramento, e responde apenas se o programa e cada dependência estão funcionando, sem versões, endereços nem erros [assumption]. | Teste de cada operação sem sessão, com sessão encerrada e com conta desativada; teste do conteúdo da resposta de saúde |
| NFR4.2 | A senha é guardada só como resultado de uma função lenta e com sal, própria para senhas. Nunca aparece em log, resposta ou mensagem. O formato em que a carga externa entrega a senha inicial segue o mesmo método. | Inspeção do armazenamento e dos logs em teste |
| NFR4.3 | A sessão fica no servidor, tem identificador não adivinhável e encerra com 15 minutos sem uso ou ao sair (BR1.6). A leitura da sessão atual, usada ao recarregar a página (BR1.10), não renova esse prazo: uma página aberta e sem ação da pessoa não mantém a sessão viva [assumption]. Um identificador novo é criado a cada entrada. A forma de transporte é decidida em NFR Design. Se for cookie, ele é inacessível a scripts, só trafega cifrado e tem proteção contra requisição forjada por outro site. | Testes de prazo com relógio controlado e de reutilização de sessão encerrada; teste de que a leitura da sessão atual não muda o prazo |
| NFR4.4 | Cinco erros seguidos bloqueiam o login por 15 minutos, com a mesma resposta para toda recusa (BR1.2, BR1.5). | Testes de bloqueio, inclusive com login inexistente e tentativas simultâneas |

## Autorização

| ID | Requisito | Como se verifica |
|---|---|---|
| NFR4.5 | O perfil é conferido no programa de negócio a cada chamada (BR1.7, BR1.9), mesmo que a tela já esconda a ação. A interface não é fonte de confiança, inclusive na consulta que ela monta com duas chamadas e nos perfis que recupera ao recarregar a página: a leitura da sessão atual (BR1.10) só informa o menu, e cada operação confere o perfil de novo. | Matriz de operação por perfil testada com chamada direta |
| NFR4.6 | Até a U4, o aceite não confere quem enviou. Essa é uma limitação conhecida da U1: um usuário com os dois perfis pode aceitar o próprio envio. A U1 não deve ir para produção com usuários reais antes da U4 [assumption]. | Registro no checkpoint da fatia fina |

## Proteção de dados

| ID | Requisito | Como se verifica |
|---|---|---|
| NFR4.7 | Todo tráfego é cifrado: navegador e interfaces, interfaces e negócio, negócio e banco, negócio e tópico. | Configuração conferida em cada ambiente publicado |
| NFR4.8 | Nenhuma credencial ou segredo fica no código ou no repositório. Eles são lidos na execução, de um cofre de segredos nos ambientes publicados. | Verificação de segredos na CI [assumption] |
| NFR4.9 | Toda entrada é validada no programa de negócio. O acesso ao banco usa parâmetros, nunca texto concatenado. Texto digitado é mostrado como texto, nunca interpretado. | Testes com marcação e com caracteres especiais |
| NFR4.10 | CPF, nome, contatos, endereço, senha, identificador de sessão e o login digitado numa entrada recusada não aparecem em log, mensagem de erro técnica ou métrica. Isso vale para os dois programas, para o banco e para os componentes no meio do caminho. O banco é configurado para não registrar valores nem o detalhe dos erros, que numa violação de CPF único traria o CPF [assumption]. Como o contrato C1 passa o CPF no endereço da consulta, os registros de acesso precisam omiti-lo; NFR Design decide como. | Teste que procura um CPF conhecido em todos esses logs, incluindo o envio de um CPF repetido |
| NFR4.11 | No tópico, só o programa de negócio publica, com identidade própria e o mínimo de permissão. Há uma identidade separada, só de leitura, para o roteiro de recuperação. Nenhuma assinatura é anônima. Quais áreas podem ler é definido junto com elas. | Configuração do tópico conferida |
| NFR4.13 | O banco e o tópico não têm acesso público, e o programa de negócio só é alcançado pelo programa de interfaces e pelo monitoramento [assumption]. Se as interfaces ficam na internet ou só na rede da empresa é uma pendência para Infrastructure Design, com decisão da equipe técnica, que ainda não tem responsável nomeado. | Configuração de rede conferida em cada ambiente publicado |
| NFR4.14 | O número de cálculos de senha ao mesmo tempo é limitado, para muitas entradas seguidas não pararem as demais operações [assumption]. | Teste de muitas entradas com logins diferentes durante o uso normal |
| NFR4.15 | A carga externa de contas usa identidade própria, com permissão só sobre as contas, por canal cifrado. Reaplicada depois de uma restauração, ela atualiza contas, perfis e desativações, sem redefinir senhas [assumption]. | Conferência das permissões e do roteiro de carga |
| NFR4.12 | Dependências com vulnerabilidade crítica conhecida bloqueiam o merge [assumption]. | Verificação na CI |
| NFR5.1 | Cada mudança de dado ou de status entra no histórico na mesma transação (BR6.6). O programa não tem operação para alterar nem apagar histórico, e o acesso dele à tabela de histórico só permite ler e acrescentar [assumption]. | Teste de falha na gravação do histórico e conferência das permissões |
| NFR6.1 | No MVP não há mascaramento, prazo de guarda nem exclusão automática. A análise da LGPD segue pendente. | Registro da pendência |
| NFR6.2 | Banco, cópias de segurança e tópico são cifrados em repouso [assumption]. | Configuração conferida em cada ambiente publicado |
| NFR6.3 | Ambientes que não são de produção usam só dados fictícios [assumption]. | Dados de teste gerados |

## Ameaças principais

| Ameaça | Resposta | Risco que sobra |
|---|---|---|
| Adivinhação de senha | NFR4.2, NFR4.4 | Alguém pode bloquear de propósito o login de outra pessoa; não há limite por origem na U1 |
| Muitas entradas para esgotar o processamento | NFR4.14 | As entradas podem ficar lentas ou recusadas durante o ataque; sem limite por origem na U1, risco aceito [assumption] |
| Ação sem permissão por chamada direta | NFR4.5 | A separação de funções só chega na U4 (NFR4.6) |
| Injeção e script em campos de texto | NFR4.9 | — |
| Vazamento de dados pessoais por log | NFR4.10 | Depende de revisão a cada log novo |
| Leitura ou escrita indevida no tópico | NFR4.7, NFR4.11 | As mensagens levam dados pessoais completos (NFR6.1) |
| Retorno a uma cópia antiga reativa contas ou sessões | A carga de contas é reaplicada e as sessões são encerradas após restaurar [assumption] | Bloqueios e trocas de senha do dia perdido voltam ao estado anterior |

## Conformidade

O sistema trata dados pessoais sujeitos à LGPD. A base legal, o prazo de guarda, o mascaramento e o atendimento aos direitos do titular não foram analisados e não podem ser dados como atendidos. A análise precisa de um responsável antes de a guarda ou a visibilidade dos dados mudar, e é recomendável antes de dados reais irem para produção [assumption].
