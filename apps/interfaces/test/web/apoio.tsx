/** Apoio dos testes das telas: API falsa que registra as chamadas e responde por roteiro. */
import { render } from '@testing-library/react';
import type { CodigoDeErro, ErroDeCampo } from '@cadastro/contratos';
import { MENSAGEM_DO_ERRO } from '@cadastro/contratos';
import { App } from '../../src/web/App.tsx';
import type { ClienteDaApi, PedidoDaApi, ResultadoDaApi } from '../../src/web/api.ts';

export type Resposta = ResultadoDaApi<unknown> | Promise<ResultadoDaApi<unknown>>;
export type Rota = (pedido: PedidoDaApi) => Resposta;

export const ok = (dados: unknown, status = 200): ResultadoDaApi<unknown> => ({
  ok: true,
  status,
  dados,
});
export const falha = (
  codigo: CodigoDeErro,
  status = 400,
  campos?: ErroDeCampo[],
): ResultadoDaApi<unknown> => ({
  ok: false,
  erro: { codigo, mensagem: MENSAGEM_DO_ERRO[codigo], status, ...(campos ? { campos } : {}) },
});

/** Resposta que só chega quando a função devolvida é chamada. */
export function adiada(): {
  resposta: Promise<ResultadoDaApi<unknown>>;
  resolver(r: ResultadoDaApi<unknown>): void;
} {
  let resolver!: (r: ResultadoDaApi<unknown>) => void;
  const resposta = new Promise<ResultadoDaApi<unknown>>((resolve) => (resolver = resolve));
  return { resposta, resolver };
}

export class ApiFalsa implements ClienteDaApi {
  readonly chamadas: PedidoDaApi[] = [];
  private readonly rotas = new Map<string, Rota>();

  /** Define a resposta de `METODO /caminho` (sem a consulta ao final). */
  rota(chave: string, resposta: Rota | Resposta): this {
    this.rotas.set(chave, typeof resposta === 'function' ? resposta : () => resposta);
    return this;
  }

  chamar<T = unknown>(pedido: PedidoDaApi): Promise<ResultadoDaApi<T>> {
    this.chamadas.push(pedido);
    const chave = `${pedido.metodo} ${pedido.caminho.split('?')[0]}`;
    const rota = this.rotas.get(chave);
    if (!rota) throw new Error(`Chamada sem roteiro: ${chave}`);
    return Promise.resolve(rota(pedido)) as Promise<ResultadoDaApi<T>>;
  }

  chamadasDe(chave: string): PedidoDaApi[] {
    return this.chamadas.filter((c) => `${c.metodo} ${c.caminho.split('?')[0]}` === chave);
  }
}

export const sessaoDe = (
  perfis: Array<'setorDeCadastro' | 'backoffice'>,
  opcoes: { idUsuario?: string; troca?: boolean; nome?: string } = {},
) =>
  ok({
    idUsuario: opcoes.idUsuario ?? '1',
    nome: opcoes.nome ?? 'Pessoa Teste',
    perfis,
    trocaDeSenhaObrigatoria: opcoes.troca ?? false,
  });

export function abrir(api: ClienteDaApi, caminho = '/') {
  window.history.replaceState(null, '', caminho);
  return render(<App api={api} />);
}

export const processoDe = (sobrescritas: Record<string, unknown> = {}) => ({
  idProcesso: '300',
  idCliente: '200',
  tipo: 'novoCadastro',
  status: 'enviadoParaBackoffice',
  dadosNovos: { nome: 'Maria Souza', cpf: '52998224725', email: 'maria@exemplo.test' },
  publicacaoIncerta: false,
  versao: 1,
  enviadoPor: 'Ana Setor',
  enviadoEm: '2026-03-10T15:00:00.000Z',
  ...sobrescritas,
});
