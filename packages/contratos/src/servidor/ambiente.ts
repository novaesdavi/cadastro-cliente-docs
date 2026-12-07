/**
 * Leitura de configuração por variáveis de ambiente, validada na partida (NFR4.8).
 * Todo valor pode vir direto em NOME ou de um arquivo indicado em NOME_ARQUIVO,
 * para o desenvolvimento usar arquivos locais fora do repositório.
 */
import { readFileSync } from 'node:fs';

export type Variaveis = Record<string, string | undefined>;

export const AMBIENTES = ['local', 'homologacao', 'producao'] as const;
export type Ambiente = (typeof AMBIENTES)[number];

export class ErroDeConfiguracao extends Error {
  constructor(problemas: string[]) {
    super(`Configuração inválida: ${problemas.join('; ')}`);
    this.name = 'ErroDeConfiguracao';
  }
}

/** Acumula todos os problemas para a partida falhar mostrando tudo de uma vez. */
export class LeitorDeAmbiente {
  readonly problemas: string[] = [];
  private readonly variaveis: Variaveis;

  constructor(variaveis: Variaveis) {
    this.variaveis = variaveis;
  }

  opcional(nome: string): string | undefined {
    const direto = this.variaveis[nome];
    if (direto !== undefined && direto !== '') return direto;
    const arquivo = this.variaveis[`${nome}_ARQUIVO`];
    if (!arquivo) return undefined;
    try {
      return readFileSync(arquivo, 'utf8');
    } catch {
      this.problemas.push(`não foi possível ler o arquivo indicado em ${nome}_ARQUIVO`);
      return undefined;
    }
  }

  texto(nome: string, padrao?: string): string {
    const valor = this.opcional(nome) ?? padrao;
    if (valor === undefined) {
      this.problemas.push(`defina ${nome} (ou ${nome}_ARQUIVO)`);
      return '';
    }
    return valor;
  }

  inteiro(nome: string, padrao: number, minimo: number, maximo = Number.MAX_SAFE_INTEGER): number {
    const bruto = this.opcional(nome);
    if (bruto === undefined) return padrao;
    const valor = Number(bruto);
    if (!Number.isInteger(valor) || valor < minimo || valor > maximo) {
      this.problemas.push(`${nome} deve ser um inteiro entre ${minimo} e ${maximo}`);
      return padrao;
    }
    return valor;
  }

  um<T extends string>(nome: string, opcoes: readonly T[], padrao?: T): T {
    const valor = this.texto(nome, padrao);
    if (valor !== '' && !(opcoes as readonly string[]).includes(valor)) {
      this.problemas.push(`${nome} deve ser um de: ${opcoes.join(', ')}`);
    }
    return valor as T;
  }

  /** Lança se algum problema foi encontrado. */
  concluir(): void {
    if (this.problemas.length > 0) throw new ErroDeConfiguracao(this.problemas);
  }
}
