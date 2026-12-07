/** Servidor de interfaces: proteções, repasse sem repetição, erros 502, cabeçalhos e saúde. */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer as criarServidorHttps, type Server } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { criarRegistrador } from '@cadastro/contratos/servidor';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  gerarCertificadosDeDesenvolvimento,
  type CertificadosDeDesenvolvimento,
} from '../../../../scripts/apoio/certificados.ts';
import { criarServidorDeInterfaces } from '../../src/servidor/app.ts';
import type { ConfiguracaoDasInterfaces } from '../../src/servidor/config.ts';
import { criarClienteDoNegocio, type ClienteDoNegocio } from '../../src/servidor/repasse.ts';

const ORIGEM = 'https://localhost:3443';
const UUID = '0b8f1d7e-5a6c-4e2b-9d3f-1a2b3c4d5e6f';

interface PedidoVisto {
  metodo: string;
  url: string;
  cabecalhos: Record<string, string | string[] | undefined>;
  corpo: string;
}

let certs: CertificadosDeDesenvolvimento;
let negocio: Server;
let portaDoNegocio: number;
let pedidos: PedidoVisto[];
let comportamento: (
  req: import('node:http').IncomingMessage,
  res: import('node:http').ServerResponse,
) => void;
let cliente: ClienteDoNegocio;
let app: FastifyInstance;
let web: string;
let linhasDeLog: string[];

const config = (url: string, ca: string, diretorioWeb: string): ConfiguracaoDasInterfaces => ({
  ambiente: 'local',
  host: '127.0.0.1',
  porta: 3443,
  tls: { certificado: certs.interfaces.cert, chave: certs.interfaces.key },
  origemPublica: ORIGEM,
  negocio: { url: new URL(url), ca, nomeTls: 'localhost' },
  diretorioWeb,
});

const cabecalhosDeInterface = {
  origin: ORIGEM,
  'x-requisicao': 'interface',
  'content-type': 'application/json',
};

async function levantar(
  c: ConfiguracaoDasInterfaces,
  cli: ClienteDoNegocio,
  prazos?: { aceiteMs: number; demaisMs: number },
) {
  return criarServidorDeInterfaces({
    config: c,
    registro: criarRegistrador('interfaces', { write: (l: string) => void linhasDeLog.push(l) }),
    negocio: cli,
    semTls: true,
    ...(prazos ? { prazos } : {}),
  });
}

beforeAll(async () => {
  certs = await gerarCertificadosDeDesenvolvimento(2);
  negocio = criarServidorHttps({ cert: certs.negocio.cert, key: certs.negocio.key }, (req, res) => {
    const partes: Buffer[] = [];
    req.on('data', (p: Buffer) => partes.push(p));
    req.on('end', () => {
      pedidos.push({
        metodo: req.method ?? '',
        url: req.url ?? '',
        cabecalhos: req.headers,
        corpo: Buffer.concat(partes).toString('utf8'),
      });
      comportamento(req, res);
    });
  });
  await new Promise<void>((resolve) => negocio.listen(0, '127.0.0.1', resolve));
  portaDoNegocio = (negocio.address() as AddressInfo).port;

  web = mkdtempSync(join(tmpdir(), 'web-'));
  mkdirSync(join(web, 'assets'));
  writeFileSync(join(web, 'index.html'), '<!doctype html><title>Cadastro</title>');
  writeFileSync(join(web, 'assets', 'app-abc123.js'), 'console.log(1)');
  cliente = criarClienteDoNegocio(
    config(`https://localhost:${portaDoNegocio}`, certs.ca, web).negocio,
  );
  linhasDeLog = [];
  app = await levantar(config(`https://localhost:${portaDoNegocio}`, certs.ca, web), cliente);
});

afterAll(async () => {
  await app?.close();
  cliente?.encerrar();
  await new Promise((r) => negocio?.close(r));
  rmSync(web, { recursive: true, force: true });
});

beforeEach(() => {
  pedidos = [];
  comportamento = (_req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true }));
  };
});

describe('proteção contra requisição forjada', () => {
  it('recusa com 403 SEM_PERMISSAO, sem repassar, quando falta ou não confere Origin, X-Requisicao ou o tipo JSON', async () => {
    const corpo = JSON.stringify({ login: 'a', senha: 'b' });
    const variacoes: Array<Record<string, string>> = [
      { ...cabecalhosDeInterface, origin: 'https://outro.exemplo' },
      { 'x-requisicao': 'interface', 'content-type': 'application/json' },
      { origin: ORIGEM, 'content-type': 'application/json' },
      { ...cabecalhosDeInterface, 'x-requisicao': 'outro' },
      { ...cabecalhosDeInterface, 'content-type': 'text/plain' },
    ];
    for (const headers of variacoes) {
      const r = await app.inject({
        method: 'POST',
        url: '/api/v1/sessoes',
        headers,
        payload: corpo,
      });
      expect(r.statusCode).toBe(403);
      expect(r.json()).toMatchObject({ codigo: 'SEM_PERMISSAO' });
    }
    const delSemMarca = await app.inject({
      method: 'DELETE',
      url: '/api/v1/sessoes',
      headers: { origin: ORIGEM },
    });
    expect(delSemMarca.statusCode).toBe(403);
    expect(pedidos).toHaveLength(0);
  });

  it('GET não exige Origin, e DELETE sem corpo passa com Origin e X-Requisicao', async () => {
    expect((await app.inject({ method: 'GET', url: '/api/v1/sessoes/atual' })).statusCode).toBe(
      200,
    );
    const sair = await app.inject({
      method: 'DELETE',
      url: '/api/v1/sessoes',
      headers: { origin: ORIGEM, 'x-requisicao': 'interface' },
    });
    expect(sair.statusCode).toBe(200);
    expect(pedidos.map((p) => `${p.metodo} ${p.url}`)).toEqual([
      'GET /api/v1/sessoes/atual',
      'DELETE /api/v1/sessoes',
    ]);
  });
});

describe('repasse', () => {
  it('cria o idPedido, ignora o do navegador, repassa só o cookie da sessão e devolve só o Set-Cookie do negócio', async () => {
    comportamento = (_req, res) => {
      res.writeHead(409, {
        'content-type': 'application/json',
        'set-cookie': '__Host-sessao=novo; Path=/; Secure; HttpOnly; SameSite=Strict',
        'x-interno': 'segredo',
      });
      res.end(
        JSON.stringify({
          codigo: 'CADASTRO_JA_INICIADO',
          mensagem: 'Cadastro já iniciado para este CPF.',
        }),
      );
    };
    const r = await app.inject({
      method: 'POST',
      url: '/api/v1/processos',
      headers: {
        ...cabecalhosDeInterface,
        cookie: `outro=1; __Host-sessao=abc; analitico=2`,
        'x-id-pedido': 'forjado-123456',
        'x-id-consulta': 'nao-e-uuid',
      },
      payload: JSON.stringify({ dados: { nome: 'x', cpf: '1' }, acao: 'enviar' }),
    });
    expect(r.statusCode).toBe(409);
    expect(r.json()).toEqual({
      codigo: 'CADASTRO_JA_INICIADO',
      mensagem: 'Cadastro já iniciado para este CPF.',
    });
    expect(r.headers['set-cookie']).toEqual([
      '__Host-sessao=novo; Path=/; Secure; HttpOnly; SameSite=Strict',
    ]);
    expect(r.headers['x-interno']).toBeUndefined();
    const visto = pedidos[0]!;
    expect(visto.cabecalhos.cookie).toBe('__Host-sessao=abc');
    expect(visto.cabecalhos['x-id-pedido']).toMatch(/^[0-9a-f-]{36}$/);
    expect(visto.cabecalhos['x-id-pedido']).not.toBe('forjado-123456');
    expect(r.headers['x-id-pedido']).toBe(visto.cabecalhos['x-id-pedido']);
    expect(visto.cabecalhos['x-id-consulta']).toBeUndefined();
    expect(JSON.parse(visto.corpo)).toEqual({ dados: { nome: 'x', cpf: '1' }, acao: 'enviar' });
  });

  it('repassa o idConsulta em formato UUID e o registra', async () => {
    await app.inject({
      method: 'POST',
      url: '/api/v1/clientes/consultas',
      headers: { ...cabecalhosDeInterface, 'x-id-consulta': UUID },
      payload: '{"cpf":"1"}',
    });
    expect(pedidos[0]!.cabecalhos['x-id-consulta']).toBe(UUID);
    expect(linhasDeLog.some((l) => l.includes(`"idConsulta":"${UUID}"`))).toBe(true);
  });

  it('só repassa as rotas de C1: o resto responde 404 sem ir ao negócio', async () => {
    for (const [metodo, url] of [
      ['GET', '/api/v1/admin'],
      ['PUT', '/api/v1/processos'],
      ['GET', '/api/v1/processos/1/outra'],
    ] as const) {
      const r = await app.inject({ method: metodo, url, headers: { ...cabecalhosDeInterface } });
      expect(r.statusCode, `${metodo} ${url}`).toBeGreaterThanOrEqual(404);
      expect(r.statusCode).toBeLessThan(406);
    }
    expect(pedidos).toHaveLength(0);
  });

  it('mantém o caminho com consulta, o corpo repassado limita 32 KiB e a resposta leva cabeçalhos de segurança', async () => {
    const r = await app.inject({
      method: 'GET',
      url: '/api/v1/processos?status=enviadoParaBackoffice',
    });
    expect(pedidos[0]!.url).toBe('/api/v1/processos?status=enviadoParaBackoffice');
    expect(r.headers['content-security-policy']).toContain("default-src 'self'");
    expect(r.headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(r.headers['strict-transport-security']).toContain('max-age=');
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['referrer-policy']).toBe('no-referrer');
    expect(r.headers['cache-control']).toBe('no-store');
    const grande = await app.inject({
      method: 'POST',
      url: '/api/v1/clientes/consultas',
      headers: cabecalhosDeInterface,
      payload: JSON.stringify({ cpf: 'a'.repeat(40_000) }),
    });
    expect(grande.statusCode).toBe(413);
    expect(pedidos).toHaveLength(1);
  });
});

describe('falhas do repasse (reliability-design.md)', () => {
  it('conexão cortada depois do envio: em operação que grava é RESULTADO_DESCONHECIDO, em consulta é SERVICO_INDISPONIVEL, ambos 502 e sem repetir', async () => {
    comportamento = (req) => req.socket.destroy();
    const grava = await app.inject({
      method: 'POST',
      url: '/api/v1/processos',
      headers: cabecalhosDeInterface,
      payload: JSON.stringify({ dados: { nome: 'x', cpf: '1' }, acao: 'enviar' }),
    });
    expect(grava.statusCode).toBe(502);
    expect(grava.json().codigo).toBe('RESULTADO_DESCONHECIDO');
    const consulta = await app.inject({
      method: 'GET',
      url: '/api/v1/processos?status=enviadoParaBackoffice',
    });
    expect(consulta.statusCode).toBe(502);
    expect(consulta.json().codigo).toBe('SERVICO_INDISPONIVEL');
    expect(pedidos).toHaveLength(2);
  });

  it('sem resposta no prazo, a operação que grava dá RESULTADO_DESCONHECIDO (nunca 504) e a conexão é cortada', async () => {
    comportamento = () => {};
    const lento = await levantar(
      config(`https://localhost:${portaDoNegocio}`, certs.ca, web),
      cliente,
      { aceiteMs: 150, demaisMs: 150 },
    );
    try {
      const r = await lento.inject({
        method: 'POST',
        url: '/api/v1/processos/123/decisoes',
        headers: cabecalhosDeInterface,
        payload: '{"decisao":"aceitar","versao":1}',
      });
      expect(r.statusCode).toBe(502);
      expect(r.json().codigo).toBe('RESULTADO_DESCONHECIDO');
      expect(pedidos).toHaveLength(1);
    } finally {
      await lento.close();
    }
  });

  it('negócio fora do ar ou com certificado que não confere: 502 SERVICO_INDISPONIVEL mesmo em operação que grava', async () => {
    const fora = criarClienteDoNegocio(config('https://localhost:1', certs.ca, web).negocio);
    const semConexao = await levantar(config('https://localhost:1', certs.ca, web), fora);
    const outraCa = (await gerarCertificadosDeDesenvolvimento(2)).ca;
    const desconfiado = criarClienteDoNegocio(
      config(`https://localhost:${portaDoNegocio}`, outraCa, web).negocio,
    );
    const comCertificadoErrado = await levantar(
      config(`https://localhost:${portaDoNegocio}`, outraCa, web),
      desconfiado,
    );
    try {
      for (const servidor of [semConexao, comCertificadoErrado]) {
        const r = await servidor.inject({
          method: 'POST',
          url: '/api/v1/processos',
          headers: cabecalhosDeInterface,
          payload: JSON.stringify({ dados: { nome: 'x', cpf: '1' }, acao: 'enviar' }),
        });
        expect(r.statusCode).toBe(502);
        expect(r.json().codigo).toBe('SERVICO_INDISPONIVEL');
      }
      expect(pedidos).toHaveLength(0);
    } finally {
      await semConexao.close();
      await comCertificadoErrado.close();
      fora.encerrar();
      desconfiado.encerrar();
    }
  });
});

describe('saúde e aplicação', () => {
  it('a saúde própria mostra só estados e usa o vivo do negócio, sem repassá-lo ao navegador', async () => {
    expect((await app.inject({ method: 'GET', url: '/saude/vivo' })).json()).toEqual({
      programa: 'ok',
    });
    const ok = await app.inject({ method: 'GET', url: '/saude' });
    expect(ok.statusCode).toBe(200);
    expect(ok.json()).toEqual({ programa: 'ok', negocio: 'ok' });
    expect(pedidos.map((p) => p.url)).toEqual(['/saude/vivo']);
    const fora = criarClienteDoNegocio(config('https://localhost:1', certs.ca, web).negocio);
    const servidor = await levantar(config('https://localhost:1', certs.ca, web), fora);
    try {
      const r = await servidor.inject({ method: 'GET', url: '/saude' });
      expect(r.statusCode).toBe(503);
      expect(r.json()).toEqual({ programa: 'ok', negocio: 'falha' });
    } finally {
      await servidor.close();
      fora.encerrar();
    }
  });

  it('entrega a página inicial sem cache, os arquivos com resumo com cache longo e devolve a página nas telas da aplicação', async () => {
    const inicio = await app.inject({ method: 'GET', url: '/' });
    expect(inicio.statusCode).toBe(200);
    expect(inicio.headers['cache-control']).toBe('no-store');
    expect(inicio.headers['content-security-policy']).toBeDefined();
    const arquivo = await app.inject({ method: 'GET', url: '/assets/app-abc123.js' });
    expect(arquivo.statusCode).toBe(200);
    expect(arquivo.headers['cache-control']).toBe('public, max-age=31536000, immutable');
    const tela = await app.inject({ method: 'GET', url: '/fila' });
    expect(tela.statusCode).toBe(200);
    expect(tela.body).toContain('<title>Cadastro</title>');
    expect((await app.inject({ method: 'GET', url: '/assets/inexistente.js' })).statusCode).toBe(
      404,
    );
  });

  it('os logs só levam campos da lista fechada, sem cookie, corpo nem caminho com dados', async () => {
    await app.inject({
      method: 'POST',
      url: '/api/v1/clientes/consultas',
      headers: { ...cabecalhosDeInterface, cookie: '__Host-sessao=VALOR-DO-COOKIE' },
      payload: JSON.stringify({ cpf: '52998224725' }),
    });
    await app.inject({ method: 'GET', url: '/api/v1/processos?idCliente=987654321' });
    const tudo = linhasDeLog.join('\n');
    expect(tudo).not.toContain('VALOR-DO-COOKIE');
    expect(tudo).not.toContain('52998224725');
    expect(tudo).not.toContain('987654321');
    expect(tudo).toContain('"operacao":"GET /api/v1/processos"');
    expect(tudo).toContain('"programa":"interfaces"');
  });
});
