/**
 * Banco próprio para cada arquivo de teste, preparado com o mesmo código das
 * tarefas de operação (papéis, esquema e migrações). Só dados fictícios.
 */
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import { inject } from 'vitest';
import { migrar } from '../../src/operacao/migrar.ts';
import { PAPEIS, prepararEsquema, type NomeDePapel } from '../../src/operacao/preparar-banco.ts';
import type { ConfiguracaoDoBanco } from '../../src/config.ts';

export interface BancoDeTeste {
  nome: string;
  config(papel: NomeDePapel): ConfiguracaoDoBanco;
  /** Conexão nova com o papel indicado. É fechada junto com o banco. */
  conectar(papel: NomeDePapel | 'admin'): Promise<pg.Client>;
  encerrar(): Promise<void>;
}

async function comCliente<T>(url: string, usar: (cliente: pg.Client) => Promise<T>): Promise<T> {
  const cliente = new pg.Client({ connectionString: url });
  await cliente.connect();
  try {
    return await usar(cliente);
  } finally {
    await cliente.end();
  }
}

export async function criarBancoDeTeste(): Promise<BancoDeTeste> {
  const urlAdmin = inject('urlDoBancoAdmin');
  const senhas = inject('senhasDosPapeis');
  const nome = `teste_${randomBytes(6).toString('hex')}`;
  await comCliente(urlAdmin, (c) => c.query(`CREATE DATABASE ${nome}`));

  const urlDoBanco = new URL(urlAdmin);
  urlDoBanco.pathname = `/${nome}`;
  await comCliente(urlDoBanco.toString(), prepararEsquema);

  const config = (papel: NomeDePapel): ConfiguracaoDoBanco => ({
    host: urlDoBanco.hostname,
    porta: Number(urlDoBanco.port || 5432),
    nome,
    usuario: PAPEIS[papel],
    senha: senhas[papel],
    tls: 'desligado',
  });

  const abertos: pg.Client[] = [];
  const conectar = async (papel: NomeDePapel | 'admin') => {
    let cliente: pg.Client;
    if (papel === 'admin') {
      cliente = new pg.Client({ connectionString: urlDoBanco.toString() });
    } else {
      const c = config(papel);
      cliente = new pg.Client({
        host: c.host,
        port: c.porta,
        database: c.nome,
        user: c.usuario,
        password: c.senha,
      });
    }
    cliente.on('error', () => {});
    await cliente.connect();
    if (papel === 'admin') await cliente.query('SET search_path = cadastro');
    abertos.push(cliente);
    return cliente;
  };

  await migrar(await conectar('migracao'));

  return {
    nome,
    config,
    conectar,
    async encerrar() {
      await Promise.allSettled(abertos.map((c) => c.end()));
      await comCliente(urlAdmin, (c) => c.query(`DROP DATABASE IF EXISTS ${nome} WITH (FORCE)`));
    },
  };
}
