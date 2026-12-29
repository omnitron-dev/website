---
sidebar_position: 1
id: "de/reference/packages"
slug: "/de/docs/reference/packages"
title: "Paketindex"
description: "Alle aus dem Monorepo ausgelieferten Pakete, gruppiert nach Rolle."
locale: "de"
canonicalId: "reference/packages"
canonicalSha256: "22718acbe47e3425"
---

# Paketindex {#package-index}

Diese Pakete stammen aus der [privaten Omnitron-Registry](../getting-started/package-registry.md). Konfigurieren Sie Ihr Projekt und prüfen Sie den Lesezugriff, bevor Sie die Installationsbefehle ausführen.

Wählen Sie ein Paket entsprechend dem Systemteil, den Sie entwickeln. Der [API-Index](./api-index.mdx) listet die öffentlichen Einstiegspunkte und Symboldeklarationen beim indexierten Commit auf. Für ein Source-SDK oder eine Anwendung mit gemischten Versionen lesen Sie den [Kompatibilitätsleitfaden](./compatibility.md) und die [Kompositionsgrenzen](../foundations/composition.md).

## Serverseitig / Backend {#server-side--backend}

### Kern-Framework {#core-framework}

| Paket | Beschreibung | Erforderlich? |
| ----- | ------------ | :-----------: |
| [`@omnitron-dev/titan`](../titan/overview.md) | Backend-Framework — DI, Module, Lifecycle, **serverseitiges Netron mit allen 4 integrierten Transporten (HTTP/WS/TCP/Unix)**, Validierung, Fehler | ✓ |

`@omnitron-dev/titan` ist **eigenständig**. Das serverseitige
Netron — einschließlich aller Transporte — wird darin als Subpath-Export
mitgeliefert (`@omnitron-dev/titan/netron`,
`@omnitron-dev/titan/netron/transport/{http,websocket,tcp,unix}`).
Für den Server ist kein zusätzliches Paket erforderlich.

### Backend-Module (Opt-in) {#backend-modules-opt-in}

Separat installierbare Pakete aus demselben Workspace-Release. Installieren Sie
deklarierte Peer-Abhängigkeiten und optionale Treiber für das gewählte Backend;
leiten Sie aus der Paketgrenze keine unabhängige Versionskompatibilität ab.

| Paket | Zweck |
| ----- | ----- |
| [`@omnitron-dev/titan-auth`](../titan/modules/auth.mdx) | JWT/JWKS-Authentifizierung (HS256 / RS256 / ES256), Shared-Session- & Session-Authority-Presets, Cookie-/Bearer-Token-Transporte und Owner-Wiederherstellung |
| [`@omnitron-dev/titan-cache`](../titan/modules/cache.mdx) | LRU/LFU und optionaler vom Aufrufer bereitgestellter L2-Adapter |
| [`@omnitron-dev/titan-database`](../titan/modules/database.mdx) | Kysely + Migrationen + RLS-Plugin |
| [`@omnitron-dev/titan-discovery`](../titan/modules/discovery.mdx) | Redis-gestützte Service-Discovery + Heartbeats |
| [`@omnitron-dev/titan-events`](../titan/modules/events.mdx) | In-Process-Event-Bus mit Verlauf |
| [`@omnitron-dev/titan-health`](../titan/modules/health.mdx) | Health- + Readiness-Probes (k8s-Format) |
| [`@omnitron-dev/titan-lock`](../titan/modules/lock.mdx) | Verteilte Redis-Locks (Lua-Skripte, UUID-Ownership) |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Titan-gehostete Dokumentendienste, Zugriffsfilterung, Live-Bearbeitung und MCP-Adapter |
| [`@omnitron-dev/titan-mailer`](../titan/modules/mailer.mdx) | SMTP-Dienst, Vorlagen und optionaler dauerhafter SQL-Outbox-Worker |
| [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx) | Native Counter / Gauges / Histogramme und Zeitreihenspeicherung; optionaler Textexport |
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
| [`@omnitron-dev/netron-browser`](../frontend/netron/browser.md) | **Framework-agnostisch** — Vanilla JS, Vue, Svelte, Solid, Angular, Lit, React, Web Worker | Sie einen Browser-Client entwickeln, der ein Titan-Backend aufruft |
| [`@omnitron-dev/netron-react`](../frontend/netron/react.md) | **Nur React** — optionale Schicht auf Basis von `netron-browser` | Ihr Frontend React verwendet |
| [`@omnitron-dev/prism`](../frontend/prism/index.md) | **Nur React** — MUI-v9-Designsystem | Ihr Frontend React verwendet und Sie vorgefertigte Komponenten wünschen |

**Einsatzmatrix:**

| Frontend-Stack | Installation |
| -------------- | ------------ |
| Vanilla JS / TypeScript | nur `netron-browser` |
| Vue 3 | nur `netron-browser` (in `reactive`/`ref` einbinden) |
| Svelte | nur `netron-browser` (in Stores einbinden) |
| Solid | nur `netron-browser` (in Signals einbinden) |
| Angular | nur `netron-browser` (in Services / RxJS einbinden) |
| Lit | nur `netron-browser` |
| React 19 (Prism) | `netron-browser` + `netron-react` (+ optional `prism`) |
| Web Worker | nur `netron-browser` |

## Dokumentation und Publishing (Lumen) {#documentation-and-publishing-lumen}

| Paket | Rolle |
| ----- | ----- |
| [`@omnitron-dev/lumen`](../lumen/overview.md) | Statischer Dokumentations-Compiler, Korpus-Graph, Verifizierungs-Gates, Pagefind-Suche und CLI |
| [`@omnitron-dev/lumen-ast`](../lumen/authoring.md) | Markdown/PDX-Parser, typisierter AST, HTML/Markdown/Typst-Transformationen, Highlighting, Diagramme und MCP-Vertrag |
| [`@omnitron-dev/lumen-ui`](../lumen/this-site.md) | Dokumentationslayouts, lokalisierter Suchdialog und selektive Island-Hydration-Runtime |
| [`@omnitron-dev/lumen-migrate`](../lumen/this-site.md#layout-search-and-migration-packages) | Docusaurus-Content-Migration und Vergleich von Routen-/Anker-Verträgen |

## Supervisor (Opt-in) {#supervisor-opt-in}

| Paket | Beschreibung |
| ----- | ------------ |
| [`@omnitron-dev/omnitron`](../omnitron/overview.md) | Anwendungs-Supervisor + CLI + Web-Konsole + MCP-Server. Optional. Siehe [Titan vs. Omnitron](../foundations/titan-vs-omnitron.md). |

## Gemeinsame Hilfsbibliotheken (framework-agnostisch) {#shared-utilities-framework-agnostic}

Fokussierte Pakete. Werden intern von allen oben genannten Komponenten
verwendet und sind in Projekten außerhalb von Omnitron wiederverwendbar.

| Paket | Zweck |
| ----- | ----- |
| [`@omnitron-dev/access`](../auth/access-policy.md) | Abhängigkeitsfreie Rollen, Berechtigungskataloge und kompilierte Prüfungen |
| [`@omnitron-dev/common`](../utilities/common.md) | Typ-Prädikate, Promise-Hilfsfunktionen, Objektwerkzeuge, Datenstrukturen |
| [`@omnitron-dev/cuid`](../utilities/cuid.md) | Kollisionsresistente, URL-sichere eindeutige IDs |
| [`@omnitron-dev/eventemitter`](../utilities/eventemitter.md) | Asynchroner Event-Emitter mit Parallel-/Seriell-/Reduce-Ausführung |
| [`@omnitron-dev/msgpack`](../utilities/msgpack.md) | Erweiterbares MessagePack mit nativen JS-Typen (Date, Map, Set, BigInt, Error) |
| [`@omnitron-dev/kb`](../utilities/kb.md) | Wissensdatenbank-Framework (unterstützt `omnitron kb mcp`) |
| [`@omnitron-dev/testing`](../testing/testing-package.md) | Laufzeitübergreifende Test-Hilfsprogramme (Node + Bun + Deno) |

### Gemeinsame Interna {#shared-internals}

Zwei weitere Pakete existieren und werden veröffentlicht, aber Sie installieren
keines von beiden: Sowohl `titan` als auch `netron-browser` hängen davon ab,
und genau das ist der Zweck — jedes Paket stellt eine einzige Definition dar,
wo früher auf beiden Seiten der Verbindung zwei Kopien auseinanderdrifteten.

| Paket | Zweck |
| ----- | ----- |
| [`@omnitron-dev/netron-protocol`](./protocol.md) | Wire-Pakete, Service-Definitionen, Bezeichner und die gemeinsame Fehlerhierarchie. Abhängigkeitsfrei |
| [`@omnitron-dev/netron-http-core`](./protocol.md) | Umgebungsneutrale HTTP-Primitive — Cache-Manager, Retry-Manager, Query-Builder, konfigurierbarer Request-Proxy |

Ihre Versionen entwickeln sich zusammen mit den Paketen, die sie verwenden;
pinnen Sie jene Pakete, nicht diese.

Weitere Informationen zu diesen Paketen finden Sie unter [Protokoll und HTTP-Primitive](./protocol.md)
sowie unter [API-Index](./api-index.mdx) für alle deklarierten Einstiegspunkte.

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

- [Installation](../getting-started/installation.md) — detaillierte Installationspfade + Subpath-Importe
- [Titan vs. Omnitron](../foundations/titan-vs-omnitron.md) — was ohne Omnitron läuft
- [Architektur](../foundations/architecture.md) — wie die Schichten zusammengesetzt sind
- [Vergleich](../comparison.md) — im Vergleich zu alternativen Stacks
