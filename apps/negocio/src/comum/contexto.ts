import type { Registrador } from '@cadastro/contratos/servidor';
import type { Prazo } from './prazo.ts';

/** O que cada operação recebe do pedido: o prazo e o registrador já com o idPedido. */
export interface Contexto {
  prazo: Prazo;
  registro: Registrador;
}

/** Usuário autenticado, lido do banco a cada chamada (BR1.9). */
export interface UsuarioAutenticado {
  idUsuario: string;
  idSessao: string;
  /** Só vem na leitura da sessão atual, que consulta o nome. */
  nome?: string;
  perfis: Array<'setorDeCadastro' | 'backoffice'>;
  trocaDeSenhaPendente: boolean;
}
