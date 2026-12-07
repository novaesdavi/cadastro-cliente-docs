/** Proteção de senha com Argon2id no formato PHC (NFR4.2). */
import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';

export interface ParametrosArgon2 {
  memoriaKiB: number;
  iteracoes: number;
  paralelismo: number;
}

/** 19 MiB, 2 iterações, paralelismo 1 (security-design.md). Não descem abaixo disto. */
export const PARAMETROS_ARGON2_MINIMOS: ParametrosArgon2 = {
  memoriaKiB: 19_456,
  iteracoes: 2,
  paralelismo: 1,
};

export function protegerSenha(senha: string, parametros: ParametrosArgon2): Promise<string> {
  return argon2.hash(senha, {
    type: argon2.argon2id,
    memoryCost: parametros.memoriaKiB,
    timeCost: parametros.iteracoes,
    parallelism: parametros.paralelismo,
  });
}

export async function conferirSenha(hash: string, senha: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, senha);
  } catch {
    // Hash em formato inválido nunca confere.
    return false;
  }
}

/** Confere se um hash PHC é Argon2id com exatamente os parâmetros configurados. */
export function hashTemOsParametros(hash: string, parametros: ParametrosArgon2): boolean {
  const partes = /^\$argon2id\$v=19\$([^$]+)\$[A-Za-z0-9+/]+\$[A-Za-z0-9+/]+$/.exec(hash);
  if (!partes) return false;
  const valores = new Map(partes[1]!.split(',').map((p) => p.split('=') as [string, string]));
  return (
    valores.size === 3 &&
    valores.get('m') === String(parametros.memoriaKiB) &&
    valores.get('t') === String(parametros.iteracoes) &&
    valores.get('p') === String(parametros.paralelismo)
  );
}

/** Resultado fixo de comparação, gerado na partida a partir de um valor aleatório. */
export function gerarHashFixo(parametros: ParametrosArgon2): Promise<string> {
  return protegerSenha(randomBytes(32).toString('base64url'), parametros);
}
