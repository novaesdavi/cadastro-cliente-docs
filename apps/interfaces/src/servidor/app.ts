/**
 * Servidor de interfaces: entrega a aplicação e repassa as chamadas ao negócio,
 * sem regra de negócio. Proteção contra requisição forjada, cabeçalhos de
 * segurança, `idPedido`, prazos e formato de erro (security-design.md,
 * reliability-design.md e observability-design.md).
 */
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import {
  CABECALHO_ID_CONSULTA,
  CABECALHO_ID_PEDIDO,
  CABECALHO_REQUISICAO,
  COOKIE_DE_SESSAO,
  LIMITE_DO_CORPO_BYTES,
  MENSAGEM_DO_ERRO,
  PRAZOS,
  PREFIXO_DA_API,
  ROTAS_C1,
  STATUS_DO_ERRO,
  VALOR_REQUISICAO,
  ehCodigoDeErro,
  type CodigoDeErro,
  type CorpoDeErro,
} from '@cadastro/contratos';
import { descreverErro, type Registrador } from '@cadastro/contratos/servidor';
import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import type { ConfiguracaoDasInterfaces } from './config.ts';
import { FalhaDeRepasse, type ClienteDoNegocio } from './repasse.ts';

export interface OpcoesDasInterfaces {
  config: ConfiguracaoDasInterfaces;
  registro: Registrador;
  negocio: ClienteDoNegocio;
  /** Sem TLS só nos testes de repasse. */
  semTls?: boolean;
  /** Prazos menores só nos testes; em execução valem os de PRAZOS. */
  prazos?: { aceiteMs: number; demaisMs: number };
}

export const CABECALHOS_DE_SEGURANCA = {
  'content-security-policy':
    "default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  'strict-transport-security': 'max-age=31536000; includeSubDomains',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
} as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface RotaConhecida {
  metodo: string;
  modelo: string;
  expressao: RegExp;
  classe: 'grava' | 'consulta';
  aceite: boolean;
}

const ROTAS: RotaConhecida[] = Object.values(ROTAS_C1).map((rota) => ({
  metodo: rota.metodo,
  modelo: rota.caminho,
  expressao: new RegExp(`^${rota.caminho.replace(/:[A-Za-z]+/g, '[^/]+')}/?$`),
  classe: rota.classe,
  aceite: 'aceite' in rota,
}));

function corpoDeErro(codigo: CodigoDeErro): CorpoDeErro {
  return { codigo, mensagem: MENSAGEM_DO_ERRO[codigo] };
}

export async function criarServidorDeInterfaces(
  opcoes: OpcoesDasInterfaces,
): Promise<FastifyInstance> {
  const { config, registro, negocio } = opcoes;
  const app = Fastify({
    logger: false,
    bodyLimit: LIMITE_DO_CORPO_BYTES,
    forceCloseConnections: 'idle',
    ...(opcoes.semTls ? {} : { https: { cert: config.tls.certificado, key: config.tls.chave } }),
  });

  // Todo corpo de /api chega como bytes e segue adiante sem ser lido ou alterado.
  app.removeContentTypeParser('text/plain');
  app.addContentTypeParser('application/json', { parseAs: 'buffer' }, (_req, corpo, feito) =>
    feito(null, corpo),
  );

  const registroDe = (req: FastifyRequest): Registrador => {
    const idPedido = req.idPedido;
    return {
      info: (e, c) => registro.info(e, { idPedido, ...c }),
      aviso: (e, c) => registro.aviso(e, { idPedido, ...c }),
      erro: (e, c) => registro.erro(e, { idPedido, ...c }),
    };
  };

  const responderErro = (
    req: FastifyRequest,
    reply: FastifyReply,
    codigo: CodigoDeErro,
    status = STATUS_DO_ERRO[codigo],
  ) => {
    req.codigoDeErro = codigo;
    return reply.status(status).send(corpoDeErro(codigo));
  };

  // O idPedido é sempre criado aqui, ignorando o que vier do navegador.
  app.addHook('onRequest', async (req, reply) => {
    req.idPedido = randomUUID();
    req.inicioDoPedido = performance.now();
    reply.header(CABECALHO_ID_PEDIDO, req.idPedido);
    const bruto = req.headers[CABECALHO_ID_CONSULTA];
    if (typeof bruto === 'string' && UUID.test(bruto)) req.idConsulta = bruto;
  });

  // Proteção contra requisição forjada: todo pedido que não é GET (NFR4.4 e security-design.md).
  app.addHook('onRequest', async (req, reply) => {
    const ehApi = req.url.startsWith(`${PREFIXO_DA_API}/`) || req.url === PREFIXO_DA_API;
    if (!ehApi || req.method === 'GET' || req.method === 'HEAD') return;
    const temCorpo =
      Number(req.headers['content-length'] ?? 0) > 0 || req.headers['transfer-encoding'];
    const tipo = String(req.headers['content-type'] ?? '')
      .split(';')[0]
      ?.trim()
      .toLowerCase();
    const recusar =
      req.headers.origin !== config.origemPublica ||
      req.headers[CABECALHO_REQUISICAO] !== VALOR_REQUISICAO ||
      (temCorpo && tipo !== 'application/json');
    if (recusar) {
      registroDe(req).aviso('seguranca.acessoNegado');
      return responderErro(req, reply, 'SEM_PERMISSAO');
    }
    return undefined;
  });

  app.addHook('onSend', async (req, reply) => {
    for (const [nome, valor] of Object.entries(CABECALHOS_DE_SEGURANCA)) reply.header(nome, valor);
    if (req.url.startsWith(`${PREFIXO_DA_API}/`) || req.url.startsWith('/saude')) {
      reply.header('cache-control', 'no-store');
    }
  });

  app.addHook('onResponse', async (req, reply) => {
    if (!req.idPedido) return;
    const codigoHttp = reply.statusCode;
    const campos = {
      operacao: `${req.method} ${req.routeModelo ?? 'estatico'}`,
      resultado: codigoHttp < 400 ? 'ok' : 'erro',
      codigoHttp,
      duracaoMs: Math.round(performance.now() - req.inicioDoPedido),
      ...(req.codigoDeErro ? { codigoErro: req.codigoDeErro } : {}),
      ...(req.idConsulta ? { idConsulta: req.idConsulta } : {}),
    };
    if (codigoHttp >= 500) registroDe(req).erro('pedido.fim', campos);
    else registroDe(req).info('pedido.fim', campos);
  });

  app.setErrorHandler((erro, req, reply) => {
    const status = (erro as { statusCode?: number }).statusCode;
    if (status !== undefined && status >= 400 && status < 500) {
      req.codigoDeErro = 'CAMPO_INVALIDO';
      return reply.status(status).send(corpoDeErro('CAMPO_INVALIDO'));
    }
    registroDe(req).erro('pedido.erroInesperado', descreverErro(erro));
    return responderErro(req, reply, 'ERRO_INTERNO');
  });

  // --- Repasse: só as rotas de C1, sem repetir nunca ---
  const repassar = async (req: FastifyRequest, reply: FastifyReply) => {
    const caminho = req.url.split('?')[0] ?? '';
    const rota = ROTAS.find((r) => r.metodo === req.method && r.expressao.test(caminho));
    if (!rota) return responderErro(req, reply, 'NAO_ENCONTRADO');
    req.routeModelo = rota.modelo;
    const cabecalhoCookie = req.headers.cookie;
    // Só o cookie da sessão segue para o negócio.
    const cookie = cabecalhoCookie
      ?.split(';')
      .map((p) => p.trim())
      .find((p) => p.startsWith(`${COOKIE_DE_SESSAO}=`));
    try {
      const resposta = await negocio.enviar({
        metodo: req.method,
        caminho: req.url,
        prazoMs: rota.aceite
          ? (opcoes.prazos?.aceiteMs ?? PRAZOS.interfacesAceiteMs)
          : (opcoes.prazos?.demaisMs ?? PRAZOS.interfacesMs),
        cookie,
        corpo: Buffer.isBuffer(req.body) && req.body.length > 0 ? req.body : undefined,
        idPedido: req.idPedido,
        idConsulta: req.idConsulta,
      });
      if (resposta.status >= 400) {
        try {
          const { codigo } = JSON.parse(resposta.corpo.toString('utf8')) as { codigo?: unknown };
          if (ehCodigoDeErro(codigo)) req.codigoDeErro = codigo;
        } catch {
          // Corpo fora do formato: a tela trata pelo status.
        }
      }
      // Ao navegador vão só o tipo, o Set-Cookie do negócio e o status, sem ler o cookie.
      const setCookie = resposta.headers['set-cookie'];
      if (setCookie) reply.header('set-cookie', setCookie);
      const tipo = resposta.headers['content-type'];
      if (tipo) reply.header('content-type', tipo);
      return reply.status(resposta.status).send(resposta.corpo);
    } catch (erro) {
      const antesDeEnviar = erro instanceof FalhaDeRepasse ? erro.antesDeEnviar : false;
      registroDe(req).erro('repasse.falhou', {
        ...(erro instanceof FalhaDeRepasse ? {} : descreverErro(erro)),
        motivoTecnico: antesDeEnviar ? 'semConexao' : 'semResposta',
      });
      // Em operação que grava, resposta perdida é resultado desconhecido (nunca 504).
      const codigo: CodigoDeErro =
        !antesDeEnviar && rota.classe === 'grava'
          ? 'RESULTADO_DESCONHECIDO'
          : 'SERVICO_INDISPONIVEL';
      return responderErro(req, reply, codigo, 502);
    }
  };
  for (const metodo of ['GET', 'POST', 'DELETE'] as const) {
    app.route({ method: metodo, url: `${PREFIXO_DA_API}/*`, handler: repassar });
  }

  // --- Saúde própria; não repassa a saúde do negócio ao navegador ---
  app.get('/saude/vivo', async () => ({ programa: 'ok' }));
  app.get('/saude', async (req, reply) => {
    req.routeModelo = '/saude';
    const negocioOk = await negocio
      .enviar({ metodo: 'GET', caminho: '/saude/vivo', prazoMs: 2_000, idPedido: req.idPedido })
      .then(
        (r) => r.status === 200,
        () => false,
      );
    return reply.status(negocioOk ? 200 : 503).send({
      programa: 'ok',
      negocio: negocioOk ? 'ok' : 'falha',
    });
  });

  // --- Aplicação (arquivos gerados pelo Vite) ---
  const indice = join(config.diretorioWeb, 'index.html');
  if (existsSync(indice)) {
    await app.register(fastifyStatic, {
      root: config.diretorioWeb,
      wildcard: false,
      index: false,
      cacheControl: false,
      preCompressed: true,
      setHeaders: (res, caminho) => {
        // Arquivos com resumo no nome: cache longo. A página inicial nunca é guardada.
        res.header(
          'cache-control',
          caminho.endsWith('index.html') ? 'no-store' : 'public, max-age=31536000, immutable',
        );
      },
    });
    app.get('/', (_req, reply) => reply.sendFile('index.html'));
    app.get('/assets/*', (req, reply) =>
      reply.sendFile((req.url.split('?')[0] ?? '').replace(/^\//, '')),
    );
    app.setNotFoundHandler((req, reply) => {
      // Telas da aplicação (rotas do navegador) voltam à página inicial.
      const ehArquivoOuApi = ['/api/', '/saude', '/assets/'].some((p) => req.url.startsWith(p));
      if (req.method === 'GET' && !ehArquivoOuApi) {
        return reply.sendFile('index.html');
      }
      return responderErro(req, reply, 'NAO_ENCONTRADO');
    });
  } else {
    app.setNotFoundHandler((req, reply) => responderErro(req, reply, 'NAO_ENCONTRADO'));
  }

  return app;
}

declare module 'fastify' {
  interface FastifyRequest {
    idPedido: string;
    inicioDoPedido: number;
    idConsulta?: string;
    codigoDeErro?: string;
    routeModelo?: string;
  }
}
