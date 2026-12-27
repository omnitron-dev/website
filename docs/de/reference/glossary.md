---
sidebar_position: 2
id: "de/reference/glossary"
slug: "/de/docs/reference/glossary"
title: "Glossar"
description: "Alle im gesamten Stack verwendeten Begriffe mit Querverweisen."
locale: "de"
canonicalId: "reference/glossary"
canonicalSha256: "b07822155016a4fc"
---

# Glossar {#glossary}

Begriffe, die im gesamten Stack verwendet werden. Mit Querverweisen versehen; klicken Sie sich weiter zur jeweiligen Detailseite.

## A {#a}

**Application** — Das zentrale Titan-Objekt, das über
`Application.create(module, options)` erstellt wird. Verwaltet den DI-Container,
die Netron-Transporte und die Lifecycle-Hooks.
→ [Application](../titan/application)

**`@Auth(opts)`** — Methoden-Decorator aus `titan-auth`, der
einen RPC-Aufruf nach Rolle absichert. `@Auth({roles: ['admin']})`.
→ [Auth-Decorators](../titan/modules/auth.mdx#decorators)

**`AuthenticationClient`** — Browserseitiger Auth-State-Manager
(aus `@omnitron-dev/netron-browser/auth`): speichert Tokens,
aktualisiert sie automatisch und synchronisiert sie über Tabs hinweg.
→ [netron-browser Auth](../frontend/netron/auth.md)

**Autoscaler** — Der integrierte Worker-Pool-Scaler von `titan-pm`.
Passt `instances` basierend auf CPU / Queue-Tiefe / Arbeitsspeicher an.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Exponentielle Verzögerung zwischen Wiederholungsversuchen.
`computeBackoff()` ist die gemeinsame Basis-Primitive.

**`BackendPool`** — Multi-Backend-RPC-Client; leitet Aufrufe anhand
von Service-Namensmustern an verschiedene Netron-Server weiter.
→ [Multi-Backend](../frontend/netron/multi-backend.md)

**Block** — High-Level-Composite in Prism — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Prism-Blöcke](../frontend/prism/blocks.md)

**Bootstrap** — Der app-spezifische Einstiegspunkt, der
`defineSystem({...})` exportiert. Der Orchestrator importiert ihn,
um die Prozess-Topologie einer App zu ermitteln.
→ [Konfiguration](../omnitron/configuration.md)

## C {#c}

**Cache key** — `[service, method, args]` für `useQuery`.
`args` werden per Deep-Equal verglichen.

**`@Cacheable`** — Speichert den Rückgabewert einer Methode in `titan-cache` zwischen (Memoisierung).

**`cuid`** — Kollisionsresistenter, URL-sicherer ID-Generator.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Löst nach N aufeinanderfolgenden Fehlern aus;
schlägt während der Abklingzeit sofort fehl (Fail-Fast). Geht mit einer einzelnen Testanfrage in den Zustand „Half-Open“ über.
→ [Browser-Client / Fluent-HTTP-Schnittstelle](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — App-spezifischer Startmodus, bei dem ein einziger Fork den
gesamten Bootstrap von Anfang bis Ende ausführt. Im Gegensatz zum **Module-Worker-Modus**.

**Cluster** — Gruppe von Omnitron-Daemons mit Leader Election +
State-Replikation. Unterscheidet sich von einer **Fleet** (keine Leader Election).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — JWT-Claim, der ein kurzlebiges Access-Token per HMAC an
eine langlebige Refresh-Token-ID bindet. Macht das Access-Token
sofort ungültig, sobald die Refresh-Kette rotiert.

**Codegen** — Übersetzungsschritt zwischen Server und Client (z. B.
OpenAPI → TS, protobuf → TS). Dieser Stack verwendet **null** Codegen.

**Container** — Die DI-Registry; löst Provider auf und cached sie.
Basiert auf dem Nexus-Primitiv.

**Container identity check** — Schutzmechanismus beim Booten, der sicherstellt,
dass die von den Modulen einer App importierte `Container`-Klasse physisch
dieselbe Klasse ist wie die des Daemons. Unterschiedliche Versionen führen zu
einem expliziten Fehler statt zu einem rätselhaften Fehlverhalten.

**Contextual injection** — Dasselbe DI-Token, aber unterschiedliche Provider
je nach Request-Kontext (Multi-Tenant, Multi-Environment).

**Contract** — Das TypeScript-Service-Interface. Der Vertrag
zwischen Server und Client.

## D {#d}

**Daemon** — Der langlebige Omnitron-Supervisor-Prozess.
Läuft permanent im Hintergrund; alles andere (CLI, Web-App) ist transient.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — TypeScript-Metadaten-Syntax. `@Service`,
`@Public`, `@Inject` usw. Steuert die DI- + Netron-Grammatik.
→ [Decorator-Katalog](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Funktion in `omnitron.config.ts`,
die das Ecosystem deklariert (Apps, Stacks, Infrastruktur,
Supervision).

**`defineSystem(definition)`** — Funktion in der app-spezifischen `bootstrap.ts`,
die die Prozess-Topologie (`IProcessEntry[]`) deklariert.

**DI** — Dependency Injection. Der Container löst Abhängigkeiten auf,
die über den Konstruktor oder `@Inject(token)` deklariert wurden.

**Discovery** — Service-Discovery-Primitiv (`titan-discovery`).
Redis-gestützte Registry mit Heartbeats; Multi-Pod-fähig.

**DLQ** — Dead-Letter Queue. Fehlgeschlagene Benachrichtigungen landen hier zur
manuellen Prüfung.

**DTO** — Data Transfer Object. Eine typisierte Datenstruktur, die von einer
RPC-Methode zurückgegeben wird.

## E {#e}

**Ecosystem** — Projektweite Top-Level-Konfiguration (`omnitron.config.ts`).
Listet Apps, Stacks, Supervision und Infrastruktur auf.

**Edge** — Runtimes, die für kurzlebige Requests nahe bei den Nutzern ausgelegt sind
(Cloudflare Workers, Deno Deploy). Wird vom Omnitron-Daemon
nicht unterstützt (nur Node).

**Event-bus** — Dienstübergreifende Event-Verteilung. `titan-events`
liefert einen In-Process-Bus mit; `titan-notifications` ergänzt eine prozessübergreifende,
persistente Zustellung.

## F {#f}

**Fan-out architecture** — Produktions-Topologie: eine Identity-App
+ N spezialisierte Apps, die sich JWT + Redis-Session-Registry teilen.

**`@Field`** — Schema-bewusstes Formularfeld von Prism. Liest das Zod-Schema
aus `<SchemaProvider>` für Typ / Pflichtfeld / Constraints aus.

**Fleet** — Bestand an Remote-Daemons, die per Alias adressiert werden.
Zu unterscheiden vom **Cluster** (der zusätzlich Leader Election bietet).

**`forFeature(...)`** — Modul-Factory, die nach `forRoot` weitere
feature-spezifische Konfiguration (Repositories, Indikatoren, benannte Clients)
hinzufügt.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Top-Level-Modul-Factory. Synchrone vs. asynchrone Konfiguration.

**`forWorker(...)`** — `titan-notifications`-spezifische Factory für
den Worker-Pod (im Gegensatz zum Producer-Pod).

## G {#g}

**Gateway** — Mit Omnitron gebündelter OpenResty/Lua-Reverse-Proxy.
Wird pro Stack bereitgestellt; unterstützt einen Lua-Wartungsmodus.

**Glossar** — Diese Seite.

## H {#h}

**Health probe** — Live-/Ready-Prüfung, die den Status des Services
zurückgibt. Basiert auf `titan-health`-Indikatoren.

**Hook** — Lifecycle-Callback (`beforeStart`, `afterStart`,
`onHealthCheck` usw.), das auf `IAppDefinition` /
`IProcessEntry` deklariert wird.

## I {#i}

**Infrastructure subsystem** — Deklarativer Provisioner von Omnitron
für Postgres / Redis / S3 / benutzerdefinierte Container.
→ [Infrastruktur](../omnitron/infrastructure.md)

**`@Inject(token)`** — DI-Decorator, der einen Parameter oder eine
Property für die token-basierte Auflösung markiert.

**`@Injectable()`** — Klassen-Decorator, der eine Klasse als
über DI instanziierbar markiert.

**`IProcessEntry`** — Prozess-Spezifikation in `defineSystem`.
Wird zu genau einem Fork (oder N, wenn `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Öffentliche Schlüssel zur Verifizierung von RS256-JWTs;
per URL rotiert.

**JWT** — JSON Web Token. Das Standard-Authentifizierungs-Credential.

## K {#k}

**Kb** — Knowledge-Base-Framework, das `omnitron kb mcp` antreibt.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + Plugins, enthalten in `titan-database` —
RLS, Soft-Delete, Timestamps, Audit.

## L {#l}

**L1 / L2 cache** — Zweistufiger Cache: L1 in-process (LRU/LFU),
L2 in Redis (persistent).

**Leader election** — Vereinfachte Raft-Variante für den Cluster-Modus.
5–15 s Election-Timeout, 2 s Heartbeat.

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy`,
ausgeführt in Abhängigkeitsreihenfolge.

**Logger** — Auf pino basierender strukturierter Logger; integriertes Modul.

**Lua maintenance flag** — Schalter auf Gateway-Ebene in Redis; umschalten,
um ohne Neustart den Status 503 mit Wartungsseite auszuliefern.

## M {#m}

**MCP** — Model Context Protocol. Standard für KI-Agents zum
Erkennen und Aufrufen von Tools. Der MCP-Server von Omnitron stellt rund 40 Tools bereit.
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Binäres Serialisierungsformat. Standard-Wire-Format von Netron;
erhält Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Einklinkbarer Per-Call-Hook. Drei Phasen:
Pre-Request / Post-Response / Error.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Eine Kompositionseinheit. Klasse mit `@Module({...})`.
Deklariert Provider + Imports + Exports.

**Module-worker mode** — App-spezifischer Startmodus, bei dem jeder
`IProcessEntry` ein eigener Fork ist, der nur die Moduldatei dieses
Prozesses importiert. Im Gegensatz zum **Classic Mode**.

## N {#n}

**Nexus** — Der eigene DI-Container von Titan. Klassen-Token-basiert;
unterstützt Contextual Injection.

**Netron** — Die RPC-Ebene von Titan. Derselbe `@Service` über vier
Transporte. → [Netron](../titan/netron)

**Node** — Entweder ein Node.js-Prozess ODER ein Fleet-Node (Maschine).
Durch den Kontext eindeutig unterscheidbar.

**`NodeInfo`** — Pro-Node-Metadaten der Discovery: ID, Adresse,
Services, Zeitstempel.

## O {#o}

**`OmnitronDaemon`** — Der primäre RPC-Service des Daemons.
26 Methoden: start/stop/restart/scale/inspect usw.

**Operator** — Mensch / Agent, der die Plattform über CLI /
Console / MCP bedient. Außerdem: die mittlere RBAC-Rolle
(`viewer < operator < admin`).

**Orchestrator** — Subsystem im Daemon, das den app-spezifischen Start
übernimmt (Bootstrap-Loader, ts-compiler, File-Watcher,
Dependency-Resolver, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Power-of-two-choices-Load-Balancing. Wählt 2 zufällige
Worker aus und leitet an den weniger ausgelasteten weiter. Nahezu optimale Lastverteilung.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Lifecycle-Decorators
auf Methoden.

**`@Process()`** — Markiert eine Klasse als `titan-pm`-Worker-Prozess.

**`@Public()`** — Stellt eine Methode über Netron bereit (Core);
Marker zur Auth-Umgehung (titan-auth); Worker-IPC-Marker (titan-pm).
Drei Decorators, unterschiedliche Wirkung — unterschieden durch den Import.

**Pillar** — Oberste Schicht des Stacks: Titan, Netron,
Prism, Omnitron.

**`<PrismProvider>`** — Root-Provider für Prism-Komponenten;
richtet MUI-Theme, Snackbar usw. ein.

## Q {#q}

**Query cache** — React-bewusster Cache von netron-react, der auf
QueryCache aufbaut. Treibt `useQuery` / `useMutation` an.

## R {#r}

**RBAC** — Role-Based Access Control. Drei integrierte Rollen:
viewer, operator, admin.

**Reconciler** — Schleife des Infrastruktur-Subsystems: deklarierte
Services vs. tatsächliche Container; erstellen / neu erstellen / neu starten /
entfernen.

**RLS** — Row-Level Security. Postgres-Funktion; das Kysera-Plugin von
`titan-database` erzwingt Mandantenisolation auf SQL-Ebene.

**Route** — Bei RPC: nichts (Services besitzen Methoden, keine URLs).
In der Web-App: react-router-dom-Pfad.

## S {#s}

**Sandbox** — Pro-Kontext isolierter DI-Scope. Wird für
mandantenfähiges Request-Handling verwendet.

**Schema-aware form** — Das `<SchemaProvider>` + `<Field>`-Muster
von Prism. Das Schema steuert Eingabetyp, Pflichtfeld-Status und Constraints.

**Service** — Klasse mit `@Service('name@version')`. Stellt
`@Public()`-Methoden über Netron bereit.

**Service descriptor** — Laufzeit-Metadaten zu einem Service:
Name, Version, Methoden, Schemas. Wird von
`getServiceDescriptor` zurückgegeben.

**Session** — Benutzer-Auth-Session. ID wird in Redis unter
`omni:session:{sid}` gespeichert; sofortiger Widerruf durch Löschen.

**Stack** — Benannte Umgebung in einem Projekt (dev / staging /
prod). Jede kann eigene Infrastruktur-Overrides haben.

**Stale-while-revalidate** — Cache-Strategie: veraltete Daten ausliefern und
im Hintergrund aktualisieren. Die gleichnamigen Optionen in `titan-cache` sind zwar deklariert,
werden von der aktuellen Implementierung jedoch noch nicht ausgewertet.

## T {#t}

**TTL** — Time-to-live. Wird für Cache-Einträge, Session-Datensätze
und Discovery-Heartbeats verwendet.

**`titan-X`** — Separat installierbares offizielles Workspace-Paket (z. B.
`titan-auth`, `titan-cache`).

**Topology** — Prozessbezogene Deklaration von `expose` /
`access`, die das prozessübergreifende Service-Mesh steuert.

**Transport** — Wire-Format. Netron spricht vier Protokolle: HTTP, WS, TCP,
Unix.

**Tutorial** — Die 6-teilige Schritt-für-Schritt-Einführung.
→ [Tutorial](../tutorial)

## U {#u}

**Unix socket** — Lokaler IPC-Mechanismus. Die standardmäßige Management-Ebene
des Omnitron-Daemons (`~/.omnitron/daemon.sock`).

**Uptime bar** — 90-Tage-Visualisierung (grün/gelb/rot) pro Node
in der Web-App.

## V {#v}

**`@Validate({ input: schema })`** — Decorator, der vor dem Methodenrumpf
ein Zod-Schema ausführt. Ungültige Eingaben werfen `Errors.validation`.

**Viewer** — Niedrigste RBAC-Rolle. Nur Lesezugriff: list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Write-Ahead Log. Wird von `titan-telemetry-relay` für
dauerhafte Pufferung verwendet.

**Worker pool** — Prozessgruppe mit mehreren Instanzen und P2C-Load-Balancing;
verwaltet durch `titan-pm`.

## Z {#z}

**Zod** — Schema-Bibliothek. Wird durchgängig für Validierung,
Konfiguration und Contract-Typen verwendet. Re-exportiert aus
`@omnitron-dev/titan/validation`.

**Zero codegen** — Das prägende Merkmal des Stacks: kein
generierter Code zwischen Server und Client; der TypeScript-Compiler
ist die einzige Source of Truth.

## Siehe auch {#see-also}

- [Paketreferenz](./packages.md) — jedes npm-Paket
- [Architektur](../foundations/architecture.md) — was wohin gehört
- [Vergleich](../comparison.md) — Begriffe im Kontext von Alternativen
