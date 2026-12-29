---
id: "pt-br/frontend/prism/cli"
slug: "/pt-br/docs/frontend/prism/cli"
title: "CLI de componentes"
description: "Inicialize, inspecione, copie e mantenha componentes Prism com a CLI fornecida."
locale: "pt-br"
canonicalId: "frontend/prism/cli"
canonicalSha256: "8eefa4c909790b01"
---

# CLI de componentes {#component-cli}

O binário `prism` é fornecido com `@omnitron-dev/prism`. Use importações do pacote
para componentes que você deseja atualizar junto com a biblioteca. Use a CLI quando
quiser uma cópia local cujo código-fonte pertença à sua aplicação.

A partir de um projeto com o Prism instalado:

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism add block:auth-forms
pnpm exec prism doctor
```

Os comandos são `init`, `add`, `remove`, `list`, `diff`, `update` e
`doctor` (`-v, --version` imprime `PRISM_VERSION`). Os nomes dos itens são argumentos
posicionais para `add`; `component` não é um subcomando intermediário. Adicione o prefixo
`block:` aos nomes dos blocos (por exemplo, `block:auth-forms`) em `add`, `diff`, `update`
e `remove`. `init` grava `prism.config.json` e `add` / `update` / `remove`
rastreiam as versões instaladas em `prism.lock.json`.

## Referência de comandos {#command-reference}

| Comando | Finalidade | Opções úteis |
| --- | --- | --- |
| `init` | Inicializa `prism.config.json` | `-d, --defaults`, `-y, --yes`, `--cwd` |
| `list` | Inspeciona os itens disponíveis | `-c, --components`, `-b, --blocks`, `--category`, `--json` |
| `add [items...]` | Gera arquivos locais de componentes/blocos | `-a, --all`, `-p, --path`, `-i, --install`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `diff [items...]` | Compara versões do lockfile e arquivos ausentes/extras | `--cwd` |
| `update [items...]` | Gera novamente itens instalados cuja versão mudou | `-a, --all`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `remove <items...>` | Remove itens instalados | `-f, --force`, `-y, --yes`, `--cwd` |
| `doctor` | Diagnostica a configuração do projeto | `--cwd` |

Execute `pnpm exec prism <command> --help` para ver as opções exatas da versão
instalada no seu lockfile.

## Trabalhando com alterações locais {#work-with-local-changes}

Faça commit ou preserve de outra forma as modificações locais antes de executar `update` ou
`remove`:

- **`add`** gera arquivos iniciais de componente/bloco no seu projeto e se recusa
  a substituir um diretório existente, a menos que `-o, --overwrite` seja informado. Informar
  `-i, --install` ou `-y, --yes` instala automaticamente as dependências npm dos itens
  selecionados — revise o diff do pacote e do lockfile junto
  com o código-fonte gerado.
- **`diff`** verifica as versões registradas em `prism.lock.json` além de arquivos ausentes ou
  extras em cada diretório de item (não é um diff de patch linha por linha).
- **`update`** gera novamente itens cuja versão no lockfile difere do registro da
  CLI. Sem `--overwrite`, os arquivos existentes são copiados para
  `.prism-backup/` primeiro; informar `--overwrite` ignora a criação desse backup.
- **`remove`** exclui o diretório do item de destino incondicionalmente — mesmo sem
  `--force` ou `--yes`, ele **não** solicita confirmação nem verifica edições locais na
  `v0.4.43`.

## Uso programático {#programmatic-use}

`@omnitron-dev/prism/cli` exporta `createCli`, `cli`, as fábricas de comandos
individuais (`initCommand`, `addCommand`, `removeCommand`, `listCommand`,
`diffCommand`, `updateCommand`, `doctorCommand`), `PRISM_VERSION`,
`DEFAULT_CONFIG`, `PrismConfigSchema` e os tipos `PrismConfig`. Este é um
ponto de entrada Node.js. Mantenha-o fora do grafo de importação de uma aplicação de navegador.

Para as APIs dos componentes em si, consulte o
[catálogo de componentes](./components.md), [blocos](./blocks.md) e
[layouts](./layouts.md). O [índice da API](../../reference/api-index.mdx)
lista os pontos de entrada declarados dos pacotes.
