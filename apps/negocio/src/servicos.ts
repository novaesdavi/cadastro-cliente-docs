/** Composição dos cinco blocos do programa de negócio. Usada pela partida e pelos testes. */
import { ServicoDeAcesso, type DependenciasDeAcesso } from './acesso/servico.ts';
import type { Banco } from './banco/banco.ts';
import { ServicoDeClientes } from './clientes/servico.ts';
import {
  criarGeradorDeIdentificador,
  type GeradorDeIdentificador,
} from './comum/identificadores.ts';
import { ServicoDeProcessos } from './processos/servico.ts';
import type { Publicador } from './publicacao/publicador.ts';
import { ServicoDePublicacao, type DependenciasDePublicacao } from './publicacao/servico.ts';

export interface Servicos {
  acesso: ServicoDeAcesso;
  clientes: ServicoDeClientes;
  processos: ServicoDeProcessos;
  publicacao: ServicoDePublicacao;
}

export interface OpcoesDeServicos {
  banco: Banco;
  publicador: Publicador;
  relogio?: () => Date;
  acesso: Omit<DependenciasDeAcesso, 'banco' | 'relogio'>;
  gerarId?: GeradorDeIdentificador;
  publicacao?: Pick<DependenciasDePublicacao, 'prazoDaPublicacaoMs' | 'inicioMaximoMs' | 'vagas'>;
  aposConferenciasDoAceite?: () => Promise<void>;
}

export function montarServicos(opcoes: OpcoesDeServicos): Servicos {
  const relogio = opcoes.relogio ?? (() => new Date());
  const { banco, publicador } = opcoes;
  const publicacao = new ServicoDePublicacao({
    banco,
    publicador,
    relogio,
    ...opcoes.publicacao,
  });
  return {
    acesso: new ServicoDeAcesso({ ...opcoes.acesso, banco, relogio }),
    clientes: new ServicoDeClientes({ banco, relogio }),
    processos: new ServicoDeProcessos({
      banco,
      publicacao,
      relogio,
      gerarId: opcoes.gerarId ?? criarGeradorDeIdentificador(relogio),
      ...(opcoes.aposConferenciasDoAceite
        ? { aposConferenciasDoAceite: opcoes.aposConferenciasDoAceite }
        : {}),
    }),
    publicacao,
  };
}
