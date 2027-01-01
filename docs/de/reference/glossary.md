---
sidebar_position: 2
id: "de/reference/glossary"
slug: "/de/docs/reference/glossary"
title: "Glossar"
description: "Alle im gesamten Stack verwendeten Begriffe mit Querverweisen."
locale: "de"
canonicalId: "reference/glossary"
canonicalSha256: "1e1b60c60f53123b"
---

# Glossar {#glossary}

Begriffe, die im gesamten Stack verwendet werden. Mit Querverweisen; klicken Sie sich weiter zur vertiefenden Seite.

## A {#a}

**Application** — Das Wurzelobjekt von Titan, das durch `Application.create(module, options)` erstellt wird. Besitzt den DI-Container, die Netron-Transporte und die Lifecycle-Hooks.
→ [Application](../titan/application)

**`@Auth(opts)`** — Methoden-Decorator aus `@omnitron-dev/titan/decorators`, der einen Netron-RPC-Aufruf nach Rolle, Berechtigung oder Policy absichert. `@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` stellt separate `@RequireAuth`- / `@RequireRole`-Decorators bereit.)
→ [Netron-Authentifizierung](../titan/netron/authentication.md)

**`AuthenticationClient`** — Browser-seitiger Auth-State-Manager (aus `@omnitron-dev/netron-browser`): speichert Tokens, aktualisiert automatisch und synchronisiert über Tabs hinweg.
→ [netron-browser-Authentifizierung](../frontend/netron/auth.md)

**Autoscaler** — Der integrierte Worker-Pool-Scaler von `titan-pm`. Passt `instances` basierend auf CPU, Warteschlangentiefe und Arbeitsspeicher an.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Exponentielle Verzögerung zwischen Wiederholungsversuchen. `computeBackoff()` ist das gemeinsame Primitiv.

**`BackendPool`** — Multi-Backend-RPC-Client; leitet Aufrufe anhand von Servicenamen-Mustern an verschiedene Netron-Server weiter.
→ [Multi-Backend](../frontend/netron/multi-backend.md)

**Block** — High-Level-Prism-Composite — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`.
→ [Prism-Blöcke](../frontend/prism/blocks.md)

**Bootstrap** — Der Einstiegspunkt pro App, der `defineSystem({...})` exportiert. Der Orchestrator importiert ihn, um die Prozesstopologie einer App zu ermitteln.
→ [Konfiguration](../omnitron/configuration.md)

## C {#c}

**Cache-Schlüssel** — `[service, method, args]` für `useQuery`. Argumente werden per Deep-Equal verglichen.

**`@Cacheable`** — Speichert den Rückgabewert einer Methode per Memoization in `titan-cache`.

**`cuid`** — Kollisionsresistenter, URL-sicherer ID-Generator.
→ [cuid](../utilities/cuid.md)

**Circuit Breaker** — Löst nach N aufeinanderfolgenden Fehlern aus und schlägt während der Abklingzeit sofort fehl (Fail-Fast). Öffnet halb (Half-Open) mit einer einzelnen Probe.
→ [Browser-Client / Fluent-HTTP-Schnittstelle](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic-Modus** — Startmodus pro App, bei dem ein einzelner Fork den vollständigen Bootstrap End-to-End ausführt. Vergleiche mit **Module-Worker-Modus**.

**Cluster** — Gruppe von Omnitron-Daemons mit Leader Election und Statusreplikation. Unterscheidet sich von **Fleet** (keine Election).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — JWT-Claim, der ein kurzlebiges Access-Token per HMAC an die ID eines langlebigen Refresh-Tokens bindet. Macht das Access-Token sofort ungültig, wenn die Refresh-Kette rotiert.

**Codegen** — Übersetzungsschritt zwischen Server und Client (z. B. OpenAPI → TS, Protobuf → TS). Dieser Stack verwendet **keinerlei** Codegen.

**Container** — Die DI-Registry; löst Provider auf und cached sie. Basiert auf dem Nexus-Primitiv.

**Container-Identitätsprüfung** — Boot-Zeit-Guard, der sicherstellt, dass die von den Modulen einer App importierte `Container`-Klasse physisch dieselbe Klasse ist wie die des Daemons. Unterschiedliche Versionen führen zu einem expliziten Fehler statt zu einem rätselhaften Fehlverhalten.

**Contextual Injection** — Dasselbe DI-Token, jedoch unterschiedliche Provider je nach Request-Kontext ausgewählt (Multi-Tenant, Multi-Environment).

**Contract** — Das TypeScript-Service-Interface. Der Vertrag zwischen Server und Client.

## D {#d}

**Daemon** — Der langlebige Omnitron-Supervisor-Prozess. Läuft dauerhaft; alles andere (CLI, Webapp) ist transient.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — TypeScript-Metadaten-Syntax. `@Service`, `@Public`, `@Inject` usw. Steuert die DI- und Netron-Grammatik.
→ [Decorator-Katalog](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Funktion in `omnitron.config.ts`, die das Ecosystem deklariert (Apps, Stacks, Infrastruktur, Supervision).

**`defineSystem(definition)`** — Funktion in der jeweiligen `bootstrap.ts` einer App, die die Prozesstopologie (`IProcessEntry[]`) deklariert.

**DI** — Dependency Injection. Der Container löst Abhängigkeiten auf, die über den Konstruktor oder `@Inject(token)` deklariert wurden.

**Discovery** — Service-Discovery-Primitiv (`titan-discovery`). Redis-gestützte Registry mit Heartbeats; Multi-Pod-fähig.

**DLQ** — Dead-Letter Queue. Fehlgeschlagene Benachrichtigungen landen hier zur manuellen Prüfung.

**DTO** — Data Transfer Object. Eine typisierte Datenstruktur, die von einer RPC-Methode zurückgegeben wird.

## E {#e}

**Ecosystem** — Projektkonfiguration auf oberster Ebene (`omnitron.config.ts`). Listet Apps, Stacks, Supervision und Infrastruktur auf.

**Edge** — Runtimes, die für kurzlebige Anfragen nahe am Benutzer konzipiert sind (Cloudflare Workers, Deno Deploy). Vom Omnitron-Daemon nicht unterstützt (nur Node).

**Event-Bus** — Dienstübergreifende Event-Verteilung. `titan-events` liefert einen In-Process-Bus mit; `titan-notifications` ergänzt prozessübergreifende, dauerhafte Zustellung.

## F {#f}

**Fan-out-Architektur** — Produktionsarchitektur: eine Identity-App + N spezialisierte Apps, die sich JWT + Redis-Session-Registry teilen.

**`<Field>`** — Prisms an RHF gebundener Formularfeld-Namespace (`Field.Text`, `Field.Select`, …), kombiniert mit `zodResolver` und optionalen lokalisierten Validierungs-Buildern über `<SchemaProvider>`.

**Fleet** — Inventar entfernter Daemons, die per Alias adressiert werden. Getrennt von **Cluster** (was Leader Election hinzufügt).

**`forFeature(...)`** — Modulfactory, die zusätzliche Feature-spezifische Konfiguration (Repositories, Indikatoren, benannte Clients) nach `forRoot` hinzufügt.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** — Modulfactory auf oberster Ebene. Synchrone vs. asynchrone Konfiguration.

**`forWorker(...)`** — `titan-notifications`-spezifische Factory für den Worker-Pod (im Gegensatz zum Producer-Pod).

## G {#g}

**Gateway** — Mit Omnitron gebündelter OpenResty/Lua-Reverse-Proxy. Wird pro Stack provisioniert; unterstützt den Lua-Wartungsmodus.

**Glossar** — Diese Seite.

## H {#h}

**Health Probe** — Live-/Ready-Prüfung, die den Status des Service zurückgibt. Angetrieben durch `titan-health`-Indikatoren.

**Hook** — Lifecycle-Callback (`beforeStart`, `afterStart`, `onHealthCheck` usw.), der in `IAppDefinition` / `IProcessEntry` deklariert wird.

## I {#i}

**Infrastruktur-Subsystem** — Omnitrons deklarativer Provisioner für Postgres / Redis / S3 / benutzerdefinierte Container.
→ [Infrastruktur](../omnitron/infrastructure.md)

**`@Inject(token)`** — DI-Decorator, der einen Parameter oder eine Eigenschaft für die Token-basierte Auflösung markiert.

**`@Injectable()`** — Klassen-Decorator, der eine Klasse als über DI instanziierbar markiert.

**`IProcessEntry`** — Prozessspezifikation in `defineSystem`. Wird zu genau einem Fork (oder N, falls `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Öffentliche Schlüssel zur Verifizierung von RS256-JWTs; werden per URL rotiert.

**JWT** — JSON Web Token. Das Standard-Authentifizierungs-Credential.

## K {#k}

**Kb** — Knowledge-Base-Framework, das `omnitron kb mcp` antreibt.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + Plugins, die in `titan-database` enthalten sind — RLS, Soft-Delete, Zeitstempel, Audit.

## L {#l}

**L1-/L2-Cache** — Zweistufiger Cache: L1 im Prozess (LRU/LFU), L2 in Redis (dauerhaft).

**Leader Election** — PostgreSQL-Lease-basierte Koordination für den Cluster-Modus (`discovery: 'postgres'`, `leaseTtlMs` standardmäßig 15 s, `heartbeatInterval` standardmäßig 2 s).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` auf Providern; `onStart`/`onStop` auf `@Module`-Klassen und `Application`-Hooks).

**Logger** — Strukturierter Logger auf Pino-Basis; integriertes Modul.

**Lua-Wartungsflag** — Umschalter auf Gateway-Ebene in Redis; umschalten, um ohne Neustart den Status 503 mit Wartungsseite zurückzugeben.

**Lumen** — Dokument-Compiler und Publishing-System (`@omnitron-dev/lumen`, `lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Lumen-Übersicht](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Standard für KI-Agenten zum Entdecken und Aufrufen von Tools. Der MCP-Server von Omnitron stellt 62 typisierte Tools bereit (51 Daemon-Tools + 11 KB-Tools).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Binäres Serialisierungsformat. Das Standard-Wire-Format von Netron; erhält Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Erweiterbarer Hook pro Aufruf. Drei Phasen: Pre-Request / Post-Response / Error.
→ [Middleware](../frontend/netron/middleware.md)

**Modul** — Eine Kompositionseinheit. Klasse mit `@Module({...})`. Deklariert Provider + Imports + Exports.

**Module-Worker-Modus** — Startmodus pro App, bei dem jeder `IProcessEntry` ein eigener Fork ist, der nur die Moduldatei dieses Prozesses importiert. Vergleiche mit **Classic-Modus**.

## N {#n}

**Nexus** — Der benutzerdefinierte DI-Container, den Titan verwendet. Basiert auf Klassen-Tokens; unterstützt Contextual Injection.

**Netron** — Titans RPC-Ebene. Dasselbe `@Service` über vier Transporte. → [Netron](../titan/netron)

**Node** — Entweder ein Node.js-Prozess ODER ein Fleet-Node (Rechner). Durch den Kontext eindeutig unterscheidbar.

**`NodeInfo`** — Metadaten pro Node in Discovery: ID, Adresse, Services, Zeitstempel.

## O {#o}

**`OmnitronDaemon`** — Der primäre RPC-Service des Daemons. 32 Methoden: start/stop/restart/scale/inspect/watch usw.
→ [Service-Referenz](../omnitron/services-reference.md)

**Operator** — Mensch / Agent, der die Plattform über CLI / Console / MCP bedient. Außerdem: mittlere RBAC-Rolle (`viewer < operator < admin`).

**Orchestrator** — Subsystem im Daemon, das den Start pro App übernimmt (Bootstrap-Loader, TS-Compiler, File-Watcher, Dependency-Resolver, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Power-of-two-choices-Load-Balancing. Wählt 2 zufällige Worker aus; verteilt an den weniger ausgelasteten. Nahezu optimale Lastverteilung.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Lifecycle-Decorators für Methoden.

**`@Process()`** — Markiert eine Klasse als `titan-pm`-Worker-Prozess.

**`@Public()`** — Macht eine Methode über Netron verfügbar (Core); Auth-Bypass-Marker (titan-auth); Worker-IPC-Marker (titan-pm). Drei Decorators, unterschiedliche Auswirkungen — unterschieden durch den Import.

**Pillar** — Ebene auf oberster Stufe des Stacks: Titan, Netron, Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Wurzel-Provider für Prism-Komponenten; richtet MUI-Theme, Snackbar usw. ein.

## Q {#q}

**Query-Cache** — Der React-bewusste Cache von netron-react, der auf QueryCache aufbaut. Treibt `useQuery` / `useMutation` an.

## R {#r}

**RBAC** — Role-Based Access Control. Drei integrierte Rollen: viewer, operator, admin.

**Reconciler** — Schleife des Infrastruktur-Subsystems: deklarierte Services vs. tatsächliche Container; erstellen / neu erstellen / neu starten / entfernen.

**RLS** — Row-Level Security. Postgres-Funktion; das Kysera-Plugin von `titan-database` erzwingt Mandantenisolation auf SQL-Ebene.

**Route** — Bei RPC: nichts (Services besitzen Methoden, keine URLs). In der Webapp: react-router-dom-Pfad.

## S {#s}

**Sandbox** — Isolierter DI-Scope pro Kontext. Wird für die Mandanten-übergreifende Request-Verarbeitung (Multi-Tenant) verwendet.

**Schema-gesteuertes Formular** — Prisms `<SchemaProvider>` + `<Field>`-Muster. Das Schema steuert Eingabetyp, Pflichtfelder und Einschränkungen.

**Service** — Klasse mit `@Service('name@version')`. Stellt `@Public()`-Methoden über Netron bereit.

**Service-Deskriptor** — Runtime-Metadaten über einen Service: Name, Version, Methoden, Schemas. Wird von `getServiceDescriptor` zurückgegeben.

**Session** — Benutzer-Auth-Session. ID wird in Redis unter `omni:session:{sid}` gespeichert; sofortiger Widerruf durch Löschen.

**Stack** — Benannte Umgebung in einem Projekt (dev / staging / prod). Jede kann eigene Infrastruktur-Overrides haben.

**Stale-while-revalidate** — Cache-Strategie: veraltete Daten ausliefern und im Hintergrund aktualisieren. Die gleichnamigen Optionen von `titan-cache` sind deklariert, werden aber von der aktuellen Implementierung nicht ausgewertet.

## T {#t}

**TTL** — Time-to-live. Verwendet für Cache-Einträge, Session-Datensätze und Discovery-Heartbeats.

**`titan-X`** — Separat installierbares offizielles Workspace-Paket (z. B. `titan-auth`, `titan-cache`).

**Topologie** — Prozessspezifische Deklaration von `expose` / `access`, die das prozessübergreifende Service-Mesh steuert.

**Transport** — Wire-Format. Netron spricht vier: HTTP, WS, TCP, Unix.

**Tutorial** — Die 6-stufige Einführung.
→ [Tutorial](../tutorial)

## U {#u}

**Unix-Socket** — Lokaler IPC-Mechanismus. Die standardmäßige Management-Ebene des Omnitron-Daemons (`~/.omnitron/daemon.sock`).

**Uptime-Balken** — 90-Tage-Visualisierung in Grün/Gelb/Rot pro Node in der Webapp.

## V {#v}

**`@Validate({ input: schema })`** — Decorator, der ein Zod-Schema vor dem Methodenrumpf ausführt. Ungültige Eingaben werfen `Errors.validation`.

**Viewer** — Niedrigste RBAC-Rolle. Nur Lesezugriff: list / inspect / status / metrics / health / logs.

## W {#w}

**WAL** — Write-Ahead Log. Wird von `titan-telemetry-relay` für
dauerhafte Pufferung verwendet.

**Worker-Pool** — Prozessgruppe mit mehreren Instanzen und
P2C-Load-Balancing; verwaltet von `titan-pm`.

## Z {#z}

**Zod** — Schema-Bibliothek. Wird durchgängig für Validierung,
Konfiguration und Contract-Typen verwendet. Re-exportiert aus
`@omnitron-dev/titan/validation`.

**Zero Codegen** — Das charakteristische Merkmal des Stacks: kein
generierter Code zwischen Server und Client; der TypeScript-Compiler
ist die einzige maßgebliche Quelle.

## Siehe auch {#see-also}

- [Paketreferenz](./packages.md) — jedes npm-Paket
- [Architektur](../foundations/architecture.md) — was wohin gehört
- [Vergleich](../comparison.md) — Begriffe im Kontext von Alternativen
