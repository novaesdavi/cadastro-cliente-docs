/** Clientes, Processos, Historico e Publicacao: BR2.x a BR6.x, com tópico em memória. */
import { ESQUEMA_C2, type DadosRecebidos } from '@cadastro/contratos';
import { criarAjv } from '../../../packages/contratos/test/apoio/ajv.ts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { UsuarioAutenticado } from '../src/comum/contexto.ts';
import { Vagas } from '../src/comum/vagas.ts';
import { criarAmbienteDeNegocio, type AmbienteDeNegocio } from './apoio/ambiente.ts';
import { cpfFicticio } from './apoio/dados.ts';

let gancho: (() => Promise<void>) | undefined;
let amb: AmbienteDeNegocio;
let setor: UsuarioAutenticado;
let backoffice: UsuarioAutenticado;
let sequencia = 1000;

const novoCpf = () => cpfFicticio(sequencia++);
const dadosCompletos = (cpf: string): DadosRecebidos => ({
  nome: "Maria D'Ávila <b>Teste</b>",
  cpf,
  email: 'maria@exemplo.test',
  telefone: '(11) 91234-5678',
  dataNascimento: '1990-05-17',
  endereco: {
    cep: '01310-100',
    logradouro: 'Avenida Exemplo',
    numero: '100',
    bairro: 'Centro',
    cidade: 'São Paulo',
    uf: 'SP',
  },
});

async function cadastrar(cpf = novoCpf(), usuario = setor, dados = dadosCompletos(cpf)) {
  await amb.servicos.clientes.consultarCpf(usuario, cpf, amb.contexto());
  return amb.servicos.processos.enviarNovoCadastro(usuario, dados, amb.contexto());
}

const sql = async (texto: string, parametros: unknown[] = []) =>
  (await amb.banco.consultar(amb.contexto().prazo, texto, parametros)).rows;

beforeAll(async () => {
  amb = await criarAmbienteDeNegocio({
    aposConferenciasDoAceite: async () => {
      await gancho?.();
    },
  });
  setor = (await amb.entrar(await amb.criarUsuario('setor', ['setorDeCadastro']))).usuario;
  backoffice = (await amb.entrar(await amb.criarUsuario('back', ['backoffice']))).usuario;
});
afterAll(async () => {
  await amb?.encerrar();
});
beforeEach(() => {
  gancho = undefined;
  amb.publicador.falharCom = undefined;
  amb.publicador.aoPublicar = undefined;
  amb.publicador.atrasoMs = 0;
  amb.publicador.semResposta = false;
});

describe('consulta de CPF (BR2.x)', () => {
  it('recusa CPF inválido, informa que não há cadastro e depois o cliente Novo', async () => {
    await expect(
      amb.servicos.clientes.consultarCpf(setor, '11111111111', amb.contexto()),
    ).rejects.toMatchObject({ codigo: 'CPF_INVALIDO' });
    const cpf = novoCpf();
    expect(await amb.servicos.clientes.consultarCpf(setor, cpf, amb.contexto())).toEqual({
      encontrado: false,
    });
    const processo = await cadastrar(cpf);
    expect(await amb.servicos.clientes.consultarCpf(setor, cpf, amb.contexto())).toEqual({
      encontrado: true,
      idCliente: processo.idCliente,
      statusDoCliente: 'novo',
    });
  });
});

describe('envio de um cadastro novo (BR3.x, BR4.x)', () => {
  it('grava cliente Novo, processo, envio e histórico juntos, guardando o texto como digitado', async () => {
    const cpf = novoCpf();
    const processo = await cadastrar(cpf);
    expect(processo).toMatchObject({
      tipo: 'novoCadastro',
      status: 'enviadoParaBackoffice',
      publicacaoIncerta: false,
      versao: 1,
      dadosNovos: { nome: "Maria D'Ávila <b>Teste</b>", cpf, telefone: '11912345678' },
    });
    expect(processo.dadosNovos.endereco?.cep).toBe('01310100');
    const [cliente] = await sql('SELECT status, nome FROM cliente WHERE id_cliente = $1', [
      processo.idCliente,
    ]);
    expect(cliente).toEqual({ status: 'novo', nome: null });
    expect(
      await sql('SELECT 1 FROM envio WHERE id_processo = $1', [processo.idProcesso]),
    ).toHaveLength(1);
    const historico = await sql(
      'SELECT tipo_registro AS t, campo FROM registro_historico WHERE id_processo = $1',
      [processo.idProcesso],
    );
    expect(historico.map((h) => h.t)).toEqual([
      'statusDoCliente',
      'statusDoProcesso',
      ...Array(11).fill('campoProposto'),
    ]);
  });

  it('exige a consulta do CPF na sessão e devolve todos os erros de campo juntos', async () => {
    const cpf = novoCpf();
    await expect(
      amb.servicos.processos.enviarNovoCadastro(setor, dadosCompletos(cpf), amb.contexto()),
    ).rejects.toMatchObject({
      codigo: 'CAMPO_INVALIDO',
      campos: [{ campo: 'cpf', mensagem: 'Consulte o CPF antes de cadastrar.' }],
    });
    const erro = await amb.servicos.processos
      .enviarNovoCadastro(
        setor,
        { nome: '', cpf: '123', email: 'sem-arroba', endereco: { cep: '123' } },
        amb.contexto(),
      )
      .catch((e: unknown) => e as { codigo: string; campos: Array<{ campo: string }> });
    expect(erro).toMatchObject({ codigo: 'CAMPO_INVALIDO' });
    const campos = (erro as { campos: Array<{ campo: string }> }).campos.map((c) => c.campo);
    expect(campos).toEqual(
      expect.arrayContaining(['nome', 'cpf', 'email', 'endereco.cep', 'endereco.uf']),
    );
    expect(JSON.stringify(erro)).not.toContain('sem-arroba');
    const soCpf = await amb.servicos.processos
      .enviarNovoCadastro(setor, { nome: 'Fulano', cpf: '12345678900' }, amb.contexto())
      .catch((e: unknown) => e);
    expect(soCpf).toMatchObject({ codigo: 'CPF_INVALIDO' });
  });

  it('uma consulta de outra sessão não vale (BR2.4)', async () => {
    const cpf = novoCpf();
    const outra = (await amb.entrar(await amb.criarUsuario(`outra${sequencia}`))).usuario;
    await amb.servicos.clientes.consultarCpf(outra, cpf, amb.contexto());
    await expect(
      amb.servicos.processos.enviarNovoCadastro(setor, dadosCompletos(cpf), amb.contexto()),
    ).rejects.toMatchObject({ codigo: 'CAMPO_INVALIDO' });
  });

  it('o mesmo CPF não cadastra duas vezes, nem com dois envios simultâneos (BR4.5)', async () => {
    const cpf = novoCpf();
    await cadastrar(cpf);
    await expect(
      amb.servicos.processos.enviarNovoCadastro(setor, dadosCompletos(cpf), amb.contexto()),
    ).rejects.toMatchObject({ codigo: 'CADASTRO_JA_INICIADO' });

    const par = novoCpf();
    await amb.servicos.clientes.consultarCpf(setor, par, amb.contexto());
    const resultados = await Promise.allSettled(
      [1, 2].map(() =>
        amb.servicos.processos.enviarNovoCadastro(setor, dadosCompletos(par), amb.contexto()),
      ),
    );
    expect(resultados.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const rejeitado = resultados.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(rejeitado.reason).toMatchObject({ codigo: 'CADASTRO_JA_INICIADO' });
    expect(await sql('SELECT 1 FROM cliente WHERE cpf = $1', [par])).toHaveLength(1);
  });
});

describe('fila e análise (BR4.6 a BR4.8)', () => {
  it('só o Backoffice vê a fila, com quem enviou, e nada fora de Enviado para Backoffice', async () => {
    const processo = await cadastrar();
    await expect(
      amb.servicos.processos.listar(setor, { status: 'enviadoParaBackoffice' }, amb.contexto()),
    ).rejects.toMatchObject({ codigo: 'SEM_PERMISSAO' });
    const fila = await amb.servicos.processos.listar(
      backoffice,
      { status: 'enviadoParaBackoffice' },
      amb.contexto(),
    );
    const item = fila.find((p) => p.idProcesso === processo.idProcesso);
    expect(item).toMatchObject({ enviadoPor: 'Pessoa setor' });
    expect(item?.enviadoEm).toMatch(/Z$/);
    expect(fila.every((p) => p.status === 'enviadoParaBackoffice')).toBe(true);
    expect(amb.registro.com('fila.tamanho').length).toBeGreaterThan(0);
  });

  it('rejeita filtros sem sentido e responde NAO_ENCONTRADO para identificadores inexistentes', async () => {
    await expect(
      amb.servicos.processos.listar(backoffice, {}, amb.contexto()),
    ).rejects.toMatchObject({
      codigo: 'CAMPO_INVALIDO',
    });
    await expect(
      amb.servicos.processos.listar(backoffice, { status: 'rascunho' }, amb.contexto()),
    ).rejects.toMatchObject({ codigo: 'CAMPO_INVALIDO' });
    await expect(
      amb.servicos.processos.obter('999999999999', amb.contexto()),
    ).rejects.toMatchObject({
      codigo: 'NAO_ENCONTRADO',
    });
    await expect(amb.servicos.processos.obter('abc', amb.contexto())).rejects.toMatchObject({
      codigo: 'NAO_ENCONTRADO',
    });
    expect(
      await amb.servicos.processos.listar(
        setor,
        { idCliente: '99999999999999999999' },
        amb.contexto(),
      ),
    ).toEqual([]);
  });
});

describe('aceite e publicação (BR5.x, BR6.x)', () => {
  it('publica a mensagem C2 com a chave idCliente, conclui o processo e ativa o cliente', async () => {
    const processo = await cadastrar();
    const aceito = await amb.servicos.processos.aceitar(
      backoffice,
      processo.idProcesso,
      1,
      amb.contexto(),
    );
    expect(aceito).toMatchObject({
      status: 'aceitoEnviadoParaProcessamento',
      publicacaoIncerta: false,
      versao: 2,
    });

    const mensagem = amb.publicador.mensagens.at(-1)!;
    expect(mensagem.chave).toBe(processo.idCliente);
    const corpo = JSON.parse(mensagem.valor) as {
      idProcesso: string;
      cliente: { status: string; nome: string };
    };
    const validar = criarAjv().compile(ESQUEMA_C2);
    expect(validar(corpo), JSON.stringify(validar.errors)).toBe(true);
    expect(corpo).toMatchObject({ idProcesso: processo.idProcesso, cliente: { status: 'ativo' } });

    const [cliente] = await sql('SELECT status, nome, versao FROM cliente WHERE id_cliente = $1', [
      processo.idCliente,
    ]);
    expect(cliente).toMatchObject({
      status: 'ativo',
      nome: "Maria D'Ávila <b>Teste</b>",
      versao: 2,
    });
    const tentativas = await sql(
      'SELECT resultado FROM tentativa_publicacao WHERE id_processo = $1',
      [processo.idProcesso],
    );
    expect(tentativas).toEqual([{ resultado: 'confirmada' }]);
    const historico = await sql(
      `SELECT campo, valor_antes, valor_depois FROM registro_historico
        WHERE id_processo = $1 AND tipo_registro IN ('statusDoCliente', 'statusDoProcesso') ORDER BY id_registro`,
      [processo.idProcesso],
    );
    expect(historico.slice(-2)).toEqual([
      {
        campo: 'statusDoProcesso',
        valor_antes: 'enviadoParaBackoffice',
        valor_depois: 'aceitoEnviadoParaProcessamento',
      },
      { campo: 'statusDoCliente', valor_antes: 'novo', valor_depois: 'ativo' },
    ]);
  });

  it('confere na ordem de BR5.2: inexistente, já decidido e versão', async () => {
    const processo = await cadastrar();
    await expect(
      amb.servicos.processos.aceitar(backoffice, '12345', 1, amb.contexto()),
    ).rejects.toMatchObject({
      codigo: 'NAO_ENCONTRADO',
    });
    await expect(
      amb.servicos.processos.aceitar(backoffice, processo.idProcesso, 7, amb.contexto()),
    ).rejects.toMatchObject({ codigo: 'CONFLITO_DE_VERSAO' });
    await amb.servicos.processos.aceitar(backoffice, processo.idProcesso, 1, amb.contexto());
    await expect(
      amb.servicos.processos.aceitar(backoffice, processo.idProcesso, 7, amb.contexto()),
    ).rejects.toMatchObject({ codigo: 'PROCESSO_JA_DECIDIDO' });
    expect(amb.registro.com('aceite.recusado').length).toBeGreaterThanOrEqual(2);
  });

  it('com o tópico fora, nenhum status muda, a marca fica e o novo aceite publica de novo (BR6.4, BR6.5)', async () => {
    const processo = await cadastrar();
    amb.publicador.falharCom = 'semConexao';
    await expect(
      amb.servicos.processos.aceitar(backoffice, processo.idProcesso, 1, amb.contexto()),
    ).rejects.toMatchObject({ codigo: 'PUBLICACAO_FALHOU', status: 503 });
    const [depois] = await sql(
      'SELECT status, publicacao_incerta AS marca, versao FROM processo WHERE id_processo = $1',
      [processo.idProcesso],
    );
    expect(depois).toEqual({ status: 'enviadoParaBackoffice', marca: true, versao: 1 });
    expect(
      (await sql('SELECT status FROM cliente WHERE id_cliente = $1', [processo.idCliente]))[0],
    ).toEqual({ status: 'novo' });
    const tentativas = await sql(
      'SELECT resultado, erro FROM tentativa_publicacao WHERE id_processo = $1',
      [processo.idProcesso],
    );
    expect(tentativas).toEqual([{ resultado: 'naoConfirmada', erro: 'semConexao' }]);
    expect(amb.registro.com('publicacao.naoConfirmada').at(-1)?.campos).toMatchObject({
      idProcesso: processo.idProcesso,
      motivoTecnico: 'semConexao',
    });
    expect(JSON.stringify(amb.registro.eventos)).not.toContain(processo.dadosNovos.cpf);

    amb.publicador.falharCom = undefined;
    const antes = amb.publicador.mensagens.length;
    const aceito = await amb.servicos.processos.aceitar(
      backoffice,
      processo.idProcesso,
      1,
      amb.contexto(),
    );
    expect(aceito).toMatchObject({
      status: 'aceitoEnviadoParaProcessamento',
      publicacaoIncerta: false,
    });
    expect(amb.publicador.mensagens).toHaveLength(antes + 1);
    expect(JSON.parse(amb.publicador.mensagens.at(-1)!.valor).idProcesso).toBe(processo.idProcesso);
  });

  it('dois aceites: A conclui entre as conferências e a marca de B, e B não publica nem marca (intercalamento 1)', async () => {
    const processo = await cadastrar();
    const antes = amb.publicador.mensagens.length;
    gancho = async () => {
      gancho = undefined;
      await amb.servicos.processos.aceitar(backoffice, processo.idProcesso, 1, amb.contexto());
    };
    await expect(
      amb.servicos.processos.aceitar(backoffice, processo.idProcesso, 1, amb.contexto()),
    ).rejects.toMatchObject({ codigo: 'PROCESSO_JA_DECIDIDO' });
    expect(amb.publicador.mensagens).toHaveLength(antes + 1);
    const [linha] = await sql(
      'SELECT status, publicacao_incerta AS marca FROM processo WHERE id_processo = $1',
      [processo.idProcesso],
    );
    expect(linha).toEqual({ status: 'aceitoEnviadoParaProcessamento', marca: false });
  });

  it('B marca e publica, A conclui antes de B gravar: B recebe PROCESSO_JA_DECIDIDO e a marca fica falsa (intercalamento 2 e 3)', async () => {
    const processo = await cadastrar();
    amb.publicador.aoPublicar = async () => {
      amb.publicador.aoPublicar = undefined;
      const [meio] = await sql('SELECT versao FROM processo WHERE id_processo = $1', [
        processo.idProcesso,
      ]);
      // A marca de B não mudou a versão: o aceite de A continua válido.
      expect(meio?.versao).toBe(1);
      await amb.servicos.processos.aceitar(backoffice, processo.idProcesso, 1, amb.contexto());
    };
    await expect(
      amb.servicos.processos.aceitar(backoffice, processo.idProcesso, 1, amb.contexto()),
    ).rejects.toMatchObject({ codigo: 'PROCESSO_JA_DECIDIDO' });
    const [linha] = await sql(
      'SELECT status, publicacao_incerta AS marca FROM processo WHERE id_processo = $1',
      [processo.idProcesso],
    );
    expect(linha).toEqual({ status: 'aceitoEnviadoParaProcessamento', marca: false });
    // Mensagem repetida com o mesmo idProcesso (BR5.3).
    const doProcesso = amb.publicador.mensagens.filter(
      (m) => JSON.parse(m.valor).idProcesso === processo.idProcesso,
    );
    expect(doProcesso).toHaveLength(2);
  });

  it('publicado e não gravado: ERRO_INTERNO com a mensagem própria, marca verdadeira, evento sem dados pessoais e novo aceite funciona (intercalamento 4)', async () => {
    const processo = await cadastrar();
    const admin = await amb.bancoDeTeste.conectar('admin');
    amb.publicador.aoPublicar = async () => {
      amb.publicador.aoPublicar = undefined;
      // A gravação final falha: o processo some do alcance da aplicação por uma trava.
      await admin.query('BEGIN');
      await admin.query('LOCK TABLE processo IN ACCESS EXCLUSIVE MODE');
    };
    const erro = await amb.servicos.processos
      .aceitar(backoffice, processo.idProcesso, 1, amb.contexto())
      .catch((e: unknown) => e);
    await admin.query('ROLLBACK');
    expect(erro).toMatchObject({
      codigo: 'ERRO_INTERNO',
      status: 500,
      message: 'A mensagem foi publicada, mas o aceite não foi gravado. Aceite novamente.',
    });
    const evento = amb.registro.com('aceite.publicadoSemGravacao').at(-1);
    expect(evento?.nivel).toBe('erro');
    expect(evento?.campos.idProcesso).toBe(processo.idProcesso);
    expect(JSON.stringify(amb.registro.eventos)).not.toContain(processo.dadosNovos.cpf);
    const [linha] = await sql(
      'SELECT status, publicacao_incerta AS marca FROM processo WHERE id_processo = $1',
      [processo.idProcesso],
    );
    expect(linha).toEqual({ status: 'enviadoParaBackoffice', marca: true });
    const aceito = await amb.servicos.processos.aceitar(
      backoffice,
      processo.idProcesso,
      1,
      amb.contexto(),
    );
    expect(aceito.status).toBe('aceitoEnviadoParaProcessamento');
  });
});

describe('publicação (BR6.x)', () => {
  it('sem resposta no prazo, conta como não confirmada, mesmo que a mensagem ainda chegue', async () => {
    const lento = await criarAmbienteDeNegocio({ publicacao: { prazoDaPublicacaoMs: 150 } });
    try {
      const s = (await lento.entrar(await lento.criarUsuario('s2', ['setorDeCadastro']))).usuario;
      const b = (await lento.entrar(await lento.criarUsuario('b2', ['backoffice']))).usuario;
      const cpf = novoCpf();
      await lento.servicos.clientes.consultarCpf(s, cpf, lento.contexto());
      const p = await lento.servicos.processos.enviarNovoCadastro(
        s,
        dadosCompletos(cpf),
        lento.contexto(),
      );
      lento.publicador.semResposta = true;
      await expect(
        lento.servicos.processos.aceitar(b, p.idProcesso, 1, lento.contexto()),
      ).rejects.toMatchObject({
        codigo: 'PUBLICACAO_FALHOU',
      });
      const [t] = (
        await lento.banco.consultar(
          lento.contexto().prazo,
          'SELECT resultado, erro FROM tentativa_publicacao',
        )
      ).rows;
      expect(t).toEqual({ resultado: 'naoConfirmada', erro: 'semResposta' });
    } finally {
      await lento.encerrar();
    }
  });

  it('não publica quando a espera por vaga passa do limite de início, e o limite de simultâneas é respeitado', async () => {
    const apertado = await criarAmbienteDeNegocio({
      publicacao: { inicioMaximoMs: 50, vagas: new Vagas(1) },
    });
    try {
      const s = (await apertado.entrar(await apertado.criarUsuario('s3', ['setorDeCadastro'])))
        .usuario;
      const b = (await apertado.entrar(await apertado.criarUsuario('b3', ['backoffice']))).usuario;
      const ids: string[] = [];
      for (let i = 0; i < 2; i++) {
        const cpf = novoCpf();
        await apertado.servicos.clientes.consultarCpf(s, cpf, apertado.contexto());
        ids.push(
          (
            await apertado.servicos.processos.enviarNovoCadastro(
              s,
              dadosCompletos(cpf),
              apertado.contexto(),
            )
          ).idProcesso,
        );
      }
      apertado.publicador.atrasoMs = 400;
      const [primeiro, segundo] = await Promise.allSettled(
        ids.map((id) => apertado.servicos.processos.aceitar(b, id, 1, apertado.contexto())),
      );
      expect(primeiro?.status).toBe('fulfilled');
      expect(segundo).toMatchObject({
        status: 'rejected',
        reason: {
          codigo: 'SERVICO_INDISPONIVEL',
          message: 'O aceite não foi concluído. Tente aceitar novamente.',
        },
      });
      expect(apertado.publicador.mensagens).toHaveLength(1);
    } finally {
      await apertado.encerrar();
    }
  });
});
