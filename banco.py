"""Conexões SQLite e atualização de bases existentes do Plantão TI."""

import sqlite3
import unicodedata
from contextlib import closing, contextmanager
from datetime import datetime, timezone
from pathlib import Path

from flask import current_app, g

RAIZ = Path(__file__).resolve().parent


def conectar(caminho):
    db = sqlite3.connect(caminho, timeout=15, isolation_level=None)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def conexao():
    if "db" not in g:
        g.db = conectar(current_app.config["BANCO"])
    return g.db


def fechar(_erro):
    db = g.pop("db", None)
    if db is not None:
        db.close()


@contextmanager
def transacao(db, escrita=True):
    db.execute("BEGIN IMMEDIATE" if escrita else "BEGIN")
    try:
        yield db
        db.commit()
    except BaseException:
        db.rollback()
        raise


def agora():
    return datetime.now(timezone.utc).isoformat(timespec="microseconds").replace("+00:00", "Z")


def chave(nome):
    return unicodedata.normalize("NFC", nome.strip()).upper()


def nome_ativo(db, tipo, nome):
    normalizado = chave(nome)
    db.execute("""INSERT INTO pessoas(tipo,nome,chave) VALUES (?,?,?)
                  ON CONFLICT(tipo,chave) DO NOTHING""", (tipo, nome, normalizado))
    pessoa = db.execute("SELECT nome FROM pessoas WHERE tipo=? AND chave=? AND ativo=1",
                        (tipo, normalizado)).fetchone()
    return pessoa["nome"] if pessoa else None


def inicializar(caminho):
    caminho.parent.mkdir(parents=True, exist_ok=True)
    with closing(conectar(caminho)) as db:
        db.executescript((RAIZ / "Dados" / "schema.sql").read_text(encoding="utf-8"))
        with transacao(db):
            if db.execute("PRAGMA user_version").fetchone()[0] >= 1:
                return
            nomes = db.execute("""SELECT DISTINCT 'cliente', solicitante FROM chamados
                                  UNION SELECT DISTINCT 'tecnico', tecnico FROM chamados WHERE tecnico <> ''""")
            for tipo, nome in nomes:
                nome_ativo(db, tipo, nome)
            db.execute("""INSERT INTO conclusoes(chamado_id, tecnico, concluido_em)
                          SELECT c.id,c.tecnico,COALESCE((SELECT registrado_em FROM historico
                              WHERE chamado_id=c.id ORDER BY id DESC LIMIT 1),c.criado_em)
                          FROM chamados c WHERE c.status='Resolvido'""")
            db.execute("PRAGMA user_version=1")
