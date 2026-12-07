/**
 * Preparo do banco (rotina de operação): cria os cinco papéis de
 * security-design.md e o esquema da aplicação. Roda com a credencial de
 * administrador, uma vez, antes das migrações. Não registra senhas.
 */
import pg from 'pg';

export const PAPEIS = {
  migracao: 'cadastro_migracao',
  aplicacao: 'cadastro_aplicacao',
  carga: 'cadastro_carga',
  recuperacao: 'cadastro_recuperacao',
  /** Só redefine senha inicial, após restauração (reliability-design.md, passo 6). */
  redefinicao: 'cadastro_redefinicao',
} as const;

export type NomeDePapel = keyof typeof PAPEIS;
export type SenhasDosPapeis = Record<NomeDePapel, string>;

export const ESQUEMA = 'cadastro';

/** Cria os papéis que faltam e define a senha de cada um. Os papéis valem no servidor inteiro. */
export async function garantirPapeis(admin: pg.ClientBase, senhas: SenhasDosPapeis): Promise<void> {
  for (const [nome, papel] of Object.entries(PAPEIS) as Array<[NomeDePapel, string]>) {
    const senha = senhas[nome];
    if (!senha) throw new Error(`Falta a senha do papel ${papel}.`);
    const existe = await admin.query('SELECT 1 FROM pg_roles WHERE rolname = $1', [papel]);
    const comando = existe.rowCount ? 'ALTER' : 'CREATE';
    // Comandos de papel não aceitam parâmetros: o nome é fixo e a senha é escapada.
    await admin.query(
      `${comando} ROLE ${pg.escapeIdentifier(papel)} LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD ${pg.escapeLiteral(senha)}`,
    );
  }
  // O administrador de um banco gerenciado não é superusuário: precisa ser membro
  // do papel de Migração para criar o esquema em nome dele.
  await admin.query(`GRANT ${pg.escapeIdentifier(PAPEIS.migracao)} TO CURRENT_USER`);
}

/** Cria o esquema e as permissões do banco atual (não as das tabelas, que vêm nas migrações). */
export async function prepararEsquema(admin: pg.ClientBase): Promise<void> {
  const { rows } = await admin.query<{ nome: string }>('SELECT current_database() AS nome');
  const banco = pg.escapeIdentifier(rows[0]!.nome);
  const todos = Object.values(PAPEIS)
    .map((p) => pg.escapeIdentifier(p))
    .join(', ');

  await admin.query(`REVOKE ALL ON DATABASE ${banco} FROM PUBLIC`);
  await admin.query(`GRANT CONNECT ON DATABASE ${banco} TO ${todos}`);
  await admin.query('REVOKE ALL ON SCHEMA public FROM PUBLIC');
  await admin.query(
    `CREATE SCHEMA IF NOT EXISTS ${ESQUEMA} AUTHORIZATION ${pg.escapeIdentifier(PAPEIS.migracao)}`,
  );
  await admin.query(`GRANT USAGE ON SCHEMA ${ESQUEMA} TO ${todos}`);
  for (const papel of Object.values(PAPEIS)) {
    await admin.query(
      `ALTER ROLE ${pg.escapeIdentifier(papel)} IN DATABASE ${banco} SET search_path = ${ESQUEMA}`,
    );
  }
}
