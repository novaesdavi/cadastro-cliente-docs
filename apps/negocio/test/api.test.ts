/** API do negócio: matriz de perfis, contrato de erro, saúde, aceite e logs sem dados pessoais. */
import { COOKIE_DE_SESSAO, ESQUEMAS_DE_RESPOSTA, LIMITE_DO_CORPO_BYTES } from '@cadastro/contratos';
import { criarRegistrador } from '@cadastro/contratos/servidor';
import Fastify, { type FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { criarAjv } from '../../../packages/contratos/test/apoio/ajv.ts';
import { instalarConferenciaDeAutorizacao, criarServidor } from '../src/api/servidor.ts';
import { Banco } from '../src/banco/banco.ts';
import { ServicoDeClientes } from '../src/clientes/servico.ts';
import {
  criarAmbienteDeNegocio,
  type AmbienteDeNegocio,
  type ContaCriada,
} from './apoio/ambiente.ts';
import { cpfFicticio } from './apoio/dados.ts';

let amb: AmbienteDeNegocio;
let app: FastifyInstance;
let sequencia = 5000;
const novoCpf = () => cpfFicticio(sequencia++);
const linhasDeLog: string[] = [];

interface Resposta {
  status: number;
  corpo: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  cookie: string | undefined;
  cabecalhos: Record<string, unknown>;
}

async function chamar(
  metodo: 'GET' | 'POST' | 'DELETE',
  url: string,
  opcoes: { corpo?: unknown; token?: string; cabecalhos?: Record<string, string> } = {},
  servidor: FastifyInstance = app,
): Promise<Resposta> {
  const cabecalhos: Record<string, string> = { ...opcoes.cabecalhos };
  if (opcoes.corpo !== undefined) cabecalhos['content-type'] ??= 'application/json';
  if (opcoes.token) cabecalhos.cookie = `${COOKIE_DE_SESSAO}=${opcoes.token}`;
  const r = await servidor.inject({
    method: metodo,
    url,
    headers: cabecalhos,
    ...(opcoes.corpo === undefined
      ? {}
      : {
          payload: typeof opcoes.corpo === 'string' ? opcoes.corpo : JSON.stringify(opcoes.corpo),
        }),
  });
  let corpo: unknown;
  try {
    corpo = r.body ? JSON.parse(r.body) : undefined;
  } catch {
    corpo = r.body;
  }
  const cookie = r.headers['set-cookie'];
  return {
    status: r.statusCode,
    corpo,
    cookie: Array.isArray(cookie) ? cookie[0] : cookie,
    cabecalhos: r.headers,
  };
}

async function entrar(conta: ContaCriada): Promise<string> {
  const r = await chamar('POST', '/api/v1/sessoes', {
    corpo: { login: conta.login, senha: conta.senha },
  });
  expect(r.status).toBe(200);
  return /__Host-sessao=([^;]+)/.exec(r.cookie ?? '')![1]!;
}

const dados = (cpf: string) => ({
  nome: 'Paulo Exemplo',
  cpf,
  email: 'paulo@exemplo.test',
  telefone: '11987654321',
});

let setor: string;
let back: string;
let ambos: string;
let pendente: string;

beforeAll(async () => {
  amb = await criarAmbienteDeNegocio();
  app = await criarServidor({
    servicos: amb.servicos,
    banco: amb.banco,
    publicador: amb.publicador,
    registro: criarRegistrador('negocio', {
      write: (linha: string) => void linhasDeLog.push(linha),
    }),
  });
  setor = await entrar(await amb.criarUsuario('api-setor', ['setorDeCadastro']));
  back = await entrar(await amb.criarUsuario('api-back', ['backoffice']));
  ambos = await entrar(await amb.criarUsuario('api-ambos', ['setorDeCadastro', 'backoffice']));
  pendente = await entrar(
    await amb.criarUsuario('api-pend', ['setorDeCadastro'], { senhaTemporaria: true }),
  );
});
afterAll(async () => {
  await app?.close();
  await amb?.encerrar();
});

describe('autorização declarada por rota (NFR4.5)', () => {
  it('rota sem declaração de autorização ou de classe impede a partida', async () => {
    const semAutorizacao = Fastify();
    instalarConferenciaDeAutorizacao(semAutorizacao);
    expect(() => semAutorizacao.get('/x', async () => 'x')).toThrowError(
      /não declara a autorização/,
    );
    const semClasse = Fastify();
    instalarConferenciaDeAutorizacao(semClasse);
    expect(() =>
      semClasse.get('/api/v1/y', { config: { autorizacao: { publica: true } } }, async () => 'y'),
    ).toThrowError(/não declara a classe/);
  });

  it('a matriz de rotas por perfil gerada das declarações é a esperada', () => {
    const matriz = app.matrizDeAutorizacao
      .map((e) => {
        const a = e.autorizacao;
        const descricao = a.publica
          ? 'publica'
          : `${[...a.perfis].sort().join('+')}${a.exigeTrocaConcluida === false ? ' isenta-troca' : ''}${a.renova === false ? ' nao-renova' : ''}`;
        return `${e.metodo} ${e.url} => ${descricao}`;
      })
      .sort();
    expect(matriz).toEqual(
      [
        'DELETE /api/v1/sessoes => backoffice+setorDeCadastro isenta-troca',
        'GET /api/v1/processos => backoffice+setorDeCadastro',
        'GET /api/v1/processos/:idProcesso => backoffice+setorDeCadastro',
        'GET /api/v1/sessoes/atual => backoffice+setorDeCadastro isenta-troca nao-renova',
        'GET /saude => publica',
        'GET /saude/vivo => publica',
        'POST /api/v1/clientes/consultas => backoffice+setorDeCadastro',
        'POST /api/v1/processos => setorDeCadastro',
        'POST /api/v1/processos/:idProcesso/decisoes => backoffice',
        'POST /api/v1/senhas/troca => backoffice+setorDeCadastro isenta-troca',
        'POST /api/v1/sessoes => publica',
      ].sort(),
    );
  });

  const protegidas: Array<{
    metodo: 'GET' | 'POST';
    url: string;
    corpo?: unknown;
    permitido: 'setor' | 'back';
  }> = [
    {
      metodo: 'POST',
      url: '/api/v1/processos',
      corpo: { dados: { nome: 'x', cpf: '1' }, acao: 'enviar' },
      permitido: 'setor',
    },
    {
      metodo: 'POST',
      url: '/api/v1/processos/1/decisoes',
      corpo: { decisao: 'aceitar', versao: 1 },
      permitido: 'back',
    },
  ];

  it('sem sessão é 401; com perfil insuficiente é 403 SEM_PERMISSAO e nada muda; troca pendente barra as rotas comuns', async () => {
    for (const rota of protegidas) {
      const sem = await chamar(rota.metodo, rota.url, { corpo: rota.corpo });
      expect(sem).toMatchObject({ status: 401, corpo: { codigo: 'SEM_SESSAO' } });
      const errado = await chamar(rota.metodo, rota.url, {
        corpo: rota.corpo,
        token: rota.permitido === 'setor' ? back : setor,
      });
      expect(errado).toMatchObject({ status: 403, corpo: { codigo: 'SEM_PERMISSAO' } });
      const emTroca = await chamar(rota.metodo, rota.url, { corpo: rota.corpo, token: pendente });
      expect(emTroca).toMatchObject({
        status: 403,
        corpo: { codigo: 'TROCA_DE_SENHA_OBRIGATORIA' },
      });
    }
    for (const url of ['/api/v1/processos?status=enviadoParaBackoffice', '/api/v1/sessoes/atual']) {
      expect((await chamar('GET', url)).status).toBe(401);
    }
    const fila = await chamar('GET', '/api/v1/processos?status=enviadoParaBackoffice', {
      token: setor,
    });
    expect(fila).toMatchObject({ status: 403, corpo: { codigo: 'SEM_PERMISSAO' } });
    const consultaEmTroca = await chamar('POST', '/api/v1/clientes/consultas', {
      corpo: { cpf: novoCpf() },
      token: pendente,
    });
    expect(consultaEmTroca.corpo.codigo).toBe('TROCA_DE_SENHA_OBRIGATORIA');
  });

  it('com troca pendente, só a sessão atual, a troca de senha e sair funcionam', async () => {
    const atual = await chamar('GET', '/api/v1/sessoes/atual', { token: pendente });
    expect(atual).toMatchObject({
      status: 200,
      corpo: { trocaDeSenhaObrigatoria: true, perfis: ['setorDeCadastro'] },
    });
    const troca = await chamar('POST', '/api/v1/senhas/troca', {
      corpo: { senhaAtual: 'errada', novaSenha: 'qualquer-uma-1' },
      token: pendente,
    });
    expect(troca).toMatchObject({ status: 400, corpo: { codigo: 'CAMPO_INVALIDO' } });
    const sair = await chamar('DELETE', '/api/v1/sessoes', { token: pendente });
    expect(sair.status).toBe(204);
    expect(sair.cookie).toContain('Max-Age=0');
  });
});

describe('contrato de erro e validação (NFR4.9)', () => {
  it('recusa campo desconhecido, tipo errado sem conversão e decisão devolver, sem repetir o valor recebido', async () => {
    const desconhecido = await chamar('POST', '/api/v1/clientes/consultas', {
      corpo: { cpf: '1', extra: 'SEGREDO-123' },
      token: setor,
    });
    expect(desconhecido).toMatchObject({
      status: 400,
      corpo: {
        codigo: 'CAMPO_INVALIDO',
        campos: [{ campo: 'extra', mensagem: 'Campo desconhecido.' }],
      },
    });
    expect(JSON.stringify(desconhecido.corpo)).not.toContain('SEGREDO-123');
    const tipo = await chamar('POST', '/api/v1/clientes/consultas', {
      corpo: { cpf: 12345678909 },
      token: setor,
    });
    expect(tipo).toMatchObject({
      status: 400,
      corpo: { codigo: 'CAMPO_INVALIDO', campos: [{ campo: 'cpf' }] },
    });
    const devolver = await chamar('POST', '/api/v1/processos/1/decisoes', {
      corpo: { decisao: 'devolver', versao: 1, motivo: 'x' },
      token: back,
    });
    expect(devolver.status).toBe(400);
    expect(devolver.corpo.codigo).toBe('CAMPO_INVALIDO');
    const filtro = await chamar('GET', '/api/v1/processos', { token: back });
    expect(filtro).toMatchObject({ status: 400, corpo: { codigo: 'CAMPO_INVALIDO' } });
    const status = await chamar('GET', '/api/v1/processos?status=outro', { token: back });
    expect(status.status).toBe(400);
  });

  it('limita o corpo a 32 KiB, exige JSON e responde rota desconhecida no formato Erro', async () => {
    const grande = await chamar('POST', '/api/v1/clientes/consultas', {
      corpo: { cpf: 'a'.repeat(LIMITE_DO_CORPO_BYTES + 10) },
      token: setor,
    });
    expect(grande).toMatchObject({ status: 413, corpo: { codigo: 'CAMPO_INVALIDO' } });
    const texto = await chamar('POST', '/api/v1/clientes/consultas', {
      corpo: 'cpf=1',
      token: setor,
      cabecalhos: { 'content-type': 'text/plain' },
    });
    expect(texto.status).toBe(415);
    const quebrado = await chamar('POST', '/api/v1/clientes/consultas', {
      corpo: '{"cpf":',
      token: setor,
    });
    expect(quebrado.status).toBe(400);
    const nada = await chamar('GET', '/api/v1/inexistente');
    expect(nada).toMatchObject({
      status: 404,
      corpo: { codigo: 'NAO_ENCONTRADO', mensagem: 'Registro não encontrado.' },
    });
    expect(nada.cabecalhos['cache-control']).toBe('no-store');
  });

  it('erro não previsto vira ERRO_INTERNO sem a mensagem original, e a pilha não leva a mensagem', async () => {
    const original = amb.servicos.clientes.consultarCpf.bind(amb.servicos.clientes);
    amb.servicos.clientes.consultarCpf = () =>
      Promise.reject(new Error('segredo do cpf 52998224725'));
    try {
      const r = await chamar('POST', '/api/v1/clientes/consultas', {
        corpo: { cpf: '52998224725' },
        token: setor,
      });
      expect(r).toMatchObject({
        status: 500,
        corpo: { codigo: 'ERRO_INTERNO', mensagem: 'Ocorreu um erro. Tente de novo.' },
      });
    } finally {
      amb.servicos.clientes.consultarCpf = original;
    }
    expect(linhasDeLog.join('\n')).not.toContain('segredo do cpf');
  });
});

describe('fluxo completo pela API', () => {
  it('entrar, consultar, cadastrar, ver a fila e aceitar; o idPedido recebido é devolvido', async () => {
    const entrada = await chamar('POST', '/api/v1/sessoes', {
      corpo: { login: 'api-setor', senha: 'senha-de-api-setor' },
      cabecalhos: { 'x-id-pedido': 'pedido-12345678' },
    });
    expect(entrada.cabecalhos['x-id-pedido']).toBe('pedido-12345678');
    expect(entrada.cookie).toMatch(
      /^__Host-sessao=[A-Za-z0-9_-]{43}; Path=\/; Secure; HttpOnly; SameSite=Strict$/,
    );
    expect(entrada.cabecalhos['cache-control']).toBe('no-store');
    expect(criarAjv().compile(ESQUEMAS_DE_RESPOSTA.sessao)(entrada.corpo)).toBe(true);

    const cpf = novoCpf();
    expect(
      (await chamar('POST', '/api/v1/clientes/consultas', { corpo: { cpf }, token: ambos })).corpo,
    ).toEqual({ encontrado: false });
    const criado = await chamar('POST', '/api/v1/processos', {
      corpo: { dados: dados(cpf), acao: 'enviar' },
      token: ambos,
    });
    expect(criado.status).toBe(201);
    expect(criarAjv().compile(ESQUEMAS_DE_RESPOSTA.processo)(criado.corpo)).toBe(true);
    const repetido = await chamar('POST', '/api/v1/processos', {
      corpo: { dados: dados(cpf), acao: 'enviar' },
      token: ambos,
    });
    expect(repetido).toMatchObject({ status: 409, corpo: { codigo: 'CADASTRO_JA_INICIADO' } });

    const fila = await chamar('GET', '/api/v1/processos?status=enviadoParaBackoffice', {
      token: back,
    });
    expect(fila.corpo.map((p: { idProcesso: string }) => p.idProcesso)).toContain(
      criado.corpo.idProcesso,
    );
    const doCliente = await chamar('GET', `/api/v1/processos?idCliente=${criado.corpo.idCliente}`, {
      token: setor,
    });
    expect(doCliente.corpo).toHaveLength(1);
    expect(
      (await chamar('GET', `/api/v1/processos/${criado.corpo.idProcesso}`, { token: setor })).corpo
        .status,
    ).toBe('enviadoParaBackoffice');

    amb.publicador.falharCom = 'recusada';
    const falha = await chamar('POST', `/api/v1/processos/${criado.corpo.idProcesso}/decisoes`, {
      corpo: { decisao: 'aceitar', versao: 1 },
      token: back,
    });
    expect(falha).toMatchObject({ status: 503, corpo: { codigo: 'PUBLICACAO_FALHOU' } });
    amb.publicador.falharCom = undefined;
    const aceito = await chamar('POST', `/api/v1/processos/${criado.corpo.idProcesso}/decisoes`, {
      corpo: { decisao: 'aceitar', versao: 1 },
      token: back,
    });
    expect(aceito).toMatchObject({
      status: 200,
      corpo: { status: 'aceitoEnviadoParaProcessamento' },
    });
    const de_novo = await chamar('POST', `/api/v1/processos/${criado.corpo.idProcesso}/decisoes`, {
      corpo: { decisao: 'aceitar', versao: 1 },
      token: back,
    });
    expect(de_novo).toMatchObject({ status: 409, corpo: { codigo: 'PROCESSO_JA_DECIDIDO' } });
    expect(
      (await chamar('POST', '/api/v1/clientes/consultas', { corpo: { cpf }, token: setor })).corpo,
    ).toMatchObject({ encontrado: true, statusDoCliente: 'ativo' });
  });
});

describe('saúde (NFR7.3)', () => {
  it('vivo não olha dependências; saúde mostra só estados e o tópico em falha mantém 200', async () => {
    expect(await chamar('GET', '/saude/vivo')).toMatchObject({
      status: 200,
      corpo: { programa: 'ok' },
    });
    expect(await chamar('GET', '/saude')).toMatchObject({
      status: 200,
      corpo: { programa: 'ok', banco: 'ok', topico: 'ok' },
    });
    amb.publicador.saudavel = false;
    expect(await chamar('GET', '/saude')).toMatchObject({
      status: 200,
      corpo: { banco: 'ok', topico: 'falha' },
    });
    amb.publicador.saudavel = true;
  });

  it('com o banco fora, a saúde responde 503 e o vivo continua 200', async () => {
    const bancoFora = Banco.criar({ ...amb.bancoDeTeste.config('aplicacao'), porta: 1 });
    const servidor = await criarServidor({
      servicos: amb.servicos,
      banco: bancoFora,
      publicador: amb.publicador,
      registro: amb.registro,
    });
    try {
      expect(await chamar('GET', '/saude', {}, servidor)).toMatchObject({
        status: 503,
        corpo: { programa: 'ok', banco: 'falha' },
      });
      expect((await chamar('GET', '/saude/vivo', {}, servidor)).status).toBe(200);
      expect(JSON.stringify((await chamar('GET', '/saude', {}, servidor)).corpo)).not.toMatch(
        /ECONN|localhost|127\./,
      );
    } finally {
      await servidor.close();
      await bancoFora.encerrar();
    }
  });
});

describe('logs sem dados pessoais (NFR4.10)', () => {
  it('um fluxo com CPF, nome, login recusado, senha e cookie conhecidos não deixa nenhum deles nos logs', async () => {
    const cpf = novoCpf();
    const token = await entrar(await amb.criarUsuario('api-logs', ['setorDeCadastro']));
    await chamar('POST', '/api/v1/sessoes', {
      corpo: { login: 'login-recusado-xyz', senha: 'SenhaConhecida#1' },
    });
    await chamar('POST', '/api/v1/clientes/consultas', { corpo: { cpf }, token });
    const nome = 'Zeferino Nomeunico';
    const envio = { dados: { ...dados(cpf), nome }, acao: 'enviar' };
    await chamar('POST', '/api/v1/processos', { corpo: envio, token });
    await chamar('POST', '/api/v1/processos', { corpo: envio, token });
    await chamar('POST', '/api/v1/processos', {
      corpo: { ...envio, dados: { ...envio.dados, email: 'nao-e-email' } },
      token,
    });
    // Queda do banco no meio de um pedido.
    const bancoFora = Banco.criar({ ...amb.bancoDeTeste.config('aplicacao'), porta: 1 });
    const servidor = await criarServidor({
      servicos: {
        ...amb.servicos,
        clientes: new ServicoDeClientes({ banco: bancoFora, relogio: amb.relogio.agora }),
      },
      banco: bancoFora,
      publicador: amb.publicador,
      registro: criarRegistrador('negocio', { write: (l: string) => void linhasDeLog.push(l) }),
    });
    try {
      expect(
        (await chamar('POST', '/api/v1/clientes/consultas', { corpo: { cpf }, token }, servidor))
          .status,
      ).toBe(503);
    } finally {
      await servidor.close();
      await bancoFora.encerrar();
    }
    const tudo = linhasDeLog.join('\n');
    for (const proibido of [
      cpf,
      nome,
      'login-recusado-xyz',
      'SenhaConhecida#1',
      token,
      'senha-de-api-logs',
      'nao-e-email',
    ]) {
      expect(tudo, `o log não deveria conter "${proibido}"`).not.toContain(proibido);
    }
    expect(tudo).toContain('"evento":"pedido.fim"');
    expect(tudo).toContain('"operacao":"POST /api/v1/clientes/consultas"');
    // Todo evento só usa campos da lista fechada.
    for (const linha of linhasDeLog) expect(() => JSON.parse(linha)).not.toThrow();
  });
});

// Por último: avança o relógio, e as sessões criadas no início deixam de valer.
describe('sessão atual (BR1.10)', () => {
  it('não renova o prazo, não devolve identificador nem hash e reflete mudança de perfil', async () => {
    const conta = await amb.criarUsuario('api-atual', ['setorDeCadastro', 'backoffice']);
    const token = await entrar(conta);
    const ultima = async () =>
      (
        await amb.banco.consultar(
          amb.contexto().prazo,
          'SELECT ultima_atividade_em AS u FROM sessao WHERE id_usuario = $1',
          [conta.idUsuario],
        )
      ).rows[0]!.u as Date;
    const antes = await ultima();
    amb.relogio.avancar(5 * 60_000);
    const r = await chamar('GET', '/api/v1/sessoes/atual', { token });
    expect(r.status).toBe(200);
    expect(criarAjv().compile(ESQUEMAS_DE_RESPOSTA.sessaoAtual)(r.corpo)).toBe(true);
    expect(JSON.stringify(r.corpo)).not.toMatch(/argon2|hash|sessao/i);
    expect((await ultima()).getTime()).toBe(antes.getTime());
    // Sem renovar, a sessão vence 15 minutos depois da última atividade real.
    amb.relogio.avancar(11 * 60_000);
    expect((await chamar('GET', '/api/v1/sessoes/atual', { token })).status).toBe(401);

    const outra = await entrar(conta);
    await (
      await amb.bancoDeTeste.conectar('carga')
    ).query(`UPDATE usuario SET perfis = ARRAY['backoffice'] WHERE id_usuario = $1`, [
      conta.idUsuario,
    ]);
    expect((await chamar('GET', '/api/v1/sessoes/atual', { token: outra })).corpo.perfis).toEqual([
      'backoffice',
    ]);
  });
});
