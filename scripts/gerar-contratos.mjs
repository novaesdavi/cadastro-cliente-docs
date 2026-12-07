/**
 * Gera as especificações C1 (OpenAPI) e C2 (AsyncAPI) em apps/negocio/contratos/
 * a partir dos esquemas de packages/contratos. Uso: npm run contratos
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gerarAsyncApi, gerarOpenApi } from '../packages/contratos/src/especificacoes.ts';

const pasta = join(fileURLToPath(new URL('..', import.meta.url)), 'apps', 'negocio', 'contratos');
mkdirSync(pasta, { recursive: true });
writeFileSync(join(pasta, 'c1-openapi.yaml'), gerarOpenApi());
writeFileSync(join(pasta, 'c2-asyncapi.yaml'), gerarAsyncApi());
console.log(`Especificações gravadas em ${pasta}`);
