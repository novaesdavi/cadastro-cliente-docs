import { Ajv } from 'ajv';
import ajvFormats from 'ajv-formats';
import { describe, expect, it } from 'vitest';
import {
  CODIGOS_DE_ERRO,
  ESQUEMA_C2,
  ESQUEMAS_DE_PEDIDO,
  ESQUEMAS_DE_RESPOSTA,
  ROTAS_C1,
  STATUS_DO_ERRO,
  camposPreenchidos,
  completarCpf,
  cpfValido,
  limparCpf,
  validarDadosDoCliente,
} from '../src/index.ts';

const AGORA = new Date('2026-12-01T12:00:00Z');
const CPF = '52998224725';

function ajv() {
  const instancia = new Ajv({ allErrors: true, strict: false });
  ajvFormats.default(instancia);
  return instancia;
}

describe('CPF (BR2.1)', () => {
  it('aceita só 11 dígitos, não todos iguais, com verificadores corretos', () => {
    expect(cpfValido(CPF)).toBe(true);
    expect(cpfValido(completarCpf('123456789'))).toBe(true);
    expect(cpfValido('52998224724')).toBe(false);
    expect(cpfValido('11111111111')).toBe(false);
    expect(cpfValido('5299822472')).toBe(false);
    expect(cpfValido('529.982.247-25')).toBe(false);
    expect(limparCpf(' 529.982.247-25 ')).toBe(CPF);
    expect(limparCpf('529x98224725')).toBe('529x98224725');
  });
});

describe('validação do cadastro (BR3.1 a BR3.4)', () => {
  it('exige nome e CPF, apara os textos e omite o que está vazio', () => {
    const vazio = validarDadosDoCliente({ nome: '   ', email: '' }, AGORA);
    expect(vazio.erros.map((e) => e.campo)).toEqual(['nome', 'cpf']);

    const valido = validarDadosDoCliente(
      { nome: '  Ana D’Ávila <b> ', cpf: CPF, email: ' ' },
      AGORA,
    );
    expect(valido.erros).toEqual([]);
    expect(valido.dados).toEqual({ nome: 'Ana D’Ávila <b>', cpf: CPF });
  });

  it('valida e-mail, telefone e data de nascimento no horário de Brasília', () => {
    const base = { nome: 'Pessoa Fictícia', cpf: CPF };
    for (const email of ['a@@b', 'sem-arroba', 'a b@c.com', '@x', 'x@']) {
      expect(validarDadosDoCliente({ ...base, email }, AGORA).erros[0]?.campo).toBe('email');
    }
    expect(validarDadosDoCliente({ ...base, email: 'a@dominio' }, AGORA).erros).toEqual([]);

    expect(
      validarDadosDoCliente({ ...base, telefone: '(11) 91234-5678' }, AGORA).dados.telefone,
    ).toBe('11912345678');
    expect(validarDadosDoCliente({ ...base, telefone: '1112345678' }, AGORA).erros).toEqual([]);
    for (const telefone of ['01912345678', '11812345678', '119123456789', '123']) {
      expect(validarDadosDoCliente({ ...base, telefone }, AGORA).erros[0]?.campo).toBe('telefone');
    }

    // 01:00 UTC de 2 de dezembro ainda é 1º de dezembro em Brasília.
    const virada = new Date('2026-12-02T01:00:00Z');
    expect(validarDadosDoCliente({ ...base, dataNascimento: '2026-12-01' }, virada).erros).toEqual(
      [],
    );
    for (const dataNascimento of ['2026-12-02', '2025-02-29', '01/01/2000']) {
      expect(validarDadosDoCliente({ ...base, dataNascimento }, virada).erros).toHaveLength(1);
    }
  });

  it('trata o endereço como tudo ou nada, com complemento opcional', () => {
    const base = { nome: 'Pessoa Fictícia', cpf: CPF };
    const soComplemento = validarDadosDoCliente(
      { ...base, endereco: { complemento: 'sala 2' } },
      AGORA,
    );
    expect(soComplemento.erros.map((e) => e.campo)).toEqual([
      'endereco.cep',
      'endereco.logradouro',
      'endereco.numero',
      'endereco.bairro',
      'endereco.cidade',
      'endereco.uf',
    ]);
    const completo = {
      cep: '01001-000',
      logradouro: 'Rua Fictícia',
      numero: '10',
      bairro: 'Centro',
      cidade: 'São Paulo',
      uf: 'SP',
    };
    const ok = validarDadosDoCliente({ ...base, endereco: completo }, AGORA);
    expect(ok.erros).toEqual([]);
    expect(ok.dados.endereco?.cep).toBe('01001000');
    const ruim = validarDadosDoCliente(
      { ...base, endereco: { ...completo, cep: '123', uf: 'XX' } },
      AGORA,
    );
    expect(ruim.erros.map((e) => e.campo)).toEqual(['endereco.cep', 'endereco.uf']);
    expect(camposPreenchidos(ok.dados).map(([campo]) => campo)).toEqual([
      'nome',
      'cpf',
      'cep',
      'logradouro',
      'numero',
      'bairro',
      'cidade',
      'uf',
    ]);
  });

  it('devolve todos os erros de uma vez, sem repetir o valor recebido (BR4.4)', () => {
    const resultado = validarDadosDoCliente(
      { nome: 'n'.repeat(151), cpf: '12345678900', email: 'segredo', telefone: '1' },
      AGORA,
    );
    expect(resultado.erros.map((e) => e.campo)).toEqual(['nome', 'cpf', 'email', 'telefone']);
    expect(JSON.stringify(resultado.erros)).not.toMatch(/segredo|12345678900/);
  });
});

describe('esquemas de C1 e C2', () => {
  it('C1 é fechado: recusa campo desconhecido, tipo errado e ação fora da U1', () => {
    const validar = ajv().compile(ESQUEMAS_DE_PEDIDO.abrirProcesso);
    const dados = { nome: 'Pessoa', cpf: CPF };
    expect(validar({ dados, acao: 'enviar' })).toBe(true);
    expect(validar({ dados, acao: 'salvar' })).toBe(false);
    expect(validar({ dados, acao: 'enviar', extra: 1 })).toBe(false);
    expect(validar({ dados: { ...dados, status: 'ativo' }, acao: 'enviar' })).toBe(false);
    expect(validar({ dados: { ...dados, nome: 10 }, acao: 'enviar' })).toBe(false);

    const decisao = ajv().compile(ESQUEMAS_DE_PEDIDO.decisao);
    expect(decisao({ decisao: 'aceitar', versao: 1 })).toBe(true);
    expect(decisao({ decisao: 'devolver', versao: 1 })).toBe(false);
    expect(decisao({ decisao: 'aceitar', versao: '1' })).toBe(false);
  });

  it('o login tem no máximo 100 caracteres e a sessão atual só expõe o necessário', () => {
    const credenciais = ajv().compile(ESQUEMAS_DE_PEDIDO.credenciais);
    expect(credenciais({ login: 'a'.repeat(100), senha: 'x' })).toBe(true);
    expect(credenciais({ login: 'a'.repeat(101), senha: 'x' })).toBe(false);

    const sessao = ajv().compile(ESQUEMAS_DE_RESPOSTA.sessaoAtual);
    const atual = {
      idUsuario: '1',
      nome: 'Ana',
      perfis: ['backoffice'],
      trocaDeSenhaObrigatoria: false,
    };
    expect(sessao(atual)).toBe(true);
    expect(sessao({ ...atual, idSessao: 'segredo' })).toBe(false);
  });

  it('C2 exige os campos do contrato e não aceita campo fora dele', () => {
    const validar = ajv().compile(ESQUEMA_C2);
    const mensagem = {
      versaoDaMensagem: 1,
      idProcesso: '1764590000000123456',
      tipo: 'novoCadastro',
      publicadoEm: '2026-12-01T12:00:00.000Z',
      cliente: { idCliente: '1764590000000654321', cpf: CPF, nome: 'Pessoa', status: 'ativo' },
    };
    expect(validar(mensagem)).toBe(true);
    expect(validar({ ...mensagem, versaoDaMensagem: 2 })).toBe(false);
    expect(validar({ ...mensagem, cliente: { ...mensagem.cliente, status: 'novo' } })).toBe(false);
    expect(validar({ ...mensagem, cliente: { ...mensagem.cliente, email: '' } })).toBe(false);
    expect(validar({ ...mensagem, senha: 'x' })).toBe(false);
  });

  it('declara a classe de cada rota e os códigos novos de erro', () => {
    expect(Object.values(ROTAS_C1)).toHaveLength(9);
    expect(ROTAS_C1.sessaoAtual).toMatchObject({ metodo: 'GET', classe: 'consulta' });
    expect(ROTAS_C1.consultarCpf).toMatchObject({ metodo: 'POST', classe: 'consulta' });
    expect(ROTAS_C1.decidirProcesso).toMatchObject({ classe: 'grava', aceite: true });
    expect(Object.values(ROTAS_C1).some((r) => r.caminho.includes('cpf'))).toBe(false);
    for (const codigo of [
      'SERVICO_OCUPADO',
      'SERVICO_INDISPONIVEL',
      'ERRO_INTERNO',
      'RESULTADO_DESCONHECIDO',
    ] as const) {
      expect(CODIGOS_DE_ERRO).toContain(codigo);
    }
    expect(STATUS_DO_ERRO.PUBLICACAO_FALHOU).toBe(503);
  });
});
