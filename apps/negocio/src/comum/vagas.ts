/**
 * Limite de trabalhos simultâneos com fila e espera máxima. Usado no cálculo de
 * senha (2 ao mesmo tempo, fila de 20, 2 s) e na publicação (5 ao mesmo tempo).
 */
export type Liberar = () => void;

export class Vagas {
  private emUso = 0;
  private readonly fila: Array<(liberar: Liberar) => void> = [];
  private readonly concorrencia: number;
  private readonly tamanhoDaFila: number;

  constructor(concorrencia: number, tamanhoDaFila = Number.POSITIVE_INFINITY) {
    this.concorrencia = concorrencia;
    this.tamanhoDaFila = tamanhoDaFila;
  }

  get ocupadas(): number {
    return this.emUso;
  }

  get aguardando(): number {
    return this.fila.length;
  }

  /** Devolve a função que libera a vaga, ou undefined se não houver vaga no prazo. */
  adquirir(esperaMs: number): Promise<Liberar | undefined> {
    if (this.emUso < this.concorrencia) {
      this.emUso++;
      return Promise.resolve(this.criarLiberacao());
    }
    if (this.fila.length >= this.tamanhoDaFila || esperaMs <= 0) return Promise.resolve(undefined);
    return new Promise((resolve) => {
      const entregar = (liberar: Liberar) => {
        clearTimeout(temporizador);
        resolve(liberar);
      };
      const temporizador = setTimeout(() => {
        const posicao = this.fila.indexOf(entregar);
        if (posicao >= 0) this.fila.splice(posicao, 1);
        resolve(undefined);
      }, esperaMs);
      this.fila.push(entregar);
    });
  }

  private criarLiberacao(): Liberar {
    let liberada = false;
    return () => {
      if (liberada) return;
      liberada = true;
      const proximo = this.fila.shift();
      if (proximo) proximo(this.criarLiberacao());
      else this.emUso--;
    };
  }
}
