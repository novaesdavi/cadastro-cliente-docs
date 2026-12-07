/**
 * Validação dos dados do cadastro: BR2.1 e BR3.1 a BR3.4. O programa de negócio
 * é quem decide; as telas podem reaproveitar. As mensagens são fixas e nunca
 * repetem o valor recebido.
 */
import { cpfValido } from './cpf.ts';
import { CAMPOS_DE_ENDERECO, UFS, type DadosDoCliente, type Endereco } from './dominio.ts';
import type { ErroDeCampo } from './erros.ts';

export const TAMANHOS_MAXIMOS = {
  nome: 150,
  email: 254,
  logradouro: 150,
  numero: 20,
  complemento: 100,
  bairro: 100,
  cidade: 100,
} as const;

export const MENSAGENS_DE_CAMPO = {
  obrigatorio: 'Preencha este campo.',
  tamanho: 'O texto passa do tamanho máximo.',
  cpf: 'CPF inválido.',
  email: 'Informe um e-mail no formato nome@dominio.',
  telefone: 'Informe DDD e número com 8 dígitos, ou 9 dígitos começando com 9.',
  dataNascimento: 'Informe uma data que exista e não seja futura.',
  cep: 'O CEP tem 8 dígitos.',
  uf: 'Informe uma sigla de estado válida.',
  enderecoIncompleto: 'Preencha este campo para informar o endereço.',
} as const;

/** Dados como chegam: todos os campos opcionais, para devolver todos os erros de uma vez. */
export type DadosRecebidos = Partial<Omit<DadosDoCliente, 'endereco'>> & { endereco?: Endereco };

export interface ResultadoDaValidacao {
  dados: DadosDoCliente;
  erros: ErroDeCampo[];
}

/** Data de hoje no horário de Brasília, no formato AAAA-MM-DD. */
export function hojeEmBrasilia(agora: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(agora);
}

export function dataExiste(texto: string): boolean {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto);
  if (!partes) return false;
  const [, ano, mes, dia] = partes.map(Number) as [number, number, number, number];
  const data = new Date(Date.UTC(2000, mes - 1, dia));
  data.setUTCFullYear(ano);
  return (
    ano > 0 &&
    data.getUTCFullYear() === ano &&
    data.getUTCMonth() === mes - 1 &&
    data.getUTCDate() === dia
  );
}

export function emailValido(email: string): boolean {
  return /^[^\s@]+@[^\s@]+$/.test(email);
}

export function limparTelefone(telefone: string): string {
  return telefone.replace(/[()\-\s.]/g, '');
}

/** DDD de 2 dígitos sem zero, mais 8 dígitos ou 9 dígitos começando com 9. */
export function telefoneValido(somenteDigitos: string): boolean {
  return /^[1-9]{2}(\d{8}|9\d{8})$/.test(somenteDigitos);
}

function aparar(valor: string | undefined): string | undefined {
  const texto = valor?.trim();
  return texto ? texto : undefined;
}

function contar(texto: string): number {
  return [...texto].length;
}

export function validarDadosDoCliente(
  recebidos: DadosRecebidos,
  agora: Date,
): ResultadoDaValidacao {
  const erros: ErroDeCampo[] = [];
  const falhar = (campo: string, mensagem: string) => erros.push({ campo, mensagem });
  const limitar = (campo: keyof typeof TAMANHOS_MAXIMOS, rotulo: string, valor?: string) => {
    if (valor && contar(valor) > TAMANHOS_MAXIMOS[campo])
      falhar(rotulo, MENSAGENS_DE_CAMPO.tamanho);
  };

  const nome = aparar(recebidos.nome);
  if (!nome) falhar('nome', MENSAGENS_DE_CAMPO.obrigatorio);
  limitar('nome', 'nome', nome);

  const cpf = aparar(recebidos.cpf);
  if (!cpf) falhar('cpf', MENSAGENS_DE_CAMPO.obrigatorio);
  else if (!cpfValido(cpf)) falhar('cpf', MENSAGENS_DE_CAMPO.cpf);

  const email = aparar(recebidos.email);
  if (email && !emailValido(email)) falhar('email', MENSAGENS_DE_CAMPO.email);
  limitar('email', 'email', email);

  const telefoneBruto = aparar(recebidos.telefone);
  const telefone = telefoneBruto ? limparTelefone(telefoneBruto) : undefined;
  if (telefoneBruto && !telefoneValido(telefone ?? '')) {
    falhar('telefone', MENSAGENS_DE_CAMPO.telefone);
  }

  const dataNascimento = aparar(recebidos.dataNascimento);
  if (dataNascimento && (!dataExiste(dataNascimento) || dataNascimento > hojeEmBrasilia(agora))) {
    falhar('dataNascimento', MENSAGENS_DE_CAMPO.dataNascimento);
  }

  const endereco: Endereco = {};
  for (const campo of CAMPOS_DE_ENDERECO) {
    const valor = aparar(recebidos.endereco?.[campo]);
    if (valor) endereco[campo] = valor;
  }
  const temEndereco = Object.keys(endereco).length > 0;
  if (temEndereco) {
    // Tudo ou nada, com o complemento sempre opcional (BR3.4).
    for (const campo of CAMPOS_DE_ENDERECO) {
      if (campo !== 'complemento' && !endereco[campo]) {
        falhar(`endereco.${campo}`, MENSAGENS_DE_CAMPO.enderecoIncompleto);
      }
    }
    if (endereco.cep) {
      const cep = endereco.cep.replace(/[-.\s]/g, '');
      if (!/^\d{8}$/.test(cep)) falhar('endereco.cep', MENSAGENS_DE_CAMPO.cep);
      endereco.cep = cep;
    }
    if (endereco.uf && !(UFS as readonly string[]).includes(endereco.uf)) {
      falhar('endereco.uf', MENSAGENS_DE_CAMPO.uf);
    }
    for (const campo of ['logradouro', 'numero', 'complemento', 'bairro', 'cidade'] as const) {
      limitar(campo, `endereco.${campo}`, endereco[campo]);
    }
  }

  const dados: DadosDoCliente = { nome: nome ?? '', cpf: cpf ?? '' };
  if (email) dados.email = email;
  if (telefone) dados.telefone = telefone;
  if (dataNascimento) dados.dataNascimento = dataNascimento;
  if (temEndereco) dados.endereco = endereco;
  return { dados, erros };
}
