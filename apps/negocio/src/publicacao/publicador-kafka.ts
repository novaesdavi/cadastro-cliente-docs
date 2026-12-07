/**
 * Publicador real, com @confluentinc/kafka-javascript. Produtor idempotente,
 * `acks=all`, prazo de entrega de 9 s (abaixo dos 10 s controlados por
 * Publicacao), sem criação automática de tópicos e com no máximo 5 pedidos em
 * andamento. O programa atende mesmo sem o tópico: a conexão é feita em
 * segundo plano e refeita enquanto falhar (reliability-design.md).
 *
 * Esta classe nunca registra nem repassa a mensagem original dos erros da
 * biblioteca: só o motivo técnico de um conjunto fechado (NFR4.10).
 */
import { KafkaJS } from '@confluentinc/kafka-javascript';
import type { MotivoTecnico } from '@cadastro/contratos/servidor';
import type { ConfiguracaoDoTopico } from '../config.ts';
import { opcoesDeConexao, type GeradorDeToken } from './conexao-kafka.ts';
import { FalhaDePublicacao, type Publicador } from './publicador.ts';

const ESPERA_PARA_RECONECTAR_MS = 5_000;
const VALIDADE_DA_VERIFICACAO_MS = 30_000;

/** Converte um erro da biblioteca no motivo técnico do conjunto fechado. */
export function motivoDoErro(erro: unknown): MotivoTecnico {
  if (erro instanceof FalhaDePublicacao) return erro.motivo;
  const nome = erro instanceof Error ? erro.name : '';
  const codigo = (erro as { code?: unknown } | null)?.code;
  if (/SASL|Authentication|Authorization/i.test(nome)) return 'autenticacao';
  if (/Timeout/i.test(nome)) return 'semResposta';
  if (/Connection|Broker|Network/i.test(nome)) return 'semConexao';
  if (/Protocol|Topic|NotEnough|Unknown/i.test(nome)) return 'recusada';
  if (typeof codigo === 'number') {
    // Códigos do librdkafka: -185 (tempo), -195 e -196 (rede), 33 e 34 (autorização).
    if (codigo === -185 || codigo === -192) return 'semResposta';
    if (codigo === -195 || codigo === -196 || codigo === -187) return 'semConexao';
    if (codigo === 33 || codigo === 34 || codigo === 58) return 'autenticacao';
    return 'recusada';
  }
  return 'outro';
}

export class PublicadorKafka implements Publicador {
  private readonly config: ConfiguracaoDoTopico;
  private readonly kafka: KafkaJS.Kafka;
  private produtor: KafkaJS.Producer | undefined;
  private administrador: KafkaJS.Admin | undefined;
  private conectado = false;
  private encerrado = false;
  private temporizador: NodeJS.Timeout | undefined;
  private ultimaVerificacao: { em: number; ok: boolean } | undefined;

  constructor(config: ConfiguracaoDoTopico, gerarToken?: GeradorDeToken) {
    this.config = config;
    const { brokers, clientId, ssl, sasl } = opcoesDeConexao(
      config,
      'cadastro-negocio',
      gerarToken,
    ) as {
      brokers: string[];
      clientId: string;
      ssl: boolean;
      sasl?: KafkaJS.SASLOptions;
    };
    this.kafka = new KafkaJS.Kafka({
      kafkaJS: { clientId, brokers, ssl, ...(sasl ? { sasl } : {}) },
    });
  }

  iniciar(): void {
    void this.conectarEmSegundoPlano();
  }

  private async conectarEmSegundoPlano(): Promise<void> {
    if (this.encerrado || this.conectado) return;
    try {
      const produtor = this.kafka.producer({
        kafkaJS: {
          acks: -1,
          idempotent: true,
          allowAutoTopicCreation: false,
          maxInFlightRequests: 5,
        },
        'delivery.timeout.ms': 9_000,
      });
      await produtor.connect();
      // Carrega os metadados do tópico antes do primeiro aceite (performance-design.md).
      const administrador = this.kafka.admin();
      await administrador.connect();
      await administrador.fetchTopicMetadata({ topics: [this.config.nome], timeout: 2_000 });
      if (this.encerrado) {
        await Promise.allSettled([produtor.disconnect(), administrador.disconnect()]);
        return;
      }
      this.produtor = produtor;
      this.administrador = administrador;
      this.conectado = true;
    } catch {
      this.conectado = false;
      this.temporizador = setTimeout(
        () => void this.conectarEmSegundoPlano(),
        ESPERA_PARA_RECONECTAR_MS,
      );
      this.temporizador.unref();
    }
  }

  async publicar(mensagem: { chave: string; valor: string }, prazoMs: number): Promise<void> {
    if (!this.produtor || !this.conectado) throw new FalhaDePublicacao('semConexao');
    try {
      await this.produtor.send({
        topic: this.config.nome,
        messages: [{ key: mensagem.chave, value: mensagem.valor }],
      });
    } catch (erro) {
      void prazoMs;
      throw new FalhaDePublicacao(motivoDoErro(erro));
    }
  }

  async verificar(prazoMs: number): Promise<boolean> {
    const agora = Date.now();
    if (this.ultimaVerificacao && agora - this.ultimaVerificacao.em < VALIDADE_DA_VERIFICACAO_MS) {
      return this.ultimaVerificacao.ok;
    }
    let ok = false;
    if (this.administrador && this.conectado) {
      try {
        await this.administrador.fetchTopicMetadata({
          topics: [this.config.nome],
          timeout: prazoMs,
        });
        ok = true;
      } catch {
        ok = false;
      }
    }
    this.ultimaVerificacao = { em: agora, ok };
    return ok;
  }

  async encerrar(): Promise<void> {
    this.encerrado = true;
    if (this.temporizador) clearTimeout(this.temporizador);
    await Promise.allSettled([this.produtor?.disconnect(), this.administrador?.disconnect()]);
    this.conectado = false;
  }
}
