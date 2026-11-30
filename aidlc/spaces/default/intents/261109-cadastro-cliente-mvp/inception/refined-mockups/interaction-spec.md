# Especificação de Interação — Sistema de Cadastro de Novos Clientes (MVP)

Define como as telas de `mockups.md` se comportam: padrões de interação, estados e especificação dos componentes (no formato de `.claude/knowledge/aidlc-design-agent/component-spec-template.md`). Parte das histórias de `inception/user-stories/stories.md`, dos requisitos de `inception/requirements-analysis/requirements.md` e das respostas de `refined-mockups-questions.md`.

## Padrões de interação

| Padrão | Regra | Origem |
|---|---|---|
| Validação | O campo é validado ao sair dele e de novo ao Salvar ou Enviar. O erro é texto sob o campo, ligado a ele, e o foco vai ao primeiro campo com erro. Nunca só por cor. | AC3.1.2 a AC3.2.2; WCAG 3.3 |
| Confirmação de ação irreversível | Descartar, trocar o CPF por um que descarta o cadastro e sair de um Devolvido com mudanças pedem confirmação em diálogo. | D02, D03; AC3.4.4 |
| Motivo | Devolver, pedir alteração, cancelamento e reabertura abrem a janela S09 com campo obrigatório. Confirmar fica sempre ligado; sem motivo, a janela não fecha, mostra "O motivo é obrigatório." sob o campo e leva o foco a ele. | AC5.1.2; AC7.x.x |
| Verificar o CPF novo | A conferência do CPF novo de um cliente Novo só acontece quando a pessoa clica em "Verificar CPF". Nenhum diálogo abre ao sair do campo. | AC3.4.x; WCAG 3.2.2 |
| Pedir cancelamento sobre processo Devolvido | Na S10, o botão abre D05 (aviso de descarte) e, depois de "Continuar", a janela S09. | AC7.2.2 |
| Retorno depois da ação | Ao Salvar, a pessoa continua na tela com um aviso discreto. Ao Enviar, abre D04 e, depois, a S02. Ao Aceitar ou Devolver, volta à S07. | AC3.2.1; AC4.1.2 |
| Ações desligadas | Um botão que a pessoa não pode usar fica visível e desligado, com o motivo em texto, quando a pessoa pode entender por que (por exemplo, quem enviou o processo não decide). Quando o perfil nunca tem a ação, ela não aparece. | AC1.4.x; AC1.5.x |
| Edição simultânea | Salvar ou reenviar sobre um cadastro mudado por outra pessoa não é aplicado: faixa de aviso e botão "Recarregar". | AC10.1.1 a AC10.1.4 |
| Decisão simultânea | Aceitar ou devolver um processo já decidido não é aplicado: faixa "já foi decidido". | AC5.3.x |
| Falha de publicação | Aceitar com falha mostra faixa de erro; nenhum status muda; a pessoa aceita de novo. | AC6.3.x |
| Sessão | Atividade da pessoa (clique, tecla, envio) renova os 15 minutos. Com dados não salvos, D01 aparece aos 13 minutos. Passados os 15, a próxima ação vai à S01 com a mensagem de sessão encerrada. | AC1.3.x |
| Carregando | Botões que chamam o servidor mostram o texto da ação em andamento ("Salvando...", "Enviando...", "Aceitando e publicando...") e ficam desligados até a resposta. | — |
| Ordenação | Clicar num cabeçalho de tabela ordena por aquela coluna; clicar de novo inverte. | Q5 |

## Estados que toda tela trata

| Estado | Regra |
|---|---|
| Carregando | Mensagem de texto em região anunciada ("Carregando..."). |
| Vazio | Frase que diz o que fazer em seguida. |
| Erro de sistema | Faixa "Não foi possível concluir. Tente de novo." com o botão "Tentar de novo"; sem dados perdidos. [assumption] Motivo: nenhuma história define o texto nem o botão; é um padrão de desenho. |
| Sem permissão | A ação não existe para o perfil; uma tela sem permissão leva à S02 com "Você não tem acesso a esta tela." [assumption] Motivo: nenhuma história define esse texto; é um padrão de desenho. |
| Parcial | Tabela com dados e uma faixa de erro numa parte, sem esconder o que carregou. |
| Sucesso | Faixa de sucesso numa região viva fixa (`role="status"`), com o botão "Fechar". Fica até ser fechada ou até a pessoa mudar de tela. |

## Especificação dos componentes

### Botão

| Campo | Valor |
|---|---|
| Componente | Botão |
| Descrição | Aciona uma ação. Três variantes: primário (azul), secundário (contorno azul) e perigo (contorno vermelho, para Descartar). |
| Categoria | input |

| Estado | Descrição | Gatilho |
|---|---|---|
| padrão | Azul `#106EBE` com texto branco (primário) | carga da tela |
| hover | Azul um tom mais escuro | cursor sobre o botão |
| foco | Anel de 3 px em azul-marinho `#0B1F33` com 2 px de espaço | Tab |
| desligado | Cinza claro com texto cinza escuro e, quando útil, o motivo em texto ao lado | regra da ação |
| carregando | Texto da ação em andamento, desligado | chamada ao servidor |

| Acessibilidade | Implementação |
|---|---|
| Papel | `button` nativo (`<button>`) |
| Teclado | Enter e Espaço ativam |
| Rótulo | Texto visível; nunca só ícone |
| Contraste | Branco sobre `#106EBE`: 5,3:1 |
| Leitor de tela | O estado desligado usa `aria-disabled` e o motivo vai em `aria-describedby` |

### Campo de texto

| Campo | Valor |
|---|---|
| Componente | Campo de texto (Nome, CPF, e-mail, telefone, CEP e outros) |
| Descrição | Entrada com rótulo visível acima, indicação de obrigatório e mensagem de erro sob o campo. |
| Categoria | input |

| Estado | Descrição | Gatilho |
|---|---|---|
| padrão | Borda cinza 3:1 contra o fundo | carga |
| foco | Anel azul-marinho de 3 px | Tab ou clique |
| erro | Borda vermelha `#B3261E`, ícone e texto do erro sob o campo | validação falhou |
| só leitura | Sem borda, texto simples | CPF travado, processo não editável |
| desligado | Cinza, com o motivo em texto | permissão |

| Acessibilidade | Implementação |
|---|---|
| Papel | `textbox` nativo (`<input>`) |
| Rótulo | `<label for>` visível; obrigatório marcado com "*" e `aria-required="true"` |
| Erro | `aria-invalid="true"` e `aria-describedby` apontando para o texto do erro |
| Máscaras | CPF, telefone, CEP e data aceitam digitação com ou sem pontuação; a máscara é aplicada sem mudar a posição do cursor |
| Leitor de tela | O erro é anunciado quando surge (`role="alert"` no resumo do topo, `aria-live="polite"` nos erros de campo) |

### Tabela ordenável

| Campo | Valor |
|---|---|
| Componente | Tabela de dados (S02, S06, S07) |
| Descrição | Lista com cabeçalhos clicáveis para ordenar e, por linha, botões de ação. |
| Categoria | display |

| Estado | Descrição | Gatilho |
|---|---|---|
| padrão | Linhas listadas; coluna ativa marcada com ▲ ou ▼ | carga |
| linha em foco | Anel de foco no botão da linha | Tab |
| carregando | Linha única "Carregando..." | chamada |
| vazio | Frase que orienta a próxima ação | sem dados |

| Acessibilidade | Implementação |
|---|---|
| Papel | `<table>` com `<th scope="col">`; cabeçalho ordenável é `<button>` dentro do `<th>` com `aria-sort` |
| Teclado | Tab entre cabeçalhos e botões das linhas; Enter ordena |
| Legenda | `<caption>` com o nome da tabela e a ordem atual |
| Responsivo | Tela de 1280 px do aparelho; abaixo disso, por zoom, reflow em uma coluna e rolagem horizontal só dentro do quadro da tabela |

### Diálogo

| Campo | Valor |
|---|---|
| Componente | Diálogo modal (S09, D01 a D04) |
| Descrição | Janela que pede uma decisão ou um dado e bloqueia o resto da tela. |
| Categoria | feedback |

| Estado | Descrição | Gatilho |
|---|---|---|
| fechado | Não aparece | padrão |
| aberto | Janela centralizada com fundo escurecido | ação ou aviso |
| com erro | Mensagem de erro dentro da janela, que não fecha | validação |

| Acessibilidade | Implementação |
|---|---|
| Papel | `dialog` com `aria-modal="true"` e título ligado por `aria-labelledby` |
| Teclado | Esc cancela (exceto D01, que só fecha ao escolher); Tab circula só dentro da janela |
| Foco | Entra no primeiro campo (S09) ou no botão que evita perda (D01, D02, D03); volta ao botão que abriu |
| D01 | O tempo restante é lido de 30 em 30 segundos e no último minuto, de forma não repetitiva |

### Faixa de aviso

| Campo | Valor |
|---|---|
| Componente | Faixa de aviso (erro, atenção, sucesso, informação) |
| Descrição | Mensagem de uma ou duas linhas, acima do conteúdo da tela. |
| Categoria | feedback |

| Acessibilidade | Implementação |
|---|---|
| Papel | `alert` para erro e atenção; `status` para sucesso e informação |
| Cor | Sempre com ícone e texto: nunca só pela cor. Sucesso usa menta `#0FFCBE` de fundo com texto `#0B1F33` (12,5:1) |
| Fechar | Erros ficam até a pessoa agir; sucesso fica até ser fechado ou até a pessoa mudar de tela |

### Menu e faixa do sistema

| Campo | Valor |
|---|---|
| Componente | Menu principal e faixa do topo |
| Descrição | Itens Status, Consulta de CPF e, só para o Backoffice, Processos enviados; nome da pessoa, perfil e "Sair". Quem tem os dois perfis vê "Cadastro e Backoffice" na faixa, todos os itens do menu e as ações dos dois perfis (AC1.4.3), sujeitas à segregação de funções: os botões Aceitar e Devolver ficam desligados nos processos que ela mesma enviou (AC1.5.x). |
| Categoria | navigation |

| Acessibilidade | Implementação |
|---|---|
| Papel | `<nav>` com `aria-label="Principal"`; item atual com `aria-current="page"` |
| Pular | Link "Pular para o conteúdo" é o primeiro item focável de toda tela |
| Foco | Ao abrir uma tela, o foco vai ao título h1 (S02, S05, S06, S08, S10), ao campo principal (S01, S03, S04) ou ao primeiro campo do diálogo |

## Responsivo

São duas regras separadas.

1. **Aparelho:** o sistema é só para computador (Q1 de `rough-mockups-questions.md`) e a tela do aparelho tem pelo menos 1280 pixels de largura (Q6 de `refined-mockups-questions.md`). Celular e tablet estão fora do suporte.
2. **Reflow:** a largura da janela em pixels CSS pode ficar abaixo de 1280 quando a pessoa usa zoom (200% numa tela de 1920 px dá 960 px; 400% dá 320 px). Nesse caso o conteúdo se reorganiza e não exige rolagem nas duas direções (WCAG 1.4.10). A largura de 1280 px não é um limite mínimo da página, só a tela que se garante para o layout padrão.

| Largura da janela (px CSS) | Comportamento |
|---|---|
| 1280 ou mais | Layout padrão: formulários em duas ou três colunas, tabelas com todas as colunas. |
| Acima de 1600 | O conteúdo fica centralizado com largura máxima de 1440 px. |
| Abaixo de 1280, incluindo o zoom de 400% | Formulários em uma coluna; menu e faixa do topo empilhados; botões em coluna. Tabelas largas rolam na horizontal dentro do próprio quadro, com a legenda e o primeiro cabeçalho fixos; é a única exceção de rolagem horizontal. A página em si não rola de lado. |

## Assumptions & Open Questions

- [assumption] O aviso de D01 aparece aos 13 minutos de inatividade (2 minutos antes do fim), conforme AC1.3.2; a regra de "uso" ainda é pergunta aberta (R-04 da revisão de Requisitos).
- [assumption] Os textos de "sem acesso" e de erro de sistema são padrões de desenho e não vêm de nenhuma história.
- [assumption] Abaixo de 1280 px de janela, o conteúdo vira uma coluna e só as tabelas rolam de lado, para cumprir WCAG 1.4.10.
- Pergunta aberta: a tela de status precisa de paginação quando passar de dezenas de linhas (NFR1).

## Sources

- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/refined-mockups/mockups.md`: telas e estados.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/user-stories/stories.md`: critérios de aceite citados.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/requirements-analysis/requirements.md`: FR1 a FR10.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/ideation/rough-mockups/wireframes.md` e `user-flow.md`: decisões da Ideação.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/practices-discovery/team-practices.md`: sem stack escolhida.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/refined-mockups/refined-mockups-questions.md`: Q3, Q4, Q5 e Q6.
- `.claude/knowledge/aidlc-design-agent/component-spec-template.md` e `accessibility-wcag.md`: formato e regras de acessibilidade.
