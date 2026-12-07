/** Acesso a dados: transações, prazos, concorrência e colisão de identificador. */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Banco, opcoesDoConjunto } from '../src/banco/banco.ts';
import { ErroDoBanco, traduzirErroDoBanco } from '../src/banco/erros.ts';
import { criarGeradorDeIdentificador, repetirEmColisao } from '../src/comum/identificadores.ts';
import { Prazo, PrazoVencido } from '../src/comum/prazo.ts';
import * as clientes from '../src/clientes/repositorio.ts';
import * as processos from '../src/processos/repositorio.ts';
import { inserirRegistros } from '../src/historico/repositorio.ts';
import { criarBancoDeTeste, type BancoDeTeste } from './apoio/banco.ts';
import { criarConta, cpfFicticio } from './apoio/dados.ts';

let ambiente: BancoDeTeste;
let banco: Banco;
let idUsuario: string;
let proximoCpf = 0;

const folgado = () => new Prazo(10_000);
const contarClientes = async (cpf: string) =>
  (await banco.consultar(folgado(), 'SELECT 1 FROM cliente WHERE cpf = $1', [cpf])).rowCount;
const novoCpf = () => cpfFicticio(100 + proximoCpf++);

beforeAll(async () => {
  ambiente = await criarBancoDeTeste();
  banco = Banco.criar(ambiente.config('aplicacao'));
  idUsuario = await criarConta(await ambiente.conectar('carga'), { login: 'dados' });
});

afterAll(async () => {
  await banco?.encerrar();
  await ambiente?.encerrar();
});

describe('conjunto de conexões', () => {
  it('usa os prazos e limites dos desenhos e exige verify-full com a autoridade', () => {
    const opcoes = opcoesDoConjunto({
      ...ambiente.config('aplicacao'),
      tls: 'verify-full',
      ca: 'CERTIFICADO',
    });
    expect(opcoes).toMatchObject({
      max: 10,
      min: 2,
      idleTimeoutMillis: 600_000,
      connectionTimeoutMillis: 1_000,
      statement_timeout: 2_000,
      lock_timeout: 1_500,
      query_timeout: 2_500,
      idle_in_transaction_session_timeout: 5_000,
      keepAlive: true,
      ssl: { ca: 'CERTIFICADO', rejectUnauthorized: true },
    });
  });

  it('com o banco fora, responde SERVICO_INDISPONIVEL sem esperar além do prazo', async () => {
    const fora = Banco.criar({ ...ambiente.config('aplicacao'), porta: 1 });
    const inicio = Date.now();
    await expect(fora.consultar(folgado(), 'SELECT 1')).rejects.toMatchObject({
      codigo: 'SERVICO_INDISPONIVEL',
    });
    await expect(fora.transacao(folgado(), async () => 1)).rejects.toMatchObject({
      codigo: 'SERVICO_INDISPONIVEL',
    });
    expect(Date.now() - inicio).toBeLessThan(4_000);
    await fora.encerrar();
  });

  it('descarta a conexão derrubada e volta a atender sem reinício (NFR2.7)', async () => {
    const admin = await ambiente.conectar('admin');
    const { rows } = await banco.consultar(folgado(), 'SELECT pg_backend_pid() AS pid');
    await admin.query('SELECT pg_terminate_backend($1)', [rows[0]!.pid]);
    await new Promise((r) => setTimeout(r, 200));
    const depois = await banco.consultar(folgado(), 'SELECT 1 AS ok');
    expect(depois.rows[0]!.ok).toBe(1);
  });

  it('estoura o prazo do comando no banco e responde SERVICO_INDISPONIVEL', async () => {
    await expect(banco.consultar(folgado(), 'SELECT pg_sleep(3)')).rejects.toMatchObject({
      codigo: 'SERVICO_INDISPONIVEL',
      codigoBanco: '57014',
    });
  });
});

describe('transação com prazo', () => {
  it('desfaz tudo quando uma parte falha', async () => {
    const cpf = novoCpf();
    await expect(
      banco.transacao(folgado(), async (tx) => {
        await clientes.inserirClienteNovo(tx, '900', cpf);
        await processos.inserirEnvio(tx, '999999', idUsuario, new Date());
      }),
    ).rejects.toMatchObject({ codigo: 'ERRO_INTERNO', codigoBanco: '23503' });
    expect(await contarClientes(cpf)).toBe(0);
  });

  it('com o prazo vencido, não envia o COMMIT e nada fica gravado', async () => {
    const cpf = novoCpf();
    let agora = 0;
    const prazo = new Prazo(1_000, () => agora);
    await expect(
      banco.transacao(prazo, async (tx) => {
        await clientes.inserirClienteNovo(tx, '901', cpf);
        agora = 1_001;
      }),
    ).rejects.toThrow(PrazoVencido);
    expect(await contarClientes(cpf)).toBe(0);
    // Vencido, nenhum comando novo começa.
    await expect(banco.consultar(prazo, 'SELECT 1')).rejects.toThrow(PrazoVencido);
  });

  it('COMMIT enviado e sem resposta é resultado desconhecido, e pode ter valido', async () => {
    const cpf = novoCpf();
    const conjunto = new pg.Pool(opcoesDoConjunto(ambiente.config('aplicacao')));
    // Grava de verdade e depois perde a resposta do COMMIT.
    const conectar = conjunto.connect.bind(conjunto);
    conjunto.connect = (async () => {
      const conexao = await conectar();
      const consultar = conexao.query.bind(conexao) as (...a: unknown[]) => Promise<unknown>;
      conexao.query = (async (...argumentos: unknown[]) => {
        const resposta = await consultar(...argumentos);
        if (argumentos[0] === 'COMMIT') throw new Error('Connection terminated unexpectedly');
        return resposta;
      }) as never;
      return conexao;
    }) as never;
    const comPerda = new Banco(conjunto);

    await expect(
      comPerda.transacao(folgado(), (tx) => clientes.inserirClienteNovo(tx, '902', cpf)),
    ).rejects.toMatchObject({ codigo: 'RESULTADO_DESCONHECIDO' });
    expect(await contarClientes(cpf)).toBe(1);
    await comPerda.encerrar();
  });
});

describe('envio concorrente e identificadores', () => {
  it('de dois envios do mesmo CPF ao mesmo tempo, só um grava; o erro não traz o CPF', async () => {
    const cpf = novoCpf();
    const gravar = (idCliente: string, idProcesso: string) =>
      banco.transacao(folgado(), async (tx) => {
        await clientes.inserirClienteNovo(tx, idCliente, cpf);
        await processos.inserirProcessoEnviado(tx, {
          idProcesso,
          idCliente,
          dadosNovos: { nome: 'Pessoa Fictícia', cpf },
          criadoPor: idUsuario,
          criadoEm: new Date(),
        });
        await processos.inserirEnvio(tx, idProcesso, idUsuario, new Date());
        await inserirRegistros(tx, []);
      });
    const resultados = await Promise.allSettled([gravar('910', '911'), gravar('920', '921')]);
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const falha = resultados.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(falha.reason).toBeInstanceOf(ErroDoBanco);
    expect(falha.reason.restricao).toBe('cliente_cpf_uk');
    const tudo = JSON.stringify({ ...falha.reason, mensagem: falha.reason.message });
    expect(tudo).not.toContain(cpf);
    expect(await contarClientes(cpf)).toBe(1);
  });

  it('em colisão de identificador, gera outro e repete a gravação uma única vez', async () => {
    const ids = ['930', '930', '931'];
    let tentativas = 0;
    const cpfs = [novoCpf(), novoCpf()];
    await banco.transacao(folgado(), (tx) => clientes.inserirClienteNovo(tx, '930', cpfs[0]!));
    await repetirEmColisao(() => {
      tentativas++;
      return banco.transacao(folgado(), (tx) =>
        clientes.inserirClienteNovo(tx, ids[tentativas]!, cpfs[1]!),
      );
    });
    expect(tentativas).toBe(2);

    let insistentes = 0;
    await expect(
      repetirEmColisao(() => {
        insistentes++;
        return banco.transacao(folgado(), (tx) =>
          clientes.inserirClienteNovo(tx, '930', novoCpf()),
        );
      }),
    ).rejects.toMatchObject({ restricao: 'cliente_pkey' });
    expect(insistentes).toBe(2);
  });

  it('gera identificadores pelo instante e por parte aleatória, dentro do bigint (NFR2.4)', () => {
    const instante = new Date('2026-12-01T12:00:00Z');
    const gerar = criarGeradorDeIdentificador(() => instante);
    const ids = new Set(Array.from({ length: 200 }, gerar));
    expect(ids.size).toBeGreaterThan(195);
    for (const id of ids) {
      expect(BigInt(id) / 1_000_000n).toBe(BigInt(instante.getTime()));
      expect(BigInt(id) < 2n ** 63n).toBe(true);
    }
    expect(traduzirErroDoBanco(new TypeError('x'))).toMatchObject({ codigoBanco: undefined });
  });
});
