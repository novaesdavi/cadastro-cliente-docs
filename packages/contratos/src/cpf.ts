/** CPF: BR2.1. */

/** Retira a pontuação usada ao digitar um CPF. Outros caracteres permanecem. */
export function limparCpf(texto: string): string {
  return texto.replace(/[.\-\s]/g, '');
}

function digitoVerificador(base: string): number {
  let soma = 0;
  for (let i = 0; i < base.length; i++) {
    soma += Number(base[i]) * (base.length + 1 - i);
  }
  const resto = (soma * 10) % 11;
  return resto === 10 ? 0 : resto;
}

/** Válido só com 11 dígitos, não todos iguais, e dígitos verificadores corretos. */
export function cpfValido(cpf: string): boolean {
  if (!/^[0-9]{11}$/.test(cpf)) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;
  return (
    digitoVerificador(cpf.slice(0, 9)) === Number(cpf[9]) &&
    digitoVerificador(cpf.slice(0, 10)) === Number(cpf[10])
  );
}

/** Completa nove dígitos com os verificadores. Usado para gerar dados fictícios. */
export function completarCpf(noveDigitos: string): string {
  const comPrimeiro = noveDigitos + digitoVerificador(noveDigitos);
  return comPrimeiro + digitoVerificador(comPrimeiro);
}
