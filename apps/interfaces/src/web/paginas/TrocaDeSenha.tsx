/** S11: troca da senha (obrigatória no primeiro acesso). */
import { useState, type FormEvent } from 'react';
import { useTela } from '../contexto.ts';
import { mensagemDoErro } from '../mensagens.ts';

export function TrocaDeSenha() {
  const { api, tratarErroComum, recarregarSessao, sessao } = useTela();
  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | undefined>();

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (enviando) return;
    if (novaSenha !== confirmacao) {
      setErro('A confirmação é diferente da nova senha.');
      return;
    }
    setEnviando(true);
    setErro(undefined);
    const r = await api.chamar({
      metodo: 'POST',
      caminho: '/api/v1/senhas/troca',
      corpo: { senhaAtual, novaSenha },
      classe: 'grava',
    });
    setEnviando(false);
    if (r.ok) {
      setSenhaAtual('');
      setNovaSenha('');
      setConfirmacao('');
      await recarregarSessao();
      return;
    }
    if (r.erro.codigo === 'SEM_SESSAO' || r.erro.codigo === 'SEM_PERMISSAO') {
      tratarErroComum(r.erro);
      return;
    }
    setErro(mensagemDoErro(r.erro, 'trocarSenha'));
  }

  return (
    <main className="cartao">
      <h1>Troque a senha</h1>
      {sessao.trocaDeSenhaObrigatoria && (
        <p data-testid="troca-obrigatoria">
          Este é o seu primeiro acesso. Troque a senha inicial para continuar.
        </p>
      )}
      <form onSubmit={(e) => void enviar(e)} noValidate>
        <label htmlFor="senha-atual">Senha atual</label>
        <input
          id="senha-atual"
          data-testid="troca-senha-atual"
          type="password"
          autoComplete="current-password"
          value={senhaAtual}
          onChange={(e) => setSenhaAtual(e.target.value)}
        />
        <label htmlFor="nova-senha">Nova senha (pelo menos 8 caracteres)</label>
        <input
          id="nova-senha"
          data-testid="troca-nova-senha"
          type="password"
          autoComplete="new-password"
          value={novaSenha}
          onChange={(e) => setNovaSenha(e.target.value)}
        />
        <label htmlFor="confirmacao">Repita a nova senha</label>
        <input
          id="confirmacao"
          data-testid="troca-confirmacao"
          type="password"
          autoComplete="new-password"
          value={confirmacao}
          onChange={(e) => setConfirmacao(e.target.value)}
        />
        {erro && (
          <p role="alert" className="erro" data-testid="troca-erro">
            {erro}
          </p>
        )}
        <button
          type="submit"
          data-testid="troca-enviar"
          disabled={enviando || !senhaAtual || !novaSenha || !confirmacao}
        >
          {enviando ? 'Trocando…' : 'Trocar senha'}
        </button>
      </form>
    </main>
  );
}
