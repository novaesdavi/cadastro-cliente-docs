/**
 * Erros do banco guardam só o código SQLSTATE e o nome da restrição (NFR4.10).
 * message, detail, parâmetros e o objeto original são descartados aqui.
 */
import { ErroDeNegocio } from '../comum/erros.ts';

export class ErroDoBanco extends ErroDeNegocio {
  readonly codigoBanco: string | undefined;
  readonly restricao: string | undefined;
  /** A conexão ficou em estado incerto e não pode voltar ao conjunto. */
  readonly conexaoPerdida: boolean;

  constructor(opcoes: {
    indisponivel: boolean;
    codigoBanco?: string | undefined;
    restricao?: string | undefined;
    conexaoPerdida?: boolean;
  }) {
    super(opcoes.indisponivel ? 'SERVICO_INDISPONIVEL' : 'ERRO_INTERNO');
    this.name = 'ErroDoBanco';
    this.codigoBanco = opcoes.codigoBanco;
    this.restricao = opcoes.restricao;
    this.conexaoPerdida = opcoes.conexaoPerdida ?? false;
  }
}

// Falta de conexão ou de recurso, prazo de comando ou de trava, e conflitos passageiros.
const CLASSES_INDISPONIVEIS = ['08', '53', '57', '58'];
const CODIGOS_INDISPONIVEIS = new Set(['55P03', '25P03', '40001', '40P01']);

interface ErroDoServidor {
  severity?: string;
  code?: string;
  constraint?: string;
}

export function traduzirErroDoBanco(erro: unknown): ErroDeNegocio {
  if (erro instanceof ErroDeNegocio) return erro;
  const original = (erro ?? {}) as ErroDoServidor;
  if (typeof original.severity === 'string' && typeof original.code === 'string') {
    return new ErroDoBanco({
      indisponivel:
        CLASSES_INDISPONIVEIS.includes(original.code.slice(0, 2)) ||
        CODIGOS_INDISPONIVEIS.has(original.code),
      codigoBanco: original.code,
      restricao: original.constraint,
      conexaoPerdida: original.code.startsWith('08') || original.code.startsWith('57P'),
    });
  }
  // Sem resposta do servidor: conexão recusada, cortada ou prazo no cliente.
  return new ErroDoBanco({ indisponivel: true, conexaoPerdida: true });
}
