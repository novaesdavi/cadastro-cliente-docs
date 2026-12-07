/**
 * Limpeza de hora em hora, em lotes pequenos (scalability-design.md). A falha é
 * registrada e não afeta os pedidos.
 */
import { descreverErro, type Registrador } from '@cadastro/contratos/servidor';
import * as acesso from '../acesso/repositorio.ts';
import { MINUTOS_DE_SESSAO } from '../acesso/servico.ts';
import type { Banco, Executor } from '../banco/banco.ts';
import { Prazo } from '../comum/prazo.ts';

export const INTERVALO_DA_LIMPEZA_MS = 60 * 60_000;
export const TAMANHO_DO_LOTE = 500;
const UM_DIA_MS = 24 * 60 * 60_000;

export interface DependenciasDaLimpeza {
  banco: Banco;
  relogio: () => Date;
  registro: Registrador;
  lote?: number;
}

export async function limpar(deps: DependenciasDaLimpeza): Promise<{
  sessoes: number;
  controles: number;
}> {
  const lote = deps.lote ?? TAMANHO_DO_LOTE;
  const agora = deps.relogio();
  const haUmDia = new Date(agora.getTime() - UM_DIA_MS);
  const paradaHaUmDia = new Date(haUmDia.getTime() - MINUTOS_DE_SESSAO * 60_000);

  // Cada lote é uma transação curta, com prazo próprio.
  const emLotes = async (apagar: (db: Executor) => Promise<number>) => {
    let total = 0;
    let apagadas: number;
    do {
      apagadas = await deps.banco.transacao(new Prazo(5_000), apagar);
      total += apagadas;
    } while (apagadas === lote);
    return total;
  };

  const sessoes = await emLotes((db) =>
    acesso.apagarSessoesAntigas(db, haUmDia, paradaHaUmDia, lote),
  );
  const controles = await emLotes((db) => acesso.apagarControlesAntigos(db, agora, haUmDia, lote));
  deps.registro.info('limpeza.fim', { contagem: sessoes + controles });
  return { sessoes, controles };
}

/** Agenda a limpeza e devolve a função que a cancela. */
export function agendarLimpeza(
  deps: DependenciasDaLimpeza,
  intervaloMs = INTERVALO_DA_LIMPEZA_MS,
): () => void {
  const temporizador = setInterval(() => {
    limpar(deps).catch((erro: unknown) => {
      const doBanco = erro as { codigoBanco?: string };
      deps.registro.erro('limpeza.falhou', {
        codigoBanco: doBanco.codigoBanco,
        tipoErro: descreverErro(erro).tipoErro,
      });
    });
  }, intervaloMs);
  temporizador.unref();
  return () => clearInterval(temporizador);
}
