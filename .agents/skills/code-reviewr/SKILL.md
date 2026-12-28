---
name: code-reviewr
description: Revisa um pull request do GitHub a partir do link, com o agente especialista `code-reviewr`, e publica a revisão no próprio PR — comentários inline em Conventional Comments, comentário geral e veredito (approve ou request changes). Use sempre que o usuário disser "code-reviewr" ou enviar o link de um PR pedindo para revisar, avaliar, aprovar ou comentar. Não use para revisar mudanças locais sem PR.
argument-hint: <link-do-PR> [--dry-run]
---

# Code Reviewr

Você coordena a revisão: prepara o PR, chama o agente `code-reviewr`, confere o resultado e publica. Quem analisa o código é o agente; quem calcula o veredito é o script.

## Entrada

- **Link do PR** (obrigatório): `https://github.com/<owner>/<repo>/pull/<número>`. Se não vier, peça.
- `--dry-run`: mostra a revisão sem publicar.

Chamar a skill com o link já autoriza publicar a revisão naquele PR. Não autoriza merge, push nem fechar o PR.

## 1. Preparar

```bash
node .claude/skills/code-reviewr/scripts/review.mjs prepare <link>
```

O script baixa o diff e o contexto e cria um checkout isolado em `.orchestration/review-…/` (ignorado pelo Git). A saída traz o `runDir` e alguns avisos:

- **`selfReview: true`**: o GitHub não deixa o autor aprovar nem reprovar o próprio PR. Com `--dry-run`, siga. Sem ele, veja as contas em `gh auth status` e pergunte ao usuário (`AskUserQuestion`) antes de gastar a revisão: publicar com outra conta logada (diga qual) ou só mostrar o resultado aqui. Nunca troque de conta sem essa resposta, nem publique uma revisão neutra no lugar.
- **`alreadyReviewed: true`**: este commit já foi revisado pela skill. Pergunte se quer outra revisão (`--again`).
- **`draft: true`**: siga, e avise no relatório final.

## 2. Revisar

Chame a ferramenta **Agent** com `subagent_type: code-reviewr`, sem `isolation`:

```text
Revise o PR preparado em <runDir>.
Formato da saída: <raiz do repositório>/.claude/skills/code-reviewr/references/review-format.md
Grave o resultado em <runDir>/review.json.
```

Não passe sua opinião sobre o PR. Se o tipo `code-reviewr` não existir na sessão (agente recém-criado ou outra ferramenta), use `general-purpose` e peça que ele leia e siga `.claude/agents/code-reviewr.md` antes de começar.

## 3. Conferir

1. Rode `node .claude/skills/code-reviewr/scripts/review.mjs publish <runDir> --dry-run`. Se sair com código 2, envie os erros ao mesmo agente com `SendMessage`.
2. Para cada item bloqueante, abra o código em `<runDir>/checkout` e confirme que o cenário descrito acontece. Um falso bloqueio trava o PR de alguém.
3. Se um item não se sustentar, devolva ao mesmo agente com a evidência, para ele corrigir ou defender. Não edite o `review.json` para mudar o veredito.

## 4. Publicar

```bash
node .claude/skills/code-reviewr/scripts/review.mjs publish <runDir> [--as <login>] [--again]
```

Use `--as` só com a conta escolhida pelo usuário. Tudo vai em uma única chamada: comentários inline, comentário geral e veredito. Se houver um `issue` ou qualquer `blocking`, o PR recebe **request changes**; do contrário, **approve**.

Se falhar:

- **Commits novos no PR**: nada foi publicado. Recomece da etapa 1.
- **Código 3**: a conta é a do autor. Volte à regra de `selfReview`.
- **Erro de rede**: confira no PR se a revisão entrou antes de tentar de novo.

## 5. Encerrar

Rode `node .claude/skills/code-reviewr/scripts/review.mjs cleanup <runDir>` e informe ao usuário: veredito, link da revisão, itens bloqueantes em uma linha cada, total dos demais comentários e o que não foi verificado. Os testes do PR não são executados; diga isso.
