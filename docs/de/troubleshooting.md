---
sidebar_position: 4
id: "de/troubleshooting"
slug: "/de/docs/troubleshooting"
title: "FAQ + Fehlerbehebung"
description: "Häufige Fragen und Stolpersteine im gesamten Stack."
locale: "de"
canonicalId: "troubleshooting"
canonicalSha256: "5c5c74edb407ba6a"
---

# FAQ + Fehlerbehebung {#faq-troubleshooting}

Beginnen Sie bei `E401`, fehlenden Paketversionen, Problemen mit der Lockfile-Integrität oder einem Fehler zum Mindestalter von Releases mit der [Registry-Diagnose](./getting-started/package-registry.md#troubleshooting).

Die Fragen und Fehler, die am häufigsten auftreten. Die Seiten der einzelnen
Module enthalten jeweils einen Abschnitt zu „Anti-Patterns“ — diese Seite sammelt
die modulübergreifenden Fälle.

## FAQ {#faq}

### Warum Decorators? {#why-decorators}

Titan liest Service-, Modul- und Injection-Deklarationen aus TypeScript-Decorators aus. Aktivieren Sie für die veröffentlichte Konfiguration `experimentalDecorators` sowie `emitDecoratorMetadata` und importieren Sie `reflect-metadata` vor dem Bootstrapping. Explizite Tokens identifizieren Interfaces zur Laufzeit. [Schnellstart](./getting-started/quickstart.md) · [Dependency Injection](./titan/di/overview.md)

### Warum ein eigener DI-Container (Nexus)? {#why-a-custom-di-container-nexus}

Nexus verwaltet Provider innerhalb von Titan. Ein Token identifiziert, was aufgelöst werden soll, ein Provider beschreibt, wie es konstruiert wird, und der Scope steuert, wie lange die Instanz lebt. Ein Datenbank-Pool kann über die gesamte Lebensdauer der Anwendung bestehen bleiben, während ein Request-Kontext zu einem einzelnen Aufruf gehört. [Provider-Deklarationen](./titan/di/providers.md) · [Scopes](./titan/di/scopes.md)

### Warum MessagePack statt JSON als Wire-Format? {#why-messagepack-over-json-for-the-wire}

Das binäre Protokoll von Netron verwendet MessagePack. Beide Seiten müssen sich auf Extension-Typen einigen, wenn ein Wert mehr als eine einfache Zahl, einen String, ein Objekt oder ein Array erfordert. Titan registriert Codecs für Werte wie `Date`, `Map` und `BigInt`. Die kodierte Größe hängt von den tatsächlichen Nachrichten ab. [Wire-Typen und Extension-Codes](./titan/netron/serialization.md)

### Warum ein einzelner Daemon statt Sidecars pro Anwendung? {#why-one-daemon-not-per-app-sidecars}

Jeder Node stellt eine einzige Control Plane für registrierte Anwendungen bereit. Die CLI und die Console nutzen Netron, um den Status auszulesen und Lifecycle-Operationen anzufordern. Bei residenter Ausführung hält der Owner die Anwendungsprozesse, und der Guardian überwacht das Backend. Dadurch bleiben laufende Anwendungen bei einem Backend-Austausch erhalten. [Illustrierte Node-Architektur](./omnitron/architecture.md) · [Backend-Austausch](./omnitron/backend-handoff.md)

### Warum ein Monorepo? {#why-monorepo}

Der Workspace ermöglicht es Maintainern, einen Service-Vertrag, dessen Client und die zugehörigen Tests gemeinsam zu ändern. Anwendungen in separaten Repositories können ihre gemeinsam genutzten Typen als Paket veröffentlichen. Beide Strukturen erfordern dennoch einen Kompatibilitätsplan, wenn Client und Server unabhängig voneinander deployed werden. [Workspace-Struktur](./foundations/monorepo.md)

### Ist Titan produktionsreif? {#is-titan-production-ready}

Prüfen Sie die Pfade, von denen Ihre Anwendung abhängt. Testen Sie Startvorgang, Graceful Shutdown, ausgefallene Abhängigkeiten, Migrationen und Wiederherstellung unter repräsentativer Last. Der Readiness-Leitfaden listet die Prüfungen auf, und die Kompatibilitätsseite nennt die unterstützten Runtimes. [Produktionsreife](./deployment/production-readiness.md) · [Kompatibilität](./reference/compatibility.md)

### Warum gibt es Modul X nicht? {#why-isnt-there-x-module}

Die [Modulübersicht](./titan/modules/module-map.mdx) führt die veröffentlichten Integrationen und ihre Zuständigkeiten auf. Für eine anwendungsspezifische Funktion deklarieren Sie deren Provider, Abhängigkeiten und Lifecycle als Titan-Modul. [Ein Modul erstellen](./titan/modules-system/authoring-modules.md)

### Kann ich Bun oder Deno verwenden? {#can-i-use-bun-or-deno}

Der Omnitron-Daemon läuft unter Node.js. Einige Bibliothekspakete testen ausgewählte APIs auch unter Bun und Deno. Prüfen Sie die Kombination aus Paket und Runtime, die Ihre Anwendung importiert. [Runtime-übergreifende Abdeckung](./testing/cross-runtime.md) · [Kompatibilität](./reference/compatibility.md)

### Wie funktionieren Preisgestaltung und Lizenzierung? {#how-does-pricing--licensing-work}

Das öffentliche Omnitron-Repository steht unter der MIT-Lizenz. Diese Lizenz regelt die Bedingungen für die Nutzung und Weitergabe des Codes. Für Hosting, Domains und alle externen Dienste, die Sie aktivieren, fallen separate Kosten an. [Lizenz](https://github.com/omnitron-dev/omni/blob/v0.4.40/LICENSE)

### Wann sollte ich diesen Stack NICHT verwenden? {#when-should-i-not-use-this-stack}

Wählen Sie die Pakete, die Ihr Projekt benötigt. Lumen kann eine statische Website auf einem gewöhnlichen Webhost veröffentlichen. Xec kann eine einzelne Automatisierung eigenständig ausführen. Ein Browser kann Netron über `netron-browser` ohne React aufrufen. Der Supervisor ist relevant, wenn Sie eine persistente Control Plane für Prozesse und Infrastruktur benötigen. [Lumen-Anwendungsfälle](./lumen/use-cases.md) · [Projektvorlagen](./omnitron/projects.md#choose-a-project) · [Kompatibilität](./reference/compatibility.md)

## Fehlerbehebung {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

Der Container konnte keinen Provider für das Token `X` finden. Ursachen:

| Ursache | Lösung |
| ------- | ------ |
| Modul nicht importiert | Fügen Sie es zu `imports: [...]` des übergeordneten Moduls hinzu |
| Provider fehlt | Fügen Sie `{provide: TOKEN, useClass: ...}` zu `providers: [...]` hinzu |
| Zirkuläre Abhängigkeit | Untersuchen Sie den Abhängigkeitspfad und lagern Sie den gemeinsamen Provider aus oder führen Sie eine explizite Grenze ein |
| Zwei `@omnitron-dev/titan`-Versionen installiert | `pnpm why @omnitron-dev/titan` — sollte genau eine aufgelöste Version melden |
| Falsche Modulreferenz (z. B. Import von App `Foo`, obwohl der Service in `Bar` liegt) | Nutzen Sie `app.resolve(TOKEN)` zur Introspektion und verfolgen Sie anschließend die Deklarationen |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Diese Meldung erscheint beim Starten einer App im Module-Worker-Modus von Omnitron:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Ursache: Die App hat eine andere `@omnitron-dev/titan`-Version fixiert als der Daemon, **oder** im Workspace werden parallele `node_modules`-Verzeichnisse unterschiedlich aufgelöst.

Lösung: Führen Sie `pnpm dedupe` und anschließend `pnpm why @omnitron-dev/titan` aus — es darf nur eine aufgelöste Version zurückgegeben werden. Falls nicht, gleichen Sie die Peer-Dependency-Bereiche über die Pakete hinweg an.

### App startet, aber die erste Anfrage hängt {#app-boots-but-first-request-hangs}

Wahrscheinlich wurde ein schwergewichtiger Service noch nicht initialisiert. Laden Sie ihn in `afterCreate` vorab (Eager Loading):

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Siehe [Best Practices / Eager Loading schwergewichtiger Services](./omnitron/best-practices.md#eager-loading-heavy-services).

### Watcher löst in der Entwicklung ständig aus {#watcher-fires-constantly-in-dev}

Identifizieren Sie zunächst den Watcher. Bootstrap-Anwendungen verwenden den Import-Graphen von esbuild; befehlsbasierte Anwendungen verwenden den Dateisystem-Watcher. Testdateien, Abhängigkeiten und generierte Ausgabeverzeichnisse werden vom Dateisystem-Watcher standardmäßig ignoriert, einschließlich `node_modules`, `dist`, `.turbo`, `coverage` und `.next`.

Zusätzliche Ignore-Einträge sind **Pfadsegmente**, keine Glob-Ausdrücke:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

Verwenden Sie nicht `**/dist/**`: Das ist kein passendes Segment. Prüfen Sie den geänderten Pfad im Log und entfernen Sie einen redundanten Watcher, anstatt generierte Ausgaben aus externen Paketen einer Bootstrap-Anwendung zu überwachen. Siehe [Gemeinsame Workspace-Entwicklung](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Quell-Workspace-Paket schlägt beim Lesen einer Bootstrap-Definition fehl {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Wenn ein Paket, das Quellcode exportiert, ein benachbartes `.js`-Modul importiert, das nur als TypeScript existiert, reicht einfaches Laden über Node nicht aus. Der Definitions-Reader muss diesen Workspace-Graphen mit derselben Policy wie der Anwendungs-Bundler kompilieren. Decorators und Parameter-Properties erfordern ebenfalls eine Kompilierung; das bloße Ändern einer Import-Endung löst diesen Contract nicht.

Prüfen Sie sowohl den aktiven Owner als auch das Backend mit `omnitron backend status`. Ein Backend-Handoff behält den geladenen Code des Owners bei. Überprüfen Sie den Entwicklungs-Quellpfad gegen die exakte Owner-Runtime, bevor Sie Workloads starten; sichern Sie jeden erforderlichen Owner-Austausch durch einen konkreten Pause- und Rollback-Plan ab. Kopieren Sie keine JavaScript-Dateien in Quellverzeichnisse und tauschen Sie kein festes Release aus, während Sie angeben, dass Backend-Source-Watching aktiviert sei.

### "Daemon already running" {#daemon-already-running}

Führen Sie `omnitron backend status` und `omnitron status` aus, um das aktive Backend, seinen Owner und die laufenden Anwendungen zu identifizieren. Eine Prozess-ID allein kann nach einem Neustart keine Ownership belegen. Bei einem unterbrochenen Runtime-Update prüfen Sie den gespeicherten Plan mit `omnitron runtime update status`; dessen Quittung nennt die unterstützte Wiederherstellungsaktion. [Daemon-Lebenszyklus](./omnitron/daemon.md) · [Runtime-Updates](./omnitron/cli.md#local-runtime-updates)

### Heartbeat / Discovery schwankt (Flapping) {#heartbeat--discovery-flapping}

Identifizieren Sie die Schicht, die den Verlust gemeldet hat. `omnitron node check` testet die registrierte Node-Verbindung. Eine Anwendung, die Titan Discovery verwendet, verwaltet ihren eigenen Heartbeat und ihre eigene TTL in ihrer Registry. Vergleichen Sie die tatsächlichen Heartbeat-Abstände, die Registry-Latenz und die konfigurierte TTL, bevor Sie deren Schwellenwerte ändern. [Discovery-TTL-Tuning](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Build schlägt mit "broken anchor" fehl {#build-fails-with-broken-anchor}

Lumen-Markdown-Links verwenden aus Überschriften abgeleitete Anchor-IDs. Wenn Sie auf `#someAnchor` verlinken, die Überschrift aber `## Some long heading` lautet, ist der Anchor `#some-long-heading`.

Lösung: Passen Sie den automatisch generierten Slug an. Führen Sie den Build aus; die Warnung zeigt den aufgelösten Pfad.

### React-Komponente rendert zu oft neu {#react-component-re-renders-too-often}

Unterscheiden Sie zunächst im Network-Panel des Browsers zwischen einem React-Render und einer Netzwerkanfrage. Netron React leitet den Cache-Key aus Service, Methode und serialisierten Argumenten ab. Ein neu allokiertes Array mit denselben Werten kann dennoch dieselbe Query identifizieren.

Wenn sich eine Anfrage wiederholt, prüfen Sie den Key, Component-Remounts, `staleTime`, Invalidation- und Refetch-Einstellungen. Wenn Key und Anfrageanzahl stabil sind, nutzen Sie den React Profiler, um den State oder das übergeordnete Render zu finden, das sich geändert hat. [Query-Cache und Refetch-Optionen](./frontend/netron/caching.md#cache-key)

### TypeScript "Type X is not assignable to type Y" nach einer Server-Änderung {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Vergleichen Sie die Argumente und den Rückgabetyp des Aufrufers mit der neuen Service-Deklaration. Aktualisieren Sie den Consumer und seine Tests gemäß dem vorgesehenen Contract. Wenn Clients und Server getrennt deployt werden, führen Sie zunächst einen kompatiblen Übergang ein, bevor Sie die neue Struktur voraussetzen. [Service-Contracts](./titan/netron/services.md)

### "Maximum call stack exceeded" in der Middleware {#maximum-call-stack-exceeded-in-middleware}

Rekursive Middleware — meist eine Middleware, die `next()` aufruft und dadurch erneut in dieselbe Middleware eintritt (vergessener Guard, Endlos-Retry).

Lösung: Begrenzen Sie Retries und stellen Sie sicher, dass `next()` genau einmal pro Aufruf ausgeführt wird.

### Web-App zeigt ChunkLoadError nach einem Deployment {#webapp-shows-chunkloaderror-after-deploy}

Veraltetes HTML im Browser-Cache des Nutzers versucht, gelöschte JS-Chunks abzurufen.

Lösung: Fangen Sie `ChunkLoadError` in der App-Shell ab (z. B. über einen globalen `error`/`unhandledrejection`-Listener oder eine React Error Boundary) und laden Sie die Seite einmalig pro Sitzung neu, damit der Browser das neue HTML und das aktuelle Chunk-Manifest abruft.

### Redis "ECONNREFUSED" beim Entwicklungsstart {#redis-econnrefused-on-dev-boot}

Der Infrastruktur-Container läuft nicht. Führen Sie eine der folgenden Aktionen aus:

- `omnitron up` (stellt die Infrastruktur automatisch bereit).
- `omnitron infra up` (nur die Infrastruktur).
- Prüfen Sie den Status mit `omnitron infra status` (Alias `ps`).

### Datenbankmigration gesperrt {#database-migration-locked}

Der Runner konnte seinen Migrations-Lock nicht erwerben. Prüfen Sie das bereits laufende Deployment und kontrollieren Sie den Migrationsstatus für dieselbe Datenbank. In PostgreSQL identifiziert `pg_locks` die Inhaber von Advisory Locks und `pg_stat_activity` deren Sessions. Advisory Locks auf Session-Ebene werden freigegeben, sobald die haltende Verbindung endet. `pg_advisory_unlock_all()` wirkt sich nur auf die Session aus, die es aufruft.

Lassen Sie die aktive Migration abschließen oder verwenden Sie das Wiederherstellungsverfahren des besitzenden Deployments. Sobald der Inhaber fertig ist, prüfen Sie die Migrationshistorie und Prüfsummen vor einem erneuten Versuch. [Omnitron-Migrationen](./omnitron/migrations.md) · [PostgreSQL Advisory Locks](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

Der Health-Endpunkt benötigt länger als `health.timeout` (Standard: 5 s).

Ursachen:
- Der Probe führt eine echte DB-Abfrage aus — er sollte stattdessen die gecachte Health-Zusammenfassung verwenden.
- Ein Indikator hängt — führen Sie `omnitron health-check <app>` für den detaillierten Bericht je Probe aus und identifizieren Sie den langsamen Indikator.

Lösung: Cachen Sie das Health-Ergebnis vorab und setzen Sie Timeouts pro Indikator.

### "JWT expired" direkt nach der Anmeldung {#jwt-expired-but-i-just-signed-in}

Prüfen Sie die Systemzeit des Verifiers im Vergleich zum ausstellenden Service und vergleichen Sie die Claims für Ablaufzeit und Gültigkeitsbeginn des Tokens mit der konfigurierten Zeitversatz-Toleranz (Skew Tolerance). Behalten Sie das Token in den vertrauenswürdigen Tools der Anwendung. Korrigieren Sie zuerst den Zeitversatz (Clock Drift) und prüfen Sie anschließend die Lebensdauer des Access-Tokens sowie das Refresh-Handling. [Token-Ausstellung und -Rotation](./auth/token-issuance.md)

### CLI-Befehl gibt nichts zurück {#cli-command-returns-nothing}

Verwenden Sie `--json`, um die Rohausgabe zu sehen. Die meisten Befehle unterdrücken die Ausgabe, wenn es nichts anzuzeigen gibt.

```bash
omnitron --json status
```

### Pull Request schlägt in der CI bei einem unbeteiligten Test fehl {#pull-request-fails-ci-on-unrelated-test}

Prüfen Sie auf gemeinsam genutzten State zwischen Tests. Häufige Ursachen:
- `vi.useFakeTimers()` wurde nicht zurückgesetzt — wirkt in den nächsten Test hinein.
- Singleton-Mock-State — `vi.clearAllMocks()` in `beforeEach` verwenden.
- Übrig gebliebene DB-Zeile aus einem Test ohne Rollback.
- Dateisystem-Schreibvorgänge außerhalb von `tmp/`.

Führen Sie den fehlschlagenden Test isoliert aus: `vitest run path/to/file.test.ts -t 'test name'`.

## Weitere Anlaufstellen {#where-to-look-next}

Falls die obige Frage nicht weitergeholfen hat:

| Symptom | Seite |
| ------- | ----- |
| Modulspezifisches Problem | Die jeweilige Modulseite → Abschnitt „Anti-Patterns“ |
| RPC-/Wire-Problem | [Netron-Transports](./frontend/netron/transports.md) + [Fehler](./frontend/netron/errors.md) |
| Auth-Problem | [Auth & RBAC](./omnitron/auth-rbac.md) |
| Daemon startet nicht | [Daemon](./omnitron/daemon.md) |
| Testproblem | [Testing](./testing/index.md) |
| Langsam / hohe CPU-Last | [Observability](./omnitron/observability.md) |
| Infrastruktur (Postgres/Redis) | [Infrastruktur](./omnitron/infrastructure.md) |
| Komponente rendert fehlerhaft | [Prism-Komponenten](./frontend/prism/components.md) |
| Sie möchten einen Fix beitragen | [Mitwirken](./community/contributing.md) |

## Siehe auch {#see-also}

- [Vergleich](./comparison.md) — Hintergründe zu „Warum dieser Stack“
- [Best Practices](./omnitron/best-practices.md) — Muster, die die meisten der oben genannten Probleme verhindern
- [Architektur](./foundations/architecture.md) — wie die Schichten zusammenwirken
