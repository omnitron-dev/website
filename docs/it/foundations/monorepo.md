---
sidebar_position: 3
id: "it/foundations/monorepo"
slug: "/it/docs/foundations/monorepo"
title: "Struttura del monorepo"
description: "Individua il supervisor, i pacchetti pubblici, i task di build e i test nel repository sorgente di Omnitron."
locale: "it"
canonicalId: "foundations/monorepo"
canonicalSha256: "cc18448e529d02ce"
---

# Struttura del monorepo {#monorepo-layout}

L'albero dei sorgenti di Omnitron su <https://github.com/omnitron-dev/omni>.

:::filetree{title="omni/"}
- `apps/`
  - `omnitron/` — Supervisor, CLI e control plane
    - `webapp/` — Console, registrata come workspace autonomo
- `packages/`
  - `titan/` — Ciclo di vita dell'applicazione, dependency injection e core di Netron
  - `titan-auth/` — Autenticazione
  - `titan-cache/` — Caching
  - `titan-database/` — Integrazione con Kysely e migrazioni
  - `titan-discovery/` — Service discovery
  - `titan-events/` — Event bus
  - `titan-health/` — Indicatori di stato (health)
  - `titan-lock/` — Lock distribuiti
  - `titan-lumen/` — Servizi documentali autorizzati e authoring durevole
  - `titan-mailer/` — Invio di email
  - `titan-metrics/` — Raccolta e persistenza delle metriche
  - `titan-notifications/` — Canali di notifica
  - `titan-pm/` — Gestione dei processi
  - `titan-ratelimit/` — Rate limiting
  - `titan-redis/` — Integrazione con Redis
  - `titan-scheduler/` — Task pianificati
  - `titan-storage/` — Contratti e adattatori di storage
  - `titan-telemetry-relay/` — Consegna durevole della telemetria
  - `prism/` — Componenti React condivisi e design system
  - `lumen/` — Build della documentazione, CLI e generazione di siti statici
  - `lumen-ast/` — Compilatore di documenti e output HTML, Markdown e Typst
  - `lumen-ui/` — Navigazione dei documenti e componenti interattivi
  - `lumen-migrate/` — Strumenti di migrazione della documentazione
  - `netron-browser/` — Client RPC per browser
  - `netron-http-core/` — Contratti di trasporto HTTP condivisi
  - `netron-protocol/` — Protocollo wire condiviso
  - `netron-react/` — Integrazione RPC per React
  - `access/` — Primitive condivise per il controllo degli accessi
  - `common/` — Utilità condivise
  - `cuid/` — Identificatori univoci
  - `eventemitter/` — Eventi sincroni e asincroni
  - `msgpack/` — Serializzazione MessagePack
  - `testing/` — Helper di test e adattatori di runtime
  - `kb/` — Strumenti per la knowledge base
- `tools/` — Tooling interno del repository (come `tools/lint`)
- `.xec/` — Comandi del repository e di rilascio
- `pnpm-workspace.yaml` — Workspace e policy delle dipendenze
- `turbo.json` — Grafo dei task e configurazione della cache
- `package.json` — Entry point del repository
:::

## Confini dei workspace {#workspace-boundaries}

`pnpm-workspace.yaml` dichiara quattro glob di workspace:

```yaml
packages:
  - apps/*
  - apps/omnitron/webapp
  - packages/*
  - tools/*
```

La web console è registrata esplicitamente perché si trova all'interno
dell'albero dell'app `omnitron`, ma costituisce un workspace a sé stante.

## Orchestrazione delle build {#build-orchestration}

Xec orchestra la qualificazione e i rilasci del repository. Turbo fornisce il
grafo dei task dei pacchetti e la build cache dichiarati in `turbo.json`. Gli script
dei pacchetti restano disponibili per lo sviluppo mirato:

```bash
pnpm build       # turbo build + turbo build:titan
pnpm test        # turbo test
pnpm lint        # eslint across apps/ + packages/
```

## Indipendenza dei pacchetti {#package-independence}

Ogni pacchetto in `packages/` viene distribuito in modo indipendente. Un consumer importa
solo ciò di cui ha bisogno; nulla in `@omnitron-dev/titan` importa
`@omnitron-dev/prism` o viceversa.

I moduli Titan dichiarano le proprie dipendenze e i requisiti peer. Seleziona
le integrazioni di cui un'applicazione ha bisogno; ad esempio, `titan-cache` non
richiede `titan-database`. Consulta il manifest di ciascun pacchetto per conoscerne il contratto esatto.
