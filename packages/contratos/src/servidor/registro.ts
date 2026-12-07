/**
 * Logs estruturados dos dois programas (NFR7.1, NFR4.10): JSON em uma linha, só
 * com a lista fechada de campos de observability-design.md. Corpo, cabeçalhos,
 * cookie, endereço completo e mensagens originais de erro nunca entram.
 */
import { pino, type DestinationStream } from 'pino';

export const CAMPOS_DE_REGISTRO = [
  'idPedido',
  'idConsulta',
  'operacao',
  'resultado',
  'codigoHttp',
  'codigoErro',
  'duracaoMs',
  'idUsuario',
  'idProcesso',
  'idCliente',
  'tipoErro',
  'codigoBanco',
  'restricao',
  'motivoTecnico',
  'pilha',
  'contagem',
] as const;

export type CampoDeRegistro = (typeof CAMPOS_DE_REGISTRO)[number];
export type Campos = Partial<Record<CampoDeRegistro, string | number | undefined>>;

export const MOTIVOS_TECNICOS = [
  'recusada',
  'semResposta',
  'semConexao',
  'autenticacao',
  'outro',
] as const;
export type MotivoTecnico = (typeof MOTIVOS_TECNICOS)[number];

export interface Registrador {
  info(evento: string, campos?: Campos): void;
  aviso(evento: string, campos?: Campos): void;
  erro(evento: string, campos?: Campos): void;
}

export class CampoDeRegistroProibido extends Error {
  constructor(campo: string) {
    super(`Campo fora da lista de campos de log: ${campo}`);
    this.name = 'CampoDeRegistroProibido';
  }
}

function conferir(campos: Campos): Campos {
  for (const campo of Object.keys(campos)) {
    if (!(CAMPOS_DE_REGISTRO as readonly string[]).includes(campo)) {
      throw new CampoDeRegistroProibido(campo);
    }
  }
  return campos;
}

export function criarRegistrador(programa: string, destino?: DestinationStream): Registrador {
  const base = pino(
    {
      base: { programa },
      timestamp: () => `,"instante":"${new Date().toISOString()}"`,
      formatters: { level: (nivel) => ({ nivel }) },
    },
    destino ?? process.stdout,
  );
  return {
    info: (evento, campos = {}) => base.info({ evento, ...conferir(campos) }),
    aviso: (evento, campos = {}) => base.warn({ evento, ...conferir(campos) }),
    erro: (evento, campos = {}) => base.error({ evento, ...conferir(campos) }),
  };
}

/**
 * Descrição segura de um erro não previsto: tipo, código e a pilha sem a linha
 * da mensagem, que poderia trazer dados pessoais.
 */
export function descreverErro(erro: unknown): Campos {
  if (!(erro instanceof Error)) return { tipoErro: typeof erro };
  const codigo = (erro as { code?: unknown }).code;
  const campos: Campos = { tipoErro: erro.name };
  if (typeof codigo === 'string' || typeof codigo === 'number') {
    campos.motivoTecnico = 'outro';
    campos.codigoErro = String(codigo).slice(0, 40);
  }
  const pilha = (erro.stack ?? '')
    .split('\n')
    .filter((linha) => /^\s+at /.test(linha))
    .slice(0, 12)
    .map((linha) => linha.trim())
    .join(' | ');
  if (pilha) campos.pilha = pilha;
  return campos;
}
