/**
 * Conjunto de conexões, prazos e transações (performance-design.md e
 * reliability-design.md). Todo SQL usa parâmetros.
 */
import pg from 'pg';
import type { ConfiguracaoDoBanco } from '../config.ts';
import { ErroDeNegocio } from '../comum/erros.ts';
import type { Prazo } from '../comum/prazo.ts';
import { traduzirErroDoBanco, ErroDoBanco } from './erros.ts';

export const PRAZOS_DO_BANCO = {
  conexaoMs: 1_000,
  comandoMs: 2_000,
  travaMs: 1_500,
  clienteMs: 2_500,
  transacaoParadaMs: 5_000,
  ociosaMs: 10 * 60_000,
} as const;

export interface Executor {
  consultar<R extends pg.QueryResultRow = pg.QueryResultRow>(
    sql: string,
    parametros?: unknown[],
  ): Promise<pg.QueryResult<R>>;
}

export function opcoesDoConjunto(config: ConfiguracaoDoBanco): pg.PoolConfig {
  return {
    host: config.host,
    port: config.porta,
    database: config.nome,
    user: config.usuario,
    password: config.senha,
    // verify-full: confere a cadeia pela autoridade configurada e o nome do servidor.
    ssl: config.tls === 'verify-full' ? { ca: config.ca, rejectUnauthorized: true } : false,
    max: 10,
    min: 2,
    idleTimeoutMillis: PRAZOS_DO_BANCO.ociosaMs,
    connectionTimeoutMillis: PRAZOS_DO_BANCO.conexaoMs,
    statement_timeout: PRAZOS_DO_BANCO.comandoMs,
    lock_timeout: PRAZOS_DO_BANCO.travaMs,
    query_timeout: PRAZOS_DO_BANCO.clienteMs,
    idle_in_transaction_session_timeout: PRAZOS_DO_BANCO.transacaoParadaMs,
    keepAlive: true,
  };
}

export class Banco {
  private readonly pool: pg.Pool;

  constructor(pool: pg.Pool) {
    this.pool = pool;
    // Uma conexão ociosa quebrada é descartada pelo conjunto; sem este tratador
    // o programa encerraria quando o banco caísse (NFR2.7).
    this.pool.on('error', () => {});
  }

  static criar(config: ConfiguracaoDoBanco): Banco {
    return new Banco(new pg.Pool(opcoesDoConjunto(config)));
  }

  private async obterConexao(): Promise<pg.PoolClient> {
    try {
      return await this.pool.connect();
    } catch (erro) {
      const traduzido = traduzirErroDoBanco(erro) as ErroDoBanco;
      throw new ErroDoBanco({ indisponivel: true, codigoBanco: traduzido.codigoBanco });
    }
  }

  /** Um comando de leitura (ou a renovação de sessão) fora de transação explícita. */
  async consultar<R extends pg.QueryResultRow = pg.QueryResultRow>(
    prazo: Prazo,
    sql: string,
    parametros: unknown[] = [],
  ): Promise<pg.QueryResult<R>> {
    prazo.exigir();
    const conexao = await this.obterConexao();
    let descartar = false;
    try {
      return await conexao.query<R>(sql, parametros);
    } catch (erro) {
      const traduzido = traduzirErroDoBanco(erro);
      descartar = traduzido instanceof ErroDoBanco && traduzido.conexaoPerdida;
      throw traduzido;
    } finally {
      conexao.release(descartar);
    }
  }

  /**
   * Executa em uma transação. Com o prazo vencido, o COMMIT nunca é enviado.
   * Só um COMMIT já enviado e sem resposta gera RESULTADO_DESCONHECIDO.
   */
  async transacao<T>(prazo: Prazo, executar: (tx: Executor) => Promise<T>): Promise<T> {
    prazo.exigir();
    const conexao = await this.obterConexao();
    let descartar = false;
    const rodar = async <R extends pg.QueryResultRow>(sql: string, parametros: unknown[] = []) => {
      try {
        return await conexao.query<R>(sql, parametros);
      } catch (erro) {
        throw traduzirErroDoBanco(erro);
      }
    };
    const tx: Executor = {
      consultar: async <R extends pg.QueryResultRow>(sql: string, parametros?: unknown[]) => {
        prazo.exigir();
        return rodar<R>(sql, parametros);
      },
    };

    try {
      await rodar('BEGIN');
      const resultado = await executar(tx);
      prazo.exigir();
      await this.confirmar(conexao);
      return resultado;
    } catch (erro) {
      descartar = await this.desfazer(conexao, erro);
      throw erro;
    } finally {
      conexao.release(descartar);
    }
  }

  private async confirmar(conexao: pg.PoolClient): Promise<void> {
    let resposta: pg.QueryResult;
    try {
      resposta = await conexao.query('COMMIT');
    } catch (erro) {
      const traduzido = traduzirErroDoBanco(erro);
      const codigo = traduzido instanceof ErroDoBanco ? (traduzido.codigoBanco ?? '') : '';
      // Violação de restrição ou conflito: o servidor respondeu que desfez.
      if (codigo.startsWith('23') || codigo.startsWith('40001')) throw traduzido;
      throw new ComandoDeConfirmacaoSemResposta();
    }
    if (resposta.command !== 'COMMIT') throw new ErroDoBanco({ indisponivel: false });
  }

  private async desfazer(conexao: pg.PoolClient, erro: unknown): Promise<boolean> {
    if (erro instanceof ComandoDeConfirmacaoSemResposta) return true;
    if (erro instanceof ErroDoBanco && erro.conexaoPerdida) return true;
    try {
      await conexao.query('ROLLBACK');
      return false;
    } catch {
      return true;
    }
  }

  async encerrar(): Promise<void> {
    await this.pool.end();
  }
}

export class ComandoDeConfirmacaoSemResposta extends ErroDeNegocio {
  constructor() {
    super('RESULTADO_DESCONHECIDO');
    this.name = 'ComandoDeConfirmacaoSemResposta';
  }
}
