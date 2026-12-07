/**
 * Rotinas do tópico C2 (infrastructure-specification.md, "Tópico C2"): criar e
 * conferir com a identidade de infraestrutura, e ler com a identidade de
 * recuperação. Só o programa de negócio escreve no tópico.
 */
import { KafkaJS } from '@confluentinc/kafka-javascript';
import type { ConfiguracaoDoTopico } from '../config.ts';
import { opcoesDeConexao } from '../publicacao/conexao-kafka.ts';

export interface ParametrosDoTopico {
  particoes: number;
  retencaoMs: number;
  /** MSK Serverless fixa 3 e não aceita outro valor; local usa 1. */
  replicacao: number;
}

export const PARAMETROS_PADRAO: ParametrosDoTopico = {
  particoes: 3,
  retencaoMs: 14 * 24 * 60 * 60_000,
  replicacao: 3,
};

function criarKafka(config: ConfiguracaoDoTopico, clientId: string): KafkaJS.Kafka {
  const { brokers, ssl, sasl } = opcoesDeConexao(config, clientId) as {
    brokers: string[];
    ssl: boolean;
    sasl?: KafkaJS.SASLOptions;
  };
  return new KafkaJS.Kafka({ kafkaJS: { clientId, brokers, ssl, ...(sasl ? { sasl } : {}) } });
}

export interface DescricaoDoTopico {
  nome: string;
  particoes: number;
  replicasPorParticao: number[];
}

/** Cria o tópico se faltar (a criação automática fica desligada) e devolve a descrição. */
export async function criarTopico(
  config: ConfiguracaoDoTopico,
  parametros: ParametrosDoTopico = PARAMETROS_PADRAO,
): Promise<DescricaoDoTopico> {
  const admin = criarKafka(config, 'cadastro-infraestrutura').admin();
  await admin.connect();
  try {
    await admin.createTopics({
      topics: [
        {
          topic: config.nome,
          numPartitions: parametros.particoes,
          replicationFactor: parametros.replicacao,
          configEntries: [{ name: 'retention.ms', value: String(parametros.retencaoMs) }],
        },
      ],
    });
    return await descreverTopico(admin, config.nome);
  } finally {
    await admin.disconnect();
  }
}

async function descreverTopico(admin: KafkaJS.Admin, nome: string): Promise<DescricaoDoTopico> {
  const metadados = await admin.fetchTopicMetadata({ topics: [nome] });
  const topico = metadados.find((t) => t.name === nome);
  if (!topico) throw new Error('Tópico não encontrado depois da criação.');
  return {
    nome,
    particoes: topico.partitions.length,
    replicasPorParticao: topico.partitions.map((p) => p.replicas.length),
  };
}

export interface MensagemLida {
  chave: string;
  valor: string;
}

/**
 * Lê o tópico desde o início, com o grupo informado, até `quantidadeMinima`
 * mensagens ou o prazo vencer. Usada na recuperação (passo 5 do roteiro) e na
 * verificação de ponta a ponta contra um Kafka de verdade.
 */
export async function lerTopico(
  config: ConfiguracaoDoTopico,
  grupo: string,
  opcoes: { quantidadeMinima?: number; prazoMs: number },
): Promise<MensagemLida[]> {
  const consumidor = criarKafka(config, `cadastro-${grupo}`).consumer({
    kafkaJS: { groupId: grupo, fromBeginning: true, autoCommit: false },
  });
  const lidas: MensagemLida[] = [];
  await consumidor.connect();
  try {
    await consumidor.subscribe({ topic: config.nome });
    let acordar: () => void = () => {};
    const terminou = new Promise<void>((resolve) => (acordar = resolve));
    const limite = setTimeout(acordar, opcoes.prazoMs);
    await consumidor.run({
      eachMessage: async ({ message }) => {
        lidas.push({
          chave: message.key?.toString() ?? '',
          valor: message.value?.toString() ?? '',
        });
        if (opcoes.quantidadeMinima !== undefined && lidas.length >= opcoes.quantidadeMinima) {
          acordar();
        }
      },
    });
    await terminou;
    clearTimeout(limite);
  } finally {
    await consumidor.disconnect();
  }
  return lidas;
}
