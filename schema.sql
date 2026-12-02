-- Schema SQLite do Web Eventos (equivalente ao banco.db em MySQL, com campos extras do formulário)
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS artistas (
    id_artista INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    genero_musical TEXT,
    descricao TEXT,
    imagem TEXT
);

CREATE TABLE IF NOT EXISTS eventos (
    id_evento INTEGER PRIMARY KEY AUTOINCREMENT,
    nome_evento TEXT NOT NULL,
    descricao TEXT,
    data_evento TEXT,
    horario TEXT,
    local TEXT,
    cidade TEXT,
    estado TEXT,
    tipo TEXT,
    orcamento REAL,
    status TEXT DEFAULT 'Ativo',
    criado_em TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS artistas_eventos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    id_artista INTEGER REFERENCES artistas(id_artista),
    id_evento INTEGER REFERENCES eventos(id_evento)
);

CREATE TABLE IF NOT EXISTS usuarios (
    id_usuario INTEGER PRIMARY KEY AUTOINCREMENT,
    nome TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    senha TEXT NOT NULL,
    telefone TEXT
);

CREATE TABLE IF NOT EXISTS ingressos (
    id_ingresso INTEGER PRIMARY KEY AUTOINCREMENT,
    id_evento INTEGER REFERENCES eventos(id_evento),
    tipo TEXT,
    preco REAL,
    quantidade INTEGER
);

CREATE TABLE IF NOT EXISTS vendas (
    id_venda INTEGER PRIMARY KEY AUTOINCREMENT,
    id_usuario INTEGER REFERENCES usuarios(id_usuario),
    id_ingresso INTEGER REFERENCES ingressos(id_ingresso),
    quantidade INTEGER,
    valor_total REAL,
    data_compra TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS solicitacoes (
    id_solicitacao INTEGER PRIMARY KEY AUTOINCREMENT,
    id_usuario INTEGER REFERENCES usuarios(id_usuario),
    id_artista INTEGER REFERENCES artistas(id_artista),
    data_solicitacao TEXT DEFAULT CURRENT_TIMESTAMP
);
