/** Dados do bloco Processos: processo e envio. */
import type { DadosDoCliente, Processo, StatusDoProcesso } from '@cadastro/contratos';
import type { Executor } from '../banco/banco.ts';

interface LinhaDeProcesso {
  idProcesso: string;
  idCliente: string;
  tipo: Processo['tipo'];
  status: StatusDoProcesso;
  dadosNovos: DadosDoCliente;
  publicacaoIncerta: boolean;
  versao: number;
  enviadoPor?: string;
  enviadoEm?: Date;
}

const COLUNAS = `p.id_processo AS "idProcesso", p.id_cliente AS "idCliente", p.tipo, p.status,
  p.dados_novos AS "dadosNovos", p.publicacao_incerta AS "publicacaoIncerta", p.versao`;

/** jsonb não guarda a ordem das chaves; a resposta usa a ordem do contrato. */
function ordenarDados(dados: DadosDoCliente): DadosDoCliente {
  const { nome, cpf, email, telefone, dataNascimento, endereco } = dados;
  return {
    nome,
    cpf,
    ...(email ? { email } : {}),
    ...(telefone ? { telefone } : {}),
    ...(dataNascimento ? { dataNascimento } : {}),
    ...(endereco ? { endereco } : {}),
  };
}

function paraProcesso(linha: LinhaDeProcesso): Processo {
  const { enviadoEm, enviadoPor, dadosNovos, ...resto } = linha;
  return {
    ...resto,
    dadosNovos: ordenarDados(dadosNovos),
    ...(enviadoPor && enviadoEm ? { enviadoPor, enviadoEm: enviadoEm.toISOString() } : {}),
  };
}

export async function inserirProcessoEnviado(
  db: Executor,
  processo: {
    idProcesso: string;
    idCliente: string;
    dadosNovos: DadosDoCliente;
    criadoPor: string;
    criadoEm: Date;
  },
): Promise<void> {
  await db.consultar(
    `INSERT INTO processo (id_processo, id_cliente, tipo, status, dados_novos, criado_por, criado_em)
     VALUES ($1, $2, 'novoCadastro', 'enviadoParaBackoffice', $3, $4, $5)`,
    [
      processo.idProcesso,
      processo.idCliente,
      JSON.stringify(processo.dadosNovos),
      processo.criadoPor,
      processo.criadoEm,
    ],
  );
}

export async function inserirEnvio(
  db: Executor,
  idProcesso: string,
  idUsuario: string,
  enviadoEm: Date,
): Promise<void> {
  await db.consultar(
    'INSERT INTO envio (id_processo, id_usuario, enviado_em) VALUES ($1, $2, $3)',
    [idProcesso, idUsuario, enviadoEm],
  );
}

export async function buscarProcesso(
  db: Executor,
  idProcesso: string,
): Promise<Processo | undefined> {
  const { rows } = await db.consultar<LinhaDeProcesso>(
    `SELECT ${COLUNAS} FROM processo p WHERE p.id_processo = $1`,
    [idProcesso],
  );
  return rows[0] && paraProcesso(rows[0]);
}

export async function listarPorCliente(
  db: Executor,
  idCliente: string,
  status?: StatusDoProcesso,
): Promise<Processo[]> {
  const { rows } = await db.consultar<LinhaDeProcesso>(
    `SELECT ${COLUNAS} FROM processo p
      WHERE p.id_cliente = $1 AND ($2::text IS NULL OR p.status = $2)
      ORDER BY p.criado_em, p.id_processo`,
    [idCliente, status ?? null],
  );
  return rows.map(paraProcesso);
}

/** A fila vem em uma única consulta, já com o último envio e quem enviou (BR4.6). */
export async function listarFila(db: Executor): Promise<Processo[]> {
  const { rows } = await db.consultar<LinhaDeProcesso>(
    `SELECT ${COLUNAS}, u.nome AS "enviadoPor", e.enviado_em AS "enviadoEm"
       FROM processo p
       JOIN LATERAL (
         SELECT id_usuario, enviado_em FROM envio
          WHERE envio.id_processo = p.id_processo
          ORDER BY enviado_em DESC, id_envio DESC LIMIT 1) e ON true
       JOIN usuario u ON u.id_usuario = e.id_usuario
      WHERE p.status = 'enviadoParaBackoffice'
      ORDER BY e.enviado_em, p.id_processo`,
  );
  return rows.map(paraProcesso);
}

/** A marca é condicionada ao status e à versão vista e não muda a versão. */
export async function marcarPublicacaoIncerta(
  db: Executor,
  idProcesso: string,
  versao: number,
): Promise<boolean> {
  const resultado = await db.consultar(
    `UPDATE processo SET publicacao_incerta = true
      WHERE id_processo = $1 AND status = 'enviadoParaBackoffice' AND versao = $2`,
    [idProcesso, versao],
  );
  return resultado.rowCount === 1;
}

/** Só uma gravação de aceite vale por processo (BR5.3). */
export async function concluirAceite(
  db: Executor,
  idProcesso: string,
  versao: number,
  decididoPor: string,
  decididoEm: Date,
): Promise<boolean> {
  const resultado = await db.consultar(
    `UPDATE processo SET status = 'aceitoEnviadoParaProcessamento', decidido_por = $3,
            decidido_em = $4, publicacao_incerta = false, versao = versao + 1
      WHERE id_processo = $1 AND status = 'enviadoParaBackoffice' AND versao = $2`,
    [idProcesso, versao, decididoPor, decididoEm],
  );
  return resultado.rowCount === 1;
}
