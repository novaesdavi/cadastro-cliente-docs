/** S08 e S09: análise do processo (só dados propostos, leitura) e aceite. Sem devolver na U1. */
import { useCallback, useEffect, useState } from 'react';
import type { Processo as ProcessoDto } from '@cadastro/contratos';
import { camposPreenchidos } from '@cadastro/contratos';
import { temPerfil, useTela } from '../contexto.ts';
import { formatarCpf, formatarData, formatarDataHora } from '../formatacao.ts';
import { NOMES_DE_STATUS_DO_PROCESSO, ROTULOS_DOS_CAMPOS, mensagemDoErro } from '../mensagens.ts';

interface Props {
  idProcesso: string;
}

export function Processo({ idProcesso }: Props) {
  const { api, sessao, navegar, tratarErroComum } = useTela();
  const [processo, setProcesso] = useState<ProcessoDto | undefined>();
  const [erroDeLeitura, setErroDeLeitura] = useState<string | undefined>();
  const [confirmando, setConfirmando] = useState(false);
  const [aceitando, setAceitando] = useState(false);
  const [erroDoAceite, setErroDoAceite] = useState<string | undefined>();
  const [aceito, setAceito] = useState(false);

  const carregar = useCallback(async () => {
    setErroDeLeitura(undefined);
    const r = await api.chamar<ProcessoDto>({
      metodo: 'GET',
      caminho: `/api/v1/processos/${encodeURIComponent(idProcesso)}`,
      classe: 'consulta',
    });
    if (r.ok) {
      setProcesso(r.dados);
    } else if (r.erro.codigo === 'SEM_SESSAO' || r.erro.codigo === 'SEM_PERMISSAO') {
      tratarErroComum(r.erro);
    } else {
      setErroDeLeitura(mensagemDoErro(r.erro, 'ler'));
    }
  }, [api, idProcesso, tratarErroComum]);

  useEffect(() => {
    void carregar();
  }, [carregar]);

  async function aceitar() {
    if (!processo || aceitando) return;
    setAceitando(true);
    setErroDoAceite(undefined);
    const r = await api.chamar<ProcessoDto>({
      metodo: 'POST',
      caminho: `/api/v1/processos/${encodeURIComponent(processo.idProcesso)}/decisoes`,
      corpo: { decisao: 'aceitar', versao: processo.versao },
      classe: 'grava',
      aceite: true,
    });
    setAceitando(false);
    setConfirmando(false);
    if (r.ok) {
      setProcesso(r.dados);
      setAceito(true);
      return;
    }
    if (r.erro.codigo === 'SEM_SESSAO' || r.erro.codigo === 'SEM_PERMISSAO') {
      tratarErroComum(r.erro);
      return;
    }
    setErroDoAceite(mensagemDoErro(r.erro, 'aceitar'));
    // O processo mudou: a tela mostra o estado atual para a pessoa decidir de novo.
    if (r.erro.codigo === 'CONFLITO_DE_VERSAO' || r.erro.codigo === 'PROCESSO_JA_DECIDIDO') {
      void carregar();
    }
  }

  if (erroDeLeitura) {
    return (
      <main className="cartao">
        <div role="alert" className="erro" data-testid="processo-erro">
          <p>{erroDeLeitura}</p>
          <button
            type="button"
            data-testid="processo-tentar-de-novo"
            onClick={() => void carregar()}
          >
            Tentar de novo
          </button>
        </div>
      </main>
    );
  }
  if (!processo) return <main className="cartao">Carregando…</main>;

  const dados = camposPreenchidos(processo.dadosNovos);
  const podeAceitar =
    temPerfil(sessao, 'backoffice') && processo.status === 'enviadoParaBackoffice' && !aceito;

  return (
    <main className="cartao">
      <h1>Análise do cadastro</h1>
      <p data-testid="processo-status">
        Status: <strong>{NOMES_DE_STATUS_DO_PROCESSO[processo.status]}</strong>
        {processo.enviadoPor && processo.enviadoEm && (
          <>
            {' '}
            — enviado por {processo.enviadoPor} em {formatarDataHora(processo.enviadoEm)}
          </>
        )}
      </p>
      {processo.publicacaoIncerta && processo.status === 'enviadoParaBackoffice' && (
        <p role="status" className="aviso" data-testid="processo-publicacao-incerta">
          A entrega ao tópico não foi confirmada. É preciso aceitar novamente.
        </p>
      )}
      {aceito && (
        <p role="status" data-testid="processo-aceito">
          Cadastro aceito e enviado para processamento.
        </p>
      )}
      <dl data-testid="processo-dados">
        {dados.map(([campo, valor]) => {
          const nomeNoContrato = [
            'cep',
            'logradouro',
            'numero',
            'complemento',
            'bairro',
            'cidade',
            'uf',
          ].includes(campo)
            ? `endereco.${campo}`
            : campo;
          const exibido =
            campo === 'cpf'
              ? formatarCpf(valor)
              : campo === 'dataNascimento'
                ? formatarData(valor)
                : valor;
          return (
            <div key={campo}>
              <dt>{ROTULOS_DOS_CAMPOS[nomeNoContrato] ?? campo}</dt>
              <dd>{exibido}</dd>
            </div>
          );
        })}
      </dl>
      {erroDoAceite && (
        <p role="alert" className="erro" data-testid="processo-erro-aceite">
          {erroDoAceite}
        </p>
      )}
      <div className="acoes">
        {podeAceitar && !confirmando && (
          <button type="button" data-testid="processo-aceitar" onClick={() => setConfirmando(true)}>
            Aceitar
          </button>
        )}
        {podeAceitar && confirmando && (
          <>
            <p>Confirma o aceite deste cadastro?</p>
            <button
              type="button"
              data-testid="processo-confirmar-aceite"
              disabled={aceitando}
              onClick={() => void aceitar()}
            >
              {aceitando ? 'Aceitando…' : 'Confirmar aceite'}
            </button>
            <button
              type="button"
              data-testid="processo-cancelar-aceite"
              disabled={aceitando}
              onClick={() => setConfirmando(false)}
            >
              Cancelar
            </button>
          </>
        )}
        {temPerfil(sessao, 'backoffice') && (
          <button type="button" data-testid="processo-voltar" onClick={() => navegar('/fila')}>
            Voltar à fila
          </button>
        )}
      </div>
    </main>
  );
}
