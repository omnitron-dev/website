---
sidebar_position: 3
id: "it/getting-started/project-structure"
slug: "/it/docs/getting-started/project-structure"
title: "Struttura del progetto"
description: "Organizza un'applicazione Titan, i relativi contratti di servizio, i client e i test in un workspace di progetto."
locale: "it"
canonicalId: "getting-started/project-structure"
canonicalSha256: "67b8b9d66bdf7c27"
---

# Struttura del progetto {#project-structure}

Un layout di riferimento per un progetto basato su Titan. Lo stesso monorepo di Omnitron segue questa struttura; i progetti consumer non devono necessariamente essere un monorepo per adottare le medesime convenzioni.

## Layout per singola applicazione {#single-app-layout}

:::filetree{title="my-app/"}
- `src/`
  - `modules/`
    - `users/`
      - `users.service.ts`
      - `users.module.ts`
      - `users.types.ts`
    - `orders/`
  - `app.module.ts` — Modulo radice che importa il resto
  - `main.ts` — Application.create + avvio
- `tsconfig.json`
- `package.json`
:::

## Layout monorepo {#monorepo-layout}

Per progetti multi-servizio, rispecchia il monorepo di Omnitron:

:::filetree{title="my-monorepo/"}
- `apps/`
  - `api/` — Servizio Titan esposto tramite HTTP/WS
  - `worker/` — Servizio Titan esposto esclusivamente tramite TCP
  - `web/` — Frontend React (Prism + netron-react)
- `packages/`
  - `shared-types/` — Interfacce di servizio condivise da tutte le app
  - `shared-modules/` — Moduli Titan riutilizzabili
- `pnpm-workspace.yaml`
- `turbo.json`
:::

### `pnpm-workspace.yaml` {#pnpm-workspaceyaml}

```yaml
packages:
  - apps/*
  - packages/*
```

### Condivisione dei tipi di servizio {#sharing-service-types}

Le interfacce di servizio dovrebbero risiedere in un pacchetto condiviso, così che sia l'implementazione server sia la chiamata client `queryInterface<T>()` utilizzino lo stesso tipo:

:::filetree{title="packages/shared-types/"}
- `src/`
  - `users.contract.ts` — `interface UsersContract { … }`
  - `orders.contract.ts`
- `package.json`
:::

La classe server implementa il contratto; il client parametrizza `queryInterface<UsersContract>()` su di esso.

## Configurazione {#configuration}

Il `ConfigModule` di Titan legge da qualsiasi combinazione di file, variabili d'ambiente e override validati tramite schema. Un progetto tipico:

:::filetree{title="my-app/"}
- `config/`
  - `default.yaml` — Valori predefiniti applicati ovunque
  - `development.yaml` — Override per lo sviluppo locale
  - `production.yaml` — Override per la produzione
- `src/`
  - `app.module.ts` — Modulo radice e registrazione della configurazione
:::

Consulta [ConfigModule](../titan/modules/config.mdx) per le sorgenti di configurazione, la validazione e la precedenza.

## Convenzioni {#conventions}

- **Un modulo per bounded context.** Raggruppa servizi, repository e schemi per dominio, non per livello.
- **Contratti in un pacchetto condiviso.** Mantieni i file `*.contract.ts` privi di import a runtime, in modo che il bundle per il browser non includa codice del server.
- **Un `main.ts` per applicazione.** Il file radice avvia `Application.create`; dovrebbe essere l'unico entrypoint a produrre effetti collaterali al momento dell'importazione.
