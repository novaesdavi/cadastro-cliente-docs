// @vitest-environment jsdom
/** Telas: fluxos F1 a F5, perfis e estados de erro (Testing Library). */
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { descartarFormularioGuardado } from '../../src/web/formulario-guardado.ts';
import { ApiFalsa, abrir, adiada, falha, ok, processoDe, sessaoDe } from './apoio.tsx';

const CPF = '52998224725';
const id = (testid: string) => screen.getByTestId(testid);
const talvez = (testid: string) => screen.queryByTestId(testid);

afterEach(() => {
  cleanup();
  descartarFormularioGuardado();
});

describe('entrada, menu por perfil e troca de senha (F1)', () => {
  it('sem sessão mostra o login; entrar abre a tela do perfil e o menu esconde o que o perfil não pode usar', async () => {
    const api = new ApiFalsa()
      .rota('GET /api/v1/sessoes/atual', falha('SEM_SESSAO', 401))
      .rota(
        'POST /api/v1/sessoes',
        ok({ idUsuario: '1', perfis: ['setorDeCadastro'], trocaDeSenhaObrigatoria: false }),
      );
    abrir(api);
    const usuario = userEvent.setup();
    await usuario.type(await screen.findByTestId('login-campo-login'), ' ana ');
    await usuario.type(id('login-campo-senha'), 'segredo123');
    await usuario.click(id('login-entrar'));
    expect(await screen.findByRole('heading', { name: 'Consultar CPF' })).toBeTruthy();
    expect(id('menu-consulta')).toBeTruthy();
    expect(talvez('menu-fila')).toBeNull();
    expect(api.chamadasDe('POST /api/v1/sessoes')[0]?.corpo).toEqual({
      login: 'ana',
      senha: 'segredo123',
    });
    expect(window.location.pathname).toBe('/consulta');
  });

  it('credenciais recusadas mostram a mensagem, limpam a senha e não revelam o motivo; o botão fica desativado durante a chamada', async () => {
    const espera = adiada();
    const api = new ApiFalsa()
      .rota('GET /api/v1/sessoes/atual', falha('SEM_SESSAO', 401))
      .rota('POST /api/v1/sessoes', espera.resposta);
    abrir(api);
    const usuario = userEvent.setup();
    await usuario.type(await screen.findByTestId('login-campo-login'), 'ana');
    await usuario.type(id('login-campo-senha'), 'errada');
    await usuario.click(id('login-entrar'));
    expect((id('login-entrar') as HTMLButtonElement).disabled).toBe(true);
    espera.resolver(falha('CREDENCIAIS_INVALIDAS', 401));
    expect((await screen.findByTestId('login-erro')).textContent).toBe('Login ou senha inválidos.');
    expect((id('login-campo-senha') as HTMLInputElement).value).toBe('');
  });

  it('o Backoffice vê só a fila; quem tem os dois perfis vê as duas opções e abre a consulta', async () => {
    abrir(new ApiFalsa().rota('GET /api/v1/sessoes/atual', sessaoDe(['backoffice'])), '/consulta');
    await screen.findByTestId('menu-fila');
    expect(talvez('menu-consulta')).toBeNull();
    // /consulta não é do perfil: mostra o início, não a tela.
    expect(talvez('consulta-cpf')).toBeNull();
    cleanup();
    abrir(
      new ApiFalsa().rota('GET /api/v1/sessoes/atual', sessaoDe(['setorDeCadastro', 'backoffice'])),
      '/consulta',
    );
    await screen.findByTestId('menu-fila');
    expect(id('menu-consulta')).toBeTruthy();
    expect(id('consulta-cpf')).toBeTruthy();
  });

  it('com troca obrigatória a única tela é a de troca, e depois dela a sessão é relida', async () => {
    let troca = true;
    const api = new ApiFalsa()
      .rota('GET /api/v1/sessoes/atual', () => sessaoDe(['setorDeCadastro'], { troca }))
      .rota('POST /api/v1/senhas/troca', () => {
        troca = false;
        return ok(undefined, 204);
      });
    abrir(api, '/consulta');
    await screen.findByTestId('troca-obrigatoria');
    expect(talvez('menu-consulta')).toBeNull();
    expect(talvez('consulta-cpf')).toBeNull();
    const usuario = userEvent.setup();
    await usuario.type(id('troca-senha-atual'), 'inicial-123');
    await usuario.type(id('troca-nova-senha'), 'nova-senha-456');
    await usuario.type(id('troca-confirmacao'), 'outra-coisa');
    await usuario.click(id('troca-enviar'));
    expect(id('troca-erro').textContent).toContain('diferente');
    expect(api.chamadasDe('POST /api/v1/senhas/troca')).toHaveLength(0);
    await usuario.clear(id('troca-confirmacao'));
    await usuario.type(id('troca-confirmacao'), 'nova-senha-456');
    await usuario.click(id('troca-enviar'));
    await screen.findByTestId('consulta-cpf');
    expect(api.chamadasDe('POST /api/v1/senhas/troca')[0]?.corpo).toEqual({
      senhaAtual: 'inicial-123',
      novaSenha: 'nova-senha-456',
    });
  });

  it('403 SEM_PERMISSAO relê a sessão atual e o menu reflete a mudança de perfil', async () => {
    let perfis: Array<'setorDeCadastro' | 'backoffice'> = ['setorDeCadastro', 'backoffice'];
    const api = new ApiFalsa()
      .rota('GET /api/v1/sessoes/atual', () => sessaoDe(perfis))
      .rota('GET /api/v1/processos', () => {
        perfis = ['setorDeCadastro'];
        return falha('SEM_PERMISSAO', 403);
      });
    abrir(api, '/fila');
    await waitFor(() =>
      expect(api.chamadasDe('GET /api/v1/sessoes/atual').length).toBeGreaterThanOrEqual(2),
    );
    await waitFor(() => expect(talvez('menu-fila')).toBeNull());
    expect(id('menu-consulta')).toBeTruthy();
  });
});

describe('consulta de CPF (F2)', () => {
  const abrirConsulta = (api: ApiFalsa) => {
    api.rota('GET /api/v1/sessoes/atual', sessaoDe(['setorDeCadastro']));
    abrir(api, '/consulta');
  };

  it('sem cadastro: informa e oferece o novo cadastro ao Setor de Cadastro; CPF inválido nem chama a API', async () => {
    const api = new ApiFalsa().rota('POST /api/v1/clientes/consultas', ok({ encontrado: false }));
    abrirConsulta(api);
    const usuario = userEvent.setup();
    await usuario.type(await screen.findByTestId('consulta-cpf'), '123.456.789-00');
    await usuario.click(id('consulta-consultar'));
    expect(id('consulta-erro').textContent).toContain('CPF inválido');
    expect(api.chamadasDe('POST /api/v1/clientes/consultas')).toHaveLength(0);
    await usuario.clear(id('consulta-cpf'));
    await usuario.type(id('consulta-cpf'), '529.982.247-25');
    await usuario.click(id('consulta-consultar'));
    expect((await screen.findByTestId('consulta-sem-cadastro')).textContent).toContain(
      '529.982.247-25',
    );
    expect(id('consulta-novo-cadastro')).toBeTruthy();
    expect(api.chamadasDe('POST /api/v1/clientes/consultas')[0]?.corpo).toEqual({ cpf: CPF });
  });

  it('cliente existente: junta as duas chamadas com o mesmo idConsulta e mostra "cadastro já iniciado" com os status', async () => {
    const api = new ApiFalsa()
      .rota(
        'POST /api/v1/clientes/consultas',
        ok({ encontrado: true, idCliente: '200', statusDoCliente: 'novo' }),
      )
      .rota('GET /api/v1/processos', ok([processoDe()]));
    abrirConsulta(api);
    const usuario = userEvent.setup();
    await usuario.type(await screen.findByTestId('consulta-cpf'), CPF);
    await usuario.click(id('consulta-consultar'));
    const resultado = await screen.findByTestId('consulta-ja-iniciado');
    expect(resultado.textContent).toContain('Status do cliente: Novo');
    expect(resultado.textContent).toContain('Status do processo: Enviado para Backoffice');
    expect(talvez('consulta-novo-cadastro')).toBeNull();
    // O link para os dados está indisponível, com aviso (U7).
    expect(
      within(id('consulta-dados-indisponiveis')).getByRole('button').hasAttribute('disabled'),
    ).toBe(true);
    const [primeira, segunda] = api.chamadas.slice(-2);
    expect(primeira?.idConsulta).toMatch(/^[0-9a-f-]{36}$/);
    expect(segunda?.idConsulta).toBe(primeira?.idConsulta);
    expect(segunda?.caminho).toBe('/api/v1/processos?idCliente=200');
  });

  it('cliente cancelado sem processo aberto: "existe cadastro cancelado"', async () => {
    const api = new ApiFalsa()
      .rota(
        'POST /api/v1/clientes/consultas',
        ok({ encontrado: true, idCliente: '200', statusDoCliente: 'cancelado' }),
      )
      .rota(
        'GET /api/v1/processos',
        ok([processoDe({ status: 'aceitoEnviadoParaProcessamento' })]),
      );
    abrirConsulta(api);
    const usuario = userEvent.setup();
    await usuario.type(await screen.findByTestId('consulta-cpf'), CPF);
    await usuario.click(id('consulta-consultar'));
    expect((await screen.findByTestId('consulta-cancelado')).textContent).toContain(
      'Existe cadastro cancelado',
    );
  });

  it('falha na segunda chamada mostra o erro, com "Tentar de novo", e não libera o cadastro (BR2.6)', async () => {
    let tentativa = 0;
    const api = new ApiFalsa()
      .rota(
        'POST /api/v1/clientes/consultas',
        ok({ encontrado: true, idCliente: '200', statusDoCliente: 'novo' }),
      )
      .rota('GET /api/v1/processos', () =>
        ++tentativa === 1 ? falha('SERVICO_INDISPONIVEL', 503) : ok([processoDe()]),
      );
    abrirConsulta(api);
    const usuario = userEvent.setup();
    await usuario.type(await screen.findByTestId('consulta-cpf'), CPF);
    await usuario.click(id('consulta-consultar'));
    expect((await screen.findByTestId('consulta-erro')).textContent).toContain(
      'Serviço indisponível',
    );
    expect(talvez('consulta-novo-cadastro')).toBeNull();
    await usuario.click(id('consulta-tentar-de-novo'));
    await screen.findByTestId('consulta-ja-iniciado');
  });

  it('uma resposta antiga que chega depois de uma consulta nova é ignorada', async () => {
    const lenta = adiada();
    const api = new ApiFalsa().rota('POST /api/v1/clientes/consultas', (pedido) =>
      (pedido.corpo as { cpf: string }).cpf === CPF ? lenta.resposta : ok({ encontrado: false }),
    );
    abrirConsulta(api);
    const usuario = userEvent.setup();
    await usuario.type(await screen.findByTestId('consulta-cpf'), CPF);
    await usuario.click(id('consulta-consultar'));
    await usuario.clear(id('consulta-cpf'));
    await usuario.type(id('consulta-cpf'), '11144477735');
    await usuario.click(id('consulta-consultar'));
    expect((await screen.findByTestId('consulta-sem-cadastro')).textContent).toContain(
      '111.444.777-35',
    );
    lenta.resolver(ok({ encontrado: true, idCliente: '9', statusDoCliente: 'ativo' }));
    await new Promise((r) => setTimeout(r, 30));
    expect(talvez('consulta-ja-iniciado')).toBeNull();
    expect(id('consulta-sem-cadastro').textContent).toContain('111.444.777-35');
  });
});

describe('cadastro e envio (F3)', () => {
  async function abrirCadastro(api: ApiFalsa) {
    api
      .rota('GET /api/v1/sessoes/atual', sessaoDe(['setorDeCadastro']))
      .rota('POST /api/v1/clientes/consultas', ok({ encontrado: false }));
    abrir(api, '/consulta');
    const usuario = userEvent.setup();
    await usuario.type(await screen.findByTestId('consulta-cpf'), CPF);
    await usuario.click(id('consulta-consultar'));
    await usuario.click(await screen.findByTestId('consulta-novo-cadastro'));
    await screen.findByTestId('cadastro-enviar');
    return usuario;
  }

  it('não tem "Salvar" nem "Descartar", mostra o CPF consultado sem poder editá-lo e envia só os campos preenchidos', async () => {
    const api = new ApiFalsa().rota('POST /api/v1/processos', ok(processoDe(), 201));
    const usuario = await abrirCadastro(api);
    expect(screen.queryByText(/salvar|descartar/i)).toBeNull();
    expect((id('cadastro-cpf') as HTMLInputElement).readOnly).toBe(true);
    expect((id('cadastro-cpf') as HTMLInputElement).value).toBe('529.982.247-25');
    await usuario.type(id('cadastro-campo-nome'), 'Maria <b>Souza</b>');
    await usuario.click(id('cadastro-enviar'));
    expect((await screen.findByTestId('cadastro-realizado')).textContent).toContain(
      'Enviado para Backoffice',
    );
    expect(api.chamadasDe('POST /api/v1/processos')[0]?.corpo).toEqual({
      dados: { nome: 'Maria <b>Souza</b>', cpf: CPF },
      acao: 'enviar',
    });
  });

  it('o botão fica desativado durante a chamada (um envio só) e todos os erros de campo voltam juntos', async () => {
    const espera = adiada();
    const api = new ApiFalsa().rota('POST /api/v1/processos', espera.resposta);
    const usuario = await abrirCadastro(api);
    await usuario.type(id('cadastro-campo-email'), 'sem-arroba');
    await usuario.click(id('cadastro-enviar'));
    expect((id('cadastro-enviar') as HTMLButtonElement).disabled).toBe(true);
    await usuario.click(id('cadastro-enviar'));
    expect(api.chamadasDe('POST /api/v1/processos')).toHaveLength(1);
    espera.resolver(
      falha('CAMPO_INVALIDO', 400, [
        { campo: 'nome', mensagem: 'Preencha este campo.' },
        { campo: 'email', mensagem: 'Informe um e-mail no formato nome@dominio.' },
        { campo: 'endereco.cep', mensagem: 'O CEP tem 8 dígitos.' },
      ]),
    );
    expect((await screen.findByTestId('cadastro-erro-nome')).textContent).toBe(
      'Preencha este campo.',
    );
    expect(id('cadastro-erro-email').textContent).toContain('nome@dominio');
    expect(id('cadastro-erro-cep').textContent).toContain('8 dígitos');
    // O que foi digitado continua na tela e o envio volta a ficar disponível.
    expect((id('cadastro-campo-email') as HTMLInputElement).value).toBe('sem-arroba');
    expect((id('cadastro-enviar') as HTMLButtonElement).disabled).toBe(false);
  });

  it('resultado desconhecido orienta a consultar o CPF e mantém o que foi digitado', async () => {
    const api = new ApiFalsa().rota('POST /api/v1/processos', falha('RESULTADO_DESCONHECIDO', 502));
    const usuario = await abrirCadastro(api);
    await usuario.type(id('cadastro-campo-nome'), 'Maria');
    await usuario.click(id('cadastro-enviar'));
    expect((await screen.findByTestId('cadastro-erro')).textContent).toContain(
      'Consulte o CPF antes de enviar de novo',
    );
    expect((id('cadastro-campo-nome') as HTMLInputElement).value).toBe('Maria');
    expect(api.chamadasDe('POST /api/v1/processos')).toHaveLength(1);
  });

  it('sessão perdida com o formulário preenchido: guarda na memória, o mesmo usuário entra de novo, o CPF é consultado sozinho e o cadastro volta com os campos', async () => {
    let sessaoAberta = true;
    const api = new ApiFalsa()
      .rota('GET /api/v1/sessoes/atual', () =>
        sessaoAberta ? sessaoDe(['setorDeCadastro']) : falha('SEM_SESSAO', 401),
      )
      .rota('POST /api/v1/clientes/consultas', ok({ encontrado: false }))
      .rota('POST /api/v1/processos', () => {
        sessaoAberta = false;
        return falha('SEM_SESSAO', 401);
      })
      .rota(
        'POST /api/v1/sessoes',
        ok({ idUsuario: '1', perfis: ['setorDeCadastro'], trocaDeSenhaObrigatoria: false }),
      );
    abrir(api, '/consulta');
    const usuario = userEvent.setup();
    await usuario.type(await screen.findByTestId('consulta-cpf'), CPF);
    await usuario.click(id('consulta-consultar'));
    await usuario.click(await screen.findByTestId('consulta-novo-cadastro'));
    await usuario.type(await screen.findByTestId('cadastro-campo-nome'), 'Maria Souza');
    await usuario.type(id('cadastro-campo-email'), 'maria@exemplo.test');
    await usuario.click(id('cadastro-enviar'));
    expect((await screen.findByTestId('login-aviso')).textContent).toContain('Sua sessão acabou');
    // Nada vai para armazenamento do navegador.
    expect(window.localStorage.length + window.sessionStorage.length).toBe(0);
    expect(document.cookie).toBe('');

    await usuario.type(id('login-campo-login'), 'ana');
    await usuario.type(id('login-campo-senha'), 'segredo123');
    sessaoAberta = true;
    await usuario.click(id('login-entrar'));
    await waitFor(() =>
      expect((screen.getByTestId('cadastro-campo-nome') as HTMLInputElement).value).toBe(
        'Maria Souza',
      ),
    );
    expect((id('cadastro-campo-email') as HTMLInputElement).value).toBe('maria@exemplo.test');
    expect(api.chamadasDe('POST /api/v1/clientes/consultas')).toHaveLength(2);
    expect(api.chamadasDe('POST /api/v1/clientes/consultas')[1]?.corpo).toEqual({ cpf: CPF });
  });

  it('quando entra outro usuário, o formulário guardado é descartado e o CPF não é consultado', async () => {
    let sessaoAberta = true;
    const api = new ApiFalsa()
      .rota('GET /api/v1/sessoes/atual', () =>
        sessaoAberta ? sessaoDe(['setorDeCadastro']) : falha('SEM_SESSAO', 401),
      )
      .rota('POST /api/v1/clientes/consultas', ok({ encontrado: false }))
      .rota('POST /api/v1/processos', () => {
        sessaoAberta = false;
        return falha('SEM_SESSAO', 401);
      })
      .rota(
        'POST /api/v1/sessoes',
        ok({ idUsuario: '2', perfis: ['setorDeCadastro'], trocaDeSenhaObrigatoria: false }),
      );
    abrir(api, '/consulta');
    const usuario = userEvent.setup();
    await usuario.type(await screen.findByTestId('consulta-cpf'), CPF);
    await usuario.click(id('consulta-consultar'));
    await usuario.click(await screen.findByTestId('consulta-novo-cadastro'));
    await usuario.type(await screen.findByTestId('cadastro-campo-nome'), 'Maria Souza');
    await usuario.click(id('cadastro-enviar'));
    await screen.findByTestId('login-aviso');
    await usuario.type(id('login-campo-login'), 'outra-pessoa');
    await usuario.type(id('login-campo-senha'), 'segredo123');
    await usuario.click(id('login-entrar'));
    await screen.findByTestId('consulta-cpf');
    expect((id('consulta-cpf') as HTMLInputElement).value).toBe('');
    expect(api.chamadasDe('POST /api/v1/clientes/consultas')).toHaveLength(1);
  });
});

describe('fila, análise e aceite (F4 e F5)', () => {
  const backoffice = () =>
    new ApiFalsa().rota('GET /api/v1/sessoes/atual', sessaoDe(['backoffice']));

  it('fila vazia tem mensagem própria; com itens mostra nome, CPF, quem enviou e quando, e o texto nunca vira HTML', async () => {
    const vazia = backoffice().rota('GET /api/v1/processos', ok([]));
    abrir(vazia, '/fila');
    expect((await screen.findByTestId('fila-vazia')).textContent).toContain('Não há cadastros');
    cleanup();
    const api = backoffice().rota(
      'GET /api/v1/processos',
      ok([processoDe({ dadosNovos: { nome: '<img src=x onerror=alert(1)>', cpf: CPF } })]),
    );
    abrir(api, '/fila');
    const linha = await screen.findByTestId('fila-linha-300');
    expect(linha.textContent).toContain('<img src=x onerror=alert(1)>');
    expect(linha.querySelector('img')).toBeNull();
    expect(linha.textContent).toContain('529.982.247-25');
    expect(linha.textContent).toContain('Ana Setor');
    expect(api.chamadasDe('GET /api/v1/processos')[0]?.caminho).toBe(
      '/api/v1/processos?status=enviadoParaBackoffice',
    );
  });

  it('abre a análise com os dados propostos em leitura e aceita com confirmação, sem repetir a chamada com o botão desativado', async () => {
    const espera = adiada();
    const api = backoffice()
      .rota('GET /api/v1/processos', ok([processoDe()]))
      .rota('GET /api/v1/processos/300', ok(processoDe()))
      .rota('POST /api/v1/processos/300/decisoes', espera.resposta);
    abrir(api, '/fila');
    const usuario = userEvent.setup();
    await usuario.click(await screen.findByTestId('fila-abrir-300'));
    await screen.findByTestId('processo-dados');
    expect(id('processo-dados').textContent).toContain('Maria Souza');
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByText(/devolver/i)).toBeNull();
    await usuario.click(id('processo-aceitar'));
    await usuario.click(id('processo-confirmar-aceite'));
    expect((id('processo-confirmar-aceite') as HTMLButtonElement).disabled).toBe(true);
    await usuario.click(id('processo-confirmar-aceite'));
    expect(api.chamadasDe('POST /api/v1/processos/300/decisoes')).toHaveLength(1);
    const pedido = api.chamadasDe('POST /api/v1/processos/300/decisoes')[0]!;
    expect(pedido.corpo).toEqual({ decisao: 'aceitar', versao: 1 });
    expect(pedido.aceite).toBe(true);
    espera.resolver(ok(processoDe({ status: 'aceitoEnviadoParaProcessamento', versao: 2 })));
    expect((await screen.findByTestId('processo-aceito')).textContent).toContain('Cadastro aceito');
    expect(talvez('processo-aceitar')).toBeNull();
  });

  it('publicação não confirmada mostra o erro e mantém o aceite possível; a marca de publicação incerta avisa na análise', async () => {
    const api = backoffice()
      .rota('GET /api/v1/processos/300', ok(processoDe({ publicacaoIncerta: true })))
      .rota('POST /api/v1/processos/300/decisoes', falha('PUBLICACAO_FALHOU', 503));
    abrir(api, '/processos/300');
    expect((await screen.findByTestId('processo-publicacao-incerta')).textContent).toContain(
      'aceitar novamente',
    );
    const usuario = userEvent.setup();
    await usuario.click(id('processo-aceitar'));
    await usuario.click(id('processo-confirmar-aceite'));
    expect((await screen.findByTestId('processo-erro-aceite')).textContent).toContain(
      'Nenhum status mudou',
    );
    expect(id('processo-aceitar')).toBeTruthy();
  });

  it('resultado desconhecido no aceite orienta a ver o status; conflito de versão recarrega o processo', async () => {
    let chamada = 0;
    const api = backoffice()
      .rota('GET /api/v1/processos/300', ok(processoDe()))
      .rota('POST /api/v1/processos/300/decisoes', () =>
        ++chamada === 1 ? falha('RESULTADO_DESCONHECIDO', 502) : falha('CONFLITO_DE_VERSAO', 409),
      );
    abrir(api, '/processos/300');
    const usuario = userEvent.setup();
    await usuario.click(await screen.findByTestId('processo-aceitar'));
    await usuario.click(id('processo-confirmar-aceite'));
    expect((await screen.findByTestId('processo-erro-aceite')).textContent).toContain(
      'veja o status antes de aceitar de novo',
    );
    await usuario.click(id('processo-aceitar'));
    await usuario.click(id('processo-confirmar-aceite'));
    await waitFor(() =>
      expect(id('processo-erro-aceite').textContent).toContain('mudou desde que você o abriu'),
    );
    await waitFor(() => expect(api.chamadasDe('GET /api/v1/processos/300')).toHaveLength(2));
  });

  it('processo já aceito não oferece "Aceitar"; sair encerra a sessão e volta ao login', async () => {
    const api = backoffice()
      .rota(
        'GET /api/v1/processos/300',
        ok(processoDe({ status: 'aceitoEnviadoParaProcessamento' })),
      )
      .rota('DELETE /api/v1/sessoes', ok(undefined, 204));
    abrir(api, '/processos/300');
    await screen.findByTestId('processo-status');
    expect(talvez('processo-aceitar')).toBeNull();
    await userEvent.setup().click(id('menu-sair'));
    await screen.findByTestId('login-entrar');
    expect(api.chamadasDe('DELETE /api/v1/sessoes')).toHaveLength(1);
  });
});
