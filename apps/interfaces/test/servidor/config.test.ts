/** Configuração do servidor de interfaces, validada na partida (NFR4.8). */
import { describe, expect, it } from 'vitest';
import { lerConfiguracao } from '../../src/servidor/config.ts';

const base = {
  AMBIENTE: 'local',
  TLS_CERTIFICADO: 'certificado',
  TLS_CHAVE: 'chave',
  ORIGEM_PUBLICA: 'https://cadastro.exemplo.test',
  NEGOCIO_URL: 'https://negocio.interno:3443',
  NEGOCIO_CA: 'autoridade',
};

describe('configuração das interfaces', () => {
  it('lê os valores, aplica os padrões e usa o nome do servidor do negócio para conferir o certificado', () => {
    const config = lerConfiguracao(base);
    expect(config).toMatchObject({
      ambiente: 'local',
      porta: 3443,
      origemPublica: 'https://cadastro.exemplo.test',
      negocio: { ca: 'autoridade', nomeTls: 'negocio.interno' },
    });
    expect(config.negocio.url.href).toBe('https://negocio.interno:3443/');
    expect(lerConfiguracao({ ...base, NEGOCIO_NOME_TLS: 'negocio' }).negocio.nomeTls).toBe(
      'negocio',
    );
  });

  it('recusa origem com caminho, endereço sem https e variáveis faltando, mostrando tudo junto', () => {
    expect(() =>
      lerConfiguracao({ ...base, ORIGEM_PUBLICA: 'https://exemplo.test/app' }),
    ).toThrowError(/ORIGEM_PUBLICA/);
    expect(() => lerConfiguracao({ ...base, NEGOCIO_URL: 'http://negocio:3443' })).toThrowError(
      /NEGOCIO_URL/,
    );
    expect(() => lerConfiguracao({ AMBIENTE: 'local' })).toThrowError(
      /TLS_CERTIFICADO.*NEGOCIO_CA/s,
    );
    expect(() => lerConfiguracao({ ...base, AMBIENTE: 'teste' })).toThrowError(/AMBIENTE/);
  });
});
