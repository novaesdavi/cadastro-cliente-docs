---
name: painel-andamento
description: >
  Painel HTML do projeto (aidlc/spaces/default/knowledge/aidlc-site/index.html).
  Use quando a pessoa pedir para ver, atualizar ou ajustar o painel, ou para
  saber qual unidade, etapa ou Bolt está em andamento. Explica o que o painel
  mostra, quando ele é atualizado a cada passo do fluxo e o que fazer quando
  ele não atualiza.
argument-hint: "[atualizar | status]"
user-invocable: true
classification: read-write
---

# Painel de andamento

O painel é o `index.html` em `aidlc/spaces/default/knowledge/aidlc-site/`. A pessoa o usa para acompanhar o projeto. Ele é gerado, nunca editado à mão.

## O que ele mostra e de onde vem

| Página | O que mostra | Fonte |
|---|---|---|
| Visão geral | Etapas, progresso geral e a faixa "Em andamento agora" (etapa, unidade, Bolt atual e próximo) | `aidlc-state.md` e auditoria |
| Andamento por unidade | Roteiro dos Bolts (atual, próximo, o que falta), etapas por unidade, últimos eventos | `bolt-plan.md` e auditoria |
| Unidades e Bolts | Gantt do plano com a situação de cada Bolt, unidade e história | `bolt-plan.md`, `unit-of-work*.md`, stories e auditoria |
| Histórias, C4, ADR, Sequências, Estados, Contratos | Conteúdo dos artefatos | Arquivos do registro e `diagramas.md` |
| Resultados por etapa | Os arquivos de cada etapa | Arquivos do registro |

Regras de leitura (valem na tela e aqui):

- O `aidlc-state.md` só marca uma etapa como concluída quando **todas** as unidades terminam, e não diz qual unidade está em andamento. Por isso o andamento por unidade vem da auditoria (`audit/*.md`, unidade, etapa e horário de cada evento).
- Uma **unidade** conta como concluída quando as 5 etapas de desenho e código (Desenho funcional, Requisitos não funcionais, Desenho não funcional, Desenho de infraestrutura, Geração de código) têm conclusão registrada. Testes e publicação não entram.
- Um **Bolt** é "Atual" se alguma unidade dele começou e nem todas terminaram; "Próximo" é o primeiro que ainda não começou.
- A situação de uma **história** copia a da unidade que a entrega. Não há registro por história: "entregue" significa unidade com desenho e código prontos, não critérios testados.
- Cores nas unidades e histórias: verde, concluída; azul, em andamento; cinza-claro, pendente. A barra cinza-escura do Bolt é só o plano.

## Quando o painel é atualizado

O hook `aidlc-site/hook.mjs` roda o gerador em três situações:

| Gatilho | Quando | Avisa o agente? |
|---|---|---|
| PostToolUse / Bash | Depois de `aidlc engine orchestrate report`, `state unit start\|complete`, `log review` e `jump reopen` | Sim: linha "Painel do projeto atualizado… Agora no painel: …" |
| PostToolUse / Write\|Edit | Depois de editar um arquivo do registro (menos `audit/` e `.aidlc-engine/`), o `bolt-plan.md`, `diagramas.md`, `estimativas.json`, `viewer.html` ou `generate.mjs` | Não |
| Stop | No fim de cada resposta | Não |

## O que fazer em cada passo do fluxo

1. Depois de um comando do fluxo, confira se o aviso do hook apareceu. Com o aviso, **não rode o gerador de novo**.
2. Se o aviso disse que o gerador falhou, ou não apareceu, rode `node aidlc/spaces/default/knowledge/aidlc-site/generate.mjs` e leia a saída.
3. Ao parar para a pessoa olhar o resultado de uma etapa, diga em uma linha onde o painel mostra isso (Andamento por unidade e Unidades e Bolts) e se ele está atualizado.
4. Não edite `index.html`. Para mudar o painel, edite `viewer.html` (tela) ou `generate.mjs` (dados) e gere de novo. O hook faz isso ao salvar.
5. Ao mudar a lógica do painel (como uma unidade ou Bolt é contado, cores, páginas), atualize também **esta skill** para continuar descrevendo o que a tela faz.

## Se o hook não dispara

- Os hooks ficam em `.claude/settings.json`. Se foram desativados ou são novos, a pessoa precisa aprová-los em `/hooks` e reiniciar o Claude Code.
- Para registrar os três gatilhos (só acrescenta o que falta), a pessoa roda no terminal da sessão: `! node aidlc/spaces/default/knowledge/aidlc-site/install-hook.mjs`. Não edite o `settings.json` por conta própria.
- Enquanto isso, rode o gerador à mão a cada passo (item 2).

## Arquivos de apoio

- `diagramas.md` e `estimativas.json`: conteúdo curado que alimenta C4, Sequência, Estados e o Gantt. Edite-os; o hook gera de novo.
- `vendor/`: bibliotecas do painel. Não mexa.
