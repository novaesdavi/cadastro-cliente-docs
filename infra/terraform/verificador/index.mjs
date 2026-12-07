/**
 * Verificador de disponibilidade (monitoring-design.md). Roda a cada minuto, de segunda a sexta,
 * das 8h às 19h (America/Sao_Paulo). Chama as interfaces pelo endereço público e o negócio pela
 * rede privada, ambos em /saude, com prazo de 10 s e sem repetição, e publica por programa a
 * métrica Disponibilidade (1 ou 0). Tópico em falha não conta como indisponível: vai à métrica
 * TopicoDisponivel. Nunca registra corpo de resposta nem endereços.
 *
 * Ambiente: URL_INTERFACES (https://<domínio>/saude), URL_NEGOCIO (https://negocio.<amb>.interno:3443/saude),
 * NOME_TLS_NEGOCIO, SEGREDO_CA (nome do segredo com a autoridade interna), AMBIENTE.
 */
import { request } from 'node:https';
import { CloudWatchClient, PutMetricDataCommand } from '@aws-sdk/client-cloudwatch';
import { GetSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';

const PRAZO_MS = 10_000;
const cloudwatch = new CloudWatchClient({});
const segredos = new SecretsManagerClient({});
let autoridade; // guardada entre execuções do mesmo contêiner

function chamar(url, opcoes = {}) {
  return new Promise((resolver) => {
    const pedido = request(url, { method: 'GET', timeout: PRAZO_MS, ...opcoes }, (resposta) => {
      const pedacos = [];
      resposta.on('data', (p) => pedacos.push(p));
      resposta.on('end', () => {
        let json;
        try {
          json = JSON.parse(Buffer.concat(pedacos).toString('utf8'));
        } catch {
          json = undefined;
        }
        resolver({ status: resposta.statusCode ?? 0, json });
      });
    });
    pedido.on('timeout', () => pedido.destroy());
    pedido.on('error', () => resolver({ status: 0, json: undefined }));
    pedido.end();
  });
}

export async function handler() {
  autoridade ??= (
    await segredos.send(new GetSecretValueCommand({ SecretId: process.env.SEGREDO_CA }))
  ).SecretString;

  const [interfaces, negocio] = await Promise.all([
    chamar(process.env.URL_INTERFACES),
    chamar(process.env.URL_NEGOCIO, {
      ca: autoridade,
      servername: process.env.NOME_TLS_NEGOCIO,
    }),
  ]);

  const dimensoes = (programa) => [
    { Name: 'programa', Value: programa },
    { Name: 'ambiente', Value: process.env.AMBIENTE },
  ];
  const metricas = [
    {
      MetricName: 'Disponibilidade',
      Dimensions: dimensoes('interfaces'),
      Value: interfaces.status === 200 ? 1 : 0,
    },
    {
      MetricName: 'Disponibilidade',
      Dimensions: dimensoes('negocio'),
      Value: negocio.status === 200 ? 1 : 0,
    },
    // O estado do tópico informado pelo negócio é métrica à parte (NFR2.6).
    {
      MetricName: 'TopicoDisponivel',
      Dimensions: dimensoes('negocio'),
      Value: negocio.json?.topico === 'ok' ? 1 : 0,
    },
  ];
  await cloudwatch.send(
    new PutMetricDataCommand({
      Namespace: 'Cadastro/Verificador',
      MetricData: metricas.map((m) => ({ ...m, Unit: 'Count', Timestamp: new Date() })),
    }),
  );
  return { interfaces: interfaces.status, negocio: negocio.status };
}
