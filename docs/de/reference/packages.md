---
sidebar_position: 1
id: "de/reference/packages"
slug: "/de/docs/reference/packages"
title: "Paketindex"
description: "Jedes aus dem Monorepo ausgelieferte Paket, gruppiert nach Rolle."
locale: "de"
canonicalId: "reference/packages"
canonicalSha256: "cfeb2585dcc0a3a6"
---

# Paketindex {#package-index}

Diese Pakete stammen aus der [privaten Omnitron-Registry](../getting-started/package-registry.md). Konfigurieren Sie Ihr Projekt und prüfen Sie den Lesezugriff, bevor Sie die Installationsbefehle ausführen.

Wählen Sie ein Paket passend zu dem Teil des Systems, den Sie entwickeln. Der [API-Index](./api-index.mdx) führt die öffentlichen Einstiegspunkte und Symboldeklarationen am indexierten Commit auf. Für ein Quell-SDK oder eine Anwendung mit gemischten Versionen prüfen Sie den [Kompatibilitätsleitfaden](./compatibility.md) sowie die [Kompositionsgrenzen](../foundations/composition.md).

## Serverseitig / Backend {#server-side--backend}

### Kern-Framework {#core-framework}

| Paket | Beschreibung | Erforderlich? |
| ----- | ------------ | :-----------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Backend-Framework — DI, Module, Lifecycle, **serverseitiges Netron mit allen 4 integrierten Transporten (HTTP/WS/TCP/Unix)**, Validierung, Fehlerbehandlung | ✓ |

`@omnitron-dev/titan` ist **eigenständig**. Das serverseitige
Netron — einschließlich aller Transporte — wird darin als Subpfad-Export mitgeliefert
(`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
Für den Server wird kein zusätzliches Paket benötigt.

### Backend-Module (Opt-in) {#backend-modules-opt-in}

Separat installierbare Pakete aus demselben Workspace-Release. Installieren Sie deklarierte
Peer-Dependencies und optionale Treiber für das gewählte Backend; leiten Sie aus der Paketgrenze keine
unabhängige Versionskompatibilität ab.

| Paket | Zweck |
| ----- | ----- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT-Authentifizierung (HS256 / RS256 / ES256, JWKS, Token-Cache) |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU und optionaler vom Aufrufer bereitgestellter L2-Adapter |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + Migrationen + RLS-Plugin |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Redis-basierte Service Discovery + Heartbeats |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | In-Process-Event-Bus mit Verlauf |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Health- + Readiness-Probes (im k8s-Format) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Verteilte Redis-Locks (Lua-Skripte, UUID-Eigentümerschaft) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Von Titan gehostete Dokumentdienste, Zugriffsfilterung, Live-Bearbeitung und MCP-Adapter |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP-Dienst, Templates und optionaler dauerhafter SQL-Outbox-Worker |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Native Counter / Gauges / Histogramme und Zeitreihenspeicher; optionaler Textexport |
| [`@omnitron-dev/titan-notifications`](../titan/modules/notifications.mdx) | Multi-Channel-Zustellung + DLQ + rotif-Messaging |
| [`@omnitron-dev/titan-pm`](../titan/modules/pm.mdx) | Prozessmanager / Worker-Pools / Autoscaling |
| [`@omnitron-dev/titan-ratelimit`](../titan/modules/ratelimit.mdx) | Token-Bucket / Sliding-Window / Fixed-Window |
| [`@omnitron-dev/titan-redis`](../titan/modules/redis.mdx) | Redis-Client (Cluster, Sentinel, benannte Instanzen) |
| [`@omnitron-dev/titan-storage`](../titan/modules/storage.md) | Lokale und S3-Objektadapter |
| [`@omnitron-dev/titan-scheduler`](../titan/modules/scheduler.mdx) | Cron / Intervall / Timeout mit Persistenz |
| [`@omnitron-dev/titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) | Store-and-Forward-Telemetrie (WAL-gestützt) |

## Browserseitig / Frontend {#browser-side--frontend}

| Paket | Framework | Erforderlich, wenn |
| ----- | --------- | ------------------ |
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Framework-agnostisch** — Vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Workers | Sie einen Browser-Client entwickeln, der ein Titan-Backend aufruft |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Nur React** — optionale Schicht auf Basis von netron-browser | Ihr Frontend React verwendet |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Nur React** — MUI-v9-Designsystem | Ihr Frontend React verwendet und Sie vorgefertigte Komponenten möchten |

**Nutzungsmatrix:**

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

## Dokumentation und Veröffentlichung (Lumen) {#documentation-and-publishing-lumen}

| Paket | Rolle |
| ----- | ----- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Statischer Dokumentations-Compiler, Korpus-Graph, Verifizierungs-Gates, Pagefind-Suche und CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Markdown/PDX-Parser, typisierter AST, HTML/Markdown/Typst-Transformationen, Syntax-Highlighting, Diagramme und MCP-Vertrag |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Dokumentations-Layouts, lokalisierter Suchdialog und Runtime für selektive Island-Hydration |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md) | Docusaurus-Inhaltsmigration und Routen-/Anker-Vertragsvergleich |

## Supervisor (Opt-in) {#supervisor-opt-in}

| Paket | Beschreibung |
| ----- | ------------ |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Anwendungs-Supervisor + CLI + Web-Konsole + MCP-Server. Optional. Siehe [Titan vs. Omnitron](../foundations/titan-vs-omnitron.md). |

## Gemeinsame Hilfsbibliotheken (Framework-unabhängig) {#shared-utilities-framework-agnostic}

Fokussierte Pakete. Werden intern von allen oben genannten Paketen
genutzt; auch in Projekten außerhalb von Omnitron wiederverwendbar.

| Paket | Zweck |
| ----- | ----- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Abhängigkeitsfreie Rollen, Berechtigungskataloge und kompilierte Prüfungen |
| [`@omnitron-dev/common`](../utilities/common.md) | Typprädikate, Promise-Hilfsfunktionen, Objektwerkzeuge, Datenstrukturen |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Kollisionsresistente, URL-sichere eindeutige IDs |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Asynchroner Event-Emitter mit Parallel-/Seriell-/Reduce-Ausführung |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | Erweiterbares MessagePack mit nativen JS-Typen (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Wissensdatenbank-Framework (Grundlage für `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Runtime-übergreifende Test-Hilfsfunktionen (Node + Bun + Deno) |

### Gemeinsame Interna {#shared-internals}

Es existieren zwei weitere veröffentlichte Pakete, von denen Sie keines
direkt installieren: Sowohl `titan` als auch `netron-browser` hängen von ihnen ab, und
genau das ist der Zweck — jedes Paket bildet eine zentrale Definition für etwas, das früher
als Kopienpaar auf beiden Seiten der Verbindung auseinanderlief.

| Paket | Zweck |
| ----- | ----- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Wire-Pakete, Service-Definitionen, Bezeichner und die gemeinsame Fehlerhierarchie. Abhängigkeitsfrei |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Umgebungsneutrale HTTP-Primitive — Cache-Manager, Retry-Manager, Query-Builder, konfigurierbarer Request-Proxy |

Ihre Versionen entwickeln sich gemeinsam mit den Paketen, die sie nutzen; fixieren Sie
deren Versionen, nicht diese hier.

Siehe [Protokoll und HTTP-Primitive](./protocol.md) für Details zu diesen Paketen und den
[API-Index](./api-index.mdx) für alle deklarierten Einstiegspunkte.

## Lizenz {#license}

MIT für jedes Paket.

## Installationsmatrizen {#install-matrices}

### Nur Backend-Service {#backend-service-only}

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

### Vollständige von Omnitron überwachte Plattform {#full-omnitron-supervised-platform}

```bash
pnpm add @omnitron-dev/titan
pnpm add @omnitron-dev/netron-browser @omnitron-dev/netron-react
pnpm add -D @omnitron-dev/omnitron
```

## Siehe auch {#see-also}

- [Installation](../getting-started/installation.md) — detaillierte Installationspfade + Subpfad-Importe
- [Titan vs. Omnitron](../foundations/titan-vs-omnitron.md) — was ohne Omnitron läuft
- [Architektur](../foundations/architecture.md) — wie die Schichten zusammengesetzt werden
- [Vergleich](../comparison.md) — im Vergleich zu alternativen Stacks
