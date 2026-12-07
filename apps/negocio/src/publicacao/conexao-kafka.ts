/**
 * Configuração de conexão com o Kafka, usada pelo programa e pelas tarefas de
 * operação. Publicado: TLS e autenticação IAM do MSK com token temporário
 * (SASL/OAUTHBEARER); a biblioteca pede um token novo antes de o atual vencer.
 * Local: sem IAM. Não há senha de tópico.
 */
import { generateAuthToken } from 'aws-msk-iam-sasl-signer-js';
import type { ConfiguracaoDoTopico } from '../config.ts';

export interface TokenDoTopico {
  value: string;
  principal: string;
  /** Instante de vencimento, em milissegundos desde 1970. */
  lifetime: number;
}

export type GeradorDeToken = (opcoes: {
  region: string;
}) => Promise<{ token: string; expiryTime: number }>;

export function provedorDeToken(
  regiao: string,
  gerar: GeradorDeToken = generateAuthToken,
): () => Promise<TokenDoTopico> {
  return async () => {
    const { token, expiryTime } = await gerar({ region: regiao });
    return { value: token, principal: 'cadastro', lifetime: expiryTime };
  };
}

export function opcoesDeConexao(
  config: ConfiguracaoDoTopico,
  clientId: string,
  gerar?: GeradorDeToken,
) {
  const base = { clientId, brokers: config.brokers };
  if (config.autenticacao === 'nenhuma') return { ...base, ssl: false };
  return {
    ...base,
    ssl: true,
    sasl: {
      mechanism: 'oauthbearer' as const,
      oauthBearerProvider: provedorDeToken(config.regiao!, gerar),
    },
  };
}
