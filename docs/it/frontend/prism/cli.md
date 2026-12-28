---
id: "it/frontend/prism/cli"
slug: "/it/docs/frontend/prism/cli"
title: "CLI dei componenti"
description: "Inizializza, ispeziona, copia e mantieni i componenti Prism con la CLI inclusa."
locale: "it"
canonicalId: "frontend/prism/cli"
canonicalSha256: "36e3269fddadb972"
---

# CLI dei componenti {#component-cli}

Il binario `prism` è incluso in `@omnitron-dev/prism`. Usa le importazioni
dal pacchetto per i componenti che desideri aggiornare insieme alla libreria.
Usa la CLI quando vuoi una copia locale il cui codice sorgente appartenga alla
tua applicazione.

Da un progetto in cui Prism è installato:

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism doctor
```

I comandi sono `init`, `add`, `remove`, `list`, `diff`, `update` e
`doctor`. I nomi dei componenti sono argomenti di `add`; `component` non è un
sottocomando intermedio.

## Riferimento dei comandi {#command-reference}

| Comando | Scopo | Opzioni utili |
| --- | --- | --- |
| `init` | Inizializza la configurazione del progetto | `--defaults`, `--yes`, `--cwd` |
| `list` | Ispeziona gli elementi disponibili | `--components`, `--blocks`, `--category`, `--json` |
| `add [components...]` | Copia gli elementi selezionati | `--all`, `--path`, `--install`, `--overwrite`, `-y, --yes`, `--cwd` |
| `diff [components...]` | Confronta gli elementi locali con il registro | `--cwd` |
| `update [components...]` | Aggiorna gli elementi copiati | `--all`, `--overwrite`, `--yes`, `--cwd` |
| `remove <components...>` | Rimuove gli elementi installati | `--force`, `--yes`, `--cwd` |
| `doctor` | Diagnostica la configurazione del progetto | `--cwd` |

Esegui `pnpm exec prism <command> --help` per conoscere le opzioni esatte della
versione installata nel tuo lockfile.

## Gestione delle modifiche locali {#work-with-local-changes}

Esegui il commit o preserva in altro modo le modifiche locali prima di
aggiornare i componenti copiati. Ispeziona prima `diff`. `--overwrite` consente
la sostituzione dei file modificati; `remove --force` consente la rimozione
anche quando un elemento installato è stato modificato. Questi flag
rappresentano decisioni esplicite sul tuo codice sorgente.

`add --install` installa anche le dipendenze npm dell'elemento selezionato.
Esamina il diff di package e lockfile insieme al sorgente copiato.

## Utilizzo programmatico {#programmatic-use}

`@omnitron-dev/prism/cli` esporta `createCli`, `cli`, le factory dei comandi,
`PRISM_VERSION`, `DEFAULT_CONFIG` e i tipi di configurazione. Si tratta di un
entry point Node.js: mantienilo fuori dal grafo delle importazioni di
un'applicazione browser.

Per le API dei componenti stesse, consulta il
[catalogo dei componenti](./components.md), i [blocchi](./blocks.md) e i
[layout](./layouts.md). L'[indice delle API](../../reference/api-index.mdx)
elenca gli entry point dichiarati del pacchetto.
