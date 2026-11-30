# Lista de Conformidade de Acessibilidade — Sistema de Cadastro de Novos Clientes (MVP)

Meta: WCAG 2.1 nível AA, incluindo uso só com o teclado e com leitor de tela (decisão Q3 de `ideation/rough-mockups/rough-mockups-questions.md`). A lista segue os quatro princípios de `.claude/knowledge/aidlc-design-agent/accessibility-wcag.md` e mostra, para cada item, onde o desenho já cumpre e o que a construção ainda precisa verificar. "Desenho" quer dizer que `mockups.md`, `interaction-spec.md` ou `design-system-mapping.md` já definem o comportamento; "Teste" quer dizer que só se confirma com a tela construída.

## Perceptível

| Item | Critério | Como o desenho cumpre | Verificação |
|---|---|---|---|
| Contraste de texto | 4,5:1 (3:1 em texto grande) | Texto `#0B1F33` sobre branco 16,7:1; branco sobre `#106EBE` 5,3:1; texto escuro sobre menta 12,5:1; o menta nunca é cor de texto sobre branco (`design-system-mapping.md`) | Teste: ferramenta de contraste em cada tela |
| Contraste de componentes | 3:1 | Borda de campo `#6B7280` 4,8:1; anel de foco `#0B1F33` | Teste |
| Cor nunca sozinha | Estado e erro com ícone e texto | Etiquetas de status e faixas de aviso levam ícone e texto | Desenho |
| Ordenação visível | Estado da coluna | ▲ e ▼ mais `aria-sort` | Desenho |
| Imagens | Texto alternativo | O sistema não tem imagens de conteúdo; ícones decorativos usam `aria-hidden="true"` | Desenho |
| Reflow e zoom | Sem rolagem nas duas direções em janela de 320 px CSS (zoom de 400%) | Abaixo de 1280 px de janela o conteúdo vira uma coluna; só as tabelas rolam de lado dentro do próprio quadro (`interaction-spec.md`, Responsivo). A tela de 1280 px do aparelho é regra separada | Teste: 200% e 400% |
| Texto redimensionável | Sem altura fixa em caixas de texto | Tamanhos em unidades relativas | Teste |

## Operável

| Item | Critério | Como o desenho cumpre | Verificação |
|---|---|---|---|
| Teclado | Toda função só com teclado | Botões e links nativos; tabelas ordenáveis com botão no cabeçalho; diálogos com Tab preso e Esc | Teste: percorrer todas as telas sem mouse |
| Ordem de foco | Segue a leitura | Ordem do desenho: menu, busca, tabela; formulário de cima para baixo | Teste |
| Foco visível | Anel de 3 px | Definido para todo elemento interativo (`design-system-mapping.md`) | Teste |
| Pular conteúdo | Link no início | "Pular para o conteúdo" é o primeiro item focável de cada tela | Desenho |
| Sem armadilha de teclado | Sempre há saída | Diálogos saem por Esc ou pelos botões; D01 só por botão, mas com "Sair agora" | Desenho |
| Limite de tempo | Avisar e permitir estender | D01 avisa 2 minutos antes e oferece "Continuar conectado", **só quando há dados não salvos ou correções não enviadas**. **Desvio conhecido de WCAG 2.2.1:** sem dados não salvos a sessão termina sem aviso (AC1.3.4); o desvio precisa de aceite do dono do produto. O tempo de 15 minutos vem de FR1.5 | Desenho; aceite do desvio |
| Título de página | Cada tela com título único | Cada tela tem `<title>` e h1 próprios | Teste |
| Alvos de clique | Tamanho confortável | Mínimo de 44 x 40 px | Teste |

## Compreensível

| Item | Critério | Como o desenho cumpre | Verificação |
|---|---|---|---|
| Idioma | `lang="pt-BR"` | Declarado na página | Teste |
| Rótulos | Todo campo com `<label>` visível | Rótulos acima do campo; obrigatório com "*" e `aria-required` | Desenho |
| Erros | Descritos em texto, com sugestão | Mensagem sob o campo, ligada por `aria-describedby`; resumo no topo | Desenho |
| Prevenção de erro | Confirmar o que não se desfaz | D02, D03 e o aviso de descarte na troca de CPF | Desenho |
| Navegação consistente | Mesmo menu em todas as telas | Menu e faixa do sistema iguais em S02 a S10 | Desenho |
| Sem mudança de contexto surpresa | Nada muda ao focar ou digitar | A conferência do CPF novo só acontece ao clicar em "Verificar CPF"; nenhum diálogo abre ao sair de um campo (WCAG 3.2.2) | Desenho |
| Autenticação | Colar e gerenciador de senha permitidos | Campos de senha aceitam colar e `autocomplete` correto (`username`, `current-password`, `new-password`) | Teste |

## Robusto

| Item | Critério | Como o desenho cumpre | Verificação |
|---|---|---|---|
| HTML semântico | Elementos nativos antes de ARIA | `<button>`, `<table>`, `<nav>`, `<main>`, `<label>`, `<dialog>` ou equivalente | Teste |
| Marcos | Navegação por regiões | `banner`, `nav` com rótulo "Principal", `main` | Desenho |
| Anúncios | Mensagens dinâmicas lidas | `role="alert"` em erros; `role="status"` em sucesso e carregamento; resultado da consulta de CPF em região viva | Desenho |
| Diálogos | Papel e foco corretos | `role="dialog"`, `aria-modal`, foco volta ao botão de origem | Teste |
| Identificadores únicos | Sem `id` repetido | A conferir na construção | Teste |

## Itens por tela

| Tela | Foco inicial | Título (h1) | Particularidades |
|---|---|---|---|
| S01 Login | Campo Usuário | Entrar | Mensagem de erro anunciada; mesma mensagem para bloqueio |
| S11, S12, S13 | Primeiro campo | Defina sua senha, Redefinir senha, Nova senha | Regra da senha dita antes do campo |
| S02 Status | Título | Status dos cadastros | Tabela com legenda, ordem lida |
| S03 Consulta | Campo CPF | Consulta de CPF | Resultado em região viva |
| S04 Cadastro | Campo Nome | Cadastro do cliente | h2 por seção; erros ligados aos campos |
| S05 Dados | Título | Dados cadastrais | Só leitura; dados lidos em pares rótulo e valor |
| S06 Histórico | Título | Histórico do cadastro | Tabela com cabeçalhos |
| S07 Lista | Título | Processos enviados | Tabela ordenável |
| S08 Análise | Título | Análise do processo | Botões desligados explicados em texto |
| S09 Janela | Campo Motivo | (h2) o nome da ação | Esc cancela |
| S10 Pedido | Título | Processo com pedido | Motivo da devolução vem antes do formulário |
| D01 a D05 | Botão seguro | (h2) o nome do aviso | Foco preso e devolvido |

## Plano de teste de acessibilidade para a construção

1. Varredura automática (axe ou Lighthouse) em todas as telas e diálogos, sem falha de gravidade alta.
2. Percurso completo só com teclado: login, consulta, cadastro, envio, devolução, aceite, pedido.
3. Leitor de tela (NVDA no Windows) nos fluxos de login, cadastro com erro, diálogo D01 e aceite com falha.
4. Zoom de 200% e de 400% em S04, S07 e S08.
5. Ferramenta de contraste em todas as combinações de `design-system-mapping.md`.

## Assumptions & Open Questions

- [assumption] O leitor de tela de referência para o teste é o NVDA, por o ambiente de trabalho ser Windows; não foi decidido pela pessoa.
- [assumption] Os contrastes calculados à mão em `design-system-mapping.md` devem ser reconfirmados na construção.
- Pergunta aberta: se a empresa exige um relatório formal de acessibilidade (por exemplo, para auditoria) além deste plano de teste.

## Sources

- `.claude/knowledge/aidlc-design-agent/accessibility-wcag.md`: princípios e regras WCAG 2.1 AA.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/ideation/rough-mockups/wireframes.md`: Q3, WCAG 2.1 AA com teclado e leitor de tela.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/refined-mockups/mockups.md`: telas e estados.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/refined-mockups/interaction-spec.md`: componentes.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/refined-mockups/design-system-mapping.md`: cores e foco.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/user-stories/stories.md`: AC1.3.x e demais critérios.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/requirements-analysis/requirements.md`: FR1.5 e NFR4.
