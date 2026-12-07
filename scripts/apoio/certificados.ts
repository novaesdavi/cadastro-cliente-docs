/**
 * Certificados de desenvolvimento: uma autoridade própria e um certificado
 * para cada programa, todos para localhost. Valem só para o ambiente local e
 * para os testes; nunca vão para um ambiente publicado.
 */
import selfsigned from 'selfsigned';

export interface ParDeChaves {
  cert: string;
  key: string;
}

export interface CertificadosDeDesenvolvimento {
  ca: string;
  negocio: ParDeChaves;
  interfaces: ParDeChaves;
}

const NOMES = [
  { type: 2 as const, value: 'localhost' },
  { type: 7 as const, ip: '127.0.0.1' },
  { type: 7 as const, ip: '::1' },
];

export async function gerarCertificadosDeDesenvolvimento(
  diasDeValidade = 90,
): Promise<CertificadosDeDesenvolvimento> {
  const inicio = new Date();
  const fim = new Date(inicio.getTime() + diasDeValidade * 24 * 60 * 60_000);
  const validade = { notBeforeDate: new Date(inicio.getTime() - 60_000), notAfterDate: fim };

  const autoridade = await selfsigned.generate(
    [{ name: 'commonName', value: 'Autoridade de desenvolvimento do cadastro' }],
    {
      algorithm: 'sha256',
      ...validade,
      extensions: [
        { name: 'basicConstraints', cA: true, critical: true },
        { name: 'keyUsage', keyCertSign: true, cRLSign: true, critical: true },
      ],
    },
  );

  const emitir = async (): Promise<ParDeChaves> => {
    const par = await selfsigned.generate([{ name: 'commonName', value: 'localhost' }], {
      algorithm: 'sha256',
      ...validade,
      ca: { key: autoridade.private, cert: autoridade.cert },
      extensions: [
        { name: 'basicConstraints', cA: false, critical: true },
        { name: 'keyUsage', digitalSignature: true, keyEncipherment: true, critical: true },
        { name: 'extKeyUsage', serverAuth: true },
        { name: 'subjectAltName', altNames: NOMES },
      ],
    });
    return { cert: par.cert, key: par.private };
  };

  return { ca: autoridade.cert, negocio: await emitir(), interfaces: await emitir() };
}
