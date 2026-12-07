/**
 * PostgreSQL temporário para testes e verificação local, pelo pacote
 * embedded-postgres (dispensa Docker). Os dados ficam em node_modules/.cache e
 * são apagados ao encerrar. A senha do superusuário é aleatória a cada execução.
 */
import { randomBytes } from 'node:crypto';
import { mkdirSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';

export interface PostgresTemporario {
  urlAdmin: string;
  encerrar(): Promise<void>;
}

const RAIZ = fileURLToPath(new URL('../../', import.meta.url));

export async function portaLivre(): Promise<number> {
  return new Promise((resolve, reject) => {
    const servidor = createServer();
    servidor.once('error', reject);
    servidor.listen(0, '127.0.0.1', () => {
      const endereco = servidor.address();
      const porta = typeof endereco === 'object' && endereco ? endereco.port : 0;
      servidor.close(() => resolve(porta));
    });
  });
}

export async function iniciarPostgresTemporario(): Promise<PostgresTemporario> {
  const base = join(RAIZ, 'node_modules', '.cache', 'postgres-temporario');
  const dados = join(base, `dados-${process.pid}-${randomBytes(4).toString('hex')}`);
  const temporarios = join(base, 'tmp');
  mkdirSync(temporarios, { recursive: true });
  // A biblioteca grava o arquivo de senha do initdb na pasta temporária do processo;
  // apontamos essa pasta para dentro do projeto.
  const anteriores = { TMP: process.env.TMP, TEMP: process.env.TEMP, TMPDIR: process.env.TMPDIR };
  process.env.TMP = process.env.TEMP = process.env.TMPDIR = temporarios;

  const senha = randomBytes(24).toString('base64url');
  const porta = await portaLivre();
  const registros: string[] = [];
  const postgres = new EmbeddedPostgres({
    databaseDir: dados,
    port: porta,
    user: 'postgres',
    password: senha,
    authMethod: 'scram-sha-256',
    persistent: false,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    onLog: (mensagem) => {
      registros.push(String(mensagem));
      if (registros.length > 50) registros.shift();
    },
    onError: (erro) => {
      registros.push(String(erro));
    },
  });

  try {
    await postgres.initialise();
    await postgres.start();
  } catch (erro) {
    throw new Error(`Não foi possível iniciar o PostgreSQL temporário:\n${registros.join('')}`, {
      cause: erro,
    });
  } finally {
    for (const [nome, valor] of Object.entries(anteriores)) {
      if (valor === undefined) delete process.env[nome];
      else process.env[nome] = valor;
    }
  }

  return {
    urlAdmin: `postgres://postgres:${senha}@127.0.0.1:${porta}/postgres`,
    async encerrar() {
      await postgres.stop();
      rmSync(dados, { recursive: true, force: true });
    },
  };
}
