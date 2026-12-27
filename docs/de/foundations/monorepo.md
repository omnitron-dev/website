---
sidebar_position: 3
id: "de/foundations/monorepo"
slug: "/de/docs/foundations/monorepo"
title: "Monorepo-Struktur"
description: "Finden Sie den Supervisor, öffentliche Pakete, Build-Tasks und Tests im Omnitron-Quellcode-Repository."
locale: "de"
canonicalId: "foundations/monorepo"
canonicalSha256: "465ea11dada4d0c3"
---

# Monorepo-Struktur {#monorepo-layout}

Der Omnitron-Quellcodebaum unter <https://github.com/omnitron-dev/omni>.

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — Supervisor, CLI und Control Plane
    - `webapp/` — Console, als eigener Workspace registriert
- `packages/`
  - `titan/` — Anwendungs-Lifecycle, Dependency Injection und Netron-Kern
  - `titan-auth/` — Authentifizierung
  - `titan-cache/` — Caching
  - `titan-database/` — Kysely-Integration und Migrationen
  - `titan-discovery/` — Service Discovery
  - `titan-events/` — Event-Bus
  - `titan-health/` — Health-Indikatoren
  - `titan-lock/` — Verteilte Locks
  - `titan-lumen/` — Autorisierte Dokumentdienste und dauerhaftes Authoring
  - `titan-mailer/` — E-Mail-Zustellung
  - `titan-metrics/` — Metrikerfassung und Persistenz
  - `titan-notifications/` — Benachrichtigungskanäle
  - `titan-pm/` — Prozessverwaltung
  - `titan-ratelimit/` — Rate Limiting
  - `titan-redis/` — Redis-Integration
  - `titan-scheduler/` — Geplante Aufgaben
  - `titan-storage/` — Storage-Verträge und -Adapter
  - `titan-telemetry-relay/` — Zuverlässige Telemetrie-Zustellung
  - `prism/` — Gemeinsam genutzte React-Komponenten und Design-System
  - `lumen/` — Dokumentations-Builds, CLI und Generierung statischer Websites
  - `lumen-ast/` — Dokumenten-Compiler sowie HTML-, Markdown- und Typst-Ausgabe
  - `lumen-ui/` — Dokumentationsnavigation und interaktive Komponenten
  - `lumen-migrate/` — Werkzeuge für die Dokumentationsmigration
  - `netron-browser/` — Browser-RPC-Client
  - `netron-http-core/` — Gemeinsam genutzte HTTP-Transport-Verträge
  - `netron-protocol/` — Gemeinsam genutztes Wire-Protokoll
  - `netron-react/` — React-RPC-Integration
  - `access/` — Gemeinsam genutzte Access-Control-Primitive
  - `common/` — Gemeinsam genutzte Hilfsfunktionen
  - `cuid/` — Eindeutige Identifikatoren
  - `eventemitter/` — Synchrone und asynchrone Events
  - `msgpack/` — MessagePack-Serialisierung
  - `testing/` — Test-Helfer und Runtime-Adapter
  - `kb/` — Knowledge-Base-Werkzeuge
- `.xec/` — Repository- und Release-Befehle
- `pnpm-workspace.yaml` — Workspace- und Abhängigkeitsrichtlinien
- `turbo.json` — Task-Graph- und Cache-Konfiguration
- `package.json` — Repository-Einstiegspunkte
:::

## Workspace-Grenzen {#workspace-boundaries}

`pnpm-workspace.yaml` deklariert drei Workspace-Globs:

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
```

Die Web-Console ist explizit registriert, da sie sich innerhalb des Verzeichnisbaums der
`omnitron`-App befindet, aber ein eigener Workspace ist.

## Build-Orchestrierung {#build-orchestration}

Xec orchestriert die Repository-Qualifizierung und Releases. Turbo stellt den in
`turbo.json` deklarierten Paket-Task-Graphen und Build-Cache bereit. Paket-Skripte
bleiben für fokussierte Entwicklung verfügbar:

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## Paket-Unabhängigkeit {#package-independence}

Jedes Paket in `packages/` wird unabhängig ausgeliefert. Ein Consumer bindet nur das ein,
was er benötigt; nichts in `@omnitron-dev/titan` importiert
`@omnitron-dev/prism` oder umgekehrt.

Titan-Module deklarieren ihre eigenen Abhängigkeiten und Peer-Anforderungen. Wählen Sie
die Integrationen aus, die eine Anwendung benötigt; beispielsweise erfordert `titan-cache` nicht
`titan-database`. Den genauen Vertrag finden Sie im jeweiligen Paket-Manifest.
