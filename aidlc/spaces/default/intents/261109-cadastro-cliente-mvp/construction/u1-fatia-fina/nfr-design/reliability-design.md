# Desenho de Confiabilidade — u1-fatia-fina

Fontes: `reliability-requirements.md`, `performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `observability-requirements.md`, `tech-stack-decisions.md`, `functional-spec.md` e `contract-summary.md`.

## Prazos e repetições

| Trecho | Prazo | Repete? |
|---|---|---|
| Obter conexão do banco | 1 s | não |
| Cada comando no banco | 2 s (`statement_timeout`), espera por trava de 1,5 s, limite no cliente de 2,5 s [assumption] | não, salvo a colisão de identificador |
| Transação parada | 5 s e é encerrada [assumption] | não |
| Publicação | 10 s no total, com as repetições internas da biblioteca | só dentro da biblioteca |
| Negócio, aceite | 14 s | — |
| Negócio, demais operações | 7 s [assumption] | — |
| Interfaces para o negócio | 14,5 s no aceite; 8 s nas demais [assumption] | **nunca** |
| Navegador | 15 s no aceite; 10 s nas demais [assumption] | **nunca** sozinho |

Produtor: `acks=all`, produtor idempotente, prazo de entrega da biblioteca de 9 s, abaixo do limite de 10 s controlado pelo programa [assumption].

## Uso do prazo no aceite (NFR2.7)

1. A publicação só começa se, após as conferências e a marca, tiverem passado **no máximo 3 segundos**. Senão, não publica; a marca, se já gravada, fica [assumption].
2. **Ordem das gravações:** a **conclusão do aceite vem primeiro**, para o pouco prazo que sobra servir ao que mais importa (evitar o caso de NFR8.5). A TentativaPublicacao é gravada depois, em transação à parte, com o prazo que restar, e sua falha só é registrada (nunca desfaz a conclusão). Quando a publicação não é confirmada, a tentativa é a única gravação. Teste: publicação confirmada entre 9 e 10 s, conferindo que a conclusão é gravada ou que `ERRO_INTERNO` é respondido dentro dos 14 s.
   As gravações usam o que resta. Nenhuma etapa nova começa depois dos 14 s.
3. Em toda transação, o programa confere o prazo antes de cada comando e antes do `COMMIT`. **Com o prazo vencido, o `COMMIT` nunca é enviado:** a transação é desfeita, mesmo que um comando ainda em andamento termine depois (ele é limitado pelo próprio prazo no banco).
4. Só um `COMMIT` **já enviado** e sem resposta pode valer depois da resposta de erro. É o único caso de resultado desconhecido dentro do negócio.

As respostas de cada caso estão em "Contrato de erro". O teste de lentidão cobre o prazo vencido antes do `COMMIT` (nada gravado) e o `COMMIT` sem resposta que vale depois.

## Contrato de erro

Toda resposta de erro segue o esquema `Erro` de C1. Esta tabela completa os casos que o contrato não definia [assumption].

| Situação | HTTP e `codigo` | Mensagem na tela |
|---|---|---|
| Banco fora, conexão não obtida ou comando com prazo estourado, sem `COMMIT` enviado | 503 `SERVICO_INDISPONIVEL` | "Serviço indisponível. Nada foi gravado nesta etapa. Tente de novo." |
| Erro não previsto, sem `COMMIT` enviado | 500 `ERRO_INTERNO` | "Ocorreu um erro. Tente de novo." |
| `COMMIT` enviado sem resposta, ou erro não previsto depois de enviá-lo, em operação que grava | 500 `RESULTADO_DESCONHECIDO` | mensagem de resultado desconhecido, abaixo |
| Aceite: prazo do passo 1 vencido, sem publicar | 503 `SERVICO_INDISPONIVEL` | "O aceite não foi concluído. Tente aceitar novamente." |
| Aceite: publicação não confirmada, mesmo que não haja prazo para gravar a tentativa | 503 `PUBLICACAO_FALHOU` | a de BR6.5 |
| Aceite: publicação confirmada, mas a conclusão não foi gravada (prazo vencido antes do `COMMIT` ou falha no banco) | 500 `ERRO_INTERNO` (BR5.1, NFR8.5) | "A mensagem foi publicada, mas o aceite não foi gravado. Aceite novamente." O processo fica em Enviado para Backoffice com a marca, e o novo aceite publica de novo com o mesmo `idProcesso` (BR6.4). O evento é registrado com `idProcesso` e métrica própria (`observability-design.md`, NFR7.6) |
| Aceite: a marca `publicacaoIncerta` não pôde ser gravada por motivo que não seja a condição de status e versão | 500 `ERRO_INTERNO` ou 503 `SERVICO_INDISPONIVEL`, conforme o erro | Nada é publicado (NFR8.4); a mensagem é a do caso correspondente |
| Limite de cálculos de senha | 503 `SERVICO_OCUPADO` | "Muitas entradas no momento. Tente de novo em instantes." |
| Prazo do navegador vencido, ou resposta fora do formato `Erro` (por exemplo, de um balanceador) | sem `codigo` do sistema | em operação que grava, como resultado desconhecido; em consulta, como serviço indisponível |

**Precedência no aceite com publicação confirmada:** `ERRO_INTERNO` vale só quando o prazo venceu antes do `COMMIT` ser enviado ou a falha é comprovadamente anterior ao envio dele (nada foi gravado). Com o `COMMIT` já enviado e sem resposta, vale `RESULTADO_DESCONHECIDO`. Banco fora antes do `COMMIT` conta como falha anterior ao envio. Nos dois casos registra-se `aceite.publicadoSemGravacao` (NFR7.6).

Numa **consulta**, o que seria resultado desconhecido é respondido como 503 `SERVICO_INDISPONIVEL`.

**Mensagem de resultado desconhecido**, conforme a operação. Em todas, a tela não repete sozinha e mantém o que foi digitado.

| Operação | A tela orienta |
|---|---|
| Aceitar | Abrir o processo e ver o status antes de aceitar de novo. Se já foi aceito, um novo aceite recebe `PROCESSO_JA_DECIDIDO` |
| Enviar cadastro | Consultar o CPF antes de enviar de novo |
| Entrar ou sair | Tentar de novo |
| Trocar a senha | Entrar com a senha nova; se não funcionar, com a anterior |

### Classificação das rotas da U1

| Rota | Para os prazos e o repasse |
|---|---|
| `POST /sessoes`, `DELETE /sessoes`, `POST /senhas/troca` | grava |
| `POST /processos`, `POST /processos/{idProcesso}/decisoes` | grava |
| `POST /clientes/consultas` | consulta: só registra a consulta feita, o que pode ser repetido sem efeito novo |
| `GET /processos`, `GET /processos/{idProcesso}`, `GET /sessoes/atual` | consulta |

Cada rota declara sua classe; sem declaração, o programa não inicia.

### Ajustes ao contrato C1

Acrescentam-se os códigos `SERVICO_INDISPONIVEL` (503, e 502 no repasse), `ERRO_INTERNO` (500) e `RESULTADO_DESCONHECIDO` (500, e 502 no repasse), válidos em qualquer operação. Com `SERVICO_OCUPADO` (503, entrada e troca de senha), o 503 passa a ter mais de um significado, e a tela decide sempre pelo `codigo`.

## Comportamento do repasse

| Situação | Resposta ao navegador |
|---|---|
| Não conseguiu conectar ao negócio | 502, `Erro` com `SERVICO_INDISPONIVEL` |
| Pedido enviado, sem resposta no prazo ou conexão cortada, em operação que grava | 502, `Erro` com `RESULTADO_DESCONHECIDO` |
| O mesmo em consulta | 502, `Erro` com `SERVICO_INDISPONIVEL` |
| Resposta do negócio | repassada sem mudar código nem corpo |

O repasse **nunca usa 504**, reservado no contrato C1 para `PUBLICACAO_INCERTA` (U7), e nunca repete um pedido. Se um balanceador à frente responder 504 ou um corpo fora do formato `Erro`, a tela trata como resultado desconhecido. O prazo do balanceador deve ser maior que 15 s (Infrastructure Design).

## Isolamento e degradação

| Falha | Efeito | Resposta |
|---|---|---|
| Tópico fora ou lento | Só o aceite falha (NFR2.6) | `PUBLICACAO_FALHOU`; o programa inicia e atende mesmo sem o tópico, reconectando em segundo plano |
| Muitos aceites esperando o tópico | Poderiam acumular pedidos | No máximo 5 publicações ao mesmo tempo; a espera por vaga conta nos 3 s do passo 1 [assumption] |
| Banco fora | Todas as operações falham | `SERVICO_INDISPONIVEL`, sem gravação parcial |
| Muitas entradas | Processador ocupado | Limitador de `security-design.md` |
| Falha ao gravar a TentativaPublicacao | Nenhum no fluxo | Registra o erro e segue com o resultado da publicação |

**Disjuntor (circuit breaker) foi recusado.** Com até 50 aceites por dia, ele quase não acumularia amostras, acrescentaria um estado que mascara a volta do tópico, e a pessoa já decide quando tentar de novo. O prazo, o limite de publicações simultâneas e a ausência de repetição automática bastam. Reveja se o volume crescer.

## Banco: queda e retorno (NFR2.7)

- O conjunto de conexões descarta as conexões quebradas e trata o evento de erro de conexão ociosa, para o programa não encerrar.
- Conexões novas são abertas sob demanda, com manutenção de atividade (TCP keepalive), então o retorno em até 1 minuto não pede reinício.
- Se o banco estiver fora na partida, o programa inicia, informa falha na saúde e atende quando o banco voltar.

## Consistência (NFR8.3)

- Envio: uma transação (BR4.1). Restrições únicas garantem BR4.5 mesmo com pedidos simultâneos.
- Aceite: a marca em transação própria; a tentativa em outra; a conclusão em uma só, com `UPDATE` condicionado a status e versão (BR5.3). Sem linha atualizada, desfaz e responde `PROCESSO_JA_DECIDIDO`.
- **A marca também é condicionada:** `UPDATE` de `publicacaoIncerta` só se o processo ainda está em `enviadoParaBackoffice` na versão vista, sem mudar a versão. Sem linha atualizada, **não publica**: relê o processo e responde `PROCESSO_JA_DECIDIDO` ou `CONFLITO_DE_VERSAO`, na ordem de BR5.2. Assim, um aceite atrasado nunca religa a marca de um processo já aceito. Se os dois marcarem antes de qualquer conclusão, os dois podem publicar (BR5.3), e só um conclui, desligando a marca.
- **Marca não muda `versao` (NFR8.4):** o `UPDATE` da marca grava só `publicacaoIncerta`. Assim, a gravação final do aceite que chegou primeiro continua válida, mesmo que o outro aceite já tenha gravado a marca; a conclusão sempre põe a marca em falso (BR5.1, BR6.5). Se a marca não puder ser gravada, o fluxo para sem publicar.
- **Gravação final após publicação confirmada (NFR8.5):** se falhar, o processo continua em Enviado para Backoffice com a marca, a resposta é 500 `ERRO_INTERNO` e o novo aceite publica de novo (BR6.4). É o único caso em que o tópico pode ter recebido uma mensagem que o banco não registrou, por isso tem registro de nível alto e métrica própria (NFR7.6). Se o outro aceite concluiu enquanto isso, o novo aceite recebe `PROCESSO_JA_DECIDIDO`.
- **Testes do intercalamento:**
  1. O aceite A conclui depois das conferências de B e antes da marca de B; B não publica, e o processo fica aceito com a marca falsa.
  2. B grava a marca e publica; A conclui antes de B gravar a conclusão; a gravação de B é recusada com `PROCESSO_JA_DECIDIDO` e o processo fica aceito com a marca falsa.
  3. Conferir que a gravação final de A continua válida depois de B gravar a marca, e que `versao` não muda com a marca.
  4. Derrubar a gravação final depois da publicação confirmada e conferir `ERRO_INTERNO`, marca verdadeira, registro de erro com `idProcesso` e novo aceite funcionando.
- Histórico sempre na transação da mudança (BR6.6).

## Tópico (NFR8.1, NFR2.5)

| Configuração | Publicado | Local |
|---|---|---|
| Fator de replicação | 3 | 1 |
| Mínimo de réplicas sincronizadas | 2 | 1 |
| Confirmação | todas as sincronizadas | todas as sincronizadas |
| Líder não sincronizado | desligado | indiferente |
| Retenção | 14 dias [assumption], acima do mínimo de 7, para cobrir falha antes de fim de semana ou feriado | padrão |

A configuração é definida como código e conferida em cada ambiente.

## Saúde e reinício (NFR7.3, NFR2.8)

Cada programa tem duas verificações:

- **Vivo** (`/saude/vivo`): o processo responde. É a que a plataforma usa para reiniciar. Não olha dependências, para uma queda do banco não causar reinícios em série.
- **Dependências** (`/saude`): usada pelo monitoramento. Detalhes em `observability-design.md`.

Os dois reiniciam sozinhos pela plataforma. Ao receber o pedido de parada, deixam de aceitar pedidos, esperam os em andamento por até 20 s e encerram o produtor e as conexões [assumption]. As migrações do banco rodam na publicação, antes de o programa novo atender, nunca na partida.

## Falha não tratada

Erro não previsto em um pedido é registrado e responde conforme o "Contrato de erro". Erro não capturado fora de um pedido encerra o processo, e a plataforma o reinicia.

## Cópia e recuperação (NFR2.2, NFR2.3)

- Cópia automática diária do banco, guardada por 7 dias, separada do banco principal, com o resultado registrado e conferido a cada dia útil.
- Restauração testada antes da primeira produção e a cada 6 meses, medindo o tempo contra "até as 19h do dia útil seguinte".

### Roteiro de restauração, nesta ordem

1. Registrar o instante da falha e fechar o acesso ao sistema.
2. Restaurar a cópia.
3. Encerrar todas as sessões.
4. **Reaplicar a carga de contas** (NFR4.15), com a carga mais recente, por quem opera a carga externa. Conferir que cada conta desativada na carga está desativada e que os perfis coincidem.
5. Comparar o tópico do período perdido com o banco, com a identidade de leitura, e gravar `publicacaoIncerta` **só nos processos que continuam em Enviado para Backoffice** e aparecem no tópico (um processo aceito nunca tem a marca, NFR8.4), registrando quem, quando e quais `idProcesso`. O papel de recuperação faz a gravação com a mesma condição de status.
6. **Senhas:** a restauração devolve as contas ao estado da cópia, então senhas trocadas e bloqueios posteriores a ela se perdem, e a carga não pode regravar `senhaProtegida` ou `senhaTemporaria` de conta existente. Antes de liberar, avisar os usuários de que a senha pode ter voltado à anterior à cópia; quem não conseguir entrar tem a senha inicial redefinida pela equipe de operação, com papel próprio no banco, registrando quem, quando e para qual conta [assumption].
7. Conferir a saúde dos dois programas e liberar o uso, registrando o instante.

O uso não é liberado sem os passos 3 a 6. Os cadastros perdidos são redigitados; os riscos aceitos de `reliability-requirements.md` continuam.

## Medida de disponibilidade (NFR2.1)

Uma parada conta como **recuperação do banco**, fora do cálculo, somente quando há restauração de cópia, do instante da falha (passo 1) ao da liberação (passo 7), ambos registrados. Qualquer outra queda do banco **entra** no cálculo [assumption].

## Assumptions & Open Questions

- [assumption] Os itens marcados acima são padrões deste desenho.
- Pergunta aberta: quem executa o roteiro de restauração e quem opera a carga externa ainda não têm nome.
- Pergunta aberta: como as áreas tratam o mesmo CPF recebido com dois identificadores.
