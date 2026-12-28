---
sidebar_position: 3
id: "de/foundations/monorepo"
slug: "/de/docs/foundations/monorepo"
title: "Monorepo-Struktur"
description: "Finden Sie den Supervisor, öffentliche Pakete, Build-Tasks und Tests im Omnitron-Quelltext-Repository."
locale: "de"
canonicalId: "foundations/monorepo"
canonicalSha256: "cc18448e529d02ce"
---

# Monorepo-Struktur {#monorepo-layout}

Der Omnitron-Quellbaum unter <https://github.com/omnitron-dev/omni>.

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — Supervisor, CLI und Control Plane
    - `webapp/` — Console, als eigener Workspace registriert
- `packages/`
  - `titan/` — Anwendungslebenszyklus, Dependency Injection und Netron-Core
  - `titan-auth/` — Authentifizierung
  - `titan-cache/` — Caching
  - `titan-database/` — Kysely-Integration und Migrationen
  - `titan-discovery/` — Service Discovery
  - `titan-events/` — Event-Bus
  - `titan-health/` — Health-Indikatoren
  - `titan-lock/` — Verteilte Locks
  - `titan-lumen/` — Autorisierte Dokumentdienste und dauerhaftes Authoring
  - `titan-mailer/` — E-Mail-Versand
  - `titan-metrics/` — Metrikerfassung und -persistierung
  - `titan-notifications/` — Benachrichtigungskanäle
  - `titan-pm/` — Prozessverwaltung
  - `titan-ratelimit/` — Rate Limiting
  - `titan-redis/` — Redis-Integration
  - `titan-scheduler/` — Geplante Aufgaben
  - `titan-storage/` — Storage-Verträge und -Adapter
  - `titan-telemetry-relay/` — Zuverlässige Telemetrieübertragung
  - `prism/` — Gemeinsame React-Komponenten und Designsystem
  - `lumen/` — Dokumentations-Builds, CLI und Static Site Generation
  - `lumen-ast/` — Dokument-Compiler sowie HTML-, Markdown- und Typst-Ausgabe
  - `lumen-ui/` — Dokumentnavigation und interaktive Komponenten
  - `lumen-migrate/` — Werkzeuge zur Dokumentationsmigration
  - `netron-browser/` — Browser-RPC-Client
  - `netron-http-core/` — Gemeinsame HTTP-Transportverträge
  - `netron-protocol/` — Gemeinsames Wire-Protokoll
  - `netron-react/` — React-RPC-Integration
  - `access/` — Gemeinsame Zugriffskontroll-Primitive
  - `common/` — Gemeinsame Hilfsfunktionen
  - `cuid/` — Eindeutige Identifikatoren
  - `eventemitter/` — Synchrone und asynchrone Events
  - `msgpack/` — MessagePack-Serialisierung
  - `testing/` — Test-Hilfsfunktionen und Runtime-Adapter
  - `kb/` — Werkzeuge für die Wissensdatenbank
- `tools/` — Interne Repository-Werkzeuge (wie `tools/lint`)
- `.xec/` — Repository- und Release-Befehle
- `pnpm-workspace.yaml` — Workspace- und Abhängigkeitsrichtlinien
- `turbo.json` — Task-Graph und Cache-Konfiguration
- `package.json` — Repository-Einstiegspunkte
:::

## Workspace-Grenzen {#workspace-boundaries}

`pnpm-workspace.yaml` deklariert vier Workspace-Globs:

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
  - tools/*
```

Die Web-Console ist explizit registriert, da sie im Verzeichnisbaum der
`omnitron`-App liegt, aber ein eigener Workspace ist.

## Build-Orchestrierung {#build-orchestration}

Xec orchestriert die Repository-Qualifizierung und Releases. Turbo stellt den
in `turbo.json` deklarierten Paket-Task-Graphen und Build-Cache bereit. Paket-Skripte
stehen weiterhin für eine gezielte Entwicklung zur Verfügung:

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## Paketunabhängigkeit {#package-independence}

Jedes Paket unter `packages/` wird unabhängig ausgeliefert. Ein Konsument bindet
nur das ein, was er benötigt; nichts in `@omnitron-dev/titan` importiert
`@omnitron-dev/prism` oder umgekehrt.

Titan-Module deklarieren ihre eigenen Abhängigkeiten und Peer-Anforderungen. Wählen
Sie genau die Integrationen aus, die eine Anwendung benötigt; so erfordert `titan-cache`
beispielsweise nicht `titan-database`. Den genauen Vertrag finden Sie im jeweiligen Paket-Manifest.
