/**
 * Chamadas ao servidor de interfaces. Nunca repete um pedido sozinho
 * (reliability-design.md). Resposta perdida, prazo vencido ou corpo fora do
 * formato `Erro` viram "resultado desconhecido" em operação que grava e
 * "serviço indisponível" em consulta.
 */
import {
  CABECALHO_ID_CONSULTA,
  CABECALHO_REQUISICAO,
  MENSAGEM_DO_ERRO,
  PRAZOS,
  VALOR_REQUISICAO,
  ehCodigoDeErro,
  type CodigoDeErro,
  type ErroDeCampo,
} from '@cadastro/contratos';

export interface ErroDaApi {
  codigo: CodigoDeErro;
  mensagem: string;
  campos?: ErroDeCampo[];
  status: number;
}

export type ResultadoDaApi<T> =
  { ok: true; status: number; dados: T } | { ok: false; erro: ErroDaApi };

export interface PedidoDaApi {
  metodo: 'GET' | 'POST' | 'DELETE';
  /** Caminho começando por /api/v1. */
  caminho: string;
  corpo?: unknown;
  classe: 'grava' | 'consulta';
  /** O aceite espera mais (15 s). */
  aceite?: boolean;
  idConsulta?: string;
}

export interface ClienteDaApi {
  chamar<T = unknown>(pedido: PedidoDaApi): Promise<ResultadoDaApi<T>>;
}

function erroSemFormato(classe: PedidoDaApi['classe'], status: number): ResultadoDaApi<never> {
  const codigo: CodigoDeErro =
    classe === 'grava' ? 'RESULTADO_DESCONHECIDO' : 'SERVICO_INDISPONIVEL';
  return { ok: false, erro: { codigo, mensagem: MENSAGEM_DO_ERRO[codigo], status } };
}

export function criarClienteDaApi(buscar: typeof fetch = (...a) => fetch(...a)): ClienteDaApi {
  return {
    async chamar<T>(pedido: PedidoDaApi): Promise<ResultadoDaApi<T>> {
      const cabecalhos: Record<string, string> = { accept: 'application/json' };
      if (pedido.metodo !== 'GET') cabecalhos[CABECALHO_REQUISICAO] = VALOR_REQUISICAO;
      if (pedido.corpo !== undefined) cabecalhos['content-type'] = 'application/json';
      if (pedido.idConsulta) cabecalhos[CABECALHO_ID_CONSULTA] = pedido.idConsulta;
      const controle = new AbortController();
      const limite = setTimeout(
        () => controle.abort(),
        pedido.aceite ? PRAZOS.navegadorAceiteMs : PRAZOS.navegadorMs,
      );
      try {
        const resposta = await buscar(pedido.caminho, {
          method: pedido.metodo,
          headers: cabecalhos,
          credentials: 'same-origin',
          cache: 'no-store',
          signal: controle.signal,
          ...(pedido.corpo === undefined ? {} : { body: JSON.stringify(pedido.corpo) }),
        });
        const texto = await resposta.text();
        if (resposta.ok) {
          if (resposta.status === 204 || texto === '') {
            return { ok: true, status: resposta.status, dados: undefined as T };
          }
          return { ok: true, status: resposta.status, dados: JSON.parse(texto) as T };
        }
        const corpo = JSON.parse(texto) as {
          codigo?: unknown;
          mensagem?: unknown;
          campos?: ErroDeCampo[];
        };
        if (!ehCodigoDeErro(corpo.codigo) || typeof corpo.mensagem !== 'string') {
          return erroSemFormato(pedido.classe, resposta.status);
        }
        // Numa consulta, o que seria resultado desconhecido é serviço indisponível.
        const codigo =
          pedido.classe === 'consulta' && corpo.codigo === 'RESULTADO_DESCONHECIDO'
            ? 'SERVICO_INDISPONIVEL'
            : corpo.codigo;
        return {
          ok: false,
          erro: {
            codigo,
            mensagem: codigo === corpo.codigo ? corpo.mensagem : MENSAGEM_DO_ERRO[codigo],
            ...(Array.isArray(corpo.campos) ? { campos: corpo.campos } : {}),
            status: resposta.status,
          },
        };
      } catch {
        return erroSemFormato(pedido.classe, 0);
      } finally {
        clearTimeout(limite);
      }
    },
  };
}
