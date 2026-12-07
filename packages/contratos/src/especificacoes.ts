/**
 * Especificações dos contratos em OpenAPI (C1) e AsyncAPI (C2), geradas dos mesmos
 * esquemas que o código usa para validar. Assim a especificação nunca se afasta do
 * que o programa de negócio, dono dos contratos, aceita e devolve.
 * Os arquivos gerados ficam em apps/negocio/contratos/ (`npm run contratos`);
 * um teste confere que estão em dia.
 */
import {
  COOKIE_DE_SESSAO,
  ESQUEMAS_DE_PEDIDO,
  ESQUEMAS_DE_RESPOSTA,
  LIMITE_DO_CORPO_BYTES,
  PRAZOS,
  PREFIXO_DA_API,
  ROTAS_C1,
} from './c1.ts';
import { ESQUEMA_C2, TOPICO_C2, VERSAO_DA_MENSAGEM } from './c2.ts';
import { STATUS_DO_ERRO } from './erros.ts';

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

const CHAVE_SIMPLES = /^[A-Za-z_][A-Za-z0-9_-]*$/;

/** Emissor mínimo de YAML para os documentos gerados aqui (sem dependência). */
export function paraYaml(valor: Json, recuo = 0): string {
  const margem = ' '.repeat(recuo);
  const escalar = (v: Json): string => (typeof v === 'string' ? JSON.stringify(v) : String(v));
  if (valor === null || typeof valor !== 'object') return `${margem}${escalar(valor)}\n`;
  if (Array.isArray(valor)) {
    if (valor.length === 0) return `${margem}[]\n`;
    return valor
      .map((item) => {
        if (item === null || typeof item !== 'object') return `${margem}- ${escalar(item)}\n`;
        const interno = paraYaml(item, recuo + 2);
        return `${margem}- ${interno.slice(recuo + 2)}`;
      })
      .join('');
  }
  const entradas = Object.entries(valor);
  if (entradas.length === 0) return `${margem}{}\n`;
  return entradas
    .map(([chave, v]) => {
      const nome = CHAVE_SIMPLES.test(chave) ? chave : JSON.stringify(chave);
      if (v === null || typeof v !== 'object') return `${margem}${nome}: ${escalar(v)}\n`;
      if (Array.isArray(v) ? v.length === 0 : Object.keys(v).length === 0) {
        return `${margem}${nome}: ${Array.isArray(v) ? '[]' : '{}'}\n`;
      }
      return `${margem}${nome}:\n${paraYaml(v, recuo + 2)}`;
    })
    .join('');
}

const clonar = <T>(v: T): Json => JSON.parse(JSON.stringify(v)) as Json;
const ref = (nome: string): Json => ({ $ref: `#/components/schemas/${nome}` });

const SESSAO: Json = { cookieSessao: [] };

interface Operacao {
  rota: keyof typeof ROTAS_C1;
  id: string;
  resumo: string;
  perfis: string;
  corpo?: string;
  sucesso: { status: string; descricao: string; esquema?: string };
  parametros?: Json[];
  publica?: true;
  seguranca?: string;
}

const OPERACOES: Operacao[] = [
  {
    rota: 'entrar',
    id: 'entrar',
    resumo:
      'Abre a sessão. Devolve o cookie de sessão e se a troca da senha inicial é obrigatória.',
    perfis: 'pública',
    corpo: 'Credenciais',
    sucesso: { status: '200', descricao: 'Sessão aberta.', esquema: 'Sessao' },
    publica: true,
  },
  {
    rota: 'sair',
    id: 'sair',
    resumo: 'Encerra a sessão atual.',
    perfis: 'qualquer perfil, mesmo com troca de senha pendente',
    sucesso: { status: '204', descricao: 'Sessão encerrada.' },
  },
  {
    rota: 'trocarSenha',
    id: 'trocarSenha',
    resumo: 'Troca a senha. Única operação, com sair e sessaoAtual, permitida com troca pendente.',
    perfis: 'qualquer perfil, mesmo com troca de senha pendente',
    corpo: 'TrocaDeSenha',
    sucesso: { status: '204', descricao: 'Senha trocada.' },
  },
  {
    rota: 'sessaoAtual',
    id: 'sessaoAtual',
    resumo: 'Lê perfis e troca obrigatória (BR1.10). Não renova o prazo da sessão.',
    perfis: 'qualquer perfil, mesmo com troca de senha pendente',
    sucesso: { status: '200', descricao: 'Sessão atual.', esquema: 'SessaoAtual' },
  },
  {
    rota: 'consultarCpf',
    id: 'consultarCpf',
    resumo: 'Consulta um CPF. Devolve só a existência e o status do cliente.',
    perfis: 'setorDeCadastro ou backoffice',
    corpo: 'ConsultaDeCpf',
    sucesso: { status: '200', descricao: 'Resultado da consulta.', esquema: 'ConsultaDeCliente' },
  },
  {
    rota: 'listarProcessos',
    id: 'listarProcessos',
    resumo: 'Lista processos, por status e/ou cliente.',
    perfis: 'setorDeCadastro ou backoffice',
    sucesso: { status: '200', descricao: 'Lista de processos.' },
    parametros: [
      {
        name: 'status',
        in: 'query',
        required: false,
        schema: clonar(ESQUEMAS_DE_PEDIDO.filtroDeProcessos.properties.status),
      },
      {
        name: 'idCliente',
        in: 'query',
        required: false,
        schema: clonar(ESQUEMAS_DE_PEDIDO.filtroDeProcessos.properties.idCliente),
      },
    ],
  },
  {
    rota: 'verProcesso',
    id: 'verProcesso',
    resumo: 'Abre um processo, com os dados propostos.',
    perfis: 'setorDeCadastro ou backoffice',
    sucesso: { status: '200', descricao: 'O processo.', esquema: 'Processo' },
    parametros: [{ name: 'idProcesso', in: 'path', required: true, schema: ref('IdNumerico') }],
  },
  {
    rota: 'abrirProcesso',
    id: 'abrirProcesso',
    resumo: 'Cadastra e envia ao Backoffice, numa só ação (sem rascunho nesta fatia).',
    perfis: 'setorDeCadastro',
    corpo: 'AbrirProcesso',
    sucesso: {
      status: '201',
      descricao: 'Processo criado em Enviado para Backoffice.',
      esquema: 'Processo',
    },
  },
  {
    rota: 'decidirProcesso',
    id: 'decidirProcesso',
    resumo:
      'Aceita o cadastro: marca publicação incerta, publica no tópico e conclui. O prazo é maior que o das demais.',
    perfis: 'backoffice',
    corpo: 'Decisao',
    sucesso: { status: '200', descricao: 'Aceito e publicado.', esquema: 'Processo' },
    parametros: [{ name: 'idProcesso', in: 'path', required: true, schema: ref('IdNumerico') }],
  },
];

function nomeDoEsquema(chave: string): string {
  return chave.charAt(0).toUpperCase() + chave.slice(1);
}

export function gerarOpenApi(): string {
  const paths: { [k: string]: { [m: string]: Json } } = {};
  for (const op of OPERACOES) {
    const rota = ROTAS_C1[op.rota];
    const caminho = rota.caminho.replace(/:(\w+)/g, '{$1}').slice(PREFIXO_DA_API.length);
    const operacao: { [k: string]: Json } = {
      operationId: op.id,
      summary: op.resumo,
      'x-perfis': op.perfis,
      'x-classe': rota.classe,
      'x-prazoMs': 'aceite' in rota ? PRAZOS.negocioAceiteMs : PRAZOS.negocioMs,
      ...(op.parametros ? { parameters: op.parametros } : {}),
      ...(op.corpo
        ? {
            requestBody: {
              required: true,
              content: { 'application/json': { schema: ref(op.corpo) } },
            },
          }
        : {}),
      ...(op.publica ? { security: [] } : { security: [SESSAO] }),
      responses: {
        [op.sucesso.status]: {
          description: op.sucesso.descricao,
          ...(op.sucesso.esquema
            ? { content: { 'application/json': { schema: ref(op.sucesso.esquema) } } }
            : op.id === 'listarProcessos'
              ? {
                  content: {
                    'application/json': { schema: { type: 'array', items: ref('Processo') } },
                  },
                }
              : {}),
        },
        default: {
          description: 'Erro. O código está em `codigo`; o status HTTP segue a tabela de `Erro`.',
          content: { 'application/json': { schema: ref('Erro') } },
        },
      },
    };
    (paths[caminho] ??= {})[rota.metodo.toLowerCase()] = operacao;
  }

  const esquemas: { [k: string]: Json } = {
    IdNumerico: { type: 'string', pattern: '^[0-9]{1,19}$' },
  };
  const pedidos: Record<string, string> = {
    credenciais: 'Credenciais',
    trocaDeSenha: 'TrocaDeSenha',
    consultaDeCpf: 'ConsultaDeCpf',
    abrirProcesso: 'AbrirProcesso',
    decisao: 'Decisao',
  };
  for (const [chave, nome] of Object.entries(pedidos)) {
    esquemas[nome] = clonar(ESQUEMAS_DE_PEDIDO[chave as keyof typeof ESQUEMAS_DE_PEDIDO]);
  }
  for (const [chave, esquema] of Object.entries(ESQUEMAS_DE_RESPOSTA)) {
    esquemas[nomeDoEsquema(chave)] = clonar(esquema);
  }
  const tabela = Object.entries(STATUS_DO_ERRO)
    .map(([codigo, status]) => `${codigo}: ${status}`)
    .join('; ');
  (esquemas.Erro as { [k: string]: Json }).description = `Status HTTP por código: ${tabela}.`;

  return paraYaml({
    openapi: '3.1.0',
    info: {
      title: 'C1 - Interfaces para negócio',
      version: '1.0.0',
      description:
        'Contrato interno entre o servidor de interfaces e o programa de negócio, com os ajustes da U1. ' +
        'Gerado de packages/contratos (npm run contratos); não edite à mão. ' +
        `Corpo de até ${LIMITE_DO_CORPO_BYTES} bytes, só application/json, sem coerção de tipos, esquemas fechados. ` +
        `Pedidos fora de ${PREFIXO_DA_API} não existem aqui. Prazos no negócio: ${PRAZOS.negocioMs} ms e ${PRAZOS.negocioAceiteMs} ms no aceite; nunca há repetição.`,
    },
    servers: [{ url: PREFIXO_DA_API, description: 'HTTPS, porta 3443, rede privada' }],
    paths,
    components: {
      securitySchemes: {
        cookieSessao: {
          type: 'apiKey',
          in: 'cookie',
          name: COOKIE_DE_SESSAO,
          description: 'Repassado pelas interfaces; a sessão vale 15 minutos de inatividade.',
        },
      },
      schemas: esquemas,
    },
  } as Json);
}

export function gerarAsyncApi(): string {
  return paraYaml({
    asyncapi: '3.0.0',
    info: {
      title: 'C2 - Cadastro aceito',
      version: String(VERSAO_DA_MENSAGEM),
      description:
        'Mensagem publicada pelo programa de negócio quando o Backoffice aceita um cadastro. ' +
        'Gerado de packages/contratos (npm run contratos); não edite à mão. ' +
        'A chave da mensagem é o idCliente. Publicação com acks=all e produtor idempotente; ' +
        'a entrega é pelo menos uma vez, então quem consome precisa tolerar repetição (idProcesso).',
    },
    channels: {
      cadastroAceito: {
        address: TOPICO_C2,
        messages: { CadastroAceito: { $ref: '#/components/messages/CadastroAceito' } },
      },
    },
    operations: {
      publicarCadastroAceito: {
        action: 'send',
        channel: { $ref: '#/channels/cadastroAceito' },
        summary: 'O negócio publica; só ele escreve no tópico.',
      },
    },
    components: {
      messages: {
        CadastroAceito: {
          contentType: 'application/json',
          payload: clonar(ESQUEMA_C2),
        },
      },
    },
  } as Json);
}
