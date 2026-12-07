/** Configuração do servidor de interfaces, validada na partida. */
import { fileURLToPath } from 'node:url';
import {
  AMBIENTES,
  LeitorDeAmbiente,
  type Ambiente,
  type Variaveis,
} from '@cadastro/contratos/servidor';

export interface ConfiguracaoDasInterfaces {
  ambiente: Ambiente;
  host: string;
  porta: number;
  tls: { certificado: string; chave: string };
  /** Endereço público do sistema; todo pedido que não é GET precisa vir com este `Origin`. */
  origemPublica: string;
  negocio: { url: URL; ca: string; nomeTls: string };
  diretorioWeb: string;
}

export const DIRETORIO_WEB_PADRAO = fileURLToPath(new URL('../../dist/web', import.meta.url));

export function lerConfiguracao(variaveis: Variaveis): ConfiguracaoDasInterfaces {
  const leitor = new LeitorDeAmbiente(variaveis);
  const ambiente = leitor.um('AMBIENTE', AMBIENTES);

  const origemBruta = leitor.texto('ORIGEM_PUBLICA');
  const origem = URL.parse(origemBruta);
  if (origemBruta && (!origem || origem.protocol !== 'https:' || origem.origin !== origemBruta)) {
    leitor.problemas.push('ORIGEM_PUBLICA deve ser uma origem https, sem caminho nem barra final');
  }

  const urlBruta = leitor.texto('NEGOCIO_URL');
  const url = URL.parse(urlBruta);
  if (urlBruta && (!url || url.protocol !== 'https:')) {
    leitor.problemas.push('NEGOCIO_URL deve ser um endereço https');
  }

  const configuracao = {
    ambiente,
    host: leitor.texto('HOST', '0.0.0.0'),
    porta: leitor.inteiro('PORTA', 3443, 0, 65535),
    tls: { certificado: leitor.texto('TLS_CERTIFICADO'), chave: leitor.texto('TLS_CHAVE') },
    origemPublica: origemBruta,
    ca: leitor.texto('NEGOCIO_CA'),
    nomeTls: leitor.opcional('NEGOCIO_NOME_TLS'),
    diretorioWeb: leitor.texto('DIRETORIO_WEB', DIRETORIO_WEB_PADRAO),
  };
  leitor.concluir();

  const { ca, nomeTls, ...resto } = configuracao;
  return { ...resto, negocio: { url: url as URL, ca, nomeTls: nomeTls ?? (url as URL).hostname } };
}
