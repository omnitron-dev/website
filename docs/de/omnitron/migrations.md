---
id: "de/omnitron/migrations"
slug: "/de/docs/omnitron/migrations"
title: "Datenbankmigrationen"
description: "Definieren, inspizieren und führen Sie Datenbankmigrationen über die gemeinsame Omnitron-API und -CLI aus."
locale: "de"
canonicalId: "omnitron/migrations"
canonicalSha256: "2151783160b26999"
---

# Datenbankmigrationen {#database-migrations}

Verwenden Sie `@omnitron-dev/omnitron/migration` für Migrationsdefinitionen, deren Ausführung und Inspektion. `omnitron migrate` nutzt dieselbe API. Anwendungen benötigen weder eine separate Kysera-Abhängigkeit noch eine zweite Migrations-CLI.

## Mit einer Konfiguration beginnen {#start-with-one-configuration}

Installieren Sie Omnitron und den von Ihrer Anwendung verwendeten Treiber. Dieses PostgreSQL-Beispiel leiht einen Pool über einen schlanken Adapter aus; es initialisiert weder Titan DI noch startet es den Daemon.

```typescript title="omnitron.migrations.ts"
import { Pool } from 'pg';
import {
  defineMigrationConfig, defineSqlMigration, createPostgresMigrationDatabase,
} from '@omnitron-dev/omnitron/migration';
import { describeError } from '@omnitron-dev/omnitron/diagnostics';

export default defineMigrationConfig({
  name: 'application',
  migrations: [
    defineSqlMigration('001_widgets',
      'CREATE TABLE widgets (id integer PRIMARY KEY, label text NOT NULL)',
      'DROP TABLE widgets'),
  ],
  async connect() {
    const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1,
      connectionTimeoutMillis: 5_000 });
    pool.on('error', error => console.error(describeError(error)));
    const db = createPostgresMigrationDatabase(pool);
    return { db, close: async () => { try { await db.destroy(); } finally { await pool.end(); } } };
  },
});
```

```bash
omnitron migrate status
omnitron migrate up --dry-run
omnitron migrate up
omnitron --json migrate verify
omnitron migrate down --steps 1
```

`--config path/to/config.ts` wählt eine andere Konfiguration aus. Der Standardbefehl ist `status`; eine Inspektion wendet niemals Migrationen an. `--daemon` wählt explizit die Registry und Datenbank des Daemons aus. Es kann nicht mit `--config` kombiniert werden. `--to NAME` wendet ein inklusives Präfix an; `--steps N` ist nur für `down` gültig. Ungültige oder widersprüchliche Argumente schlagen fehl, bevor eine Datenbank geöffnet wird.

`verify` beendet sich mit Exit-Code 2 bei geänderten Definitionen, fehlenden Dateien **oder unbekannten Prüfsummen**. Eine erfolgreiche Operation wird mit 0 beendet; andere Fehler verwenden einen Exit-Code ungleich null und enthalten die Ursache sowie Hinweise zur Wiederherstellung. Die JSON-Ausgabe verwendet den regulären Omnitron-Vertrag `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Direkte CLI-Migrationsschreibvorgänge erfordern eine eigenständige Lifecycle-Autorität. Auf einem eingebundenen Controller verwenden Sie für Daemon-Schemaänderungen den [Backend-Schemaplan](./cli.md#backend-replacement). Für ein eigenständiges Ökosystem, das Paket-Migrationsskripte bereitstellt, listet `omnitron infra migrate --dry-run` die aufgelösten Pakete in Abhängigkeitsreihenfolge auf.

## Garantien und Grenzen {#guarantees-and-limits}

| Mechanismus | Verhalten |
| --- | --- |
| Ausführung | Kysera stellt die einzige Engine bereit, einschließlich CLI und Titan-Kompatibilitäts-APIs |
| PostgreSQL-Locking | Eine fest zugewiesene Verbindung hält den Advisory Lock und führt Migrationen aus; ein Pool mit einer Verbindung funktioniert |
| Standard-Atomizität | Jeder Migrationsrumpf, Historieneintrag und jede Prüfsumme werden gemeinsam per Commit festgeschrieben |
| Batch-Atomizität | `transactionMode: 'batch'` schreibt die gesamte Operation gemeinsam fest; erfordert Transaktionen und Abbruch bei Fehlern |
| Inspektion | `status`, `inspect` und Dry-Runs erstellen keine Tabellen und übernehmen keine Historie |
| Integrität | SQL-Definitionen besitzen Inhalts-Digests; beliebige Callbacks müssen eine stabile `checksum` bereitstellen |
| Rollback | Fehlende Definitionen oder fehlende `down`-Handler lehnen den gesamten Plan vor jedem Rollback ab |
| Wiederholung | Keine blinde Wiederholung nach einem unklaren Verbindungsfehler; prüfen Sie zuerst die persistente Historie |
| Bereinigung | Befehle schließen ihre eigenen Verbindungen und bewahren sowohl Operations- als auch Bereinigungsfehler |

Neue Daemon-PostgreSQL- und lokale SQLite-Migrationsausführungen erfassen Prüfsummen über dieselbe Engine. Die älteren prozeduralen Daemon-Definitionen tragen deklarierte SHA-256-Quell-Digests, die in der CI gegen ihre unveränderlichen Quelldateien geprüft werden; Transpilierungs- und Installationspfade verändern sie nicht. Neue SQL-Definitionen verwenden `defineSqlMigration`, um ihren Digest direkt aus dem SQL abzuleiten.

Eine frische Datenbank muss `omnitron --json migrate up --daemon` gefolgt von `omnitron --json migrate verify --daemon` bestehen. Ältere Journaleinträge ohne Prüfsummen bleiben `unverified`: Weder eine Inspektion noch ein weiteres `up` erfindet historische Integrität oder ersetzt aufgezeichnete Ausführungszeiten. Bestehende Migrationsrümpfe und die Historie werden durch das Hinzufügen einer Prüfsummendeklaration nicht umgeschrieben. Das Aktualisieren eines Daemons mit diesen Deklarationen erfordert einen Guardian, der den [geprüften Metadatenübergang](./backend-handoff.md#checksum-metadata-on-existing-migrations) unterstützt. Die Kandidaten-CLI meldet einen älteren Guardian, bevor der Lifecycle-Zustand geändert wird; dies ist getrennt vom Anwenden einer Schemamigration oder der Übernahme historischer Hashes.

PostgreSQL und SQLite unterstützen transaktionale Schemaänderungen. MySQL-DDL kann implizit committen, daher lehnt der Batch-Modus MySQL ab. SQLite besitzt keinen prozessübergreifenden Advisory Lock: Gleichzeitige Schreibzugriffe können mit einem Busy-Fehler fehlschlagen. Serialisieren Sie Deployments und behandeln Sie diesen Fehler explizit. Ein Prozess, der einen Treiber-Pool besitzt, muss sowohl dessen asynchrone Fehlerereignisse als auch abgelehnte Query-Promises überwachen.

Der Batch-Modus erwartet ein Root-Datenbank-Handle, keine vom Aufrufer verwaltete Transaktion. Plugin-Abschluss-Hooks laufen, nachdem der Batch festgeschrieben wurde. `MigrationHookError.applied` bedeutet, dass die Datenbankänderung festgeschrieben wurde, obwohl ihr Observer fehlgeschlagen ist: Führen Sie den Migrationsrumpf nicht erneut aus, um einen Observer zu reparieren.

## Eine bestehende Anwendung übernehmen {#adopt-an-existing-application}

Behalten Sie das bereitgestellte Journal, die Versionsnamen, die Prüfsummenkodierung und die Lock-Identität bei. Erstellen Sie kein zweites Journal und leiten Sie eine Ausführung nicht allein aus vorhandenen Tabellen ab.

```typescript
import { createMigrationRunner, createMigrationHistory } from '@omnitron-dev/omnitron/migration';

const runner = createMigrationRunner(db, migrations, {
  advisoryLockKey: 'application.schema',
  history: createMigrationHistory({
    tableName: 'schema_migrations', keyColumn: 'version', keyType: 'integer',
    executedAtColumn: 'applied_at', checksumTable: 'schema_migration_checksums',
  }),
});
```

Textbasierte Lock-Identitäten verwenden PostgreSQL `hashtext` und sind damit kompatibel zu Anwendungen, die zuvor `pg_advisory_xact_lock(hashtext(...))` genutzt haben. Behalten Sie die Identität während eines Rolling Deployments unverändert bei. Neue Anwendungen nutzen eine Inline-Prüfsumme und ein monotones `execution_order`; bestehende Journale müssen ihr tatsächliches Layout explizit aktivieren. Der Adapter lehnt eine angeforderte Sortierspalte ab, wenn diese nicht existiert. Die Historiensuche in PostgreSQL folgt dem `search_path` der Verbindung; ein explizites `schema` bindet das Journal an dieses Schema. Ein konfigurierter Prüfsummen-Sidecar wird nur bei Schreibvorgängen erstellt; eine Inspektion erstellt ihn niemals. Benutzerdefinierte `MigrationHistory`-Methoden unterstützen bestehende Speicherbeschränkungen, ohne Ausführung, Transaktionen oder Locking neu zu implementieren.

Ein historischer Eintrag ohne Prüfsumme ist **unverifiziert**, kein Nachweis für unveränderten Quellcode. Verwenden Sie nach Prüfung der angewendeten Artefakte die expliziten APIs `adoptChecksums()` oder `baseline(names)` des Runners. Beide erwerben den Migrations-Lock; keine von beiden überschreibt einen vorhandenen Digest. Eine Baseline zeichnet die Ausführung auf, ohne den Migrationsrumpf auszuführen, und erfordert daher den Nachweis, dass das Schema bereits übereinstimmt.

`createHardenedRunner` und `runMigrationCli` bewahren das bisherige Titan-Journal-, Lock- und Funktionsquell-Prüfsummenformat für bestehende Deployments. Das Trust-on-first-use- und Rollback-Drift-Verhalten bleiben Kompatibilitätsrichtlinien; neue Anwendungen sollten `createMigrationRunner` verwenden. Legacy-Fehlerkonstruktoren werden als `LegacyMigrationLockError` und `LegacyMigrationChecksumError` exportiert.

## Stack-verwaltete Migrationen {#stack-owned-migrations}

Eine Datenbankabhängigkeit berechtigt noch nicht zu Schemaänderungen. Deklarieren Sie einen Migrationseigentümer über seinen Anwendungs-Alias; Datenbankname und Paketverzeichnis können voneinander abweichen:

```typescript
apps: [{ name: 'api-service', cwd: 'apps/api', bootstrap: 'src/bootstrap.ts' }],
infrastructure: {
  services: {
    postgres: {
      preset: 'postgres',
      config: {
        databases: {
          api: {
            migrate: [
              {
                app: 'api-service',
                config: 'src/database/portal.migrations.ts',
                releaseConfig: 'dist/database/portal.migrations.js',
              },
              {
                app: 'api-service',
                config: 'src/database/market.migrations.ts',
                releaseConfig: 'dist/database/market.migrations.js',
              },
            ],
          },
        },
      },
    },
  },
}
```

Eine einzelne Bindung kann statt eines Arrays auch ein Objekt sein. Der Typ `MigrationBinding` wird aus `@omnitron-dev/omnitron` exportiert. Jedes Modul exportiert das oben gezeigte bestehende `defineMigrationConfig`. Sein Historien-Adapter, die Prüfsummenkodierung und der Lock bleiben unabhängig; das Array legt die Ausführungsreihenfolge fest, kein zusammengeführtes Journal.

`config` ist relativ zum deklarierten `cwd` der Anwendung angegeben. Der reguläre Paket-Build muss `releaseConfig` innerhalb seines kompilierten Payloads ausgeben. Ausgewählte lokale Releases und Remote-Deployments verwenden genau dieses Element des verifizierten Artefakts. Fehlende, geänderte oder aus dem Verzeichnis ausbrechende Elemente verweigern die Ausführung; ein importierter Alias behält das Paket seines Erzeugers bei. Es gibt keinen Fallback auf einen Quell-Checkout oder einen anderen Migrator.

Derselbe normalisierte Plan steuert den lokalen Start, das Remote-Deployment und die Diagnose. Vor der Provisionierung validiert der lokale Stack Eigentümerschaft, Pfade und aufgelöste Verbindungsziele. Vor der ersten Migrationsverbindung wird jede Konfiguration in einem isolierten Kindprozess importiert und ihre Definitionen werden aufgelöst. Definitions-Factories dürfen ausschließlich Definitionen laden; `connect()` ist für die Verbindungserstellung zuständig. Die Ausführung nutzt anschließend `executeMigrationOperation` aus dem eigenen SDK der Anwendung. SQL- und Verbindungs-Callbacks können zur Laufzeit weiterhin fehlschlagen; der Preflight ist kein Beweis dafür, dass eine Migration erfolgreich sein wird.

Eine Konfiguration erhält die vollständig aufgelöste `DATABASE_URL`, einschließlich TLS- und Sitzungsoptionen. Der Datenbankpfad muss mit der deklarierten Datenbank übereinstimmen. Query-Optionen können Host, Port, Datenbank oder Zugangsdaten der URL nicht überschreiben. Widersprüchliche Eigentümer desselben aufgelösten Ziels führen zur Ablehnung des Plans. Die Auflösung aus dem verwalteten Vault bleibt Teil des bestehenden Umgebungsvertrags des Stacks; Secrets werden niemals als Befehlsargumente übertragen.

Die Migrationsvorbereitung validiert `settings.appEnv` gegen jede Anwendung im Stack, bevor Migrationseigentümer ausgewählt werden. Nicht migrierende Anwendungen dürfen eigene Umgebungsüberschreibungen besitzen; ein unbekannter Anwendungsname führt dennoch zur Ablehnung des Plans. Jeder ausgewählte Migrator erhält ausschließlich seine eigene aufgelöste Anwendungsumgebung einschließlich verwalteter Secrets und nicht die Umgebung anderer Stack-Mitglieder.

Alle angeforderten Programme werden vorbereitet, bevor eines ausgeführt wird. Eine fehlgeschlagene Migration blockiert die Aktivierung der Kandidatenanwendung, und eine unterbrochene Migration wird niemals automatisch wiederholt. Zuvor festgeschriebene Registries bleiben festgeschrieben: Es gibt keine globale Transaktion über mehrere Registries oder Datenbanken hinweg. Verwenden Sie kompatible Schemaänderungen, Backups sowie `status`/`verify`, bevor Sie entscheiden, wie fortgefahren wird.

Explizite Migrationseigentümer auf Remote-Stacks müssen einen eindeutigen Node belegen, der vor den Konsumenten verarbeitet wird. Mehrere über verschiedene Nodes verteilte Eigentümer werden vor der Provisionierung abgelehnt: Der aktuelle Deployment-Pfad besitzt keine globale Migrationsbarriere. Eine replizierte Anwendung wird nicht stillschweigend auf einen beliebigen Migrationseigentümer reduziert.

### Bestehende Skripte {#existing-scripts}

`migrate: true` bewahrt das konventionelle Programm `src/database/migrate.ts` → `dist/database/migrate.js` mit dem Datenbanknamen als Anwendungs-Alias. Bei dieser Kompatibilitätsschreibweise behält ein ausgelassenes oder Root-`cwd` den Pfad `apps/<database>` bei; ein anderes deklariertes `cwd` hat Vorrang. Das Skript erhält `DATABASE_URL` sowie die mit dem App-Präfix versehenen Verbindungsfelder des ursprünglichen Erzeugers. Dieser Legacy-Vertrag kann URL-Query-Optionen nicht bewahren und lehnt sie ab, statt TLS- oder Routing-Einstellungen zu verwerfen. `migrationDir`, das die Ausführung ohnehin nie gesteuert hat, wird mit dem Hinweis abgelehnt, eine explizite Bindung zu deklarieren.

Ein fehlendes oder auf false gesetztes Opt-in bedeutet keine Migration. Remote-Nodes leiten keine Berechtigung mehr aus `DATABASE_URL` oder dem Vorhandensein eines konventionellen Skripts ab. Boolesche Legacy-Bindungen beschreiben die lokale Datenbank jedes Nodes; verwenden Sie für eine gemeinsam genutzte Datenbank einen expliziten Eigentümer. Nicht-eigentümerseitige Node-Allokationen provisionieren oder migrieren niemals die Dienste ihres Controllers.

### Vorschau und Diagnose {#preview-and-diagnosis}

Für einen registrierten Stack laufen Migrationen über den Review- und Ausführungsvertrag von `OmnitronProject` des Daemons (`reviewStackMigrations`, `migrateStack`, `getStackMigration`):

```bash
# 1. Inspect resolved owners, migration bindings and review digest without DB writes:
omnitron --json infra migrate --stack sample/dev --dry-run

# 2. Stop applications while keeping database infrastructure online:
omnitron --json stack stop sample dev --keep-infrastructure --dry-run
omnitron --json stack stop sample dev --keep-infrastructure --review <stop-digest>

# 3. Execute that exact reviewed plan with a fresh operation UUID:
omnitron --json infra migrate --stack sample/dev \
  --review <migration-digest> \
  --request-id <operation-uuid>

# 4. Inspect an existing operation receipt without executing or releasing it:
omnitron --json infra migrate --stack sample/dev --status <operation-uuid>
```

Ein bloßes `omnitron infra migrate --stack <project>/<stack>` ohne `--dry-run`, `--status` oder sowohl `--review <sha256>` als auch `--request-id <uuid>` wird abgelehnt, bevor eine Datenbankverbindung geöffnet wird. Die Wiederverwendung einer bestehenden `--request-id` spielt eine Migration niemals erneut ab; prüfen Sie stattdessen ihren Zustand mit `--status <uuid>`. Das optionale `[app]` grenzt das Review oder die Ausführung auf einen Anwendungs-Alias ein. `--status` beendet sich mit einem Exit-Code ungleich null, sobald der `state` des Belegs nicht `succeeded` ist.

Ohne `--stack` löst `omnitron infra migrate [app] [--dry-run]` in einem eigenständigen Ökosystem ohne registrierte Stack-Migrationsrichtlinie Workspace-Pakete mit einem `migrate`-Skript auf und führt `pnpm run migrate` einmal pro Paket in Abhängigkeitsreihenfolge aus. Eine explizite Richtlinie `migrate: false` fällt niemals auf Workspace-Skripte zurück.

Console- und CLI-Stack-Diagnose zeigen Eigentümer und Programmverfügbarkeit an, ohne Konfigurationen auszuführen oder eine Datenbankverbindung zu öffnen. Datenbankzugriff, Schemakompatibilität und Migrationsabschluss bleiben getrennte Nachweise. Runtime-Worker sollten ihr erforderliches Schema über die schreibgeschützte Runner-API prüfen, anstatt beim Start DDL anzuwenden.

## Ein Rückkehr-Release vor dem ersten Schreibvorgang prüfen {#post-write-recovery}

Angenommen, ein neues Release fügt eine Spalte hinzu und beginnt, diese zu beschreiben. Die zuvor laufende Anwendung versteht die gespeicherten Zeilen möglicherweise nicht mehr. Prüfen Sie drei veröffentlichte Releases, bevor Sie eine Generalprobe planen.

| Rolle | Frage |
| --- | --- |
| `incumbent` | Welches Release bedient derzeit den Traffic? |
| `candidate` | Welche Migrationsdateien fügt das vorgeschlagene Release hinzu? |
| `recovery` | Welches Rückkehr-Release kann diese Historie nach Beginn der Schreibvorgänge bewahren? |

Der serverseitige Einstiegspunkt `@omnitron-dev/omnitron/recovery-review` liest lokale Git-Quellen, Manifeste und Archive. Dieser Helfer gibt die in der QA zu prüfenden Migrationspfade zurück.

```typescript
import {
  reviewPostWriteRecovery,
  type RecoveryReviewRequest,
} from '@omnitron-dev/omnitron/recovery-review';

export async function migrationsToRehearse(input: RecoveryReviewRequest) {
  const review = await reviewPostWriteRecovery(input);
  return review.addedMigrations;
}
```

Geben Sie `registeredRoot` als absolutes physisches Konfigurationsverzeichnis und `apps` als vollständige Liste der Artefakt-Aliase einschließlich statischer Payloads an. Jede Rolle benötigt eigene Werte für `release`, `manifestSha256`, `storeRoot` und `sourceRoot`. Verwenden Sie die ausgegebenen Manifest-Bytes und einen sauberen Source-Checkout mit demselben Konfigurationspräfix wie beim registrierten Projekt.

Eine Abweichung kann nicht aufgezeichnete Dateien, fehlende Quellen oder geänderte Prüfsummen aufdecken. Bewahren Sie die ursprünglichen Bestandsdaten auf und untersuchen Sie die betroffene Rolle. `reviewHistoricalMigrationScope` kann die historische Producer-Grenze für einen unterstützten Packer erklären. Eine Berechtigung für ein Deployment erteilt die Funktion nicht.

Derselbe Einstiegspunkt `@omnitron-dev/omnitron/recovery-review` exportiert außerdem die Helfer zur Handler-Wiederherstellung und Transkript-Verifizierung, die während der Offline-Qualifizierung verwendet werden:

- `prepareHandlerRecovery(request)` und `stageHandlerRecoveryInputs(request, staging)` validieren Handler-Änderungseingaben über alle drei Rollen hinweg und stellen sie bereit.
- `reviewHandlerRecovery(request, proof)` prüft den bereitgestellten Wiederherstellungsplan anhand erfasster Replay-Nachweise (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` validiert festgepinnte esbuild-Profileingaben (`EsbuildProfile`, `EsbuildPins`) über Release-Artefakte hinweg.
- `verifyRecoveryTranscript(input)` verifiziert ein aufgezeichnetes Wiederherstellungstranskript anhand erwarteter Qualifizierungsergebnisse (`RecoveryQualificationExpected`).

Selbst bei einer erfolgreichen Quellcode-Prüfung bleibt die Frage der Datenkompatibilität offen. Führen Sie die Recovery-Qualifizierungs-Pipeline in einer isolierten QA-Umgebung aus, testen Sie die neuen Schreibvorgänge und prüfen Sie das Rückkehr-Release gegen diese Zeilen. Bewahren Sie die erfolgreiche Run-ID und den Probe-Commit auf. Siehe die [Anforderungen an Release-Nachweise](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/README.md#check-three-issued-releases-offline).

## Geprüfte additive PostgreSQL-Migrationen und Data Owner {#reviewed-additive-postgres-migrations}

Reguläre `preserve`- und `seamless`-Deployment-Prüfungen lehnen Ergänzungen an der Migrationshistorie ab. Um eine geprüfte additive PostgreSQL-Migration über ein unveränderliches aktives Release **A** (Incumbent), einen vorbereiteten Kandidaten **B** und ein separates vorbereitetes Rückkehr-Release **C** (das die Migrationshistorie und statischen Dateien von B teilt und von B geschriebene Daten verarbeiten kann) anzuwenden, verwenden Sie `pnpm exec xec migrate-release` zusammen mit einem unabhängig installierten PostgreSQL Data Owner auf dem Zielsystem.

### Voraussetzungen {#reviewed-additive-prerequisites}

- Getrennte Datenbank-Logins für Anwendung und Migration mit externer Kontrolle über alle Schreiber.
- Ein verifizierter Wiederherstellungspunkt und Audit-Speicher auf dem Controller.
- Isolierte Nachweise aus vollständigen und unterbrochenen QA-Generalproben (einschließlich Replay), die durch eine geprüfte Pipeline-Definition erzeugt und vor dem Enrollment geprüft wurden.
- Bestehende Deployments behalten ihre aktuelle Migrationsrichtlinie bei, bis sie explizit registriert (enrolled) werden; die CLI kann keinen Data Owner auf einem Host registrieren.

### Operator-Workflow {#reviewed-additive-workflow}

1. **Ein Same-SDK-Rückkehr-Release bereitstellen (bei Bedarf):** Verwenden Sie `pnpm exec xec recovery-handlers --dry-run` (anschließend `--review <digest>`), um geprüfte TypeScript-Handler-Ersetzungen gegen Commit B in einem privaten Git-Ref (`refs/omnitron/recovery/handlers-<review>`) bereitzustellen, exportieren Sie sie mit `xec recovery-export` und geben Sie sie mit `xec recovery-issue` aus. Verifizieren Sie historische Migrationsprogramme des Incumbent unabhängig mit `reviewRegistryCliRelease` aus `@omnitron-dev/omnitron/recovery-review`.
2. **Release-Set qualifizieren:** `pnpm exec xec migrate-release plan` schreibt eine manuelle Pipeline-Definition für die Releases A, B und C sowie den Protocol-3-Probe-Commit (geben Sie `--approval` und `--approval-sha256` einheitlich bei `plan`, `enrollment`, `review` und `apply` an, wenn Sie ein Handler-Delta verwenden).
3. **Enrollment-Eingaben exportieren und abgleichen:** Nachdem die QA-Pipeline erfolgreich war, exportiert `pnpm exec xec migrate-release enrollment` den Qualifizierungs-Digest und den Owner-Fingerprint (`deploymentAuthorized: false`), bevor der Data Owner des Hosts gebunden wird.
4. **Prüfen und anwenden:** Führen Sie `pnpm exec xec migrate-release review` aus, prüfen Sie den zurückgegebenen `digest` und führen Sie anschließend `pnpm exec xec migrate-release apply` mit `--review <digest>` und einer neuen kleingeschriebenen `--operation-id <uuid>` aus.

| Disposition | Bedeutung |
| --- | --- |
| `accepted` | Kandidat B hat die Verifizierung und die stabile Bereitschaft (`3` aufeinanderfolgende fehlerfreie Fenster) bestanden. |
| `returned` | Incumbent A hat auf dem ursprünglichen verifizierten Schema wiederaufgenommen, oder Rückkehr-Release C hat die Verifizierung auf dem fortgeschriebenen Schema bestanden. |
| `cancelled` | Die anfängliche Schreiber-Sperre (Writer Fence) wurde mit dem Nachweis keiner Änderung abgelehnt. |
| `held` | Es existiert keine nachgewiesene nächste Aktion; bewahren Sie die Reservierung auf und prüfen Sie den Zustand über `xec migrate-release status --operation-id <uuid>`. |

### Data-Owner-API — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` exportiert die hostseitigen PostgreSQL-Data-Owner-Primitive, die von registrierten Zielsystemen verwendet werden (`OmnitronPreservedDataOwner` über einen privaten `0600`-Unix-Socket unter `$OMNITRON_HOME/migration-owner/owner.sock`):

| Export | Zuständigkeit |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Einen freigegebenen `MigrationContext` (`qualification`, `layout`), eine Operations-UUID, `MigrationDataHost` und `PostgresMigrationStore` an den lokalen authentifizierten Netron-Owner-Socket binden |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | PostgreSQL-Schreiberrollen datenbankübergreifend absperren und den Barrier-Zustand auslesen |
| `PostgresMigrationStore` / `observePostgresMigration` | Dauerhafte Befehlsquittungen persistieren, monatliche Partitionen verifizieren und den physischen Schema-/Historienzustand beobachten |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Geprüfte Preserved-Migration-Übergänge ausführen und kanonische SHA-256-Review-Digests berechnen |
| `reviewRegistryCliRelease` | Historische über die Registry ausgegebene Migrationsprogramme gegen Quell-, SDK- und Lockfile-Pins verifizieren (`RegistryCliReleaseRequest`) |

Siehe den [Vertrag des installierten Data Owners](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/PRESERVED-MIGRATIONS.md) für Fehlermodi, Abgleichregeln und Wiederherstellungsgrenzen.

## Programmatische Nutzung und Zuständigkeitsgrenzen {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` ist die wiederverwendbare Operationsschicht der CLI. Sie übernimmt das Aufräumen von Verbindungen und gibt Integritätsinformationen zurück. Direkte Runner stellen `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` und `adoptChecksums` bereit. `createMigrationRunnerWithPlugins` fügt Lifecycle-Hooks hinzu, ohne die Ausführungs-Engine zu verändern. Verwenden Sie `migrationSqlClient(db)` für parametrisiertes SQL auf der aktuellen Verbindung des Runners. `loadMigrationFiles(directory)` teilt den Node-Dateilader mit der Kompatibilitäts-CLI und behält explizit exportierte Prüfsummen bei. `migrationLockKey(databaseName)` reproduziert die historische Lock-Identität dieser CLI für Startup-Hooks; behalten Sie über alle Einstiegspunkte hinweg dieselbe Identität bei.

Kysera bleibt unabhängig installierbar und verantwortet die Persistenzmechanismen. Titan ergänzt DI, Verbindungs-Lifecycle und den umgebenden Transaktionskontext. Omnitron ergänzt operative Standardwerte, Befehle und Diagnosen. Anwendungen verantworten Schemaänderungen und domänenspezifische Datentransformationen. Die Console konsumiert RPC-Ergebnisse; sie besitzt keine Migrations-Engine und hält niemals Datenbank-Zugangsdaten.

Für Wiederherstellung und Benachrichtigungszustellung siehe [Operative Diagnosen](diagnostics.md).
