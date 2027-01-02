---
sidebar_position: 4
id: "de/troubleshooting"
slug: "/de/docs/troubleshooting"
title: "FAQ + Fehlerbehebung"
description: "Häufige Fragen und typische Stolpersteine im gesamten Stack."
locale: "de"
canonicalId: "troubleshooting"
canonicalSha256: "c2d91064f6c61db0"
---

# FAQ + Fehlerbehebung {#faq-troubleshooting}

Bei `E401`, fehlenden Paketversionen, Lockfile-Integritätsproblemen oder einem Fehler wegen des Mindest-Release-Alters beginnen Sie mit der [Registry-Diagnose](./getting-started/package-registry.md#troubleshooting).

Die Fragen und Fehler, die am häufigsten auftreten. Die einzelnen Modulseiten
enthalten jeweils einen Abschnitt zu Anti-Patterns — diese Seite sammelt
die übergreifenden Themen.

## Häufige Fragen (FAQ) {#faq}

### Warum Decorators? {#why-decorators}

Titan liest Service-, Modul- und Injection-Deklarationen aus TypeScript-Decorators aus. Aktivieren Sie für die veröffentlichte Konfiguration `experimentalDecorators` sowie `emitDecoratorMetadata` und importieren Sie `reflect-metadata` vor dem Bootstrapping. Explizite Tokens identifizieren Interfaces zur Runtime. [Schnellstart](./getting-started/quickstart.md) · [Dependency Injection](./titan/di/overview.md)

### Warum ein eigener DI-Container (Nexus)? {#why-a-custom-di-container-nexus}

Nexus verwaltet Provider innerhalb von Titan. Ein Token legt fest, was aufgelöst werden soll, ein Provider beschreibt, wie es erstellt wird, und der Scope steuert die Lebensdauer der Instanz. Ein Datenbank-Pool kann über die gesamte Lebensdauer der Anwendung bestehen bleiben, während ein Request-Kontext zu einem einzelnen Aufruf gehört. [Provider-Deklarationen](./titan/di/providers.md) · [Scopes](./titan/di/scopes.md)

### Warum MessagePack statt JSON für die Übertragung? {#why-messagepack-over-json-for-the-wire}

Das binäre Protokoll von Netron verwendet MessagePack. Beide Seiten müssen sich auf Extension-Typen einigen, sobald ein Wert mehr als eine einfache Zahl, einen String, ein Objekt oder ein Array darstellt. Titan registriert Codecs für Werte wie `Date`, `Map` und `BigInt`. Die Größe der kodierten Daten hängt von den tatsächlichen Nachrichten ab. [Wire-Typen und Extension-Codes](./titan/netron/serialization.md)

### Warum ein einzelner Daemon statt Sidecars pro Anwendung? {#why-one-daemon-not-per-app-sidecars}

Jeder Node stellt eine zentrale Control Plane für registrierte Anwendungen bereit. Die CLI und die Console nutzen Netron, um den Status auszulesen und Lifecycle-Operationen anzufordern. Bei residenter Ausführung hält der Owner die Anwendungsprozesse, während der Guardian das Backend überwacht. So bleiben laufende Anwendungen bei einem Austausch des Backends erhalten. [Illustrierte Node-Architektur](./omnitron/architecture.md) · [Backend-Austausch](./omnitron/backend-handoff.md)

### Warum ein Monorepo? {#why-monorepo}

Der Workspace ermöglicht es Maintainern, einen Service-Vertrag, den zugehörigen Client und die passenden Tests gemeinsam zu ändern. Anwendungen in getrennten Repositories können ihre gemeinsamen Typen als Paket veröffentlichen. Beide Strukturen erfordern dennoch einen Kompatibilitätsplan, wenn Client und Server unabhängig voneinander deployed werden. [Workspace-Struktur](./foundations/monorepo.md)

### Ist Titan produktionsreif? {#is-titan-production-ready}

Prüfen Sie die Pfade, auf die Ihre Anwendung angewiesen ist. Testen Sie Startvorgang, geordnetes Herunterfahren (Graceful Shutdown), ausgefallene Abhängigkeiten, Migrationen und Wiederherstellung unter repräsentativer Last. Der Leitfaden zur Produktionsreife listet die Prüfungen auf, und die Kompatibilitätsseite nennt die unterstützten Runtimes. [Produktionsreife](./deployment/production-readiness.md) · [Kompatibilität](./reference/compatibility.md)

### Warum gibt es kein Modul für X? {#why-isnt-there-x-module}

Die [Modulübersicht](./titan/modules/module-map.mdx) listet die veröffentlichten Integrationen und deren Zuständigkeiten auf. Für eine anwendungsspezifische Funktion deklarieren Sie deren Provider, Abhängigkeiten und Lifecycle als Titan-Modul. [Ein Modul erstellen](./titan/modules-system/authoring-modules.md)

### Kann ich Bun oder Deno verwenden? {#can-i-use-bun-or-deno}

Der Omnitron-Daemon läuft auf Node.js. Einige Bibliothekspakete testen ausgewählte APIs auch unter Bun und Deno. Prüfen Sie die jeweilige Kombination aus Paket und Runtime, die Ihre Anwendung importiert. [Runtime-übergreifende Abdeckung](./testing/cross-runtime.md) · [Kompatibilität](./reference/compatibility.md)

### Wie funktionieren Preisgestaltung und Lizenzierung? {#how-does-pricing--licensing-work}

Das öffentliche Omnitron-Repository steht unter der MIT-Lizenz. Diese Lizenz regelt die Bedingungen für die Nutzung und Weitergabe des Codes. Für Hosting, Domains und alle von Ihnen aktivierten externen Dienste fallen separate Kosten an. [Lizenz](https://github.com/omnitron-dev/omni/blob/v0.4.51/LICENSE)

### Wann sollten Sie diesen Stack NICHT verwenden? {#when-should-i-not-use-this-stack}

Wählen Sie gezielt die Pakete aus, die Ihr Projekt benötigt. Lumen kann eine statische Website auf jedem gewöhnlichen Webhost veröffentlichen. Xec kann eine einzelne Automatisierung eigenständig ausführen. Ein Browser kann Netron über `netron-browser` auch ohne React aufrufen. Der Supervisor ist dann relevant, wenn Sie eine persistente Control Plane für Prozesse und Infrastruktur wünschen. [Lumen-Anwendungsfälle](./lumen/use-cases.md) · [Projektvorlagen](./omnitron/projects.md#choose-a-project) · [Kompatibilität](./reference/compatibility.md)

## Fehlerbehebung {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

Der Container konnte keinen Provider für Token `X` finden. Ursachen:

| Ursache | Behebung |
| ------- | -------- |
| Modul nicht importiert | Fügen Sie es zu `imports: [...]` des übergeordneten Moduls hinzu |
| Provider fehlt | Fügen Sie `{provide: TOKEN, useClass: ...}` zu `providers: [...]` hinzu |
| Zirkuläre Abhängigkeit | Prüfen Sie den Abhängigkeitspfad und lagern Sie den gemeinsamen Provider aus oder führen Sie eine explizite Grenze ein |
| Zwei `@omnitron-dev/titan`-Versionen installiert | `pnpm why @omnitron-dev/titan` — sollte genau eine aufgelöste Version melden |
| Falsche Modulreferenz (z. B. Import von App `Foo`, obwohl der Service in `Bar` liegt) | Verwenden Sie `app.resolve(TOKEN)` zur Introspektion und verfolgen Sie dann die Deklarationen |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Dies tritt auf, wenn Sie eine App im Module-Worker-Modus von Omnitron starten:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Ursache: Die App hat eine andere `@omnitron-dev/titan`-Version gepinnt als der Daemon, **oder** der Workspace enthält parallele `node_modules`, die unterschiedlich aufgelöst werden.

Behebung: `pnpm dedupe`, anschließend `pnpm why @omnitron-dev/titan` — es muss eine einzige aufgelöste Version zurückgegeben werden. Falls nicht, gleichen Sie die Peer-Dependency-Bereiche über die Pakete hinweg an.

### App startet, aber die erste Anfrage hängt {#app-boots-but-first-request-hangs}

Wahrscheinlich wurde ein ressourcenintensiver Service noch nicht initialisiert. Laden Sie ihn in `afterCreate` vorab (Eager-Loading):

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Siehe [Best Practices / Eager-Loading schwerer Services](./omnitron/best-practices.md#eager-loading-heavy-services).

### Watcher löst in der Entwicklung ständig aus {#watcher-fires-constantly-in-dev}

Identifizieren Sie zunächst den Watcher. Bootstrap-Anwendungen verwenden den Import-Graphen von esbuild; befehlsbasierte Anwendungen nutzen den Dateisystem-Watcher. Testdateien, Abhängigkeiten und generierte Ausgabeverzeichnisse werden vom Dateisystem-Watcher standardmäßig ignoriert, einschließlich `node_modules`, `dist`, `.turbo`, `coverage` und `.next`.

Zusätzliche Ausschlüsse sind **Pfadsegmente**, keine Glob-Ausdrücke:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

Verwenden Sie nicht `**/dist/**`: Dies ist kein passendes Segment. Prüfen Sie den geänderten Pfad im Log und entfernen Sie einen redundanten Watcher, statt generierte Ausgaben externer Pakete einer Bootstrap-Anwendung zu überwachen. Siehe [Entwicklung in gemeinsamen Workspaces](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Quell-Workspace-Paket schlägt beim Lesen einer Bootstrap-Definition fehl {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Wenn ein quellenexportierendes Paket ein benachbartes `.js`-Modul importiert, das nur als TypeScript vorliegt, reicht einfaches Laden über Node nicht aus. Der Definitions-Reader muss diesen Workspace-Graphen mit derselben Policy kompilieren wie der Anwendungs-Bundler. Auch Decorators und Parameter-Properties erfordern eine Kompilierung; das bloße Ändern einer Import-Endung erfüllt diesen Vertrag nicht.

Prüfen Sie sowohl den aktiven Owner als auch das Backend mit `omnitron backend status`. Ein Backend-Handoff behält den geladenen Code des Owners bei. Überprüfen Sie den Entwicklungs-Quellpfad anhand der exakten Owner-Runtime, bevor Sie Workloads starten; sichern Sie jeden erforderlichen Owner-Austausch durch einen konkreten Pause- und Rollback-Plan ab. Kopieren Sie keine JavaScript-Dateien in Quellverzeichnisse und ersetzen Sie kein festes Release, während Sie behaupten, dass Backend-Source-Watching aktiviert sei.

### "Daemon already running" {#daemon-already-running}

Führen Sie `omnitron backend status` und `omnitron status` aus, um das ausliefernde Backend, dessen Owner und die laufenden Anwendungen zu identifizieren. Eine Prozess-ID allein kann nach einem Neustart keine Ownership belegen. Bei einem unterbrochenen Runtime-Update prüfen Sie den gespeicherten Plan mit `omnitron runtime update status`; dessen Beleg nennt die unterstützte Wiederherstellungsaktion. [Daemon-Lebenszyklus](./omnitron/daemon.md) · [Runtime-Updates](./omnitron/cli.md#local-runtime-updates)

### Heartbeat-/Discovery-Flapping {#heartbeat--discovery-flapping}

Identifizieren Sie die Schicht, die den Verlust gemeldet hat. `omnitron node check` testet die registrierte Node-Verbindung. Eine Anwendung, die Titan Discovery verwendet, verwaltet ihren eigenen Heartbeat und ihre eigene TTL in ihrer Registry. Vergleichen Sie die tatsächlichen Heartbeat-Abstände, die Registry-Latenz und die konfigurierte TTL, bevor Sie die Schwellenwerte ändern. [Discovery-TTL-Tuning](./titan/modules/discovery.mdx#ttl-tuning-guide)

### Build schlägt mit "broken anchor" fehl {#build-fails-with-broken-anchor}

Lumen-Markdown-Links verwenden Überschriften-Anker-IDs, die aus den Überschriften abgeleitet werden. Wenn Sie auf `#someAnchor` verlinken, die Überschrift aber `## Some long heading` lautet, ist der Anker `#some-long-heading`.

Behebung: Passen Sie den Slug an den automatisch generierten Wert an. Führen Sie den Build aus; die Warnung zeigt den aufgelösten Pfad an.

### React-Komponente rendert zu oft neu {#react-component-re-renders-too-often}

Unterscheiden Sie zunächst mithilfe des Netzwerk-Panels Ihres Browsers zwischen einem React-Render und einer Netzwerkanfrage. Netron React leitet den Cache-Schlüssel aus Service, Methode und serialisierten Argumenten ab. Ein neu allokiertes Array mit denselben Werten kann dennoch dieselbe Query identifizieren.

Wenn sich eine Anfrage wiederholt, prüfen Sie den Schlüssel, erneute Mounts der Komponente, `staleTime`, Invalidierung und Refetch-Einstellungen. Sind Schlüssel und Anfrageanzahl stabil, nutzen Sie den React-Profiler, um den State oder das übergeordnete Rendering zu finden, das sich geändert hat. [Query-Cache und Refetch-Optionen](./frontend/netron/caching.md#cache-key)

### TypeScript "Type X is not assignable to type Y" nach Server-Änderung {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Vergleichen Sie die Argumente und den Rückgabetyp des Aufrufers mit der neuen Service-Deklaration. Aktualisieren Sie den Consumer und dessen Tests entsprechend dem vorgesehenen Vertrag. Wenn Clients und Server getrennt deployt werden, führen Sie einen kompatiblen Übergang ein, bevor Sie die neue Struktur voraussetzen. [Service-Verträge](./titan/netron/services.md)

### "Maximum call stack exceeded" in der Middleware {#maximum-call-stack-exceeded-in-middleware}

Rekursive Middleware — meist eine Middleware, die `next()` aufruft und dadurch wieder in dieselbe Middleware eintritt (vergessener Guard, Endlos-Retry).

Behebung: Begrenzen Sie Retries und stellen Sie sicher, dass `next()` pro Aufruf genau einmal ausgeführt wird.

### Web-App zeigt nach dem Deployment einen ChunkLoadError {#webapp-shows-chunkloaderror-after-deploy}

Veraltetes HTML im Browser-Cache eines Benutzers versucht, gelöschte JS-Chunks aus dem vorherigen Build abzurufen.

Behebungen (kombinieren Sie beide):
1. **Frühere gehashte Chunks über Releases hinweg online halten:** Übernehmen Sie vorherige Build-Assets über `omnitron --json fleet publish-assets` (oder `carryPreviousBuildForward` / `publishLocalAssets` — siehe [Unveränderliche Pools für statische Assets](./omnitron/releases.md#immutable-static-asset-pools)) in den unveränderlichen Pool für statische Assets auf dem Host und liefern Sie bei fehlenden Assets ein echtes `404` mit `Cache-Control: no-store` statt eines SPA-HTML-Fallbacks aus.
2. **Saubere Wiederherstellung im Browser:** Verwenden Sie `useUpdateMonitor` / `isChunkLoadError` von Prism (oder einen globalen `error`/`unhandledrejection`-Listener), um die Seite einmal pro Sitzung neu zu laden, wenn ein aktives Bundle abgelöst wird.

### Host-Ingress hängt in `recoveryPending` oder Generation-Konflikt {#host-ingress-recovery-pending}

Ein unterbrochenes `omnitron infra ingress configure`, `apply`, `restore`, `rollback-takeover` oder `remove` hinterlässt ein dauerhaftes Publikations-Journal, oder ein anderer Operator hat die Host-Ingress-Generation hochgezählt, bevor Ihr Apply lief.

- Prüfen Sie zuerst den Zustand: `omnitron --json infra ingress status` (`generation`, `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Wenn `recoveryPending` nach einem Absturz oder fehlgeschlagenem Reload auf true steht, bereinigen Sie das Journal explizit mit `omnitron --json infra ingress recover`, bevor Sie ein weiteres Deployment versuchen.
- Lesen Sie bei einem Generation-Konflikt den Status erneut aus, führen Sie `infra ingress validate` mit der neuen `expectedGeneration` erneut aus und wenden Sie nur Ihr eigenes `(project, stack, app)`-Owner-Manifest an. Siehe [Host-verwalteter öffentlicher Ingress](./omnitron/infrastructure.md#host-owned-public-ingress).

### Backend-Upgrade oder lokaler Gateway-Reload nach Unterbrechung blockiert {#backend-upgrade-recovery}

- Wenn ein Kandidaten-Backend nach der Veröffentlichung seines Zertifikats fehlgeschlagen ist oder unter einem `unconfirmed`-Hold beendet wurde, prüfen Sie den Wiederherstellungsplan mit `omnitron backend installation --recovery` und `omnitron backend recover <checkpoint> --certified-candidate --check` (oder `omnitron backend recover --current-state --check`) und wenden Sie anschließend nur den passenden Review-Digest (`--review <digest>`) an. Siehe [Backend-Handoff](./omnitron/backend-handoff.md).
- Wenn ein lokaler Docker-Neustart das Gateway-Upstream-Wiring bei einem unveränderten Checkout unterbrochen hat, zeigen Sie die Vorschau der Wiederherstellung mit `omnitron stack revalidate <project> <stack> --checkout-restart` an und wenden Sie den passenden Review-Digest (`--review <sha256>`) an. Wenn Sie zusätzlich eine `lua/*.lua`-Änderung zwischen zwei verschiedenen vollständigen Git-SHAs anwenden, erstellen Sie eine Vorschau mit `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate` und wenden Sie diese mit `--review <sha256>` an.

### Redis "ECONNREFUSED" beim Dev-Start {#redis-econnrefused-on-dev-boot}

Der Infrastruktur-Container läuft nicht. Entweder:

- `omnitron up` (stellt Infrastruktur automatisch bereit).
- `omnitron infra up` (nur Infrastruktur).
- Prüfen Sie `omnitron infra status` (Alias `ps`).

### Datenbankmigration gesperrt {#database-migration-locked}

Der Runner konnte seine Migrationssperre nicht erlangen. Prüfen Sie das bereits laufende Deployment und kontrollieren Sie den Migrationsstatus für dieselbe Datenbank. In PostgreSQL identifiziert `pg_locks` die Inhaber von Advisory-Locks und `pg_stat_activity` deren Sitzungen. Sitzungsbezogene Advisory-Locks werden freigegeben, sobald die haltende Verbindung beendet wird. `pg_advisory_unlock_all()` wirkt sich nur auf die aufrufende Sitzung aus.

Lassen Sie die aktive Migration abschließen oder verwenden Sie das Wiederherstellungsverfahren des besitzenden Deployments. Sobald der Sperrinhaber fertig ist, überprüfen Sie die Migrationshistorie und Prüfsummen, bevor Sie es erneut versuchen. [Omnitron-Migrationen](./omnitron/migrations.md) · [PostgreSQL Advisory Locks](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

Der Health-Endpunkt benötigt länger als `health.timeout` (Standard: 5 s).

Ursachen:
- Die Probe führt eine echte DB-Abfrage aus — sie sollte stattdessen die zwischengespeicherte Health-Zusammenfassung verwenden.
- Ein Indikator hängt — führen Sie `omnitron health-check <app>` für den detaillierten Bericht pro Probe aus und finden Sie den langsamen Indikator.

Behebung: Cachen Sie das Health-Ergebnis vorab; legen Sie Timeouts pro Indikator fest.

### "JWT expired", obwohl Sie sich gerade angemeldet haben {#jwt-expired-but-i-just-signed-in}

Prüfen Sie die Systemzeit des Verifiers im Vergleich zum ausstellenden Service und vergleichen Sie die Claims für Ablaufzeit und Gültigkeitsbeginn des Tokens mit der konfigurierten Zeitabweichungstoleranz (Skew-Toleranz). Belassen Sie das Token in den vertrauenswürdigen Tools der Anwendung. Beheben Sie zuerst die Uhrzeitabweichung und überprüfen Sie anschließend die Lebensdauer des Access-Tokens sowie das Refresh-Handling. [Token-Ausstellung und -Rotation](./auth/token-issuance.md)

### CLI-Befehl gibt nichts zurück {#cli-command-returns-nothing}

Verwenden Sie `--json`, um die Rohausgabe anzuzeigen. Die meisten Befehle unterdrücken die Ausgabe, wenn es nichts anzuzeigen gibt.

```bash
omnitron --json status
```

### Pull-Request schlägt in der CI bei einem unabhängigen Test fehl {#pull-request-fails-ci-on-unrelated-test}

Prüfen Sie auf gemeinsam genutzten Zustand über Tests hinweg. Häufige Ursachen:
- `vi.useFakeTimers()` wird nicht zurückgesetzt — wirkt in den nächsten Test hinein.
- Singleton-Mock-Zustand — `vi.clearAllMocks()` in `beforeEach`.
- Verbliebene DB-Zeile aus einem Test ohne Rollback.
- Dateisystem-Schreibvorgänge außerhalb von `tmp/`.

Führen Sie den fehlschlagenden Test isoliert aus: `vitest run path/to/file.test.ts -t 'test name'`.

## Wo Sie als Nächstes nachsehen können {#where-to-look-next}

Falls die obigen Fragen nicht weitergeholfen haben:

| Symptom | Seite |
| ------- | ----- |
| Modulspezifisches Problem | Die Seite des Moduls → Abschnitt „Anti-Patterns“ |
| RPC- / Übertragungsproblem | [Netron-Transporte](./frontend/netron/transports.md) + [Fehler](./frontend/netron/errors.md) |
| Auth-Problem | [Auth & RBAC](./omnitron/auth-rbac.md) |
| Daemon startet nicht | [Daemon](./omnitron/daemon.md) |
| Testproblem | [Testing](./testing/index.md) |
| Langsam / hohe CPU-Last | [Observability](./omnitron/observability.md) |
| Infrastruktur (Postgres/Redis) | [Infrastruktur](./omnitron/infrastructure.md) |
| Komponente rendert falsch | [Prism-Komponenten](./frontend/prism/components.md) |
| Sie möchten einen Fix beitragen | [Mitwirken](./community/contributing.md) |

## Siehe auch {#see-also}

- [Vergleich](./comparison.md) — Hintergründe zu „Warum dieser Stack“
- [Best Practices](./omnitron/best-practices.md) — Muster, die die meisten der oben genannten Probleme verhindern
- [Architektur](./foundations/architecture.md) — wie die Schichten zusammenspielen
