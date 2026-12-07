/** Aplicação: sessão, menu por perfil e navegação entre as telas da U1. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { SessaoAtual } from '@cadastro/contratos';
import type { ClienteDaApi, ErroDaApi } from './api.ts';
import { ContextoDasTelas, temPerfil, type ContextoDaTela, type SessaoDaTela } from './contexto.ts';
import { descartarFormularioGuardado, formularioDoUsuario } from './formulario-guardado.ts';
import { Cadastro } from './paginas/Cadastro.tsx';
import { Consulta } from './paginas/Consulta.tsx';
import { Fila } from './paginas/Fila.tsx';
import { Login } from './paginas/Login.tsx';
import { Processo } from './paginas/Processo.tsx';
import { TrocaDeSenha } from './paginas/TrocaDeSenha.tsx';

type Estado =
  | { tipo: 'carregando' }
  | { tipo: 'anonimo'; aviso?: string | undefined }
  | { tipo: 'autenticado'; sessao: SessaoDaTela };

export function caminhoInicial(sessao: SessaoDaTela): string {
  // Com os dois perfis, abre a consulta de CPF (F1).
  return temPerfil(sessao, 'setorDeCadastro') ? '/consulta' : '/fila';
}

function lerCaminho(): string {
  return typeof window === 'undefined' ? '/' : window.location.pathname;
}

export function App({ api }: { api: ClienteDaApi }) {
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' });
  const [caminho, setCaminho] = useState(lerCaminho);
  const [cpfParaCadastro, setCpfParaCadastro] = useState<string | undefined>();
  const [cpfAutomatico, setCpfAutomatico] = useState<string | undefined>();

  const navegar = useCallback((destino: string) => {
    window.history.pushState(null, '', destino);
    setCaminho(destino);
  }, []);

  useEffect(() => {
    const aoVoltar = () => setCaminho(lerCaminho());
    window.addEventListener('popstate', aoVoltar);
    return () => window.removeEventListener('popstate', aoVoltar);
  }, []);

  const recarregarSessao = useCallback(async () => {
    const r = await api.chamar<SessaoAtual>({
      metodo: 'GET',
      caminho: '/api/v1/sessoes/atual',
      classe: 'consulta',
    });
    if (r.ok) {
      setEstado({
        tipo: 'autenticado',
        sessao: {
          idUsuario: r.dados.idUsuario,
          nome: r.dados.nome,
          perfis: r.dados.perfis,
          trocaDeSenhaObrigatoria: r.dados.trocaDeSenhaObrigatoria,
        },
      });
    } else if (r.erro.codigo === 'SEM_SESSAO') {
      setEstado({ tipo: 'anonimo' });
    } else {
      // Não deu para ler a sessão agora: mantém o que já está na tela, ou vai ao login.
      setEstado((atual) => (atual.tipo === 'carregando' ? { tipo: 'anonimo' } : atual));
    }
  }, [api]);

  // Ao carregar a página ou abrir outra aba, recupera perfis e troca obrigatória (BR1.10).
  useEffect(() => {
    void recarregarSessao();
  }, [recarregarSessao]);

  const tratarErroComum = useCallback(
    (erro: ErroDaApi) => {
      if (erro.codigo === 'SEM_SESSAO') {
        setEstado({ tipo: 'anonimo', aviso: 'Sua sessão acabou. Entre novamente.' });
      } else if (erro.codigo === 'SEM_PERMISSAO') {
        // O menu passa a refletir a mudança de perfil.
        void recarregarSessao();
      }
    },
    [recarregarSessao],
  );

  const contexto: ContextoDaTela | undefined = useMemo(
    () =>
      estado.tipo === 'autenticado'
        ? {
            api,
            sessao: estado.sessao,
            navegar,
            tratarErroComum,
            recarregarSessao,
            cpfParaCadastro,
            definirCpfParaCadastro: setCpfParaCadastro,
            cpfAutomatico,
            consumirCpfAutomatico: () => setCpfAutomatico(undefined),
          }
        : undefined,
    [api, estado, navegar, tratarErroComum, recarregarSessao, cpfParaCadastro, cpfAutomatico],
  );

  async function sair() {
    await api.chamar({ metodo: 'DELETE', caminho: '/api/v1/sessoes', classe: 'grava' });
    // Ao sair, o que foi guardado é descartado.
    descartarFormularioGuardado();
    setCpfParaCadastro(undefined);
    setEstado({ tipo: 'anonimo' });
    navegar('/');
  }

  if (estado.tipo === 'carregando') return <p className="cartao">Carregando…</p>;

  if (estado.tipo === 'anonimo') {
    return (
      <Login
        api={api}
        aviso={estado.aviso}
        aoEntrar={(aberta) => {
          setEstado({ tipo: 'autenticado', sessao: aberta });
          const guardado = formularioDoUsuario(aberta.idUsuario);
          if (guardado && !aberta.trocaDeSenhaObrigatoria) {
            // Consulta sozinho o CPF guardado, para o mesmo usuário (F1).
            setCpfAutomatico(guardado.cpf);
            navegar('/consulta');
          } else {
            navegar(caminhoInicial(aberta));
          }
        }}
      />
    );
  }

  const sessao = estado.sessao;
  const cabecalho = (
    <header className="topo">
      <nav aria-label="Menu">
        {!sessao.trocaDeSenhaObrigatoria && temPerfil(sessao, 'setorDeCadastro') && (
          <button type="button" data-testid="menu-consulta" onClick={() => navegar('/consulta')}>
            Consultar CPF
          </button>
        )}
        {!sessao.trocaDeSenhaObrigatoria && temPerfil(sessao, 'backoffice') && (
          <button type="button" data-testid="menu-fila" onClick={() => navegar('/fila')}>
            Fila do Backoffice
          </button>
        )}
        <button type="button" data-testid="menu-sair" onClick={() => void sair()}>
          Sair
        </button>
      </nav>
    </header>
  );

  let pagina;
  const processo = /^\/processos\/(\d{1,19})$/.exec(caminho);
  if (sessao.trocaDeSenhaObrigatoria) {
    // Com troca obrigatória, a única tela é a de troca (BR1.4).
    pagina = <TrocaDeSenha />;
  } else if (caminho === '/consulta' && temPerfil(sessao, 'setorDeCadastro')) {
    pagina = <Consulta />;
  } else if (caminho === '/cadastro' && temPerfil(sessao, 'setorDeCadastro')) {
    pagina = <Cadastro />;
  } else if (caminho === '/fila' && temPerfil(sessao, 'backoffice')) {
    pagina = <Fila />;
  } else if (processo?.[1] && temPerfil(sessao, 'backoffice')) {
    pagina = <Processo idProcesso={processo[1]} key={processo[1]} />;
  } else {
    pagina = (
      <main className="cartao" data-testid="inicio">
        <h1>Cadastro de clientes</h1>
        <p>Escolha uma opção no menu.</p>
      </main>
    );
  }

  return (
    <ContextoDasTelas.Provider value={contexto}>
      {cabecalho}
      {pagina}
    </ContextoDasTelas.Provider>
  );
}
