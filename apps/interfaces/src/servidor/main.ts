/** Partida do servidor de interfaces: configuração validada, HTTPS e parada ordenada. */
import { criarRegistrador, descreverErro, ErroDeConfiguracao } from '@cadastro/contratos/servidor';
import { criarServidorDeInterfaces } from './app.ts';
import { lerConfiguracao } from './config.ts';
import { criarClienteDoNegocio } from './repasse.ts';

const PRAZO_DE_PARADA_MS = 20_000;
const registro = criarRegistrador('interfaces');

async function iniciar(): Promise<void> {
  const config = lerConfiguracao(process.env);
  const negocio = criarClienteDoNegocio(config.negocio);
  const app = await criarServidorDeInterfaces({ config, registro, negocio });

  let parando = false;
  const parar = async (sinal: string) => {
    if (parando) return;
    parando = true;
    registro.info('parada.inicio', { operacao: sinal });
    const limite = setTimeout(() => process.exit(1), PRAZO_DE_PARADA_MS);
    limite.unref();
    await app.close();
    negocio.encerrar();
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
    registro.erro('partida.configuracaoInvalida', { tipoErro: 'ErroDeConfiguracao' });
    console.error(erro.message);
  } else {
    registro.erro('partida.falhou', descreverErro(erro));
  }
  process.exit(1);
});
