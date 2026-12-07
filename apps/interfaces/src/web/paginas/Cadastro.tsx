/**
 * S04: cadastro de cliente novo. Sem "Salvar" e sem "Descartar" na U1; o CPF
 * consultado não pode ser editado aqui (F3).
 */
import { useEffect, useState, type FormEvent } from 'react';
import type { DadosRecebidos, Processo } from '@cadastro/contratos';
import { UFS } from '@cadastro/contratos';
import { useTela } from '../contexto.ts';
import { formatarCpf } from '../formatacao.ts';
import {
  FORMULARIO_VAZIO,
  descartarFormularioGuardado,
  formularioDoUsuario,
  guardarFormulario,
  type DadosDoFormulario,
} from '../formulario-guardado.ts';
import { NOMES_DE_STATUS_DO_PROCESSO, ROTULOS_DOS_CAMPOS, mensagemDoErro } from '../mensagens.ts';

function montarDados(cpf: string, f: DadosDoFormulario): DadosRecebidos {
  const dados: DadosRecebidos = { nome: f.nome, cpf };
  if (f.email) dados.email = f.email;
  if (f.telefone) dados.telefone = f.telefone;
  if (f.dataNascimento) dados.dataNascimento = f.dataNascimento;
  const endereco = {
    cep: f.cep,
    logradouro: f.logradouro,
    numero: f.numero,
    complemento: f.complemento,
    bairro: f.bairro,
    cidade: f.cidade,
    uf: f.uf,
  };
  if (Object.values(endereco).some(Boolean)) {
    dados.endereco = Object.fromEntries(Object.entries(endereco).filter(([, v]) => v));
  }
  return dados;
}

interface CampoProps {
  nome: keyof DadosDoFormulario;
  rotulo: string;
  tipo?: string;
  valor: string;
  erro: string | undefined;
  aoMudar(valor: string): void;
  maximo?: number;
}

function Campo({ nome, rotulo, tipo = 'text', valor, erro, aoMudar, maximo }: CampoProps) {
  const id = `campo-${nome}`;
  return (
    <div className="campo">
      <label htmlFor={id}>{rotulo}</label>
      <input
        id={id}
        data-testid={`cadastro-campo-${nome}`}
        type={tipo}
        value={valor}
        maxLength={maximo ?? 200}
        aria-invalid={erro ? true : undefined}
        aria-describedby={erro ? `${id}-erro` : undefined}
        onChange={(e) => aoMudar(e.target.value)}
      />
      {erro && (
        <span id={`${id}-erro`} className="erro" data-testid={`cadastro-erro-${nome}`}>
          {erro}
        </span>
      )}
    </div>
  );
}

const CHAVES_DE_ENDERECO: Array<keyof DadosDoFormulario> = [
  'cep',
  'logradouro',
  'numero',
  'complemento',
  'bairro',
  'cidade',
  'uf',
];

export function Cadastro() {
  const { api, sessao, cpfParaCadastro, definirCpfParaCadastro, navegar, tratarErroComum } =
    useTela();
  const [formulario, setFormulario] = useState<DadosDoFormulario>(() => {
    const guardado = formularioDoUsuario(sessao.idUsuario);
    return guardado && guardado.cpf === cpfParaCadastro ? guardado.dados : FORMULARIO_VAZIO;
  });
  const [enviando, setEnviando] = useState(false);
  const [errosDeCampo, setErrosDeCampo] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string | undefined>();
  const [enviado, setEnviado] = useState<Processo | undefined>();

  // Sem CPF consultado não há cadastro: volta à consulta.
  useEffect(() => {
    if (!cpfParaCadastro && !enviado) navegar('/consulta');
  }, [cpfParaCadastro, enviado, navegar]);

  if (enviado) {
    return (
      <main className="cartao" data-testid="cadastro-realizado">
        <h1>Cadastro realizado</h1>
        <p>
          O cadastro de {enviado.dadosNovos.nome} foi enviado ao Backoffice. Novo status do
          processo: <strong>{NOMES_DE_STATUS_DO_PROCESSO[enviado.status]}</strong>.
        </p>
        <button
          type="button"
          data-testid="cadastro-outro"
          onClick={() => {
            definirCpfParaCadastro(undefined);
            navegar('/consulta');
          }}
        >
          Consultar outro CPF
        </button>
      </main>
    );
  }
  if (!cpfParaCadastro) return null;
  const cpf = cpfParaCadastro;

  // O erro do servidor usa o nome do contrato (`endereco.cep`); o formulário, o nome plano.
  const nomeNoContrato = (chave: keyof DadosDoFormulario) =>
    CHAVES_DE_ENDERECO.includes(chave) ? `endereco.${chave}` : chave;
  const mudar = (chave: keyof DadosDoFormulario) => (valor: string) => {
    setFormulario((anterior) => ({ ...anterior, [chave]: valor }));
    setErrosDeCampo((anteriores) => {
      const resto = { ...anteriores };
      delete resto[nomeNoContrato(chave)];
      return resto;
    });
  };
  const erroDe = (chave: keyof DadosDoFormulario) => errosDeCampo[nomeNoContrato(chave)];

  async function enviar(evento: FormEvent) {
    evento.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setErroGeral(undefined);
    setErrosDeCampo({});
    const r = await api.chamar<Processo>({
      metodo: 'POST',
      caminho: '/api/v1/processos',
      corpo: { dados: montarDados(cpf, formulario), acao: 'enviar' },
      classe: 'grava',
    });
    setEnviando(false);
    if (r.ok) {
      descartarFormularioGuardado();
      setEnviado(r.dados);
      return;
    }
    const { erro } = r;
    if (erro.codigo === 'SEM_SESSAO') {
      // Guarda o que foi digitado, só na memória, enquanto a pessoa entra de novo.
      guardarFormulario(sessao.idUsuario, cpf, formulario);
      tratarErroComum(erro);
      return;
    }
    if (erro.codigo === 'SEM_PERMISSAO') {
      tratarErroComum(erro);
      return;
    }
    if (erro.campos?.length) {
      setErrosDeCampo(Object.fromEntries(erro.campos.map((c) => [c.campo, c.mensagem])));
      setErroGeral(erro.codigo === 'CPF_INVALIDO' ? erro.mensagem : undefined);
      return;
    }
    setErroGeral(mensagemDoErro(erro, 'enviar'));
  }

  const camposComErro = Object.keys(errosDeCampo);
  const sobras = camposComErro.filter((c) => !(c in ROTULOS_DOS_CAMPOS) || c === 'cpf');

  return (
    <main className="cartao">
      <h1>Novo cadastro</h1>
      <form onSubmit={(e) => void enviar(e)} noValidate>
        <div className="campo">
          <label htmlFor="cpf-consultado">CPF</label>
          <input id="cpf-consultado" data-testid="cadastro-cpf" value={formatarCpf(cpf)} readOnly />
        </div>
        <Campo
          nome="nome"
          rotulo="Nome"
          valor={formulario.nome}
          erro={erroDe('nome')}
          aoMudar={mudar('nome')}
          maximo={400}
        />
        <Campo
          nome="email"
          rotulo="E-mail"
          tipo="email"
          valor={formulario.email}
          erro={erroDe('email')}
          aoMudar={mudar('email')}
          maximo={400}
        />
        <Campo
          nome="telefone"
          rotulo="Telefone (com DDD)"
          tipo="tel"
          valor={formulario.telefone}
          erro={erroDe('telefone')}
          aoMudar={mudar('telefone')}
          maximo={30}
        />
        <Campo
          nome="dataNascimento"
          rotulo="Data de nascimento"
          tipo="date"
          valor={formulario.dataNascimento}
          erro={erroDe('dataNascimento')}
          aoMudar={mudar('dataNascimento')}
        />
        <fieldset>
          <legend>Endereço (preencha tudo ou nada; complemento é opcional)</legend>
          <Campo
            nome="cep"
            rotulo="CEP"
            valor={formulario.cep}
            erro={erroDe('cep')}
            aoMudar={mudar('cep')}
            maximo={20}
          />
          <Campo
            nome="logradouro"
            rotulo="Logradouro"
            valor={formulario.logradouro}
            erro={erroDe('logradouro')}
            aoMudar={mudar('logradouro')}
            maximo={400}
          />
          <Campo
            nome="numero"
            rotulo="Número"
            valor={formulario.numero}
            erro={erroDe('numero')}
            aoMudar={mudar('numero')}
            maximo={60}
          />
          <Campo
            nome="complemento"
            rotulo="Complemento"
            valor={formulario.complemento}
            erro={erroDe('complemento')}
            aoMudar={mudar('complemento')}
            maximo={400}
          />
          <Campo
            nome="bairro"
            rotulo="Bairro"
            valor={formulario.bairro}
            erro={erroDe('bairro')}
            aoMudar={mudar('bairro')}
            maximo={400}
          />
          <Campo
            nome="cidade"
            rotulo="Cidade"
            valor={formulario.cidade}
            erro={erroDe('cidade')}
            aoMudar={mudar('cidade')}
            maximo={400}
          />
          <div className="campo">
            <label htmlFor="campo-uf">UF</label>
            <select
              id="campo-uf"
              data-testid="cadastro-campo-uf"
              value={formulario.uf}
              onChange={(e) => mudar('uf')(e.target.value)}
            >
              <option value="">Selecione</option>
              {UFS.map((uf) => (
                <option key={uf} value={uf}>
                  {uf}
                </option>
              ))}
            </select>
            {erroDe('uf') && (
              <span className="erro" data-testid="cadastro-erro-uf">
                {erroDe('uf')}
              </span>
            )}
          </div>
        </fieldset>
        {(erroGeral || sobras.length > 0) && (
          <div role="alert" className="erro" data-testid="cadastro-erro">
            {erroGeral && <p>{erroGeral}</p>}
            {sobras.map((c) => (
              <p key={c}>
                {ROTULOS_DOS_CAMPOS[c] ?? c}: {errosDeCampo[c]}
              </p>
            ))}
          </div>
        )}
        <button type="submit" data-testid="cadastro-enviar" disabled={enviando}>
          {enviando ? 'Enviando…' : 'Enviar para Backoffice'}
        </button>
      </form>
    </main>
  );
}
