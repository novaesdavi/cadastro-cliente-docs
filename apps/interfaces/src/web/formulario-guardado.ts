/**
 * Formulário guardado durante um novo login (functional-spec.md, F1).
 * Fica só na memória da página: nunca em localStorage, sessionStorage, cookie,
 * endereço ou registro (security-design.md). É descartado ao enviar com
 * sucesso, ao sair, ao fechar a página ou quando entra outro usuário.
 */
export interface DadosDoFormulario {
  nome: string;
  email: string;
  telefone: string;
  dataNascimento: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  uf: string;
}

export const FORMULARIO_VAZIO: DadosDoFormulario = {
  nome: '',
  email: '',
  telefone: '',
  dataNascimento: '',
  cep: '',
  logradouro: '',
  numero: '',
  complemento: '',
  bairro: '',
  cidade: '',
  uf: '',
};

interface Guardado {
  idUsuario: string;
  cpf: string;
  dados: DadosDoFormulario;
}

let guardado: Guardado | undefined;

export function guardarFormulario(idUsuario: string, cpf: string, dados: DadosDoFormulario): void {
  guardado = { idUsuario, cpf, dados: { ...dados } };
}

export function lerFormularioGuardado(): Guardado | undefined {
  return guardado;
}

export function descartarFormularioGuardado(): void {
  guardado = undefined;
}

/** Só devolve o que foi guardado para o mesmo usuário; para outro, descarta. */
export function formularioDoUsuario(idUsuario: string): Guardado | undefined {
  if (guardado && guardado.idUsuario !== idUsuario) guardado = undefined;
  return guardado;
}
