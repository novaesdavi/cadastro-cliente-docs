/**
 * Migrações do banco. Rodam na publicação, antes de o programa novo atender,
 * nunca na partida do programa. Usam o papel de Migração.
 */
import { fileURLToPath } from 'node:url';
import { runner } from 'node-pg-migrate';
import type pg from 'pg';
import { ESQUEMA } from './preparar-banco.ts';

export const DIRETORIO_DAS_MIGRACOES = fileURLToPath(new URL('../../migracoes', import.meta.url));

export async function migrar(cliente: pg.Client): Promise<string[]> {
  const aplicadas = await runner({
    dbClient: cliente,
    dir: DIRETORIO_DAS_MIGRACOES,
    direction: 'up',
    schema: ESQUEMA,
    migrationsSchema: ESQUEMA,
    migrationsTable: 'migracoes_aplicadas',
    createSchema: false,
    logger: { info: () => {}, warn: () => {}, error: () => {} },
  });
  return aplicadas.map((m) => m.name);
}
