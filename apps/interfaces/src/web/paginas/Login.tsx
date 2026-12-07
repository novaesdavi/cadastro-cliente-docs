/** S01: entrar no sistema. */
import { useState, type FormEvent } from 'react';
import type { ClienteDaApi } from '../api.ts';
import type { SessaoDaTela } from '../contexto.ts';
import { mensagemDoErro } from '../mensagens.ts';

interface Props {
  api: ClienteDaApi;
  aviso?: string | undefined;
  aoEntrar(sessao: Omit<SessaoDaTela, 'nome'>): void;
}

export function Login({ api, aviso, aoEntrar }: Props) {
  const [login, setLogin] = useState('');
  const [senha, setSenha] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | undefined>();

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErro(undefined);
    const r = await api.chamar<Omit<SessaoDaTela, 'nome'>>({
      metodo: 'POST',
      caminho: '/api/v1/sessoes',
      corpo: { login: login.trim(), senha },
      classe: 'grava',
    });
    setEnviando(false);
    if (r.ok) {
      setSenha('');
      aoEntrar(r.dados);
    } else {
      setSenha('');
      setErro(mensagemDoErro(r.erro, 'entrar'));
    }
  }

  return (
    <main className="cartao">
      <h1>Entrar</h1>
      {aviso && (
        <p role="status" data-testid="login-aviso">
          {aviso}
        </p>
      )}
      <form onSubmit={(e) => void enviar(e)} noValidate>
        <label htmlFor="login">Login</label>
        <input
          id="login"
          data-testid="login-campo-login"
          autoComplete="username"
          maxLength={100}
          value={login}
          onChange={(e) => setLogin(e.target.value)}
        />
        <label htmlFor="senha">Senha</label>
        <input
          id="senha"
          data-testid="login-campo-senha"
          type="password"
          autoComplete="current-password"
          maxLength={1024}
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
        />
        {erro && (
          <p role="alert" className="erro" data-testid="login-erro">
            {erro}
          </p>
        )}
        <button type="submit" data-testid="login-entrar" disabled={enviando || !login || !senha}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </button>
      </form>
    </main>
  );
}
