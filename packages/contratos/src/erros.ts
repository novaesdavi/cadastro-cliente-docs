/** Códigos e formato do esquema `Erro` do contrato C1 (com os ajustes de U1). */

export const CODIGOS_DE_ERRO = [
  'CREDENCIAIS_INVALIDAS',
  'SEM_SESSAO',
  'TROCA_DE_SENHA_OBRIGATORIA',
  'SENHA_FORA_DA_REGRA',
  'LINK_INVALIDO',
  'SEM_PERMISSAO',
  'SEPARACAO_DE_FUNCOES',
  'CAMPO_INVALIDO',
  'CPF_INVALIDO',
  'MOTIVO_OBRIGATORIO',
  'CADASTRO_JA_INICIADO',
  'PROCESSO_ABERTO',
  'CLIENTE_NOVO_SEM_PEDIDO',
  'PROCESSO_EM_ANALISE',
  'CONFLITO_DE_VERSAO',
  'PROCESSO_JA_DECIDIDO',
  'PUBLICACAO_PENDENTE',
  'PUBLICACAO_FALHOU',
  'PUBLICACAO_INCERTA',
  'NAO_ENCONTRADO',
  // Acrescentados por security-design.md e reliability-design.md (só acrescentam).
  'SERVICO_OCUPADO',
  'SERVICO_INDISPONIVEL',
  'ERRO_INTERNO',
  'RESULTADO_DESCONHECIDO',
] as const;

export type CodigoDeErro = (typeof CODIGOS_DE_ERRO)[number];

export interface ErroDeCampo {
  campo: string;
  mensagem: string;
}

export interface CorpoDeErro {
  codigo: CodigoDeErro;
  mensagem: string;
  campos?: ErroDeCampo[];
}

/** Status HTTP de cada código. 502 no repasse e 413/415 usam um desses códigos. */
export const STATUS_DO_ERRO: Record<CodigoDeErro, number> = {
  CREDENCIAIS_INVALIDAS: 401,
  SEM_SESSAO: 401,
  TROCA_DE_SENHA_OBRIGATORIA: 403,
  SENHA_FORA_DA_REGRA: 400,
  LINK_INVALIDO: 400,
  SEM_PERMISSAO: 403,
  SEPARACAO_DE_FUNCOES: 403,
  CAMPO_INVALIDO: 400,
  CPF_INVALIDO: 400,
  MOTIVO_OBRIGATORIO: 400,
  CADASTRO_JA_INICIADO: 409,
  PROCESSO_ABERTO: 409,
  CLIENTE_NOVO_SEM_PEDIDO: 409,
  PROCESSO_EM_ANALISE: 409,
  CONFLITO_DE_VERSAO: 409,
  PROCESSO_JA_DECIDIDO: 409,
  PUBLICACAO_PENDENTE: 409,
  PUBLICACAO_FALHOU: 503,
  PUBLICACAO_INCERTA: 504,
  NAO_ENCONTRADO: 404,
  SERVICO_OCUPADO: 503,
  SERVICO_INDISPONIVEL: 503,
  ERRO_INTERNO: 500,
  RESULTADO_DESCONHECIDO: 500,
};

/** Mensagens padrão. Não levam valores recebidos nem dados do cadastro. */
export const MENSAGEM_DO_ERRO: Record<CodigoDeErro, string> = {
  CREDENCIAIS_INVALIDAS: 'Login ou senha inválidos.',
  SEM_SESSAO: 'Sua sessão acabou. Entre novamente.',
  TROCA_DE_SENHA_OBRIGATORIA: 'Troque a senha inicial antes de continuar.',
  SENHA_FORA_DA_REGRA: 'A nova senha deve ter pelo menos 8 caracteres e ser diferente da atual.',
  LINK_INVALIDO: 'Link inválido.',
  SEM_PERMISSAO: 'Você não tem permissão para esta ação.',
  SEPARACAO_DE_FUNCOES: 'Quem enviou o processo não pode decidi-lo.',
  CAMPO_INVALIDO: 'Corrija os campos indicados.',
  CPF_INVALIDO: 'CPF inválido.',
  MOTIVO_OBRIGATORIO: 'Informe o motivo.',
  CADASTRO_JA_INICIADO: 'Cadastro já iniciado para este CPF.',
  PROCESSO_ABERTO: 'Já existe um processo aberto para este cliente.',
  CLIENTE_NOVO_SEM_PEDIDO: 'Cliente novo não aceita pedidos.',
  PROCESSO_EM_ANALISE: 'O processo está em análise.',
  CONFLITO_DE_VERSAO: 'O processo mudou desde que você o abriu. Abra-o novamente.',
  PROCESSO_JA_DECIDIDO: 'Este processo já foi decidido.',
  PUBLICACAO_PENDENTE: 'Há uma publicação pendente para este processo.',
  PUBLICACAO_FALHOU:
    'A entrega ao tópico não foi confirmada. Nenhum status mudou; é preciso aceitar novamente.',
  PUBLICACAO_INCERTA: 'Não se sabe se a entrega ao tópico aconteceu.',
  NAO_ENCONTRADO: 'Registro não encontrado.',
  SERVICO_OCUPADO: 'Muitas entradas no momento. Tente de novo em instantes.',
  SERVICO_INDISPONIVEL: 'Serviço indisponível. Nada foi gravado nesta etapa. Tente de novo.',
  ERRO_INTERNO: 'Ocorreu um erro. Tente de novo.',
  RESULTADO_DESCONHECIDO: 'Não foi possível saber o resultado da operação.',
};

export const MENSAGEM_ACEITE_NAO_CONCLUIDO = 'O aceite não foi concluído. Tente aceitar novamente.';

/** Aceite com a publicação confirmada e a gravação final falha (BR5.1, NFR8.5). */
export const MENSAGEM_PUBLICADO_SEM_GRAVACAO =
  'A mensagem foi publicada, mas o aceite não foi gravado. Aceite novamente.';

export function ehCodigoDeErro(valor: unknown): valor is CodigoDeErro {
  return typeof valor === 'string' && (CODIGOS_DE_ERRO as readonly string[]).includes(valor);
}
