---
sidebar_position: 1
id: "it/reference/packages"
slug: "/it/docs/reference/packages"
title: "Indice dei pacchetti"
description: "Tutti i pacchetti distribuiti dal monorepo, raggruppati per ruolo."
locale: "it"
canonicalId: "reference/packages"
canonicalSha256: "eafa5abed6233a4a"
---

# Indice dei pacchetti {#package-index}

Questi pacchetti provengono dal [registro privato Omnitron](../getting-started/package-registry.md). Configura il tuo progetto e verifica l'accesso in lettura prima di eseguire i comandi di installazione.

Scegli un pacchetto in base alla parte del sistema che stai sviluppando. L'[indice delle API](./api-index.mdx) elenca i punti di ingresso pubblici e le dichiarazioni dei simboli al commit indicizzato. Per un SDK sorgente o un'applicazione con versioni miste, consulta la [guida alla compatibilità](./compatibility.md) e i [confini di composizione](../foundations/composition.md).

## Lato server / Backend {#server-side--backend}

### Framework principale {#core-framework}

| Pacchetto | Funzione | Obbligatorio? |
| --------- | -------- | :-----------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Framework backend — DI, moduli, ciclo di vita, **Netron lato server con tutti e 4 i trasporti (HTTP/WS/TCP/Unix) integrati**, validazione, errori | ✓ |

`@omnitron-dev/titan` è **autosufficiente**. Netron lato server —
inclusi tutti i trasporti — è distribuito al suo interno come export
di sottopercorso (`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
Non è necessario alcun pacchetto aggiuntivo per il server.

### Moduli backend (opt-in) {#backend-modules-opt-in}

Pacchetti installabili separatamente dalla stessa release del workspace. Installa le
peer dependency dichiarate e i driver opzionali per il backend selezionato; non dedurre
una compatibilità di versione indipendente dai confini del pacchetto.

| Pacchetto | Scopo |
| --------- | ----- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | Autenticazione JWT (HS256 / RS256 / ES256, JWKS, cache dei token) |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU e adattatore L2 opzionale fornito dal chiamante |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + migrazioni + plugin RLS |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Service discovery basato su Redis + heartbeat |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | Event bus in-process con cronologia |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Probe di health + readiness (in stile k8s) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Lock distribuiti Redis (script Lua, ownership tramite UUID) |
| [`@omnitron-dev/titan-lumen`](../lumen/overview.md) | Servizi documentali ospitati su Titan, filtraggio degli accessi, modifica in tempo reale e adattatore MCP |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | Servizio SMTP, template e worker outbox SQL durevole opzionale |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Contatori / gauge / istogrammi nativi e archiviazione time-series; esportazione testuale opzionale |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Consegna multicanale + DLQ + messaggistica rotif |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Process manager / pool di worker / autoscaling |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-bucket / sliding-window / fixed-window |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Client Redis (cluster, sentinel, istanze con nome) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Adattatori di oggetti locali e S3 |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / interval / timeout con persistenza |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Telemetria store-and-forward (supportata da WAL) |

## Lato browser / Frontend {#browser-side--frontend}

| Pacchetto | Framework | Necessario quando |
| --------- | --------- | ----------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Indipendente dal framework** — vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Sviluppi un client browser che chiama un backend Titan |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Solo React** — livello opzionale sopra netron-browser | Il tuo frontend utilizza React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Solo React** — design system MUI v9 | Il tuo frontend utilizza React e desideri componenti pronti all'uso |

**Matrice d'uso:**

| Stack frontend | Installazione |
| -------------- | ------------- |
| Vanilla JS / TypeScript | Solo `netron-browser` |
| Vue 3 | Solo `netron-browser` (incapsulato in `reactive`/`ref`) |
| Svelte | Solo `netron-browser` (incapsulato in store) |
| Solid | Solo `netron-browser` (incapsulato in signal) |
| Angular | Solo `netron-browser` (incapsulato in servizi / RxJS) |
| Lit | Solo `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ `prism` opzionale) |
| Web Worker | Solo `netron-browser` |

## Supervisore (opt-in) {#supervisor-opt-in}

| Pacchetto | Funzione |
| --------- | -------- |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Supervisore dell'applicazione + CLI + console web + server MCP. Opzionale. Vedi [Titan vs Omnitron](../foundations/titan-vs-omnitron.md). |

## Utility condivise (indipendenti dal framework) {#shared-utilities-framework-agnostic}

Pacchetti mirati. Utilizzati internamente da tutto ciò
che precede; riutilizzabili anche in progetti non-Omnitron.

| Pacchetto | Scopo |
| --------- | ----- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Ruoli senza dipendenze, cataloghi di permessi e controlli compilati |
| [`@omnitron-dev/common`](../utilities/common.md) | Predicati di tipo, helper per Promise, strumenti per oggetti, strutture dati |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | ID univoci URL-safe resistenti alle collisioni |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Event emitter asincrono con esecuzione parallel/serial/reduce |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | MessagePack estensibile con tipi JS nativi (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Framework per knowledge-base (supporta `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Utility di testing cross-runtime (Node + Bun + Deno) |

### Componenti interni condivisi {#shared-internals}

Esistono e sono pubblicati altri due pacchetti, ma non devi
installarne nessuno dei due: sia `titan` sia `netron-browser` dipendono
da essi, ed è proprio questo il punto — ciascuno rappresenta un'unica
definizione per ciò che in passato era una coppia di copie destinate
a divergere sui due lati della comunicazione.

| Pacchetto | Scopo |
| --------- | ----- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Pacchetti wire, definizioni dei servizi, identificatori e gerarchia degli errori condivisa. Senza dipendenze |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Primitive HTTP indipendenti dall'ambiente — cache manager, retry manager, query builder, proxy di richieste configurabile |

Le loro versioni avanzano insieme ai pacchetti che li utilizzano; fissa
le versioni di quelli, non di questi.

Consulta [Protocollo e primitive HTTP](./protocol.md) per questi pacchetti e
l'[indice delle API](./api-index.mdx) per tutti i punti di ingresso dichiarati.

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

- [Installazione](../getting-started/installation.md) — percorsi di installazione dettagliati + import di sottopercorso
- [Titan vs Omnitron](../foundations/titan-vs-omnitron.md) — cosa viene eseguito senza Omnitron
- [Architettura](../foundations/architecture.md) — come si compongono i livelli
- [Confronto](../comparison.md) — rispetto a stack alternativi
