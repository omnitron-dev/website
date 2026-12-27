---
sidebar_position: 3
id: "de/getting-started/project-structure"
slug: "/de/docs/getting-started/project-structure"
title: "Projektstruktur"
description: "Organisieren Sie eine Titan-Anwendung, ihre Service-Contracts, Clients und Tests in einem Projekt-Workspace."
locale: "de"
canonicalId: "getting-started/project-structure"
canonicalSha256: "67b8b9d66bdf7c27"
---

# Projektstruktur {#project-structure}

Eine Referenzstruktur für ein Titan-basiertes Projekt. Das Omnitron-Monorepo selbst folgt diesem Aufbau; Consumer-Projekte müssen kein Monorepo sein, um dieselben Konventionen zu verwenden.

## Aufbau für eine einzelne App {#single-app-layout}

:::filetree{title="my-app/"}
- `src/`
  - `modules/`
    - `users/`
      - `users.service.ts`
      - `users.module.ts`
      - `users.types.ts`
    - `orders/`
  - `app.module.ts` — Root-Modul, das den Rest importiert
  - `main.ts` — Application.create + start
- `tsconfig.json`
- `package.json`
:::

## Monorepo-Aufbau {#monorepo-layout}

Für Projekte mit mehreren Services orientieren Sie sich am Omnitron-Monorepo:

:::filetree{title="my-monorepo/"}
- `apps/`
  - `api/` — Titan-Service, der über HTTP/WS bereitgestellt wird
  - `worker/` — Titan-Service, der ausschließlich über TCP bereitgestellt wird
  - `web/` — React-Frontend (Prism + netron-react)
- `packages/`
  - `shared-types/` — Service-Schnittstellen, die von allen Apps gemeinsam genutzt werden
  - `shared-modules/` — Wiederverwendbare Titan-Module
- `pnpm-workspace.yaml`
- `turbo.json`
:::

### `pnpm-workspace.yaml` {#pnpm-workspaceyaml}

```yaml
packages:
  - apps/*
  - packages/*
```

### Service-Typen gemeinsam nutzen {#sharing-service-types}

Service-Schnittstellen sollten in einem gemeinsam genutzten Package liegen, sodass sowohl die Server-Implementierung als auch der Client-Aufruf `queryInterface<T>()` denselben Typ sehen:

:::filetree{title="packages/shared-types/"}
- `src/`
  - `users.contract.ts` — `interface UsersContract { … }`
  - `orders.contract.ts`
- `package.json`
:::

Die Server-Klasse implementiert den Contract; der Client parametrisiert `queryInterface<UsersContract>()` dagegen.

## Konfiguration {#configuration}

Das `ConfigModule` von Titan liest aus jeder beliebigen Kombination von Dateien, Umgebungsvariablen und schemavalidierten Überschreibungen. Ein typisches Projekt:

:::filetree{title="my-app/"}
- `config/`
  - `default.yaml` — Standardwerte, die überall gelten
  - `development.yaml` — Lokale Entwicklungs-Überschreibungen
  - `production.yaml` — Produktions-Überschreibungen
- `src/`
  - `app.module.ts` — Root-Modul und Konfigurationsregistrierung
:::

Siehe [ConfigModule](../titan/modules/config.mdx) für Konfigurationsquellen, Validierung und Prioritätsreihenfolge.

## Konventionen {#conventions}

- **Ein Modul pro Bounded Context.** Gruppieren Sie Services, Repositories und Schemas nach Domäne, nicht nach Schicht.
- **Contracts in einem gemeinsamen Package.** Halten Sie `*.contract.ts`-Dateien frei von Runtime-Imports, damit das Browser-Bundle nicht den Server mit einbindet.
- **Eine `main.ts` pro App.** Die Root-Datei startet `Application.create`; sie sollte der einzige Einstiegspunkt sein, der beim Importieren Nebeneffekte ausführt.
