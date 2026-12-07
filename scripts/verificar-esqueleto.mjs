/**
 * Verificação de ponta a ponta da fatia fina: sobe o negócio e as interfaces
 * por HTTPS e percorre entrar, trocar a senha inicial, consultar CPF, cadastrar,
 * enviar, abrir a fila e aceitar, até a publicação no tópico.
 *
 * Com KAFKA_BROKERS: cria um tópico próprio, publica de verdade e lê a mensagem
 * de volta. Sem tópico, FALHA. Só roda com tópico em memória quando se passa
 * --topico-simulado, e então o resultado diz que a publicação real NÃO foi comprovada.
 *
 * Banco: usa BANCO_ADMIN_URL (um PostgreSQL só de testes) ou sobe um temporário.
 * Só dados fictícios. Nada é impresso além de etapas e resultados.
 */
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { request } from 'node:https';
import { join } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { CABECALHO_REQUISICAO, VALOR_REQUISICAO, completarCpf } from '@cadastro/contratos';
import { criarTopico, lerTopico } from '../apps/negocio/src/operacao/topico.ts';
import { gerarCertificadosDeDesenvolvimento } from './apoio/certificados.ts';
import { prepararBancoLocal } from './apoio/ambiente-local.ts';
import { iniciarPostgresTemporario, portaLivre } from './apoio/postgres-temporario.ts';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const simulado = process.argv.includes('--topico-simulado');
const brokers = process.env.KAFKA_BROKERS;

if (!brokers && !simulado) {
  console.error(
    'Sem tópico, não há o que verificar.\n' +
      '  - Defina KAFKA_BROKERS (por exemplo, localhost:9092 com o compose.yaml) para publicar de verdade, ou\n' +
      '  - passe --topico-simulado para usar um tópico em memória (a publicação real NÃO será comprovada).',
  );
  process.exit(2);
}

const sufixo = randomBytes(4).toString('hex');
const pasta = join(raiz, '.certs', `verificacao-${sufixo}`);
const nomeDoBanco = `verificacao_${sufixo}`;
const nomeDoTopico = `verificacao.cadastro.${sufixo}`;
const processosFilhos = [];
const saidas = new Map();
let temporario;
let adminUrl = process.env.BANCO_ADMIN_URL;
let etapa = 0;

const ok = (texto) => console.log(`  [ok] ${++etapa}. ${texto}`);
function falhar(texto) {
  throw new Error(texto);
}
function conferir(condicao, texto) {
  if (!condicao) falhar(texto);
}

// --- cliente HTTPS com cookie, sempre pela origem pública das interfaces ---
function criarCliente(porta, ca) {
  let cookie;
  const origem = `https://localhost:${porta}`;
  return {
    chamar(metodo, caminho, corpo) {
      return new Promise((resolver, rejeitar) => {
        const dados = corpo === undefined ? undefined : JSON.stringify(corpo);
        const cabecalhos = { accept: 'application/json' };
        if (cookie) cabecalhos.cookie = cookie;
        if (dados !== undefined) cabecalhos['content-type'] = 'application/json';
        if (metodo !== 'GET') {
          cabecalhos.origin = origem;
          cabecalhos[CABECALHO_REQUISICAO] = VALOR_REQUISICAO;
        }
        const pedido = request(
          {
            host: 'localhost',
            port: porta,
            path: caminho,
            method: metodo,
            headers: cabecalhos,
            ca,
            timeout: 20_000,
          },
          (resposta) => {
            const pedacos = [];
            resposta.on('data', (p) => pedacos.push(p));
            resposta.on('end', () => {
              for (const c of resposta.headers['set-cookie'] ?? []) {
                const [par] = c.split(';');
                cookie = /Max-Age=0|Expires=Thu, 01 Jan 1970/i.test(c) ? undefined : par;
              }
              const texto = Buffer.concat(pedacos).toString('utf8');
              let json;
              try {
                json = texto ? JSON.parse(texto) : undefined;
              } catch {
                json = undefined;
              }
              resolver({
                status: resposta.statusCode ?? 0,
                json,
                texto,
                cabecalhos: resposta.headers,
              });
            });
          },
        );
        pedido.on('timeout', () => pedido.destroy(new Error('tempo esgotado')));
        pedido.on('error', rejeitar);
        if (dados !== undefined) pedido.write(dados);
        pedido.end();
      });
    },
  };
}

function iniciarPrograma(nome, arquivo, ambiente) {
  const filho = spawn(process.execPath, [join(raiz, arquivo)], {
    cwd: raiz,
    env: { ...process.env, ...ambiente },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const linhas = [];
  saidas.set(nome, linhas);
  const guardar = (p) => {
    linhas.push(...String(p).split('\n').filter(Boolean));
    while (linhas.length > 30) linhas.shift();
  };
  filho.stdout.on('data', guardar);
  filho.stderr.on('data', guardar);
  processosFilhos.push(filho);
  return filho;
}

async function esperarSaude(cliente, nome) {
  const limite = Date.now() + 40_000;
  while (Date.now() < limite) {
    try {
      const r = await cliente.chamar('GET', '/saude/vivo');
      if (r.status === 200) return;
    } catch {
      // ainda subindo
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  falhar(`O programa ${nome} não ficou de pé em 40 s.`);
}

async function encerrarTudo() {
  for (const filho of processosFilhos) filho.kill('SIGTERM');
  await new Promise((r) => setTimeout(r, 500));
  for (const filho of processosFilhos) if (filho.exitCode === null) filho.kill('SIGKILL');
  rmSync(pasta, { recursive: true, force: true });
  if (adminUrl) {
    const c = new pg.Client({ connectionString: adminUrl });
    try {
      await c.connect();
      await c.query(`DROP DATABASE IF EXISTS ${pg.escapeIdentifier(nomeDoBanco)} WITH (FORCE)`);
    } catch {
      // melhor esforço
    } finally {
      await c.end().catch(() => {});
    }
  }
  await temporario?.encerrar().catch(() => {});
}

async function executar() {
  console.log('Verificação de ponta a ponta da fatia fina (dados fictícios)');

  // 1. Aplicação web compilada.
  if (!existsSync(join(raiz, 'apps', 'interfaces', 'dist', 'web', 'index.html'))) {
    const r = spawnSync(
      process.execPath,
      [
        join(raiz, 'node_modules', 'vite', 'bin', 'vite.js'),
        'build',
        '--config',
        'apps/interfaces/vite.config.ts',
      ],
      { cwd: raiz, stdio: 'ignore' },
    );
    conferir(r.status === 0, 'Não foi possível compilar a aplicação web (npm run build:web).');
  }
  ok('aplicação web compilada');

  // 2. Banco, papéis, migrações e contas.
  if (!adminUrl) {
    temporario = await iniciarPostgresTemporario();
    adminUrl = temporario.urlAdmin;
  }
  const banco = await prepararBancoLocal(adminUrl, nomeDoBanco);
  conferir(banco.contas.criadas.length === 2, 'As duas contas de exemplo não foram criadas.');
  const senhaInicial = (login) => banco.contas.criadas.find((c) => c.login === login).senhaInicial;
  ok('banco preparado: cinco papéis, migrações e duas contas fictícias');

  // 3. Tópico.
  let configDoTopico;
  if (brokers) {
    configDoTopico = { brokers: brokers.split(','), nome: nomeDoTopico, autenticacao: 'nenhuma' };
    const d = await criarTopico(configDoTopico, {
      particoes: 1,
      retencaoMs: 3_600_000,
      replicacao: 1,
    });
    ok(`tópico real criado: ${d.nome}`);
  }

  // 4. Certificados e os dois programas.
  mkdirSync(pasta, { recursive: true });
  const certs = await gerarCertificadosDeDesenvolvimento(1);
  const arq = (nome, conteudo) => {
    const caminho = join(pasta, nome);
    writeFileSync(caminho, conteudo, { mode: 0o600 });
    return caminho;
  };
  const caminhoCa = arq('ca.crt', certs.ca);
  const portaNegocio = await portaLivre();
  const portaInterfaces = await portaLivre();
  iniciarPrograma('negocio', 'apps/negocio/src/main.ts', {
    AMBIENTE: 'local',
    HOST: '127.0.0.1',
    PORTA: String(portaNegocio),
    TLS_CERTIFICADO_ARQUIVO: arq('negocio.crt', certs.negocio.cert),
    TLS_CHAVE_ARQUIVO: arq('negocio.key', certs.negocio.key),
    BANCO_HOST: banco.host,
    BANCO_PORTA: String(banco.porta),
    BANCO_NOME: banco.nome,
    BANCO_USUARIO: 'cadastro_aplicacao',
    BANCO_SENHA: banco.senhas.aplicacao,
    BANCO_TLS: 'desligado',
    TOPICO_AUTENTICACAO: 'nenhuma',
    TOPICO_NOME: nomeDoTopico,
    ...(brokers ? { TOPICO_BROKERS: brokers } : { TOPICO_SIMULADO: 'sim' }),
  });
  iniciarPrograma('interfaces', 'apps/interfaces/src/servidor/main.ts', {
    AMBIENTE: 'local',
    HOST: '127.0.0.1',
    PORTA: String(portaInterfaces),
    TLS_CERTIFICADO_ARQUIVO: arq('interfaces.crt', certs.interfaces.cert),
    TLS_CHAVE_ARQUIVO: arq('interfaces.key', certs.interfaces.key),
    ORIGEM_PUBLICA: `https://localhost:${portaInterfaces}`,
    NEGOCIO_URL: `https://localhost:${portaNegocio}`,
    NEGOCIO_CA_ARQUIVO: caminhoCa,
  });
  const direto = criarCliente(portaNegocio, certs.ca);
  const web = criarCliente(portaInterfaces, certs.ca);
  await esperarSaude(direto, 'negocio');
  await esperarSaude(web, 'interfaces');
  ok('negócio e interfaces no ar, ambos por HTTPS com certificado conferido');

  // 5. A página é entregue.
  const pagina = await web.chamar('GET', '/');
  conferir(
    pagina.status === 200 && pagina.texto.includes('id="raiz"'),
    'A aplicação web não foi entregue.',
  );
  conferir(
    Boolean(pagina.cabecalhos['content-security-policy']),
    'Faltou o cabeçalho de segurança.',
  );
  ok('aplicação web entregue com cabeçalhos de segurança');

  // 6. Sem sessão, tudo é recusado.
  const semSessao = await web.chamar('GET', '/api/v1/processos');
  conferir(semSessao.status === 401, `Sem sessão deveria dar 401, deu ${semSessao.status}.`);
  ok('pedido sem sessão recusado (401)');

  // 7. Entrar, trocar a senha inicial, entrar já com a senha nova.
  const novaSenha = randomBytes(15).toString('base64url');
  const entrada = await web.chamar('POST', '/api/v1/sessoes', {
    login: 'ana.setor',
    senha: senhaInicial('ana.setor'),
  });
  conferir(
    entrada.status === 200 && entrada.json?.trocaDeSenhaObrigatoria === true,
    'A entrada com senha inicial deveria pedir a troca.',
  );
  const bloqueado = await web.chamar('POST', '/api/v1/clientes/consultas', { cpf: '52998224725' });
  conferir(bloqueado.status === 403, 'Com troca obrigatória, a consulta deveria ser recusada.');
  const troca = await web.chamar('POST', '/api/v1/senhas/troca', {
    senhaAtual: senhaInicial('ana.setor'),
    novaSenha,
  });
  conferir(troca.status === 204, `A troca de senha deveria dar 204, deu ${troca.status}.`);
  const sessao = await web.chamar('GET', '/api/v1/sessoes/atual');
  conferir(
    sessao.json?.trocaDeSenhaObrigatoria === false &&
      sessao.json?.perfis?.includes('setorDeCadastro'),
    'A sessão deveria estar liberada.',
  );
  ok('Setor de Cadastro entrou, trocou a senha inicial e foi liberado');

  // 8. Consultar CPF (sem cadastro) e cadastrar.
  const cpf = completarCpf(String(100_000_000 + Math.floor(Math.random() * 800_000_000)));
  const consulta = await web.chamar('POST', '/api/v1/clientes/consultas', { cpf });
  conferir(
    consulta.status === 200 && consulta.json?.encontrado === false,
    'O CPF novo deveria vir sem cadastro.',
  );
  ok('CPF consultado: sem cadastro');
  const envio = await web.chamar('POST', '/api/v1/processos', {
    dados: { nome: 'Maria Souza (exemplo)', cpf, email: 'maria@exemplo.test' },
    acao: 'enviar',
  });
  conferir(
    envio.status === 201 && envio.json?.status === 'enviadoParaBackoffice',
    `O envio deveria dar 201, deu ${envio.status}.`,
  );
  const idProcesso = envio.json.idProcesso;
  const repetida = await web.chamar('POST', '/api/v1/clientes/consultas', { cpf });
  conferir(repetida.json?.encontrado === true, 'Depois do envio, o CPF deveria existir.');
  ok(`cadastro enviado ao Backoffice (processo ${idProcesso})`);
  await web.chamar('DELETE', '/api/v1/sessoes');

  // 9. Backoffice: entrar, trocar senha, fila e aceite. O Setor de Cadastro não aceita.
  const senhaBackoffice = randomBytes(15).toString('base64url');
  const entradaB = await web.chamar('POST', '/api/v1/sessoes', {
    login: 'bruno.backoffice',
    senha: senhaInicial('bruno.backoffice'),
  });
  conferir(entradaB.status === 200, 'O Backoffice não conseguiu entrar.');
  const trocaB = await web.chamar('POST', '/api/v1/senhas/troca', {
    senhaAtual: senhaInicial('bruno.backoffice'),
    novaSenha: senhaBackoffice,
  });
  conferir(trocaB.status === 204, 'A troca de senha do Backoffice falhou.');
  const fila = await web.chamar('GET', '/api/v1/processos?status=enviadoParaBackoffice');
  conferir(
    fila.status === 200 && fila.json?.some((p) => p.idProcesso === idProcesso),
    'O processo não apareceu na fila.',
  );
  ok('Backoffice entrou e viu o cadastro na fila');
  const analise = await web.chamar('GET', `/api/v1/processos/${idProcesso}`);
  conferir(
    analise.status === 200 && analise.json?.dadosNovos?.cpf === cpf,
    'A análise não mostrou os dados enviados.',
  );
  const aceite = await web.chamar('POST', `/api/v1/processos/${idProcesso}/decisoes`, {
    decisao: 'aceitar',
    versao: analise.json.versao,
  });
  conferir(
    aceite.status === 200 && aceite.json?.status === 'aceitoEnviadoParaProcessamento',
    `O aceite deveria dar 200, deu ${aceite.status}.`,
  );
  const repetido = await web.chamar('POST', `/api/v1/processos/${idProcesso}/decisoes`, {
    decisao: 'aceitar',
    versao: analise.json.versao,
  });
  conferir(repetido.status === 409, 'Um segundo aceite deveria ser recusado (409).');
  ok('cadastro aceito; segundo aceite recusado');

  // 10. Publicação.
  if (brokers) {
    const lidas = await lerTopico(configDoTopico, `verificacao-${sufixo}`, {
      quantidadeMinima: 1,
      prazoMs: 30_000,
    });
    const mensagem = lidas.map((m) => JSON.parse(m.valor)).find((m) => m.idProcesso === idProcesso);
    conferir(
      mensagem?.cliente?.cpf === cpf && mensagem.cliente.status === 'ativo',
      'A mensagem publicada não foi encontrada no tópico.',
    );
    ok('mensagem lida de volta do tópico Kafka real, com o CPF e o status ativo');
  } else {
    ok('aceite concluído com tópico EM MEMÓRIA (publicação real não comprovada)');
  }

  console.log(
    brokers
      ? '\nResultado: APROVADO. Ponta a ponta com publicação real no Kafka informado.'
      : '\nResultado: APROVADO COM RESSALVA. A publicação real NÃO foi comprovada: o tópico era simulado.\n' +
          'Rode de novo com KAFKA_BROKERS para comprovar a publicação.',
  );
}

let codigo = 0;
try {
  await executar();
} catch (erro) {
  codigo = 1;
  console.error(
    `\n  [FALHOU] etapa ${etapa + 1}: ${erro instanceof Error ? erro.message : 'erro desconhecido'}`,
  );
  for (const [nome, linhas] of saidas) {
    if (linhas.length)
      console.error(`\n  Últimas linhas de ${nome}:\n    ${linhas.slice(-8).join('\n    ')}`);
  }
  console.error('\nResultado: REPROVADO.');
} finally {
  await encerrarTudo();
}
process.exit(codigo);
