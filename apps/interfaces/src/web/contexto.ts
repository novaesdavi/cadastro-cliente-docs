/** Estado compartilhado das telas: API, sessão e navegação. */
import { createContext, useContext } from 'react';
import type { Perfil } from '@cadastro/contratos';
import type { ClienteDaApi, ErroDaApi } from './api.ts';

export interface SessaoDaTela {
  idUsuario: string;
  nome?: string;
  perfis: Perfil[];
  trocaDeSenhaObrigatoria: boolean;
}

export interface ContextoDaTela {
  api: ClienteDaApi;
  sessao: SessaoDaTela;
  navegar(caminho: string): void;
  /** Trata erros comuns: sem sessão leva ao login; sem permissão relê a sessão atual. */
  tratarErroComum(erro: ErroDaApi): void;
  /** Lê a sessão atual de novo (menu e troca obrigatória). */
  recarregarSessao(): Promise<void>;
  /** CPF consultado que abre o cadastro, e o CPF guardado a consultar sozinho. */
  cpfParaCadastro: string | undefined;
  definirCpfParaCadastro(cpf: string | undefined): void;
  cpfAutomatico: string | undefined;
  consumirCpfAutomatico(): void;
}

export const ContextoDasTelas = createContext<ContextoDaTela | undefined>(undefined);

export function useTela(): ContextoDaTela {
  const contexto = useContext(ContextoDasTelas);
  if (!contexto) throw new Error('As telas precisam estar dentro de ContextoDasTelas.');
  return contexto;
}

export const temPerfil = (sessao: SessaoDaTela, perfil: Perfil) => sessao.perfis.includes(perfil);
