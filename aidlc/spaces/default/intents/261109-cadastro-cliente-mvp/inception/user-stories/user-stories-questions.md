# Histórias de Usuário — Perguntas

Os requisitos (`inception/requirements-analysis/requirements.md`) já dizem o que o sistema faz: FR1 a FR10 e NFR1 a NFR9. As perguntas abaixo definem como transformá-los em histórias: quem são os usuários, como agrupar, de que tamanho e com qual prioridade. A divisão final do MVP será decidida em Delivery Planning; a prioridade das histórias só informa essa decisão. Escolha a opção que vale, ou escreva a sua.

## Q1. [Produto] Quais personas devem ter histórias?

O PRD tem dois perfis de usuário (Setor de Cadastro e Backoffice). A equipe técnica carrega as contas (FR1.4) e as outras áreas recebem a mensagem do tópico (FR6), mas nenhuma das duas usa as telas.

A. Duas personas: Analista do Setor de Cadastro e Analista do Backoffice. A carga de contas e o consumo do tópico entram como critérios e restrições, sem persona própria
B. Quatro personas: as duas acima, mais a Equipe técnica (carga de contas) e a Área consumidora do tópico (recebe e ignora repetições)
C. Not yet defined
X. Other (please specify)

[Answer]:

## Q2. [Produto] Como organizar as histórias?

O time quer primeiro um esqueleto de ponta a ponta: entrar, cadastrar, enviar ao Backoffice, aceitar e publicar (team-practices.md, Walking Skeleton).

A. Por fluxo de trabalho, na ordem da jornada: acesso, consulta de CPF, cadastro e rascunho, envio, decisão do Backoffice, publicação, depois pedidos de alteração, cancelamento e reabertura, descarte, status e histórico
B. Por persona: primeiro tudo do Setor de Cadastro, depois tudo do Backoffice
C. Por área funcional, uma seção para cada FR1 a FR10
D. Not yet defined
X. Other (please specify)

[Answer]:

## Q3. [Produto] Qual o tamanho de cada história?

Histórias menores são mais fáceis de testar e estimar; histórias maiores reduzem a quantidade de texto para revisar.

A. Média: uma história por capacidade que o usuário percebe (cerca de 25 a 30 histórias), com 3 a 6 critérios de aceite cada
B. Grande: uma história por grupo de requisitos (cerca de 12 a 15 histórias), com mais critérios cada
C. Not yet defined
X. Other (please specify)

[Answer]:

## Q4. [Produto] Qual a prioridade (MoSCoW) das histórias?

O escopo diz que o MVP cobre todo o PRD v7. A prioridade aqui só ordena e informa o corte que Delivery Planning fará; ela não retira nada do MVP.

A. Must: primeiro processo de ponta a ponta, perfis, segregação de funções e publicação. Should: alteração, cancelamento, reabertura, descarte e aviso de edição simultânea. Could: troca do CPF durante a edição (FR3.7 e FR3.8)
B. Tudo Must, porque o MVP cobre todo o PRD v7
C. Not yet defined
X. Other (please specify)

[Answer]:

## Q5. [Negócio] O Setor de Cadastro pode salvar a correção de um processo Devolvido sem reenviar?

A revisão de Requisitos apontou a lacuna (R-01): FR3.3 trata o rascunho e FR3.6 diz que o Devolvido é editável, mas nenhum requisito diz se a correção pode ser salva antes do reenvio.

A. Pode: salva a correção e o processo continua em Devolvido até o reenvio
B. Não pode: a correção só vale quando é reenviada ao Backoffice
C. Not yet defined: registrar como pergunta aberta nas histórias
X. Other (please specify)

[Answer]:

## Q6. [Negócio] O que fazer com as outras lacunas da revisão de Requisitos (R-02 a R-09)?

Entre elas: ciclo de vida das credenciais (senha inicial, reset, bloqueio, desativação), horário exato de NFR2, regra do telefone, destinatário do alerta e RN18. Você aprovou os requisitos assim mesmo.

A. Escrever as histórias só com o que foi aprovado e listar as lacunas como perguntas abertas em `stories.md`, para decidir nas etapas seguintes
B. Resolver agora as lacunas de credenciais e do alerta, por conversa, e incluí-las nas histórias
C. Not yet defined
X. Other (please specify)

[Answer]:

## Q7. [Segurança] Como funciona a senha das contas carregadas pela equipe técnica? (lacuna R-03, aberta pela Q6)

A. A equipe técnica define uma senha inicial na carga; o usuário é obrigado a trocá-la no primeiro acesso; o esquecimento é resolvido pela equipe técnica, que redefine a senha por fora do sistema; a conta é bloqueada por 15 minutos após 5 tentativas erradas; a desativação de uma conta também é feita pela equipe técnica, na carga
B. O sistema tem a tela "esqueci minha senha", com redefinição por e-mail; o resto como na opção A
C. Not yet defined
X. Other (please specify)

[Answer]:

## Q8. [Operação] Quem recebe o alerta de falha na publicação e como? (lacuna R-06, aberta pela Q6)

A. A equipe técnica, por e-mail, em até 15 minutos depois de a publicação falhar, em horário comercial
B. A equipe técnica, por e-mail, a qualquer hora, assim que a publicação falhar
C. Not yet defined
X. Other (please specify)

[Answer]:

## Consolidated Summary Confirmation

- Q1: duas personas, Analista do Setor de Cadastro e Analista do Backoffice
- Q2: histórias organizadas por fluxo de trabalho, na ordem da jornada
- Q3: tamanho médio, cerca de 25 a 30 histórias, com 3 a 6 critérios de aceite cada
- Q4: Must para o primeiro processo ponta a ponta, perfis, segregação e publicação; Should para alteração, cancelamento, reabertura, descarte e edição simultânea; Could para a troca do CPF na edição (FR3.7 e FR3.8)
- Q5: a correção de um processo Devolvido só vale quando é reenviada; não há salvamento intermediário
- Q6: resolver agora as lacunas de credenciais e do alerta; as demais lacunas da revisão ficam como perguntas abertas
- Q7: o sistema oferece "esqueci minha senha" com redefinição por e-mail; a carga de contas pela equipe técnica define a senha inicial
- Q8: alerta por e-mail à equipe técnica assim que a publicação falhar, a qualquer hora

Does this all look correct before I generate the user stories?

- Looks correct
- Request changes

[Answer]: Looks correct
