"""Plantão TI — API local e interface web."""


from flask import Flask, jsonify, request

from banco import RAIZ, agora, chave, conexao, fechar, inicializar, nome_ativo, transacao

app = Flask(__name__, static_folder=str(RAIZ / "wwwroot"), static_url_path="")
app.config["BANCO"] = RAIZ / "App_Data" / "chamados.db"
app.teardown_appcontext(fechar)

COLUNAS = """c.id,c.titulo,c.descricao,c.solicitante,c.prioridade,c.status,c.tecnico,
             c.criado_em AS criadoEm,c.versao,
             (SELECT registrado_em FROM historico WHERE chamado_id=c.id
              ORDER BY id LIMIT 1 OFFSET 1) AS primeiraResposta"""
PRIORIDADES = ("Baixa", "Média", "Alta")


class Erro(Exception):
    def __init__(self, mensagem, status=400):
        super().__init__(mensagem)
        self.status = status


@app.errorhandler(Erro)
def resposta_erro(erro):
    return jsonify(erro=str(erro)), erro.status


def formulario():
    dados = request.get_json(silent=True)
    if not isinstance(dados, dict):
        raise Erro("Envie um objeto JSON válido.")
    return dados


def texto(dados, campo, minimo, maximo):
    valor = dados.get(campo)
    if valor is None and minimo == 0:
        return ""
    if not isinstance(valor, str) or not minimo <= len(valor.strip()) <= maximo:
        raise Erro(f"Confira o campo {campo} ({minimo} a {maximo} caracteres).")
    return valor.strip()


def escolha(dados, campo, opcoes):
    valor = dados.get(campo)
    if valor not in opcoes:
        raise Erro(f"Escolha um valor válido para {campo}.")
    return valor


def obter(db, protocolo):
    chamado = db.execute(f"SELECT {COLUNAS} FROM chamados c WHERE c.id=?", (protocolo,)).fetchone()
    if chamado is None:
        raise Erro("Chamado não encontrado.", 404)
    return dict(chamado)


def para_editar(db, protocolo, dados):
    chamado = obter(db, protocolo)
    versao = dados.get("versao")
    if type(versao) is not int or versao < 1:
        raise Erro("Informe uma versão válida do chamado.")
    if chamado["versao"] != versao:
        raise Erro("O chamado foi atualizado. Abra os detalhes novamente.", 409)
    return chamado


def registrar(db, protocolo, data, mensagem):
    db.execute("INSERT INTO historico(chamado_id,registrado_em,mensagem) VALUES (?,?,?)",
               (protocolo, data, mensagem))


def pessoa_do_chamado(db, tipo, nome):
    ativo = nome_ativo(db, tipo, nome)
    if ativo is None:
        raise Erro("Cadastro removido. Escolha outro nome ou cadastre a pessoa novamente.", 409)
    return ativo


def linhas(cursor):
    return [dict(linha) for linha in cursor]


@app.get("/")
def inicio():
    return app.send_static_file("index.html")


@app.get("/api/chamados")
def fila():
    return jsonify(linhas(conexao().execute(f"SELECT {COLUNAS} FROM chamados c ORDER BY c.id DESC")))


@app.get("/api/chamados/<int:protocolo>")
def detalhe(protocolo):
    with transacao(conexao(), escrita=False) as db:
        chamado = obter(db, protocolo)
        historico = linhas(db.execute("""SELECT registrado_em AS registradoEm,mensagem FROM historico
                                         WHERE chamado_id=? ORDER BY id""", (protocolo,)))
        conclusoes = linhas(db.execute("""SELECT tecnico,concluido_em AS concluidoEm,relatorio,estrelas,
                                          comentario,reaberto_em AS reabertoEm FROM conclusoes
                                          WHERE chamado_id=? ORDER BY id DESC""", (protocolo,)))
    return jsonify(chamado=chamado, historico=historico, conclusoes=conclusoes)


@app.post("/api/chamados")
def criar():
    dados = formulario()
    titulo = texto(dados, "titulo", 3, 100)
    descricao = texto(dados, "descricao", 5, 2000)
    solicitante = texto(dados, "solicitante", 2, 80)
    prioridade = escolha(dados, "prioridade", PRIORIDADES)
    with transacao(conexao()) as db:
        cliente = pessoa_do_chamado(db, "cliente", solicitante)
        data = agora()
        protocolo = db.execute("""INSERT INTO chamados(titulo,descricao,solicitante,prioridade,criado_em)
                                  VALUES (?,?,?,?,?)""", (titulo, descricao, cliente, prioridade, data)).lastrowid
        registrar(db, protocolo, data, f"Abertura por {cliente}. Prioridade {prioridade}.")
    return jsonify(id=protocolo), 201, {"Location": f"/api/chamados/{protocolo}"}


@app.put("/api/chamados/<int:protocolo>/atendimento")
def atender(protocolo):
    dados = formulario()
    tecnico = texto(dados, "tecnico", 2, 80)
    status = escolha(dados, "status", ("Em atendimento", "Resolvido"))
    prioridade = escolha(dados, "prioridade", PRIORIDADES)
    nota = texto(dados, "nota", 0, 1000)
    with transacao(conexao()) as db:
        anterior = para_editar(db, protocolo, dados)
        if anterior["status"] == "Resolvido" or (anterior["status"] == "Aberto" and status == "Resolvido"):
            raise Erro("Siga a ordem Aberto → Em atendimento → Resolvido.")
        tecnico = pessoa_do_chamado(db, "tecnico", tecnico)
        if (tecnico, status, prioridade) == (anterior["tecnico"], anterior["status"], anterior["prioridade"]) and not nota:
            raise Erro("Altere um campo ou escreva uma nota.")
        data = agora()
        if status == "Resolvido":
            relatorio = texto(dados, "relatorio", 1, 4000)
            db.execute("""INSERT INTO conclusoes(chamado_id,tecnico,concluido_em,relatorio)
                          VALUES (?,?,?,?)""", (protocolo, tecnico, data, relatorio))
        db.execute("UPDATE chamados SET tecnico=?,status=?,prioridade=?,versao=versao+1 WHERE id=?",
                   (tecnico, status, prioridade, protocolo))
        mensagem = f"Responsável: {tecnico}. Status: {status}. Prioridade: {prioridade}."
        registrar(db, protocolo, data, mensagem + (f" Nota: {nota}" if nota else ""))
    return "", 204


def exigir_resolvido(db, protocolo, dados):
    if para_editar(db, protocolo, dados)["status"] != "Resolvido":
        raise Erro("O chamado precisa estar resolvido.")


@app.post("/api/chamados/<int:protocolo>/avaliar")
def avaliar(protocolo):
    dados = formulario()
    estrelas = dados.get("estrelas")
    if type(estrelas) is not int or not 1 <= estrelas <= 5:
        raise Erro("Escolha de 1 a 5 estrelas.")
    comentario = texto(dados, "comentario", 0, 1000)
    with transacao(conexao()) as db:
        exigir_resolvido(db, protocolo, dados)
        alterado = db.execute("""UPDATE conclusoes SET estrelas=?,comentario=? WHERE chamado_id=?
                                 AND reaberto_em IS NULL AND estrelas IS NULL""", (estrelas, comentario, protocolo))
        if alterado.rowcount != 1:
            raise Erro("Esta conclusão já foi avaliada.", 409)
        db.execute("UPDATE chamados SET versao=versao+1 WHERE id=?", (protocolo,))
        registrar(db, protocolo, agora(), f"Avaliação do cliente: {estrelas}/5. {comentario}".rstrip())
    return "", 204


@app.post("/api/chamados/<int:protocolo>/reabrir")
def reabrir(protocolo):
    dados = formulario()
    motivo = texto(dados, "motivo", 1, 1000)
    with transacao(conexao()) as db:
        exigir_resolvido(db, protocolo, dados)
        data = agora()
        db.execute("UPDATE conclusoes SET reaberto_em=? WHERE chamado_id=? AND reaberto_em IS NULL", (data, protocolo))
        db.execute("UPDATE chamados SET status='Aberto',tecnico='',versao=versao+1 WHERE id=?", (protocolo,))
        registrar(db, protocolo, data, f"Chamado reaberto. Motivo: {motivo}")
    return "", 204


@app.get("/api/pessoas")
def pessoas():
    return jsonify(linhas(conexao().execute("SELECT id,tipo,nome FROM pessoas WHERE ativo=1 ORDER BY chave")))


@app.post("/api/pessoas")
def cadastrar():
    dados = formulario()
    nome = texto(dados, "nome", 2, 80)
    tipo = escolha(dados, "tipo", ("cliente", "tecnico"))
    with transacao(conexao()) as db:
        pessoa = db.execute("SELECT id,ativo FROM pessoas WHERE tipo=? AND chave=?", (tipo, chave(nome))).fetchone()
        if pessoa and pessoa["ativo"]:
            raise Erro("Este nome já está cadastrado.", 409)
        if pessoa:
            identificador = pessoa["id"]
            db.execute("UPDATE pessoas SET ativo=1 WHERE id=?", (identificador,))
        else:
            identificador = db.execute("INSERT INTO pessoas(tipo,nome,chave) VALUES (?,?,?)",
                                       (tipo, nome, chave(nome))).lastrowid
    return jsonify(id=identificador)


@app.delete("/api/pessoas/<int:identificador>")
def remover(identificador):
    with transacao(conexao()) as db:
        excluido = db.execute("UPDATE pessoas SET ativo=0 WHERE id=? AND ativo=1", (identificador,))
        if not excluido.rowcount:
            raise Erro("Cadastro não encontrado.", 404)
    return "", 204


@app.get("/api/historico")
def historico_geral():
    return jsonify(linhas(conexao().execute("""SELECT c.id AS chamadoId,c.titulo,h.registrado_em AS registradoEm,
                                               h.mensagem FROM historico h JOIN chamados c ON c.id=h.chamado_id
                                               ORDER BY h.id DESC""")))


if __name__ == "__main__":
    inicializar(app.config["BANCO"])
    app.run(host="127.0.0.1", port=5080)
