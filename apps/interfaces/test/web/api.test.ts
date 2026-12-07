/** Cliente da API no navegador: formato de erro, prazos e ausência de repetição. */
import { describe, expect, it } from 'vitest';
import { criarClienteDaApi } from '../../src/web/api.ts';
import { mensagemDoErro } from '../../src/web/mensagens.ts';

const resposta = (status: number, corpo: string) =>
  Promise.resolve(new Response(corpo, { status, headers: { 'content-type': 'application/json' } }));

describe('cliente da API', () => {
  it('envia o cabeçalho próprio só nos pedidos que não são GET, com o idConsulta, e lê respostas 204 e JSON', async () => {
    const pedidos: Array<{ url: string; init: RequestInit }> = [];
    const api = criarClienteDaApi((url, init) => {
      pedidos.push({ url: String(url), init: init ?? {} });
      return init?.method === 'DELETE'
        ? Promise.resolve(new Response(null, { status: 204 }))
        : resposta(200, '{"a":1}');
    });
    const lido = await api.chamar({
      metodo: 'GET',
      caminho: '/api/v1/x',
      classe: 'consulta',
      idConsulta: 'abc',
    });
    const sair = await api.chamar({
      metodo: 'DELETE',
      caminho: '/api/v1/sessoes',
      classe: 'grava',
    });
    expect(lido).toEqual({ ok: true, status: 200, dados: { a: 1 } });
    expect(sair).toEqual({ ok: true, status: 204, dados: undefined });
    const cabecalhosGet = pedidos[0]!.init.headers as Record<string, string>;
    const cabecalhosDelete = pedidos[1]!.init.headers as Record<string, string>;
    expect(cabecalhosGet['x-requisicao']).toBeUndefined();
    expect(cabecalhosGet['x-id-consulta']).toBe('abc');
    expect(cabecalhosDelete['x-requisicao']).toBe('interface');
    expect(pedidos[0]!.init.credentials).toBe('same-origin');
  });

  it('erro no formato do sistema é entregue como veio; em consulta, resultado desconhecido vira serviço indisponível', async () => {
    const corpo = JSON.stringify({
      codigo: 'CAMPO_INVALIDO',
      mensagem: 'Corrija os campos indicados.',
      campos: [{ campo: 'nome', mensagem: 'Preencha este campo.' }],
    });
    const api = criarClienteDaApi(() => resposta(400, corpo));
    expect(
      await api.chamar({ metodo: 'POST', caminho: '/api/v1/processos', classe: 'grava' }),
    ).toEqual({
      ok: false,
      erro: {
        codigo: 'CAMPO_INVALIDO',
        mensagem: 'Corrija os campos indicados.',
        campos: [{ campo: 'nome', mensagem: 'Preencha este campo.' }],
        status: 400,
      },
    });
    const desconhecido = criarClienteDaApi(() =>
      resposta(502, JSON.stringify({ codigo: 'RESULTADO_DESCONHECIDO', mensagem: 'x' })),
    );
    const r = await desconhecido.chamar({
      metodo: 'GET',
      caminho: '/api/v1/processos',
      classe: 'consulta',
    });
    expect(r).toMatchObject({ ok: false, erro: { codigo: 'SERVICO_INDISPONIVEL' } });
  });

  it('falha de rede, corpo fora do formato (como o de um balanceador) e 504 viram desconhecido na gravação e indisponível na consulta, sem repetir', async () => {
    let chamadas = 0;
    const rede = criarClienteDaApi(() => {
      chamadas++;
      return Promise.reject(new TypeError('falha'));
    });
    const html = criarClienteDaApi(() => {
      chamadas++;
      return resposta(504, '<html>Gateway Timeout</html>');
    });
    for (const api of [rede, html]) {
      expect(
        await api.chamar({ metodo: 'POST', caminho: '/api/v1/processos', classe: 'grava' }),
      ).toMatchObject({
        ok: false,
        erro: { codigo: 'RESULTADO_DESCONHECIDO' },
      });
      expect(
        await api.chamar({ metodo: 'GET', caminho: '/api/v1/processos', classe: 'consulta' }),
      ).toMatchObject({
        ok: false,
        erro: { codigo: 'SERVICO_INDISPONIVEL' },
      });
    }
    expect(chamadas).toBe(4);
  });

  it('as mensagens de resultado desconhecido dependem da operação', () => {
    const erro = { codigo: 'RESULTADO_DESCONHECIDO', mensagem: 'x', status: 502 } as const;
    expect(mensagemDoErro(erro, 'aceitar')).toContain('veja o status antes de aceitar de novo');
    expect(mensagemDoErro(erro, 'enviar')).toContain('Consulte o CPF antes de enviar de novo');
    expect(mensagemDoErro(erro, 'entrar')).toBe(
      'Não foi possível saber o resultado. Tente de novo.',
    );
    expect(mensagemDoErro(erro, 'trocarSenha')).toContain('Entre com a senha nova');
  });
});
