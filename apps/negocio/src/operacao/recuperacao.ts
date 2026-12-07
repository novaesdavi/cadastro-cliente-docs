/**
 * Recuperação, passo 5 do roteiro de restauração (reliability-design.md): marca
 * `publicacaoIncerta` só nos processos que continuam em Enviado para Backoffice
 * e aparecem no tópico. A condição de status vai no próprio comando (NFR8.4),
 * então um processo aceito nunca recebe a marca.
 */
import type pg from 'pg';
import type { MensagemLida } from './topico.ts';

/** Extrai os `idProcesso` das mensagens C2; mensagens fora do formato são ignoradas. */
export function idsDeProcessoNoTopico(mensagens: readonly MensagemLida[]): string[] {
  const ids = new Set<string>();
  for (const { valor } of mensagens) {
    try {
      const id = (JSON.parse(valor) as { idProcesso?: unknown }).idProcesso;
      if (typeof id === 'string' && /^[0-9]{1,19}$/.test(id)) ids.add(id);
    } catch {
      // Mensagem que não é JSON não pertence ao contrato.
    }
  }
  return [...ids];
}

export interface ResultadoDaRecuperacao {
  noTopico: string[];
  /** Os que continuam em Enviado para Backoffice e receberam (ou receberiam) a marca. */
  marcados: string[];
}

export async function marcarPublicacaoIncerta(
  recuperacao: pg.ClientBase,
  idsNoTopico: readonly string[],
  confirmar: boolean,
): Promise<ResultadoDaRecuperacao> {
  const candidatos = await recuperacao.query<{ id: string }>(
    `SELECT id_processo::text AS id FROM processo
      WHERE id_processo = ANY($1::bigint[]) AND status = 'enviadoParaBackoffice'
      ORDER BY id_processo`,
    [idsNoTopico],
  );
  const marcados = candidatos.rows.map((r) => r.id);
  if (confirmar && marcados.length > 0) {
    const gravados = await recuperacao.query<{ id: string }>(
      `UPDATE processo SET publicacao_incerta = true
        WHERE id_processo = ANY($1::bigint[]) AND status = 'enviadoParaBackoffice'
        RETURNING id_processo::text AS id`,
      [marcados],
    );
    return { noTopico: [...idsNoTopico], marcados: gravados.rows.map((r) => r.id).sort() };
  }
  return { noTopico: [...idsNoTopico], marcados };
}
