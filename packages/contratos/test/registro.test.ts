import { describe, expect, it } from 'vitest';
import {
  CampoDeRegistroProibido,
  ErroDeConfiguracao,
  LeitorDeAmbiente,
  criarRegistrador,
  descreverErro,
} from '../src/servidor/index.ts';

describe('registrador com lista fechada de campos (NFR4.10)', () => {
  it('grava JSON de uma linha com instante, nível, programa e evento', () => {
    const linhas: string[] = [];
    const registro = criarRegistrador('negocio', { write: (l: string) => void linhas.push(l) });
    registro.info('pedido.fim', { idPedido: 'abc', codigoHttp: 200 });
    registro.erro('publicacao.naoConfirmada', { idProcesso: '1', motivoTecnico: 'semResposta' });
    const [primeira, segunda] = linhas.map((l) => JSON.parse(l) as Record<string, unknown>);
    expect(Object.keys(primeira ?? {}).sort()).toEqual(
      ['codigoHttp', 'evento', 'idPedido', 'instante', 'nivel', 'programa'].sort(),
    );
    expect(primeira).toMatchObject({ nivel: 'info', programa: 'negocio', evento: 'pedido.fim' });
    expect(segunda).toMatchObject({ nivel: 'error' });
  });

  it('falha ao receber um campo fora da lista', () => {
    const linhas: string[] = [];
    const registro = criarRegistrador('negocio', { write: (l: string) => void linhas.push(l) });
    expect(() => registro.info('x', { cpf: '52998224725' } as never)).toThrow(
      CampoDeRegistroProibido,
    );
    expect(linhas).toEqual([]);
  });

  it('descreve erros sem a mensagem original', () => {
    const erro = Object.assign(new TypeError('cpf 52998224725 duplicado'), { code: 'E_TESTE' });
    const descricao = descreverErro(erro);
    expect(descricao.tipoErro).toBe('TypeError');
    expect(descricao.codigoErro).toBe('E_TESTE');
    expect(JSON.stringify(descricao)).not.toContain('52998224725');
    expect(descreverErro('texto solto')).toEqual({ tipoErro: 'string' });
  });

  it('a leitura de ambiente acumula todos os problemas antes de falhar', () => {
    const leitor = new LeitorDeAmbiente({ PORTA: 'abc', X_ARQUIVO: 'nao-existe' });
    leitor.texto('OBRIGATORIA');
    leitor.inteiro('PORTA', 1, 1);
    leitor.um('MODO', ['a', 'b'] as const, 'c' as 'a');
    leitor.opcional('X');
    expect(() => leitor.concluir()).toThrow(ErroDeConfiguracao);
    expect(leitor.problemas).toHaveLength(4);
  });
});
