/** Dados fictícios dos testes (NFR6.3). */
import { completarCpf, type Perfil } from '@cadastro/contratos';
import type pg from 'pg';

export function cpfFicticio(sequencia: number): string {
  return completarCpf(String(100_000_000 + sequencia));
}

export interface ContaDeTeste {
  login: string;
  nome?: string;
  perfis?: Perfil[];
  situacao?: 'ativa' | 'desativada';
  senhaProtegida?: string;
}

/** Cria a conta pelo papel de carga externa, como em produção. Devolve o idUsuario. */
export async function criarConta(carga: pg.Client, conta: ContaDeTeste): Promise<string> {
  const { rows } = await carga.query<{ id: string }>(
    `INSERT INTO usuario (login, nome, email, perfis, situacao, senha_protegida)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id_usuario AS id`,
    [
      conta.login,
      conta.nome ?? `Pessoa ${conta.login}`,
      `${conta.login}@exemplo.test`,
      conta.perfis ?? ['setorDeCadastro'],
      conta.situacao ?? 'ativa',
      conta.senhaProtegida ?? 'sem-hash',
    ],
  );
  return rows[0]!.id;
}
