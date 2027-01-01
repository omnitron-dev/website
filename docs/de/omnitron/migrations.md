---
id: "de/omnitron/migrations"
slug: "/de/docs/omnitron/migrations"
title: "Datenbankmigrationen"
description: "Datenbankmigrationen über die gemeinsame Omnitron-API und -CLI definieren, inspizieren und ausführen."
locale: "de"
canonicalId: "omnitron/migrations"
canonicalSha256: "02297672ca98cecb"
---

# Datenbankmigrationen {#database-migrations}

Verwenden Sie `@omnitron-dev/omnitron/migration` für Migrationsdefinitionen, die Ausführung und die Inspektion. `omnitron migrate` nutzt dieselbe API. Anwendungen benötigen weder eine separate Kysera-Abhängigkeit noch eine zweite Migrations-CLI.

## Mit einer Konfiguration beginnen {#start-with-one-configuration}

Installieren Sie Omnitron und den Treiber, den Ihre Anwendung verwendet. Dieses PostgreSQL-Beispiel leiht sich einen Pool über einen schlanken Adapter aus; es initialisiert weder Titan DI noch startet es den Daemon.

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

`--config path/to/config.ts` wählt eine andere Konfiguration aus. Der Standardbefehl ist `status`; die Inspektion wendet niemals Migrationen an. `--daemon` wählt explizit die Registry und Datenbank des Daemons aus. Dies lässt sich nicht mit `--config` kombinieren. `--to NAME` wendet ein inklusives Präfix an; `--steps N` ist nur für `down` gültig. Ungültige oder widersprüchliche Argumente schlagen fehl, bevor eine Datenbank geöffnet wird.

`verify` beendet sich mit Exit-Code 2 bei geänderten Definitionen, fehlenden Dateien **oder unbekannten Prüfsummen**. Eine erfolgreiche Operation beendet sich mit 0; andere Fehler verwenden einen Exit-Code ungleich null und enthalten die Ursache sowie Hinweise zur Wiederherstellung. Die JSON-Ausgabe nutzt den üblichen Omnitron-Vertrag `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Direkte Schreibvorgänge durch CLI-Migrationen erfordern eine eigenständige Lifecycle-Autorität. Verwenden Sie auf einem eingebundenen Controller den [Backend-Schemaplan](./cli.md#backend-replacement) für Schemaänderungen am Daemon. Bei einem eigenständigen Ökosystem, das Paket-Migrationsskripte bereitstellt, listet `omnitron infra migrate --dry-run` die aufgelösten Pakete in Abhängigkeitsreihenfolge auf.

## Garantien und Grenzen {#guarantees-and-limits}

| Mechanismus | Verhalten |
| --- | --- |
| Ausführung | Kysera stellt die einzige Engine bereit, einschließlich der CLI- und Titan-Kompatibilitäts-APIs |
| PostgreSQL-Locking | Eine festgepinnte Verbindung hält den Advisory Lock und führt Migrationen aus; ein Pool mit einer Verbindung funktioniert |
| Standardatomarität | Jeder Migrations-Body, jeder Verlaufseintrag und jede Prüfsumme werden gemeinsam festgeschrieben (Commit) |
| Batch-Atomarität | `transactionMode: 'batch'` führt für die gesamte Operation einen gemeinsamen Commit aus; erfordert Transaktionen und den Abbruch bei Fehlern |
| Inspektion | `status`, `inspect` und Dry-Runs legen weder Tabellen an noch übernehmen sie den Verlauf |
| Integrität | SQL-Definitionen besitzen Inhalts-Digests; beliebige Callbacks müssen eine stabile `checksum` bereitstellen |
| Rollback | Fehlende Definitionen oder fehlende `down`-Handler lehnen den gesamten Plan ab, bevor ein Rollback stattfindet |
| Wiederholung | Keine blinde Wiederholung nach einem mehrdeutigen Verbindungsfehler; prüfen Sie zuerst den dauerhaften Verlauf |
| Bereinigung | Befehle schließen ihre eigenen Verbindungen und bewahren sowohl Operations- als auch Bereinigungsfehler |

Neue Daemon-PostgreSQL- und lokale SQLite-Migrationsausführungen erfassen Prüfsummen über dieselbe Engine. Die älteren prozeduralen Daemon-Definitionen tragen deklarierte SHA-256-Quell-Digests, die in der CI gegen ihre unveränderlichen Quelldateien geprüft werden; Transpilierungs- und Installationspfade verändern sie nicht. Neue SQL-Definitionen verwenden `defineSqlMigration`, um ihren Digest direkt aus dem SQL abzuleiten.

Eine frische Datenbank muss `omnitron --json migrate up --daemon` gefolgt von `omnitron --json migrate verify --daemon` bestehen. Ältere Journalzeilen ohne Prüfsummen bleiben `unverified`: Weder eine Inspektion noch ein erneutes `up` erfindet eine historische Integrität oder ersetzt aufgezeichnete Ausführungszeiten. Bestehende Migrations-Bodies und Verläufe werden durch das Hinzufügen einer Prüfsummendeklaration nicht umgeschrieben. Das Aktualisieren eines Daemons mit diesen Deklarationen erfordert einen Guardian, der den [geprüften Metadatenübergang](./backend-handoff.md#checksum-metadata-on-existing-migrations) unterstützt. Die Kandidaten-CLI meldet einen älteren Guardian, bevor der Lifecycle-Status geändert wird; dies erfolgt getrennt von der Anwendung einer Schemamigration oder der Übernahme historischer Hashes.

PostgreSQL und SQLite unterstützen transaktionale Schemaänderungen. MySQL-DDL kann implizit committen, weshalb der Batch-Modus MySQL ablehnt. SQLite verfügt über keinen prozessübergreifenden Advisory Lock: Gleichzeitige Schreibvorgänge können mit einem Busy-Fehler fehlschlagen. Serialisieren Sie Deployments und behandeln Sie diesen Fehler explizit. Ein Prozess, der einen Treiber-Pool besitzt, muss sowohl dessen asynchrone Error-Events als auch abgelehnte Query-Promises beobachten.

Der Batch-Modus erwartet ein Root-Datenbank-Handle, keine vom Aufrufer verwaltete Transaktion. Plugin-Abschluss-Hooks laufen nach dem Commit des Batches. `MigrationHookError.applied` bedeutet, dass die Datenbankänderung festgeschrieben wurde, obwohl ihr Observer fehlgeschlagen ist: Führen Sie den Migrations-Body nicht erneut aus, um einen Observer zu reparieren.

## Eine bestehende Anwendung übernehmen {#adopt-an-existing-application}

Bewahren Sie das deployte Journal, die Versionsnamen, die Prüfsummenkodierung und die Lock-Identität. Legen Sie kein zweites Journal an und leiten Sie die Ausführung nicht aus dem Vorhandensein von Tabellen ab.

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

Text-Lock-Identitäten verwenden PostgreSQL `hashtext` und sind damit kompatibel zu Anwendungen, die zuvor `pg_advisory_xact_lock(hashtext(...))` genutzt haben. Halten Sie die Identität während eines Rolling Deployments unverändert. Neue Anwendungen verwenden eine Inline-Prüfsumme und eine monotone `execution_order`; bestehende Journale müssen explizit auf ihr tatsächliches Layout konfiguriert werden. Der Adapter lehnt eine angeforderte Sortierspalte ab, die nicht existiert. Die Verlaufsabfrage in PostgreSQL folgt dem `search_path` der Verbindung; ein explizites `schema` bindet das Journal an dieses Schema. Ein konfigurierter Prüfsummen-Sidecar wird nur bei Schreibvorgängen angelegt; eine Inspektion erstellt ihn niemals. Benutzerdefinierte `MigrationHistory`-Methoden unterstützen bestehende Speicherbeschränkungen, ohne Ausführung, Transaktionen oder Locking neu zu implementieren.

Eine historische Zeile ohne Prüfsumme ist **nicht verifiziert** (unverified) und kein Beleg für unveränderten Quellcode. Verwenden Sie nach Prüfung der angewendeten Artefakte die expliziten APIs `adoptChecksums()` oder `baseline(names)` des Runners. Beide erwerben den Migrations-Lock; keine von beiden überschreibt einen vorhandenen Digest. Eine Baseline protokolliert die Ausführung, ohne den Migrations-Body auszuführen, und erfordert daher einen Nachweis dafür, dass das Schema bereits übereinstimmt.

`createHardenedRunner` und `runMigrationCli` bewahren das bisherige Titan-Journal-, Lock- und Funktionsquell-Prüfsummenformat für bestehende Deployments. Ihr Trust-on-first-use- und Rollback-Drift-Verhalten bleiben als Kompatibilitätsrichtlinien erhalten; neue Anwendungen sollten `createMigrationRunner` verwenden. Legacy-Fehlerkonstruktoren werden als `LegacyMigrationLockError` und `LegacyMigrationChecksumError` exportiert.

## Stack-eigene Migrationen {#stack-owned-migrations}

Eine Datenbankabhängigkeit autorisiert keine Schemaänderungen. Deklarieren Sie einen Migrationseigentümer über seinen Anwendungsalias; Datenbankname und Paketverzeichnis können voneinander abweichen:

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

Eine einzelne Bindung kann ein Objekt statt eines Arrays sein. Der Typ `MigrationBinding` wird von `@omnitron-dev/omnitron` exportiert. Jedes Modul exportiert das oben gezeigte bestehende `defineMigrationConfig`. Sein Verlaufsadapter, die Prüfsummenkodierung und der Lock bleiben unabhängig; das Array legt die Ausführungsreihenfolge fest, kein zusammengeführtes Journal.

`config` ist relativ zum deklarierten `cwd` der Anwendung. Der reguläre Paket-Build muss `releaseConfig` innerhalb seines kompilierten Payloads ausgeben. Ausgewählte lokale Releases und Remote-Deployments verwenden genau diesen Bestandteil des verifizierten Artefakts. Fehlende, geänderte oder aus dem Paketpfad ausbrechende Bestandteile verweigern die Ausführung; ein importierter Alias behält das Paket seines Erzeugers. Es gibt keinen Fallback auf einen Quell-Checkout oder einen anderen Migrator.

Derselbe normalisierte Plan steuert den lokalen Start, das Remote-Deployment und die Diagnose. Vor der Bereitstellung validiert der lokale Stack Eigentümerschaft, Pfade und aufgelöste Verbindungsziele. Vor der ersten Migrationsverbindung wird jede Konfiguration importiert und ihre Definitionen werden in einem isolierten Kindprozess aufgelöst. Definitions-Factories dürfen ausschließlich Definitionen laden; `connect()` ist für die Verbindungserstellung zuständig. Die Ausführung verwendet anschließend `executeMigrationOperation` aus dem eigenen SDK der Anwendung. SQL- und Verbindungs-Callbacks können zur Laufzeit weiterhin fehlschlagen; der Preflight ist kein Beweis dafür, dass eine Migration erfolgreich sein wird.

Eine Konfiguration erhält die vollständig aufgelöste `DATABASE_URL`, einschließlich TLS- und Sitzungsoptionen. Der Datenbankpfad muss mit der deklarierten Datenbank übereinstimmen. Query-Optionen dürfen Host, Port, Datenbank oder Zugangsdaten der URL nicht ersetzen. Widersprüchliche Eigentümer desselben aufgelösten Ziels führen zur Ablehnung des Plans. Die verwaltete Vault-Auflösung bleibt Teil des bestehenden Umgebungsvertrags des Stacks; Secrets werden niemals als Befehlsargumente übergeben.

Die Migrationsvorbereitung validiert `settings.appEnv` gegen jede Anwendung im Stack, bevor Migrationseigentümer ausgewählt werden. Nicht migrierende Anwendungen können über eigene Umgebungs-Overrides verfügen; ein unbekannter Anwendungsname lehnt den Plan dennoch ab. Jeder ausgewählte Migrator erhält ausschließlich seine eigene aufgelöste Anwendungsumgebung, einschließlich verwalteter Secrets, statt der Umgebung anderer Stack-Mitglieder.

Alle angeforderten Programme werden vorbereitet, bevor eines davon ausgeführt wird. Eine fehlgeschlagene Migration blockiert die Aktivierung der Kandidaten-Anwendung, und eine unterbrochene Migration wird niemals automatisch wiederholt. Zuvor festgeschriebene Registries bleiben festgeschrieben: Es gibt keine globale Transaktion über Registries oder Datenbanken hinweg. Verwenden Sie kompatible Schemaänderungen, Backups sowie `status`/`verify`, bevor Sie entscheiden, wie fortgefahren werden soll.

Explizite Migrationseigentümer auf Remote-Stacks müssen einen eindeutigen Knoten belegen, der vor den Konsumenten verarbeitet wird. Mehrere über verschiedene Knoten verteilte Eigentümer werden vor der Bereitstellung abgelehnt: Der aktuelle Deployment-Pfad verfügt über keine globale Migrationsbarriere. Eine replizierte Anwendung wird nicht stillschweigend auf einen beliebigen Migrationseigentümer reduziert.

### Bestehende Skripte {#existing-scripts}

`migrate: true` bewahrt das konventionelle Programm `src/database/migrate.ts` → `dist/database/migrate.js` mit dem Datenbanknamen als Anwendungsalias. Bei dieser Kompatibilitätsschreibweise behält ein ausgelassenes oder Root-`cwd` den Pfad `apps/<database>` bei; ein anderes deklariertes `cwd` hat Vorrang. Das Skript erhält `DATABASE_URL` sowie die mit dem Anwendungspräfix versehenen Verbindungsfelder des ursprünglichen Erzeugers. Dieser Legacy-Vertrag kann keine URL-Query-Optionen erhalten und lehnt sie ab, statt TLS- oder Routing-Einstellungen zu verwerfen. `migrationDir`, das die Ausführung ohnehin nie gesteuert hat, wird mit dem Hinweis abgelehnt, eine explizite Bindung zu deklarieren.

Ein fehlendes oder auf `false` gesetztes Opt-in bedeutet keine Migration. Remote-Knoten leiten keine Berechtigung mehr aus `DATABASE_URL` oder dem Vorhandensein eines konventionellen Skripts ab. Boolesche Legacy-Bindungen beschreiben jeweils die lokale Datenbank jedes Knotens; verwenden Sie für eine gemeinsam genutzte Datenbank einen expliziten Eigentümer. Nicht-eigentümerseitige Knoten-Allokationen stellen die Dienste ihres Controllers niemals bereit und migrieren sie nicht.

### Vorschau und Diagnose {#preview-and-diagnosis}

Bei einem registrierten Stack laufen Migrationen über den Prüf- und Ausführungsvertrag von `OmnitronProject` im Daemon (`reviewStackMigrations`, `migrateStack`, `getStackMigration`):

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

# 5. Review and execute prepared local release migrations with a per-program ledger:
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json --dry-run
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json \
  --review <migration-digest> --request-id <operation-uuid>
```

Das Hinzufügen von `--release <id> --ledger <file>` (geordnetes JSON-Array bis zu 512 KiB pro Migrationsprogramm) leitet die Ausführung über `OmnitronProject.reviewReleaseMigrations` und `migrateRelease`. Dabei wird jedes Programm-Ledger gegen beibehaltene PostgreSQL-Bindungen validiert, höchstens eine schreibgeschützte Gateway-Mount-Änderung geprüft (`gatewayTransition`, `activationAuthorized: false`), aktive Ressourcenkonflikte werden *vor* dem Herunterfahren der Anwendung gemeldet (und unmittelbar vor der Ausführung erneut geprüft) und ein geprüfter Bypass für unbekannte Dumps wird nur bei einem nachweislich stillgelegten PostgreSQL-Container (`retiredBackup`) zugelassen.

Ein bloßes `omnitron infra migrate --stack <project>/<stack>` ohne `--dry-run`, `--status` oder sowohl `--review <sha256>` als auch `--request-id <uuid>` wird abgelehnt, bevor eine Datenbankverbindung geöffnet wird. Die Wiederverwendung einer vorhandenen `--request-id` führt niemals zu einer erneuten Ausführung einer Migration; prüfen Sie ihren Status stattdessen mit `--status <uuid>`. Das optionale `[app]` grenzt die Prüfung oder Ausführung auf einen Anwendungsalias ein. `--status` beendet sich mit einem Exit-Code ungleich null, wann immer der `state` des Belegs nicht `succeeded` ist.

Ohne `--stack` löst `omnitron infra migrate [app] [--dry-run]` in einem eigenständigen Ökosystem ohne registrierte Stack-Migrationsrichtlinie die Workspace-Pakete mit einem `migrate`-Skript auf und führt `pnpm run migrate` einmal pro Paket in Abhängigkeitsreihenfolge aus. Eine explizite Richtlinie `migrate: false` fällt niemals auf Workspace-Skripte zurück.

Die Stack-Diagnose in der Console und CLI zeigt Eigentümer und Programmverfügbarkeit an, ohne Konfigurationen auszuführen oder eine Datenbankverbindung zu öffnen. Datenbankzugriff, Schemakompatibilität und Abschluss der Migration bleiben getrennte Nachweise. Runtime-Worker sollten ihr benötigtes Schema über die schreibgeschützte Runner-API prüfen, statt beim Start DDL anzuwenden.

## Ein Rückkehr-Release vor dem ersten Schreibvorgang prüfen {#post-write-recovery}

Angenommen, ein neues Release fügt eine Spalte hinzu und beginnt, sie zu beschreiben. Die zuvor laufende Anwendung versteht die gespeicherten Zeilen möglicherweise nicht mehr. Prüfen Sie drei herausgegebene Releases, bevor Sie eine Probe (Rehearsal) planen.

| Rolle | Frage |
| --- | --- |
| `incumbent` | Welches Release bedient derzeit den Datenverkehr? |
| `candidate` | Welche Migrationsdateien fügt das vorgeschlagene Release hinzu? |
| `recovery` | Welches Rückkehr-Release kann diese Historie nach Beginn der Schreibvorgänge erhalten? |

Der serverseitige Einstiegspunkt `@omnitron-dev/omnitron/recovery-review` liest lokale Git-Quellen, Manifeste und Archive. Dieser Helfer gibt die Migrationspfade zurück, die in der QA zu prüfen sind.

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

Geben Sie `registeredRoot` als absolutes physisches Konfigurationsverzeichnis und `apps` als vollständige Liste der Artefakt-Aliase einschließlich statischer Payloads an. Jede Rolle benötigt ihr eigenes `release`, `manifestSha256`, `storeRoot` und `sourceRoot`. Verwenden Sie die herausgegebenen Manifest-Bytes und einen sauberen Quellcode-Checkout mit demselben Konfigurationspräfix wie das registrierte Projekt.

Eine Abweichung kann auf nicht erfasste Dateien, fehlende Quellen oder geänderte Prüfsummen hinweisen. Bewahren Sie die ursprünglichen Bestandsverzeichnisse auf und untersuchen Sie die betroffene Rolle. `reviewHistoricalMigrationScope` kann die historische Producer-Grenze für einen unterstützten Packer erklären. Es erteilt jedoch keine Berechtigung für das Deployment.

Derselbe Einstiegspunkt `@omnitron-dev/omnitron/recovery-review` exportiert auch die Helfer für Handler-Recovery und Transkript-Verifizierung, die während der Offline-Qualifizierung verwendet werden:

- `prepareHandlerRecovery(request)` und `stageHandlerRecoveryInputs(request, staging)` validieren und stellen Eingaben für Handler-Änderungen über die drei Rollen hinweg bereit.
- `reviewHandlerRecovery(request, proof)` prüft den bereitgestellten Recovery-Plan gegen erfasste Replay-Nachweise (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` validiert gepinnte esbuild-Profil-Eingaben (`EsbuildProfile`, `EsbuildPins`) über Release-Artefakte hinweg.
- `verifyRecoveryTranscript(input)` verifiziert ein aufgezeichnetes Recovery-Transkript gegen die erwarteten Qualifizierungsergebnisse (`RecoveryQualificationExpected`).

Eine erfolgreiche Quellcode-Prüfung lässt dennoch die Frage nach der Datenkompatibilität offen. Führen Sie die Recovery-Qualifizierungs-Pipeline in einer isolierten QA-Umgebung aus, führen Sie die neuen Schreibvorgänge durch und prüfen Sie das Rückkehr-Release anhand dieser Zeilen. Bewahren Sie die erfolgreiche Run-ID und den Probe-Commit auf. Siehe die [Anforderungen an Release-Nachweise](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/README.md#check-three-issued-releases-offline).

## Geprüfte additive PostgreSQL-Migrationen und Data-Owner {#reviewed-additive-postgres-migrations}

Reguläre `preserve`- und `seamless`-Deployment-Prüfungen lehnen Ergänzungen an der Migrationshistorie ab. Um eine geprüfte additive PostgreSQL-Migration über ein unveränderliches aktives Release **A** (Incumbent), einen vorbereiteten Kandidaten **B** und ein separates vorbereitetes Rückkehr-Release **C** (das die Migrationshistorie und statischen Dateien von B teilt und zugleich von B geschriebene Daten bedienen kann) anzuwenden, verwenden Sie `pnpm exec xec migrate-release` zusammen mit einem unabhängig auf dem Zielsystem installierten PostgreSQL-Data-Owner.

### Voraussetzungen {#reviewed-additive-prerequisites}

- Getrennte Datenbank-Logins für Anwendung und Migration mit externer Kontrolle über alle Schreibzugriffe.
- Ein verifizierter Wiederherstellungspunkt und Audit-Speicher auf dem Controller.
- Isolierte Nachweise aus vollständigen und unterbrochenen QA-Probedurchläufen (einschließlich Replay), die durch eine geprüfte Pipeline-Definition erzeugt und vor dem Enrollment geprüft wurden.
- Bestehende Deployments behalten ihre aktuelle Migrationsrichtlinie bis zum expliziten Enrollment bei; die CLI kann keinen Data-Owner auf einem Host registrieren.

### Operator-Workflow {#reviewed-additive-workflow}

1. **Ein Rückkehr-Release mit demselben SDK bereitstellen (falls erforderlich):** Verwenden Sie `pnpm exec xec recovery-handlers --dry-run` (anschließend `--review <digest>`), um geprüfte TypeScript-Handler-Ersetzungen gegen Commit B in einem privaten Git-Ref (`refs/omnitron/recovery/handlers-<review>`) bereitzustellen, exportieren Sie mit `xec recovery-export` und geben Sie mit `xec recovery-issue` heraus. Verifizieren Sie historische Migrationsprogramme des aktiven Releases unabhängig mit `reviewRegistryCliRelease` aus `@omnitron-dev/omnitron/recovery-review`.
2. **Release-Satz qualifizieren:** `pnpm exec xec migrate-release plan` schreibt eine manuelle Pipeline-Definition für die Releases A, B und C sowie den Protocol-3-Probe-Commit (geben Sie `--approval` und `--approval-sha256` bei Verwendung eines Handler-Deltas konsistent über `plan`, `enrollment`, `review` und `apply` an).
3. **Enrollment-Eingaben exportieren und vergleichen:** Nach erfolgreichem Abschluss der QA-Pipeline exportiert `pnpm exec xec migrate-release enrollment` den Qualifizierungs-Digest und den Owner-Fingerabdruck (`deploymentAuthorized: false`), bevor der Data-Owner des Hosts gebunden wird.
4. **Prüfen und anwenden:** Führen Sie `pnpm exec xec migrate-release review` aus, prüfen Sie den zurückgegebenen `digest` und führen Sie anschließend `pnpm exec xec migrate-release apply` mit `--review <digest>` und einer neuen kleingeschriebenen `--operation-id <uuid>` aus.

| Disposition | Bedeutung |
| --- | --- |
| `accepted` | Kandidat B hat die Verifizierung und stabile Betriebsbereitschaft (`3` aufeinanderfolgende gesunde Zeitfenster) bestanden. |
| `returned` | Das aktive Release A wurde auf dem ursprünglichen verifizierten Schema fortgesetzt, oder Rückkehr-Release C hat die Verifizierung auf dem fortgeschriebenen Schema bestanden. |
| `cancelled` | Die anfängliche Schreibsperre (Writer Fence) wurde mit dem Nachweis keiner Änderung abgelehnt. |
| `held` | Es existiert keine nachgewiesene nächste Aktion; bewahren Sie die Reservierung auf und prüfen Sie den Status über `xec migrate-release status --operation-id <uuid>`. |

### Data-Owner-API — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` exportiert die hostseitigen PostgreSQL-Data-Owner-Primitive, die von eingebundenen Zielsystemen verwendet werden (`OmnitronPreservedDataOwner` über einen privaten `0600`-Unix-Socket unter `$OMNITRON_HOME/migration-owner/owner.sock`):

| Export | Zuständigkeit |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Bindet einen genehmigten `MigrationContext` (`qualification`, `layout`), eine Operations-UUID, `MigrationDataHost` und `PostgresMigrationStore` an den lokalen authentifizierten Netron-Owner-Socket |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Sperrt PostgreSQL-Schreibrollen datenbankübergreifend und liest den Barrier-Status |
| `PostgresMigrationStore` / `observePostgresMigration` | Persistiert dauerhafte Befehlsquittungen, verifiziert monatliche Partitionen und beobachtet den physischen Schema- und Historiestatus |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Führt geprüfte Preserved-Migration-Übergänge aus und berechnet kanonische SHA-256-Prüf-Digests |
| `reviewRegistryCliRelease` | Verifiziert historische, über die Registry herausgegebene Migrationsprogramme gegen Quellcode-, SDK- und Lockfile-Pins (`RegistryCliReleaseRequest`) |

Siehe den [Vertrag für installierte Data-Owner](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/PRESERVED-MIGRATIONS.md) für Fehlermodi, Abgleichregeln und Recovery-Grenzen.

## Programmatische Nutzung und Zuständigkeitsgrenzen {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` ist die wiederverwendbare Operationsebene der CLI. Sie übernimmt die Verbindungsbereinigung und gibt Integritätsinformationen zurück. Direkte Runner stellen `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` und `adoptChecksums` bereit. `createMigrationRunnerWithPlugins` fügt Lifecycle-Hooks hinzu, ohne die Ausführungs-Engine zu verändern. Verwenden Sie `migrationSqlClient(db)` für parametrisiertes SQL auf der aktuellen Verbindung des Runners. `loadMigrationFiles(directory)` teilt den Node-Dateilader mit der Kompatibilitäts-CLI und erhält explizit exportierte Prüfsummen. `migrationLockKey(databaseName)` bildet die historische Lock-Identität dieser CLI für Startup-Hooks nach; behalten Sie dieselbe Identität über alle Einstiegspunkte hinweg bei.

Kysera bleibt unabhängig installierbar und ist für die Persistenzmechanismen zuständig. Titan ergänzt DI, Verbindungs-Lifecycle und den umgebenden Transaktionskontext. Omnitron fügt betriebliche Standardwerte, Befehle und Diagnostik hinzu. Anwendungen sind für Schemaänderungen und domänenspezifische Datentransformationen verantwortlich. Die Console konsumiert RPC-Ergebnisse; sie besitzt keine Migrations-Engine und hält niemals Datenbank-Zugangsdaten.

Informationen zur Wiederherstellung und Benachrichtigungszustellung finden Sie unter [Betriebsdiagnostik](diagnostics.md).
