/**
 * Gera os certificados de desenvolvimento em .certs/ (ignorada pelo git):
 * ca.crt, negocio.crt/key e interfaces.crt/key, todos para localhost.
 * Uso: node scripts/gerar-certificados.mjs [dias]   (padrão: 90)
 * Valem só para o ambiente local; nunca os use em homologação ou produção.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gerarCertificadosDeDesenvolvimento } from './apoio/certificados.ts';

const dias = Number(process.argv[2] ?? 90);
if (!Number.isInteger(dias) || dias < 1 || dias > 397) {
  console.error('Informe a validade em dias, de 1 a 397.');
  process.exit(1);
}

const pasta = join(fileURLToPath(new URL('..', import.meta.url)), '.certs');
mkdirSync(pasta, { recursive: true });
const certificados = await gerarCertificadosDeDesenvolvimento(dias);
const arquivos = {
  'ca.crt': certificados.ca,
  'negocio.crt': certificados.negocio.cert,
  'negocio.key': certificados.negocio.key,
  'interfaces.crt': certificados.interfaces.cert,
  'interfaces.key': certificados.interfaces.key,
};
for (const [nome, conteudo] of Object.entries(arquivos)) {
  writeFileSync(join(pasta, nome), conteudo, { mode: 0o600 });
}
console.log(`Certificados de desenvolvimento gravados em ${pasta} (validade de ${dias} dias).`);
