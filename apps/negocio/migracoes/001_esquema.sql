-- Up Migration
-- Entidades de entities.md (u1-fatia-fina), com ultimaTentativaEm (scalability-design.md).
-- Executada pelo papel de Migração, no esquema "cadastro".

CREATE TABLE usuario (
  id_usuario        bigint GENERATED ALWAYS AS IDENTITY,
  login             text        NOT NULL,
  nome              text        NOT NULL,
  email             text        NOT NULL,
  perfis            text[]      NOT NULL,
  situacao          text        NOT NULL,
  senha_protegida   text        NOT NULL,
  senha_temporaria  boolean     NOT NULL DEFAULT true,
  tentativas_erradas integer    NOT NULL DEFAULT 0,
  bloqueado_ate     timestamptz,
  CONSTRAINT usuario_pkey PRIMARY KEY (id_usuario),
  CONSTRAINT usuario_login_aparado_ck CHECK (login = btrim(login) AND login <> ''),
  CONSTRAINT usuario_perfis_ck CHECK (
    cardinality(perfis) BETWEEN 1 AND 2
    AND perfis <@ ARRAY['setorDeCadastro', 'backoffice']::text[]
    AND (cardinality(perfis) = 1 OR perfis[1] <> perfis[2])
  ),
  CONSTRAINT usuario_situacao_ck CHECK (situacao IN ('ativa', 'desativada')),
  CONSTRAINT usuario_tentativas_ck CHECK (tentativas_erradas >= 0)
);
CREATE UNIQUE INDEX usuario_login_uk ON usuario (lower(login));

CREATE TABLE controle_de_tentativas (
  login_informado     text        NOT NULL,
  tentativas_erradas  integer     NOT NULL DEFAULT 0,
  bloqueado_ate       timestamptz,
  ultima_tentativa_em timestamptz NOT NULL,
  CONSTRAINT controle_de_tentativas_pkey PRIMARY KEY (login_informado),
  CONSTRAINT controle_tentativas_ck CHECK (tentativas_erradas >= 0)
);

CREATE TABLE sessao (
  id_sessao           text        NOT NULL, -- SHA-256 do identificador do cookie
  id_usuario          bigint      NOT NULL REFERENCES usuario (id_usuario),
  iniciada_em         timestamptz NOT NULL,
  ultima_atividade_em timestamptz NOT NULL,
  encerrada_em        timestamptz,
  CONSTRAINT sessao_pkey PRIMARY KEY (id_sessao)
);

CREATE TABLE consulta_realizada (
  id_sessao     text        NOT NULL REFERENCES sessao (id_sessao) ON DELETE CASCADE,
  cpf           text        NOT NULL,
  consultado_em timestamptz NOT NULL,
  CONSTRAINT consulta_realizada_pkey PRIMARY KEY (id_sessao, cpf),
  CONSTRAINT consulta_cpf_ck CHECK (cpf ~ '^[0-9]{11}$')
);

CREATE TABLE cliente (
  id_cliente      bigint       NOT NULL,
  cpf             text         NOT NULL,
  status          text         NOT NULL DEFAULT 'novo',
  nome            varchar(150),
  email           varchar(254),
  telefone        text,
  data_nascimento date,
  cep             text,
  logradouro      varchar(150),
  numero          varchar(20),
  complemento     varchar(100),
  bairro          varchar(100),
  cidade          varchar(100),
  uf              text,
  versao          integer      NOT NULL DEFAULT 1,
  CONSTRAINT cliente_pkey PRIMARY KEY (id_cliente),
  CONSTRAINT cliente_cpf_uk UNIQUE (cpf),
  CONSTRAINT cliente_cpf_ck CHECK (cpf ~ '^[0-9]{11}$'),
  CONSTRAINT cliente_status_ck CHECK (status IN ('novo', 'ativo', 'cancelado')),
  CONSTRAINT cliente_ativo_com_nome_ck CHECK (status <> 'ativo' OR nome IS NOT NULL),
  CONSTRAINT cliente_telefone_ck CHECK (telefone ~ '^[0-9]{10,11}$'),
  CONSTRAINT cliente_cep_ck CHECK (cep ~ '^[0-9]{8}$'),
  CONSTRAINT cliente_uf_ck CHECK (uf IN (
    'AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA',
    'PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'))
);

CREATE TABLE processo (
  id_processo        bigint      NOT NULL,
  id_cliente         bigint      NOT NULL REFERENCES cliente (id_cliente),
  tipo               text        NOT NULL,
  status             text        NOT NULL,
  dados_novos        jsonb       NOT NULL,
  motivo             text,
  motivo_devolucao   text,
  publicacao_incerta boolean     NOT NULL DEFAULT false,
  criado_por         bigint      NOT NULL REFERENCES usuario (id_usuario),
  criado_em          timestamptz NOT NULL,
  decidido_por       bigint      REFERENCES usuario (id_usuario),
  decidido_em        timestamptz,
  versao             integer     NOT NULL DEFAULT 1,
  CONSTRAINT processo_pkey PRIMARY KEY (id_processo),
  CONSTRAINT processo_tipo_ck CHECK (
    tipo IN ('novoCadastro', 'alteracao', 'cancelamento', 'reabertura')),
  CONSTRAINT processo_status_ck CHECK (status IN (
    'rascunho', 'enviadoParaBackoffice', 'devolvidoParaCorrecao',
    'aceitoEnviadoParaProcessamento', 'alteracoesDescartadas')),
  CONSTRAINT processo_dados_ck CHECK (
    jsonb_typeof(dados_novos) = 'object'
    AND COALESCE(dados_novos ->> 'nome', '') <> ''
    AND COALESCE(dados_novos ->> 'cpf', '') ~ '^[0-9]{11}$')
);
-- Índices de performance-design.md.
CREATE INDEX processo_cliente_idx ON processo (id_cliente);
CREATE UNIQUE INDEX processo_um_aberto_uk ON processo (id_cliente)
  WHERE status IN ('rascunho', 'enviadoParaBackoffice', 'devolvidoParaCorrecao');
CREATE INDEX processo_fila_idx ON processo (id_processo)
  WHERE status = 'enviadoParaBackoffice';

CREATE TABLE envio (
  id_envio    bigint GENERATED ALWAYS AS IDENTITY,
  id_processo bigint      NOT NULL REFERENCES processo (id_processo),
  id_usuario  bigint      NOT NULL REFERENCES usuario (id_usuario),
  enviado_em  timestamptz NOT NULL,
  CONSTRAINT envio_pkey PRIMARY KEY (id_envio)
);
CREATE INDEX envio_processo_idx ON envio (id_processo, enviado_em);

CREATE TABLE registro_historico (
  id_registro    bigint GENERATED ALWAYS AS IDENTITY,
  id_cliente     bigint      NOT NULL REFERENCES cliente (id_cliente),
  cpf_do_cliente text        NOT NULL,
  id_processo    bigint      REFERENCES processo (id_processo),
  tipo_registro  text        NOT NULL,
  campo          text        NOT NULL,
  valor_antes    text,
  valor_depois   text,
  id_usuario     bigint      NOT NULL REFERENCES usuario (id_usuario),
  data_hora      timestamptz NOT NULL,
  mensagem       text,
  CONSTRAINT registro_historico_pkey PRIMARY KEY (id_registro),
  CONSTRAINT registro_tipo_ck CHECK (tipo_registro IN (
    'statusDoCliente', 'statusDoProcesso', 'campoProposto', 'campoAtual'))
);

CREATE TABLE tentativa_publicacao (
  id_tentativa bigint GENERATED ALWAYS AS IDENTITY,
  id_processo  bigint      NOT NULL REFERENCES processo (id_processo),
  resultado    text        NOT NULL,
  erro         text,
  tentada_em   timestamptz NOT NULL,
  CONSTRAINT tentativa_publicacao_pkey PRIMARY KEY (id_tentativa),
  CONSTRAINT tentativa_resultado_ck CHECK (resultado IN ('confirmada', 'naoConfirmada'))
);

-- Down Migration
DROP TABLE tentativa_publicacao, registro_historico, envio, processo, cliente,
  consulta_realizada, sessao, controle_de_tentativas, usuario;
