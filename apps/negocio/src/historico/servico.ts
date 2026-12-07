/**
 * Bloco Historico (BR6.6): os registros de cada mudança, gravados na mesma
 * transação da mudança. A marca de publicação e as sessões não entram.
 */
import { camposPreenchidos, type DadosDoCliente } from '@cadastro/contratos';
import type { NovoRegistro } from './repositorio.ts';

export interface OrigemDoRegistro {
  idCliente: string;
  idProcesso: string;
  cpf: string;
  idUsuario: string;
  dataHora: Date;
}

function criar(origem: OrigemDoRegistro) {
  const { cpf, ...resto } = origem;
  return (
    tipoRegistro: NovoRegistro['tipoRegistro'],
    campo: string,
    valorAntes: string | undefined,
    valorDepois: string | undefined,
  ): NovoRegistro => ({
    ...resto,
    cpfDoCliente: cpf,
    tipoRegistro,
    campo,
    valorAntes,
    valorDepois,
  });
}

export function registrosDoEnvio(origem: OrigemDoRegistro, dados: DadosDoCliente): NovoRegistro[] {
  const registro = criar(origem);
  return [
    registro('statusDoCliente', 'statusDoCliente', undefined, 'novo'),
    registro('statusDoProcesso', 'statusDoProcesso', undefined, 'enviadoParaBackoffice'),
    ...camposPreenchidos(dados).map(([campo, valor]) =>
      registro('campoProposto', campo, undefined, valor),
    ),
  ];
}

export function registrosDoAceite(
  origem: OrigemDoRegistro,
  anteriores: Record<string, string | null>,
  dados: DadosDoCliente,
): NovoRegistro[] {
  const registro = criar(origem);
  return [
    registro(
      'statusDoProcesso',
      'statusDoProcesso',
      'enviadoParaBackoffice',
      'aceitoEnviadoParaProcessamento',
    ),
    registro('statusDoCliente', 'statusDoCliente', 'novo', 'ativo'),
    ...camposPreenchidos(dados).map(([campo, valor]) =>
      registro('campoAtual', campo, anteriores[campo] ?? undefined, valor),
    ),
  ];
}
