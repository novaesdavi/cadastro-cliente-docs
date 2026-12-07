/**
 * Verificação de vivo para o health check do contêiner: pede /saude/vivo do
 * próprio programa, na interface local. O certificado do programa é do nome
 * dele, não de "localhost", e a conexão nunca sai do contêiner; por isso aqui
 * só se confere que o programa responde. Sai com 0 se vivo, 1 se não.
 */
import { request } from 'node:https';

const porta = Number(process.env.PORTA ?? '3443');

const pedido = request(
  {
    host: '127.0.0.1',
    port: porta,
    path: '/saude/vivo',
    method: 'GET',
    rejectUnauthorized: false,
    timeout: 2_000,
  },
  (resposta) => {
    resposta.resume();
    process.exit(resposta.statusCode === 200 ? 0 : 1);
  },
);
pedido.on('timeout', () => pedido.destroy());
pedido.on('error', () => process.exit(1));
pedido.end();
