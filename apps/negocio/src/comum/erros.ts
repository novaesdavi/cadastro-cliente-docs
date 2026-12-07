import {
  MENSAGEM_DO_ERRO,
  STATUS_DO_ERRO,
  type CodigoDeErro,
  type ErroDeCampo,
} from '@cadastro/contratos';

/** Erro esperado, já no formato do esquema `Erro` de C1. Não carrega dados do cadastro. */
export class ErroDeNegocio extends Error {
  readonly codigo: CodigoDeErro;
  readonly status: number;
  readonly campos: ErroDeCampo[] | undefined;

  constructor(
    codigo: CodigoDeErro,
    opcoes: { mensagem?: string; campos?: ErroDeCampo[]; status?: number } = {},
  ) {
    super(opcoes.mensagem ?? MENSAGEM_DO_ERRO[codigo]);
    this.name = 'ErroDeNegocio';
    this.codigo = codigo;
    this.status = opcoes.status ?? STATUS_DO_ERRO[codigo];
    this.campos = opcoes.campos;
  }
}

export function campoInvalido(campo: string, mensagem: string): ErroDeNegocio {
  return new ErroDeNegocio('CAMPO_INVALIDO', { campos: [{ campo, mensagem }] });
}
