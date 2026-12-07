/** Bloco Clientes: consulta de CPF (BR2.1, BR2.3, BR2.4). Só os cadastros deste sistema. */
import { cpfValido, type ConsultaDeCliente } from '@cadastro/contratos';
import type { Banco } from '../banco/banco.ts';
import type { Contexto, UsuarioAutenticado } from '../comum/contexto.ts';
import { ErroDeNegocio } from '../comum/erros.ts';
import * as repositorio from './repositorio.ts';

export class ServicoDeClientes {
  private readonly deps: { banco: Banco; relogio: () => Date };

  constructor(deps: { banco: Banco; relogio: () => Date }) {
    this.deps = deps;
  }

  async consultarCpf(
    usuario: UsuarioAutenticado,
    cpf: string,
    contexto: Contexto,
  ): Promise<ConsultaDeCliente> {
    if (!cpfValido(cpf)) {
      throw new ErroDeNegocio('CPF_INVALIDO', {
        campos: [{ campo: 'cpf', mensagem: 'CPF inválido.' }],
      });
    }
    return this.deps.banco.transacao(contexto.prazo, async (tx) => {
      await repositorio.registrarConsulta(tx, usuario.idSessao, cpf, this.deps.relogio());
      const cliente = await repositorio.buscarPorCpf(tx, cpf);
      if (!cliente) return { encontrado: false };
      return { encontrado: true, idCliente: cliente.idCliente, statusDoCliente: cliente.status };
    });
  }
}
