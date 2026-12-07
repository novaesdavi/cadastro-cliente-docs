/** Textos mostrados para cada erro, por operação (reliability-design.md, "Contrato de erro"). */
import type { CodigoDeErro } from '@cadastro/contratos';
import type { ErroDaApi } from './api.ts';

export type Operacao =
  'entrar' | 'sair' | 'trocarSenha' | 'consultar' | 'enviar' | 'aceitar' | 'ler';

const RESULTADO_DESCONHECIDO: Record<Operacao, string> = {
  aceitar:
    'Não foi possível saber o resultado. Abra o processo e veja o status antes de aceitar de novo. Se já foi aceito, um novo aceite informará que o processo já foi decidido.',
  enviar:
    'Não foi possível saber o resultado. Consulte o CPF antes de enviar de novo. O que você digitou foi mantido.',
  entrar: 'Não foi possível saber o resultado. Tente de novo.',
  sair: 'Não foi possível saber o resultado. Tente de novo.',
  trocarSenha:
    'Não foi possível saber o resultado. Entre com a senha nova; se não funcionar, entre com a anterior.',
  consultar: 'Serviço indisponível. Tente de novo.',
  ler: 'Serviço indisponível. Tente de novo.',
};

/** Texto da tela para um erro. A tela decide sempre pelo `codigo`, nunca pelo status. */
export function mensagemDoErro(erro: ErroDaApi, operacao: Operacao): string {
  if (erro.codigo === 'RESULTADO_DESCONHECIDO') return RESULTADO_DESCONHECIDO[operacao];
  if (erro.codigo === 'SERVICO_INDISPONIVEL' && operacao === 'consultar') {
    return 'Serviço indisponível. Não foi possível consultar. Tente de novo.';
  }
  return erro.mensagem;
}

export const CODIGOS_QUE_LEVAM_AO_LOGIN: readonly CodigoDeErro[] = ['SEM_SESSAO'];

export const NOMES_DE_STATUS_DO_PROCESSO: Record<string, string> = {
  rascunho: 'Rascunho',
  enviadoParaBackoffice: 'Enviado para Backoffice',
  devolvidoParaCorrecao: 'Devolvido para correção',
  aceitoEnviadoParaProcessamento: 'Aceito e enviado para processamento',
  alteracoesDescartadas: 'Alterações descartadas',
};

export const NOMES_DE_STATUS_DO_CLIENTE: Record<string, string> = {
  novo: 'Novo',
  ativo: 'Ativo',
  cancelado: 'Cancelado',
};

export const ROTULOS_DOS_CAMPOS: Record<string, string> = {
  nome: 'Nome',
  cpf: 'CPF',
  email: 'E-mail',
  telefone: 'Telefone',
  dataNascimento: 'Data de nascimento',
  'endereco.cep': 'CEP',
  'endereco.logradouro': 'Logradouro',
  'endereco.numero': 'Número',
  'endereco.complemento': 'Complemento',
  'endereco.bairro': 'Bairro',
  'endereco.cidade': 'Cidade',
  'endereco.uf': 'UF',
};
