---
id: "pt-br/frontend/prism/cli"
slug: "/pt-br/docs/frontend/prism/cli"
title: "CLI de componentes"
description: "Inicialize, inspecione, copie e mantenha componentes do Prism com a CLI incluída."
locale: "pt-br"
canonicalId: "frontend/prism/cli"
canonicalSha256: "36e3269fddadb972"
---

# CLI de componentes {#component-cli}

O binário `prism` vem incluído no `@omnitron-dev/prism`. Use importações do pacote para componentes que você deseja atualizar junto com a biblioteca. Use a CLI quando quiser uma cópia local cujo código-fonte pertença à sua aplicação.

A partir de um projeto com o Prism instalado:

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism doctor
```

Os comandos são `init`, `add`, `remove`, `list`, `diff`, `update` e `doctor`. Os nomes dos componentes são argumentos para `add`; `component` não é um subcomando intermediário.

## Referência de comandos {#command-reference}

| Comando | Finalidade | Opções úteis |
| --- | --- | --- |
| `init` | Inicializar a configuração do projeto | `--defaults`, `--yes`, `--cwd` |
| `list` | Inspecionar itens disponíveis | `--components`, `--blocks`, `--category`, `--json` |
| `add [components...]` | Copiar os itens selecionados | `--all`, `--path`, `--install`, `--overwrite`, `-y, --yes`, `--cwd` |
| `diff [components...]` | Comparar itens locais com o registro | `--cwd` |
| `update [components...]` | Atualizar itens copiados | `--all`, `--overwrite`, `--yes`, `--cwd` |
| `remove <components...>` | Remover itens instalados | `--force`, `--yes`, `--cwd` |
| `doctor` | Diagnosticar a configuração do projeto | `--cwd` |

Execute `pnpm exec prism <command> --help` para ver as opções exatas na versão instalada no seu lockfile.

## Trabalhando com alterações locais {#work-with-local-changes}

Faça commit ou preserve de outra forma suas modificações locais antes de atualizar componentes copiados. Inspecione o `diff` primeiro. `--overwrite` permite substituir arquivos modificados; `remove --force` permite a remoção mesmo quando um item instalado foi modificado. Essas flags representam decisões explícitas sobre o seu código-fonte.

`add --install` também instala as dependências npm do item selecionado. Revise o diff do pacote e do lockfile junto com o código-fonte copiado.

## Uso programático {#programmatic-use}

`@omnitron-dev/prism/cli` exporta `createCli`, `cli`, fábricas de comandos, `PRISM_VERSION`, `DEFAULT_CONFIG` e os tipos de configuração. Este é um ponto de entrada Node.js. Mantenha-o fora do grafo de importações de uma aplicação de navegador.

Para as APIs dos componentes em si, consulte o [catálogo de componentes](./components.md), os [blocos](./blocks.md) e os [layouts](./layouts.md). O [índice da API](../../reference/api-index.mdx) lista os pontos de entrada declarados do pacote.
