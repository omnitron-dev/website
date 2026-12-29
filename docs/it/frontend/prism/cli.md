---
id: "it/frontend/prism/cli"
slug: "/it/docs/frontend/prism/cli"
title: "CLI per i componenti"
description: "Inizializza, ispeziona, copia e gestisci i componenti Prism con la CLI inclusa."
locale: "it"
canonicalId: "frontend/prism/cli"
canonicalSha256: "8eefa4c909790b01"
---

# CLI per i componenti {#component-cli}

L'eseguibile `prism` è incluso in `@omnitron-dev/prism`. Usa gli import da pacchetto per i componenti che vuoi aggiornare insieme alla libreria. Usa la CLI quando desideri una copia locale il cui codice sorgente appartiene alla tua applicazione.

Da un progetto con Prism installato:

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism add block:auth-forms
pnpm exec prism doctor
```

I comandi disponibili sono `init`, `add`, `remove`, `list`, `diff`, `update` e `doctor` (`-v, --version` stampa `PRISM_VERSION`). I nomi degli elementi sono argomenti posizionali di `add`; `component` non è un sottocomando intermedio. Anteponi il prefisso `block:` ai nomi dei blocchi (ad esempio `block:auth-forms`) in `add`, `diff`, `update` e `remove`. `init` scrive `prism.config.json`, mentre `add` / `update` / `remove` tracciano le versioni installate in `prism.lock.json`.

## Riferimento dei comandi {#command-reference}

| Comando | Scopo | Opzioni utili |
| --- | --- | --- |
| `init` | Inizializza `prism.config.json` | `-d, --defaults`, `-y, --yes`, `--cwd` |
| `list` | Ispeziona gli elementi disponibili | `-c, --components`, `-b, --blocks`, `--category`, `--json` |
| `add [items...]` | Genera file locali per componenti/blocchi | `-a, --all`, `-p, --path`, `-i, --install`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `diff [items...]` | Confronta le versioni nel lockfile e i file mancanti o extra | `--cwd` |
| `update [items...]` | Rigenera gli elementi installati la cui versione è cambiata | `-a, --all`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `remove <items...>` | Rimuove gli elementi installati | `-f, --force`, `-y, --yes`, `--cwd` |
| `doctor` | Diagnostica la configurazione del progetto | `--cwd` |

Esegui `pnpm exec prism <command> --help` per visualizzare le opzioni esatte della versione installata nel tuo lockfile.

## Gestione delle modifiche locali {#work-with-local-changes}

Esegui il commit o salva in altro modo le modifiche locali prima di lanciare `update` o `remove`:

- **`add`** genera i file iniziali di componenti o blocchi nel tuo progetto e rifiuta di sostituire una directory esistente a meno che non venga passato `-o, --overwrite`. Passando `-i, --install` oppure `-y, --yes`, le dipendenze npm degli elementi selezionati vengono installate automaticamente — esamina il diff del pacchetto e del lockfile insieme al codice sorgente generato.
- **`diff`** verifica le versioni registrate in `prism.lock.json` oltre a eventuali file mancanti o extra in ciascuna directory dell'elemento (non è un diff riga per riga di tipo patch).
- **`update`** rigenera gli elementi la cui versione nel lockfile differisce dal registry della CLI. Senza `--overwrite`, i file esistenti vengono prima copiati in `.prism-backup/`; passando `--overwrite` la creazione di quel backup viene saltata.
- **`remove`** elimina la directory dell'elemento di destinazione senza condizioni — anche senza `--force` o `--yes`, nella versione `v0.4.43` **non** chiede conferma né controlla eventuali modifiche locali.

## Uso programmatico {#programmatic-use}

`@omnitron-dev/prism/cli` esporta `createCli`, `cli`, le singole factory dei comandi (`initCommand`, `addCommand`, `removeCommand`, `listCommand`, `diffCommand`, `updateCommand`, `doctorCommand`), `PRISM_VERSION`, `DEFAULT_CONFIG`, `PrismConfigSchema` e i tipi `PrismConfig`. Si tratta di un entry point Node.js: mantienilo fuori dal grafo di import di un'applicazione browser.

Per le API dei componenti vere e proprie, consulta il [catalogo dei componenti](./components.md), i [blocchi](./blocks.md) e i [layout](./layouts.md). L'[indice delle API](../../reference/api-index.mdx) elenca gli entry point dichiarati dei pacchetti.
