import { limparCpf } from '@cadastro/contratos';

export function formatarCpf(cpf: string): string {
  return /^\d{11}$/.test(cpf) ? cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : cpf;
}

export function formatarDataHora(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Sao_Paulo',
  }).format(data);
}

export function formatarData(aaaaMmDd: string): string {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(aaaaMmDd);
  return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : aaaaMmDd;
}

export { limparCpf };
