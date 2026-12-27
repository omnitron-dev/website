---
sidebar_position: 1
id: "de/reference/packages"
slug: "/de/docs/reference/packages"
title: "Paketindex"
description: "Alle aus dem Monorepo bereitgestellten Pakete, gruppiert nach Rolle."
locale: "de"
canonicalId: "reference/packages"
canonicalSha256: "eafa5abed6233a4a"
---

# Paketindex {#package-index}

Diese Pakete stammen aus der [privaten Omnitron-Registry](../getting-started/package-registry.md). Konfigurieren Sie Ihr Projekt und prüfen Sie den Lesezugriff, bevor Sie die Installationsbefehle ausführen.

Wählen Sie ein Paket je nach dem Teil des Systems, den Sie entwickeln. Der [API-Index](./api-index.mdx) listet die öffentlichen Einstiegspunkte und Symboldeklarationen am indexierten Commit auf. Bei einem Source-SDK oder einer Anwendung mit gemischten Versionen lesen Sie den [Kompatibilitätsleitfaden](./compatibility.md) und die [Kompositionsgrenzen](../foundations/composition.md).

## Serverseitig / Backend {#server-side--backend}

### Kern-Framework {#core-framework}

| Paket | Inhalt | Erforderlich? |
| ----- | ------ | :-----------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Backend-Framework — DI, Module, Lebenszyklus, **serverseitiges Netron mit allen 4 integrierten Transporten (HTTP/WS/TCP/Unix)**, Validierung, Fehler | ✓ |

`@omnitron-dev/titan` ist **eigenständig**. Das serverseitige
Netron — einschließlich aller Transporte — wird direkt darin als
Subpath-Exporte mitgeliefert (`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
Für den Server wird kein zusätzliches Paket benötigt.

### Backend-Module (Opt-in) {#backend-modules-opt-in}

Separat installierbare Pakete aus demselben Workspace-Release. Installieren Sie deklarierte
Peer-Dependencies und optionale Treiber für das ausgewählte Backend; leiten Sie aus der
Paketgrenze keine unabhängige Versionskompatibilität ab.

| Paket | Zweck |
| ----- | ----- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT-Authentifizierung (HS256 / RS256 / ES256, JWKS, Token-Cache) |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU und optionaler, vom Aufrufer bereitgestellter L2-Adapter |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + Migrationen + RLS-Plugin |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Redis-basierte Service-Discovery + Heartbeats |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | In-Process-Event-Bus mit Verlauf |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Health- + Readiness-Probes (k8s-konform) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Verteilte Redis-Locks (Lua-Skripte, UUID-Eigentümerschaft) |
| [`@omnitron-dev/titan-lumen`](../lumen/overview.md) | Von Titan gehostete Dokumentdienste, Zugriffsfilterung, Live-Bearbeitung und MCP-Adapter |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP-Dienst, Templates und optionaler dauerhafter SQL-Outbox-Worker |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Native Zähler / Gauges / Histogramme und Zeitreihenspeicher; optionaler Textexport |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Multi-Channel-Zustellung + DLQ + Rotif-Messaging |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Prozessmanager / Worker-Pools / Autoscaling |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-Bucket / Sliding-Window / Fixed-Window |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis-Client (Cluster, Sentinel, benannte Instanzen) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Lokale und S3-Objektadapter |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / Intervall / Timeout mit Persistenz |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Store-and-Forward-Telemetrie (WAL-gestützt) |

## Browserseitig / Frontend {#browser-side--frontend}

| Paket | Framework | Erforderlich wenn |
| ----- | --------- | ----------------- |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Framework-agnostisch** — Vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Worker | Sie entwickeln einen Browser-Client, der ein Titan-Backend aufruft |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Nur React** — optionale Schicht auf Basis von netron-browser | Ihr Frontend verwendet React |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Nur React** — MUI-v9-Designsystem | Ihr Frontend verwendet React und Sie möchten vorgefertigte Komponenten nutzen |

**Einsatzmatrix:**

| Frontend-Stack | Installation |
| -------------- | ------------ |
| Vanilla JS / TypeScript | Nur `netron-browser` |
| Vue 3 | Nur `netron-browser` (in `reactive`/`ref` einbinden) |
| Svelte | Nur `netron-browser` (in Stores einbinden) |
| Solid | Nur `netron-browser` (in Signals einbinden) |
| Angular | Nur `netron-browser` (in Services / RxJS einbinden) |
| Lit | Nur `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ optional `prism`) |
| Web Worker | Nur `netron-browser` |

## Supervisor (Opt-in) {#supervisor-opt-in}

| Paket | Inhalt |
| ----- | ------ |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Anwendungs-Supervisor + CLI + Webkonsole + MCP-Server. Optional. Siehe [Titan vs. Omnitron](../foundations/titan-vs-omnitron.md). |

## Gemeinsame Hilfsprogramme (framework-agnostisch) {#shared-utilities-framework-agnostic}

Fokussierte Pakete. Werden intern von allen oben genannten
Paketen genutzt; auch in Projekten außerhalb von Omnitron wiederverwendbar.

| Paket | Zweck |
| ----- | ----- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Abhängigkeitsfreie Rollen, Berechtigungskataloge und kompilierte Prüfungen |
| [`@omnitron-dev/common`](../utilities/common.md) | Type-Predicates, Promise-Hilfsfunktionen, Objektwerkzeuge, Datenstrukturen |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Kollisionsresistente, URL-sichere eindeutige IDs |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Asynchroner Event-Emitter mit Parallel-/Seriell-/Reduce-Ausführung |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | Erweiterbares MessagePack mit nativen JS-Typen (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Knowledge-Base-Framework (unterstützt `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Runtime-übergreifende Testing-Hilfsprogramme (Node + Bun + Deno) |

### Gemeinsame Interna {#shared-internals}

Es existieren zwei weitere veröffentlichte Pakete, die Sie jedoch
nicht direkt installieren: Sowohl `titan` als auch `netron-browser` hängen
von ihnen ab, und genau das ist der Zweck — jedes bildet eine einzige
Definition, wo früher zwei Kopien auf beiden Seiten der Verbindung auseinanderdrifteten.

| Paket | Zweck |
| ----- | ----- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Wire-Pakete, Service-Definitionen, Bezeichner und die gemeinsame Fehlerhierarchie. Abhängigkeitsfrei |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Umgebungsneutrale HTTP-Primitive — Cache-Manager, Retry-Manager, Query-Builder, konfigurierbarer Request-Proxy |

Ihre Versionen bewegen sich mit den Paketen, die sie verwenden; pinnen Sie
diese und nicht die internen Pakete.

Siehe [Protokoll und HTTP-Primitive](./protocol.md) für diese Pakete und
den [API-Index](./api-index.mdx) für alle deklarierten Einstiegspunkte.

## Lizenz {#license}

MIT für jedes Paket.

## Installationsmatrizen {#install-matrices}

### Nur Backend-Dienst {#backend-service-only}

```bash
pnpm add @omnitron-dev/titan
# + any titan-* modules you need
```

### Backend + Browser-Client (beliebiges Framework) {#backend--browser-client-any-framework}

```bash
# Backend (server Netron + 4 transports already inside):
pnpm add @omnitron-dev/titan

# Browser (works with any framework):
pnpm add @omnitron-dev/netron-browser
```

### Backend + React-Frontend {#backend--react-frontend}

```bash
# Backend:
pnpm add @omnitron-dev/titan

# React frontend:
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react @omnitron-dev/prism
```

### Vollständige Omnitron-überwachte Plattform {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## Siehe auch {#see-also}

- [Installation](../getting-started/installation.md) — ausführliche Installationspfade + Subpath-Importe
- [Titan vs. Omnitron](../foundations/titan-vs-omnitron.md) — was ohne Omnitron läuft
- [Architektur](../foundations/architecture.md) — wie die Schichten zusammenspielen
- [Vergleich](../comparison.md) — im Vergleich zu alternativen Stacks
