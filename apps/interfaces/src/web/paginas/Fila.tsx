/** S07: fila do Backoffice. */
import { useCallback, useEffect, useState } from 'react';
import type { Processo } from '@cadastro/contratos';
import { useTela } from '../contexto.ts';
import { formatarCpf, formatarDataHora } from '../formatacao.ts';
import { mensagemDoErro } from '../mensagens.ts';

export function Fila() {
  const { api, navegar, tratarErroComum } = useTela();
  const [fila, setFila] = useState<Processo[] | undefined>();
  const [erro, setErro] = useState<string | undefined>();

  const carregar = useCallback(async () => {
    setErro(undefined);
    const r = await api.chamar<Processo[]>({
      metodo: 'GET',
      caminho: '/api/v1/processos?status=enviadoParaBackoffice',
      classe: 'consulta',
    });
    if (r.ok) {
      setFila(r.dados);
    } else if (r.erro.codigo === 'SEM_SESSAO' || r.erro.codigo === 'SEM_PERMISSAO') {
      tratarErroComum(r.erro);
    } else {
      setErro(mensagemDoErro(r.erro, 'ler'));
    }
  }, [api, tratarErroComum]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  return (
    <main className="cartao">
      <h1>Fila do Backoffice</h1>
      {erro && (
        <div role="alert" className="erro" data-testid="fila-erro">
          <p>{erro}</p>
          <button type="button" data-testid="fila-tentar-de-novo" onClick={() => void carregar()}>
            Tentar de novo
          </button>
        </div>
      )}
      {fila && fila.length === 0 && (
        <p data-testid="fila-vazia">Não há cadastros esperando análise.</p>
      )}
      {fila && fila.length > 0 && (
        <table data-testid="fila-tabela">
          <thead>
            <tr>
              <th>Nome</th>
              <th>CPF</th>
              <th>Enviado por</th>
              <th>Enviado em</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {fila.map((p) => (
              <tr key={p.idProcesso} data-testid={`fila-linha-${p.idProcesso}`}>
                <td>{p.dadosNovos.nome}</td>
                <td>{formatarCpf(p.dadosNovos.cpf)}</td>
                <td>{p.enviadoPor ?? ''}</td>
                <td>{p.enviadoEm ? formatarDataHora(p.enviadoEm) : ''}</td>
                <td>
                  <button
                    type="button"
                    data-testid={`fila-abrir-${p.idProcesso}`}
                    onClick={() => navegar(`/processos/${p.idProcesso}`)}
                  >
                    Abrir
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  );
}
