---
id: "de/omnitron/migrations"
slug: "/de/docs/omnitron/migrations"
title: "Datenbankmigrationen"
description: "Datenbankmigrationen über die gemeinsame Omnitron-API und -CLI definieren, prüfen und ausführen."
locale: "de"
canonicalId: "omnitron/migrations"
canonicalSha256: "99f600798d795dd6"
---

# Datenbankmigrationen {#database-migrations}

Verwenden Sie `@omnitron-dev/omnitron/migration` für Migrationsdefinitionen, deren Ausführung und Prüfung. `omnitron migrate` nutzt dieselbe API. Anwendungen benötigen weder eine separate Kysera-Abhängigkeit noch eine zweite Migrations-CLI.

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

`--config path/to/config.ts` wählt eine andere Konfiguration aus. Der Standardbefehl ist `status`; eine Prüfung wendet niemals Migrationen an. `--daemon` wählt explizit die Registry und Datenbank des Daemons aus und lässt sich nicht mit `--config` kombinieren. `--to NAME` wendet ein inklusives Präfix an; `--steps N` ist nur für `down` gültig. Ungültige oder widersprüchliche Argumente schlagen fehl, bevor eine Datenbank geöffnet wird.

`verify` beendet sich mit Exit-Code 2 bei geänderten Definitionen, fehlenden Dateien **oder unbekannten Prüfsummen**. Ein erfolgreicher Vorgang endet mit 0; andere Fehler verwenden einen Exit-Code ungleich null und enthalten die Ursache sowie Hinweise zur Behebung. Die JSON-Ausgabe folgt dem üblichen Omnitron-Vertrag `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Direkte Schreibvorgänge durch CLI-Migrationen erfordern eine eigenständige Lifecycle-Autorität. Verwenden Sie auf einem eingebundenen Controller den [Backend-Schema-Plan](./cli.md#backend-replacement) für Schemaänderungen am Daemon. Bei einem eigenständigen Ökosystem, das Paket-Migrationsskripte bereitstellt, listet `omnitron infra migrate --dry-run` die aufgelösten Pakete in Abhängigkeitsreihenfolge auf.

## Garantien und Grenzen {#guarantees-and-limits}

| Mechanismus | Verhalten |
| --- | --- |
| Ausführung | Kysera besitzt die einzige Engine, einschließlich CLI und Titan-Kompatibilitäts-APIs |
| PostgreSQL-Locking | Eine fest zugeordnete Verbindung hält den Advisory Lock und führt Migrationen aus; ein Pool mit einer Verbindung funktioniert |
| Standard-Atomarität | Jeder Migrationsrumpf, Verlaufseintrag und jede Prüfsumme werden gemeinsam committet |
| Batch-Atomarität | `transactionMode: 'batch'` committet den gesamten Vorgang gemeinsam; erfordert Transaktionen und Abbruch bei Fehlern |
| Prüfung | `status`, `inspect` und Probeläufe erstellen keine Tabellen und übernehmen keinen Verlauf |
| Integrität | SQL-Definitionen besitzen Inhalts-Digests; beliebige Callbacks müssen eine stabile `checksum` bereitstellen |
| Rollback | Fehlende Definitionen oder fehlende `down`-Handler lehnen den gesamten Plan vor jedem Rollback ab |
| Wiederholung | Kein blindes Wiederholen nach einem mehrdeutigen Verbindungsfehler; prüfen Sie zuerst den dauerhaften Verlauf |
| Bereinigung | Befehle schließen ihre eigenen Verbindungen und bewahren sowohl Ausführungs- als auch Bereinigungsfehler |

Neue Daemon-PostgreSQL- und lokale SQLite-Migrationsausführungen zeichnen Prüfsummen über dieselbe Engine auf. Die älteren prozeduralen Daemon-Definitionen tragen deklarierte SHA-256-Quell-Digests, die in der CI gegen ihre unveränderlichen Quelldateien geprüft werden; Transpilierung und Installationspfade verändern sie nicht. Neue SQL-Definitionen nutzen `defineSqlMigration`, um ihren Digest direkt aus dem SQL abzuleiten.

Eine frische Datenbank muss `omnitron --json migrate up --daemon` gefolgt von `omnitron --json migrate verify --daemon` bestehen. Ältere Journal-Zeilen ohne Prüfsummen bleiben `unverified`: Weder eine Prüfung noch ein weiteres `up` erfindet nachträgliche Integrität oder ersetzt aufgezeichnete Ausführungszeiten. Bestehende Migrationsrümpfe und der Verlauf werden durch das Hinzufügen einer Prüfsummen-Deklaration nicht umgeschrieben. Das Aktualisieren eines Daemons mit diesen Deklarationen erfordert einen Guardian, der den [geprüften Metadaten-Übergang](./backend-handoff.md#checksum-metadata-on-existing-migrations) unterstützt. Die Kandidaten-CLI meldet einen älteren Guardian, bevor der Lifecycle-Zustand geändert wird; dies ist getrennt von der Anwendung einer Schemamigration oder der Übernahme historischer Hashes.

PostgreSQL und SQLite unterstützen transaktionale Schemaänderungen. MySQL-DDL kann implizit committen, weshalb der Batch-Modus MySQL ablehnt. SQLite besitzt keinen prozessübergreifenden Advisory Lock: Gleichzeitige Schreibzugriffe können mit einem Busy-Fehler fehlschlagen. Serialisieren Sie Deployments und behandeln Sie diesen Fehler explizit. Ein Prozess, dem ein Treiber-Pool gehört, muss sowohl dessen asynchrone Fehlerereignisse als auch abgelehnte Query-Promises beobachten.

Der Batch-Modus erwartet ein Root-Datenbank-Handle, keine vom Aufrufer gehaltene Transaktion. Plugin-Abschluss-Hooks laufen, nachdem der Batch committet wurde. `MigrationHookError.applied` bedeutet, dass die Datenbankänderung committet wurde, obwohl ihr Observer fehlgeschlagen ist: Führen Sie den Migrationsrumpf nicht erneut aus, um einen Observer zu reparieren.

## Bestehende Anwendung übernehmen {#adopt-an-existing-application}

Bewahren Sie das deployte Journal, die Versionsnamen, die Prüfsummen-Kodierung und die Lock-Identität. Erstellen Sie kein zweites Journal und leiten Sie eine Ausführung nicht aus dem Vorhandensein von Tabellen ab.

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

Text-Lock-Identitäten verwenden PostgreSQL-`hashtext` und sind kompatibel mit Anwendungen, die zuvor `pg_advisory_xact_lock(hashtext(...))` verwendet haben. Behalten Sie die Identität während eines Rolling Deployments unverändert bei. Neue Anwendungen verwenden eine Inline-Prüfsumme und eine monotone `execution_order`; bestehende Journale müssen explizit auf ihr tatsächliches Layout umstellen. Der Adapter lehnt eine angeforderte Sortierspalte ab, die nicht existiert. Die PostgreSQL-Verlaufssuche folgt dem `search_path` der Verbindung; ein explizites `schema` fixiert das Journal auf dieses Schema. Ein konfigurierter Prüfsummen-Sidecar wird nur bei Schreibvorgängen angelegt; eine Prüfung erstellt ihn niemals. Benutzerdefinierte `MigrationHistory`-Methoden unterstützen bestehende Speichereinschränkungen, ohne Ausführung, Transaktionen oder Locking neu zu implementieren.

Eine historische Zeile ohne Prüfsumme ist **unverified** und kein Beweis für unveränderten Quellcode. Verwenden Sie nach Prüfung der angewendeten Artefakte die expliziten Runner-APIs `adoptChecksums()` oder `baseline(names)`. Beide übernehmen den Migrations-Lock; keine überschreibt einen bestehenden Digest. Eine Baseline zeichnet die Ausführung auf, ohne den Migrationsrumpf auszuführen, und erfordert daher den Nachweis, dass das Schema bereits übereinstimmt.

`createHardenedRunner` und `runMigrationCli` bewahren das frühere Titan-Journal-, Lock- und Funktionsquell-Prüfsummenformat für bestehende Deployments. Ihr Trust-on-first-use- und Rollback-Drift-Verhalten bleiben Kompatibilitätsrichtlinien; neue Anwendungen sollten `createMigrationRunner` verwenden. Legacy-Fehlerkonstruktoren werden als `LegacyMigrationLockError` und `LegacyMigrationChecksumError` exportiert.

## Stack-eigene Migrationen {#stack-owned-migrations}

Eine Datenbankabhängigkeit autorisiert keine Schemaänderungen. Deklarieren Sie einen Migrationseigentümer über seinen Anwendungs-Alias; Datenbankname und Paketverzeichnis können sich unterscheiden:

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

Eine einzelne Bindung kann anstelle eines Arrays auch ein Objekt sein. Der Typ `MigrationBinding` wird aus `@omnitron-dev/omnitron` exportiert. Jedes Modul exportiert das oben gezeigte bestehende `defineMigrationConfig`. Sein Verlaufsadapter, seine Prüfsummen-Kodierung und sein Lock bleiben unabhängig; das Array legt die Ausführungsreihenfolge fest, kein zusammengeführtes Journal.

`config` ist relativ zum deklarierten `cwd` der Anwendung. Der reguläre Paket-Build muss `releaseConfig` innerhalb seiner kompilierten Nutzlast ausgeben. Ausgewählte lokale Releases und entfernte Deployments verwenden genau dieses Element des verifizierten Artefakts. Fehlende, geänderte oder ausbrechende Elemente verweigern die Ausführung; ein importierter Alias behält das Paket seines Produzenten. Es gibt keinen Fallback auf einen Quellcode-Checkout oder einen anderen Migrator.

Derselbe normalisierte Plan steuert lokalen Start, entferntes Deployment und Diagnose. Vor dem Provisioning validiert der lokale Stack Eigentümerschaft, Pfade und aufgelöste Verbindungsziele. Vor der ersten Migrationsverbindung wird jede Konfiguration importiert und ihre Definitionen werden in einem isolierten Kindprozess aufgelöst. Definitions-Factories dürfen ausschließlich Definitionen laden; `connect()` ist für die Verbindungserstellung zuständig. Die Ausführung verwendet anschließend `executeMigrationOperation` aus dem eigenen SDK der Anwendung. SQL- und Verbindungs-Callbacks können zur Laufzeit weiterhin fehlschlagen; ein Preflight ist kein Beweis dafür, dass eine Migration erfolgreich sein wird.

Eine Konfiguration erhält die vollständig aufgelöste `DATABASE_URL` einschließlich TLS- und Session-Optionen. Der Datenbankpfad muss mit der deklarierten Datenbank übereinstimmen. Query-Optionen können Host, Port, Datenbank oder Zugangsdaten der URL nicht ersetzen. Widersprüchliche Eigentümer desselben aufgelösten Ziels lehnen den Plan ab. Die verwaltete Vault-Auflösung bleibt Teil des bestehenden Umgebungsvertrags des Stacks; Geheimnisse werden niemals als Befehlsargumente übergeben.

Die Migrationsvorbereitung validiert `settings.appEnv` gegen jede Anwendung im Stack, bevor Migrationseigentümer ausgewählt werden. Nicht migrierende Anwendungen können eigene Umgebungsüberschreibungen besitzen; ein unbekannter Anwendungsname lehnt den Plan dennoch ab. Jeder ausgewählte Migrator erhält ausschließlich seine eigene aufgelöste Anwendungsumgebung einschließlich verwalteter Geheimnisse, nicht jedoch die Umgebung anderer Stack-Mitglieder.

Alle angeforderten Programme werden vorbereitet, bevor eines ausgeführt wird. Eine fehlgeschlagene Migration blockiert die Aktivierung der Kandidaten-Anwendung, und eine unterbrochene Migration wird niemals automatisch wiederholt. Zuvor committete Registries bleiben committet: Es gibt keine globale Transaktion über Registries oder Datenbanken hinweg. Nutzen Sie kompatible Schemaänderungen, Backups sowie `status`/`verify`, bevor Sie entscheiden, wie fortgefahren wird.

Explizite Migrationseigentümer auf entfernten Stacks müssen einen eindeutigen Node belegen, der vor Konsumenten verarbeitet wird. Mehrere über verschiedene Nodes verteilte Eigentümer werden vor dem Provisioning abgelehnt: Der aktuelle Deployment-Pfad verfügt über keine globale Migrationsbarriere. Eine replizierte Anwendung wird nicht stillschweigend auf einen beliebigen Migrationseigentümer reduziert.

### Bestehende Skripte {#existing-scripts}

`migrate: true` bewahrt das konventionelle Programm `src/database/migrate.ts` → `dist/database/migrate.js`, mit dem Datenbanknamen als Anwendungs-Alias. Bei dieser Kompatibilitätsschreibweise behält ein weggelassenes oder Root-`cwd` `apps/<database>` bei; ein anderes deklariertes `cwd` hat Vorrang. Das Skript erhält `DATABASE_URL` sowie die app-präfigierten Verbindungsfelder des ursprünglichen Produzenten. Dieser Legacy-Vertrag kann URL-Query-Optionen nicht bewahren und lehnt sie ab, anstatt TLS- oder Routing-Einstellungen zu verwerfen. `migrationDir`, das die Ausführung nie gesteuert hat, wird mit dem Hinweis abgelehnt, eine explizite Bindung zu deklarieren.

Ein fehlendes oder auf `false` gesetztes Opt-in bedeutet keine Migration. Entfernte Nodes leiten die Berechtigung nicht mehr aus `DATABASE_URL` oder dem Vorhandensein eines konventionellen Skripts ab. Legacy-Boolesche-Bindungen beschreiben die lokale Datenbank jedes Nodes; verwenden Sie für eine gemeinsam genutzte Datenbank einen expliziten Eigentümer. Node-Zuweisungen ohne Eigentümerschaft provisionieren oder migrieren niemals die Dienste ihres Controllers.

### Vorschau und Diagnose {#preview-and-diagnosis}

Für einen registrierten Stack laufen Migrationen über den Prüfungs- und Ausführungsvertrag `OmnitronProject` des Daemons (`reviewStackMigrations`, `migrateStack`, `getStackMigration`):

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

Das Hinzufügen von `--release <id> --ledger <file>` (geordnetes JSON-Array bis zu 512 KiB pro Migrationsprogramm) leitet über `OmnitronProject.reviewReleaseMigrations` und `migrateRelease` weiter, validiert jedes Programm-Ledger gegen beibehaltene PostgreSQL-Bindungen, prüft höchstens eine schreibgeschützte Gateway-Mount-Änderung (`gatewayTransition`, `activationAuthorized: false`), meldet aktive Ressourcenkonflikte *vor* dem Herunterfahren der Anwendung (und prüft unmittelbar vor der Ausführung erneut) und lässt eine geprüfte Umgehung bei unbekanntem Dump nur auf einem nachweislich stillgelegten PostgreSQL-Container (`retiredBackup`) zu.

Ein reines `omnitron infra migrate --stack <project>/<stack>` ohne `--dry-run`, `--status` oder sowohl `--review <sha256>` als auch `--request-id <uuid>` wird abgelehnt, bevor irgendeine Datenbankverbindung geöffnet wird. Die Wiederverwendung einer bestehenden `--request-id` führt eine Migration niemals erneut aus; prüfen Sie ihren Zustand stattdessen mit `--status <uuid>`. Optionales `[app]` grenzt die Prüfung oder Ausführung auf einen Anwendungs-Alias ein. `--status` beendet sich mit einem Wert ungleich null, wann immer `state` der Quittung nicht `succeeded` ist.

Ohne `--stack` auf einem eigenständigen Ökosystem ohne registrierte Stack-Migrationsrichtlinie löst `omnitron infra migrate [app] [--dry-run]` Workspace-Pakete mit einem `migrate`-Skript auf und führt `pnpm run migrate` einmal pro Paket in Abhängigkeitsreihenfolge aus. Eine explizite Richtlinie `migrate: false` fällt niemals auf Workspace-Skripte zurück.

Die Stack-Diagnose in Console und CLI zeigt Eigentümer und Programmverfügbarkeit an, ohne Konfigurationen auszuführen oder eine Datenbankverbindung zu öffnen. Datenbankzugriff, Schemakompatibilität und Migrationsabschluss bleiben getrennte Nachweise. Runtime-Worker sollten ihr benötigtes Schema über die schreibgeschützte Runner-API prüfen, anstatt beim Start DDL anzuwenden.

## Ein Rückkehr-Release vor dem ersten Schreibvorgang prüfen {#post-write-recovery}

Angenommen, ein neues Release fügt eine Spalte hinzu und beginnt, in diese zu
schreiben. Die zuvor laufende Anwendung versteht die gespeicherten Zeilen
möglicherweise nicht mehr. Prüfen Sie drei veröffentlichte Releases, bevor Sie
eine Generalprobe planen.

| Rolle | Frage |
| --- | --- |
| `incumbent` | Welches Release bedient aktuell den Traffic? |
| `candidate` | Welche Migrationsdateien fügt das vorgeschlagene Release hinzu? |
| `recovery` | Welches Rückkehr-Release kann diese Historie nach Beginn der Schreibvorgänge bewahren? |

Der serverseitige Einstiegspunkt `@omnitron-dev/omnitron/recovery-review` liest
lokale Git-Quellen, Manifeste und Archive ein. Dieser Helper gibt die
Migrationspfade zurück, die in der QA untersucht werden müssen.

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

Übergeben Sie `registeredRoot` als absolutes physisches Konfigurationsverzeichnis
und `apps` als vollständige Liste der Artefakt-Aliase, einschließlich
statischer Payloads. Jede Rolle benötigt ein eigenes `release`,
`manifestSha256`, `storeRoot` und `sourceRoot`. Verwenden Sie die
veröffentlichten Manifest-Bytes sowie einen sauberen Source-Checkout mit
demselben Konfigurationspräfix wie das registrierte Projekt.

Eine Abweichung kann auf nicht erfasste Dateien, fehlende Quellen oder geänderte
Prüfsummen hinweisen. Bewahren Sie die ursprünglichen Bestandsverzeichnisse auf
und untersuchen Sie die betroffene Rolle. `reviewHistoricalMigrationScope` kann
die historische Producer-Grenze für einen unterstützten Packer erklären. Eine
Berechtigung für das Deployment erteilt die Funktion nicht.

Derselbe Einstiegspunkt `@omnitron-dev/omnitron/recovery-review` exportiert
außerdem die Hilfsfunktionen zur Handler-Wiederherstellung und
Transkriptverifizierung, die während der Offline-Qualifizierung verwendet werden:

- `prepareHandlerRecovery(request)` und `stageHandlerRecoveryInputs(request, staging)`
  validieren Eingaben für Handler-Änderungen über die drei Rollen hinweg und
  stellen sie für das Staging bereit.
- `reviewHandlerRecovery(request, proof)` prüft den bereitgestellten
  Wiederherstellungsplan gegen erfasste Replay-Nachweise (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` validiert festgelegte esbuild-Profil-Eingaben
  (`EsbuildProfile`, `EsbuildPins`) über Release-Artefakte hinweg.
- `verifyRecoveryTranscript(input)` verifiziert ein aufgezeichnetes
  Wiederherstellungs-Transkript anhand der erwarteten Qualifizierungsergebnisse
  (`RecoveryQualificationExpected`).

Eine erfolgreiche Quellcode-Prüfung lässt dennoch eine Frage zur
Datenkompatibilität offen. Führen Sie die Recovery-Qualifizierungs-Pipeline in
einer isolierten QA-Umgebung aus, testen Sie die neuen Schreibvorgänge und
prüfen Sie das Rückkehr-Release gegen diese Zeilen. Bewahren Sie die
erfolgreiche Run-ID und den Probe-Commit auf (`probeCommit` akzeptiert
vollständige 40-stellige SHA-1- oder 64-stellige SHA-256-Git-OIDs in
Kleinbuchstaben sowohl in der Console als auch in `reviewedDeploymentRecovery`).
Weitere Informationen finden Sie in den [Anforderungen an Release-Nachweise](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/README.md#check-three-issued-releases-offline).

## Geprüfte additive PostgreSQL-Migrationen und Data Owner {#reviewed-additive-postgres-migrations}

Reguläre `preserve`- und `seamless`-Deployment-Prüfungen lehnen Ergänzungen an
der Migrationshistorie ab. Um eine geprüfte additive PostgreSQL-Migration über
ein unveränderliches aktives Release **A** (Incumbent), einen vorbereiteten
Kandidaten **B** und ein separates vorbereitetes Rückkehr-Release **C** (das die
Migrationshistorie und statischen Dateien von B teilt und gleichzeitig von B
geschriebene Daten bedienen kann) anzuwenden, verwenden Sie
`pnpm exec xec migrate-release` zusammen mit einem unabhängig installierten
PostgreSQL-Data-Owner auf dem Zielsystem.

### Voraussetzungen {#reviewed-additive-prerequisites}

- Getrennte Datenbank-Logins für Anwendung und Migrationen mit externer
  Kontrolle über alle schreibenden Prozesse.
- Ein verifizierter Wiederherstellungspunkt und ein Audit-Speicher auf dem
  Controller.
- Isolierte Nachweise einer vollständigen sowie einer unterbrochenen
  QA-Generalprobe (einschließlich Replay), die durch eine geprüfte
  Pipeline-Definition erzeugt und vor der Einbindung überprüft wurden.
- Bestehende Deployments behalten ihre aktuelle Migrationsrichtlinie bei, bis
  sie explizit eingebunden werden; die CLI kann keinen Data Owner auf einem Host
  registrieren.

### Workflow für Operatoren {#reviewed-additive-workflow}

1. **Ein Rückkehr-Release mit demselben SDK bereitstellen (falls erforderlich):**
   Verwenden Sie `pnpm exec xec recovery-handlers --dry-run` (danach
   `--review <digest>`), um geprüfte TypeScript-Handler-Ersetzungen gegen
   Commit B in einer privaten Git-Ref (`refs/omnitron/recovery/handlers-<review>`)
   bereitzustellen, mit `xec recovery-export` zu exportieren und mit
   `xec recovery-issue` auszustellen. Verifizieren Sie historische
   Migrationsprogramme des Incumbents unabhängig mit `reviewRegistryCliRelease`
   aus `@omnitron-dev/omnitron/recovery-review`.
2. **Release-Set qualifizieren:** `pnpm exec xec migrate-release plan` schreibt
   eine manuelle Pipeline-Definition für die Releases A, B und C sowie den
   Protocol-3-Probe-Commit (fügen Sie `--approval` und `--approval-sha256`
   konsistent über `plan`, `enrollment`, `review` und `apply` hinzu, wenn ein
   Handler-Delta verwendet wird).
3. **Enrollment-Eingaben exportieren und vergleichen:** Nachdem die QA-Pipeline
   erfolgreich war, exportiert `pnpm exec xec migrate-release enrollment` den
   Qualifizierungs-Digest und den Owner-Fingerabdruck
   (`deploymentAuthorized: false`), bevor der Data Owner des Hosts gebunden wird.
4. **Prüfen und anwenden:** Führen Sie `pnpm exec xec migrate-release review`
   aus, prüfen Sie den zurückgegebenen `digest` und führen Sie anschließend
   `pnpm exec xec migrate-release apply` mit `--review <digest>` und einer
   frischen `--operation-id <uuid>` in Kleinbuchstaben aus.

| Disposition | Bedeutung |
| --- | --- |
| `accepted` | Kandidat B hat die Verifizierung und die stabile Einsatzbereitschaft (`3` aufeinanderfolgende gesunde Zeitfenster) bestanden. |
| `returned` | Incumbent A wurde auf dem ursprünglichen verifizierten Schema wiederaufgenommen, oder Rückkehr-Release C hat die Verifizierung auf dem fortgeschrittenen Schema bestanden. |
| `cancelled` | Die anfängliche Schreiber-Sperre (Writer Fence) wurde mit dem Nachweis abgelehnt, dass keine Änderung stattgefunden hat. |
| `held` | Es existiert keine nachgewiesene nächste Aktion; bewahren Sie die Reservierung auf und prüfen Sie den Zustand über `xec migrate-release status --operation-id <uuid>`. |

### Data-Owner-API — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` exportiert die hostseitigen
PostgreSQL-Data-Owner-Primitive, die von eingebundenen Zielsystemen verwendet
werden (`OmnitronPreservedDataOwner` über einen privaten `0600`-Unix-Socket
unter `$OMNITRON_HOME/migration-owner/owner.sock`):

| Export | Zuständigkeit |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Bindet einen genehmigten `MigrationContext` (`qualification`, `layout`), eine Operations-UUID, `MigrationDataHost` und `PostgresMigrationStore` an den lokalen authentifizierten Netron-Owner-Socket |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Sperrt schreibende PostgreSQL-Rollen über Datenbanken hinweg und liest den Barrier-Status aus |
| `PostgresMigrationStore` / `observePostgresMigration` | Speichert dauerhafte Befehlsquittungen, verifiziert monatliche Partitionen und beobachtet den physischen Schema-/Historiestatus |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Führt geprüfte Preserved-Migration-Übergänge aus und berechnet kanonische SHA-256-Review-Digests |
| `reviewRegistryCliRelease` | Verifiziert historische über die Registry veröffentlichte Migrationsprogramme anhand von Source-, SDK- und Lockfile-Pins (`RegistryCliReleaseRequest`) |

Weitere Informationen zu Fehlerszenarien, Abstimmungsregeln und
Wiederherstellungsgrenzen finden Sie im [Vertrag für installierte Data Owner](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/PRESERVED-MIGRATIONS.md).

## Programmatische Nutzung und Zuständigkeitsgrenzen {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` ist die wiederverwendbare
Operationsschicht der CLI. Sie übernimmt die Bereinigung von Verbindungen und
gibt Integritätsinformationen zurück. Direkte Runner stellen `up`, `upTo`,
`down`, `reset`, `inspect`, `baseline` und `adoptChecksums` bereit.
`createMigrationRunnerWithPlugins` fügt Lifecycle-Hooks hinzu, ohne die
Ausführungs-Engine zu verändern. Verwenden Sie `migrationSqlClient(db)` für
parametrisiertes SQL auf der aktuellen Verbindung des Runners.
`loadMigrationFiles(directory)` teilt sich den Node-Dateilader mit der
Kompatibilitäts-CLI und bewahrt explizit exportierte Prüfsummen.
`migrationLockKey(databaseName)` bildet die historische Lock-Identität dieser
CLI für Startup-Hooks nach; behalten Sie über alle Einstiegspunkte hinweg
dieselbe Identität bei.

Kysera bleibt unabhängig installierbar und verantwortet Persistenzmechanismen.
Titan ergänzt DI, Verbindungs-Lifecycle und den umgebenden Transaktionskontext.
Omnitron ergänzt betriebliche Standardwerte, Befehle und Diagnosen. Anwendungen
verantworten Schemaänderungen und domänenspezifische Datentransformationen. Die
Console konsumiert RPC-Ergebnisse; sie besitzt keine Migrations-Engine und hält
niemals Datenbank-Zugangsdaten.

Informationen zur Wiederherstellung und Benachrichtigungszustellung finden Sie
unter [Betriebsdiagnose](diagnostics.md).
