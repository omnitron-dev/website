---
sidebar_position: 4
id: "de/troubleshooting"
slug: "/de/docs/troubleshooting"
title: "FAQ + Fehlerbehebung"
description: "Häufige Fragen und Stolpersteine im gesamten Stack."
locale: "de"
canonicalId: "troubleshooting"
canonicalSha256: "93ea7eb9aa6eef08"
---

# FAQ + Fehlerbehebung {#faq-troubleshooting}

Bei `E401`, fehlenden Paketversionen, Problemen mit der Lockfile-Integrität oder einem Fehler zum Mindest-Release-Alter beginnen Sie am besten mit der [Registry-Diagnose](./getting-started/package-registry.md#troubleshooting).

Die Fragen und Fehler, die am häufigsten auftreten. Die Seiten zu den
einzelnen Modulen enthalten jeweils einen Abschnitt „Anti-Patterns“ – diese
Seite sammelt die modulübergreifenden Themen.

## FAQ {#faq}

### Warum Decorators? {#why-decorators}

Titan liest Service-, Modul- und Injection-Deklarationen aus TypeScript-Decorators. Aktivieren Sie für die veröffentlichte Konfiguration `experimentalDecorators` und `emitDecoratorMetadata` und importieren Sie `reflect-metadata` vor dem Bootstrapping. Explizite Tokens identifizieren Interfaces zur Laufzeit. [Schnellstart](./getting-started/quickstart.md) · [Dependency Injection](./titan/di/overview.md)

### Warum ein eigener DI-Container (Nexus)? {#why-a-custom-di-container-nexus}

Nexus verwaltet Provider innerhalb von Titan. Ein Token legt fest, was aufgelöst werden soll, ein Provider beschreibt, wie es konstruiert wird, und der Scope steuert, wie lange die Instanz lebt. Ein Datenbank-Pool kann über die gesamte Lebensdauer der Anwendung bestehen, während ein Request-Kontext zu einem einzelnen Aufruf gehört. [Provider-Deklarationen](./titan/di/providers.md) · [Scopes](./titan/di/scopes.md)

### Warum MessagePack statt JSON für die Übertragung? {#why-messagepack-over-json-for-the-wire}

Das Binärprotokoll von Netron verwendet MessagePack. Beide Seiten müssen sich auf Extension-Typen einigen, wenn ein Wert mehr als eine einfache Zahl, einen String, ein Objekt oder ein Array benötigt. Titan registriert Codecs für Werte wie `Date`, `Map` und `BigInt`. Die kodierte Größe hängt von den tatsächlichen Nachrichten ab. [Wire-Typen und Extension-Codes](./titan/netron/serialization.md)

### Warum ein Daemon statt Sidecars pro Anwendung? {#why-one-daemon-not-per-app-sidecars}

Jeder Node stellt eine zentrale Control Plane für registrierte Anwendungen bereit. Die CLI und die Console nutzen Netron, um den Status auszulesen und Lifecycle-Operationen anzufordern. Bei residenter Ausführung hält der Owner die Anwendungsprozesse und der Guardian überwacht das Backend. Dadurch bleiben laufende Anwendungen bei einem Backend-Austausch erhalten. [Illustrierte Node-Architektur](./omnitron/architecture.md) · [Backend-Austausch](./omnitron/backend-handoff.md)

### Warum ein Monorepo? {#why-monorepo}

Der Workspace ermöglicht es Maintainern, einen Service-Contract, den zugehörigen Client und deren Tests gemeinsam zu ändern. Anwendungen in getrennten Repositories können ihre gemeinsamen Typen als Paket veröffentlichen. Beide Strukturen erfordern dennoch einen Kompatibilitätsplan, wenn Client und Server unabhängig voneinander deployed werden. [Workspace-Struktur](./foundations/monorepo.md)

### Ist Titan produktionsreif? {#is-titan-production-ready}

Evaluieren Sie die Pfade, von denen Ihre Anwendung abhängt. Testen Sie Startup, Graceful Shutdown, fehlgeschlagene Abhängigkeiten, Migrationen und Wiederherstellung unter repräsentativer Last. Der Readiness-Leitfaden listet die erforderlichen Prüfungen auf, und die Kompatibilitätsseite nennt die unterstützten Runtimes. [Produktionsreife](./deployment/production-readiness.md) · [Kompatibilität](./reference/compatibility.md)

### Warum gibt es Modul X nicht? {#why-isnt-there-x-module}

Die [Modulübersicht](./titan/modules/module-map.mdx) führt die veröffentlichten Integrationen und ihre Zuständigkeiten auf. Für eine anwendungsspezifische Funktion deklarieren Sie deren Provider, Abhängigkeiten und Lifecycle als Titan-Modul. [Ein Modul erstellen](./titan/modules-system/authoring-modules.md)

### Kann ich Bun oder Deno verwenden? {#can-i-use-bun-or-deno}

Der Omnitron-Daemon läuft auf Node.js. Einige Bibliothekspakete testen ausgewählte APIs auch unter Bun und Deno. Prüfen Sie die Kombination aus Paket und Runtime, die Ihre Anwendung importiert. [Runtime-übergreifende Abdeckung](./testing/cross-runtime.md) · [Kompatibilität](./reference/compatibility.md)

### Wie funktionieren Preismodell und Lizenzierung? {#how-does-pricing--licensing-work}

Das öffentliche Omnitron-Repository steht unter der MIT-Lizenz. Diese Lizenz regelt die Bedingungen für die Nutzung und Weitergabe des Codes. Hosting, Domains und alle von Ihnen aktivierten externen Dienste verursachen separate Kosten. [Lizenz](https://github.com/omnitron-dev/omni/blob/v0.4.48/LICENSE)

### Wann sollte ich diesen Stack NICHT verwenden? {#when-should-i-not-use-this-stack}

Wählen Sie genau die Pakete aus, die Ihr Projekt benötigt. Lumen kann eine statische Website auf einem gewöhnlichen Webhost veröffentlichen. Xec kann eine einzelne Automatisierung eigenständig ausführen. Ein Browser kann Netron über `netron-browser` ohne React aufrufen. Der Supervisor ist relevant, wenn Sie eine persistente Control Plane für Prozesse und Infrastruktur wünschen. [Lumen-Anwendungsfälle](./lumen/use-cases.md) · [Projektstarter](./omnitron/projects.md#choose-a-project) · [Kompatibilität](./reference/compatibility.md)

## Fehlerbehebung {#troubleshooting}

### „Cannot resolve token X“ {#cannot-resolve-token-x}

Der Container konnte keinen Provider für das Token `X` finden. Mögliche Ursachen:

| Ursache | Lösung |
| ------- | ------ |
| Modul nicht importiert | Fügen Sie es zu `imports: [...]` des übergeordneten Moduls hinzu |
| Provider fehlt | Fügen Sie `{provide: TOKEN, useClass: ...}` zu `providers: [...]` hinzu |
| Zyklische Abhängigkeit | Untersuchen Sie den Abhängigkeitspfad und extrahieren Sie den gemeinsam genutzten Provider oder führen Sie eine explizite Grenze ein |
| Zwei `@omnitron-dev/titan`-Versionen installiert | `pnpm why @omnitron-dev/titan` — sollte genau eine aufgelöste Version melden |
| Falsche Modulreferenz (z. B. Import der App `Foo`, obwohl der Service in `Bar` liegt) | Verwenden Sie `app.resolve(TOKEN)` zur Introspektion und verfolgen Sie anschließend die Deklarationen |

### „Container class identity mismatch“ {#container-class-identity-mismatch}

Dies tritt auf, wenn Sie eine App im Module-Worker-Modus von Omnitron starten:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Ursache: Die App hat eine andere `@omnitron-dev/titan`-Version fixiert als der Daemon, **oder** im Workspace existieren parallele `node_modules`-Verzeichnisse, die unterschiedlich aufgelöst werden.

Lösung: Führen Sie `pnpm dedupe` und danach `pnpm why @omnitron-dev/titan` aus — dies muss eine einzige aufgelöste Version zurückgeben. Falls nicht, gleichen Sie die Peer-Dependency-Bereiche über die Pakete hinweg an.

### Die App startet, aber die erste Anfrage hängt {#app-boots-but-first-request-hangs}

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

### Der Watcher löst in der Entwicklung ständig aus {#watcher-fires-constantly-in-dev}

Identifizieren Sie zunächst den Watcher. Bootstrap-Anwendungen verwenden den Import-Graphen von esbuild; befehlsbasierte Anwendungen nutzen den Dateisystem-Watcher. Testdateien, Abhängigkeiten und generierte Ausgabeverzeichnisse werden vom Dateisystem-Watcher standardmäßig ignoriert, einschließlich `node_modules`, `dist`, `.turbo`, `coverage` und `.next`.

Zusätzliche Ignore-Einträge sind **Pfadsegmente**, keine Glob-Ausdrücke:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

Verwenden Sie nicht `**/dist/**`: Das ist kein passendes Segment. Überprüfen Sie den geänderten Pfad im Log und entfernen Sie einen redundanten Watcher, statt generierte Ausgaben externer Pakete einer Bootstrap-Anwendung zu überwachen. Siehe [Gemeinsame Workspace-Entwicklung](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Ein Source-Workspace-Paket schlägt beim Lesen einer Bootstrap-Definition fehl {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Wenn ein Quellcode-exportierendes Paket ein benachbartes `.js`-Modul importiert, das nur als TypeScript existiert, reicht ein einfaches Laden mit Node nicht aus. Der Definitionsleser muss diesen Workspace-Graphen mit derselben Policy kompilieren wie der Anwendungs-Bundler. Dekoratoren und Parameter-Properties erfordern ebenfalls eine Kompilierung; das bloße Ändern einer Import-Erweiterung erfüllt diesen Vertrag nicht.

Prüfen Sie mit `omnitron backend status` sowohl den aktiven Owner als auch das Backend. Bei einem Backend-Handoff bleibt der geladene Code des Owners erhalten. Überprüfen Sie den Entwicklungs-Quellpfad anhand der exakten Owner-Runtime, bevor Sie Workloads starten; sichern Sie jeden erforderlichen Owner-Austausch durch einen konkreten Pause- und Rollback-Plan ab. Kopieren Sie keine JavaScript-Dateien in Quellverzeichnisse und ersetzen Sie diese nicht durch ein festes Release, während angeblich Backend-Source-Watching aktiviert ist.

### „Daemon already running“ {#daemon-already-running}

Führen Sie `omnitron backend status` und `omnitron status` aus, um das aktive Backend, dessen Owner und die laufenden Anwendungen zu identifizieren. Eine Prozess-ID allein kann nach einem Neustart keine Eigentümerschaft (Ownership) belegen. Prüfen Sie bei einem unterbrochenen Runtime-Update den gespeicherten Plan mit `omnitron runtime update status`; dessen Quittung nennt die unterstützte Wiederherstellungsaktion. [Daemon-Lebenszyklus](./omnitron/daemon.md) · [Runtime-Updates](./omnitron/cli.md#local-runtime-updates)

### Heartbeat- / Discovery-Flapping {#heartbeat--discovery-flapping}

Identifizieren Sie die Schicht, die den Verlust gemeldet hat. `omnitron node check` testet die registrierte Node-Verbindung. Eine Anwendung mit Titan Discovery pflegt ihren eigenen Heartbeat und ihre eigene TTL in ihrer Registry. Vergleichen Sie die tatsächlichen Heartbeat-Abstände, die Registry-Latenz und die konfigurierte TTL, bevor Sie deren Schwellenwerte ändern. [Discovery-TTL-Tuning](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Der Build schlägt mit „broken anchor“ fehl {#build-fails-with-broken-anchor}

Lumen-Markdown-Links verwenden Überschriften-Anker-IDs, die aus den Überschriften abgeleitet werden. Wenn Sie auf `#someAnchor` verlinken, die Überschrift aber `## Some long heading` lautet, ist der Anker `#some-long-heading`.

Lösung: Passen Sie den Link an den automatisch generierten Slug an. Führen Sie den Build aus; die Warnung zeigt den aufgelösten Pfad.

### React-Komponente rendert zu oft neu {#react-component-re-renders-too-often}

Unterscheiden Sie im Network-Panel des Browsers zunächst zwischen einem React-Render und einer Netzwerkanfrage. Netron React leitet den Cache-Key aus Service, Methode und serialisierten Argumenten ab. Ein neu allokiertes Array mit denselben Werten kann dennoch dieselbe Query identifizieren.

Wenn sich eine Anfrage wiederholt, prüfen Sie Key, erneutes Mounten der Komponente, `staleTime`, Invalidierung sowie Refetch-Einstellungen. Sind Key und Anfrageanzahl stabil, nutzen Sie den React-Profiler, um den geänderten State oder das übergeordnete Render zu finden. [Query-Cache und Refetch-Optionen](./frontend/netron/caching.md#cache-key)

### TypeScript „Type X is not assignable to type Y“ nach Server-Änderung {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Vergleichen Sie die Argumente und den Rückgabetyp des Aufrufers mit der neuen Service-Deklaration. Aktualisieren Sie den Consumer und seine Tests entsprechend dem vorgesehenen Vertrag. Wenn Clients und Server getrennt deployt werden, führen Sie einen kompatiblen Übergang ein, bevor Sie die neue Struktur voraussetzen. [Service-Verträge](./titan/netron/services.md)

### „Maximum call stack exceeded“ in einer Middleware {#maximum-call-stack-exceeded-in-middleware}

Rekursive Middleware — meist eine Middleware, die `next()` aufruft und dadurch wieder in dieselbe Middleware eintritt (vergessener Guard, Endlos-Retry).

Lösung: Begrenzen Sie Retries und stellen Sie sicher, dass `next()` pro Aufruf genau einmal aufgerufen wird.

### Webapp zeigt nach einem Deployment einen ChunkLoadError {#webapp-shows-chunkloaderror-after-deploy}

Altes HTML, das im Browser der Nutzer zwischengespeichert ist, versucht, gelöschte JS-Chunks aus dem vorherigen Build abzurufen.

Lösungen (kombinieren Sie beide):
1. **Vorherige gehashte Chunks über Releases hinweg online halten:** Überführen Sie Assets aus vorherigen Builds über `omnitron --json fleet publish-assets` (oder `carryPreviousBuildForward` / `publishLocalAssets` — siehe [Unveränderliche Static-Asset-Pools](./omnitron/releases.md#immutable-static-asset-pools)) in den unveränderlichen Static-Asset-Pool des Hosts und liefern Sie bei fehlenden Assets einen echten `404`-Status mit `Cache-Control: no-store` statt eines SPA-HTML-Fallbacks aus.
2. **Im Browser sauber wiederherstellen:** Verwenden Sie Prisms `useUpdateMonitor` / `isChunkLoadError` (oder einen globalen `error`/`unhandledrejection`-Listener), um die Seite einmal pro Sitzung neu zu laden, wenn ein aktives Bundle abgelöst wurde.

### Host-Ingress hängt in `recoveryPending` oder hat einen Generationskonflikt {#host-ingress-recovery-pending}

Ein unterbrochenes `omnitron infra ingress configure`, `apply`, `restore`, `rollback-takeover` oder `remove` hinterlässt ein persistentes Publikationsjournal, oder ein anderer Operator hat die Host-Ingress-Generation erhöht, bevor Ihr `apply` lief.

- Prüfen Sie zuerst den Zustand: `omnitron --json infra ingress status` (`generation`, `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Wenn `recoveryPending` nach einem Absturz oder fehlgeschlagenen Reload `true` ist, gleichen Sie das Journal explizit mit `omnitron --json infra ingress recover` ab, bevor Sie ein Deployment erneut versuchen.
- Lesen Sie bei einem Generationskonflikt den Status erneut aus, führen Sie `infra ingress validate` mit der neuen `expectedGeneration` erneut aus und wenden Sie nur Ihr `(project, stack, app)`-Owner-Manifest an. Siehe [Host-eigener öffentlicher Ingress](./omnitron/infrastructure.md#host-owned-public-ingress).

### Backend-Upgrade oder lokaler Gateway-Reload nach Unterbrechung blockiert {#backend-upgrade-recovery}

- Wenn ein Kandidaten-Backend nach Veröffentlichung seines Zertifikats fehlgeschlagen ist oder unter einem `unconfirmed`-Hold beendet wurde, prüfen Sie den Wiederherstellungsplan mit `omnitron backend installation --recovery` und `omnitron backend recover <checkpoint> --certified-candidate --check` (oder `omnitron backend recover --current-state --check`) und wenden Sie dann nur den passenden Review-Digest (`--review <digest>`) an. Siehe [Backend-Handoff](./omnitron/backend-handoff.md).
- Wenn ein lokaler Docker-Neustart die Gateway-Upstream-Verdrahtung unterbrochen hat, überprüfen Sie diese und laden Sie mit `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate` neu.

### Redis „ECONNREFUSED“ beim Start im Dev-Modus {#redis-econnrefused-on-dev-boot}

Der Infrastruktur-Container läuft nicht. Entweder:

- `omnitron up` (provisioniert die Infrastruktur automatisch).
- `omnitron infra up` (nur die Infrastruktur).
- Prüfen Sie `omnitron infra status` (Alias `ps`).

### Datenbankmigration gesperrt {#database-migration-locked}

Der Runner konnte seinen Migrations-Lock nicht erwerben. Prüfen Sie das bereits laufende Deployment und untersuchen Sie den Migrationsstatus für dieselbe Datenbank. In PostgreSQL identifiziert `pg_locks` die Inhaber von Advisory Locks und `pg_stat_activity` deren Sitzungen. Advisory Locks auf Sitzungsebene werden freigegeben, wenn die haltende Verbindung beendet wird. `pg_advisory_unlock_all()` wirkt sich nur auf die aufrufende Sitzung aus.

Lassen Sie die aktive Migration abschließen oder verwenden Sie das Wiederherstellungsverfahren des zuständigen Deployments. Sobald der Lock-Inhaber fertig ist, überprüfen Sie Migrationshistorie und Prüfsummen, bevor Sie es erneut versuchen. [Omnitron-Migrationen](./omnitron/migrations.md) · [PostgreSQL Advisory Locks](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### „Health probe times out“ {#health-probe-times-out}

Der Health-Endpunkt benötigt länger als `health.timeout` (Standard: 5 s).

Ursachen:
- Die Probe führt eine echte DB-Abfrage aus — sie sollte stattdessen die zwischengespeicherte Health-Zusammenfassung verwenden.
- Ein Indikator hängt — führen Sie `omnitron health-check <app>` für den detaillierten Bericht pro Probe aus und finden Sie den langsamen Indikator.

Lösung: Cachen Sie das Health-Ergebnis vorab; setzen Sie Timeouts pro Indikator.

### „JWT expired“, obwohl Sie sich gerade angemeldet haben {#jwt-expired-but-i-just-signed-in}

Überprüfen Sie die Systemzeit des Verifiers gegenüber dem ausstellenden Service und vergleichen Sie die Ablauf- und Gültigkeitsbeginn-Claims des Tokens mit der konfigurierten Zeitabweichungstoleranz (Skew Tolerance). Belassen Sie das Token in den vertrauenswürdigen Tools der Anwendung. Beheben Sie zuerst den Clock-Drift und prüfen Sie anschließend Access-Token-Lebensdauer und Refresh-Handling. [Token-Ausstellung und -Rotation](./auth/token-issuance.md)

### CLI-Befehl gibt nichts zurück {#cli-command-returns-nothing}

Verwenden Sie `--json`, um die Rohausgabe zu sehen. Die meisten Befehle unterdrücken die Ausgabe, wenn es nichts anzuzeigen gibt.

```bash
omnitron --json status
```

### Pull-Request schlägt in der CI bei einem unabhängigen Test fehl {#pull-request-fails-ci-on-unrelated-test}

Prüfen Sie auf gemeinsam genutzten Zustand über Tests hinweg. Häufige Ursachen:
- `vi.useFakeTimers()` wird nicht wiederhergestellt — wirkt in den nächsten Test hinein.
- Singleton-Mock-Zustand — `vi.clearAllMocks()` in `beforeEach` verwenden.
- Datenbankzeile aus einem Test ohne Rollback übrig geblieben.
- Dateisystem-Schreibzugriffe außerhalb von `tmp/`.

Führen Sie den fehlschlagenden Test isoliert aus: `vitest run path/to/file.test.ts -t 'test name'`.

## Wo Sie als Nächstes nachsehen können {#where-to-look-next}

Wenn Ihnen die obigen Fragen nicht weitergeholfen haben:

| Symptom | Seite |
| ------- | ----- |
| Modulspezifisches Problem | Seite des jeweiligen Moduls → Abschnitt „Anti-patterns“ |
| RPC- / Wire-Problem | [Netron-Transporte](./frontend/netron/transports.md) + [Fehler](./frontend/netron/errors.md) |
| Auth-Problem | [Auth & RBAC](./omnitron/auth-rbac.md) |
| Daemon startet nicht | [Daemon](./omnitron/daemon.md) |
| Testproblem | [Testing](./testing/index.md) |
| Langsam / hohe CPU-Last | [Observability](./omnitron/observability.md) |
| Infrastruktur (Postgres/Redis) | [Infrastruktur](./omnitron/infrastructure.md) |
| Komponente rendert falsch | [Prism-Komponenten](./frontend/prism/components.md) |
| Sie möchten einen Fix beisteuern | [Mitwirken](./community/contributing.md) |

## Siehe auch {#see-also}

- [Vergleich](./comparison.md) — Kontext zum „Warum dieser Stack“
- [Best Practices](./omnitron/best-practices.md) — Muster, die die meisten der obigen Probleme verhindern
- [Architektur](./foundations/architecture.md) — wie die Schichten zusammenspielen
