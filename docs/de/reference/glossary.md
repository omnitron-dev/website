---
sidebar_position: 2
id: "de/reference/glossary"
slug: "/de/docs/reference/glossary"
title: "Glossar"
description: "Jeder im gesamten Stack verwendete Begriff, mit Querverweisen."
locale: "de"
canonicalId: "reference/glossary"
canonicalSha256: "a5fc44c09cb1c7a7"
---

# Glossar {#glossary}

Im gesamten Stack verwendete Begriffe. Mit Querverweisen; klicken Sie sich
zur jeweiligen Detailseite durch.

## A {#a}

**Application** — Das zentrale Titan-Objekt, das mit
`Application.create(module, options)` erstellt wird. Besitzt den DI-Container,
die Netron-Transports und Lifecycle-Hooks.
→ [Application](../titan/application)

**`@Auth(opts)`** — Methodendekorator aus `@omnitron-dev/titan/decorators`,
der einen Netron-RPC-Aufruf anhand von Rolle/Berechtigung/Policy absichert.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` stellt separate
`@RequireAuth`- / `@RequireRole`-Dekoratoren bereit.)
→ [Netron-Authentifizierung](../titan/netron/authentication.md)

**`AuthenticationClient`** — Browserseitiger Auth-State-Manager
(aus `@omnitron-dev/netron-browser`): speichert Tokens,
aktualisiert sie automatisch und synchronisiert sie über Tabs hinweg.
→ [netron-browser Auth](../frontend/netron/auth.md)

**Autoscaler** — Der integrierte Worker-Pool-Scaler von `titan-pm`.
Passt `instances` basierend auf CPU / Queue-Tiefe / Arbeitsspeicher an.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Exponentielle Verzögerung zwischen Wiederholungsversuchen.
`computeBackoff()` ist die gemeinsame Primitive.

**`BackendPool`** — Zugrundeliegender Connection-Pool-Manager, der von
`MultiBackendClient` (`createMultiBackendClient`) für die Lazy-Initialisierung von Backends,
Health-/Draining-Status und Lifecycle verwendet wird (`MultiBackendClient`
routet Aufrufe über `ServiceRouter` anhand von Service-Namensmustern an Netron-Server).
→ [Multi-Backend](../frontend/netron/multi-backend.md)

**Block** — High-Level-Composite in Prism — `AuthBlock` (`AuthBlock.Login`,
`AuthBlock.Register` usw.), `<DashboardBlock>`, `<DataGridBlock>`.
→ [Prism-Blocks](../frontend/prism/blocks.md)

**Bootstrap** — Der Einstiegspunkt pro App, der
`defineSystem({...})` exportiert. Der Orchestrator importiert ihn, um die
Prozesstopologie einer App zu ermitteln.
→ [Konfiguration](../omnitron/configuration.md)

## C {#c}

**Cache-Key** — `[service, method, args]` für `useQuery`.
Argumente werden per Deep-Equal verglichen.

**`@Cacheable`** — Speichert den Rückgabewert einer Methode per Memoisierung in `titan-cache`.

**`cuid`** — Kollisionsresistenter, URL-sicherer ID-Generator.
→ [cuid](../utilities/cuid.md)

**Circuit Breaker** — Löst nach N aufeinanderfolgenden Fehlern aus;
schlägt während der Abkühlphase sofort fehl (Fail-Fast). Öffnet sich anschließend halb (Half-Open) für eine einzelne Probe.
→ [Browser-Client / Fluent-HTTP-Schnittstelle](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic-Modus** — Legacy-Startmodus pro App (`mode: 'classic'`, `entry.script`),
der ein einzelnes eigenständiges Skript ohne `bootstrap` / `defineSystem()` per Fork startet.
Vergleichen Sie dies mit dem **Bootstrap-Modus** (`mode: 'bootstrap'`, `entry.bootstrap`), der
`defineSystem()` lädt und einzelne Prozesse sowie gepoolte Worker überwacht.

**Cluster** — Verbund von Omnitron-Daemons mit Leader Election +
Zustandsreplikation. Unterscheidet sich von einer **Fleet** (keine Wahl).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — JWT-Claim, der ein kurzlebiges Access-Token über HMAC an
die ID eines langlebigen Refresh-Tokens bindet. Macht das Access-Token
sofort ungültig, sobald die Refresh-Kette rotiert.

**Codegen** — Übersetzungsschritt zwischen Server und Client (z. B.
OpenAPI → TS, Protobuf → TS). Dieser Stack verwendet **keinerlei** Codegen.

**Container** — Die DI-Registry; löst Provider auf und cached sie.
Basiert auf der Nexus-Primitive.

**Container-Identitätsprüfung** — Schutzmechanismus beim Start, der sicherstellt,
dass die von den Modulen einer App importierte `Container`-Klasse physisch
dieselbe Klasse ist wie die des Daemons. Unterschiedliche Versionen führen zu einem
expliziten Fehler statt zu einem rätselhaften Fehlverhalten.

**Contextual Injection** — Dasselbe DI-Token, aber unterschiedliche Provider,
die je nach Request-Kontext ausgewählt werden (Multi-Tenant, Multi-Environment).

**Contract** — Das TypeScript-Service-Interface. Der Vertrag
zwischen Server und Client.

## D {#d}

**Daemon** — Der langlebige Supervisor-Prozess von Omnitron.
Läuft dauerhaft; alles andere (CLI, Webapp) ist transient.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — TypeScript-Metadaten-Syntax. `@Service`,
`@Public`, `@Inject` usw. Steuert die DI- + Netron-Grammatik.
→ [Decorator-Katalog](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Funktion in `omnitron.config.ts`,
die das Ecosystem deklariert (Apps, Stacks, Infrastruktur,
Supervision).

**`defineSystem(definition)`** — Funktion in der jeweiligen `bootstrap.ts` einer App,
die die Prozesstopologie (`IProcessEntry[]`) deklariert.

**DI** — Dependency Injection. Der Container löst Abhängigkeiten auf,
die über den Konstruktor oder `@Inject(token)` deklariert sind.

**Discovery** — Service-Discovery-Primitive (`titan-discovery`).
Redis-gestützte Registry mit Heartbeats; Multi-Pod-fähig.

**DLQ** — Dead-Letter-Queue. Fehlgeschlagene Benachrichtigungen landen hier zur
manuellen Prüfung.

**DTO** — Data Transfer Object. Eine typisierte Struktur, die von einer
RPC-Methode zurückgegeben wird.

## E {#e}

**Ecosystem** — Projektkonfiguration auf oberster Ebene (`omnitron.config.ts`).
Listet Apps, Stacks, Supervision und Infrastruktur auf.

**Edge** — Runtimes, die für kurzlebige Anfragen in Benutzernähe ausgelegt sind
(Cloudflare Workers, Deno Deploy). Wird vom Omnitron-Daemon nicht unterstützt
(nur Node).

**Event-Bus** — Serviceübergreifende Ereignisverteilung. `titan-events`
liefert einen In-Process-Bus; `titan-notifications` ergänzt eine prozessübergreifende,
dauerhafte Zustellung.

## F {#f}

**Fan-out-Architektur** — Produktionsarchitektur: eine Identity-App
+ N spezialisierte Apps, die sich JWT + Redis-Session-Registry teilen.

**`<Field>`** — Prisms an RHF gebundener Formularfeld-Namespace (`Field.Text`,
`Field.Select`, …), kombiniert mit `zodResolver` und optionalen lokalisierten
Validierungs-Buildern von `<SchemaProvider>`.

**Fleet** — Verzeichnis entfernter Daemons, die über einen Alias adressiert werden.
Getrennt vom **Cluster** (das zusätzlich eine Leader Election enthält).

**`forFeature(...)`** — Modul-Factory, die nach `forRoot` zusätzliche
Feature-spezifische Konfigurationen (Repositories, Indikatoren, benannte Clients)
hinzufügt.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Modul-Factory auf oberster Ebene. Synchrone vs. asynchrone Konfiguration.

**`forWorker(...)`** — Spezifische Factory von `titan-notifications` für
den Worker-Pod (im Gegensatz zum Producer-Pod).

## G {#g}

**Gateway** — Mit Omnitron gebündelter OpenResty/Lua-Reverse-Proxy.
Wird pro Stack bereitgestellt; unterstützt den Lua-Wartungsmodus.

**Glossar** — Diese Seite.

## H {#h}

**Health Probe** — Live-/Ready-Prüfung, die den Status des Service
zurückgibt. Basierend auf `titan-health`-Indikatoren.

**Hook** — Lifecycle-Callback (`beforeStart`, `afterStart`,
`onHealthCheck` usw.), der auf `IAppDefinition` /
`IProcessEntry` deklariert wird.

## I {#i}

**Infrastructure-Subsystem** — Omnitrons deklarativer
Provisioner für Postgres / Redis / S3 / benutzerdefinierte Container.
→ [Infrastruktur](../omnitron/infrastructure.md)

**`@Inject(token)`** — DI-Dekorator, der einen Parameter oder
eine Eigenschaft für die Token-basierte Auflösung markiert.

**`@Injectable()`** — Klassen-Dekorator, der eine Klasse als
DI-instanziierbar markiert.

**`IProcessEntry`** — Prozessspezifikation in `defineSystem`.
Wird zu genau einem Fork (oder N bei `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Öffentliche Schlüssel zur Verifizierung von RS256-JWTs;
Rotation über URL.

**JWT** — JSON Web Token. Das Standard-Authentifizierungs-Credential.

## K {#k}

**Kb** — Knowledge-Base-Framework, das `omnitron kb mcp` antreibt.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + Plugins, die in `titan-database` enthalten sind —
RLS, Soft-Delete, Zeitstempel, Audit.

## L {#l}

**L1- / L2-Cache** — Zweistufiger Cache: L1 In-Process (LRU/LFU),
L2 in Redis (dauerhaft).

**Leader Election** — PostgreSQL-Lease-basierte Koordination für den Cluster-Modus
(`discovery: 'postgres'`, `leaseTtlMs` standardmäßig 15 s, `heartbeatInterval`
standardmäßig 2 s).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` auf Providern; `onStart`/`onStop` auf `@Module`-Klassen und `Application`-Hooks).

**Logger** — Strukturierter Logger auf Basis von pino; integriertes Modul.

**Lua-Wartungsflag** — Schalter auf Gateway-Ebene in Redis; umschalten,
um ohne Neustart den Status 503 mit einer Wartungsseite zurückzugeben.

**Lumen** — Dokumenten-Compiler- und Publikationssystem (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Lumen-Übersicht](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Standard für KI-Agenten zum
Erkennen und Aufrufen von Tools. Der MCP-Server von Omnitron stellt 62 typisierte Tools bereit
(51 Daemon-Tools + 11 KB-Tools).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Binäres Serialisierungsformat. Netrons Standard-Wire-Format;
erhält Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Erweiterbarer Hook pro Aufruf. Drei Phasen:
Pre-Request / Post-Response / Error.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Eine Kompositionseinheit. Klasse mit `@Module({...})`.
Deklariert Provider + Imports + Exports.

**Module-Worker-Modus** — Startmodus pro App, bei dem jeder
`IProcessEntry` ein separater Fork ist, der nur die Moduldatei
dieses Prozesses importiert. Vergleichen Sie dies mit dem **Classic-Modus**.

## N {#n}

**Nexus** — Der eigene DI-Container, den Titan verwendet. Basiert auf
Klassen-Tokens; unterstützt Contextual Injection.

**Netron** — Die RPC-Ebene von Titan. Derselbe `@Service` über vier
Transports. → [Netron](../titan/netron)

**Node** — Entweder ein Node.js-Prozess ODER ein Fleet-Node (Rechner).
Durch den Kontext eindeutig unterscheidbar.

**`NodeInfo`** — Metadaten pro Node in Discovery: ID, Adresse,
Services, Zeitstempel.

## O {#o}

**`OmnitronDaemon`** — Der primäre RPC-Service des Daemons.
32 Methoden: start/stop/restart/scale/inspect/watch usw.
→ [Services-Referenz](../omnitron/services-reference.md)

**Operator** — Mensch / Agent, der die Plattform über CLI /
Console / MCP steuert. Außerdem: mittlere RBAC-Rolle
(`viewer < operator < admin`).

**Orchestrator** — Subsystem innerhalb des Daemons, das den Start
pro App übernimmt (Bootstrap-Loader, TS-Compiler, File-Watcher,
Dependency-Resolver, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Power-of-Two-Choices-Load-Balancing. Zwei zufällige
Worker auswählen; an den weniger ausgelasteten verteilen. Nahezu optimale Lastverteilung.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Lifecycle-Dekoratoren
auf Methoden.

**`@Process()`** — Markiert eine Klasse als Worker-Prozess von
`titan-pm`.

**`@Public()`** — Stellt eine Methode über Netron bereit (Core);
Marker zur Umgehung der Authentifizierung (titan-auth); Worker-IPC-Marker (titan-pm).
Drei Dekoratoren mit unterschiedlichen Auswirkungen — unterschieden durch den Import.

**Pillar** — Ebene auf höchster Stufe des Stacks: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Root-Provider für Prism-Komponenten;
richtet MUI-Theme, Snackbar usw. ein.

## Q {#q}

**Query-Cache** — React-bewusster Cache von netron-react auf Basis von
QueryCache. Treibt `useQuery` / `useMutation` an.

## R {#r}

**RBAC** — Role-Based Access Control. Drei integrierte Rollen:
viewer, operator, admin.

**Reconciler** — Die Schleife des Infrastructure-Subsystems: deklarierte
Services vs. tatsächliche Container; erstellen / neu erstellen / neu starten /
entfernen.

**RLS** — Row-Level Security. Postgres-Funktion; das Kysera-Plugin von
`titan-database` erzwingt Mandantenisolation auf SQL-Ebene.

**Route** — Bei RPC: nichts (Services besitzen Methoden, keine URLs).
In der Webapp: ein react-router-dom-Pfad.

## S {#s}

**Sandbox** — Isolierter DI-Scope pro Kontext. Wird für
die Multi-Tenant-Request-Verarbeitung verwendet.

**Schema-aware Form** — Prisms Muster aus `<SchemaProvider>` + `<Field>`.
Das Schema bestimmt Eingabetyp, Pflichtfelder und Einschränkungen.

**Service** — Klasse mit `@Service('name@version')`. Stellt
`@Public()`-Methoden über Netron bereit.

**Service-Descriptor** — Runtime-Metadaten über einen Service:
Name, Version, Methoden, Schemas. Wird von
`getServiceDescriptor` zurückgegeben.

**Session** — Benutzer-Auth-Sitzung. In Titan-Apps, die `@omnitron-dev/titan-auth/preset/shared-session` verwenden,
werden Session-IDs in Redis unter `omni:session:{sid}` mit sofortigem
Widerruf durch Löschen gespeichert; menschliche Sitzungen von Omnitron Console/Daemon werden in
PostgreSQL (`omnitron_sessions`) gespeichert.

**Stack** — Benannte Umgebung in einem Projekt (dev / staging /
prod). Jede kann eigene Infrastruktur-Overrides haben.

**Stale-while-revalidate** — Cache-Strategie: veraltete Daten ausliefern und
im Hintergrund aktualisieren. Die gleichnamigen Optionen in `titan-cache` sind deklariert, werden aber
von der aktuellen Implementierung nicht ausgewertet.

## T {#t}

**TTL** — Time-to-live. Wird für Cache-Einträge, Session-Datensätze
und Discovery-Heartbeats verwendet.

**`titan-X`** — Separat installierbares offizielles Workspace-Paket (z. B.
`titan-auth`, `titan-cache`).

**Topologie** — Deklaration pro Prozess von `expose` /
`access` zur Steuerung des prozessübergreifenden Service-Mesh.

**Transport** — Wire-Format. Netron unterstützt vier davon: HTTP, WS, TCP,
Unix.

**Tutorial** — Die 6-schrittige Anleitung.
→ [Tutorial](../tutorial)

## U {#u}

**Unix-Socket** — Lokaler IPC-Mechanismus. Die standardmäßige
Management-Plane des Omnitron-Daemons (`~/.omnitron/daemon.sock`).

**Uptime-Leiste** — 90-Tage-Visualisierung in Grün/Gelb/Rot pro Node
in der Webapp.

## V {#v}

**`@Validate({ input: schema })`** — Decorator, der vor dem
Methodenrumpf ein Zod-Schema ausführt. Ungültige Eingaben werfen `Errors.validation`.

**Viewer** — Niedrigste RBAC-Rolle. Nur Lesezugriff: Auflisten / Inspizieren /
Status / Metriken / Health / Logs.

## W {#w}

**WAL** — Write-Ahead-Log. Wird von `titan-telemetry-relay` für
dauerhafte Pufferung verwendet.

**Worker-Pool** — Prozessgruppe mit mehreren Instanzen und P2C-Load-Balancing;
verwaltet durch `titan-pm`.

## Z {#z}

**Zod** — Schema-Bibliothek. Wird durchgängig für Validierung,
Konfiguration und Contract-Typen verwendet. Re-exportiert aus
`@omnitron-dev/titan/validation`.

**Zero Codegen** — Das prägende Merkmal des Stacks: kein
generierter Code zwischen Server und Client; der TypeScript-Compiler
ist die alleinige Source of Truth.

## Siehe auch {#see-also}

- [Paketreferenz](./packages.md) — jedes npm-Paket
- [Architektur](../foundations/architecture.md) — was wohin passt
- [Vergleich](../comparison.md) — Begriffe im Kontext von Alternativen
