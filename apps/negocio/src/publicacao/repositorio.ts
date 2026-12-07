/** Dados do bloco Publicacao: tentativas de publicação. */
import type { MotivoTecnico } from '@cadastro/contratos/servidor';
import type { Executor } from '../banco/banco.ts';

export async function inserirTentativa(
  db: Executor,
  tentativa: {
    idProcesso: string;
    resultado: 'confirmada' | 'naoConfirmada';
    /** Só um código de motivo, sem CPF nem outros dados do cliente. */
    erro?: MotivoTecnico | undefined;
    tentadaEm: Date;
  },
): Promise<void> {
  await db.consultar(
    'INSERT INTO tentativa_publicacao (id_processo, resultado, erro, tentada_em) VALUES ($1, $2, $3, $4)',
    [tentativa.idProcesso, tentativa.resultado, tentativa.erro ?? null, tentativa.tentadaEm],
  );
}
