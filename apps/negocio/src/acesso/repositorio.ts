/** Dados do bloco Acesso: contas, controle de tentativas e sessões. */
import type { Perfil } from '@cadastro/contratos';
import type { Executor } from '../banco/banco.ts';

export interface Conta {
  idUsuario: string;
  perfis: Perfil[];
  situacao: 'ativa' | 'desativada';
  senhaProtegida: string;
  senhaTemporaria: boolean;
  tentativasErradas: number;
  bloqueadoAte: Date | null;
}

export interface Controle {
  tentativasErradas: number;
  bloqueadoAte: Date | null;
}

const COLUNAS_DA_CONTA = `id_usuario AS "idUsuario", perfis, situacao,
  senha_protegida AS "senhaProtegida", senha_temporaria AS "senhaTemporaria",
  tentativas_erradas AS "tentativasErradas", bloqueado_ate AS "bloqueadoAte"`;

export async function buscarContaPorLogin(
  db: Executor,
  login: string,
  opcoes: { travar?: boolean } = {},
): Promise<Conta | undefined> {
  const { rows } = await db.consultar<Conta>(
    `SELECT ${COLUNAS_DA_CONTA} FROM usuario WHERE lower(login) = lower($1)${opcoes.travar ? ' FOR UPDATE' : ''}`,
    [login],
  );
  return rows[0];
}

export async function buscarContaPorId(
  db: Executor,
  idUsuario: string,
): Promise<Conta | undefined> {
  const { rows } = await db.consultar<Conta>(
    `SELECT ${COLUNAS_DA_CONTA} FROM usuario WHERE id_usuario = $1`,
    [idUsuario],
  );
  return rows[0];
}

export async function gravarTentativasDaConta(
  db: Executor,
  idUsuario: string,
  controle: Controle,
): Promise<void> {
  await db.consultar(
    'UPDATE usuario SET tentativas_erradas = $2, bloqueado_ate = $3 WHERE id_usuario = $1',
    [idUsuario, controle.tentativasErradas, controle.bloqueadoAte],
  );
}

export async function buscarControle(db: Executor, login: string): Promise<Controle | undefined> {
  const { rows } = await db.consultar<Controle>(
    `SELECT tentativas_erradas AS "tentativasErradas", bloqueado_ate AS "bloqueadoAte"
       FROM controle_de_tentativas WHERE login_informado = $1`,
    [login],
  );
  return rows[0];
}

/** Cria o controle de um login inexistente, se faltar, e trava a linha. */
export async function travarControle(db: Executor, login: string, agora: Date): Promise<Controle> {
  await db.consultar(
    `INSERT INTO controle_de_tentativas (login_informado, ultima_tentativa_em)
     VALUES ($1, $2) ON CONFLICT (login_informado) DO NOTHING`,
    [login, agora],
  );
  const { rows } = await db.consultar<Controle>(
    `SELECT tentativas_erradas AS "tentativasErradas", bloqueado_ate AS "bloqueadoAte"
       FROM controle_de_tentativas WHERE login_informado = $1 FOR UPDATE`,
    [login],
  );
  return rows[0]!;
}

export async function gravarControle(
  db: Executor,
  login: string,
  controle: Controle,
  ultimaTentativaEm: Date,
): Promise<void> {
  await db.consultar(
    `UPDATE controle_de_tentativas
        SET tentativas_erradas = $2, bloqueado_ate = $3, ultima_tentativa_em = $4
      WHERE login_informado = $1`,
    [login, controle.tentativasErradas, controle.bloqueadoAte, ultimaTentativaEm],
  );
}

export async function criarSessao(
  db: Executor,
  idSessao: string,
  idUsuario: string,
  agora: Date,
): Promise<void> {
  await db.consultar(
    `INSERT INTO sessao (id_sessao, id_usuario, iniciada_em, ultima_atividade_em)
     VALUES ($1, $2, $3, $3)`,
    [idSessao, idUsuario, agora],
  );
}

export async function encerrarSessao(db: Executor, idSessao: string, agora: Date): Promise<void> {
  await db.consultar(
    'UPDATE sessao SET encerrada_em = $2 WHERE id_sessao = $1 AND encerrada_em IS NULL',
    [idSessao, agora],
  );
}

export interface SessaoRenovada {
  idUsuario: string;
  perfis: Perfil[];
  senhaTemporaria: boolean;
  nome?: string;
}

/** Só confere, com a mesma condição de validade do UPDATE acima; não grava nada (BR1.10). */
export const SQL_LER_SESSAO = `SELECT u.id_usuario AS "idUsuario", u.nome, u.perfis,
         u.senha_temporaria AS "senhaTemporaria"
    FROM sessao s JOIN usuario u ON u.id_usuario = s.id_usuario
   WHERE s.id_sessao = $1 AND s.encerrada_em IS NULL AND s.ultima_atividade_em > $2
     AND u.situacao = 'ativa'`;

/** Confere e renova o prazo em um único UPDATE condicional (BR1.6, BR1.9). */
export const SQL_RENOVAR_SESSAO = `UPDATE sessao s SET ultima_atividade_em = $2
    FROM usuario u
   WHERE s.id_sessao = $1 AND s.encerrada_em IS NULL AND s.ultima_atividade_em > $3
     AND u.id_usuario = s.id_usuario AND u.situacao = 'ativa'
  RETURNING u.id_usuario AS "idUsuario", u.perfis, u.senha_temporaria AS "senhaTemporaria"`;

/** Só troca se o hash atual ainda é o que foi conferido. */
export async function gravarNovaSenha(
  db: Executor,
  idUsuario: string,
  hashAnterior: string,
  hashNovo: string,
): Promise<boolean> {
  const resultado = await db.consultar(
    `UPDATE usuario SET senha_protegida = $3, senha_temporaria = false
      WHERE id_usuario = $1 AND senha_protegida = $2`,
    [idUsuario, hashAnterior, hashNovo],
  );
  return resultado.rowCount === 1;
}

/** Apaga um lote de sessões antigas; as consultas feitas saem junto (cascata). */
export async function apagarSessoesAntigas(
  db: Executor,
  encerradasAntesDe: Date,
  paradasAntesDe: Date,
  lote: number,
): Promise<number> {
  const resultado = await db.consultar(
    `DELETE FROM sessao WHERE id_sessao IN (
       SELECT id_sessao FROM sessao
        WHERE encerrada_em < $1 OR ultima_atividade_em < $2
        LIMIT $3)`,
    [encerradasAntesDe, paradasAntesDe, lote],
  );
  return resultado.rowCount ?? 0;
}

export async function apagarControlesAntigos(
  db: Executor,
  agora: Date,
  semTentativaDesde: Date,
  lote: number,
): Promise<number> {
  const resultado = await db.consultar(
    `DELETE FROM controle_de_tentativas WHERE login_informado IN (
       SELECT login_informado FROM controle_de_tentativas
        WHERE (bloqueado_ate IS NULL OR bloqueado_ate <= $1) AND ultima_tentativa_em < $2
        LIMIT $3)`,
    [agora, semTentativaDesde, lote],
  );
  return resultado.rowCount ?? 0;
}
