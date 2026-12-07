/**
 * Bloco Acesso: entrada com bloqueio, sessão e troca de senha (BR1.1 a BR1.9),
 * pelo fluxo de security-design.md. O login digitado nunca é registrado.
 */
import { createHash, randomBytes } from 'node:crypto';
import type { SessaoAberta } from '@cadastro/contratos';
import type { Banco } from '../banco/banco.ts';
import type { Contexto, UsuarioAutenticado } from '../comum/contexto.ts';
import { ErroDeNegocio, campoInvalido } from '../comum/erros.ts';
import { Vagas, type Liberar } from '../comum/vagas.ts';
import * as repositorio from './repositorio.ts';
import { conferirSenha, protegerSenha, type ParametrosArgon2 } from './senha.ts';

export const MINUTOS_DE_SESSAO = 15;
export const MINUTOS_DE_BLOQUEIO = 15;
export const ERROS_PARA_BLOQUEAR = 5;
export const TAMANHO_MINIMO_DA_SENHA = 8;

const minutos = (n: number) => n * 60_000;

/** O banco guarda só o SHA-256 do identificador que vai no cookie. */
export function resumirIdentificador(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export interface DependenciasDeAcesso {
  banco: Banco;
  relogio: () => Date;
  argon2: ParametrosArgon2;
  hashFixo: string;
  limitador: Vagas;
  esperaDoLimitadorMs: number;
  /** Substituível nos testes para contar os cálculos. */
  conferir?: typeof conferirSenha;
}

export interface Entrada {
  token: string;
  sessao: SessaoAberta;
}

type Decisao =
  | { tipo: 'sucesso'; entrada: Entrada }
  | { tipo: 'recusa'; idUsuario: string | undefined; bloqueou: boolean };

interface Leitura {
  /** O cálculo foi feito contra o hash da conta (e não contra o resultado fixo). */
  usouAConta: boolean;
  viuBloqueio: boolean;
  hashUsado: string;
  confere: boolean;
}

export class ServicoDeAcesso {
  private readonly deps: DependenciasDeAcesso;

  constructor(deps: DependenciasDeAcesso) {
    this.deps = deps;
  }

  private async obterVaga(contexto: Contexto): Promise<Liberar> {
    const liberar = await this.deps.limitador.adquirir(this.deps.esperaDoLimitadorMs);
    if (!liberar) {
      contexto.registro.aviso('seguranca.limiteDeSenha', { codigoErro: 'SERVICO_OCUPADO' });
      throw new ErroDeNegocio('SERVICO_OCUPADO');
    }
    return liberar;
  }

  async entrar(
    loginDigitado: string,
    senha: string,
    contexto: Contexto,
    tokenAnterior?: string,
  ): Promise<Entrada> {
    const login = loginDigitado.trim();
    const leitura = await this.lerECalcular(login, senha, contexto);
    const decisao = await this.deps.banco.transacao(
      contexto.prazo,
      async (tx): Promise<Decisao> => {
        const agora = this.deps.relogio();
        const conta = await repositorio.buscarContaPorLogin(tx, login, { travar: true });
        const chave = login.toLowerCase();
        const controle = conta ?? (await repositorio.travarControle(tx, chave, agora));
        const recusa = (bloqueou = false): Decisao => ({
          tipo: 'recusa',
          idUsuario: conta?.idUsuario,
          bloqueou,
        });

        // Bloqueado (visto antes do cálculo ou agora): não conta e não estende o prazo.
        if (controle.bloqueadoAte && controle.bloqueadoAte > agora) return recusa();
        if (leitura.viuBloqueio) return recusa();
        // Conta desativada ou que mudou durante o cálculo: recusa sem contar erro.
        if (conta) {
          if (conta.situacao !== 'ativa') return recusa();
          if (!leitura.usouAConta || conta.senhaProtegida !== leitura.hashUsado) return recusa();
        }

        if (!conta || !leitura.confere) {
          // Bloqueio já vencido recomeça a contagem.
          const anteriores = controle.bloqueadoAte ? 0 : controle.tentativasErradas;
          const tentativasErradas = anteriores + 1;
          const bloqueou = tentativasErradas >= ERROS_PARA_BLOQUEAR;
          const novo = {
            tentativasErradas,
            bloqueadoAte: bloqueou
              ? new Date(agora.getTime() + minutos(MINUTOS_DE_BLOQUEIO))
              : null,
          };
          if (conta) await repositorio.gravarTentativasDaConta(tx, conta.idUsuario, novo);
          else await repositorio.gravarControle(tx, chave, novo, agora);
          return recusa(bloqueou);
        }

        await repositorio.gravarTentativasDaConta(tx, conta.idUsuario, {
          tentativasErradas: 0,
          bloqueadoAte: null,
        });
        // Sempre um identificador novo; o que veio no pedido é encerrado.
        if (tokenAnterior) {
          await repositorio.encerrarSessao(tx, resumirIdentificador(tokenAnterior), agora);
        }
        const token = randomBytes(32).toString('base64url');
        await repositorio.criarSessao(tx, resumirIdentificador(token), conta.idUsuario, agora);
        return {
          tipo: 'sucesso',
          entrada: {
            token,
            sessao: {
              idUsuario: conta.idUsuario,
              perfis: conta.perfis,
              trocaDeSenhaObrigatoria: conta.senhaTemporaria,
            },
          },
        };
      },
    );

    // A transação precisa ser confirmada mesmo na recusa, para o erro contar.
    if (decisao.tipo === 'recusa') {
      contexto.registro.aviso('seguranca.recusa', { idUsuario: decisao.idUsuario });
      if (decisao.bloqueou) {
        contexto.registro.aviso('seguranca.bloqueio', { idUsuario: decisao.idUsuario });
      }
      throw new ErroDeNegocio('CREDENCIAIS_INVALIDAS');
    }
    contexto.registro.info('seguranca.entrada', { idUsuario: decisao.entrada.sessao.idUsuario });
    return decisao.entrada;
  }

  /** Passos 1 a 3: vaga, leitura sem decidir e exatamente um cálculo, sem transação aberta. */
  private async lerECalcular(login: string, senha: string, contexto: Contexto): Promise<Leitura> {
    const liberar = await this.obterVaga(contexto);
    try {
      const { banco, relogio, hashFixo } = this.deps;
      const leitor = {
        consultar: <R extends Record<string, unknown>>(sql: string, parametros?: unknown[]) =>
          banco.consultar<R>(contexto.prazo, sql, parametros),
      };
      const conta = await repositorio.buscarContaPorLogin(leitor, login);
      const controle = conta ?? (await repositorio.buscarControle(leitor, login.toLowerCase()));
      const viuBloqueio = Boolean(controle?.bloqueadoAte && controle.bloqueadoAte > relogio());
      const usouAConta = Boolean(conta && conta.situacao === 'ativa' && !viuBloqueio);
      const hashUsado = usouAConta ? conta!.senhaProtegida : hashFixo;
      const confere = await (this.deps.conferir ?? conferirSenha)(hashUsado, senha);
      return { usouAConta, viuBloqueio, hashUsado, confere: usouAConta && confere };
    } finally {
      liberar();
    }
  }

  /**
   * Confere a sessão e, por padrão, renova o prazo em um único UPDATE condicional
   * (BR1.3, BR1.6). Com `renovar: false` (leitura da sessão atual, BR1.10) só lê.
   */
  async autenticar(
    token: string | undefined,
    contexto: Contexto,
    opcoes: { renovar?: boolean } = {},
  ): Promise<UsuarioAutenticado> {
    if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new ErroDeNegocio('SEM_SESSAO');
    const idSessao = resumirIdentificador(token);
    const agora = this.deps.relogio();
    const limite = new Date(agora.getTime() - minutos(MINUTOS_DE_SESSAO));
    const renovar = opcoes.renovar ?? true;
    const { rows } = renovar
      ? await this.deps.banco.consultar<repositorio.SessaoRenovada>(
          contexto.prazo,
          repositorio.SQL_RENOVAR_SESSAO,
          [idSessao, agora, limite],
        )
      : await this.deps.banco.consultar<repositorio.SessaoRenovada>(
          contexto.prazo,
          repositorio.SQL_LER_SESSAO,
          [idSessao, limite],
        );
    const sessao = rows[0];
    if (!sessao) throw new ErroDeNegocio('SEM_SESSAO');
    return {
      idSessao,
      idUsuario: sessao.idUsuario,
      perfis: sessao.perfis,
      trocaDeSenhaPendente: sessao.senhaTemporaria,
      ...(sessao.nome === undefined ? {} : { nome: sessao.nome }),
    };
  }

  async sair(usuario: UsuarioAutenticado, contexto: Contexto): Promise<void> {
    await this.deps.banco.transacao(contexto.prazo, (tx) =>
      repositorio.encerrarSessao(tx, usuario.idSessao, this.deps.relogio()),
    );
  }

  /** Senha atual errada não conta para o bloqueio (BR1.4). Usa o mesmo limitador. */
  async trocarSenha(
    usuario: UsuarioAutenticado,
    senhaAtual: string,
    novaSenha: string,
    contexto: Contexto,
  ): Promise<void> {
    const senhaAtualErrada = () => campoInvalido('senhaAtual', 'A senha atual não confere.');
    const liberar = await this.obterVaga(contexto);
    let hashAnterior: string;
    let hashNovo: string;
    try {
      const conta = await repositorio.buscarContaPorId(
        {
          consultar: <R extends Record<string, unknown>>(sql: string, parametros?: unknown[]) =>
            this.deps.banco.consultar<R>(contexto.prazo, sql, parametros),
        },
        usuario.idUsuario,
      );
      if (!conta) throw new ErroDeNegocio('SEM_SESSAO');
      hashAnterior = conta.senhaProtegida;
      if (!(await (this.deps.conferir ?? conferirSenha)(hashAnterior, senhaAtual))) {
        throw senhaAtualErrada();
      }
      if ([...novaSenha].length < TAMANHO_MINIMO_DA_SENHA || novaSenha === senhaAtual) {
        throw new ErroDeNegocio('SENHA_FORA_DA_REGRA');
      }
      hashNovo = await protegerSenha(novaSenha, this.deps.argon2);
    } finally {
      liberar();
    }
    await this.deps.banco.transacao(contexto.prazo, async (tx) => {
      if (!(await repositorio.gravarNovaSenha(tx, usuario.idUsuario, hashAnterior, hashNovo))) {
        throw senhaAtualErrada();
      }
    });
  }
}
