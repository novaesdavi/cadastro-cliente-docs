/**
 * Preparo do banco do ambiente local, com o mesmo código das rotinas de
 * operação: papéis, esquema, migrações e contas de exemplo fictícias.
 * As senhas dos papéis são aleatórias a cada preparo.
 */
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { PARAMETROS_ARGON2_MINIMOS } from '../../apps/negocio/src/acesso/senha.ts';
import {
  CONTAS_DE_EXEMPLO,
  carregarContas,
  type ResultadoDaCarga,
} from '../../apps/negocio/src/operacao/contas.ts';
import { migrar } from '../../apps/negocio/src/operacao/migrar.ts';
import {
  PAPEIS,
  garantirPapeis,
  prepararEsquema,
  type NomeDePapel,
  type SenhasDosPapeis,
} from '../../apps/negocio/src/operacao/preparar-banco.ts';

export interface BancoLocalPreparado {
  host: string;
  porta: number;
  nome: string;
  senhas: SenhasDosPapeis;
  contas: ResultadoDaCarga;
}

async function conectar(config: pg.ClientConfig): Promise<pg.Client> {
  const cliente = new pg.Client(config);
  await cliente.connect();
  return cliente;
}

export async function prepararBancoLocal(
  urlAdmin: string,
  nome: string,
  argon2 = PARAMETROS_ARGON2_MINIMOS,
): Promise<BancoLocalPreparado> {
  if (!/^[a-z][a-z0-9_]{0,40}$/.test(nome)) throw new Error('Nome de banco inválido.');
  const gerar = () => randomBytes(24).toString('base64url');
  const senhas: SenhasDosPapeis = {
    migracao: gerar(),
    aplicacao: gerar(),
    carga: gerar(),
    recuperacao: gerar(),
    redefinicao: gerar(),
  };
  const url = new URL(urlAdmin);

  const geral = await conectar({ connectionString: urlAdmin });
  try {
    await garantirPapeis(geral, senhas);
    const existe = await geral.query('SELECT 1 FROM pg_database WHERE datname = $1', [nome]);
    if (!existe.rowCount) await geral.query(`CREATE DATABASE ${pg.escapeIdentifier(nome)}`);
  } finally {
    await geral.end();
  }

  const doBanco = new URL(urlAdmin);
  doBanco.pathname = `/${nome}`;
  const admin = await conectar({ connectionString: doBanco.toString() });
  try {
    await prepararEsquema(admin);
  } finally {
    await admin.end();
  }

  const comPapel = (papel: NomeDePapel) =>
    conectar({
      host: url.hostname,
      port: Number(url.port || 5432),
      database: nome,
      user: PAPEIS[papel],
      password: senhas[papel],
    });
  const migracao = await comPapel('migracao');
  try {
    await migrar(migracao);
  } finally {
    await migracao.end();
  }
  const carga = await comPapel('carga');
  let contas: ResultadoDaCarga;
  try {
    contas = await carregarContas(carga, CONTAS_DE_EXEMPLO, argon2);
  } finally {
    await carga.end();
  }
  return { host: url.hostname, porta: Number(url.port || 5432), nome, senhas, contas };
}
