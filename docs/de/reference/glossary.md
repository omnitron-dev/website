---
sidebar_position: 2
id: "de/reference/glossary"
slug: "/de/docs/reference/glossary"
title: "Glossar"
description: "Alle im gesamten Stack verwendeten Begriffe mit Querverweisen."
locale: "de"
canonicalId: "reference/glossary"
canonicalSha256: "76d4ebdefb9ebd66"
---

# Glossar {#glossary}

Im gesamten Stack verwendete Begriffe. Mit Querverweisen versehen; klicken Sie
weiter zur jeweiligen Detailseite.

## A {#a}

**Application** — Das zentrale Titan-Wurzelobjekt, das über
`Application.create(module, options)` erstellt wird. Es verwaltet den
DI-Container, die Netron-Transports und die Lifecycle-Hooks.
→ [Application](../titan/application)

**`@Auth(opts)`** — Methodendekorator aus `@omnitron-dev/titan/decorators`,
der einen Netron-RPC-Aufruf anhand von Rolle, Berechtigung oder Policy absichert.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` stellt separate
`@RequireAuth`- / `@RequireRole`-Dekoratoren bereit.)
→ [Netron-Authentifizierung](../titan/netron/authentication.md)

**`AuthenticationClient`** — Browserseitiger Manager für den
Authentifizierungsstatus (aus `@omnitron-dev/netron-browser`): speichert Tokens,
erneuert sie automatisch und synchronisiert sie über Browser-Tabs hinweg.
→ [netron-browser-Authentifizierung](../frontend/netron/auth.md)

**Autoscaler** — Der integrierte Worker-Pool-Skalierer von `titan-pm`.
Passt `instances` basierend auf CPU-Auslastung, Warteschlangentiefe oder
Arbeitsspeicher an.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Exponentielle Verzögerung zwischen Wiederholungsversuchen.
`computeBackoff()` ist die gemeinsam genutzte Basisfunktion.

**`BackendPool`** — Multi-Backend-RPC-Client; leitet Aufrufe anhand von
Servicenamens-Mustern an verschiedene Netron-Server weiter.
→ [Multi-Backend](../frontend/netron/multi-backend.md)

**Block** — Übergeordnete Prism-Komposition — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Prism-Blöcke](../frontend/prism/blocks.md)

**Bootstrap** — Der Einstiegspunkt pro App, der
`defineSystem({...})` exportiert. Der Orchestrator importiert ihn, um die
Prozesstopologie einer App zu ermitteln.
→ [Konfiguration](../omnitron/configuration.md)

## C {#c}

**Cache-Key** — `[service, method, args]` für `useQuery`.
Argumente werden per Deep-Equal verglichen.

**`@Cacheable`** — Speichert den Rückgabewert einer Methode per Memoisation in
`titan-cache`.

**`cuid`** — Kollisionsresistenter, URL-sicherer ID-Generator.
→ [cuid](../utilities/cuid.md)

**Circuit Breaker** — Löst nach N aufeinanderfolgenden Fehlern aus und schlägt
während der Abklingphase sofort fehl (Fail-Fast). Öffnet sich anschließend halb
mit einem Probe-Aufruf.
→ [Browser-Client / Fluent HTTP-Schnittstelle](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic-Modus** — Startmodus pro App, bei dem ein einzelner Fork den
vollständigen Bootstrap durchgängig ausführt. Vergleiche mit
**Module-Worker-Modus**.

**Cluster** — Verbund von Omnitron-Daemons mit Leader Election und
Zustandsreplikation. Unterscheidet sich von einer **Fleet** (keine Wahl).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — JWT-Claim, der ein kurzlebiges Access-Token per HMAC an eine
langlebige Refresh-Token-ID bindet. Macht das Access-Token sofort ungültig, wenn
die Refresh-Kette rotiert.

**Codegen** — Übersetzungsschritt zwischen Server und Client (z. B.
OpenAPI → TS, protobuf → TS). Dieser Stack kommt komplett **ohne** Codegen aus.

**Container** — Die DI-Registry; löst Provider auf und cached sie.
Basiert auf dem Nexus-Grundbaustein.

**Container-Identitätsprüfung** — Prüfung beim Start, die sicherstellt, dass die
von den Modulen einer App importierte `Container`-Klasse physisch dieselbe
Klasse wie die des Daemons ist. Abweichende Versionen führen zu einem
eindeutigen Fehler statt zu schwer nachvollziehbaren Ausfällen.

**Kontextuelle Injection** — Dasselbe DI-Token, jedoch je nach Request-Kontext
unterschiedliche ausgewählte Provider (Multi-Tenant, Multi-Environment).

**Contract** — Das TypeScript-Service-Interface. Der Vertrag zwischen Server
und Client.

## D {#d}

**Daemon** — Der langlebige Omnitron-Supervisor-Prozess.
Läuft dauerhaft; alles andere (CLI, Webapp) ist transient.
→ [Daemon](../omnitron/daemon.md)

**Dekorator** — TypeScript-Metadaten-Syntax (`@Service`,
`@Public`, `@Inject` usw.). Steuert die DI- und Netron-Grammatik.
→ [Dekoratoren-Katalog](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Funktion in `omnitron.config.ts`,
die das Ökosystem deklariert (Apps, Stacks, Infrastruktur, Supervision).

**`defineSystem(definition)`** — Funktion in der jeweiligen `bootstrap.ts` pro
App, welche die Prozesstopologie (`IProcessEntry[]`) deklariert.

**DI** — Dependency Injection. Der Container löst Abhängigkeiten auf,
die über den Konstruktor oder `@Inject(token)` deklariert sind.

**Discovery** — Primitive für Service Discovery (`titan-discovery`).
Redis-gestützte Registry mit Heartbeats; unterstützt Multi-Pod-Setups.

**DLQ** — Dead-Letter-Queue. Fehlgeschlagene Benachrichtigungen landen hier zur
manuellen Prüfung.

**DTO** — Data Transfer Object. Eine typisierte Datenstruktur, die von einer
RPC-Methode zurückgegeben wird.

## E {#e}

**Ökosystem** — Projektkonfiguration auf oberster Ebene (`omnitron.config.ts`).
Führt Apps, Stacks, Supervision und Infrastruktur auf.

**Edge** — Runtimes, die für kurzlebige Anfragen nahe am Benutzer konzipiert
sind (Cloudflare Workers, Deno Deploy). Vom Omnitron-Daemon nicht unterstützt
(ausschließlich Node).

**Event-Bus** — Dienstübergreifende Event-Verteilung. `titan-events`
liefert einen In-Process-Bus mit; `titan-notifications` ergänzt eine
prozessübergreifende, dauerhafte Zustellung.

## F {#f}

**Fan-out-Architektur** — Produktionsarchitektur: eine Identity-App + N
spezialisierte Apps, die sich JWT und eine Redis-Session-Registry teilen.

**`<Field>`** — Prisms an React Hook Form (RHF) gebundener Formularfeld-Namespace
(`Field.Text`, `Field.Select`, …), kombiniert mit `zodResolver` und optionalen
lokalisierten Validierungs-Buildern über `<SchemaProvider>`.

**Fleet** — Verzeichnis entfernter Daemons, die über Aliase angesprochen werden.
Getrennt vom **Cluster** (der zusätzlich Leader Election bietet).

**`forFeature(...)`** — Modulfabrik, die nach `forRoot` zusätzliche
featurebezogene Konfigurationen (Repositories, Indikatoren, benannte Clients)
hinzufügt.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Modulfabrik auf oberster Ebene. Synchrone vs. asynchrone Konfiguration.

**`forWorker(...)`** — `titan-notifications`-spezifische Fabrik für den
Worker-Pod (im Gegensatz zum Producer-Pod).

## G {#g}

**Gateway** — OpenResty/Lua-Reverse-Proxy, der mit Omnitron gebündelt ist.
Wird pro Stack bereitgestellt und unterstützt einen Lua-Wartungsmodus.

**Glossar** — Diese Seite.

## H {#h}

**Health-Probe** — Live-/Ready-Prüfung, die den Status des Dienstes zurückgibt.
Angetrieben durch Indikatoren von `titan-health`.

**Hook** — Lifecycle-Callback (`beforeStart`, `afterStart`,
`onHealthCheck` usw.), der auf `IAppDefinition` / `IProcessEntry` deklariert
wird.

## I {#i}

**Infrastruktur-Subsystem** — Omnitrons deklarativer Provisioner für Postgres /
Redis / S3 / benutzerdefinierte Container.
→ [Infrastruktur](../omnitron/infrastructure.md)

**`@Inject(token)`** — DI-Dekorator, der einen Parameter oder eine Eigenschaft
für eine tokenbasierte Auflösung markiert.

**`@Injectable()`** — Klassendekorator, der eine Klasse als über DI
instanziierbar markiert.

**`IProcessEntry`** — Prozessspezifikation in `defineSystem`.
Wird zu genau einem Fork (oder N, falls `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Öffentliche Schlüssel zur Verifizierung von
RS256-JWTs; Rotation erfolgt per URL.

**JWT** — JSON Web Token. Das standardmäßige Authentifizierungs-Credential.

## K {#k}

**Kb** — Wissensdatenbank-Framework hinter `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely samt Plugins, die in `titan-database` enthalten sind —
RLS, Soft-Delete, Zeitstempel, Audit.

## L {#l}

**L1- / L2-Cache** — Zweistufiger Cache: L1 in-process (LRU/LFU),
L2 in Redis (persistent).

**Leader Election** — Auf PostgreSQL-Leases basierende Koordination für den
Cluster-Modus (`discovery: 'postgres'`, `leaseTtlMs` standardmäßig 15 s,
`heartbeatInterval` standardmäßig 2 s).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` auf Providern; `onStart`/`onStop` auf `@Module`-Klassen und `Application`-Hooks).

**Logger** — Strukturierter Logger auf Basis von pino; integriertes Modul.

**Lua-Wartungsflag** — Schalter auf Gateway-Ebene in Redis; beim Umlegen wird
ohne Neustart ein 503-Status samt Wartungsseite zurückgegeben.

**Lumen** — Dokumenten-Compiler und Publikationssystem (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Lumen-Übersicht](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Standard für KI-Agenten zum Entdecken und
Aufrufen von Tools. Der MCP-Server von Omnitron stellt 60 typisierte Tools
bereit (49 Daemon-Tools + 11 KB-Tools).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Binäres Serialisierungsformat. Standard-Übertragungsformat von
Netron; behält Date / Map / Set / BigInt / Error bei.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Erweiterbarer Hook pro Aufruf. Drei Phasen:
Pre-Request / Post-Response / Error.
→ [Middleware](../frontend/netron/middleware.md)

**Modul** — Eine Kompositionseinheit. Klasse mit `@Module({...})`.
Deklariert Provider, Imports und Exports.

**Module-Worker-Modus** — Startmodus pro App, bei dem jeder
`IProcessEntry` ein separater Fork ist, der ausschließlich die Moduldatei
dieses Prozesses importiert. Vergleiche mit **Classic-Modus**.

## N {#n}

**Nexus** — Der eigene DI-Container, den Titan verwendet. Basiert auf
Klassen-Tokens und unterstützt kontextuelle Injection.

**Netron** — Die RPC-Schicht von Titan. Derselbe `@Service` über vier
Transports. → [Netron](../titan/netron)

**Node** — Entweder ein Node.js-Prozess ODER ein Fleet-Node (Host-Maschine).
Die Bedeutung ergibt sich aus dem Kontext.

**`NodeInfo`** — Metadaten pro Node in Discovery: ID, Adresse,
Services, Zeitstempel.

## O {#o}

**`OmnitronDaemon`** — Der primäre RPC-Service des Daemons.
32 Methoden: start/stop/restart/scale/inspect/watch usw.
→ [Service-Referenz](../omnitron/services-reference.md)

**Operator** — Mensch oder Agent, der die Plattform über CLI, Console oder MCP
steuert. Außerdem: mittlere RBAC-Rolle (`viewer < operator < admin`).

**Orchestrator** — Subsystem innerhalb des Daemons, das den Start einzelner
Apps übernimmt (Bootstrap-Loader, TS-Compiler, File-Watcher,
Dependency-Resolver, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Power-of-Two-Choices-Load-Balancing. Wählt 2 zufällige Worker aus und
leitet an den weniger ausgelasteten weiter. Nahezu optimale Lastverteilung.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Lifecycle-Dekoratoren
auf Methoden.

**`@Process()`** — Markiert eine Klasse als `titan-pm`-Worker-Prozess.

**`@Public()`** — Gibt eine Methode über Netron frei (Core);
Marker zur Umgehung der Authentifizierung (titan-auth); Marker für Worker-IPC
(titan-pm). Drei Dekoratoren mit unterschiedlicher Wirkung — unterschieden
anhand des Imports.

**Pillar** — Oberste Schicht des Stacks: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Wurzel-Provider für Prism-Komponenten;
richtet MUI-Theme, Snackbar usw. ein.

## Q {#q}

**Query-Cache** — Der React-fähige Cache von netron-react auf Basis von
QueryCache. Bildet die Grundlage für `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Role-Based Access Control (rollenbasierte Zugriffskontrolle). Drei
integrierte Rollen: viewer, operator, admin.

**Reconciler** — Regelschleife des Infrastruktur-Subsystems: Abgleich zwischen
deklarierten Services und tatsächlichen Containern; erstellen, neu erstellen,
neu starten oder entfernen.

**RLS** — Row-Level Security. Postgres-Funktion; das Kysera-Plugin von
`titan-database` erzwingt Mandantenisolation auf der SQL-Ebene.

**Route** — Bei RPC: nicht vorhanden (Services besitzen Methoden, keine URLs).
In der Webapp: react-router-dom-Pfad.

## S {#s}

**Sandbox** — Isolierter DI-Scope pro Kontext. Wird für die Mandanten-getrennte
Verarbeitung von Requests verwendet.

**Schema-aware Form** — Prisms Muster aus `<SchemaProvider>` + `<Field>`.
Das Schema steuert Eingabetyp, Pflichtfelder und Einschränkungen.

**Service** — Klasse mit `@Service('name@version')`. Stellt
`@Public()`-Methoden über Netron bereit.

**Service-Descriptor** — Runtime-Metadaten zu einem Service:
Name, Version, Methoden, Schemas. Wird von `getServiceDescriptor` zurückgegeben.

**Session** — Authentifizierungssitzung eines Benutzers. Die ID wird in Redis
unter `omni:session:{sid}` gespeichert; sofortiger Widerruf durch Löschen.

**Stack** — Benannte Umgebung in einem Projekt (dev / staging / prod).
Jeder Stack kann eigene Infrastruktur-Overrides haben.

**Stale-while-revalidate** — Cache-Strategie: Veraltete Daten direkt ausliefern
und im Hintergrund aktualisieren. Die gleichnamigen Optionen in `titan-cache`
sind zwar deklariert, werden in der aktuellen Implementierung jedoch nicht
ausgewertet.

## T {#t}

**TTL** — Time-to-live. Wird für Cache-Einträge, Session-Datensätze und
Discovery-Heartbeats verwendet.

**`titan-X`** — Separat installierbares offizielles Workspace-Paket (z. B.
`titan-auth`, `titan-cache`).

**Topologie** — Prozessbezogene Deklaration von `expose` /
`access` zur Steuerung des prozessübergreifenden Service-Meshs.

**Transport** — Übertragungsprotokoll. Netron unterstützt vier davon: HTTP, WS,
TCP, Unix.

**Tutorial** — Die 6-teilige Schritt-für-Schritt-Anleitung.
→ [Tutorial](../tutorial)

## U {#u}

**Unix-Socket** — Lokaler IPC-Mechanismus. Standardmäßige
Verwaltungsschnittstelle des Omnitron-Daemons (`~/.omnitron/daemon.sock`).

**Uptime-Balken** — 90-Tage-Visualisierung in Grün/Gelb/Rot pro Node in der
Webapp.

## V {#v}

**`@Validate({ input: schema })`** — Dekorator, der vor dem Methodenrumpf ein
Zod-Schema ausführt. Ungültige Eingaben werfen `Errors.validation`.

**Viewer** — Niedrigste RBAC-Rolle. Nur Lesezugriff: list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Write-Ahead Log. Wird von `titan-telemetry-relay` zur
dauerhaften Pufferung verwendet.

**Worker-Pool** — Prozessgruppe mit mehreren Instanzen und P2C-Load-Balancing;
verwaltet durch `titan-pm`.

## Z {#z}

**Zod** — Schemabibliothek. Wird durchgängig für Validierung,
Konfiguration und Vertragstypen verwendet. Re-exportiert aus
`@omnitron-dev/titan/validation`.

**Zero Codegen** — Das charakteristische Merkmal des Stacks: kein
generierter Code zwischen Server und Client; der TypeScript-Compiler
ist die einzige Quelle der Wahrheit.

## Siehe auch {#see-also}

- [Paketreferenz](./packages.md) — jedes npm-Paket
- [Architektur](../foundations/architecture.md) — was wohin passt
- [Vergleich](../comparison.md) — Begriffe im Kontext von Alternativen
