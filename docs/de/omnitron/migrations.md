---
id: "de/omnitron/migrations"
slug: "/de/docs/omnitron/migrations"
title: "Datenbankmigrationen"
description: "Definieren, inspizieren und führen Sie Datenbankmigrationen über die gemeinsame Omnitron-API und CLI aus."
locale: "de"
canonicalId: "omnitron/migrations"
canonicalSha256: "762a339a356e5260"
---

# Datenbankmigrationen {#database-migrations}

Verwenden Sie `@omnitron-dev/omnitron/migration` für Migrationsdefinitionen,
deren Ausführung und Inspektion. `omnitron migrate` nutzt dieselbe API.
Anwendungen benötigen weder eine separate Kysera-Abhängigkeit noch eine zweite
Migrations-CLI.

## Mit einer Konfiguration starten {#start-with-one-configuration}

Installieren Sie Omnitron und den von Ihrer Anwendung verwendeten Treiber.
Dieses PostgreSQL-Beispiel leiht sich einen Pool über einen schlanken Adapter;
es initialisiert weder Titan DI noch startet es den Daemon.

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

`--config path/to/config.ts` wählt eine andere Konfiguration aus. Der
Standardbefehl lautet `status`; eine Inspektion wendet niemals Migrationen an.
`--daemon` wählt explizit die Registry und Datenbank des Daemons aus und kann
nicht mit `--config` kombiniert werden. `--to NAME` wendet ein inklusives Präfix
an; `--steps N` ist nur für `down` gültig. Ungültige oder widersprüchliche
Argumente schlagen fehl, bevor eine Datenbank geöffnet wird.

`verify` beendet sich bei geänderten Definitionen, fehlenden Dateien **oder
unbekannten Prüfsummen** mit Exit-Code 2. Ein erfolgreicher Vorgang endet mit 0;
andere Fehler verwenden einen Exit-Code ungleich null und enthalten die Ursache
sowie Hinweise zur Wiederherstellung. Die JSON-Ausgabe nutzt den regulären
Omnitron-Vertrag `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Direkte Schreibvorgänge durch CLI-Migrationen erfordern eine eigenständige
Lifecycle-Autorität. Auf einem registrierten Controller verwenden Sie für
Daemon-Schemaänderungen den [Backend-Schemaplan](./cli.md#backend-replacement).
Für ein eigenständiges Ökosystem, das Paket-Migrationsskripte bereitstellt,
listet `omnitron infra migrate --dry-run` die aufgelösten Pakete in
Abhängigkeitsreihenfolge auf.

## Garantien und Grenzen {#guarantees-and-limits}

| Mechanismus | Verhalten |
| --- | --- |
| Ausführung | Kysera besitzt die einzige Engine, einschließlich CLI- und Titan-Kompatibilitäts-APIs |
| PostgreSQL-Locking | Eine fest zugewiesene Verbindung hält den Advisory Lock und führt Migrationen aus; ein Pool mit einer Verbindung funktioniert |
| Standard-Atomizität | Jeder Migrationsrumpf, Historien-Eintrag und jede Prüfsumme werden gemeinsam committet |
| Batch-Atomizität | `transactionMode: 'batch'` committet den gesamten Vorgang gemeinsam; erfordert Transaktionen und Abbruch bei Fehlern |
| Inspektion | `status`, `inspect` und Dry-Runs legen keine Tabellen an und übernehmen keine Historie |
| Integrität | SQL-Definitionen besitzen Inhalts-Digests; beliebige Callbacks müssen eine stabile `checksum` bereitstellen |
| Rollback | Fehlende Definitionen oder fehlende `down`-Handler lehnen den gesamten Plan vor jedem Rollback ab |
| Wiederholung | Kein blindes Wiederholen nach einem unklaren Verbindungsfehler; prüfen Sie zuerst die persistierte Historie |
| Bereinigung | Befehle schließen ihre eigenen Verbindungen und bewahren sowohl Ausführungs- als auch Bereinigungsfehler auf |

Neue Daemon-Migrationen auf PostgreSQL und lokale SQLite-Migrationen erfassen
Prüfsummen über dieselbe Engine. Die älteren prozeduralen Daemon-Definitionen
tragen deklarierte SHA-256-Quell-Digests, die in der CI gegen ihre
unveränderlichen Quelldateien geprüft werden; Transpilierungs- und
Installationspfade ändern diese nicht. Neue SQL-Definitionen verwenden
`defineSqlMigration`, um ihren Digest direkt aus dem SQL abzuleiten.

Eine neue Datenbank muss `omnitron --json migrate up --daemon` gefolgt von
`omnitron --json migrate verify --daemon` bestehen. Ältere Journal-Einträge
ohne Prüfsummen bleiben `unverified`: Weder eine Inspektion noch ein erneutes
`up` erfindet nachträglich eine historische Integrität oder ersetzt
aufgezeichnete Ausführungszeiten. Bestehende Migrationsrümpfe und die Historie
werden durch das Hinzufügen einer Prüfsummen-Deklaration nicht umgeschrieben.
Das Aktualisieren eines Daemons mit diesen Deklarationen erfordert einen
Guardian, der den
[geprüften Metadatenübergang](./backend-handoff.md#checksum-metadata-on-existing-migrations)
unterstützt. Die Kandidaten-CLI meldet einen älteren Guardian, bevor der
Lifecycle-Status geändert wird; dies ist getrennt von der Anwendung einer
Schemamigration oder der Übernahme historischer Hashes.

PostgreSQL und SQLite unterstützen transaktionale Schemaänderungen. MySQL-DDL
kann implizit committen, weshalb der Batch-Modus MySQL ablehnt. SQLite verfügt
über keinen prozessübergreifenden Advisory Lock: Gleichzeitige Schreibprozesse
können mit einem Busy-Fehler fehlschlagen. Serialisieren Sie Deployments und
behandeln Sie diesen Fehler explizit. Ein Prozess, der einen Treiber-Pool
besitzt, muss sowohl dessen asynchrone Fehler-Events als auch abgelehnte
Query-Promises überwachen.

Der Batch-Modus erwartet ein Root-Datenbank-Handle, keine vom Aufrufer
verwaltete Transaktion. Plugin-Abschluss-Hooks laufen, nachdem der Batch
committet wurde. `MigrationHookError.applied` bedeutet, dass die
Datenbankänderung committet wurde, obwohl ihr Observer fehlgeschlagen ist:
Führen Sie den Migrationsrumpf nicht erneut aus, um einen Observer zu
reparieren.

## Bestehende Anwendung übernehmen {#adopt-an-existing-application}

Bewahren Sie das bereits bereitgestellte Journal, die Versionsnamen, die
Prüfsummen-Kodierung und die Lock-Identität. Legen Sie kein zweites Journal an
und schließen Sie nicht aus vorhandenen Tabellen auf bereits erfolgte
Ausführungen.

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

Text-Lock-Identitäten verwenden PostgreSQL `hashtext` und sind kompatibel mit
Anwendungen, die zuvor `pg_advisory_xact_lock(hashtext(...))` genutzt haben.
Lassen Sie die Identität während eines Rolling Deployments unverändert. Neue
Anwendungen nutzen eine Inline-Prüfsumme und eine monoton steigende
`execution_order`; bestehende Journale müssen explizit ihr tatsächliches Layout
angeben. Der Adapter lehnt eine angeforderte Sortierspalte ab, wenn diese nicht
existiert. Die Historiensuche in PostgreSQL folgt dem `search_path` der
Verbindung; ein explizites `schema` bindet das Journal fest an dieses Schema.
Ein konfigurierter Prüfsummen-Sidecar wird nur bei Schreibvorgängen angelegt;
eine Inspektion erstellt ihn niemals. Benutzerdefinierte
`MigrationHistory`-Methoden unterstützen bestehende Speicherbeschränkungen, ohne
Ausführung, Transaktionen oder Locking neu implementieren zu müssen.

Ein historischer Eintrag ohne Prüfsumme gilt als **unverifiziert** und ist
kein Nachweis für unveränderten Quellcode. Verwenden Sie nach der Prüfung der
angewendeten Artefakte die expliziten Runner-APIs `adoptChecksums()` oder
`baseline(names)`. Beide erwerben den Migrations-Lock und keine von beiden
überschreibt einen vorhandenen Digest. Eine Baseline protokolliert eine
Ausführung, ohne den Migrationsrumpf auszuführen, und erfordert daher den
Nachweis, dass das Schema bereits übereinstimmt.

`createHardenedRunner` und `runMigrationCli` erhalten das bisherige
Titan-Journal-, Lock- und Funktionsquellen-Prüfsummenformat für bestehende
Deployments. Das zugehörige Trust-on-First-Use- und Rollback-Drift-Verhalten
bleibt als Kompatibilitätsrichtlinie bestehen; neue Anwendungen sollten
`createMigrationRunner` verwenden. Legacy-Fehlerkonstruktoren werden als
`LegacyMigrationLockError` und `LegacyMigrationChecksumError` exportiert.

## Stack-verwaltete Migrationen {#stack-owned-migrations}

Eine Datenbankabhängigkeit autorisiert noch keine Schemaänderungen.
Deklarieren Sie einen Migrations-Owner über seinen Anwendungsalias;
Datenbankname und Paketverzeichnis können dabei voneinander abweichen:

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

Ein einzelnes Binding kann statt eines Arrays auch ein Objekt sein. Der Typ
`MigrationBinding` wird aus `@omnitron-dev/omnitron` exportiert. Jedes Modul
exportiert das oben gezeigte `defineMigrationConfig`. Sein Historien-Adapter,
seine Prüfsummen-Kodierung und sein Lock bleiben unabhängig; das Array legt die
Ausführungsreihenfolge fest, kein zusammengeführtes Journal.

`config` ist relativ zum deklarierten `cwd` der Anwendung. Der reguläre
Paket-Build muss `releaseConfig` innerhalb seines kompilierten Payloads
ausgeben. Ausgewählte lokale Releases und Remote-Deployments verwenden genau
dieses Element des verifizierten Artefakts. Fehlende, geänderte oder aus dem Pfad
ausbrechende Elemente verweigern die Ausführung; ein importierter Alias behält
das Paket seines Erzeugers bei. Es gibt keinen Fallback auf einen
Quellcode-Checkout oder einen anderen Migrator.

Derselbe normalisierte Plan steuert den lokalen Start, das Remote-Deployment
und die Diagnose. Vor dem Provisioning validiert der lokale Stack
Eigentümerschaft, Pfade und aufgelöste Verbindungsziele. Vor der ersten
Migrationsverbindung wird jede Konfiguration in einem isolierten Kindprozess
importiert und ihre Definitionen werden aufgelöst. Definitions-Factories dürfen
ausschließlich Definitionen laden; `connect()` ist für die
Verbindungserstellung zuständig. Die Ausführung nutzt anschließend
`executeMigrationOperation` aus dem eigenen SDK der Anwendung. SQL- und
Verbindungs-Callbacks können zur Laufzeit weiterhin fehlschlagen; der
Preflight-Check ist kein Beweis dafür, dass eine Migration erfolgreich sein
wird.

Eine Konfiguration erhält die vollständig aufgelöste `DATABASE_URL`
einschließlich TLS- und Session-Optionen. Der Datenbankpfad muss mit der
deklarierten Datenbank übereinstimmen. Query-Optionen können Host, Port,
Datenbank oder Zugangsdaten der URL nicht überschreiben. Widersprüchliche Owner
für dasselbe aufgelöste Ziel führen zur Ablehnung des Plans. Die verwaltete
Vault-Auflösung bleibt Teil des bestehenden Umgebungsvertrags des Stacks;
Secrets werden niemals als Befehlsargumente übergeben.

Die Migrationsvorbereitung validiert `settings.appEnv` gegen jede Anwendung im
Stack, bevor Migrations-Owner ausgewählt werden. Nicht migrierende Anwendungen
dürfen eigene Umgebungs-Overrides besitzen; ein unbekannter Anwendungsname
führt dennoch zur Ablehnung des Plans. Jeder ausgewählte Migrator erhält
ausschließlich seine eigene aufgelöste Anwendungsumgebung inklusive verwalteter
Secrets und nicht die Umgebung anderer Stack-Mitglieder.

Alle angeforderten Programme werden vorbereitet, bevor eines ausgeführt wird.
Eine fehlgeschlagene Migration blockiert die Aktivierung der
Kandidaten-Anwendung, und eine unterbrochene Migration wird niemals automatisch
wiederholt. Zuvor committete Registries bleiben committet: Es gibt keine
globale Transaktion über mehrere Registries oder Datenbanken hinweg. Verwenden
Sie kompatible Schemaänderungen, Backups sowie `status`/`verify`, bevor Sie
entscheiden, wie Sie fortfahren.

Explizite Migrations-Owner auf Remote-Stacks müssen einen eindeutigen Node
belegen und werden vor den Konsumenten verarbeitet. Mehrere über verschiedene
Nodes verteilte Owner werden vor dem Provisioning abgelehnt: Der aktuelle
Deployment-Pfad besitzt keine globale Migrationsbarriere. Eine replizierte
Anwendung wird nicht stillschweigend auf einen beliebigen Migrations-Owner
reduziert.

### Bestehende Skripte {#existing-scripts}

`migrate: true` erhält das konventionelle Programm `src/database/migrate.ts` →
`dist/database/migrate.js` mit dem Datenbanknamen als Anwendungsalias. Bei dieser
Kompatibilitätsschreibweise behält ein ausgelassenes oder auf das
Root-Verzeichnis gesetztes `cwd` `apps/<database>` bei; ein anderes deklariertes
`cwd` hat Vorrang. Das Skript erhält `DATABASE_URL` und die anwendungspräfigierten
Verbindungsfelder des ursprünglichen Erzeugers. Dieser Legacy-Vertrag kann
URL-Query-Optionen nicht bewahren und lehnt sie ab, statt TLS- oder
Routing-Einstellungen zu verwerfen. `migrationDir`, das die Ausführung ohnehin
nie gesteuert hat, wird mit dem Hinweis abgelehnt, ein explizites Binding zu
deklarieren.

Ein fehlendes oder auf false gesetztes Opt-in bedeutet keine Migration.
Remote-Nodes leiten keine Berechtigung mehr aus `DATABASE_URL` oder dem
Vorhandensein eines konventionellen Skripts ab. Boolesche Legacy-Bindings
beschreiben die lokale Datenbank jedes Nodes; verwenden Sie für eine gemeinsam
genutzte Datenbank einen expliziten Owner. Nicht-besitzende Node-Allokationen
provisionieren oder migrieren niemals die Dienste ihres Controllers.

### Vorschau und Diagnose {#preview-and-diagnosis}

Für einen registrierten Stack laufen Migrationen über den
`OmnitronProject`-Prüf- und Ausführungsvertrag des Daemons
(`reviewStackMigrations`, `migrateStack`, `getStackMigration`):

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

Ein reines `omnitron infra migrate --stack <project>/<stack>` ohne `--dry-run`,
`--status` oder sowohl `--review <sha256>` als auch `--request-id <uuid>` wird
abgelehnt, bevor eine Datenbankverbindung geöffnet wird. Die Wiederverwendung
einer bestehenden `--request-id` führt niemals zu einer erneuten Ausführung
einer Migration; prüfen Sie stattdessen ihren Status mit `--status <uuid>`. Ein
optionales `[app]` schränkt die Prüfung oder Ausführung auf einen einzelnen
Anwendungsalias ein. `--status` beendet sich mit einem Exit-Code ungleich null,
sobald der `state` des Belegs nicht `succeeded` lautet.

Ohne `--stack` löst `omnitron infra migrate [app] [--dry-run]` in einem
eigenständigen Ökosystem ohne registrierte Stack-Migrationsrichtlinie
Workspace-Pakete mit einem `migrate`-Skript auf und führt `pnpm run migrate`
einmal pro Paket in Abhängigkeitsreihenfolge aus. Eine explizite Richtlinie
`migrate: false` fällt niemals auf Workspace-Skripte zurück.

Die Stack-Diagnose in Console und CLI zeigt Owner und Programmverfügbarkeit
an, ohne Konfigurationen auszuführen oder eine Datenbankverbindung zu öffnen.
Datenbankzugriff, Schemakompatibilität und Migrationsabschluss bleiben getrennte
Nachweise. Runtime-Worker sollten ihr benötigtes Schema über die
schreibgeschützte Runner-API prüfen, anstatt beim Start DDL anzuwenden.

## Rückkehr-Release vor dem ersten Schreibvorgang prüfen {#post-write-recovery}

Angenommen, ein neues Release fügt eine Spalte hinzu und beginnt, in diese zu schreiben. Die zuvor laufende Anwendung versteht die gespeicherten Zeilen möglicherweise nicht mehr. Prüfen Sie drei veröffentlichte Releases, bevor Sie einen Probelauf planen.

| Rolle | Frage |
| --- | --- |
| `incumbent` | Welches Release bedient derzeit den Datenverkehr? |
| `candidate` | Welche Migrationsdateien fügt das vorgeschlagene Release hinzu? |
| `recovery` | Welches Rückkehr-Release kann diese Historie bewahren, nachdem Schreibvorgänge begonnen haben? |

Der serverseitige Einstiegspunkt `@omnitron-dev/omnitron/recovery-review` liest lokale Git-Quellen, Manifeste und Archive. Dieser Helper gibt die Migrationspfade zurück, die in der QA untersucht werden müssen.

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

Geben Sie `registeredRoot` als das absolute physische Konfigurationsverzeichnis und `apps` als die vollständige Liste der Artefakt-Aliase einschließlich statischer Payloads an. Jede Rolle benötigt ein eigenes `release`, `manifestSha256`, `storeRoot` und `sourceRoot`. Verwenden Sie die veröffentlichten Manifest-Bytes und einen sauberen Source-Checkout mit delben Konfigurationspräfix wie das registrierte Projekt.

Eine Abweichung kann nicht erfasste Dateien, fehlende Quellen oder geänderte Prüfsummen aufdecken. Bewahren Sie die ursprünglichen Bestände auf und untersuchen Sie die betroffene Rolle. `reviewHistoricalMigrationScope` kann die historische Producer-Grenze für einen unterstützten Packer erklären. Es erteilt keine Berechtigung für ein Deployment.

Derselbe Einstiegspunkt `@omnitron-dev/omnitron/recovery-review` exportiert auch die Helper für die Handler-Wiederherstellung und Transkript-Verifizierung, die während der Offline-Qualifizierung verwendet werden:

- `prepareHandlerRecovery(request)` und `stageHandlerRecoveryInputs(request, staging)` validieren und stagen Handler-Änderungseingaben über die drei Rollen hinweg.
- `reviewHandlerRecovery(request, proof)` prüft den gestagten Wiederherstellungsplan gegen erfasste Replay-Nachweise (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` validiert gepinnte esbuild-Profil-Eingaben (`EsbuildProfile`, `EsbuildPins`) über Release-Artefakte hinweg.
- `verifyRecoveryTranscript(input)` verifiziert ein aufgezeichnetes Wiederherstellungs-Transkript gegen erwartete Qualifizierungsergebnisse (`RecoveryQualificationExpected`).

Eine erfolgreiche Quellprüfung lässt dennoch eine Frage zur Datenkompatibilität offen. Führen Sie die Wiederherstellungs-Qualifizierungs-Pipeline in einer isolierten QA aus, testen Sie die neuen Schreibvorgänge und prüfen Sie das Rückkehr-Release anhand dieser Zeilen. Bewahren Sie die erfolgreiche Run-ID und den Probe-Commit auf. Siehe die [Anforderungen an Release-Nachweise](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/README.md#check-three-issued-releases-offline).

## Programmatische Nutzung und Zuständigkeitsgrenzen {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` ist die wiederverwendbare Operationsebene der CLI. Sie übernimmt die Bereinigung der Verbindungen und gibt Integritätsinformationen zurück. Direkte Runner stellen `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` und `adoptChecksums` bereit. `createMigrationRunnerWithPlugins` fügt Lifecycle-Hooks hinzu, ohne die Ausführungs-Engine zu verändern. Verwenden Sie `migrationSqlClient(db)` für parametrisiertes SQL auf der aktuellen Verbindung des Runners. `loadMigrationFiles(directory)` teilt den Node-Dateilader mit der Kompatibilitäts-CLI und bewahrt explizit exportierte Prüfsummen. `migrationLockKey(databaseName)` reproduziert die historische Lock-Identität dieser CLI für Startup-Hooks; behalten Sie über alle Einstiegspunkte hinweg dieselbe Identität bei.

Kysera bleibt unabhängig installierbar und ist für Persistenzmechanismen zuständig. Titan fügt DI, Verbindungs-Lifecycle und den umgebenden Transaktionskontext hinzu. Omnitron ergänzt operative Standardwerte, Befehle und Diagnostik. Anwendungen sind für Schemaänderungen und domänenspezifische Datentransformationen zuständig. Die Console konsumiert RPC-Ergebnisse; sie verfügt über keine Migrations-Engine und besitzt niemals Datenbank-Zugangsdaten.

Informationen zu Wiederherstellung und Benachrichtigungszustellung finden Sie unter [Operative Diagnostik](diagnostics.md).
