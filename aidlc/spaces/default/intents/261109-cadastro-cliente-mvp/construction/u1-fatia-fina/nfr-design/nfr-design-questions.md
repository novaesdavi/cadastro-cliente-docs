# Perguntas do Desenho Não Funcional — u1-fatia-fina

Entram aqui só as escolhas que os documentos aprovados deixaram para o NFR Design. Metas, linguagem, banco e tópico já estão decididos.

## Q1. [Desenvolvedor] Como a sessão viaja entre o navegador e os programas

O contrato entre interfaces e negócio (C1) usa um cookie só como marcador e deixa a escolha para esta etapa. A sessão fica no servidor em qualquer opção.

A. Cookie de sessão inacessível a scripts, só em conexão cifrada e restrito ao próprio site, com proteção contra requisição forjada; o programa de interfaces o repassa ao de negócio (Recommended)
B. Identificador em cabeçalho, guardado só na memória do navegador; recarregar a página exige entrar de novo
C. Cookie entre o navegador e as interfaces; cabeçalho entre as interfaces e o negócio
X. Other (please specify)

[Answer]: A

## Q2. [Desenvolvedor] Como evitar que o CPF apareça nos registros de acesso

Hoje o contrato C1 consulta o CPF no endereço (`GET /clientes?cpf=`), e endereços costumam ser gravados em registros de acesso de componentes no meio do caminho. O requisito de segurança (NFR4.10) proíbe CPF em qualquer log.

A. Trocar por uma consulta que envia o CPF no corpo do pedido (`POST /clientes/consultas`), o que ajusta o contrato C1 (Recommended)
B. Manter o contrato e configurar cada componente para omitir ou desligar o registro do endereço
X. Other (please specify)

[Answer]: A

## Q3. [Operações] Como o programa de negócio se identifica no tópico (Amazon MSK)

O tópico exige conexão cifrada, identidade própria com permissão mínima e uma identidade separada, só de leitura, para a recuperação (NFR4.11). O mecanismo ficou para esta etapa.

A. Permissões da própria AWS (IAM): não há senha de tópico para guardar; o tópico local de teste não usa esse mecanismo (Recommended)
B. Usuário e senha (SASL/SCRAM), com o segredo num cofre
C. Certificados dos dois lados (mTLS)
X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Q1, sessão: cookie inacessível a scripts, só em conexão cifrada e restrito ao próprio site, com proteção contra requisição forjada; o programa de interfaces o repassa ao de negócio.
- Q2, CPF nos registros de acesso: a consulta passa a ser `POST /clientes/consultas`, com o CPF no corpo do pedido, o que ajusta o contrato C1.
- Q3, identidade no tópico: permissões da AWS (IAM) no Amazon MSK; o tópico local de teste não usa esse mecanismo.

Does this all look correct before I generate the artifact?

- Looks correct
- Request changes

[Answer]: Looks correct
