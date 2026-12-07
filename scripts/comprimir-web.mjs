/**
 * Pré-comprime os arquivos da aplicação (gzip e brotli) para o servidor de
 * interfaces entregá-los comprimidos (performance-design.md, "Entrega da aplicação").
 * Uso: node scripts/comprimir-web.mjs [pasta]   (padrão: apps/interfaces/dist/web)
 */
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const pasta = process.argv[2] ?? join(raiz, 'apps', 'interfaces', 'dist', 'web');
const EXTENSOES = new Set(['.html', '.js', '.css', '.svg', '.json', '.txt']);

function percorrer(diretorio) {
  for (const nome of readdirSync(diretorio)) {
    const caminho = join(diretorio, nome);
    if (statSync(caminho).isDirectory()) percorrer(caminho);
    else if (EXTENSOES.has(extname(nome))) comprimir(caminho);
  }
}

function comprimir(caminho) {
  const conteudo = readFileSync(caminho);
  if (conteudo.length < 512) return;
  writeFileSync(`${caminho}.gz`, gzipSync(conteudo, { level: 9 }));
  writeFileSync(
    `${caminho}.br`,
    brotliCompressSync(conteudo, {
      params: { [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY },
    }),
  );
}

percorrer(pasta);
console.log(`Arquivos comprimidos em ${pasta}`);
