/**
 * Prazo de um pedido (reliability-design.md): conferido antes de cada comando e
 * antes do COMMIT. Nenhuma etapa nova começa com o prazo vencido.
 */
import { ErroDeNegocio } from './erros.ts';

export type RelogioMonotonico = () => number;

export class PrazoVencido extends ErroDeNegocio {
  constructor() {
    super('SERVICO_INDISPONIVEL');
    this.name = 'PrazoVencido';
  }
}

export class Prazo {
  private readonly inicio: number;
  private readonly limiteMs: number;
  private readonly relogio: RelogioMonotonico;

  constructor(limiteMs: number, relogio: RelogioMonotonico = () => performance.now()) {
    this.limiteMs = limiteMs;
    this.relogio = relogio;
    this.inicio = relogio();
  }

  decorridoMs(): number {
    return this.relogio() - this.inicio;
  }

  restanteMs(): number {
    return Math.max(0, this.limiteMs - this.decorridoMs());
  }

  vencido(): boolean {
    return this.restanteMs() <= 0;
  }

  exigir(): void {
    if (this.vencido()) throw new PrazoVencido();
  }
}
