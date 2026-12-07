/**
 * Bloco Publicacao: publica o cadastro aceito e devolve confirmada ou não
 * confirmada (BR6.5). Prazo total de 10 s, no máximo 5 ao mesmo tempo, sem
 * repetição automática do programa. A publicação só começa se, após as
 * conferências e a marca, tiverem passado no máximo 3 s.
 */
import { MENSAGEM_ACEITE_NAO_CONCLUIDO, PRAZOS, type Processo } from '@cadastro/contratos';
import { descreverErro, type MotivoTecnico } from '@cadastro/contratos/servidor';
import type { Banco } from '../banco/banco.ts';
import type { Contexto } from '../comum/contexto.ts';
import { ErroDeNegocio } from '../comum/erros.ts';
import { Vagas } from '../comum/vagas.ts';
import { montarMensagem } from './mensagem.ts';
import { FalhaDePublicacao, type Publicador } from './publicador.ts';
import { inserirTentativa } from './repositorio.ts';

export const PUBLICACOES_SIMULTANEAS = 5;

export interface DependenciasDePublicacao {
  banco: Banco;
  publicador: Publicador;
  relogio: () => Date;
  /** Menores só nos testes; em execução valem os prazos de PRAZOS. */
  prazoDaPublicacaoMs?: number;
  inicioMaximoMs?: number;
  vagas?: Vagas;
}

export function aceiteNaoConcluido(): ErroDeNegocio {
  return new ErroDeNegocio('SERVICO_INDISPONIVEL', { mensagem: MENSAGEM_ACEITE_NAO_CONCLUIDO });
}

export class ServicoDePublicacao {
  private readonly deps: DependenciasDePublicacao;
  private readonly vagas: Vagas;

  constructor(deps: DependenciasDePublicacao) {
    this.deps = deps;
    this.vagas = deps.vagas ?? new Vagas(PUBLICACOES_SIMULTANEAS);
  }

  /** Devolve true só com a confirmação do tópico. Lança se nem chegou a tentar. */
  async publicarCadastroAceito(processo: Processo, contexto: Contexto): Promise<boolean> {
    const inicioMaximo = this.deps.inicioMaximoMs ?? PRAZOS.inicioDaPublicacaoMs;
    const prazoDaPublicacao = this.deps.prazoDaPublicacaoMs ?? PRAZOS.publicacaoMs;
    // A espera por vaga conta dentro desse limite.
    const liberar = await this.vagas.adquirir(
      Math.max(0, inicioMaximo - contexto.prazo.decorridoMs()),
    );
    if (!liberar) throw aceiteNaoConcluido();

    const inicio = performance.now();
    const duracaoMs = () => Math.round(performance.now() - inicio);
    let motivo: MotivoTecnico | undefined;
    const tentadaEm = this.deps.relogio();
    try {
      if (contexto.prazo.decorridoMs() > inicioMaximo) throw aceiteNaoConcluido();
      const mensagem = montarMensagem(processo, tentadaEm);
      contexto.registro.info('publicacao.tentada', { idProcesso: processo.idProcesso });
      try {
        await comPrazo(
          this.deps.publicador.publicar(
            { chave: processo.idCliente, valor: JSON.stringify(mensagem) },
            prazoDaPublicacao,
          ),
          prazoDaPublicacao,
        );
        contexto.registro.info('publicacao.confirmada', {
          idProcesso: processo.idProcesso,
          duracaoMs: duracaoMs(),
        });
      } catch (erro) {
        motivo = erro instanceof FalhaDePublicacao ? erro.motivo : 'outro';
        // Fonte do sinal de alerta da U7.
        contexto.registro.erro('publicacao.naoConfirmada', {
          idProcesso: processo.idProcesso,
          motivoTecnico: motivo,
          duracaoMs: duracaoMs(),
          ...(erro instanceof FalhaDePublicacao ? {} : { tipoErro: descreverErro(erro).tipoErro }),
        });
      }
    } finally {
      liberar();
    }

    await this.registrarTentativa(processo.idProcesso, motivo, tentadaEm, contexto);
    return motivo === undefined;
  }

  /** Gravada à parte. Se falhar, o fluxo segue com o resultado da publicação. */
  private async registrarTentativa(
    idProcesso: string,
    motivo: MotivoTecnico | undefined,
    tentadaEm: Date,
    contexto: Contexto,
  ): Promise<void> {
    try {
      await this.deps.banco.transacao(contexto.prazo, (tx) =>
        inserirTentativa(tx, {
          idProcesso,
          resultado: motivo ? 'naoConfirmada' : 'confirmada',
          erro: motivo,
          tentadaEm,
        }),
      );
    } catch (erro) {
      const doBanco = erro as { codigoBanco?: string; restricao?: string };
      contexto.registro.erro('publicacao.tentativaNaoGravada', {
        idProcesso,
        codigoBanco: doBanco.codigoBanco,
        restricao: doBanco.restricao,
        tipoErro: descreverErro(erro).tipoErro,
      });
    }
  }
}

/** Passado o prazo, o resultado é "não confirmado", mesmo que a mensagem ainda chegue. */
function comPrazo(promessa: Promise<void>, prazoMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const temporizador = setTimeout(() => reject(new FalhaDePublicacao('semResposta')), prazoMs);
    promessa.then(
      () => {
        clearTimeout(temporizador);
        resolve();
      },
      (erro: unknown) => {
        clearTimeout(temporizador);
        reject(erro);
      },
    );
  });
}
