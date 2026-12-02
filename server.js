/*
  Web Eventos - servidor local (Node.js, sem dependências).

  Fluxo: o navegador envia os dados em JSON para /api/...,
  o servidor valida o JSON e grava no banco SQLite
  (banco-de-dados/banco.sqlite).

  Rodar:  node server.js   ->   http://localhost:3000
  Requer Node.js 22.13 ou superior (usa o módulo nativo node:sqlite).
*/
"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");

const PORTA = process.env.PORT || 3000;
const BASE = __dirname;
const DB_PATH = path.join(BASE, "banco-de-dados", "banco.sqlite");

/* ---------- banco ---------- */

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(fs.readFileSync(path.join(BASE, "schema.sql"), "utf8"));

if (db.prepare("SELECT COUNT(*) AS n FROM artistas").get().n === 0) {
  const ins = db.prepare("INSERT INTO artistas (nome, genero_musical, descricao) VALUES (?, ?, ?)");
  ins.run("Base Compo", "A definir", "Artista cadastrado no Web Eventos");
  ins.run("Matuê", "Trap / Rap", "Artista brasileiro de trap");
  ins.run("Negão Original", "Rap / Funk", "Artista cadastrado no Web Eventos");
}

/* ---------- senhas (scrypt + salt) ---------- */

function hashSenha(senha) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(senha, salt, 64).toString("hex");
  return salt + ":" + hash;
}

function confereSenha(senha, guardada) {
  const [salt, hash] = String(guardada).split(":");
  const novo = crypto.scryptSync(senha, salt, 64);
  const antigo = Buffer.from(hash, "hex");
  return antigo.length === novo.length && crypto.timingSafeEqual(antigo, novo);
}

/* ---------- utilitários HTTP ---------- */

class ErroHttp extends Error {
  constructor(status, msg) { super(msg); this.status = status; }
}

function responder(res, status, obj) {
  const corpo = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(corpo)
  });
  res.end(corpo);
}

function lerJSON(req) {
  return new Promise((resolve, reject) => {
    let texto = "";
    req.on("data", (c) => {
      texto += c;
      if (texto.length > 100000) { reject(new ErroHttp(413, "Requisição grande demais.")); req.destroy(); }
    });
    req.on("end", () => {
      try {
        const d = JSON.parse(texto);
        if (d === null || typeof d !== "object" || Array.isArray(d)) throw new Error();
        resolve(d);
      } catch (e) { reject(new ErroHttp(400, "JSON inválido.")); }
    });
  });
}

const txt = (d, campo) => String(d[campo] == null ? "" : d[campo]).trim();

/* ---------- rotas da API ---------- */

function eventoParaJSON(r) {
  return {
    id: r.id_evento, name: r.nome_evento, date: r.data_evento, time: r.horario,
    type: r.tipo, budget: r.orcamento, location: r.local, description: r.descricao
  };
}

const rotas = {
  "POST /api/usuarios": async (req) => {
    const d = await lerJSON(req);
    const nome = txt(d, "name"), email = txt(d, "email").toLowerCase();
    const senha = String(d.password == null ? "" : d.password);
    if (!nome) throw new ErroHttp(400, "Informe seu nome.");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new ErroHttp(400, "E-mail inválido.");
    if (senha.length < 6) throw new ErroHttp(400, "A senha precisa ter ao menos 6 caracteres.");
    if (db.prepare("SELECT 1 FROM usuarios WHERE email = ?").get(email))
      throw new ErroHttp(409, "Este e-mail já está cadastrado.");
    db.prepare("INSERT INTO usuarios (nome, email, senha) VALUES (?, ?, ?)")
      .run(nome, email, hashSenha(senha));
    return [201, { ok: true }];
  },

  "POST /api/login": async (req) => {
    const d = await lerJSON(req);
    const email = txt(d, "email").toLowerCase();
    const senha = String(d.password == null ? "" : d.password);
    const u = db.prepare("SELECT * FROM usuarios WHERE email = ?").get(email);
    if (!u) throw new ErroHttp(404, "Você ainda não possui uma conta.");
    if (!confereSenha(senha, u.senha)) throw new ErroHttp(401, "E-mail ou senha incorretos.");
    return [200, { ok: true, name: u.nome, email: u.email }];
  },

  "GET /api/eventos": async () => {
    const rows = db.prepare(
      "SELECT * FROM eventos WHERE status = 'Ativo' ORDER BY data_evento, horario").all();
    return [200, rows.map(eventoParaJSON)];
  },

  "POST /api/eventos": async (req) => {
    const d = await lerJSON(req);
    const nome = txt(d, "name"), data = txt(d, "date"), hora = txt(d, "time");
    const tipo = txt(d, "type"), local = txt(d, "location"), desc = txt(d, "description");
    if (!nome || !data || !hora || !tipo || !local || !desc || txt(d, "budget") === "")
      throw new ErroHttp(400, "Preencha todos os campos.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || !/^\d{2}:\d{2}/.test(hora))
      throw new ErroHttp(400, "Data ou horário inválido.");
    const orc = Number(d.budget);
    if (!Number.isFinite(orc) || orc < 0) throw new ErroHttp(400, "Orçamento inválido.");
    const r = db.prepare(
      "INSERT INTO eventos (nome_evento, descricao, data_evento, horario, local, tipo, orcamento) " +
      "VALUES (?, ?, ?, ?, ?, ?, ?)").run(nome, desc, data, hora, local, tipo, orc);
    const ev = db.prepare("SELECT * FROM eventos WHERE id_evento = ?").get(Number(r.lastInsertRowid));
    return [201, { ok: true, evento: eventoParaJSON(ev) }];
  },

  "POST /api/solicitacoes": async (req) => {
    const d = await lerJSON(req);
    const artista = txt(d, "artist"), email = txt(d, "email").toLowerCase();
    const u = db.prepare("SELECT id_usuario FROM usuarios WHERE email = ?").get(email);
    if (!u) throw new ErroHttp(401, "Faça login para solicitar uma apresentação.");
    if (!artista) throw new ErroHttp(400, "Artista não informado.");
    let a = db.prepare("SELECT id_artista FROM artistas WHERE nome = ?").get(artista);
    const idArtista = a ? a.id_artista
      : Number(db.prepare("INSERT INTO artistas (nome) VALUES (?)").run(artista).lastInsertRowid);
    db.prepare("INSERT INTO solicitacoes (id_usuario, id_artista) VALUES (?, ?)")
      .run(u.id_usuario, idArtista);
    return [201, { ok: true }];
  }
};

/* ---------- arquivos do site (só os públicos) ---------- */

const PUBLICOS = {
  "index.html": "text/html; charset=utf-8",
  "eventos.html": "text/html; charset=utf-8",
  "artistas.html": "text/html; charset=utf-8",
  "perfil-artista.html": "text/html; charset=utf-8",
  "cadastro-evento.html": "text/html; charset=utf-8",
  "script.js": "text/javascript; charset=utf-8",
  "style.css": "text/css; charset=utf-8"
};

function servirArquivo(res, nome) {
  if (!Object.prototype.hasOwnProperty.call(PUBLICOS, nome))
    return responder(res, 404, { ok: false, erro: "Não encontrado." });
  fs.readFile(path.join(BASE, nome), (err, buf) => {
    if (err) return responder(res, 404, { ok: false, erro: "Não encontrado." });
    res.writeHead(200, { "Content-Type": PUBLICOS[nome] });
    res.end(buf);
  });
}

/* ---------- servidor ---------- */

const servidor = http.createServer(async (req, res) => {
  const caminho = new URL(req.url, "http://localhost").pathname;
  try {
    const handler = rotas[req.method + " " + caminho];
    if (handler) {
      const [status, corpo] = await handler(req);
      return responder(res, status, corpo);
    }
    if (req.method === "GET") {
      return servirArquivo(res, caminho === "/" ? "index.html" : caminho.slice(1));
    }
    responder(res, 404, { ok: false, erro: "Não encontrado." });
  } catch (e) {
    if (e instanceof ErroHttp) return responder(res, e.status, { ok: false, erro: e.message });
    console.error(e);
    responder(res, 500, { ok: false, erro: "Erro interno no servidor." });
  }
});

servidor.listen(PORTA, () => console.log("Web Eventos rodando em http://localhost:" + PORTA));
