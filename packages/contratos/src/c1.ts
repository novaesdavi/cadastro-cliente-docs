/**
 * Contrato C1 (interfaces -> negócio) com os ajustes de functional-spec.md,
 * security-design.md e reliability-design.md. Os esquemas são fechados: campo
 * desconhecido ou tipo errado é recusado (NFR4.9). A especificação OpenAPI
 * fica em apps/negocio/contratos/c1-openapi.yaml.
 */
import { PERFIS, STATUS_DO_CLIENTE, STATUS_DO_PROCESSO, TIPOS_DE_PROCESSO } from './dominio.ts';
import { CODIGOS_DE_ERRO } from './erros.ts';

export const PREFIXO_DA_API = '/api/v1';
export const COOKIE_DE_SESSAO = '__Host-sessao';
export const CABECALHO_REQUISICAO = 'x-requisicao';
export const VALOR_REQUISICAO = 'interface';
export const CABECALHO_ID_PEDIDO = 'x-id-pedido';
export const CABECALHO_ID_CONSULTA = 'x-id-consulta';
export const LIMITE_DO_CORPO_BYTES = 32 * 1024;

/** Prazos dos desenhos de desempenho e confiabilidade, em milissegundos. */
export const PRAZOS = {
  navegadorAceiteMs: 15_000,
  navegadorMs: 10_000,
  interfacesAceiteMs: 14_500,
  interfacesMs: 8_000,
  negocioAceiteMs: 14_000,
  negocioMs: 7_000,
  /** No aceite, a publicação só começa se passaram no máximo estes milissegundos. */
  inicioDaPublicacaoMs: 3_000,
  publicacaoMs: 10_000,
} as const;

/** `grava`: resposta perdida é resultado desconhecido. `consulta`: é serviço indisponível. */
export type ClasseDeRota = 'grava' | 'consulta';

export interface RotaDeC1 {
  metodo: 'GET' | 'POST' | 'DELETE';
  caminho: string;
  classe: ClasseDeRota;
  aceite?: true;
}

export const ROTAS_C1 = {
  entrar: { metodo: 'POST', caminho: `${PREFIXO_DA_API}/sessoes`, classe: 'grava' },
  sair: { metodo: 'DELETE', caminho: `${PREFIXO_DA_API}/sessoes`, classe: 'grava' },
  trocarSenha: { metodo: 'POST', caminho: `${PREFIXO_DA_API}/senhas/troca`, classe: 'grava' },
  /** BR1.10: lê perfis e troca obrigatória; não renova o prazo da sessão. */
  sessaoAtual: { metodo: 'GET', caminho: `${PREFIXO_DA_API}/sessoes/atual`, classe: 'consulta' },
  consultarCpf: {
    metodo: 'POST',
    caminho: `${PREFIXO_DA_API}/clientes/consultas`,
    classe: 'consulta',
  },
  listarProcessos: { metodo: 'GET', caminho: `${PREFIXO_DA_API}/processos`, classe: 'consulta' },
  verProcesso: {
    metodo: 'GET',
    caminho: `${PREFIXO_DA_API}/processos/:idProcesso`,
    classe: 'consulta',
  },
  abrirProcesso: { metodo: 'POST', caminho: `${PREFIXO_DA_API}/processos`, classe: 'grava' },
  decidirProcesso: {
    metodo: 'POST',
    caminho: `${PREFIXO_DA_API}/processos/:idProcesso/decisoes`,
    classe: 'grava',
    aceite: true,
  },
} as const satisfies Record<string, RotaDeC1>;

const texto = (maxLength: number) => ({ type: 'string', maxLength }) as const;

function objeto<P extends Record<string, object>>(
  properties: P,
  required: Array<keyof P & string>,
) {
  return { type: 'object', additionalProperties: false, properties, required } as const;
}

const ID = { type: 'string', pattern: '^[0-9]{1,19}$' } as const;

// Os limites de tamanho abaixo são folgados de propósito: quem informa o erro de
// tamanho campo a campo é a regra de negócio, junto com os demais erros (BR4.4).
const enderecoRecebido = objeto(
  {
    cep: texto(1000),
    logradouro: texto(1000),
    numero: texto(1000),
    complemento: texto(1000),
    bairro: texto(1000),
    cidade: texto(1000),
    uf: texto(1000),
  },
  [],
);

const dadosRecebidos = objeto(
  {
    nome: texto(1000),
    cpf: texto(1000),
    email: texto(1000),
    telefone: texto(1000),
    dataNascimento: texto(1000),
    endereco: enderecoRecebido,
  },
  [],
);

export const ESQUEMAS_DE_PEDIDO = {
  // O login tem no máximo 100 caracteres (security-design.md): maior é campo inválido.
  credenciais: objeto({ login: texto(100), senha: texto(1024) }, ['login', 'senha']),
  trocaDeSenha: objeto({ senhaAtual: texto(1024), novaSenha: texto(1024) }, [
    'senhaAtual',
    'novaSenha',
  ]),
  consultaDeCpf: objeto({ cpf: texto(64) }, ['cpf']),
  abrirProcesso: objeto(
    { dados: dadosRecebidos, acao: { type: 'string', enum: ['enviar'] } as const },
    ['dados', 'acao'],
  ),
  decisao: objeto(
    {
      decisao: { type: 'string', enum: ['aceitar'] } as const,
      versao: { type: 'integer', minimum: 1, maximum: 2147483647 } as const,
    },
    ['decisao', 'versao'],
  ),
  filtroDeProcessos: objeto(
    { status: { type: 'string', enum: STATUS_DO_PROCESSO } as const, idCliente: ID },
    [],
  ),
  parametroIdProcesso: objeto({ idProcesso: texto(64) }, ['idProcesso']),
};

const enderecoRespondido = objeto(
  {
    cep: texto(8),
    logradouro: texto(150),
    numero: texto(20),
    complemento: texto(100),
    bairro: texto(100),
    cidade: texto(100),
    uf: texto(2),
  },
  [],
);

const dadosDoCliente = objeto(
  {
    nome: texto(150),
    cpf: { type: 'string', pattern: '^[0-9]{11}$' } as const,
    email: texto(254),
    telefone: texto(11),
    dataNascimento: { type: 'string', format: 'date' } as const,
    endereco: enderecoRespondido,
  },
  ['nome', 'cpf'],
);

export const ESQUEMAS_DE_RESPOSTA = {
  sessao: objeto(
    {
      idUsuario: ID,
      perfis: { type: 'array', items: { type: 'string', enum: PERFIS } } as const,
      trocaDeSenhaObrigatoria: { type: 'boolean' } as const,
    },
    ['idUsuario', 'perfis', 'trocaDeSenhaObrigatoria'],
  ),
  /** GET /sessoes/atual (BR1.10): nunca devolve o identificador da sessão nem hash. */
  sessaoAtual: objeto(
    {
      idUsuario: ID,
      nome: texto(150),
      perfis: { type: 'array', items: { type: 'string', enum: PERFIS } } as const,
      trocaDeSenhaObrigatoria: { type: 'boolean' } as const,
    },
    ['idUsuario', 'nome', 'perfis', 'trocaDeSenhaObrigatoria'],
  ),
  consultaDeCliente: objeto(
    {
      encontrado: { type: 'boolean' } as const,
      idCliente: ID,
      statusDoCliente: { type: 'string', enum: STATUS_DO_CLIENTE } as const,
    },
    ['encontrado'],
  ),
  processo: objeto(
    {
      idProcesso: ID,
      idCliente: ID,
      tipo: { type: 'string', enum: TIPOS_DE_PROCESSO } as const,
      status: { type: 'string', enum: STATUS_DO_PROCESSO } as const,
      dadosNovos: dadosDoCliente,
      publicacaoIncerta: { type: 'boolean' } as const,
      versao: { type: 'integer', minimum: 1 } as const,
      enviadoPor: texto(1000),
      enviadoEm: { type: 'string', format: 'date-time' } as const,
    },
    ['idProcesso', 'idCliente', 'tipo', 'status', 'dadosNovos', 'publicacaoIncerta', 'versao'],
  ),
  erro: objeto(
    {
      codigo: { type: 'string', enum: CODIGOS_DE_ERRO } as const,
      mensagem: texto(1000),
      campos: {
        type: 'array',
        items: objeto({ campo: texto(100), mensagem: texto(1000) }, ['campo', 'mensagem']),
      } as const,
    },
    ['codigo', 'mensagem'],
  ),
};
