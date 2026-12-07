/**
 * Ambiente completo dos testes de regras e de API: banco próprio, os cinco
 * blocos, tópico em memória, relógio substituível e registrador que coleta.
 * Só dados fictícios (NFR6.3).
 */
import type { Perfil } from '@cadastro/contratos';
import type { Campos, Registrador } from '@cadastro/contratos/servidor';
import type pg from 'pg';
import { gerarHashFixo, protegerSenha, type ParametrosArgon2 } from '../../src/acesso/senha.ts';
import { Banco } from '../../src/banco/banco.ts';
import type { Contexto, UsuarioAutenticado } from '../../src/comum/contexto.ts';
import { Prazo } from '../../src/comum/prazo.ts';
import { Vagas } from '../../src/comum/vagas.ts';
import { PublicadorEmMemoria } from '../../src/publicacao/publicador-memoria.ts';
import { montarServicos, type OpcoesDeServicos, type Servicos } from '../../src/servicos.ts';
import { criarBancoDeTeste, type BancoDeTeste } from './banco.ts';
import { criarConta } from './dados.ts';

/** Parâmetros leves só para os testes ficarem rápidos; hashes e programa usam os mesmos. */
export const ARGON2_DE_TESTE: ParametrosArgon2 = { memoriaKiB: 1024, iteracoes: 1, paralelismo: 1 };

export class RelogioDeTeste {
  private instante: number;

  constructor(inicio = '2026-03-10T12:00:00.000Z') {
    this.instante = new Date(inicio).getTime();
  }

  readonly agora = (): Date => new Date(this.instante);

  avancar(ms: number): void {
    this.instante += ms;
  }
}

export interface EventoRegistrado {
  nivel: 'info' | 'aviso' | 'erro';
  evento: string;
  campos: Campos;
}

export class RegistradorColetor implements Registrador {
  readonly eventos: EventoRegistrado[] = [];
  info = (evento: string, campos: Campos = {}) =>
    void this.eventos.push({ nivel: 'info', evento, campos });
  aviso = (evento: string, campos: Campos = {}) =>
    void this.eventos.push({ nivel: 'aviso', evento, campos });
  erro = (evento: string, campos: Campos = {}) =>
    void this.eventos.push({ nivel: 'erro', evento, campos });

  com(evento: string): EventoRegistrado[] {
    return this.eventos.filter((e) => e.evento === evento);
  }
}

export interface ContaCriada {
  idUsuario: string;
  login: string;
  senha: string;
}

export interface AmbienteDeNegocio {
  banco: Banco;
  bancoDeTeste: BancoDeTeste;
  servicos: Servicos;
  publicador: PublicadorEmMemoria;
  relogio: RelogioDeTeste;
  registro: RegistradorColetor;
  carga: pg.Client;
  contexto(limiteMs?: number): Contexto;
  criarUsuario(
    login: string,
    perfis?: Perfil[],
    opcoes?: { senha?: string; senhaTemporaria?: boolean; situacao?: 'ativa' | 'desativada' },
  ): Promise<ContaCriada>;
  /** Entra e devolve o token e o usuário autenticado. */
  entrar(conta: ContaCriada): Promise<{ token: string; usuario: UsuarioAutenticado }>;
  encerrar(): Promise<void>;
}

export async function criarAmbienteDeNegocio(
  extras: Partial<Pick<OpcoesDeServicos, 'publicacao' | 'aposConferenciasDoAceite'>> & {
    limitador?: Vagas;
  } = {},
): Promise<AmbienteDeNegocio> {
  const bancoDeTeste = await criarBancoDeTeste();
  const banco = Banco.criar(bancoDeTeste.config('aplicacao'));
  const carga = await bancoDeTeste.conectar('carga');
  const relogio = new RelogioDeTeste();
  const registro = new RegistradorColetor();
  const publicador = new PublicadorEmMemoria();
  const hashFixo = await gerarHashFixo(ARGON2_DE_TESTE);
  const servicos = montarServicos({
    banco,
    publicador,
    relogio: relogio.agora,
    acesso: {
      argon2: ARGON2_DE_TESTE,
      hashFixo,
      limitador: extras.limitador ?? new Vagas(2, 20),
      esperaDoLimitadorMs: 2_000,
    },
    ...(extras.publicacao ? { publicacao: extras.publicacao } : {}),
    ...(extras.aposConferenciasDoAceite
      ? { aposConferenciasDoAceite: extras.aposConferenciasDoAceite }
      : {}),
  });

  const contexto = (limiteMs = 10_000): Contexto => ({ prazo: new Prazo(limiteMs), registro });

  const ambiente: AmbienteDeNegocio = {
    banco,
    bancoDeTeste,
    servicos,
    publicador,
    relogio,
    registro,
    carga,
    contexto,
    async criarUsuario(login, perfis = ['setorDeCadastro'], opcoes = {}) {
      const senha = opcoes.senha ?? `senha-de-${login}`;
      const idUsuario = await criarConta(carga, {
        login,
        perfis,
        situacao: opcoes.situacao ?? 'ativa',
        senhaProtegida: await protegerSenha(senha, ARGON2_DE_TESTE),
      });
      // A coluna nasce verdadeira (senha inicial); os testes usam senha já trocada por padrão.
      await (
        await bancoDeTeste.conectar('admin')
      ).query('UPDATE usuario SET senha_temporaria = $2 WHERE id_usuario = $1', [
        idUsuario,
        opcoes.senhaTemporaria ?? false,
      ]);
      return { idUsuario, login, senha };
    },
    async entrar(conta) {
      const { token } = await servicos.acesso.entrar(conta.login, conta.senha, contexto());
      const usuario = await servicos.acesso.autenticar(token, contexto());
      return { token, usuario };
    },
    async encerrar() {
      await banco.encerrar();
      await publicador.encerrar();
      await bancoDeTeste.encerrar();
    },
  };
  return ambiente;
}
