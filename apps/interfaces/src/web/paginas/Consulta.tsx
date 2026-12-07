/**
 * S03: consulta de CPF. Junta as duas chamadas (cliente e processos do cliente)
 * conforme a tabela de F2 e ignora respostas antigas (BR2.5, BR2.6).
 */
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { cpfValido, limparCpf, type ConsultaDeCliente, type Processo } from '@cadastro/contratos';
import { STATUS_ABERTOS } from '@cadastro/contratos';
import { temPerfil, useTela } from '../contexto.ts';
import { formatarCpf } from '../formatacao.ts';
import { descartarFormularioGuardado } from '../formulario-guardado.ts';
import {
  NOMES_DE_STATUS_DO_CLIENTE,
  NOMES_DE_STATUS_DO_PROCESSO,
  mensagemDoErro,
} from '../mensagens.ts';

type Resultado =
  | { tipo: 'semCadastro'; cpf: string }
  | {
      tipo: 'jaIniciado';
      cpf: string;
      statusDoCliente: string;
      statusDoProcesso: string | undefined;
    }
  | { tipo: 'cancelado'; cpf: string };

export function Consulta() {
  const {
    api,
    sessao,
    navegar,
    tratarErroComum,
    definirCpfParaCadastro,
    cpfAutomatico,
    consumirCpfAutomatico,
  } = useTela();
  const [texto, setTexto] = useState('');
  const [consultando, setConsultando] = useState(false);
  const [erro, setErro] = useState<string | undefined>();
  const [resultado, setResultado] = useState<Resultado | undefined>();
  // Cada consulta tem um número; só a mais recente pode mostrar resultado.
  const sequencia = useRef(0);
  // Consulta feita sozinha com o CPF guardado antes de um novo login (F1).
  const doFormularioGuardado = useRef(false);

  const consultar = useCallback(
    async (bruto: string) => {
      const cpf = limparCpf(bruto);
      const minha = ++sequencia.current;
      setResultado(undefined);
      setErro(undefined);
      if (!cpfValido(cpf)) {
        setConsultando(false);
        setErro('CPF inválido. Informe 11 dígitos.');
        return;
      }
      setConsultando(true);
      const idConsulta = crypto.randomUUID();
      const vigente = () => sequencia.current === minha;
      const cliente = await api.chamar<ConsultaDeCliente>({
        metodo: 'POST',
        caminho: '/api/v1/clientes/consultas',
        corpo: { cpf },
        classe: 'consulta',
        idConsulta,
      });
      if (!vigente()) return;
      if (!cliente.ok) {
        setConsultando(false);
        if (cliente.erro.codigo === 'SEM_SESSAO' || cliente.erro.codigo === 'SEM_PERMISSAO') {
          tratarErroComum(cliente.erro);
        } else {
          setErro(mensagemDoErro(cliente.erro, 'consultar'));
        }
        return;
      }
      if (!cliente.dados.encontrado) {
        setConsultando(false);
        if (doFormularioGuardado.current) {
          // Sem cliente: volta ao cadastro com os campos preservados.
          doFormularioGuardado.current = false;
          definirCpfParaCadastro(cpf);
          navegar('/cadastro');
          return;
        }
        setResultado({ tipo: 'semCadastro', cpf });
        return;
      }
      const processos = await api.chamar<Processo[]>({
        metodo: 'GET',
        caminho: `/api/v1/processos?idCliente=${encodeURIComponent(cliente.dados.idCliente ?? '')}`,
        classe: 'consulta',
        idConsulta,
      });
      if (!vigente()) return;
      setConsultando(false);
      if (!processos.ok) {
        // Falha em qualquer das chamadas mostra erro e não libera o cadastro (BR2.6).
        if (processos.erro.codigo === 'SEM_SESSAO' || processos.erro.codigo === 'SEM_PERMISSAO') {
          tratarErroComum(processos.erro);
        } else {
          setErro(mensagemDoErro(processos.erro, 'consultar'));
        }
        return;
      }
      // Com cadastro já iniciado, mostra o resultado e descarta o que foi guardado.
      if (doFormularioGuardado.current) {
        doFormularioGuardado.current = false;
        descartarFormularioGuardado();
      }
      const aberto = processos.dados.find((p) => STATUS_ABERTOS.includes(p.status));
      const statusDoCliente = cliente.dados.statusDoCliente ?? 'novo';
      if (statusDoCliente === 'cancelado' && !aberto) {
        setResultado({ tipo: 'cancelado', cpf });
      } else {
        setResultado({
          tipo: 'jaIniciado',
          cpf,
          statusDoCliente,
          statusDoProcesso: aberto?.status,
        });
      }
    },
    [api, tratarErroComum, definirCpfParaCadastro, navegar],
  );

  // CPF guardado antes de um novo login: consulta sozinho, sem a pessoa redigitar.
  useEffect(() => {
    if (!cpfAutomatico) return;
    setTexto(cpfAutomatico);
    doFormularioGuardado.current = true;
    consumirCpfAutomatico();
    void consultar(cpfAutomatico);
  }, [cpfAutomatico, consumirCpfAutomatico, consultar]);

  function enviar(evento: FormEvent) {
    evento.preventDefault();
    // Uma consulta nova é permitida com outra em andamento; só a mais recente vale.
    void consultar(texto);
  }

  const podeCadastrar = temPerfil(sessao, 'setorDeCadastro');

  return (
    <main className="cartao">
      <h1>Consultar CPF</h1>
      <form onSubmit={enviar} noValidate>
        <label htmlFor="cpf">CPF</label>
        <input
          id="cpf"
          data-testid="consulta-cpf"
          inputMode="numeric"
          autoComplete="off"
          maxLength={20}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        <button type="submit" data-testid="consulta-consultar" disabled={!texto}>
          {consultando ? 'Consultando…' : 'Consultar'}
        </button>
      </form>
      {erro && (
        <div role="alert" className="erro" data-testid="consulta-erro">
          <p>{erro}</p>
          <button
            type="button"
            data-testid="consulta-tentar-de-novo"
            onClick={() => void consultar(texto)}
          >
            Tentar de novo
          </button>
        </div>
      )}
      {resultado?.tipo === 'semCadastro' && (
        <section data-testid="consulta-sem-cadastro">
          <p>Não há cadastro para o CPF {formatarCpf(resultado.cpf)}.</p>
          {podeCadastrar && (
            <button
              type="button"
              data-testid="consulta-novo-cadastro"
              onClick={() => {
                definirCpfParaCadastro(resultado.cpf);
                navegar('/cadastro');
              }}
            >
              Iniciar novo cadastro
            </button>
          )}
        </section>
      )}
      {resultado?.tipo === 'jaIniciado' && (
        <section data-testid="consulta-ja-iniciado">
          <p>Cadastro já iniciado para o CPF {formatarCpf(resultado.cpf)}.</p>
          <ul>
            <li>Status do cliente: {NOMES_DE_STATUS_DO_CLIENTE[resultado.statusDoCliente]}</li>
            {resultado.statusDoProcesso && (
              <li>Status do processo: {NOMES_DE_STATUS_DO_PROCESSO[resultado.statusDoProcesso]}</li>
            )}
          </ul>
          <DadosIndisponiveis />
        </section>
      )}
      {resultado?.tipo === 'cancelado' && (
        <section data-testid="consulta-cancelado">
          <p>Existe cadastro cancelado para o CPF {formatarCpf(resultado.cpf)}.</p>
          <DadosIndisponiveis />
        </section>
      )}
    </main>
  );
}

/** O link para os dados é da U7; até lá fica indisponível, com aviso. */
function DadosIndisponiveis() {
  return (
    <p data-testid="consulta-dados-indisponiveis">
      <button type="button" disabled>
        Ver dados do cadastro
      </button>{' '}
      A tela de dados do cadastro ainda não está disponível.
    </p>
  );
}
