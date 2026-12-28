---
id: "de/frontend/prism/cli"
slug: "/de/docs/frontend/prism/cli"
title: "Komponenten-CLI"
description: "Initialisieren, prüfen, kopieren und pflegen Sie Prism-Komponenten mit der mitgelieferten CLI."
locale: "de"
canonicalId: "frontend/prism/cli"
canonicalSha256: "36e3269fddadb972"
---

# Komponenten-CLI {#component-cli}

Die Binärdatei `prism` wird mit `@omnitron-dev/prism` ausgeliefert. Verwenden Sie Paket-Importe für Komponenten, die Sie gemeinsam mit der Bibliothek aktualisieren möchten. Nutzen Sie die CLI, wenn Sie eine lokale Kopie benötigen, deren Quellcode zu Ihrer Anwendung gehört.

Aus einem Projekt mit installiertem Prism:

```bash
pnpm exec prism init
pnpm exec prism list --components
pnpm exec prism add card
pnpm exec prism doctor
```

Die Befehle lauten `init`, `add`, `remove`, `list`, `diff`, `update` und `doctor`. Komponentennamen werden als Argumente an `add` übergeben; `component` ist kein zwischengeschalteter Unterbefehl.

## Befehlsreferenz {#command-reference}

| Befehl | Zweck | Nützliche Optionen |
| --- | --- | --- |
| `init` | Projektkonfiguration initialisieren | `--defaults`, `--yes`, `--cwd` |
| `list` | Verfügbare Elemente prüfen | `--components`, `--blocks`, `--category`, `--json` |
| `add [components...]` | Ausgewählte Elemente kopieren | `--all`, `--path`, `--install`, `--overwrite`, `-y, --yes`, `--cwd` |
| `diff [components...]` | Lokale Elemente mit der Registry vergleichen | `--cwd` |
| `update [components...]` | Kopierte Elemente aktualisieren | `--all`, `--overwrite`, `--yes`, `--cwd` |
| `remove <components...>` | Installierte Elemente entfernen | `--force`, `--yes`, `--cwd` |
| `doctor` | Einrichtung des Projekts diagnostizieren | `--cwd` |

Führen Sie `pnpm exec prism <command> --help` aus, um die exakten Optionen in der in Ihrem Lockfile installierten Version anzuzeigen.

## Mit lokalen Änderungen arbeiten {#work-with-local-changes}

Committen oder sichern Sie lokale Änderungen auf andere Weise, bevor Sie kopierte Komponenten aktualisieren. Prüfen Sie zuerst `diff`. `--overwrite` ermöglicht das Ersetzen geänderter Dateien; `remove --force` ermöglicht das Entfernen auch dann, wenn ein installiertes Element geändert wurde. Diese Flags sind bewusste Entscheidungen über Ihren Quellcode.

`add --install` installiert zusätzlich die npm-Abhängigkeiten des ausgewählten Elements. Prüfen Sie das Paket- und Lockfile-Diff zusammen mit dem kopierten Quellcode.

## Programmatische Nutzung {#programmatic-use}

`@omnitron-dev/prism/cli` exportiert `createCli`, `cli`, Befehls-Factories, `PRISM_VERSION`, `DEFAULT_CONFIG` sowie die Konfigurationstypen. Dies ist ein Node.js-Einstiegspunkt. Halten Sie ihn aus dem Import-Graphen einer Browser-Anwendung heraus.

Für die Komponenten-APIs selbst nutzen Sie den [Komponentenkatalog](./components.md), [Blöcke](./blocks.md) und [Layouts](./layouts.md). Der [API-Index](../../reference/api-index.mdx) listet die deklarierten Paket-Einstiegspunkte auf.
