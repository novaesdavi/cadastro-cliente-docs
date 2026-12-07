/** Tipos de domínio que aparecem em C1 e C2. */

export const PERFIS = ['setorDeCadastro', 'backoffice'] as const;
export type Perfil = (typeof PERFIS)[number];

export const STATUS_DO_CLIENTE = ['novo', 'ativo', 'cancelado'] as const;
export type StatusDoCliente = (typeof STATUS_DO_CLIENTE)[number];

export const STATUS_DO_PROCESSO = [
  'rascunho',
  'enviadoParaBackoffice',
  'devolvidoParaCorrecao',
  'aceitoEnviadoParaProcessamento',
  'alteracoesDescartadas',
] as const;
export type StatusDoProcesso = (typeof STATUS_DO_PROCESSO)[number];

export const STATUS_ABERTOS: readonly StatusDoProcesso[] = [
  'rascunho',
  'enviadoParaBackoffice',
  'devolvidoParaCorrecao',
];

export const TIPOS_DE_PROCESSO = [
  'novoCadastro',
  'alteracao',
  'cancelamento',
  'reabertura',
] as const;
export type TipoDeProcesso = (typeof TIPOS_DE_PROCESSO)[number];

export const UFS = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
] as const; // prettier-ignore

export interface Endereco {
  cep?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
  uf?: string;
}

export const CAMPOS_DE_ENDERECO = [
  'cep',
  'logradouro',
  'numero',
  'complemento',
  'bairro',
  'cidade',
  'uf',
] as const;

export interface DadosDoCliente {
  nome: string;
  cpf: string;
  email?: string;
  telefone?: string;
  dataNascimento?: string;
  endereco?: Endereco;
}

export interface SessaoAberta {
  idUsuario: string;
  perfis: Perfil[];
  trocaDeSenhaObrigatoria: boolean;
}

/** Resposta de GET /sessoes/atual (BR1.10). */
export interface SessaoAtual extends SessaoAberta {
  nome: string;
}

export interface ConsultaDeCliente {
  encontrado: boolean;
  idCliente?: string;
  statusDoCliente?: StatusDoCliente;
}

export interface Processo {
  idProcesso: string;
  idCliente: string;
  tipo: TipoDeProcesso;
  status: StatusDoProcesso;
  dadosNovos: DadosDoCliente;
  publicacaoIncerta: boolean;
  versao: number;
  /** Presentes na fila do Backoffice. */
  enviadoPor?: string;
  enviadoEm?: string;
}

export interface MensagemCadastroAceito {
  versaoDaMensagem: 1;
  idProcesso: string;
  tipo: TipoDeProcesso;
  publicadoEm: string;
  cliente: DadosDoCliente & { idCliente: string; status: 'ativo' | 'cancelado' };
}

/** Lista plana dos campos de cadastro, na ordem usada no histórico e nas telas. */
export function camposPreenchidos(dados: DadosDoCliente): Array<[string, string]> {
  const plano: Array<[string, string | undefined]> = [
    ['nome', dados.nome],
    ['cpf', dados.cpf],
    ['email', dados.email],
    ['telefone', dados.telefone],
    ['dataNascimento', dados.dataNascimento],
    ...CAMPOS_DE_ENDERECO.map((c): [string, string | undefined] => [c, dados.endereco?.[c]]),
  ];
  return plano.filter((par): par is [string, string] => Boolean(par[1]));
}
