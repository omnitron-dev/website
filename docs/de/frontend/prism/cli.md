---
id: "de/frontend/prism/cli"
slug: "/de/docs/frontend/prism/cli"
title: "Komponenten-CLI"
description: "Prism-Komponenten mit der mitgelieferten CLI initialisieren, untersuchen, kopieren und pflegen."
locale: "de"
canonicalId: "frontend/prism/cli"
canonicalSha256: "f87c940d097a6c8f"
---

# Komponenten-CLI {#component-cli}

Die `prism`-Binärdatei wird mit `@omnitron-dev/prism` ausgeliefert. Verwenden Sie Paket-Importe
für Komponenten, die Sie zusammen mit der Bibliothek aktualisieren möchten. Nutzen Sie die CLI, wenn Sie
eine lokale Kopie wünschen, deren Quellcode Ihrer Anwendung gehört.

Aus einem Projekt heraus, in dem Prism installiert ist:

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism add block:auth-forms
pnpm exec prism doctor
```

Die Befehle lauten `init`, `add`, `remove`, `list`, `diff`, `update` und
`doctor` (`-v, --version` gibt `PRISM_VERSION` aus). Elementnamen werden als Positionsargumente
an `add` übergeben; `component` ist kein vorgeschalteter Unterbefehl. Stellen Sie Blocknamen
in `add`, `diff`, `update` und `remove` das Präfix `block:` voran (zum Beispiel `block:auth-forms`).
`init` schreibt `prism.config.json`, und `add` / `update` / `remove` verfolgen installierte Versionen
in `prism.lock.json`.

## Befehlsreferenz {#command-reference}

| Befehl | Zweck | Nützliche Optionen |
| --- | --- | --- |
| `init` | `prism.config.json` initialisieren | `-d, --defaults`, `-y, --yes`, `--cwd` |
| `list` | Verfügbare Elemente anzeigen | `-c, --components`, `-b, --blocks`, `--category`, `--json` |
| `add [items...]` | Lokale Komponenten-/Blockdateien generieren | `-a, --all`, `-p, --path`, `-i, --install`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `diff [items...]` | Lockfile-Versionen sowie fehlende/zusätzliche Dateien vergleichen | `--cwd` |
| `update [items...]` | Installierte Elemente neu generieren, deren Version sich geändert hat | `-a, --all`, `-o, --overwrite`, `-y, --yes`, `--cwd` |
| `remove <items...>` | Installierte Elemente entfernen | `-f, --force`, `-y, --yes`, `--cwd` |
| `doctor` | Einrichtung des Projekts diagnostizieren | `--cwd` |

Führen Sie `pnpm exec prism <command> --help` aus, um die genauen Optionen für die in Ihrem
Lockfile installierte Version anzuzeigen.

## Mit lokalen Änderungen arbeiten {#work-with-local-changes}

Committen oder sichern Sie lokale Änderungen auf andere Weise, bevor Sie `update` oder
`remove` ausführen:

- **`add`** generiert Starter-Dateien für Komponenten/Blöcke in Ihrem Projekt und verweigert
  das Überschreiben eines vorhandenen Verzeichnisses, sofern nicht `-o, --overwrite` übergeben wird.
  Die Angabe von `-i, --install` oder `-y, --yes` installiert automatisch die npm-Abhängigkeiten
  der ausgewählten Elemente – prüfen Sie den Paket- und Lockfile-Diff zusammen mit dem generierten Quellcode.
- **`diff`** prüft die in `prism.lock.json` verzeichneten Versionen sowie fehlende oder
  zusätzliche Dateien in jedem Elementverzeichnis (es handelt sich nicht um einen zeilenweisen Patch-Diff).
- **`update`** generiert Elemente neu, deren Lockfile-Version von der CLI-Registry
  abweicht. Ohne `--overwrite` werden vorhandene Dateien zunächst nach `.prism-backup/` kopiert;
  die Übergabe von `--overwrite` überspringt die Erstellung dieses Backups.
- **`remove`** löscht das Zielverzeichnis des Elements bedingungslos – selbst ohne
  `--force` oder `--yes` erfolgt in `v0.4.45` **keine** Rückfrage und keine Prüfung auf lokale Änderungen.

## Programmatische Verwendung {#programmatic-use}

`@omnitron-dev/prism/cli` exportiert `createCli`, `cli`, die einzelnen Befehls-Factories
(`initCommand`, `addCommand`, `removeCommand`, `listCommand`,
`diffCommand`, `updateCommand`, `doctorCommand`), `PRISM_VERSION`,
`DEFAULT_CONFIG`, `PrismConfigSchema` sowie die `PrismConfig`-Typen. Dies ist ein
Node.js-Einstiegspunkt. Halten Sie ihn aus dem Import-Graphen einer Browser-Anwendung fern.

Für die Komponenten-APIs selbst nutzen Sie den
[Komponentenkatalog](./components.md), [Blöcke](./blocks.md) und
[Layouts](./layouts.md). Der [API-Index](../../reference/api-index.mdx)
listet die deklarierten Paket-Einstiegspunkte auf.
