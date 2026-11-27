# Como enviar uma alteração com Git

Abra o PowerShell na pasta clonada que contém `app.py` e `README.md`. Confira se a cópia está conectada a `joao-marcosdev/sistema-chamado-ti-teste`.

```powershell
git remote -v
git status
```

Edite o arquivo desejado e teste o projeto seguindo o [README](../README.md). Por exemplo, após alterar o README, revise a diferença, prepare o arquivo e salve um commit.

```powershell
git diff
git add README.md
git diff --cached --stat
git commit -m "docs: melhora as instruções de instalação"
git push
```

Para uma mudança na API, use `git add app.py` e adapte a mensagem ao que você alterou. O arquivo `.gitignore` mantém o ambiente virtual e o banco local fora do repositório.
