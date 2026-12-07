-- Up Migration
-- Permissões por papel de security-design.md (NFR4.15, NFR5.1). Os papéis são
-- criados antes, pela tarefa de preparo do banco.

-- Aplicação: só os dados de que precisa, sem alterar o esquema.
GRANT SELECT ON usuario TO cadastro_aplicacao;
GRANT UPDATE (senha_protegida, senha_temporaria, tentativas_erradas, bloqueado_ate)
  ON usuario TO cadastro_aplicacao;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON controle_de_tentativas, sessao, consulta_realizada TO cadastro_aplicacao;
GRANT SELECT, INSERT, UPDATE ON cliente, processo TO cadastro_aplicacao;
GRANT SELECT, INSERT ON envio, tentativa_publicacao TO cadastro_aplicacao;
-- Histórico: só ler e acrescentar.
GRANT SELECT, INSERT ON registro_historico TO cadastro_aplicacao;

-- Carga externa: lê e cria contas; nas existentes só altera as colunas abaixo.
-- A senha inicial só é definida na criação da conta.
GRANT SELECT ON usuario TO cadastro_carga;
GRANT INSERT (login, nome, email, perfis, situacao, senha_protegida) ON usuario TO cadastro_carga;
GRANT UPDATE (login, nome, email, perfis, situacao) ON usuario TO cadastro_carga;

-- Recuperação: lê processos, grava a marca e encerra sessões.
GRANT SELECT ON processo, sessao TO cadastro_recuperacao;
GRANT UPDATE (publicacao_incerta) ON processo TO cadastro_recuperacao;
GRANT UPDATE (encerrada_em) ON sessao TO cadastro_recuperacao;

-- Redefinição de senha inicial (só após restauração): lê a conta e altera só as duas colunas.
GRANT SELECT ON usuario TO cadastro_redefinicao;
GRANT UPDATE (senha_protegida, senha_temporaria, tentativas_erradas, bloqueado_ate)
  ON usuario TO cadastro_redefinicao;

-- Down Migration
REVOKE ALL ON usuario, controle_de_tentativas, sessao, consulta_realizada, cliente,
  processo, envio, registro_historico, tentativa_publicacao
  FROM cadastro_aplicacao, cadastro_carga, cadastro_recuperacao, cadastro_redefinicao;
