/**
 * Partida do programa de negócio. Lê a configuração, valida tudo e atende por
 * HTTPS. O programa inicia mesmo com o banco ou o tópico fora: a saúde informa
 * a falha e o atendimento volta sozinho (reliability-design.md).
 */
import { criarRegistrador, descreverErro, ErroDeConfiguracao } from '@cadastro/contratos/servidor';
import { gerarHashFixo } from './acesso/senha.ts';
import { criarServidor } from './api/servidor.ts';
import { Banco } from './banco/banco.ts';
import { Vagas } from './comum/vagas.ts';
import { lerConfiguracao } from './config.ts';
import { agendarLimpeza } from './manutencao/limpeza.ts';
import type { Publicador } from './publicacao/publicador.ts';
import { PublicadorEmMemoria } from './publicacao/publicador-memoria.ts';
import { PublicadorKafka } from './publicacao/publicador-kafka.ts';
import { montarServicos } from './servicos.ts';

// O cálculo de senha não pode ocupar todas as threads (security-design.md).
process.env.UV_THREADPOOL_SIZE ??= '8';

const PRAZO_DE_PARADA_MS = 20_000;
const registro = criarRegistrador('negocio');

async function iniciar(): Promise<void> {
  const config = lerConfiguracao(process.env);
  const banco = Banco.criar(config.banco);
  const publicador: Publicador = config.topicoSimulado
    ? new PublicadorEmMemoria()
    : new PublicadorKafka(config.topico);
  if (config.topicoSimulado) registro.aviso('topico.simulado');

  const servicos = montarServicos({
    banco,
    publicador,
    acesso: {
      argon2: config.argon2,
      hashFixo: await gerarHashFixo(config.argon2),
      limitador: new Vagas(config.limitador.concorrencia, config.limitador.fila),
      esperaDoLimitadorMs: config.limitador.esperaMs,
    },
  });
  const app = await criarServidor({ servicos, banco, publicador, registro, tls: config.tls });
  publicador.iniciar();
  const cancelarLimpeza = agendarLimpeza({ banco, relogio: () => new Date(), registro });

  let parando = false;
  const parar = async (sinal: string) => {
    if (parando) return;
    parando = true;
    registro.info('parada.inicio', { motivoTecnico: 'outro', operacao: sinal });
    const limite = setTimeout(() => process.exit(1), PRAZO_DE_PARADA_MS);
    limite.unref();
    cancelarLimpeza();
    await app.close();
    await publicador.encerrar();
    await banco.encerrar();
    process.exit(0);
  };
  process.on('SIGTERM', () => void parar('SIGTERM'));
  process.on('SIGINT', () => void parar('SIGINT'));

  await app.listen({ host: config.host, port: config.porta });
  registro.info('partida.concluida', { contagem: config.porta });
}

process.on('uncaughtException', (erro) => {
  registro.erro('processo.erroNaoCapturado', descreverErro(erro));
  process.exit(1);
});
process.on('unhandledRejection', (erro) => {
  registro.erro('processo.erroNaoCapturado', descreverErro(erro));
  process.exit(1);
});

iniciar().catch((erro: unknown) => {
  if (erro instanceof ErroDeConfiguracao) {
    // Só os nomes das variáveis com problema, nunca valores.
    registro.erro('partida.configuracaoInvalida', { tipoErro: 'ErroDeConfiguracao' });
    console.error(erro.message);
  } else {
    registro.erro('partida.falhou', descreverErro(erro));
  }
  process.exit(1);
});
