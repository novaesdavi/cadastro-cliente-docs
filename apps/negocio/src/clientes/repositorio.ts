/** Dados do bloco Clientes: cliente e consultas de CPF feitas na sessão. */
import type { DadosDoCliente, StatusDoCliente } from '@cadastro/contratos';
import type { Executor } from '../banco/banco.ts';

export interface ResumoDoCliente {
  idCliente: string;
  status: StatusDoCliente;
}

export interface ClienteGravado extends ResumoDoCliente {
  cpf: string;
  dados: Record<string, string | null>;
  versao: number;
}

export async function registrarConsulta(
  db: Executor,
  idSessao: string,
  cpf: string,
  agora: Date,
): Promise<void> {
  await db.consultar(
    `INSERT INTO consulta_realizada (id_sessao, cpf, consultado_em) VALUES ($1, $2, $3)
     ON CONFLICT (id_sessao, cpf) DO UPDATE SET consultado_em = EXCLUDED.consultado_em`,
    [idSessao, cpf, agora],
  );
}

export async function consultaFoiFeita(
  db: Executor,
  idSessao: string,
  cpf: string,
): Promise<boolean> {
  const { rowCount } = await db.consultar(
    'SELECT 1 FROM consulta_realizada WHERE id_sessao = $1 AND cpf = $2',
    [idSessao, cpf],
  );
  return rowCount === 1;
}

export async function buscarPorCpf(
  db: Executor,
  cpf: string,
): Promise<ResumoDoCliente | undefined> {
  const { rows } = await db.consultar<ResumoDoCliente>(
    'SELECT id_cliente AS "idCliente", status FROM cliente WHERE cpf = $1',
    [cpf],
  );
  return rows[0];
}

/** O cliente Novo nasce só com o CPF: os dados atuais ficam vazios até o aceite. */
export async function inserirClienteNovo(
  db: Executor,
  idCliente: string,
  cpf: string,
): Promise<void> {
  await db.consultar(`INSERT INTO cliente (id_cliente, cpf, status) VALUES ($1, $2, 'novo')`, [
    idCliente,
    cpf,
  ]);
}

export async function buscarParaAtualizar(
  db: Executor,
  idCliente: string,
): Promise<ClienteGravado | undefined> {
  const { rows } = await db.consultar(
    `SELECT id_cliente AS "idCliente", cpf, status, versao, nome, email, telefone,
            to_char(data_nascimento, 'YYYY-MM-DD') AS "dataNascimento",
            cep, logradouro, numero, complemento, bairro, cidade, uf
       FROM cliente WHERE id_cliente = $1 FOR UPDATE`,
    [idCliente],
  );
  const linha = rows[0];
  if (!linha) return undefined;
  const { idCliente: id, cpf, status, versao, ...dados } = linha;
  return { idCliente: id, cpf: cpf, status, versao, dados: { ...dados, cpf } };
}

/** Aceite: o cliente fica Ativo e os dados propostos passam a ser os atuais (BR5.1). */
export async function ativarComDados(
  db: Executor,
  idCliente: string,
  dados: DadosDoCliente,
): Promise<void> {
  const e = dados.endereco ?? {};
  await db.consultar(
    `UPDATE cliente SET status = 'ativo', nome = $2, email = $3, telefone = $4,
            data_nascimento = $5, cep = $6, logradouro = $7, numero = $8, complemento = $9,
            bairro = $10, cidade = $11, uf = $12, versao = versao + 1
      WHERE id_cliente = $1`,
    [
      idCliente,
      dados.nome,
      dados.email ?? null,
      dados.telefone ?? null,
      dados.dataNascimento ?? null,
      e.cep ?? null,
      e.logradouro ?? null,
      e.numero ?? null,
      e.complemento ?? null,
      e.bairro ?? null,
      e.cidade ?? null,
      e.uf ?? null,
    ],
  );
}
