/** Mensagem CadastroAceito do contrato C2 (BR6.1, BR6.2). */
import {
  CAMPOS_DE_ENDERECO,
  VERSAO_DA_MENSAGEM,
  type Endereco,
  type MensagemCadastroAceito,
  type Processo,
} from '@cadastro/contratos';

/** Campos não preenchidos são omitidos; no novo cadastro não há `mudancas`. */
export function montarMensagem(processo: Processo, publicadoEm: Date): MensagemCadastroAceito {
  const { nome, cpf, email, telefone, dataNascimento, endereco } = processo.dadosNovos;
  const enderecoPreenchido: Endereco = {};
  for (const campo of CAMPOS_DE_ENDERECO) {
    const valor = endereco?.[campo];
    if (valor) enderecoPreenchido[campo] = valor;
  }
  return {
    versaoDaMensagem: VERSAO_DA_MENSAGEM,
    idProcesso: processo.idProcesso,
    tipo: processo.tipo,
    publicadoEm: publicadoEm.toISOString(),
    cliente: {
      idCliente: processo.idCliente,
      cpf,
      nome,
      ...(email ? { email } : {}),
      ...(telefone ? { telefone } : {}),
      ...(dataNascimento ? { dataNascimento } : {}),
      ...(Object.keys(enderecoPreenchido).length ? { endereco: enderecoPreenchido } : {}),
      status: 'ativo',
    },
  };
}
