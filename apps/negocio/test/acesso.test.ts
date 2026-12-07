/** Bloco Acesso: entrada, bloqueio, sessão, limitador e troca de senha (BR1.1 a BR1.9). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { conferirSenha, hashTemOsParametros } from '../src/acesso/senha.ts';
import {
  MINUTOS_DE_BLOQUEIO,
  MINUTOS_DE_SESSAO,
  resumirIdentificador,
} from '../src/acesso/servico.ts';
import { Vagas } from '../src/comum/vagas.ts';
import {
  ARGON2_DE_TESTE,
  criarAmbienteDeNegocio,
  type AmbienteDeNegocio,
} from './apoio/ambiente.ts';

let amb: AmbienteDeNegocio;
const MIN = 60_000;

beforeAll(async () => {
  amb = await criarAmbienteDeNegocio();
});
afterAll(async () => {
  await amb?.encerrar();
});

const consultar = async (sql: string, parametros: unknown[] = []) =>
  (await amb.banco.consultar(amb.contexto().prazo, sql, parametros)).rows;
const tentativas = async (login: string) =>
  (
    await consultar('SELECT tentativas_erradas AS t FROM usuario WHERE lower(login) = $1', [login])
  )[0]?.t;

describe('entrada', () => {
  it('abre a sessão com perfis e troca obrigatória, e o banco guarda só o resumo do identificador', async () => {
    const conta = await amb.criarUsuario('ana', ['setorDeCadastro', 'backoffice'], {
      senhaTemporaria: true,
    });
    const { token, sessao } = await amb.servicos.acesso.entrar('ana', conta.senha, amb.contexto());
    expect(sessao).toEqual({
      idUsuario: conta.idUsuario,
      perfis: ['setorDeCadastro', 'backoffice'],
      trocaDeSenhaObrigatoria: true,
    });
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const linhas = await consultar('SELECT id_sessao FROM sessao WHERE id_usuario = $1', [
      conta.idUsuario,
    ]);
    expect(linhas.map((l) => l.id_sessao)).toEqual([resumirIdentificador(token)]);
    expect(amb.registro.com('seguranca.entrada')).toHaveLength(1);
  });

  it('login inexistente e senha errada dão a mesma recusa, e o login digitado nunca é registrado', async () => {
    await amb.criarUsuario('bruno');
    const semConta = await amb.servicos.acesso
      .entrar('ninguem-aqui', 'x', amb.contexto())
      .catch((e: unknown) => e);
    const senhaErrada = await amb.servicos.acesso
      .entrar('bruno', 'errada', amb.contexto())
      .catch((e: unknown) => e);
    expect(semConta).toMatchObject({ codigo: 'CREDENCIAIS_INVALIDAS', status: 401 });
    expect(senhaErrada).toMatchObject({ codigo: 'CREDENCIAIS_INVALIDAS', status: 401 });
    expect((semConta as Error).message).toBe((senhaErrada as Error).message);
    expect(JSON.stringify(amb.registro.eventos)).not.toContain('ninguem-aqui');
    expect(await tentativas('bruno')).toBe(1);
    const controle = await consultar(
      'SELECT tentativas_erradas AS t FROM controle_de_tentativas WHERE login_informado = $1',
      ['ninguem-aqui'],
    );
    expect(controle[0]?.t).toBe(1);
  });

  it('o quinto erro bloqueia por 15 minutos, mesmo com a senha certa, sem estender o prazo', async () => {
    const conta = await amb.criarUsuario('carla');
    for (let i = 0; i < 5; i++) {
      await expect(
        amb.servicos.acesso.entrar('carla', 'errada', amb.contexto()),
      ).rejects.toMatchObject({
        codigo: 'CREDENCIAIS_INVALIDAS',
      });
    }
    expect(amb.registro.com('seguranca.bloqueio')).toHaveLength(1);
    amb.relogio.avancar(10 * MIN);
    await expect(
      amb.servicos.acesso.entrar('carla', conta.senha, amb.contexto()),
    ).rejects.toMatchObject({
      codigo: 'CREDENCIAIS_INVALIDAS',
    });
    // Seis minutos depois, o bloqueio original (15 min) já terminou: a tentativa anterior não o estendeu.
    amb.relogio.avancar((MINUTOS_DE_BLOQUEIO - 10) * MIN + 1);
    const entrada = await amb.servicos.acesso.entrar('carla', conta.senha, amb.contexto());
    expect(entrada.sessao.idUsuario).toBe(conta.idUsuario);
    expect(await tentativas('carla')).toBe(0);
  });

  it('conta desativada é recusada sem contar erro (BR1.8)', async () => {
    const conta = await amb.criarUsuario('davi', ['backoffice'], { situacao: 'desativada' });
    await expect(
      amb.servicos.acesso.entrar('davi', conta.senha, amb.contexto()),
    ).rejects.toMatchObject({
      codigo: 'CREDENCIAIS_INVALIDAS',
    });
    expect(await tentativas('davi')).toBe(0);
  });

  it('erros simultâneos são contados até o bloqueio e a senha certa que chega depois é recusada', async () => {
    const conta = await amb.criarUsuario('elisa');
    const erradas = await Promise.allSettled(
      Array.from({ length: 8 }, () =>
        amb.servicos.acesso.entrar('elisa', 'errada', amb.contexto()),
      ),
    );
    expect(erradas.every((r) => r.status === 'rejected')).toBe(true);
    expect(await tentativas('elisa')).toBe(5);
    await expect(
      amb.servicos.acesso.entrar('elisa', conta.senha, amb.contexto()),
    ).rejects.toMatchObject({
      codigo: 'CREDENCIAIS_INVALIDAS',
    });
  });

  it('entrar de novo cria identificador novo e encerra o anterior', async () => {
    const conta = await amb.criarUsuario('fabio');
    const primeira = await amb.entrar(conta);
    const segunda = await amb.servicos.acesso.entrar(
      'fabio',
      conta.senha,
      amb.contexto(),
      primeira.token,
    );
    expect(segunda.token).not.toBe(primeira.token);
    await expect(
      amb.servicos.acesso.autenticar(primeira.token, amb.contexto()),
    ).rejects.toMatchObject({
      codigo: 'SEM_SESSAO',
    });
    await expect(
      amb.servicos.acesso.autenticar(segunda.token, amb.contexto()),
    ).resolves.toBeDefined();
  });
});

describe('limitador de cálculos de senha', () => {
  it('faz exatamente um cálculo por entrada e responde SERVICO_OCUPADO ao exceder, sem contar erro', async () => {
    const lento = await criarAmbienteDeNegocio({ limitador: new Vagas(1, 0) });
    try {
      const conta = await lento.criarUsuario('gil');
      let calculos = 0;
      let liberar!: () => void;
      const porta = new Promise<void>((resolve) => (liberar = resolve));
      // Troca o conferidor para segurar o único cálculo aberto.
      const deps = (
        lento.servicos.acesso as unknown as { deps: { conferir: typeof conferirSenha } }
      ).deps;
      deps.conferir = async (hash, senha) => {
        calculos++;
        await porta;
        return conferirSenha(hash, senha);
      };
      const primeira = lento.servicos.acesso.entrar('gil', conta.senha, lento.contexto());
      await new Promise((r) => setTimeout(r, 50));
      await expect(
        lento.servicos.acesso.entrar('gil', 'x', lento.contexto()),
      ).rejects.toMatchObject({
        codigo: 'SERVICO_OCUPADO',
        status: 503,
      });
      liberar();
      await expect(primeira).resolves.toBeDefined();
      expect(calculos).toBe(1);
      expect(lento.registro.com('seguranca.limiteDeSenha')).toHaveLength(1);
      const [linha] = (
        await lento.banco.consultar(
          lento.contexto().prazo,
          'SELECT tentativas_erradas AS t FROM usuario',
        )
      ).rows;
      expect(linha?.t).toBe(0);
    } finally {
      await lento.encerrar();
    }
  });
});

describe('sessão', () => {
  it('renova o prazo a cada chamada e vence após 15 minutos sem uso (BR1.6)', async () => {
    const conta = await amb.criarUsuario('helena', ['backoffice']);
    const { token } = await amb.entrar(conta);
    amb.relogio.avancar((MINUTOS_DE_SESSAO - 1) * MIN);
    await amb.servicos.acesso.autenticar(token, amb.contexto());
    amb.relogio.avancar((MINUTOS_DE_SESSAO - 1) * MIN);
    const usuario = await amb.servicos.acesso.autenticar(token, amb.contexto());
    expect(usuario.perfis).toEqual(['backoffice']);
    amb.relogio.avancar(MINUTOS_DE_SESSAO * MIN + 1);
    await expect(amb.servicos.acesso.autenticar(token, amb.contexto())).rejects.toMatchObject({
      codigo: 'SEM_SESSAO',
    });
  });

  it('recusa identificador malformado, desconhecido e conta desativada depois da entrada (BR1.9)', async () => {
    await expect(amb.servicos.acesso.autenticar(undefined, amb.contexto())).rejects.toMatchObject({
      codigo: 'SEM_SESSAO',
    });
    await expect(
      amb.servicos.acesso.autenticar("'; DROP TABLE sessao;--", amb.contexto()),
    ).rejects.toMatchObject({
      codigo: 'SEM_SESSAO',
    });
    await expect(
      amb.servicos.acesso.autenticar('A'.repeat(43), amb.contexto()),
    ).rejects.toMatchObject({
      codigo: 'SEM_SESSAO',
    });
    const conta = await amb.criarUsuario('ivo');
    const { token } = await amb.entrar(conta);
    await (
      await amb.bancoDeTeste.conectar('carga')
    ).query(`UPDATE usuario SET situacao = 'desativada' WHERE id_usuario = $1`, [conta.idUsuario]);
    await expect(amb.servicos.acesso.autenticar(token, amb.contexto())).rejects.toMatchObject({
      codigo: 'SEM_SESSAO',
    });
  });

  it('sair encerra a sessão', async () => {
    const conta = await amb.criarUsuario('julia');
    const { token, usuario } = await amb.entrar(conta);
    await amb.servicos.acesso.sair(usuario, amb.contexto());
    await expect(amb.servicos.acesso.autenticar(token, amb.contexto())).rejects.toMatchObject({
      codigo: 'SEM_SESSAO',
    });
  });
});

describe('troca de senha', () => {
  it('senha atual errada não conta para o bloqueio e a nova senha precisa seguir a regra (BR1.4)', async () => {
    const conta = await amb.criarUsuario('kleber', ['setorDeCadastro'], { senhaTemporaria: true });
    const { usuario } = await amb.entrar(conta);
    expect(usuario.trocaDeSenhaPendente).toBe(true);
    await expect(
      amb.servicos.acesso.trocarSenha(usuario, 'errada', 'nova-senha-1', amb.contexto()),
    ).rejects.toMatchObject({ codigo: 'CAMPO_INVALIDO', campos: [{ campo: 'senhaAtual' }] });
    expect(await tentativas('kleber')).toBe(0);
    await expect(
      amb.servicos.acesso.trocarSenha(usuario, conta.senha, 'curta', amb.contexto()),
    ).rejects.toMatchObject({ codigo: 'SENHA_FORA_DA_REGRA' });
    await expect(
      amb.servicos.acesso.trocarSenha(usuario, conta.senha, conta.senha, amb.contexto()),
    ).rejects.toMatchObject({ codigo: 'SENHA_FORA_DA_REGRA' });
  });

  it('troca com sucesso, tira a marca de senha inicial e usa Argon2id com os parâmetros configurados', async () => {
    const conta = await amb.criarUsuario('lia', ['setorDeCadastro'], { senhaTemporaria: true });
    const { usuario } = await amb.entrar(conta);
    await amb.servicos.acesso.trocarSenha(usuario, conta.senha, 'outra-senha-9', amb.contexto());
    const [linha] = await consultar(
      'SELECT senha_protegida AS h, senha_temporaria AS t FROM usuario WHERE id_usuario = $1',
      [conta.idUsuario],
    );
    expect(linha?.t).toBe(false);
    expect(hashTemOsParametros(String(linha?.h), ARGON2_DE_TESTE)).toBe(true);
    await expect(
      amb.servicos.acesso.entrar('lia', conta.senha, amb.contexto()),
    ).rejects.toMatchObject({
      codigo: 'CREDENCIAIS_INVALIDAS',
    });
    const entrada = await amb.servicos.acesso.entrar('lia', 'outra-senha-9', amb.contexto());
    expect(entrada.sessao.trocaDeSenhaObrigatoria).toBe(false);
  });
});
