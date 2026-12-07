/** Validador de esquemas JSON dos testes (Ajv 8 é dependência de desenvolvimento deste pacote). */
import { Ajv } from 'ajv';
import ajvFormats from 'ajv-formats';

export function criarAjv(): Ajv {
  const instancia = new Ajv({ allErrors: true, strict: false });
  ajvFormats.default(instancia);
  return instancia;
}
