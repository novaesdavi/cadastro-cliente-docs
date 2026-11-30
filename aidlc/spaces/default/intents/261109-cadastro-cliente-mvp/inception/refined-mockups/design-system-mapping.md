# Mapeamento do Sistema de Design — Sistema de Cadastro de Novos Clientes (MVP)

Não existe sistema de design nem biblioteca de componentes na empresa, e a stack ainda não foi escolhida (`team-practices.md`, Code Style). Por isso este documento define um conjunto mínimo de decisões visuais próprias, na identidade pedida em Q2 de `refined-mockups-questions.md`: visual sério, nas cores azul `#106EBE` e menta `#0FFCBE`. Os valores são independentes de tecnologia e viram variáveis de tema quando a stack for escolhida.

## Cores

| Papel | Valor | Uso | Contraste |
|---|---|---|---|
| Azul principal | `#106EBE` | Botão primário, links, item de menu ativo, bordas de foco secundário | 5,3:1 sobre branco; texto branco sobre ele: 5,3:1 |
| Azul-marinho | `#0B1F33` | Texto principal, anel de foco, título | 16,7:1 sobre branco |
| Menta | `#0FFCBE` | Destaque e fundo de sucesso e de seleção; nunca texto sobre branco | 1,3:1 sobre branco (não serve para texto); texto `#0B1F33` sobre menta: 12,5:1 |
| Branco | `#FFFFFF` | Fundo das telas e dos cartões | — |
| Cinza claro | `#F3F5F8` | Fundo da página, linhas alternadas de tabela | — |
| Cinza de borda | `#6B7280` | Borda de campo | 4,8:1 sobre branco (3:1 exigido para componentes) |
| Vermelho de erro | `#B3261E` | Mensagens de erro, botão de perigo | 6,5:1 sobre branco |
| Âmbar de atenção | `#8A5A00` | Texto de aviso sobre fundo `#FFF4D6` | 5,4:1 sobre `#FFF4D6` |

Regras: o menta só aparece como fundo ou destaque, com texto azul-marinho por cima; azul sobre menta dá 3,9:1 e não é usado para texto. O estado nunca é transmitido só pela cor: erro, atenção e sucesso levam ícone e texto. Os contrastes de azul-marinho e de âmbar são estimativas calculadas pela fórmula do WCAG e devem ser confirmadas com uma ferramenta de contraste na construção.

## Tipografia, espaçamento e forma

| Item | Decisão |
|---|---|
| Fonte | Fonte do sistema do navegador (`system-ui`), sem fonte externa |
| Corpo | 16 px, altura de linha 1,5 |
| Títulos | h1 28 px, h2 22 px, h3 18 px, em negrito |
| Rótulo de campo | 14 px, negrito, acima do campo |
| Espaçamento | Escala de 4 px (4, 8, 12, 16, 24, 32) |
| Campo | Altura 40 px, borda 1 px, canto de 4 px |
| Botão | Altura 40 px, canto de 4 px, área mínima de 44 x 40 px |
| Foco | Anel de 3 px em `#0B1F33` com 2 px de espaço, visível em todo elemento interativo |
| Largura do conteúdo | Layout padrão para tela de 1280 px, com máximo de 1440 px centralizado; abaixo de 1280 px de janela, reflow em uma coluna (`interaction-spec.md`, Responsivo) |

## Mapeamento das telas para componentes

| Componente | Telas e diálogos | Histórias |
|---|---|---|
| Botão (primário, secundário, perigo) | S01 a S13, D01 a D04 | todas |
| Campo de texto | S01, S02, S03, S04, S09, S11, S12, S13 | US1.1, US1.2, US2.1, US3.1, US3.2 |
| Tabela ordenável | S02, S06, S07, S08 (antes e depois) | US9.1, US9.2, US4.2, US4.3 |
| Diálogo modal | S09, D01 a D05 | US1.3, US4.1, US4.4, US5.1, US7.x, US8.x |
| Faixa de aviso (erro, atenção, sucesso, informação) | S01, S04, S08, S10 e todas as telas | US5.3, US6.3, US10.1 |
| Menu e faixa do sistema | S02 a S10 | US1.4 |
| Seção de formulário (h2 e campos) | S04, S10 | US3.1 |
| Etiqueta de status | S02, S05, S07, S08, S10 | US9.1 |

### Etiquetas de status

| Status | Texto | Fundo | Texto e ícone | Borda |
|---|---|---|---|---|
| Novo | Novo | Branco | `#0B1F33` | `#106EBE`, 1 px |
| Ativo | Ativo | Menta `#0FFCBE` | `#0B1F33` | `#0B1F33`, 1 px |
| Cancelado | Cancelado | Cinza claro `#F3F5F8` | `#0B1F33` | `#6B7280`, 1 px |
| Rascunho | Rascunho | Branco | `#0B1F33` | `#6B7280`, 1 px (4,8:1) |
| Enviado para Backoffice | Enviado p/ BO | Azul `#106EBE` | Branco | `#106EBE` |
| Devolvido para correção | Devolvido | Âmbar claro `#FFF4D6` | `#8A5A00` (5,4:1) | `#8A5A00`, 1 px |
| Aceito e enviado para processamento | Aceito | Menta `#0FFCBE` | `#0B1F33` | `#0B1F33`, 1 px |
| Alterações Descartadas | Descartado | Cinza claro `#F3F5F8` | `#0B1F33` | `#6B7280`, 1 px |

Cada etiqueta leva também um ícone (ponto, visto, traço, lápis, seta, atenção, visto, lixeira, nessa ordem) e o texto, para o estado nunca depender só da cor.

## Alinhamento com o sistema de design da empresa

Não há sistema de design nem biblioteca de componentes existentes para alinhar (decisão de Q2 do `rough-mockups-questions.md`, mantida). Esta tabela é o único sistema de design do MVP. Quando a stack for escolhida, a escolha de uma biblioteca de componentes deve respeitar estas cores, o tamanho de foco e as regras de contraste, e não o contrário.

## Assumptions & Open Questions

- [assumption] A identidade visual é só a paleta de Q2 e as decisões acima; não há logotipo nem marca.
- [assumption] As cores de apoio (cinza, vermelho de erro, âmbar) não vieram da pessoa e foram escolhidas só para cumprir o contraste AA.
- Pergunta aberta: confirmar os contrastes com uma ferramenta de contraste na construção; os valores aqui são calculados à mão.
- Pergunta aberta: se a empresa tem uma marca ou um manual de identidade a respeitar além das duas cores.

## Sources

- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/refined-mockups/refined-mockups-questions.md`: Q2 (cores) e Q6 (largura).
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/refined-mockups/mockups.md`: telas.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/ideation/rough-mockups/wireframes.md`: ausência de sistema de design e WCAG AA.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/practices-discovery/team-practices.md`: stack não escolhida.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/user-stories/stories.md`: histórias atendidas.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/requirements-analysis/requirements.md`: NFR4 e acessibilidade.
