/**
 * Bloco Processos: envio em uma única transação, fila, análise e aceite
 * (BR3.5, BR4.1 a BR4.8, BR5.1 a BR5.3, BR6.5).
 */
import {
  MENSAGENS_DE_CAMPO,
  MENSAGEM_PUBLICADO_SEM_GRAVACAO,
  cpfValido,
  validarDadosDoCliente,
  type DadosRecebidos,
  type Processo,
  type StatusDoProcesso,
} from '@cadastro/contratos';
import { descreverErro } from '@cadastro/contratos/servidor';
import type { Banco, Executor } from '../banco/banco.ts';
import { ErroDoBanco } from '../banco/erros.ts';
import * as clientes from '../clientes/repositorio.ts';
import type { Contexto, UsuarioAutenticado } from '../comum/contexto.ts';
import { ErroDeNegocio, campoInvalido } from '../comum/erros.ts';
import { repetirEmColisao, type GeradorDeIdentificador } from '../comum/identificadores.ts';
import { inserirRegistros } from '../historico/repositorio.ts';
import { registrosDoAceite, registrosDoEnvio } from '../historico/servico.ts';
import type { ServicoDePublicacao } from '../publicacao/servico.ts';
import * as repositorio from './repositorio.ts';

const RESTRICOES_DE_CADASTRO_REPETIDO = new Set(['cliente_cpf_uk', 'processo_um_aberto_uk']);
const MAIOR_BIGINT = 2n ** 63n - 1n;

export interface DependenciasDeProcessos {
  banco: Banco;
  publicacao: ServicoDePublicacao;
  relogio: () => Date;
  gerarId: GeradorDeIdentificador;
  /** Só nos testes: permite intercalar dois aceites entre as conferências e a marca. */
  aposConferenciasDoAceite?: () => Promise<void>;
}

export class ServicoDeProcessos {
  private readonly deps: DependenciasDeProcessos;

  constructor(deps: DependenciasDeProcessos) {
    this.deps = deps;
  }

  private leitor(contexto: Contexto): Executor {
    return {
      consultar: (sql, parametros) => this.deps.banco.consultar(contexto.prazo, sql, parametros),
    };
  }

  /** Abrir e enviar um cadastro novo é uma única operação, tudo ou nada (BR4.1). */
  async enviarNovoCadastro(
    usuario: UsuarioAutenticado,
    recebidos: DadosRecebidos,
    contexto: Contexto,
  ): Promise<Processo> {
    const { dados, erros } = validarDadosDoCliente(recebidos, this.deps.relogio());
    if (
      cpfValido(dados.cpf) &&
      !(await clientes.consultaFoiFeita(this.leitor(contexto), usuario.idSessao, dados.cpf))
    ) {
      erros.unshift({ campo: 'cpf', mensagem: 'Consulte o CPF antes de cadastrar.' });
    }
    if (erros.length > 0) {
      const soCpfInvalido = erros.length === 1 && erros[0]!.mensagem === MENSAGENS_DE_CAMPO.cpf;
      throw new ErroDeNegocio(soCpfInvalido ? 'CPF_INVALIDO' : 'CAMPO_INVALIDO', {
        campos: erros,
      });
    }

    try {
      return await repetirEmColisao(() => {
        const idCliente = this.deps.gerarId();
        const idProcesso = this.deps.gerarId();
        const agora = this.deps.relogio();
        return this.deps.banco.transacao(contexto.prazo, async (tx) => {
          if (await clientes.buscarPorCpf(tx, dados.cpf)) {
            throw new ErroDeNegocio('CADASTRO_JA_INICIADO');
          }
          await clientes.inserirClienteNovo(tx, idCliente, dados.cpf);
          await repositorio.inserirProcessoEnviado(tx, {
            idProcesso,
            idCliente,
            dadosNovos: dados,
            criadoPor: usuario.idUsuario,
            criadoEm: agora,
          });
          await repositorio.inserirEnvio(tx, idProcesso, usuario.idUsuario, agora);
          await inserirRegistros(
            tx,
            registrosDoEnvio(
              {
                idCliente,
                idProcesso,
                cpf: dados.cpf,
                idUsuario: usuario.idUsuario,
                dataHora: agora,
              },
              dados,
            ),
          );
          return (await repositorio.buscarProcesso(tx, idProcesso))!;
        });
      });
    } catch (erro) {
      // Dois envios do mesmo CPF juntos: a restrição única deixa só o primeiro gravar.
      if (
        erro instanceof ErroDoBanco &&
        RESTRICOES_DE_CADASTRO_REPETIDO.has(erro.restricao ?? '')
      ) {
        throw new ErroDeNegocio('CADASTRO_JA_INICIADO');
      }
      throw erro;
    }
  }

  /** Sem idCliente, é a fila: só do Backoffice (BR4.6, BR4.8). */
  async listar(
    usuario: UsuarioAutenticado,
    filtro: { status?: StatusDoProcesso; idCliente?: string },
    contexto: Contexto,
  ): Promise<Processo[]> {
    if (filtro.idCliente !== undefined) {
      if (BigInt(filtro.idCliente) > MAIOR_BIGINT) return [];
      return repositorio.listarPorCliente(this.leitor(contexto), filtro.idCliente, filtro.status);
    }
    if (filtro.status === undefined) throw campoInvalido('status', 'Informe status ou idCliente.');
    if (!usuario.perfis.includes('backoffice')) {
      contexto.registro.aviso('seguranca.acessoNegado', { idUsuario: usuario.idUsuario });
      throw new ErroDeNegocio('SEM_PERMISSAO');
    }
    if (filtro.status !== 'enviadoParaBackoffice') {
      throw campoInvalido('status', 'Sem idCliente, só a fila do Backoffice é listada.');
    }
    const fila = await repositorio.listarFila(this.leitor(contexto));
    contexto.registro.info('fila.tamanho', { contagem: fila.length });
    return fila;
  }

  async obter(idProcesso: string, contexto: Contexto): Promise<Processo> {
    return this.buscarOuFalhar(this.leitor(contexto), idProcesso);
  }

  private async buscarOuFalhar(db: Executor, idProcesso: string): Promise<Processo> {
    const valido = /^\d{1,19}$/.test(idProcesso) && BigInt(idProcesso) <= MAIOR_BIGINT;
    const processo = valido ? await repositorio.buscarProcesso(db, idProcesso) : undefined;
    if (!processo) throw new ErroDeNegocio('NAO_ENCONTRADO');
    return processo;
  }

  /** Ordem de BR5.2: existe, já decidido, versão. */
  private conferirDecidivel(processo: Processo, versao: number): void {
    if (processo.status !== 'enviadoParaBackoffice') {
      throw new ErroDeNegocio('PROCESSO_JA_DECIDIDO');
    }
    if (processo.versao !== versao) throw new ErroDeNegocio('CONFLITO_DE_VERSAO');
  }

  async aceitar(
    usuario: UsuarioAutenticado,
    idProcesso: string,
    versao: number,
    contexto: Contexto,
  ): Promise<Processo> {
    try {
      return await this.aceitarSemRegistro(usuario, idProcesso, versao, contexto);
    } catch (erro) {
      // Aceites simultâneos ficam visíveis nas métricas (NFR7.6).
      if (
        erro instanceof ErroDeNegocio &&
        (erro.codigo === 'PROCESSO_JA_DECIDIDO' || erro.codigo === 'CONFLITO_DE_VERSAO')
      ) {
        contexto.registro.aviso('aceite.recusado', { codigoErro: erro.codigo, idProcesso });
      }
      throw erro;
    }
  }

  private async aceitarSemRegistro(
    usuario: UsuarioAutenticado,
    idProcesso: string,
    versao: number,
    contexto: Contexto,
  ): Promise<Processo> {
    const processo = await this.obter(idProcesso, contexto);
    this.conferirDecidivel(processo, versao);
    await this.deps.aposConferenciasDoAceite?.();

    // A marca vai em gravação própria, antes de publicar. Se falhar, não publica.
    const marcou = await this.deps.banco.transacao(contexto.prazo, (tx) =>
      repositorio.marcarPublicacaoIncerta(tx, idProcesso, versao),
    );
    if (!marcou) {
      this.conferirDecidivel(await this.obter(idProcesso, contexto), versao);
      throw new ErroDeNegocio('PROCESSO_JA_DECIDIDO');
    }

    if (!(await this.deps.publicacao.publicarCadastroAceito(processo, contexto))) {
      // Outro aceite pode ter concluído enquanto este esperava o tópico.
      const atual = await this.obter(idProcesso, contexto).catch(() => undefined);
      if (atual && atual.status !== 'enviadoParaBackoffice') {
        throw new ErroDeNegocio('PROCESSO_JA_DECIDIDO');
      }
      throw new ErroDeNegocio('PUBLICACAO_FALHOU');
    }

    try {
      return await this.concluir(usuario, processo, versao, contexto);
    } catch (erro) {
      const codigo = erro instanceof ErroDeNegocio ? erro.codigo : undefined;
      if (codigo === 'PROCESSO_JA_DECIDIDO') throw erro;
      // Publicado, mas não gravado (NFR7.6, NFR8.5): a marca fica e o novo aceite publica de novo (BR6.4).
      contexto.registro.erro('aceite.publicadoSemGravacao', {
        idProcesso,
        ...descreverErro(erro),
      });
      // COMMIT já enviado e sem resposta: o resultado é desconhecido.
      if (codigo === 'RESULTADO_DESCONHECIDO') throw erro;
      throw new ErroDeNegocio('ERRO_INTERNO', { mensagem: MENSAGEM_PUBLICADO_SEM_GRAVACAO });
    }
  }

  private concluir(
    usuario: UsuarioAutenticado,
    processo: Processo,
    versao: number,
    contexto: Contexto,
  ): Promise<Processo> {
    const agora = this.deps.relogio();
    return this.deps.banco.transacao(contexto.prazo, async (tx) => {
      const { idProcesso, idCliente, dadosNovos } = processo;
      if (!(await repositorio.concluirAceite(tx, idProcesso, versao, usuario.idUsuario, agora))) {
        throw new ErroDeNegocio('PROCESSO_JA_DECIDIDO');
      }
      const anterior = (await clientes.buscarParaAtualizar(tx, idCliente))!;
      await clientes.ativarComDados(tx, idCliente, dadosNovos);
      await inserirRegistros(
        tx,
        registrosDoAceite(
          {
            idCliente,
            idProcesso,
            cpf: anterior.cpf,
            idUsuario: usuario.idUsuario,
            dataHora: agora,
          },
          anterior.dados,
          dadosNovos,
        ),
      );
      return (await repositorio.buscarProcesso(tx, idProcesso))!;
    });
  }
}
