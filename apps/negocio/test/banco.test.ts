/** Banco e papéis: restrições e permissões negadas (NFR4.15, NFR5.1, BR4.5). */
import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { migrar } from '../src/operacao/migrar.ts';
import { criarBancoDeTeste, type BancoDeTeste } from './apoio/banco.ts';

let banco: BancoDeTeste;
let app: pg.Client;
let carga: pg.Client;
let recuperacao: pg.Client;

const NEGADO = '42501';
const codigo = (promessa: Promise<unknown>) =>
  promessa.then(
    () => 'ok',
    (erro: { code?: string; constraint?: string }) => erro.constraint ?? erro.code ?? 'outro',
  );

beforeAll(async () => {
  banco = await criarBancoDeTeste();
  app = await banco.conectar('aplicacao');
  carga = await banco.conectar('carga');
  recuperacao = await banco.conectar('recuperacao');

  await carga.query(
    `INSERT INTO usuario (login, nome, email, perfis, situacao, senha_protegida)
     VALUES ('ana', 'Ana Fictícia', 'ana@exemplo.test', '{setorDeCadastro}', 'ativa', 'hash')`,
  );
  await app.query(`INSERT INTO cliente (id_cliente, cpf) VALUES (1, '52998224725')`);
  await app.query(inserirProcesso(10, 'enviadoParaBackoffice'));
  await app.query(
    `INSERT INTO registro_historico (id_cliente, cpf_do_cliente, id_processo, tipo_registro, campo, id_usuario, data_hora)
     VALUES (1, '52998224725', 10, 'statusDoCliente', 'statusDoCliente', 1, now())`,
  );
});

afterAll(async () => {
  await banco?.encerrar();
});

function inserirProcesso(id: number, status: string) {
  return {
    text: `INSERT INTO processo (id_processo, id_cliente, tipo, status, dados_novos, criado_por, criado_em)
           VALUES ($1, 1, 'novoCadastro', $2, '{"nome":"Pessoa","cpf":"52998224725"}', 1, now())`,
    values: [id, status],
  };
}

describe('restrições do banco', () => {
  it('não deixa dois clientes com o mesmo CPF', async () => {
    expect(
      await codigo(app.query(`INSERT INTO cliente (id_cliente, cpf) VALUES (2, '52998224725')`)),
    ).toBe('cliente_cpf_uk');
  });

  it('permite no máximo um processo aberto por cliente', async () => {
    for (const status of ['enviadoParaBackoffice', 'rascunho', 'devolvidoParaCorrecao']) {
      expect(await codigo(app.query(inserirProcesso(11, status)))).toBe('processo_um_aberto_uk');
    }
    expect(await codigo(app.query(inserirProcesso(12, 'alteracoesDescartadas')))).toBe('ok');
  });

  it('recusa conta com login repetido, perfis inválidos e cliente ativo sem nome', async () => {
    const conta = (login: string, perfis: string) =>
      carga.query(
        `INSERT INTO usuario (login, nome, email, perfis, situacao, senha_protegida)
         VALUES ($1, 'x', 'x@exemplo.test', $2, 'ativa', 'hash')`,
        [login, perfis],
      );
    expect(await codigo(conta('ANA', '{backoffice}'))).toBe('usuario_login_uk');
    expect(await codigo(conta(' bia ', '{backoffice}'))).toBe('usuario_login_aparado_ck');
    expect(await codigo(conta('bia', '{administrador}'))).toBe('usuario_perfis_ck');
    expect(await codigo(conta('bia', '{backoffice,backoffice}'))).toBe('usuario_perfis_ck');
    expect(
      await codigo(app.query(`UPDATE cliente SET status = 'ativo' WHERE id_cliente = 1`)),
    ).toBe('cliente_ativo_com_nome_ck');
  });
});

describe('permissões por papel', () => {
  it('a aplicação só lê e acrescenta no histórico, no envio e nas tentativas', async () => {
    for (const sql of [
      `UPDATE registro_historico SET campo = 'x'`,
      'DELETE FROM registro_historico',
      'TRUNCATE registro_historico',
      'UPDATE envio SET enviado_em = now()',
      'DELETE FROM envio',
      'DELETE FROM tentativa_publicacao',
    ]) {
      expect(await codigo(app.query(sql)), sql).toBe(NEGADO);
    }
    const leitura = await app.query('SELECT count(*)::int AS n FROM registro_historico');
    expect(leitura.rows[0].n).toBe(1);
  });

  it('a aplicação não altera o esquema nem cria ou muda contas', async () => {
    for (const sql of [
      'CREATE TABLE intrusa (x int)',
      'ALTER TABLE cliente ADD COLUMN x int',
      'DROP TABLE envio',
      `INSERT INTO usuario (login, nome, email, perfis, situacao, senha_protegida) VALUES ('z','z','z','{backoffice}','ativa','h')`,
      `UPDATE usuario SET perfis = '{backoffice}'`,
      `UPDATE usuario SET situacao = 'desativada'`,
      'DELETE FROM usuario',
      'DELETE FROM cliente',
    ]) {
      expect(await codigo(app.query(sql)), sql).toBe(NEGADO);
    }
  });

  it('o banco recusa à carga externa cada coluna proibida, também no ON CONFLICT', async () => {
    for (const sql of [
      `UPDATE usuario SET senha_protegida = 'outro'`,
      'UPDATE usuario SET senha_temporaria = false',
      'UPDATE usuario SET tentativas_erradas = 0',
      'UPDATE usuario SET bloqueado_ate = NULL',
      `INSERT INTO usuario (login, nome, email, perfis, situacao, senha_protegida)
         VALUES ('ana','a','a','{backoffice}','ativa','novo')
         ON CONFLICT ((lower(login))) DO UPDATE SET senha_protegida = EXCLUDED.senha_protegida`,
      `INSERT INTO usuario (login, nome, email, perfis, situacao, senha_protegida, senha_temporaria)
         VALUES ('caio','c','c','{backoffice}','ativa','h', false)`,
      'DELETE FROM usuario',
      'SELECT * FROM cliente',
      'SELECT * FROM sessao',
      'SELECT * FROM registro_historico',
    ]) {
      expect(await codigo(carga.query(sql)), sql).toBe(NEGADO);
    }
    expect(await codigo(carga.query(`UPDATE usuario SET situacao = 'desativada'`))).toBe('ok');
  });

  it('a recuperação só grava a marca de publicação e o encerramento de sessões', async () => {
    expect(await codigo(recuperacao.query('UPDATE processo SET publicacao_incerta = true'))).toBe(
      'ok',
    );
    expect(await codigo(recuperacao.query('UPDATE sessao SET encerrada_em = now()'))).toBe('ok');
    for (const sql of [
      `UPDATE processo SET status = 'rascunho'`,
      'UPDATE sessao SET ultima_atividade_em = now()',
      'SELECT * FROM usuario',
      'SELECT * FROM cliente',
    ]) {
      expect(await codigo(recuperacao.query(sql)), sql).toBe(NEGADO);
    }
  });

  it('rodar as migrações de novo não aplica nada', async () => {
    expect(await migrar(await banco.conectar('migracao'))).toEqual([]);
  });
});
