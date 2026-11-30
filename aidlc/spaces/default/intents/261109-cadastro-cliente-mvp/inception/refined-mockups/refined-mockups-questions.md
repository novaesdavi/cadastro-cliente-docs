# Mockups Refinados — Perguntas

Os rascunhos da Ideação (`ideation/rough-mockups/wireframes.md`) já decidiram: só computador, visual simples e neutro sem sistema de design, WCAG 2.1 AA, todas as telas do PRD, formulário numa tela só e motivo em janela. Aqui só entram as decisões de design que ainda faltam depois das Histórias de Usuário. Escolha a opção que vale, ou escreva a sua.

## Q1. [Design] Em que formato entregar os mockups refinados?

Os rascunhos são desenhos de caracteres. O refinamento precisa mostrar estados (vazio, erro, carregando, sucesso) e textos reais com acentos.

A. Markdown com desenhos de caracteres detalhados por tela e por estado, com os textos reais em português
B. A opção A e, além dela, um protótipo HTML estático e navegável, para abrir no navegador
C. Not yet defined
X. Other (please specify)

[Answer]: B

## Q2. [Design] Como definir o visual, já que não há sistema de design nem stack escolhida?

A. Definir só um conjunto mínimo de decisões neutras (cores com contraste AA, fonte do sistema, espaçamentos, tamanhos de botão e de campo), sem escolher biblioteca de componentes
B. Adiar toda decisão visual até a escolha da stack, e só descrever os componentes por função
C. Not yet defined
X. Other (please specify)

[Answer]: X. Sistema com seriedade seguindo cores azul (#106EBE) e menta (#0FFCBE)

## Q3. [Design] Como avisar que a sessão está para encerrar (US1.3)?

A sessão encerra após 15 minutos parada. O aviso aparece 2 minutos antes (suposição de AC1.3.2) quando há dados não salvos.

A. Janela de diálogo que prende o foco, mostra o tempo restante e tem o botão "Continuar conectado"
B. Faixa fixa no topo da tela, com o tempo restante e o botão "Continuar conectado"
C. Not yet defined
X. Other (please specify)

[Answer]: A

## Q4. [Design] O que acontece se Carla sair de um processo Devolvido sem reenviar?

Pela Q5 das Histórias de Usuário, a correção só vale no reenvio e a tela não tem "Salvar". Sair perde as correções feitas (AC4.4.3).

A. Mostrar uma confirmação antes de sair: "As correções não serão salvas. Sair sem reenviar?"
B. Sair sem aviso
C. Not yet defined
X. Other (please specify)

[Answer]: A

## Q5. [Produto] A tela de status e a lista do Backoffice precisam de filtros e ordem?

Duas perguntas abertas dos rascunhos: filtros na tela de status (RF09 e RF14 só pedem a busca por CPF) e a ordem da lista de processos do Backoffice. O Setor de Cadastro acha os seus rascunhos pela tela de status.

A. Filtro por status do processo na tela de status e a lista do Backoffice com os mais antigos primeiro
B. Só a busca por CPF na tela de status e a lista do Backoffice sem ordem definida
C. Not yet defined
X. Other (please specify)

[Answer]: X. Busca por CPF e ordenação pelos demais campos

## Q6. [Design] Qual a largura mínima de tela que os mockups devem cobrir?

A decisão da Ideação foi só computador. Um número define como as tabelas e o formulário se comportam.

A. 1024 pixels de largura
B. 1280 pixels de largura
C. Not yet defined
X. Other (please specify)

[Answer]: B

## Consolidated Summary Confirmation

- Q1: mockups em Markdown e, além deles, um protótipo HTML estático e navegável
- Q2: visual sério, nas cores azul #106EBE e menta #0FFCBE
- Q3: o aviso de fim de sessão é uma janela de diálogo que prende o foco, com o tempo restante e o botão "Continuar conectado"
- Q4: ao sair de um processo Devolvido sem reenviar, o sistema pede confirmação de que as correções não serão salvas
- Q5: a tela de status tem busca por CPF e ordenação pelos demais campos (clicando no cabeçalho), sem filtro por status
- Q6: largura mínima de 1280 pixels

Does this all look correct before I generate the refined mockups?

- Looks correct
- Request changes

[Answer]: Looks correct
