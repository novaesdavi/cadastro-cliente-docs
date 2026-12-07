/**
 * Carga externa de contas (NFR4.15). Cria as contas que faltam, já com a senha
 * inicial protegida por Argon2id, e nas contas existentes altera só as colunas
 * que o papel de carga pode alterar: nunca `senhaProtegida` nem `senhaTemporaria`.
 * Não registra login, senha nem hash.
 */
import { randomBytes } from 'node:crypto';
import type { Perfil } from '@cadastro/contratos';
import type pg from 'pg';
import { protegerSenha, type ParametrosArgon2 } from '../acesso/senha.ts';

export interface ContaParaCarga {
  login: string;
  nome: string;
  email: string;
  perfis: Perfil[];
  situacao: 'ativa' | 'desativada';
  /** Senha inicial em texto: só para contas novas. Se faltar, é gerada. */
  senhaInicial?: string;
}

export interface ResultadoDaCarga {
  criadas: Array<{ login: string; senhaInicial: string }>;
  atualizadas: number;
}

/** Contas fictícias para o ambiente local (NFR6.3). Nunca use em ambiente publicado. */
export const CONTAS_DE_EXEMPLO: readonly ContaParaCarga[] = [
  {
    login: 'ana.setor',
    nome: 'Ana Setor (exemplo)',
    email: 'ana.setor@exemplo.test',
    perfis: ['setorDeCadastro'],
    situacao: 'ativa',
  },
  {
    login: 'bruno.backoffice',
    nome: 'Bruno Backoffice (exemplo)',
    email: 'bruno.backoffice@exemplo.test',
    perfis: ['backoffice'],
    situacao: 'ativa',
  },
];

export function gerarSenhaInicial(): string {
  return randomBytes(12).toString('base64url');
}

export async function carregarContas(
  carga: pg.ClientBase,
  contas: readonly ContaParaCarga[],
  argon2: ParametrosArgon2,
): Promise<ResultadoDaCarga> {
  const resultado: ResultadoDaCarga = { criadas: [], atualizadas: 0 };
  for (const conta of contas) {
    const existente = await carga.query('SELECT 1 FROM usuario WHERE lower(login) = lower($1)', [
      conta.login,
    ]);
    if (existente.rowCount) {
      await carga.query(
        `UPDATE usuario SET nome = $2, email = $3, perfis = $4, situacao = $5
          WHERE lower(login) = lower($1)`,
        [conta.login, conta.nome, conta.email, conta.perfis, conta.situacao],
      );
      resultado.atualizadas++;
      continue;
    }
    const senhaInicial = conta.senhaInicial ?? gerarSenhaInicial();
    await carga.query(
      `INSERT INTO usuario (login, nome, email, perfis, situacao, senha_protegida)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        conta.login,
        conta.nome,
        conta.email,
        conta.perfis,
        conta.situacao,
        await protegerSenha(senhaInicial, argon2),
      ],
    );
    resultado.criadas.push({ login: conta.login, senhaInicial });
  }
  return resultado;
}
