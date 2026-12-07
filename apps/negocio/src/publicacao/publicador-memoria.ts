/**
 * Tópico em memória: substitui o Kafka nos testes e na verificação de ponta a
 * ponta com `--topico-simulado`. NÃO comprova a publicação real.
 */
import { FalhaDePublicacao, type Publicador } from './publicador.ts';
import type { MotivoTecnico } from '@cadastro/contratos/servidor';

export interface MensagemPublicada {
  chave: string;
  valor: string;
}

export class PublicadorEmMemoria implements Publicador {
  readonly mensagens: MensagemPublicada[] = [];
  /** Se definido, a próxima publicação falha com este motivo. */
  falharCom: MotivoTecnico | undefined;
  /** Atraso antes de confirmar (para testar prazos). */
  atrasoMs = 0;
  /** Se verdadeiro, a publicação nunca responde. */
  semResposta = false;
  /** Executado depois de a mensagem ser aceita e antes de confirmar (para testar intercalamentos). */
  aoPublicar: (() => Promise<void>) | undefined;
  saudavel = true;
  iniciado = false;
  encerrado = false;

  iniciar(): void {
    this.iniciado = true;
  }

  async publicar(mensagem: MensagemPublicada): Promise<void> {
    if (this.semResposta) return new Promise<void>(() => {});
    if (this.atrasoMs > 0) await new Promise((r) => setTimeout(r, this.atrasoMs));
    if (this.falharCom) throw new FalhaDePublicacao(this.falharCom);
    this.mensagens.push(mensagem);
    await this.aoPublicar?.();
  }

  verificar(): Promise<boolean> {
    return Promise.resolve(this.saudavel);
  }

  encerrar(): Promise<void> {
    this.encerrado = true;
    return Promise.resolve();
  }
}
