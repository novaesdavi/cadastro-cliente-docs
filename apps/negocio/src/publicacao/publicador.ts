/**
 * Interface do tópico. Só o bloco Publicacao a conhece; nos testes ela é
 * substituída por um tópico em memória.
 */
import type { MotivoTecnico } from '@cadastro/contratos/servidor';

export class FalhaDePublicacao extends Error {
  readonly motivo: MotivoTecnico;

  constructor(motivo: MotivoTecnico) {
    super(`Publicação não confirmada: ${motivo}`);
    this.name = 'FalhaDePublicacao';
    this.motivo = motivo;
  }
}

export interface Publicador {
  /** Começa a conectar em segundo plano; o programa atende mesmo sem o tópico. */
  iniciar(): void;
  /** Resolve só com a confirmação de todas as réplicas sincronizadas. */
  publicar(mensagem: { chave: string; valor: string }, prazoMs: number): Promise<void>;
  /** O tópico responde aos pedidos de metadados? */
  verificar(prazoMs: number): Promise<boolean>;
  encerrar(): Promise<void>;
}
