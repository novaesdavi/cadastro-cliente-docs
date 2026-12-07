/**
 * Preparo global dos testes: um PostgreSQL para a execução inteira.
 * Usa TEST_DATABASE_URL (de um administrador, em servidor só de testes) quando
 * definida; sem ela, sobe um PostgreSQL temporário pelo pacote embedded-postgres
 * (dispensa Docker). Os papéis são criados uma vez, com senhas aleatórias; cada
 * arquivo de teste cria o próprio banco.
 */
import { randomBytes } from 'node:crypto';
import pg from 'pg';
import type { TestProject } from 'vitest/node';
import {
  iniciarPostgresTemporario,
  type PostgresTemporario,
} from '../../../../scripts/apoio/postgres-temporario.ts';
import { garantirPapeis, type SenhasDosPapeis } from '../../src/operacao/preparar-banco.ts';

declare module 'vitest' {
  export interface ProvidedContext {
    urlDoBancoAdmin: string;
    senhasDosPapeis: SenhasDosPapeis;
  }
}

export default async function preparar(projeto: TestProject): Promise<() => Promise<void>> {
  let temporario: PostgresTemporario | undefined;
  let url = process.env.TEST_DATABASE_URL;
  if (!url) {
    temporario = await iniciarPostgresTemporario();
    url = temporario.urlAdmin;
  }
  const senha = () => randomBytes(24).toString('base64url');
  const senhas: SenhasDosPapeis = {
    migracao: senha(),
    aplicacao: senha(),
    carga: senha(),
    recuperacao: senha(),
    redefinicao: senha(),
  };
  const admin = new pg.Client({ connectionString: url });
  await admin.connect();
  try {
    await garantirPapeis(admin, senhas);
  } finally {
    await admin.end();
  }
  projeto.provide('urlDoBancoAdmin', url);
  projeto.provide('senhasDosPapeis', senhas);
  return async () => {
    await temporario?.encerrar();
  };
}
