PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS chamados (
    id INTEGER PRIMARY KEY,
    titulo TEXT NOT NULL,
    descricao TEXT NOT NULL,
    solicitante TEXT NOT NULL,
    prioridade TEXT NOT NULL CHECK (prioridade IN ('Baixa','Média','Alta')),
    status TEXT NOT NULL DEFAULT 'Aberto' CHECK (status IN ('Aberto','Em atendimento','Resolvido')),
    tecnico TEXT NOT NULL DEFAULT '',
    criado_em TEXT NOT NULL,
    versao INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS historico (
    id INTEGER PRIMARY KEY,
    chamado_id INTEGER NOT NULL REFERENCES chamados(id),
    registrado_em TEXT NOT NULL,
    mensagem TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_historico_chamado ON historico(chamado_id, id);

CREATE TABLE IF NOT EXISTS pessoas (
    id INTEGER PRIMARY KEY,
    tipo TEXT NOT NULL CHECK (tipo IN ('cliente','tecnico')),
    nome TEXT NOT NULL,
    chave TEXT NOT NULL,
    ativo INTEGER NOT NULL DEFAULT 1 CHECK (ativo IN (0,1)),
    UNIQUE(tipo, chave)
);

CREATE TABLE IF NOT EXISTS conclusoes (
    id INTEGER PRIMARY KEY,
    chamado_id INTEGER NOT NULL REFERENCES chamados(id),
    tecnico TEXT NOT NULL,
    concluido_em TEXT NOT NULL,
    relatorio TEXT,
    estrelas INTEGER CHECK (estrelas BETWEEN 1 AND 5),
    comentario TEXT,
    reaberto_em TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_conclusao_atual
    ON conclusoes(chamado_id) WHERE reaberto_em IS NULL;
