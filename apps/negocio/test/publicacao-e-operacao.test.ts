/** Mensagem C2, conexão com o tópico, configuração e limpeza periódica. */
import type { Processo } from '@cadastro/contratos';
import { criarRegistrador } from '@cadastro/contratos/servidor';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { lerConfiguracao } from '../src/config.ts';
import { limpar } from '../src/manutencao/limpeza.ts';
import { opcoesDeConexao, provedorDeToken } from '../src/publicacao/conexao-kafka.ts';
import { montarMensagem } from '../src/publicacao/mensagem.ts';
import { FalhaDePublicacao } from '../src/publicacao/publicador.ts';
import { PublicadorKafka, motivoDoErro } from '../src/publicacao/publicador-kafka.ts';
import { criarAmbienteDeNegocio, type AmbienteDeNegocio } from './apoio/ambiente.ts';

const processo = (dadosNovos: Processo['dadosNovos']): Processo => ({
  idProcesso: '1',
  idCliente: '2',
  tipo: 'novoCadastro',
  status: 'enviadoParaBackoffice',
  dadosNovos,
  publicacaoIncerta: false,
  versao: 1,
});

describe('mensagem CadastroAceito (BR6.1, BR6.2)', () => {
  it('omite campos não preenchidos e não leva "mudancas" no novo cadastro', () => {
    const mensagem = montarMensagem(
      processo({ nome: 'Ana', cpf: '52998224725', endereco: {} }),
      new Date('2026-03-10T12:00:00Z'),
    );
    expect(mensagem).toEqual({
      versaoDaMensagem: 1,
      idProcesso: '1',
      tipo: 'novoCadastro',
      publicadoEm: '2026-03-10T12:00:00.000Z',
      cliente: { idCliente: '2', cpf: '52998224725', nome: 'Ana', status: 'ativo' },
    });
  });
});

describe('conexão com o tópico', () => {
  it('local: sem IAM; publicado: TLS e token IAM renovável, sem senha', async () => {
    expect(
      opcoesDeConexao({ brokers: ['a:9092'], nome: 't', autenticacao: 'nenhuma' }, 'c'),
    ).toEqual({
      clientId: 'c',
      brokers: ['a:9092'],
      ssl: false,
    });
    let pedidos = 0;
    const iam = opcoesDeConexao(
      { brokers: ['b:9098'], nome: 't', autenticacao: 'iam', regiao: 'sa-east-1' },
      'c',
      async ({ region }) => {
        pedidos++;
        expect(region).toBe('sa-east-1');
        return { token: 'token-temporario', expiryTime: 1_900_000_000_000 };
      },
    );
    expect(iam).toMatchObject({ ssl: true, sasl: { mechanism: 'oauthbearer' } });
    const token = await (
      iam as { sasl: { oauthBearerProvider: () => Promise<unknown> } }
    ).sasl.oauthBearerProvider();
    expect(token).toEqual({
      value: 'token-temporario',
      principal: 'cadastro',
      lifetime: 1_900_000_000_000,
    });
    await provedorDeToken('sa-east-1', async () => ({ token: 'x', expiryTime: 1 }))();
    expect(pedidos).toBe(1);
  });

  it('classifica os erros da biblioteca em motivos técnicos de um conjunto fechado', () => {
    const erro = (name: string, code?: number) =>
      Object.assign(new Error('mensagem com CPF 123'), { name, code });
    expect(motivoDoErro(erro('KafkaJSSASLAuthenticationError'))).toBe('autenticacao');
    expect(motivoDoErro(erro('KafkaJSRequestTimeoutError'))).toBe('semResposta');
    expect(motivoDoErro(erro('KafkaJSConnectionError'))).toBe('semConexao');
    expect(motivoDoErro(erro('KafkaJSProtocolError'))).toBe('recusada');
    expect(motivoDoErro(erro('Error', -185))).toBe('semResposta');
    expect(motivoDoErro(new Error('qualquer'))).toBe('outro');
    expect(motivoDoErro(new FalhaDePublicacao('recusada'))).toBe('recusada');
  });

  it('sem conexão, o publicador real falha com semConexao e a verificação responde falha', async () => {
    const publicador = new PublicadorKafka({
      brokers: ['localhost:1'],
      nome: 't',
      autenticacao: 'nenhuma',
    });
    await expect(publicador.publicar({ chave: '1', valor: '{}' }, 100)).rejects.toMatchObject({
      motivo: 'semConexao',
    });
    expect(await publicador.verificar(100)).toBe(false);
    await publicador.encerrar();
  });
});

describe('configuração (NFR4.8)', () => {
  const base = {
    AMBIENTE: 'local',
    TLS_CERTIFICADO: 'c',
    TLS_CHAVE: 'k',
    BANCO_HOST: 'localhost',
    BANCO_USUARIO: 'u',
    BANCO_SENHA: 's',
    BANCO_TLS: 'desligado',
    TOPICO_BROKERS: 'localhost:9092',
    TOPICO_AUTENTICACAO: 'nenhuma',
  };

  it('lê o ambiente local com padrões e limites do desenho', () => {
    const config = lerConfiguracao(base);
    expect(config).toMatchObject({
      porta: 3443,
      banco: { nome: 'cadastro', tls: 'desligado' },
      topico: { nome: 'cadastro.clientes.publicados', brokers: ['localhost:9092'] },
      limitador: { concorrencia: 2, fila: 20, esperaMs: 2000 },
      argon2: { memoriaKiB: 19456, iteracoes: 2, paralelismo: 1 },
    });
  });

  it('ambiente publicado exige banco com verify-full e tópico com IAM, e mostra todos os problemas juntos', () => {
    expect(() => lerConfiguracao({ ...base, AMBIENTE: 'producao' })).toThrowError(
      /BANCO_TLS=verify-full.*TOPICO_AUTENTICACAO=iam/s,
    );
    expect(() => lerConfiguracao({ AMBIENTE: 'local' })).toThrowError(/BANCO_HOST.*BANCO_SENHA/s);
  });

  it('os parâmetros do Argon2id não podem descer abaixo do desenho', () => {
    expect(() => lerConfiguracao({ ...base, ARGON2_MEMORIA_KIB: '1024' })).toThrowError(
      /ARGON2_MEMORIA_KIB/,
    );
  });
});

describe('limpeza periódica', () => {
  let amb: AmbienteDeNegocio;
  beforeAll(async () => {
    amb = await criarAmbienteDeNegocio();
  });
  afterAll(async () => {
    await amb?.encerrar();
  });

  it('apaga em lotes sessões e controles antigos e preserva os recentes', async () => {
    const conta = await amb.criarUsuario('limpa');
    const { token } = await amb.entrar(conta);
    await expect(amb.servicos.acesso.entrar('quem', 'x', amb.contexto())).rejects.toBeDefined();
    const registro = criarRegistrador('teste', { write: () => {} });
    expect(
      await limpar({ banco: amb.banco, relogio: amb.relogio.agora, registro, lote: 1 }),
    ).toEqual({
      sessoes: 0,
      controles: 0,
    });
    amb.relogio.avancar(26 * 60 * 60_000);
    await amb.servicos.acesso.entrar('limpa', conta.senha, amb.contexto());
    const resultado = await limpar({
      banco: amb.banco,
      relogio: amb.relogio.agora,
      registro,
      lote: 1,
    });
    expect(resultado.sessoes).toBe(1);
    expect(resultado.controles).toBe(1);
    await expect(amb.servicos.acesso.autenticar(token, amb.contexto())).rejects.toMatchObject({
      codigo: 'SEM_SESSAO',
    });
  });
});
