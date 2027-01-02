---
sidebar_position: 2
id: "de/reference/glossary"
slug: "/de/docs/reference/glossary"
title: "Glossar"
description: "Alle im gesamten Stack verwendeten Begriffe mit Querverweisen."
locale: "de"
canonicalId: "reference/glossary"
canonicalSha256: "ede9d3828a67cfd5"
---

# Glossar {#glossary}

Im gesamten Stack verwendete Begriffe. Mit Querverweisen; klicken Sie sich durch zur
vertiefenden Seite.

## A {#a}

**Application** — Das Wurzelobjekt von Titan, das durch
`Application.create(module, options)` erstellt wird. Besitzt den DI-Container,
die Netron-Transports und Lifecycle-Hooks.
→ [Application](../titan/application)

**`@Auth(opts)`** — Methoden-Decorator aus `@omnitron-dev/titan/decorators`,
der einen Netron-RPC-Aufruf nach Rolle/Berechtigung/Policy absichert.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` stellt separate
`@RequireAuth`- / `@RequireRole`-Decorators bereit.)
→ [Netron-Authentifizierung](../titan/netron/authentication.md)

**`AuthenticationClient`** — Browserseitiger Auth-State-Manager
(aus `@omnitron-dev/netron-browser`): speichert Tokens,
aktualisiert automatisch und synchronisiert über Tabs hinweg.
→ [netron-browser-Authentifizierung](../frontend/netron/auth.md)

**Autoscaler** — Der integrierte Worker-Pool-Scaler von `titan-pm`.
Passt `instances` basierend auf CPU, Queue-Tiefe und Arbeitsspeicher an.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Exponentielle Verzögerung zwischen Wiederholungsversuchen.
`computeBackoff()` ist das gemeinsame Primitiv.

**`BackendPool`** — Zugrundeliegender Connection-Pool-Manager, der von
`MultiBackendClient` (`createMultiBackendClient`) für Lazy-Backend-Initialisierung,
Health-/Draining-Status und Lifecycle verwendet wird (`MultiBackendClient`
leitet Aufrufe über `ServiceRouter` anhand von Service-Namen-Mustern an Netron-Server weiter).
→ [Multi-Backend](../frontend/netron/multi-backend.md)

**Block** — High-Level-Composite in Prism — `AuthBlock` (`AuthBlock.Login`,
`AuthBlock.Register` usw.), `<DashboardBlock>`, `<DataGridBlock>`.
→ [Prism-Blocks](../frontend/prism/blocks.md)

**Bootstrap** — Der Einstiegspunkt pro App, der
`defineSystem({...})` exportiert. Der Orchestrator importiert ihn, um
die Prozesstopologie einer App zu ermitteln.
→ [Konfiguration](../omnitron/configuration.md)

## C {#c}

**Cache key** — `[service, method, args]` für `useQuery`.
Argumente werden per Deep-Equal verglichen.

**`@Cacheable`** — Speichert den Rückgabewert einer Methode per Memoisierung in `titan-cache`.

**`cuid`** — Kollisionsresistenter, URL-sicherer ID-Generator.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Löst nach N aufeinanderfolgenden Fehlern aus;
schlägt während der Cooldown-Phase sofort fehl (Fail-Fast). Wechselt mit einem Probe-Aufruf in den Zustand Half-Open.
→ [Browser-Client / Fluent-HTTP-Schnittstelle](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Veralteter App-Startmodus (`mode: 'classic'`, `entry.script`),
der ein einzelnes eigenständiges Skript ohne `bootstrap` / `defineSystem()` forkt.
Vergleiche mit **Bootstrap-Modus** (`mode: 'bootstrap'`, `entry.bootstrap`), der
`defineSystem()` lädt und einzelne Prozesse sowie gepoolte Worker überwacht.

**Cluster** — Verbund von Omnitron-Daemons mit Leader-Election und
Zustandsreplikation. Unterscheidet sich von **Fleet** (ohne Election).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — JWT-Claim, der ein kurzlebiges Access-Token per HMAC an
eine langlebige Refresh-Token-ID bindet. Macht das Access-Token
sofort ungültig, sobald die Refresh-Kette rotiert.

**Codegen** — Übersetzungsschritt zwischen Server und Client (z. B.
OpenAPI → TS, protobuf → TS). Dieser Stack verwendet **keinerlei** Codegen.

**Container** — Die DI-Registry; löst Provider auf und cached sie.
Basiert auf dem Nexus-Primitiv.

**Container identity check** — Prüfung zur Startzeit, die sicherstellt, dass die
von den Modulen einer App importierte `Container`-Klasse physisch
dieselbe Klasse ist wie die des Daemons. Unterschiedliche Versionen führen
zu einem expliziten Fehler statt zu einem rätselhaften Fehlverhalten.

**Contextual injection** — Gleiches DI-Token, unterschiedliche Provider
je nach Request-Kontext (mandantenfähig, Multi-Environment).

**Contract** — Das TypeScript-Service-Interface. Der Vertrag
zwischen Server und Client.

## D {#d}

**Daemon** — Der langlebige Omnitron-Supervisor-Prozess.
Läuft dauerhaft; alles andere (CLI, Webapp) ist transient.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — TypeScript-Metadaten-Syntax. `@Service`,
`@Public`, `@Inject` usw. Steuert die DI- und Netron-Grammatik.
→ [Decorator-Katalog](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Funktion in `omnitron.config.ts`,
die das Ecosystem deklariert (Apps, Stacks, Infrastruktur,
Supervision).

**`defineSystem(definition)`** — Funktion in der app-spezifischen `bootstrap.ts`,
die die Prozesstopologie (`IProcessEntry[]`) deklariert.

**DI** — Dependency Injection. Der Container löst Abhängigkeiten auf,
die über den Konstruktor oder `@Inject(token)` deklariert sind.

**Discovery** — Service-Discovery-Primitiv (`titan-discovery`).
Redis-gestützte Registry mit Heartbeats; Multi-Pod-fähig.

**DLQ** — Dead-Letter-Queue. Fehlgeschlagene Benachrichtigungen landen hier zur
manuellen Prüfung.

**DTO** — Data Transfer Object. Eine typisierte Struktur, die von einer
RPC-Methode zurückgegeben wird.

## E {#e}

**Ecosystem** — Projektkonfiguration auf oberster Ebene (`omnitron.config.ts`).
Listet Apps, Stacks, Supervision und Infrastruktur auf.

**Edge** — Runtimes für kurzlebige Requests nahe am Nutzer
(Cloudflare Workers, Deno Deploy). Vom Omnitron-Daemon
nicht unterstützt (nur Node).

**Event-bus** — Service-übergreifende Event-Verteilung. `titan-events`
liefert einen In-Process-Bus; `titan-notifications` ergänzt prozessübergreifende,
persistente Zustellung.

## F {#f}

**Fan-out architecture** — Produktionsarchitektur: eine Identity-App
+ N spezialisierte Apps, die sich JWT und Redis-Session-Registry teilen.

**`<Field>`** — Prisms an RHF gebundener Formularfeld-Namespace (`Field.Text`,
`Field.Select`, …), kombiniert mit `zodResolver` und optionalen lokalisierten
Validierungs-Buildern über `<SchemaProvider>`.

**Fleet** — Bestand entfernter Daemons, die per Alias adressiert werden.
Getrennt vom **Cluster** (der zusätzlich Leader-Election bietet).

**`forFeature(...)`** — Modul-Factory, die zusätzliche
Feature-spezifische Konfiguration (Repositories, Indikatoren, benannte Clients) nach
`forRoot` hinzufügt.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Modul-Factory auf oberster Ebene. Synchrone vs. asynchrone Konfiguration.

**`forWorker(...)`** — `titan-notifications`-spezifische Factory für
den Worker-Pod (im Gegensatz zum Producer-Pod).

## G {#g}

**Gateway** — Mit Omnitron gebündelter OpenResty/Lua-Reverse-Proxy.
Wird pro Stack provisioniert; unterstützt einen Lua-Wartungsmodus.

**Glossar** — Diese Seite.

## H {#h}

**Health probe** — Live-/Ready-Prüfung, die den Status des Services
zurückgibt. Basiert auf `titan-health`-Indikatoren.

**Hook** — Lifecycle-Callback (`beforeStart`, `afterStart`,
`onHealthCheck` usw.), deklariert auf `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** — Omnitrons deklarativer
Provisionierer für Postgres / Redis / S3 / eigene Container.
→ [Infrastruktur](../omnitron/infrastructure.md)

**`@Inject(token)`** — DI-Decorator, der einen Parameter oder eine
Property für die tokenbasierte Auflösung markiert.

**`@Injectable()`** — Klassen-Decorator, der eine Klasse als
über DI instanziierbar markiert.

**`IProcessEntry`** — Prozessspezifikation in `defineSystem`.
Wird zu genau einem Fork (oder N, falls `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Öffentliche Schlüssel zur Verifizierung von RS256-JWTs;
werden per URL rotiert.

**JWT** — JSON Web Token. Das Standard-Auth-Credential.

## K {#k}

**Kb** — Knowledge-Base-Framework, das `omnitron kb mcp` antreibt.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + Plugins, enthalten in `titan-database` —
RLS, Soft-Delete, Timestamps, Audit.

## L {#l}

**L1 / L2 cache** — Zweistufiger Cache: L1 In-Process (LRU/LFU),
L2 in Redis (persistent).

**Leader election** — Lease-basierte Koordination über PostgreSQL für den Cluster-Modus
(`discovery: 'postgres'`, `leaseTtlMs` standardmäßig 15 s, `heartbeatInterval`
standardmäßig 2 s).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` auf Providern; `onStart`/`onStop` auf `@Module`-Klassen und `Application`-Hooks).

**Logger** — Strukturierter Logger auf Basis von pino; integriertes Modul.

**Lua maintenance flag** — Schalter auf Gateway-Ebene in Redis; umschalten,
um ohne Neustart 503 mit einer Wartungsseite zurückzugeben.

**Lumen** — Dokumenten-Compiler- und Publishing-System (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Lumen-Übersicht](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Standard für KI-Agents zum
Entdecken und Aufrufen von Tools. Der MCP-Server von Omnitron stellt 62 typisierte Tools bereit
(51 Daemon-Tools + 11 KB-Tools).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Binäres Serialisierungsformat. Das Standard-Wire-Format von Netron;
erhält Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Erweiterbarer Hook pro Aufruf. Drei Phasen:
Pre-Request / Post-Response / Error.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Eine Kompositionseinheit. Klasse mit `@Module({...})`.
Deklariert Provider + Imports + Exports.

**Module-worker mode** — App-Startmodus, bei dem jeder
`IProcessEntry` ein eigener Fork ist, der nur die Moduldatei dieses
Prozesses importiert. Vergleiche mit **Classic mode**.

## N {#n}

**Nexus** — Der eigene DI-Container, den Titan verwendet. Basiert auf
Klassen-Tokens; unterstützt Contextual Injection.

**Netron** — Titans RPC-Ebene. Derselbe `@Service` über vier
Transports. → [Netron](../titan/netron)

**Node** — Entweder ein Node.js-Prozess ODER ein Fleet-Node (Host/Maschine).
Die Bedeutung ergibt sich aus dem Kontext.

**`NodeInfo`** — Metadaten von Discovery pro Node: ID, Adresse,
Services, Zeitstempel.

## O {#o}

**`OmnitronDaemon`** — Der primäre RPC-Service des Daemons.
32 Methoden: start/stop/restart/scale/inspect/watch usw.
→ [Services-Referenz](../omnitron/services-reference.md)

**Operator** — Mensch oder Agent, der die Plattform über CLI,
Console oder MCP steuert. Außerdem: die mittlere RBAC-Rolle
(`viewer < operator < admin`).

**Orchestrator** — Subsystem im Daemon, das den App-Start übernimmt
(Bootstrap-Loader, TS-Compiler, File-Watcher,
Dependency-Resolver, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Power-of-Two-Choices-Load-Balancing. Wählt 2 zufällige
Worker aus und leitet an den weniger ausgelasteten weiter. Nahezu optimale Lastverteilung.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Lifecycle-Decorators
auf Methoden.

**`@Process()`** — Markiert eine Klasse als `titan-pm`-Worker-Prozess.

**`@Public()`** — Gibt eine Methode über Netron frei (Core);
Marker zum Umgehen der Authentifizierung (titan-auth); Worker-IPC-Marker (titan-pm).
Drei Decorators mit unterschiedlicher Wirkung — unterschieden anhand des Imports.

**Pillar** — Schicht auf oberster Ebene des Stacks: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Root-Provider für Prism-Komponenten;
richtet MUI-Theme, Snackbar usw. ein.

## Q {#q}

**Query cache** — Der React-fähige Cache von netron-react auf Basis von
QueryCache. Treibt `useQuery` / `useMutation` an.

## R {#r}

**RBAC** — Role-Based Access Control (rollenbasierte Zugriffskontrolle). Drei integrierte Rollen:
viewer, operator, admin.

**Reconciler** — Schleife des Infrastructure-Subsystems: deklarierte
Services vs. tatsächliche Container; erstellen / neu erstellen / neu starten /
entfernen.

**RLS** — Row-Level Security. Postgres-Funktion; das Kysera-Plugin
von `titan-database` erzwingt Mandantenisolation auf SQL-Ebene.

**Route** — Bei RPC: nichts (Services besitzen Methoden, keine URLs).
In der Webapp: react-router-dom-Pfad.

## S {#s}

**Sandbox** — Isolierter DI-Scope pro Kontext. Wird für die
mandantenfähige Request-Verarbeitung verwendet.

**Schema-aware form** — Prisms `<SchemaProvider>` + `<Field>`-Muster.
Das Schema steuert Eingabetyp, Pflichtfelder und Einschränkungen.

**Service** — Klasse mit `@Service('name@version')`. Stellt
`@Public()`-Methoden über Netron bereit.

**Service descriptor** — Runtime-Metadaten über einen Service:
Name, Version, Methoden, Schemas. Wird von
`getServiceDescriptor` zurückgegeben.

**Session** — Benutzer-Auth-Session. In Titan-Apps, die `@omnitron-dev/titan-auth/preset/shared-session` verwenden,
werden Session-IDs in Redis unter `omni:session:{sid}` gespeichert und lassen sich durch Löschen
sofort widerrufen; menschliche Sessions in der Omnitron Console bzw. im Daemon werden in
PostgreSQL (`omnitron_sessions`) gespeichert.

**Stack** — Benannte Umgebung in einem Projekt (dev / staging /
prod). Jede Umgebung kann eigene Infrastruktur-Overrides haben.

**Stale-while-revalidate** — Cache-Strategie: veraltete Daten ausliefern und
im Hintergrund aktualisieren. Die gleichnamigen Optionen in `titan-cache` sind deklariert, werden aber
von der aktuellen Implementierung nicht ausgewertet.

## T {#t}

**TTL** — Time-to-Live. Wird für Cache-Einträge, Session-Datensätze
und Discovery-Heartbeats verwendet.

**`titan-X`** — Separat installierbares offizielles Workspace-Paket (z. B.
`titan-auth`, `titan-cache`).

**Topology** — Prozessspezifische Deklaration von `expose` /
`access` zur Steuerung des prozessübergreifenden Service-Mesh.

**Transport** — Übertragungsprotokoll (Wire-Format). Netron unterstützt vier: HTTP, WS, TCP,
Unix.

**Tutorial** — Die 6-schrittige Einführung.
→ [Tutorial](../tutorial)

## U {#u}

**Unix-Socket** — Lokaler IPC-Mechanismus. Die standardmäßige
Management-Ebene des Omnitron-Daemons (`~/.omnitron/daemon.sock`).

**Uptime-Leiste** — 90-Tage-Visualisierung in Grün/Gelb/Rot pro Node
in der Webanwendung.

## V {#v}

**`@Validate({ input: schema })`** — Methoden-Decorator, der
Zod-Validierungsmetadaten anhängt, die von `ValidationMiddleware` verarbeitet
werden (löst `ValidationError` aus `@omnitron-dev/titan/validation` aus).
Die automatische Netron-Wire-Validierung nutzt klassenweites `@Contract(...)`
und löst `TitanError` (`ErrorCode.INVALID_ARGUMENT`) aus.

**Viewer** — Niedrigste RBAC-Rolle. Nur Lesezugriff: Auflisten /
Inspizieren / Status / Metriken / Health / Logs.

## W {#w}

**WAL** — Write-Ahead Log. Wird von `titan-telemetry-relay` zur
dauerhaften Pufferung verwendet.

**Worker-Pool** — Prozessgruppe mit mehreren Instanzen und
P2C-Load-Balancing; verwaltet von `titan-pm`.

## Z {#z}

**Zod** — Schema-Bibliothek. Wird durchgängig für Validierung,
Konfiguration und Contract-Typen verwendet. Re-exportiert aus
`@omnitron-dev/titan/validation`.

**Zero Codegen** — Das charakteristische Merkmal des Stacks: kein
generierter Code zwischen Server und Client; der TypeScript-Compiler
ist die einzige verbindliche Quelle.

## Siehe auch {#see-also}

- [Paketreferenz](./packages.md) — jedes npm-Paket
- [Architektur](../foundations/architecture.md) — was wohin passt
- [Vergleich](../comparison.md) — Begriffe im Kontext von Alternativen
