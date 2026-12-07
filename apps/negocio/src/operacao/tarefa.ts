/**
 * Rotinas de operação, uma por execução: `node src/operacao/tarefa.ts <rotina>`.
 * Cada rotina roda como tarefa avulsa, com as credenciais do papel dela
 * (infrastructure-specification.md, "Rotinas de operação"). Nenhuma imprime
 * senha, login, hash nem conteúdo de conta.
 *
 *   preparar-banco   BANCO_HOST, BANCO_ADMIN_USUARIO, BANCO_ADMIN_SENHA, BANCO_CA, SEGREDOS_PREFIXO, AWS_REGION
 *   migrar           BANCO_* do papel Migração
 *   criar-topico     TOPICO_*
 *   carregar-contas  BANCO_* do papel Carga, ARQUIVO_DE_CONTAS (JSON), ARGON2_*
 *   recuperar        BANCO_* do papel Recuperação, TOPICO_*, [--confirmar]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { PutSecretValueCommand, SecretsManagerClient } from '@aws-sdk/client-secrets-manager';
import { AMBIENTES, LeitorDeAmbiente } from '@cadastro/contratos/servidor';
import pg from 'pg';
import { lerConfiguracaoDoBanco, lerConfiguracaoDoTopico, lerParametrosArgon2 } from '../config.ts';
import { carregarContas, type ContaParaCarga } from './contas.ts';
import { migrar } from './migrar.ts';
import { garantirPapeis, prepararEsquema, type SenhasDosPapeis } from './preparar-banco.ts';
import { idsDeProcessoNoTopico, marcarPublicacaoIncerta } from './recuperacao.ts';
import { criarTopico, lerTopico } from './topico.ts';

const GRUPO_DE_RECUPERACAO = 'recuperacao-u1';

async function comBanco<T>(
  variaveis: NodeJS.ProcessEnv,
  usar: (cliente: pg.Client) => Promise<T>,
): Promise<T> {
  const leitor = new LeitorDeAmbiente(variaveis);
  const ambiente = leitor.um('AMBIENTE', AMBIENTES);
  const banco = lerConfiguracaoDoBanco(leitor, ambiente);
  leitor.concluir();
  const cliente = new pg.Client({
    host: banco.host,
    port: banco.porta,
    database: banco.nome,
    user: banco.usuario,
    password: banco.senha,
    ssl: banco.tls === 'verify-full' ? { ca: banco.ca, rejectUnauthorized: true } : false,
  });
  await cliente.connect();
  try {
    return await usar(cliente);
  } finally {
    await cliente.end();
  }
}

function configuracaoDoTopico(variaveis: NodeJS.ProcessEnv) {
  const leitor = new LeitorDeAmbiente(variaveis);
  const ambiente = leitor.um('AMBIENTE', AMBIENTES);
  const topico = lerConfiguracaoDoTopico(leitor, ambiente);
  leitor.concluir();
  return topico;
}

async function prepararBanco(variaveis: NodeJS.ProcessEnv): Promise<void> {
  const prefixo = variaveis.SEGREDOS_PREFIXO;
  const { BANCO_HOST: host, BANCO_ADMIN_USUARIO: usuario, BANCO_ADMIN_SENHA: senha } = variaveis;
  if (!prefixo || !host || !usuario || !senha) {
    throw new Error(
      'Defina SEGREDOS_PREFIXO, BANCO_HOST, BANCO_ADMIN_USUARIO e BANCO_ADMIN_SENHA.',
    );
  }
  const conexao = (banco: string): pg.ClientConfig => ({
    host,
    port: Number(variaveis.BANCO_PORTA ?? 5432),
    database: banco,
    user: usuario,
    password: senha,
    // O banco gerenciado exige TLS e é conferido pela autoridade informada.
    ssl:
      variaveis.BANCO_TLS === 'desligado'
        ? false
        : { ca: variaveis.BANCO_CA, rejectUnauthorized: true },
  });
  const gerar = () => randomBytes(24).toString('base64url');
  const senhas: SenhasDosPapeis = {
    migracao: gerar(),
    aplicacao: gerar(),
    carga: gerar(),
    recuperacao: gerar(),
    redefinicao: gerar(),
  };
  const segredos = new SecretsManagerClient({});
  const geral = new pg.Client(conexao('postgres'));
  await geral.connect();
  try {
    await garantirPapeis(geral, senhas);
  } finally {
    await geral.end();
  }
  const admin = new pg.Client(conexao(variaveis.BANCO_NOME ?? 'cadastro'));
  await admin.connect();
  try {
    await prepararEsquema(admin);
  } finally {
    await admin.end();
  }
  // As senhas só passam por aqui para o Secrets Manager; nunca vão para a saída.
  for (const [nome, senha] of Object.entries(senhas)) {
    await segredos.send(
      new PutSecretValueCommand({ SecretId: `${prefixo}/banco-${nome}`, SecretString: senha }),
    );
  }
  console.log('Preparo do banco concluído: cinco papéis e o esquema.');
}

async function executar(rotina: string, variaveis: NodeJS.ProcessEnv): Promise<void> {
  switch (rotina) {
    case 'preparar-banco':
      return prepararBanco(variaveis);
    case 'migrar': {
      const aplicadas = await comBanco(variaveis, migrar);
      console.log(`Migrações aplicadas: ${aplicadas.length}.`);
      return;
    }
    case 'criar-topico': {
      const descricao = await criarTopico(configuracaoDoTopico(variaveis), {
        particoes: Number(variaveis.TOPICO_PARTICOES ?? 3),
        retencaoMs: Number(variaveis.TOPICO_RETENCAO_MS ?? 14 * 24 * 60 * 60_000),
        replicacao: Number(variaveis.TOPICO_REPLICACAO ?? 3),
      });
      console.log(
        `Tópico ${descricao.nome}: ${descricao.particoes} partições; ` +
          `réplicas por partição: ${descricao.replicasPorParticao.join(', ')}.`,
      );
      return;
    }
    case 'carregar-contas': {
      const arquivo = variaveis.ARQUIVO_DE_CONTAS;
      if (!arquivo) throw new Error('Defina ARQUIVO_DE_CONTAS.');
      const contas = JSON.parse(readFileSync(arquivo, 'utf8')) as ContaParaCarga[];
      const argon2 = lerParametrosArgon2(new LeitorDeAmbiente(variaveis));
      const resultado = await comBanco(variaveis, (c) => carregarContas(c, contas, argon2));
      // As senhas iniciais saem só pelo arquivo indicado, nunca pelo log.
      if (variaveis.ARQUIVO_DAS_SENHAS_INICIAIS && resultado.criadas.length > 0) {
        writeFileSync(
          variaveis.ARQUIVO_DAS_SENHAS_INICIAIS,
          JSON.stringify(resultado.criadas, null, 2),
          { mode: 0o600 },
        );
      }
      console.log(
        `Carga de contas: ${resultado.criadas.length} criadas, ${resultado.atualizadas} atualizadas.`,
      );
      return;
    }
    case 'recuperar': {
      const confirmar = process.argv.includes('--confirmar');
      const topico = configuracaoDoTopico(variaveis);
      const mensagens = await lerTopico(topico, GRUPO_DE_RECUPERACAO, {
        prazoMs: Number(variaveis.RECUPERACAO_PRAZO_MS ?? 30_000),
      });
      const ids = idsDeProcessoNoTopico(mensagens);
      const resultado = await comBanco(variaveis, (c) =>
        marcarPublicacaoIncerta(c, ids, confirmar),
      );
      console.log(
        JSON.stringify({
          rotina: 'recuperar',
          confirmado: confirmar,
          instante: new Date().toISOString(),
          lidasNoTopico: mensagens.length,
          idProcessoMarcados: resultado.marcados,
        }),
      );
      return;
    }
    default:
      throw new Error(
        'Rotina desconhecida. Use: preparar-banco, migrar, criar-topico, carregar-contas ou recuperar.',
      );
  }
}

executar(process.argv[2] ?? '', process.env).then(
  () => process.exit(0),
  (erro: unknown) => {
    // Só o tipo do erro: a mensagem original pode conter valores sensíveis.
    console.error(`A rotina falhou (${erro instanceof Error ? erro.name : 'erro'}).`);
    if (erro instanceof Error && erro.name === 'ErroDeConfiguracao') console.error(erro.message);
    process.exit(1);
  },
);
