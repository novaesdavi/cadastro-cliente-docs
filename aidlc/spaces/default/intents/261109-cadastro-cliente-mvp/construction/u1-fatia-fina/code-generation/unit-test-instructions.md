# Instruções de Teste — u1-fatia-fina

## Preparo do executor

- Vitest com cobertura V8, configurado no Step 2, na raiz do projeto.
- Node.js 24 e `npm ci`.
- Banco dos testes: PostgreSQL apontado por `TEST_DATABASE_URL`. Sem essa variável, os testes sobem um PostgreSQL temporário pelo pacote `embedded-postgres` [assumption]. Não é preciso Docker nem conta AWS.
- Tópico dos testes: substituto em memória atrás da interface de Publicacao.

## Como rodar os testes desta unidade

Comando exato, só com as pastas desta unidade, utilizável já no Step 2 (antes do primeiro teste, termina com sucesso sem testes):

```bash
npx vitest run --passWithNoTests packages/contratos/test apps/negocio/test apps/interfaces/test
```

Medição de cobertura, em comando separado, para o piso não interromper outra etapa:

```bash
npx vitest run --passWithNoTests --coverage packages/contratos/test apps/negocio/test apps/interfaces/test
```

Depois que houver testes (a partir do Step 3), uma execução sem nenhum teste encontrado deve ser tratada como falha.

Verificação de ponta a ponta (Step 15), à parte:

```bash
node scripts/verificar-esqueleto.mjs --topico-simulado
```

Com um Kafka disponível, defina `KAFKA_BROKERS` e rode sem `--topico-simulado`. Só esse modo comprova a publicação real.

## Cobertura esperada

Piso de 80% das linhas (NFR9.1, `team.md`). A etapa Build and Test confere o piso na suíte completa do projeto montado. O limite do executor não é reduzido para fazer uma execução passar.

## O que testar

Estratégia Standard: 5 a 8 testes por componente, unitários e de integração nas fronteiras.

| Componente | Foco | Testes previstos |
|---|---|---|
| Contratos e validações | CPF, campos, esquemas C1 e C2 | 6 a 8 |
| Banco e papéis | Restrições e permissões negadas | 6 a 8 |
| Acesso a dados | Transações, prazos, concorrência | 5 a 7 |
| Acesso | Entrada, bloqueio, sessão, limitador, perfis | 7 a 8 |
| Clientes e Processos | Consulta, envio, fila, aceite, histórico | 7 a 8 |
| Publicacao | Mensagem, prazo, falha, tentativa | 5 a 6 |
| API do negócio | Matriz de perfis, erros, saúde, logs sem dados pessoais | 7 a 8 |
| Servidor de interfaces | Proteções, repasse, 502, cabeçalhos | 6 a 8 |
| Telas | Fluxos F1 a F5, perfis, estados de erro | 6 a 8 |

## Substitutos

- Substituir só o que está fora do processo: o tópico e, no servidor de interfaces, o programa de negócio quando o teste é do repasse.
- O banco não é substituído nos testes de integração.
- O relógio é substituível, para testar sessão e bloqueio sem espera.

## Dados de teste

- Só dados fictícios (NFR6.3), com CPFs gerados válidos.
- Cada arquivo de teste usa um banco ou esquema próprio e limpa o que criar.
- Contas de teste são criadas com os mesmos parâmetros Argon2id do programa.

## Fora destes testes

- Teste de carga (NFR3.4), calibração do Argon2id no ambiente publicado, restauração e configuração do MSK: dependem de ambiente publicado.
- Validação do Terraform e das imagens: depende de ferramentas que não estão nesta máquina.
