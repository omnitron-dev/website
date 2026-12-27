---
sidebar_position: 1
id: "it/reference/packages"
slug: "/it/docs/reference/packages"
title: "Indice dei pacchetti"
description: "Tutti i pacchetti distribuiti dal monorepo, raggruppati per ruolo."
locale: "it"
canonicalId: "reference/packages"
canonicalSha256: "cfeb2585dcc0a3a6"
---

# Indice dei pacchetti {#package-index}

Questi pacchetti provengono dal [registro privato di Omnitron](../getting-started/package-registry.md). Configura il progetto e verifica l'accesso in lettura prima di eseguire i comandi di installazione.

Scegli un pacchetto in base alla parte del sistema che stai sviluppando. L'[indice delle API](./api-index.mdx) elenca gli entry point pubblici e le dichiarazioni dei simboli al commit indicizzato. Per un SDK sorgente o un'applicazione con versioni miste, consulta la [guida alla compatibilità](./compatibility.md) e i [confini di composizione](../foundations/composition.md).

## Lato server / Backend {#server-side--backend}

### Framework core {#core-framework}

| Pacchetto | Descrizione | Obbligatorio? |
| --------- | ----------- | :-----------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Framework backend — DI, moduli, ciclo di vita, **Netron lato server con tutti e 4 i trasporti (HTTP/WS/TCP/Unix) integrati**, validazione, errori | ✓ |

`@omnitron-dev/titan` è **autosufficiente**. Netron lato server — inclusi
tutti i trasporti — viene distribuito al suo interno tramite subpath export
(`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
Non è necessario alcun pacchetto aggiuntivo per il server.

### Moduli backend (opzionali) {#backend-modules-opt-in}

Pacchetti installabili separatamente dalla stessa release del workspace. Installa le
dipendenze peer dichiarate e i driver opzionali per il backend selezionato; non dedurre
una compatibilità di versione indipendente dai confini del pacchetto.

| Pacchetto | Scopo |
| --------- | ----- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Autenticazione JWT (HS256 / RS256 / ES256, JWKS, cache dei token) |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | Cache LRU/LFU e adattatore L2 opzionale fornito dal chiamante |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migrazioni + plugin RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Service discovery basato su Redis + heartbeat |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Event bus in-process con cronologia |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Probe di health e readiness (in stile k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Lock distribuiti su Redis (script Lua, ownership tramite UUID) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Servizi documentali ospitati su Titan, filtraggio degli accessi, modifica in tempo reale e adattatore MCP |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | Servizio SMTP, template e worker opzionale con outbox SQL durevole |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Counter / gauge / histogram nativi e archiviazione time-series; esportazione testuale opzionale |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Invio multicanale + DLQ + messaggistica rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Process manager / pool di worker / autoscaling |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-bucket / sliding-window / fixed-window |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Client Redis (cluster, sentinel, istanze nominate) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Adattatori per oggetti locali e S3 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / interval / timeout con persistenza |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Telemetria store-and-forward (basata su WAL) |

## Lato browser / Frontend {#browser-side--frontend}

| Pacchetto | Framework | Obbligatorio quando |
| --------- | --------- | ------------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Indipendente dal framework** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Worker | Realizzi un client browser che invoca un backend Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Solo React** — livello opzionale sopra netron-browser | Il tuo frontend utilizza React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Solo React** — design system MUI v9 | Il tuo frontend utilizza React e desideri componenti pronti all'uso |

**Matrice d'uso:**

| Stack frontend | Da installare |
| -------------- | ------------- |
| Vanilla JS / TypeScript | Solo `netron-browser` |
| Vue 3 | Solo `netron-browser` (incapsula in `reactive`/`ref`) |
| Svelte | Solo `netron-browser` (incapsula negli store) |
| Solid | Solo `netron-browser` (incapsula nei signal) |
| Angular | Solo `netron-browser` (incapsula nei service / RxJS) |
| Lit | Solo `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ `prism` opzionale) |
| Web Worker | Solo `netron-browser` |

## Documentazione e pubblicazione (Lumen) {#documentation-and-publishing-lumen}

| Pacchetto | Ruolo |
| --------- | ----- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Compilatore statico per la documentazione, grafo del corpus, gate di verifica, ricerca Pagefind e CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Parser Markdown/PDX, AST tipizzato, trasformazioni HTML/Markdown/Typst, evidenziazione della sintassi, diagrammi e contratto MCP |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Layout della documentazione, finestra di ricerca localizzata e runtime per l'idratazione selettiva a isole |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md) | Migrazione dei contenuti da Docusaurus e confronto dei contratti di route e ancore |

## Supervisore (opzionale) {#supervisor-opt-in}

| Pacchetto | Descrizione |
| --------- | ----------- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Supervisore dell'applicazione + CLI + console web + server MCP. Opzionale. Vedi [Titan vs Omnitron](../foundations/titan-vs-omnitron.md). |

## Utilità condivise (indipendenti dal framework) {#shared-utilities-framework-agnostic}

Pacchetti mirati. Utilizzati internamente da tutto ciò che è elencato
sopra; riutilizzabili anche in progetti esterni a Omnitron.

| Pacchetto | Scopo |
| --------- | ----- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Ruoli, cataloghi di permessi e verifiche compilate senza dipendenze |
| [`@omnitron-dev/common`](../utilities/common.md) | Type predicate, helper per Promise, strumenti per oggetti, strutture dati |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | ID univoci URL-safe resistenti alle collisioni |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Event emitter asincrono con esecuzione parallela/seriale/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | MessagePack estensibile con tipi JS nativi (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Framework per knowledge base (alla base di `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Utilità di testing cross-runtime (Node + Bun + Deno) |

### Componenti interni condivisi {#shared-internals}

Esistono altri due pacchetti pubblicati, ma non è necessario installarli
direttamente: sia `titan` sia `netron-browser` dipendono da essi, ed è
proprio questo l'obiettivo — ciascuno fornisce un'unica definizione al posto
di una coppia di copie che tendevano a divergere sui due lati della comunicazione.

| Pacchetto | Scopo |
| --------- | ----- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Pacchetti wire, definizioni di servizio, identificatori e la gerarchia condivisa degli errori. Senza dipendenze |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Primitive HTTP indipendenti dall'ambiente — gestore della cache, gestore dei retry, query builder, proxy delle richieste configurabile |

Le loro versioni avanzano insieme ai pacchetti che li utilizzano; fissa
le versioni di quei pacchetti, non di questi.

Consulta [Protocollo e primitive HTTP](./protocol.md) per approfondire questi pacchetti e
l'[indice delle API](./api-index.mdx) per tutti gli entry point dichiarati.

## Licenza {#license}

MIT per ogni pacchetto.

## Matrici di installazione {#install-matrices}

### Solo servizio backend {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### Backend + client browser (qualsiasi framework) {#backend--browser-client-any-framework}

```bash
# Backend (server Netron + 4 transports already inside):
pnpm add @omnitron-dev/titan

# Browser (works with any framework):
pnpm add @omnitron-dev/netron-browser
```

### Backend + frontend React {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan

# React frontend:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Piattaforma completa supervisionata da Omnitron {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## Vedi anche {#see-also}

- [Installazione](../getting-started/installation.md) — percorsi di installazione dettagliati + subpath import
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — cosa viene eseguito senza Omnitron
- [Architettura](../foundations/architecture.md) — come si compongono i livelli
- [Confronto](../comparison.md) — rispetto a stack alternativi
