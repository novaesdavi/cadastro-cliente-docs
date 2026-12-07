/**
 * idCliente e idProcesso (NFR2.4): milissegundos desde 1970 vezes 1.000.000 mais
 * um valor aleatório de 0 a 999.999 de gerador criptográfico. Não dependem de
 * contador no banco, cabem em bigint e trafegam como texto.
 */
import { randomInt } from 'node:crypto';
import { ErroDoBanco } from '../banco/erros.ts';

export type GeradorDeIdentificador = () => string;

export function criarGeradorDeIdentificador(
  relogio: () => Date = () => new Date(),
): GeradorDeIdentificador {
  return () => (BigInt(relogio().getTime()) * 1_000_000n + BigInt(randomInt(1_000_000))).toString();
}

const RESTRICOES_DE_COLISAO = new Set(['cliente_pkey', 'processo_pkey']);

/** Em colisão de identificador, repete a gravação uma única vez, com identificadores novos. */
export async function repetirEmColisao<T>(gravar: () => Promise<T>): Promise<T> {
  try {
    return await gravar();
  } catch (erro) {
    if (erro instanceof ErroDoBanco && RESTRICOES_DE_COLISAO.has(erro.restricao ?? '')) {
      return gravar();
    }
    throw erro;
  }
}
