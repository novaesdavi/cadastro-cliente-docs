/** Rotinas de operação: carga de contas (NFR4.15) e recuperação (passo 5 do roteiro). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { conferirSenha, hashTemOsParametros } from '../src/acesso/senha.ts';
import { CONTAS_DE_EXEMPLO, carregarContas } from '../src/operacao/contas.ts';
import { idsDeProcessoNoTopico, marcarPublicacaoIncerta } from '../src/operacao/recuperacao.ts';
import {
  ARGON2_DE_TESTE,
  criarAmbienteDeNegocio,
  type AmbienteDeNegocio,
} from './apoio/ambiente.ts';
import { cpfFicticio } from './apoio/dados.ts';

let amb: AmbienteDeNegocio;
beforeAll(async () => {
  amb = await criarAmbienteDeNegocio();
});
afterAll(async () => {
  await amb?.encerrar();
});

describe('carga de contas', () => {
  it('cria contas novas com senha inicial em Argon2id, que exige troca, e não repete a criação', async () => {
    const primeira = await carregarContas(amb.carga, CONTAS_DE_EXEMPLO, ARGON2_DE_TESTE);
    expect(primeira.criadas.map((c) => c.login)).toEqual(['ana.setor', 'bruno.backoffice']);
    expect(primeira.atualizadas).toBe(0);
    const entrada = await amb.servicos.acesso.entrar(
      'ana.setor',
      primeira.criadas[0]!.senhaInicial,
      amb.contexto(),
    );
    const usuario = await amb.servicos.acesso.autenticar(entrada.token, amb.contexto());
    expect(usuario.trocaDeSenhaPendente).toBe(true);
    const segunda = await carregarContas(amb.carga, CONTAS_DE_EXEMPLO, ARGON2_DE_TESTE);
    expect(segunda.criadas).toEqual([]);
    expect(segunda.atualizadas).toBe(2);
    const hash = await amb.carga
      .query("SELECT senha_protegida FROM usuario WHERE login = 'ana.setor'")
      .then((r) => r.rows[0]?.senha_protegida as string);
    expect(hashTemOsParametros(hash, ARGON2_DE_TESTE)).toBe(true);
    expect(await conferirSenha(hash, 'qualquer-outra')).toBe(false);
  });

  it('numa conta existente só altera as colunas permitidas e desativa quando a carga manda', async () => {
    await carregarContas(
      amb.carga,
      [{ ...CONTAS_DE_EXEMPLO[0]!, situacao: 'desativada', nome: 'Outro Nome' }],
      ARGON2_DE_TESTE,
    );
    const { rows } = await amb.carga.query<{ nome: string; situacao: string }>(
      "SELECT nome, situacao FROM usuario WHERE login = 'ana.setor'",
    );
    expect(rows[0]).toEqual({ nome: 'Outro Nome', situacao: 'desativada' });
  });
});

describe('recuperação', () => {
  it('lê só os idProcesso das mensagens C2 e ignora o que não é do contrato', () => {
    expect(
      idsDeProcessoNoTopico([
        { chave: '1', valor: JSON.stringify({ idProcesso: '10' }) },
        { chave: '1', valor: JSON.stringify({ idProcesso: '10' }) },
        { chave: '2', valor: JSON.stringify({ idProcesso: 11 }) },
        { chave: '3', valor: 'não é json' },
        { chave: '4', valor: JSON.stringify({ idProcesso: '12' }) },
      ]),
    ).toEqual(['10', '12']);
  });

  it('marca só quem continua em Enviado para Backoffice; sem confirmação apenas lista; processo aceito nunca recebe a marca', async () => {
    const setor = (await amb.entrar(await amb.criarUsuario('setor-rec', ['setorDeCadastro'])))
      .usuario;
    const back = (await amb.entrar(await amb.criarUsuario('back-rec', ['backoffice']))).usuario;
    const enviar = async (n: number) => {
      const cpf = cpfFicticio(900 + n);
      await amb.servicos.clientes.consultarCpf(setor, cpf, amb.contexto());
      return amb.servicos.processos.enviarNovoCadastro(
        setor,
        { nome: `Cliente ${n}`, cpf },
        amb.contexto(),
      );
    };
    const aberto = await enviar(1);
    const aceito = await enviar(2);
    await amb.servicos.processos.aceitar(back, aceito.idProcesso, aceito.versao, amb.contexto());

    const recuperacao = await amb.bancoDeTeste.conectar('recuperacao');
    const ids = [aberto.idProcesso, aceito.idProcesso];
    const ensaio = await marcarPublicacaoIncerta(recuperacao, ids, false);
    expect(ensaio.marcados).toEqual([aberto.idProcesso]);
    const antes = await recuperacao.query(
      'SELECT publicacao_incerta FROM processo WHERE id_processo = $1',
      [aberto.idProcesso],
    );
    expect(antes.rows[0].publicacao_incerta).toBe(false);

    const feito = await marcarPublicacaoIncerta(recuperacao, ids, true);
    expect(feito.marcados).toEqual([aberto.idProcesso]);
    const marcas = await recuperacao.query<{ id: string; marca: boolean }>(
      'SELECT id_processo::text AS id, publicacao_incerta AS marca FROM processo WHERE id_processo = ANY($1::bigint[]) ORDER BY id_processo',
      [ids],
    );
    expect(Object.fromEntries(marcas.rows.map((r) => [r.id, r.marca]))).toEqual({
      [aberto.idProcesso]: true,
      [aceito.idProcesso]: false,
    });
  });
});
