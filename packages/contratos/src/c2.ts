/**
 * Contrato C2: mensagem CadastroAceito publicada no tópico. A chave de cada
 * mensagem é o idCliente. Especificação em apps/negocio/contratos/c2-asyncapi.yaml.
 */
import { TIPOS_DE_PROCESSO } from './dominio.ts';

export const TOPICO_C2 = 'cadastro.clientes.publicados';
export const VERSAO_DA_MENSAGEM = 1;

const texto = { type: 'string' } as const;
const preenchido = { type: 'string', minLength: 1 } as const;
const ID = { type: 'string', pattern: '^[0-9]{1,19}$' } as const;

export const ESQUEMA_C2 = {
  type: 'object',
  additionalProperties: false,
  required: ['versaoDaMensagem', 'idProcesso', 'tipo', 'publicadoEm', 'cliente'],
  properties: {
    versaoDaMensagem: { type: 'integer', const: VERSAO_DA_MENSAGEM },
    idProcesso: ID,
    tipo: { type: 'string', enum: TIPOS_DE_PROCESSO },
    publicadoEm: { type: 'string', format: 'date-time' },
    cliente: {
      type: 'object',
      additionalProperties: false,
      required: ['idCliente', 'cpf', 'nome', 'status'],
      properties: {
        idCliente: ID,
        cpf: { type: 'string', pattern: '^[0-9]{11}$' },
        nome: preenchido,
        email: preenchido,
        telefone: preenchido,
        dataNascimento: { type: 'string', format: 'date' },
        endereco: {
          type: 'object',
          additionalProperties: false,
          properties: {
            cep: texto,
            logradouro: texto,
            numero: texto,
            complemento: texto,
            bairro: texto,
            cidade: texto,
            uf: texto,
          },
        },
        status: { type: 'string', enum: ['ativo', 'cancelado'] },
      },
    },
    // Presentes só nos pedidos (U5); ausentes em novoCadastro.
    mudancas: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: { campo: texto, valorAntes: texto, valorDepois: texto },
      },
    },
    motivo: texto,
  },
} as const;
