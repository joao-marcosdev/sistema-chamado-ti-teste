# Plantão TI · HelpDesk em Python

Sistema local de chamados com Python, Flask e SQLite. A interface em HTML, CSS e JavaScript acompanha os atendimentos desde a abertura até a resolução, a avaliação do cliente e eventuais reaberturas.

## Instalar pelo PowerShell no Windows

Use Git e Python 3.12. Se precisar instalá-los, execute os comandos abaixo e abra uma nova janela do PowerShell.

```powershell
winget install --id Git.Git --exact
winget install --id Python.Python.3.12 --exact
```

Clone o repositório e crie um ambiente virtual para guardar as dependências do projeto. Execute uma linha por vez:

```powershell
git clone https://github.com/joao-marcosdev/sistema-chamado-ti-teste.git
cd sistema-chamado-ti-teste
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

Abra **http://127.0.0.1:5080** no navegador. Deixe o terminal aberto durante o uso. Pressione **Ctrl+C** para encerrar. Nas próximas vezes, abra o PowerShell na pasta do projeto e execute somente a última linha.

### Linux ou macOS

Com Git, Python 3.12 e o módulo venv disponíveis, execute:

```sh
git clone https://github.com/joao-marcosdev/sistema-chamado-ti-teste.git
cd sistema-chamado-ti-teste
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python app.py
```

## Dados locais e atualização

Na primeira execução, o sistema cria `App_Data/chamados.db`. Para testar com os registros da instalação anterior, pare os dois servidores e copie a pasta `App_Data` da instalação antiga para a raiz desta cópia nova antes de iniciá-la pela primeira vez. O sistema lê o mesmo formato SQLite e aplica a migração quando necessário. Os dados pessoais e de atendimento ficam na máquina local.

Para atualizar esta versão, pare o servidor, execute `git pull --ff-only`, repita a instalação das dependências e inicie o aplicativo novamente.

## Experimentar o fluxo

1. Em **Clientes**, cadastre **Recepção**. Em **Técnicos**, cadastre **Equipe de suporte**. Você também pode digitar um nome novo ao abrir ou assumir um chamado.
2. Clique em **Novo chamado**, informe o cliente, título, prioridade e descrição. Um exemplo é uma impressora que aparece offline.
3. Abra o protocolo em **Chamados**, escolha o técnico e salve com o status **Em atendimento**. Registre as ações nas notas de atendimento.
4. Para concluir, escolha **Resolvido** e preencha o **Relatório de conclusão**. Descreva o diagnóstico, a ação executada e o resultado do teste.
5. Abra o protocolo resolvido para dar **1 a 5 estrelas** e, se quiser, deixar um comentário. Cada conclusão aceita uma avaliação.
6. Se o problema voltar, informe o motivo em **Reabrir chamado**. O mesmo protocolo retorna à fila **Aberto**, disponível para nova atribuição. A conclusão seguinte recebe outro relatório e pode ser avaliada separadamente.
7. Consulte **Histórico de atendimentos** para ver os eventos da equipe. Clique em um evento para abrir o protocolo e consultar todos os relatórios, avaliações e reaberturas.

Em **Clientes** e **Técnicos**, o botão **Remover** desativa o cadastro após confirmação. Os nomes continuam visíveis nos chamados anteriores. Para permitir novas atribuições à mesma pessoa, cadastre seu nome novamente.

## Painel e dados

A interface usa vermelho escuro e preto. Com a fila vazia, o painel identifica seus gráficos como **Dados de exemplo**. Depois do primeiro chamado, exibe as informações do banco. O projeto foi desenvolvido para demonstração local, com identificação manual e sem autenticação.

| Componente | Local |
| --- | --- |
| Rotas da API e regras de atendimento | `app.py` |
| Conexão, migração e esquema SQLite | `banco.py` e `Dados/schema.sql` |
| Interface e gráficos | `wwwroot/` |
| Guia de commits para Windows | [Publicar no GitHub](docs/PUBLICAR-NO-GITHUB.md) |
