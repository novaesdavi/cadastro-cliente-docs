/**
 * Prepara o PostgreSQL do compose.yaml (ou outro, indicado em BANCO_ADMIN_URL):
 * cria papéis e esquema, aplica as migrações e carrega duas contas de exemplo
 * fictícias. Grava as configurações dos dois programas em .certs/ (ignorada
 * pelo git): negocio.env, interfaces.env e contas-de-exemplo.txt.
 *
 * Uso (depois de `docker compose up -d` e `npm run certificados`):
 *   POSTGRES_PASSWORD=... node scripts/preparar-local.mjs
 * Depois, em duas janelas:
 *   node --env-file=.certs/negocio.env apps/negocio/src/main.ts
 *   node --env-file=.certs/interfaces.env apps/interfaces/src/servidor/main.ts
 */
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepararBancoLocal } from './apoio/ambiente-local.ts';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const certs = join(raiz, '.certs');
if (!existsSync(join(certs, 'ca.crt'))) {
  console.error('Gere os certificados antes: npm run certificados');
  process.exit(1);
}

const url =
  process.env.BANCO_ADMIN_URL ??
  (process.env.POSTGRES_PASSWORD
    ? `postgres://postgres:${encodeURIComponent(process.env.POSTGRES_PASSWORD)}@localhost:5432/postgres`
    : undefined);
if (!url) {
  console.error('Defina POSTGRES_PASSWORD (a mesma do compose.yaml) ou BANCO_ADMIN_URL.');
  process.exit(1);
}

const portaNegocio = process.env.PORTA_NEGOCIO ?? '3444';
const portaInterfaces = process.env.PORTA_INTERFACES ?? '3443';
const brokers = process.env.KAFKA_BROKERS ?? 'localhost:9092';

const banco = await prepararBancoLocal(url, 'cadastro');
const arquivo = (nome) => join(certs, nome);

writeFileSync(
  arquivo('negocio.env'),
  [
    'AMBIENTE=local',
    'HOST=127.0.0.1',
    `PORTA=${portaNegocio}`,
    `TLS_CERTIFICADO_ARQUIVO=${arquivo('negocio.crt')}`,
    `TLS_CHAVE_ARQUIVO=${arquivo('negocio.key')}`,
    `BANCO_HOST=${banco.host}`,
    `BANCO_PORTA=${banco.porta}`,
    `BANCO_NOME=${banco.nome}`,
    'BANCO_USUARIO=cadastro_aplicacao',
    `BANCO_SENHA=${banco.senhas.aplicacao}`,
    'BANCO_TLS=desligado',
    `TOPICO_BROKERS=${brokers}`,
    'TOPICO_AUTENTICACAO=nenhuma',
    '',
  ].join('\n'),
  { mode: 0o600 },
);
writeFileSync(
  arquivo('interfaces.env'),
  [
    'AMBIENTE=local',
    'HOST=127.0.0.1',
    `PORTA=${portaInterfaces}`,
    `TLS_CERTIFICADO_ARQUIVO=${arquivo('interfaces.crt')}`,
    `TLS_CHAVE_ARQUIVO=${arquivo('interfaces.key')}`,
    `ORIGEM_PUBLICA=https://localhost:${portaInterfaces}`,
    `NEGOCIO_URL=https://localhost:${portaNegocio}`,
    `NEGOCIO_CA_ARQUIVO=${arquivo('ca.crt')}`,
    '',
  ].join('\n'),
  { mode: 0o600 },
);

if (banco.contas.criadas.length > 0) {
  writeFileSync(
    arquivo('contas-de-exemplo.txt'),
    banco.contas.criadas
      .map(
        (c) =>
          `${c.login}  senha inicial: ${c.senhaInicial}  (será pedida a troca no primeiro acesso)`,
      )
      .join('\n') + '\n',
    { mode: 0o600 },
  );
}
console.log(
  `Banco local pronto. Configurações e contas de exemplo em ${certs}\n` +
    'Veja apps/README.md para iniciar os dois programas.',
);
