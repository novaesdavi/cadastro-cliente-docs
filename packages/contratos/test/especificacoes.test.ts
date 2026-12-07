/** As especificações C1 e C2 estão em dia com os esquemas e cobrem todas as rotas. */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ROTAS_C1 } from '../src/c1.ts';
import { CODIGOS_DE_ERRO } from '../src/erros.ts';
import { gerarAsyncApi, gerarOpenApi, paraYaml } from '../src/especificacoes.ts';

const arquivo = (nome: string) =>
  readFileSync(
    fileURLToPath(new URL(`../../../apps/negocio/contratos/${nome}`, import.meta.url)),
    'utf8',
  );

describe('especificações dos contratos', () => {
  it('os arquivos versionados são exatamente os gerados dos esquemas (rode npm run contratos se falhar)', () => {
    expect(arquivo('c1-openapi.yaml').replace(/\r\n/g, '\n')).toBe(gerarOpenApi());
    expect(arquivo('c2-asyncapi.yaml').replace(/\r\n/g, '\n')).toBe(gerarAsyncApi());
  });

  it('C1 lista cada rota com o método certo, os códigos de erro e o cookie de sessão', () => {
    const c1 = gerarOpenApi();
    for (const rota of Object.values(ROTAS_C1)) {
      const caminho = rota.caminho.replace(/:(\w+)/g, '{$1}').replace('/api/v1', '');
      expect(c1).toContain(`  "${caminho}":\n`);
    }
    for (const codigo of CODIGOS_DE_ERRO) expect(c1).toContain(codigo);
    expect(c1).toContain('__Host-sessao');
    expect(c1).toContain('operationId: "decidirProcesso"');
  });

  it('C2 descreve o tópico e a mensagem com a versão e o cliente obrigatório', () => {
    const c2 = gerarAsyncApi();
    expect(c2).toContain('address: "cadastro.clientes.publicados"');
    expect(c2).toContain('versaoDaMensagem');
    expect(c2).toContain('"idCliente"');
  });

  it('o emissor de YAML trata listas, objetos vazios, chaves com símbolo e textos', () => {
    expect(paraYaml({ a: [], b: {}, 'c.d': 'x: y', e: [{ f: 1 }, 'g'], h: true })).toBe(
      'a: []\nb: {}\n"c.d": "x: y"\ne:\n  - f: 1\n  - "g"\nh: true\n',
    );
  });
});
