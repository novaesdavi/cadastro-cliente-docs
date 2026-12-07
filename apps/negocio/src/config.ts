/** Configuração do programa de negócio, validada na partida. */
import {
  AMBIENTES,
  LeitorDeAmbiente,
  type Ambiente,
  type Variaveis,
} from '@cadastro/contratos/servidor';
import { PARAMETROS_ARGON2_MINIMOS, type ParametrosArgon2 } from './acesso/senha.ts';

export const TOPICO_PADRAO = 'cadastro.clientes.publicados';

export interface ConfiguracaoDoBanco {
  host: string;
  porta: number;
  nome: string;
  usuario: string;
  senha: string;
  /** `verify-full` é obrigatório nos ambientes publicados (NFR4.7). */
  tls: 'verify-full' | 'desligado';
  ca?: string | undefined;
}

export interface ConfiguracaoDoTopico {
  brokers: string[];
  nome: string;
  autenticacao: 'iam' | 'nenhuma';
  regiao?: string | undefined;
}

export interface ConfiguracaoDoNegocio {
  ambiente: Ambiente;
  host: string;
  porta: number;
  tls: { certificado: string; chave: string };
  banco: ConfiguracaoDoBanco;
  topico: ConfiguracaoDoTopico;
  argon2: ParametrosArgon2;
  limitador: { concorrencia: number; fila: number; esperaMs: number };
  /** Só no ambiente local: tópico em memória, para a verificação de ponta a ponta sem Kafka. */
  topicoSimulado: boolean;
}

export function lerConfiguracaoDoBanco(
  leitor: LeitorDeAmbiente,
  ambiente: Ambiente,
): ConfiguracaoDoBanco {
  const tls = leitor.um('BANCO_TLS', ['verify-full', 'desligado'] as const, 'verify-full');
  const ca = leitor.opcional('BANCO_CA');
  if (ambiente !== 'local' && tls !== 'verify-full') {
    leitor.problemas.push('ambiente publicado exige BANCO_TLS=verify-full');
  }
  if (tls === 'verify-full' && !ca) {
    leitor.problemas.push('BANCO_TLS=verify-full exige BANCO_CA (ou BANCO_CA_ARQUIVO)');
  }
  return {
    host: leitor.texto('BANCO_HOST'),
    porta: leitor.inteiro('BANCO_PORTA', 5432, 1, 65535),
    nome: leitor.texto('BANCO_NOME', 'cadastro'),
    usuario: leitor.texto('BANCO_USUARIO'),
    senha: leitor.texto('BANCO_SENHA'),
    tls,
    ca,
  };
}

export function lerConfiguracaoDoTopico(
  leitor: LeitorDeAmbiente,
  ambiente: Ambiente,
): ConfiguracaoDoTopico {
  const autenticacao = leitor.um('TOPICO_AUTENTICACAO', ['iam', 'nenhuma'] as const, 'iam');
  if (ambiente !== 'local' && autenticacao !== 'iam') {
    leitor.problemas.push('ambiente publicado exige TOPICO_AUTENTICACAO=iam (cifra e IAM)');
  }
  const regiao = leitor.opcional('AWS_REGION');
  if (autenticacao === 'iam' && !regiao) {
    leitor.problemas.push('TOPICO_AUTENTICACAO=iam exige AWS_REGION');
  }
  const brokers = leitor
    .texto(
      'TOPICO_BROKERS',
      leitor.opcional('TOPICO_SIMULADO') === 'sim' ? 'simulado:0' : undefined,
    )
    .split(',')
    .map((b) => b.trim())
    .filter(Boolean);
  return { brokers, nome: leitor.texto('TOPICO_NOME', TOPICO_PADRAO), autenticacao, regiao };
}

export function lerParametrosArgon2(leitor: LeitorDeAmbiente): ParametrosArgon2 {
  // Os parâmetros podem subir, nunca descer abaixo dos do desenho (NFR4.2).
  const min = PARAMETROS_ARGON2_MINIMOS;
  return {
    memoriaKiB: leitor.inteiro('ARGON2_MEMORIA_KIB', min.memoriaKiB, min.memoriaKiB),
    iteracoes: leitor.inteiro('ARGON2_ITERACOES', min.iteracoes, min.iteracoes),
    paralelismo: leitor.inteiro('ARGON2_PARALELISMO', min.paralelismo, min.paralelismo),
  };
}

export function lerConfiguracao(variaveis: Variaveis): ConfiguracaoDoNegocio {
  const leitor = new LeitorDeAmbiente(variaveis);
  const ambiente = leitor.um('AMBIENTE', AMBIENTES);
  const configuracao: ConfiguracaoDoNegocio = {
    ambiente,
    host: leitor.texto('HOST', '0.0.0.0'),
    porta: leitor.inteiro('PORTA', 3443, 0, 65535),
    tls: {
      certificado: leitor.texto('TLS_CERTIFICADO'),
      chave: leitor.texto('TLS_CHAVE'),
    },
    banco: lerConfiguracaoDoBanco(leitor, ambiente),
    topico: lerConfiguracaoDoTopico(leitor, ambiente),
    argon2: lerParametrosArgon2(leitor),
    limitador: {
      concorrencia: leitor.inteiro('LIMITADOR_CONCORRENCIA', 2, 1, 64),
      fila: leitor.inteiro('LIMITADOR_FILA', 20, 0, 1000),
      esperaMs: leitor.inteiro('LIMITADOR_ESPERA_MS', 2000, 1, 10000),
    },
    topicoSimulado: leitor.um('TOPICO_SIMULADO', ['sim', 'nao'] as const, 'nao') === 'sim',
  };
  if (configuracao.topicoSimulado && ambiente !== 'local') {
    leitor.problemas.push('TOPICO_SIMULADO só é permitido no ambiente local');
  }
  leitor.concluir();
  return configuracao;
}
