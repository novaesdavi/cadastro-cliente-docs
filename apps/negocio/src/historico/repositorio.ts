/** Dados do bloco Historico: só acrescenta (NFR5.1). */
import type { Executor } from '../banco/banco.ts';

export type TipoDeRegistro =
  'statusDoCliente' | 'statusDoProcesso' | 'campoProposto' | 'campoAtual';

export interface NovoRegistro {
  idCliente: string;
  cpfDoCliente: string;
  idProcesso: string;
  tipoRegistro: TipoDeRegistro;
  campo: string;
  valorAntes?: string | undefined;
  valorDepois?: string | undefined;
  idUsuario: string;
  dataHora: Date;
}

const COLUNAS = 9;

/** Todos os registros de uma mudança entram em uma única inserção. */
export async function inserirRegistros(db: Executor, registros: NovoRegistro[]): Promise<void> {
  if (registros.length === 0) return;
  const linhas = registros.map(
    (_, i) =>
      `(${Array.from({ length: COLUNAS }, (_, j) => `$${i * COLUNAS + j + 1}`).join(', ')})`,
  );
  await db.consultar(
    `INSERT INTO registro_historico
       (id_cliente, cpf_do_cliente, id_processo, tipo_registro, campo, valor_antes, valor_depois,
        id_usuario, data_hora)
     VALUES ${linhas.join(', ')}`,
    registros.flatMap((r) => [
      r.idCliente,
      r.cpfDoCliente,
      r.idProcesso,
      r.tipoRegistro,
      r.campo,
      r.valorAntes ?? null,
      r.valorDepois ?? null,
      r.idUsuario,
      r.dataHora,
    ]),
  );
}
