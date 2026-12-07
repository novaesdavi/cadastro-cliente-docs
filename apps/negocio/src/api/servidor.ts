/**
 * Servidor HTTP do programa de negócio (contrato C1 com os ajustes de U1).
 * Autorização declarada por rota e conferida em um único ponto; esquemas
 * fechados; erros no formato `Erro`; logs só com a lista fechada de campos.
 */
import { randomUUID } from 'node:crypto';
import {
  COOKIE_DE_SESSAO,
  CABECALHO_ID_PEDIDO,
  ESQUEMAS_DE_PEDIDO,
  LIMITE_DO_CORPO_BYTES,
  MENSAGEM_DO_ERRO,
  PRAZOS,
  ROTAS_C1,
  type CorpoDeErro,
  type DadosRecebidos,
  type ErroDeCampo,
  type StatusDoProcesso,
} from '@cadastro/contratos';
import { descreverErro, type Campos, type Registrador } from '@cadastro/contratos/servidor';
import Fastify, {
  type FastifyError,
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
} from 'fastify';
import type { Banco } from '../banco/banco.ts';
import { ErroDoBanco } from '../banco/erros.ts';
import { Prazo } from '../comum/prazo.ts';
import { ErroDeNegocio } from '../comum/erros.ts';
import type { Publicador } from '../publicacao/publicador.ts';
import type { Servicos } from '../servicos.ts';
import { PERFIS_DE_TODOS, type Autorizacao } from './tipos.ts';

export interface OpcoesDoServidor {
  servicos: Servicos;
  banco: Banco;
  publicador: Publicador;
  registro: Registrador;
  tls?: { certificado: string; chave: string };
}

const FORMATO_ID_PEDIDO = /^[A-Za-z0-9-]{8,64}$/;
const ATRIBUTOS_DO_COOKIE = 'Path=/; Secure; HttpOnly; SameSite=Strict';

export function lerCookieDeSessao(cabecalho: string | undefined): string | undefined {
  if (!cabecalho) return undefined;
  for (const par of cabecalho.split(';')) {
    const [nome, ...resto] = par.trim().split('=');
    if (nome === COOKIE_DE_SESSAO) return resto.join('=');
  }
  return undefined;
}

const cookieDeSessao = (token: string) => `${COOKIE_DE_SESSAO}=${token}; ${ATRIBUTOS_DO_COOKIE}`;
const cookieApagado = () => `${COOKIE_DE_SESSAO}=; ${ATRIBUTOS_DO_COOKIE}; Max-Age=0`;

const NOME_SEGURO = /^[A-Za-z0-9_.]{1,60}$/;
const seguro = (nome: string) => (NOME_SEGURO.test(nome) ? nome : 'corpo');

/** Erros de validação do esquema: só nome do campo e mensagem fixa, nunca o valor recebido. */
function camposDaValidacao(
  validacao: NonNullable<FastifyError['validation']>,
  prefixo: string,
): ErroDeCampo[] {
  const vistos = new Set<string>();
  const campos: ErroDeCampo[] = [];
  for (const falha of validacao) {
    const caminho = falha.instancePath.split('/').filter(Boolean).join('.');
    const params = falha.params as { missingProperty?: string; additionalProperty?: string };
    let campo = caminho;
    let mensagem = 'Valor inválido.';
    if (falha.keyword === 'required') {
      campo = [caminho, params.missingProperty ?? ''].filter(Boolean).join('.');
      mensagem = 'Campo obrigatório.';
    } else if (falha.keyword === 'additionalProperties') {
      campo = [caminho, params.additionalProperty ?? ''].filter(Boolean).join('.');
      mensagem = 'Campo desconhecido.';
    }
    campo = seguro(campo || prefixo);
    if (vistos.has(`${campo}|${mensagem}`)) continue;
    vistos.add(`${campo}|${mensagem}`);
    campos.push({ campo, mensagem });
  }
  return campos;
}

function comPedido(base: Registrador, idPedido: string): Registrador {
  const juntar = (campos?: Campos): Campos => ({ idPedido, ...campos });
  return {
    info: (evento, campos) => base.info(evento, juntar(campos)),
    aviso: (evento, campos) => base.aviso(evento, juntar(campos)),
    erro: (evento, campos) => base.erro(evento, juntar(campos)),
  };
}

function corpoDeErro(erro: ErroDeNegocio): CorpoDeErro {
  return {
    codigo: erro.codigo,
    mensagem: erro.message,
    ...(erro.campos ? { campos: erro.campos } : {}),
  };
}

export interface EntradaDaMatriz {
  metodo: string;
  url: string;
  autorizacao: Autorizacao;
}

/**
 * Rota sem declaração de autorização impede a partida (NFR4.5). Devolve a lista
 * das declarações, para a matriz de rotas por perfil ser gerada delas e conferida nos testes.
 */
export function instalarConferenciaDeAutorizacao(app: FastifyInstance): EntradaDaMatriz[] {
  const matriz: EntradaDaMatriz[] = [];
  app.addHook('onRoute', (rota) => {
    const config = (rota.config ?? {}) as { autorizacao?: Autorizacao; classe?: string };
    if (!config.autorizacao) {
      throw new Error(`A rota ${String(rota.method)} ${rota.url} não declara a autorização.`);
    }
    // Cada rota da API declara também a classe (grava ou consulta); só a saúde não tem.
    if (!config.classe && !rota.url.startsWith('/saude')) {
      throw new Error(`A rota ${String(rota.method)} ${rota.url} não declara a classe.`);
    }
    for (const metodo of [rota.method].flat()) {
      if (metodo !== 'HEAD' && metodo !== 'OPTIONS') {
        matriz.push({ metodo, url: rota.url, autorizacao: config.autorizacao });
      }
    }
  });
  return matriz;
}

export async function criarServidor(opcoes: OpcoesDoServidor): Promise<FastifyInstance> {
  const { servicos, banco, publicador, registro } = opcoes;
  const app = Fastify({
    // O registro de pedido padrão fica desligado: o próprio registro tem lista fechada de campos.
    logger: false,
    bodyLimit: LIMITE_DO_CORPO_BYTES,
    forceCloseConnections: 'idle',
    // Sem conversão de tipos nem remoção silenciosa de campos (NFR4.9).
    ajv: {
      customOptions: {
        coerceTypes: false,
        removeAdditional: false,
        useDefaults: false,
        allErrors: true,
      },
    },
    ...(opcoes.tls ? { https: { cert: opcoes.tls.certificado, key: opcoes.tls.chave } } : {}),
  });

  // Corpo só como application/json (NFR4.9): qualquer outro tipo responde 415.
  app.removeContentTypeParser('text/plain');
  const matriz = instalarConferenciaDeAutorizacao(app);
  app.decorate('matrizDeAutorizacao', matriz);

  app.addHook('onRequest', async (req) => {
    const recebido = req.headers[CABECALHO_ID_PEDIDO];
    req.idPedido =
      typeof recebido === 'string' && FORMATO_ID_PEDIDO.test(recebido) ? recebido : randomUUID();
    req.registroDoPedido = comPedido(registro, req.idPedido);
    req.inicioDoPedido = performance.now();
    const config = req.routeOptions.config;
    req.contexto = {
      prazo: new Prazo(config.aceite ? PRAZOS.negocioAceiteMs : PRAZOS.negocioMs),
      registro: req.registroDoPedido,
    };
    const aut = config.autorizacao;
    if (!aut || aut.publica) return;

    // Ponto único: sessão válida, conta ativa, troca pendente e perfil.
    const usuario = await servicos.acesso.autenticar(
      lerCookieDeSessao(req.headers.cookie),
      req.contexto,
      { renovar: aut.renova !== false },
    );
    req.usuario = usuario;
    if (usuario.trocaDeSenhaPendente && aut.exigeTrocaConcluida !== false) {
      throw new ErroDeNegocio('TROCA_DE_SENHA_OBRIGATORIA');
    }
    if (!aut.perfis.some((perfil) => usuario.perfis.includes(perfil))) {
      req.registroDoPedido.aviso('seguranca.acessoNegado', { idUsuario: usuario.idUsuario });
      throw new ErroDeNegocio('SEM_PERMISSAO');
    }
  });

  app.addHook('onSend', async (req, reply) => {
    reply.header('cache-control', 'no-store');
    if (req.idPedido) reply.header(CABECALHO_ID_PEDIDO, req.idPedido);
  });

  app.addHook('onResponse', async (req, reply) => {
    if (!req.registroDoPedido) return;
    const codigoHttp = reply.statusCode;
    const campos: Campos = {
      operacao: `${req.method} ${req.routeOptions?.url ?? 'desconhecida'}`,
      resultado: codigoHttp < 400 ? 'ok' : 'erro',
      codigoHttp,
      duracaoMs: Math.round(performance.now() - req.inicioDoPedido),
      ...(req.codigoDeErro ? { codigoErro: req.codigoDeErro } : {}),
      ...(req.usuario ? { idUsuario: req.usuario.idUsuario } : {}),
    };
    if (codigoHttp >= 500) req.registroDoPedido.erro('pedido.fim', campos);
    else req.registroDoPedido.info('pedido.fim', campos);
  });

  const responderErro = (req: FastifyRequest, reply: FastifyReply, erro: ErroDeNegocio) => {
    req.codigoDeErro = erro.codigo;
    return reply.status(erro.status).send(corpoDeErro(erro));
  };

  app.setErrorHandler((erro: FastifyError | ErroDeNegocio, req, reply) => {
    const registrar = req.registroDoPedido ?? comPedido(registro, 'sem-pedido');
    if (erro instanceof ErroDeNegocio) {
      if (erro instanceof ErroDoBanco) {
        registrar.erro('pedido.erroDoBanco', {
          codigoErro: erro.codigo,
          codigoBanco: erro.codigoBanco,
          restricao: erro.restricao,
        });
      }
      return responderErro(req, reply, erro);
    }
    const fastifyErro = erro;
    if (fastifyErro.validation) {
      const contexto = fastifyErro.validationContext ?? 'corpo';
      return responderErro(
        req,
        reply,
        new ErroDeNegocio('CAMPO_INVALIDO', {
          campos: camposDaValidacao(
            fastifyErro.validation,
            contexto === 'body' ? 'corpo' : contexto,
          ),
        }),
      );
    }
    const status = fastifyErro.statusCode;
    if (status !== undefined && status >= 400 && status < 500) {
      // Corpo grande demais (413), tipo de conteúdo recusado (415) ou JSON malformado (400).
      return responderErro(
        req,
        reply,
        new ErroDeNegocio('CAMPO_INVALIDO', { status, mensagem: MENSAGEM_DO_ERRO.CAMPO_INVALIDO }),
      );
    }
    registrar.erro('pedido.erroInesperado', descreverErro(fastifyErro));
    return responderErro(req, reply, new ErroDeNegocio('ERRO_INTERNO'));
  });

  app.setNotFoundHandler((req, reply) => {
    req.codigoDeErro = 'NAO_ENCONTRADO';
    return reply.status(404).send(corpoDeErro(new ErroDeNegocio('NAO_ENCONTRADO')));
  });

  const usuarioDe = (req: FastifyRequest) => req.usuario!;
  const R = ROTAS_C1;
  const todos = PERFIS_DE_TODOS;

  // --- Acesso ---
  app.post(
    R.entrar.caminho,
    {
      schema: { body: ESQUEMAS_DE_PEDIDO.credenciais },
      config: { autorizacao: { publica: true }, classe: R.entrar.classe },
    },
    async (req, reply) => {
      const { login, senha } = req.body as { login: string; senha: string };
      const entrada = await servicos.acesso.entrar(
        login,
        senha,
        req.contexto,
        lerCookieDeSessao(req.headers.cookie),
      );
      reply.header('set-cookie', cookieDeSessao(entrada.token));
      return entrada.sessao;
    },
  );

  app.delete(
    R.sair.caminho,
    {
      config: {
        autorizacao: { perfis: todos, exigeTrocaConcluida: false },
        classe: R.sair.classe,
      },
    },
    async (req, reply) => {
      await servicos.acesso.sair(usuarioDe(req), req.contexto);
      reply.header('set-cookie', cookieApagado());
      return reply.status(204).send();
    },
  );

  app.post(
    R.trocarSenha.caminho,
    {
      schema: { body: ESQUEMAS_DE_PEDIDO.trocaDeSenha },
      config: {
        autorizacao: { perfis: todos, exigeTrocaConcluida: false },
        classe: R.trocarSenha.classe,
      },
    },
    async (req, reply) => {
      const { senhaAtual, novaSenha } = req.body as { senhaAtual: string; novaSenha: string };
      await servicos.acesso.trocarSenha(usuarioDe(req), senhaAtual, novaSenha, req.contexto);
      return reply.status(204).send();
    },
  );

  app.get(
    R.sessaoAtual.caminho,
    {
      config: {
        autorizacao: { perfis: todos, exigeTrocaConcluida: false, renova: false },
        classe: R.sessaoAtual.classe,
      },
    },
    async (req) => {
      const usuario = usuarioDe(req);
      return {
        idUsuario: usuario.idUsuario,
        nome: usuario.nome ?? '',
        perfis: usuario.perfis,
        trocaDeSenhaObrigatoria: usuario.trocaDeSenhaPendente,
      };
    },
  );

  // --- Clientes ---
  app.post(
    R.consultarCpf.caminho,
    {
      schema: { body: ESQUEMAS_DE_PEDIDO.consultaDeCpf },
      config: { autorizacao: { perfis: todos }, classe: R.consultarCpf.classe },
    },
    async (req) => {
      const { cpf } = req.body as { cpf: string };
      return servicos.clientes.consultarCpf(usuarioDe(req), cpf, req.contexto);
    },
  );

  // --- Processos ---
  app.get(
    R.listarProcessos.caminho,
    {
      schema: { querystring: ESQUEMAS_DE_PEDIDO.filtroDeProcessos },
      config: { autorizacao: { perfis: todos }, classe: R.listarProcessos.classe },
    },
    async (req) => {
      const filtro = req.query as { status?: StatusDoProcesso; idCliente?: string };
      return servicos.processos.listar(usuarioDe(req), filtro, req.contexto);
    },
  );

  app.get(
    R.verProcesso.caminho,
    {
      schema: { params: ESQUEMAS_DE_PEDIDO.parametroIdProcesso },
      config: { autorizacao: { perfis: todos }, classe: R.verProcesso.classe },
    },
    async (req) => {
      const { idProcesso } = req.params as { idProcesso: string };
      return servicos.processos.obter(idProcesso, req.contexto);
    },
  );

  app.post(
    R.abrirProcesso.caminho,
    {
      schema: { body: ESQUEMAS_DE_PEDIDO.abrirProcesso },
      config: { autorizacao: { perfis: ['setorDeCadastro'] }, classe: R.abrirProcesso.classe },
    },
    async (req, reply) => {
      const { dados } = req.body as { dados: DadosRecebidos };
      const processo = await servicos.processos.enviarNovoCadastro(
        usuarioDe(req),
        dados,
        req.contexto,
      );
      return reply.status(201).send(processo);
    },
  );

  app.post(
    R.decidirProcesso.caminho,
    {
      schema: {
        params: ESQUEMAS_DE_PEDIDO.parametroIdProcesso,
        body: ESQUEMAS_DE_PEDIDO.decisao,
      },
      config: {
        autorizacao: { perfis: ['backoffice'] },
        classe: R.decidirProcesso.classe,
        aceite: true,
      },
    },
    async (req) => {
      const { idProcesso } = req.params as { idProcesso: string };
      const { versao } = req.body as { versao: number };
      return servicos.processos.aceitar(usuarioDe(req), idProcesso, versao, req.contexto);
    },
  );

  // --- Saúde: só estados, sem versões, endereços nem mensagens de erro ---
  app.get('/saude/vivo', { config: { autorizacao: { publica: true } } }, async () => ({
    programa: 'ok',
  }));

  app.get('/saude', { config: { autorizacao: { publica: true } } }, async (_req, reply) => {
    const bancoOk = await Promise.race([
      banco.consultar(new Prazo(1_000), 'SELECT 1').then(
        () => true,
        () => false,
      ),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 1_000).unref()),
    ]);
    const topicoOk = await publicador.verificar(2_000).catch(() => false);
    // Tópico em falha mantém 200: só o aceite depende dele.
    return reply.status(bancoOk ? 200 : 503).send({
      programa: 'ok',
      banco: bancoOk ? 'ok' : 'falha',
      topico: topicoOk ? 'ok' : 'falha',
    });
  });

  return app;
}
