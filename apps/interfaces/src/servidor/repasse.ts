/**
 * Cliente HTTPS do repasse ao programa de negócio. Nunca repete um pedido
 * (reliability-design.md). Conferem-se a cadeia do certificado e o nome do
 * servidor; o prazo total é do pedido.
 */
import type { IncomingHttpHeaders } from 'node:http';
import { Agent, request } from 'node:https';
import type { ConfiguracaoDasInterfaces } from './config.ts';

export class FalhaDeRepasse extends Error {
  /** O pedido nem chegou a ser enviado: não há risco de ter sido gravado. */
  readonly antesDeEnviar: boolean;

  constructor(antesDeEnviar: boolean) {
    super(antesDeEnviar ? 'Sem conexão com o negócio.' : 'Sem resposta do negócio.');
    this.name = 'FalhaDeRepasse';
    this.antesDeEnviar = antesDeEnviar;
  }
}

export interface RespostaDoNegocio {
  status: number;
  headers: IncomingHttpHeaders;
  corpo: Buffer;
}

export interface PedidoAoNegocio {
  metodo: string;
  caminho: string;
  prazoMs: number;
  cookie?: string | undefined;
  corpo?: Buffer | undefined;
  idPedido: string;
  idConsulta?: string | undefined;
}

export interface ClienteDoNegocio {
  enviar(pedido: PedidoAoNegocio): Promise<RespostaDoNegocio>;
  encerrar(): void;
}

const LIMITE_DA_RESPOSTA_BYTES = 2 * 1024 * 1024;

export function criarClienteDoNegocio(
  config: ConfiguracaoDasInterfaces['negocio'],
): ClienteDoNegocio {
  const agente = new Agent({
    keepAlive: true,
    ca: config.ca,
    servername: config.nomeTls,
    rejectUnauthorized: true,
    maxSockets: 64,
  });
  return {
    enviar: (pedido) =>
      new Promise<RespostaDoNegocio>((resolve, reject) => {
        let conectado = false;
        let encerrado = false;
        const falhar = (antesDeEnviar: boolean) => {
          if (encerrado) return;
          encerrado = true;
          clearTimeout(limite);
          req.destroy();
          reject(new FalhaDeRepasse(antesDeEnviar));
        };
        const cabecalhos: Record<string, string | number> = {
          accept: 'application/json',
          'x-id-pedido': pedido.idPedido,
        };
        if (pedido.cookie) cabecalhos.cookie = pedido.cookie;
        if (pedido.idConsulta) cabecalhos['x-id-consulta'] = pedido.idConsulta;
        if (pedido.corpo) {
          cabecalhos['content-type'] = 'application/json';
          cabecalhos['content-length'] = pedido.corpo.length;
        }
        const req = request(
          {
            agent: agente,
            host: config.url.hostname,
            port: config.url.port || 443,
            method: pedido.metodo,
            path: pedido.caminho,
            headers: cabecalhos,
          },
          (resposta) => {
            const partes: Buffer[] = [];
            let total = 0;
            resposta.on('data', (parte: Buffer) => {
              total += parte.length;
              if (total > LIMITE_DA_RESPOSTA_BYTES) falhar(false);
              else partes.push(parte);
            });
            resposta.on('end', () => {
              if (encerrado) return;
              encerrado = true;
              clearTimeout(limite);
              resolve({
                status: resposta.statusCode ?? 502,
                headers: resposta.headers,
                corpo: Buffer.concat(partes),
              });
            });
            resposta.on('error', () => falhar(false));
            resposta.on('aborted', () => falhar(false));
          },
        );
        const limite = setTimeout(() => falhar(!conectado), pedido.prazoMs);
        limite.unref();
        req.on('socket', (socket) => {
          if (!socket.connecting) conectado = true;
          else socket.once('secureConnect', () => (conectado = true));
        });
        // Falha antes de a conexão segura abrir (recusada, inalcançável ou certificado que
        // não confere): o pedido não saiu, então não há risco de ter sido gravado.
        req.on('error', () => falhar(!conectado));
        req.end(pedido.corpo);
      }),
    encerrar: () => agente.destroy(),
  };
}
