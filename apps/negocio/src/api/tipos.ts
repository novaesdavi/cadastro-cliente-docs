/** Tipos compartilhados da API do negócio. */
import type { Perfil } from '@cadastro/contratos';
import type { Registrador } from '@cadastro/contratos/servidor';
import type { Contexto, UsuarioAutenticado } from '../comum/contexto.ts';

/** Declaração de autorização de uma rota. Rota sem declaração impede a partida (NFR4.5). */
export type Autorizacao =
  | { publica: true }
  | {
      publica?: false;
      /** Perfis que podem chamar; qualquer um deles basta. */
      perfis: readonly Perfil[];
      /** Padrão: exige a troca da senha inicial concluída (BR1.4). */
      exigeTrocaConcluida?: boolean;
      /** Padrão: renova o prazo da sessão. A leitura da sessão atual não renova (BR1.10). */
      renova?: boolean;
    };

import type { EntradaDaMatriz } from './servidor.ts';

declare module 'fastify' {
  interface FastifyInstance {
    matrizDeAutorizacao: EntradaDaMatriz[];
  }
  interface FastifyContextConfig {
    autorizacao?: Autorizacao;
    /** Classe de reliability-design.md: `grava` ou `consulta`. */
    classe?: 'grava' | 'consulta';
    /** O aceite tem o prazo maior (14 s). */
    aceite?: boolean;
  }
  interface FastifyRequest {
    idPedido: string;
    contexto: Contexto;
    usuario?: UsuarioAutenticado;
    registroDoPedido: Registrador;
    inicioDoPedido: number;
    idConsulta?: string;
    codigoDeErro?: string;
  }
}

export const PERFIS_DE_TODOS = ['setorDeCadastro', 'backoffice'] as const;
