# Avaliação — Histórias de Usuário

## Decision

Execute.

## Rationale

O sistema tem telas e fluxos usados por pessoas (Setor de Cadastro e Backoffice), duas personas com permissões diferentes e regras de negócio complexas: segregação de funções (FR1.3), máquina de estados do processo, pedidos de alteração, cancelamento e reabertura, e publicação condicionada à decisão do Backoffice. Os requisitos de `inception/requirements-analysis/requirements.md` (FR1 a FR10, NFR1 a NFR9) ainda não dizem, na perspectiva de cada usuário, o que "pronto" significa. As histórias com critérios Given/When/Then dão essa visão e a base para os testes (test-after, piso de 80%, `team-practices.md`).

## Factors considered

- Tipo de projeto: sistema novo (greenfield), escopo `mvp`, profundidade Standard.
- Escopo voltado ao usuário: telas de consulta, cadastro, status e decisão.
- Complexidade: vários estados do processo e regras que se cruzam (RN13 a RN34 no PRD).
- Trabalho entre times: o tópico é consumido por outras áreas, mas sem tela própria.

## Key areas where stories add the most value

- O primeiro processo de ponta a ponta (esqueleto): entrar, consultar CPF, cadastrar, enviar, aceitar e publicar.
- A segregação de funções e o controle por perfil.
- Os pedidos de alteração, cancelamento e reabertura, com seus estados e exceções.
- Os casos de erro: publicação que falha, edição simultânea e decisão simultânea no Backoffice.

## Assumptions & Open Questions

None.

## Sources

- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/requirements-analysis/requirements.md`: FR1 a FR10 e NFR1 a NFR9.
- `aidlc/spaces/default/intents/261109-cadastro-cliente-mvp/inception/practices-discovery/team-practices.md`: esqueleto, test-after e piso de 80% de cobertura.
