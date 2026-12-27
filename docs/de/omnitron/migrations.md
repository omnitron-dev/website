---
id: "de/omnitron/migrations"
slug: "/de/docs/omnitron/migrations"
title: "Datenbankmigrationen"
description: "Definieren, inspizieren und führen Sie Datenbankmigrationen über die gemeinsame Omnitron-API und -CLI aus."
locale: "de"
canonicalId: "omnitron/migrations"
canonicalSha256: "33568be0a7751c7b"
---

# Datenbankmigrationen {#database-migrations}

Verwenden Sie `@omnitron-dev/omnitron/migration` für Migrationsdefinitionen, Ausführung und Inspektion. `omnitron migrate` nutzt dieselbe API. Anwendungen benötigen weder eine separate Kysera-Abhängigkeit noch eine zweite Migrations-CLI.

## Mit einer Konfiguration starten {#start-with-one-configuration}

Installieren Sie Omnitron und den von Ihrer Anwendung verwendeten Treiber. Dieses PostgreSQL-Beispiel nutzt einen Pool über einen schlanken Adapter; es initialisiert weder Titan DI noch startet es den Daemon.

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

`--config path/to/config.ts` wählt eine andere Konfiguration aus. Der Standardbefehl lautet `status`; eine Inspektion wendet niemals Migrationen an. `--daemon` wählt explizit die Registry und Datenbank des Daemons aus und kann nicht mit `--config` kombiniert werden. `--to NAME` wendet ein inklusives Präfix an; `--steps N` ist nur für `down` gültig. Ungültige oder widersprüchliche Argumente schlagen fehl, bevor eine Datenbank geöffnet wird.

`verify` beendet sich bei geänderten Definitionen, fehlenden Dateien **oder unbekannten Prüfsummen** mit Exit-Code 2. Ein erfolgreicher Vorgang wird mit 0 beendet; andere Fehler verwenden einen Exit-Code ungleich null und enthalten die Ursache sowie Hinweise zur Wiederherstellung. Die JSON-Ausgabe folgt dem üblichen Omnitron-Vertrag `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Direkte Schreibvorgänge für Migrationen über die CLI erfordern eine eigenständige Lifecycle-Autorität. Auf einem eingebundenen Controller verwenden Sie für Schemaänderungen am Daemon den [Backend-Schemaplan](./cli.md#backend-replacement). In einem eigenständigen Ökosystem, das Paket-Migrationsskripte bereitstellt, listet `omnitron infra migrate --dry-run` die aufgelösten Pakete in Abhängigkeitsreihenfolge auf.

## Garantien und Grenzen {#guarantees-and-limits}

| Mechanismus | Verhalten |
| --- | --- |
| Ausführung | Kysera stellt die einzige Engine bereit, einschließlich CLI und Titan-Kompatibilitäts-APIs |
| PostgreSQL-Locking | Eine fest zugeordnete Verbindung hält den Advisory Lock und führt Migrationen aus; ein Pool mit einer Verbindung funktioniert |
| Standard-Atomizität | Jeder Migrationskörper, jeder Verlaufseintrag und jede Prüfsumme werden gemeinsam committet |
| Batch-Atomizität | `transactionMode: 'batch'` committet den gesamten Vorgang gemeinsam; erfordert Transaktionen und einen Abbruch bei Fehlern |
| Inspektion | `status`, `inspect` und Dry-Runs erstellen keine Tabellen und übernehmen keinen Verlauf |
| Integrität | SQL-Definitionen besitzen Inhalts-Digests; beliebige Callbacks müssen eine stabile `checksum` bereitstellen |
| Rollback | Fehlende Definitionen oder fehlende `down`-Handler lehnen den gesamten Plan ab, bevor ein Rollback beginnt |
| Wiederholung | Keine blinde Wiederholung nach einem unklaren Verbindungsfehler; prüfen Sie zuerst den dauerhaften Verlauf |
| Bereinigung | Befehle schließen ihre eigenen Verbindungen und bewahren sowohl Ausführungs- als auch Bereinigungsfehler |

Neue Migrationsausführungen für Daemon-PostgreSQL und lokales SQLite erfassen Prüfsummen über dieselbe Engine. Die älteren prozeduralen Daemon-Definitionen tragen deklarierte SHA-256-Quell-Digests, die in der CI gegen ihre unveränderlichen Quelldateien geprüft werden; Transpilierungs- und Installationspfade ändern diese nicht. Neue SQL-Definitionen nutzen `defineSqlMigration`, um ihren Digest direkt aus dem SQL abzuleiten.

Eine neue Datenbank muss `omnitron --json migrate up --daemon` gefolgt von `omnitron --json migrate verify --daemon` bestehen. Ältere Journaleinträge ohne Prüfsummen bleiben `unverified`: Weder eine Inspektion noch ein erneutes `up` erfindet historische Integrität oder ersetzt aufgezeichnete Ausführungszeiten. Bestehende Migrationskörper und der Verlauf werden durch das Hinzufügen einer Prüfsummen-Deklaration nicht umgeschrieben. Das Aktualisieren eines Daemons mit diesen Deklarationen erfordert einen Guardian, der den [geprüften Metadatenübergang](./backend-handoff.md#checksum-metadata-on-existing-migrations) unterstützt. Die Kandidaten-CLI meldet einen älteren Guardian, bevor sie den Lifecycle-Zustand ändert; dies ist getrennt von der Anwendung einer Schemamigration oder der Übernahme historischer Hashes.

PostgreSQL und SQLite unterstützen transaktionale Schemaänderungen. MySQL-DDL kann implizit committen, daher lehnt der Batch-Modus MySQL ab. SQLite besitzt keinen prozessübergreifenden Advisory Lock: Gleichzeitige Schreibvorgänge können mit einem Busy-Fehler fehlschlagen. Serialisieren Sie Deployments und behandeln Sie diesen Fehler explizit. Ein Prozess, dem ein Treiber-Pool gehört, muss sowohl dessen asynchrone Fehlerereignisse als auch abgelehnte Query-Promises überwachen.

Der Batch-Modus erwartet ein Root-Datenbank-Handle, keine vom Aufrufer verwaltete Transaktion. Plugin-Abschluss-Hooks laufen, nachdem der Batch committet wurde. `MigrationHookError.applied` bedeutet, dass die Datenbankänderung committet wurde, obwohl ihr Observer fehlgeschlagen ist: Führen Sie den Migrationskörper nicht erneut aus, um einen Observer zu reparieren.

## Bestehende Anwendung übernehmen {#adopt-an-existing-application}

Behalten Sie das bereitgestellte Journal, die Versionsnamen, die Prüfsummen-Codierung und die Lock-Identität bei. Erstellen Sie kein zweites Journal und leiten Sie die Ausführung nicht aus vorhandenen Tabellen ab.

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

Text-Lock-Identitäten verwenden PostgreSQL `hashtext` und sind kompatibel mit Anwendungen, die zuvor `pg_advisory_xact_lock(hashtext(...))` verwendet haben. Behalten Sie die Identität während eines Rolling Deployments unverändert bei. Neue Anwendungen verwenden eine Inline-Prüfsumme und eine monotone `execution_order`; bestehende Journale müssen explizit auf ihr tatsächliches Layout konfiguriert werden. Der Adapter lehnt eine angeforderte Sortierspalte ab, die nicht existiert. Die Verlaufsabfrage in PostgreSQL folgt dem `search_path` der Verbindung; ein explizites `schema` bindet das Journal an dieses Schema. Ein konfigurierter Prüfsummen-Sidecar wird nur bei Schreibvorgängen erstellt; eine Inspektion erstellt ihn niemals. Benutzerdefinierte `MigrationHistory`-Methoden unterstützen bestehende Speicherbeschränkungen, ohne Ausführung, Transaktionen oder Locking neu zu implementieren.

Eine historische Zeile ohne Prüfsumme gilt als **nicht verifiziert** und ist kein Beleg für unveränderten Quellcode. Verwenden Sie nach Überprüfung der angewendeten Artefakte die expliziten Runner-APIs `adoptChecksums()` oder `baseline(names)`. Beide erwerben den Migrations-Lock; keine von beiden überschreibt einen bestehenden Digest. Eine Baseline zeichnet die Ausführung auf, ohne den Migrationskörper auszuführen, und erfordert daher den Nachweis, dass das Schema bereits übereinstimmt.

`createHardenedRunner` und `runMigrationCli` erhalten das frühere Titan-Journal-, Lock- und Funktionsquell-Prüfsummenformat für bestehende Deployments. Ihr Trust-on-first-use- und Rollback-Drift-Verhalten bleibt als Kompatibilitätsrichtlinie erhalten; neue Anwendungen sollten `createMigrationRunner` verwenden. Legacy-Fehlerkonstruktoren werden als `LegacyMigrationLockError` und `LegacyMigrationChecksumError` exportiert.

## Stack-eigene Migrationen {#stack-owned-migrations}

Eine Datenbankabhängigkeit autorisiert keine Schemaänderungen. Deklarieren Sie einen Migrationseigentümer über seinen Anwendungs-Alias; der Datenbankname und das Paketverzeichnis können sich unterscheiden:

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

Ein einzelnes Binding kann ein Objekt statt eines Arrays sein. Der Typ `MigrationBinding` wird von `@omnitron-dev/omnitron` exportiert. Jedes Modul exportiert das oben gezeigte `defineMigrationConfig`. Sein Verlaufsadapter, seine Prüfsummen-Codierung und sein Lock bleiben unabhängig; das Array legt die Ausführungsreihenfolge fest, kein zusammengeführtes Journal.

`config` ist relativ zum deklarierten `cwd` der Anwendung angegeben. Der reguläre Paket-Build muss `releaseConfig` innerhalb seiner kompilierten Nutzlast ausgeben. Ausgewählte lokale Releases und Remote-Deployments verwenden genau dieses Element des verifizierten Artefakts. Fehlende, geänderte oder ausbrechende Elemente verweigern die Ausführung; ein importierter Alias behält das Paket seines Erzeugers. Es gibt keinen Fallback auf einen Quellcode-Checkout oder einen anderen Migrator.

Derselbe normalisierte Plan steuert lokalen Start, Remote-Deployment und Diagnose. Vor der Bereitstellung validiert der lokale Stack Eigentümerschaft, Pfade und aufgelöste Verbindungsziele. Vor der ersten Migrationsverbindung wird jede Konfiguration in einem isolierten Kindprozess importiert und ihre Definitionen werden aufgelöst. Definitions-Factories dürfen ausschließlich Definitionen laden; `connect()` ist für die Verbindungserstellung zuständig. Die Ausführung verwendet anschließend `executeMigrationOperation` aus dem eigenen SDK der Anwendung. SQL- und Verbindungs-Callbacks können zur Laufzeit weiterhin fehlschlagen; der Preflight ist kein Beweis dafür, dass eine Migration erfolgreich verlaufen wird.

Eine Konfiguration erhält die vollständig aufgelöste `DATABASE_URL`, einschließlich TLS- und Sitzungsoptionen. Der Datenbankpfad muss mit der deklarierten Datenbank übereinstimmen. Query-Optionen können Host, Port, Datenbank oder Zugangsdaten der URL nicht überschreiben. Widersprüchliche Eigentümer desselben aufgelösten Ziels führen zur Ablehnung des Plans. Die Auflösung aus dem verwalteten Vault bleibt Teil des bestehenden Umgebungsvertrags des Stacks; Secrets werden niemals als Befehlsargumente übertragen.

Die Migrationsvorbereitung validiert `settings.appEnv` gegen jede Anwendung im Stack, bevor Migrationseigentümer ausgewählt werden. Nicht migrierende Anwendungen können eigene Umgebungsüberschreibungen haben; ein unbekannter Anwendungsname führt dennoch zur Ablehnung des Plans. Jeder ausgewählte Migrator erhält ausschließlich seine eigene aufgelöste Anwendungsumgebung einschließlich verwalteter Secrets, nicht jedoch die Umgebung anderer Stack-Mitglieder.

Alle angeforderten Programme werden vorbereitet, bevor eines davon ausgeführt wird. Eine fehlgeschlagene Migration blockiert die Aktivierung der Kandidatenanwendung, und eine unterbrochene Migration wird niemals automatisch wiederholt. Zuvor committete Registries bleiben committet: Es gibt keine globale Transaktion über mehrere Registries oder Datenbanken hinweg. Verwenden Sie kompatible Schemaänderungen, Backups sowie `status`/`verify`, bevor Sie entscheiden, wie fortgefahren wird.

Explizite Migrationseigentümer auf Remote-Stacks müssen einen eindeutigen Node belegen, der vor den Konsumenten verarbeitet wird. Mehrere über verschiedene Nodes verteilte Eigentümer werden vor der Bereitstellung abgelehnt: Der aktuelle Deployment-Pfad verfügt über keine globale Migrationsbarriere. Eine replizierte Anwendung wird nicht stillschweigend auf einen beliebigen Migrationseigentümer reduziert.

### Bestehende Skripte {#existing-scripts}

`migrate: true` behält das konventionelle Programm `src/database/migrate.ts` → `dist/database/migrate.js` bei, mit dem Datenbanknamen als Anwendungs-Alias. Bei dieser Kompatibilitätsschreibweise behält ein weggelassenes oder auf das Root-Verzeichnis gesetztes `cwd` den Pfad `apps/<database>` bei; ein anderes deklariertes `cwd` hat Vorrang. Das Skript erhält `DATABASE_URL` sowie die mit dem Anwendungspräfix versehenen Verbindungsfelder des ursprünglichen Erzeugers. Dieser Legacy-Vertrag kann URL-Query-Optionen nicht bewahren und lehnt sie ab, statt TLS- oder Routing-Einstellungen stillschweigend zu verwerfen. `migrationDir`, das die Ausführung ohnehin nie gesteuert hat, wird mit dem Hinweis abgelehnt, ein explizites Binding zu deklarieren.

Ein fehlendes oder auf false gesetztes Opt-in bedeutet keine Migration. Remote-Nodes leiten keine Berechtigung mehr aus `DATABASE_URL` oder dem Vorhandensein eines konventionellen Skripts ab. Legacy-Boolean-Bindings beschreiben die lokale Datenbank jedes Nodes; verwenden Sie für eine gemeinsam genutzte Datenbank einen expliziten Eigentümer. Node-Zuweisungen ohne Eigentümerschaft stellen niemals die Services ihres Controllers bereit oder migrieren diese.

### Vorschau und Diagnose {#preview-and-diagnosis}

```bash
omnitron infra migrate --stack dev --dry-run
omnitron infra migrate --stack dev
```

Der eigenständige Befehl verwendet dieselben deklarierten Ziele und geordneten Konfigurationen. Er liest die explizite Umgebung der Anwendung und des Stacks oder die aufrufende Umgebung; er erfindet keine Verbindungsstandards und ruft keinen verwalteten Vault ab. Ein eingebundener oder Remote-Stack erfordert den gewählten Controller. Wenn keine Datenbankmigrationsrichtlinie existiert, führt der ältere, explizit aufgerufene `infra migrate`-Pfad weiterhin die `migrate`-Skripte der Workspace-Pakete in Abhängigkeitsreihenfolge aus. Eine explizit auf false gesetzte Richtlinie fällt niemals auf diese Skripte zurück.

In Omnitron 0.4.12 und 0.4.13 stellt die Auswahl eines deklarierten Stacks diesem eigenständigen Befehl die aufgelöste Anwendungsumgebung des Eigentümers nicht zur Verfügung. Existiert die Datenbank-URL ausschließlich in dieser verwalteten Umgebung, lehnt die Planung den Vorgang ab, bevor Migrations-SQL ausgeführt wird. Der deklarierte Migrationseigentümer und die Fähigkeit der CLI, seine Verbindung aufzulösen, sind getrennte Prüfungen.

Die Stack-Diagnose in Console und CLI zeigt Eigentümer und Programmverfügbarkeit an, ohne Konfigurationen auszuführen oder eine Datenbankverbindung zu öffnen. Datenbankzugriff, Schemakompatibilität und Migrationsabschluss bleiben getrennte Nachweise. Runtime-Worker sollten ihr erforderliches Schema über die schreibgeschützte Runner-API inspizieren, anstatt beim Start DDL anzuwenden.

## Ein Rückkehr-Release vor dem ersten Schreibvorgang prüfen {#post-write-recovery}

Angenommen, ein neues Release fügt eine Spalte hinzu und beginnt, in diese zu schreiben. Die zuvor ausgeführte Anwendung versteht die gespeicherten Zeilen möglicherweise nicht mehr. Prüfen Sie drei veröffentlichte Releases, bevor Sie eine Generalprobe ansetzen.

| Rolle | Frage |
| --- | --- |
| `incumbent` | Welches Release bedient aktuell den Datenverkehr? |
| `candidate` | Welche Migrationsdateien fügt das vorgeschlagene Release hinzu? |
| `recovery` | Welches Rückkehr-Release kann diesen Verlauf nach Beginn der Schreibvorgänge bewahren? |

Der serverseitige Einstiegspunkt `@omnitron-dev/omnitron/recovery-review` liest lokale Git-Quellen, Manifeste und Archive. Dieser Helfer gibt die in der QA zu untersuchenden Migrationspfade zurück.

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

Geben Sie `registeredRoot` als absolutes physisches Konfigurationsverzeichnis und `apps` als vollständige Liste der Artefakt-Aliase einschließlich statischer Payloads an. Jede Rolle benötigt ihr eigenes `release`, `manifestSha256`, `storeRoot` und `sourceRoot`. Verwenden Sie die veröffentlichten Manifest-Bytes und einen sauberen Quellcode-Checkout mit demselben Konfigurationspräfix wie das registrierte Projekt.

Eine Abweichung kann nicht erfasste Dateien, fehlende Quellen oder geänderte Prüfsummen aufdecken. Bewahren Sie die ursprünglichen Bestände auf und untersuchen Sie die betroffene Rolle. `reviewHistoricalMigrationScope` kann die historische Erzeugergrenze für einen unterstützten Packer erklären. Es erteilt keine Berechtigung für ein Deployment.

Eine erfolgreiche Quellcode-Prüfung lässt weiterhin die Frage nach der Datenkompatibilität offen. Führen Sie die Recovery-Qualifizierungs-Pipeline in einer isolierten QA-Umgebung aus, führen Sie die neuen Schreibvorgänge durch und prüfen Sie das Rückkehr-Release anhand dieser Zeilen. Bewahren Sie die erfolgreiche Run-ID und den Probe-Commit auf. Siehe die [Anforderungen an Release-Nachweise](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/README.md#check-three-issued-releases-offline).

## Programmatische Nutzung und Zuständigkeitsgrenzen {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` bildet die wiederverwendbare Operationsebene der CLI. Sie übernimmt die Bereinigung der Verbindungen und gibt Integritätsinformationen zurück. Direkte Runner stellen `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` und `adoptChecksums` bereit. `createMigrationRunnerWithPlugins` fügt Lifecycle-Hooks hinzu, ohne die Ausführungs-Engine zu verändern. Verwenden Sie `migrationSqlClient(db)` für parametrisiertes SQL auf der aktuellen Verbindung des Runners. `loadMigrationFiles(directory)` teilt den Node-Dateilader mit der Kompatibilitäts-CLI und bewahrt explizit exportierte Prüfsummen. `migrationLockKey(databaseName)` reproduziert die historische Lock-Identität dieser CLI für Startup-Hooks; behalten Sie über alle Einstiegspunkte hinweg dieselbe Identität bei.

Kysera bleibt eigenständig installierbar und verantwortet die Persistenzmechanismen. Titan ergänzt DI, den Verbindungs-Lifecycle und den umgebenden Transaktionskontext. Omnitron fügt betriebliche Standardwerte, Befehle und Diagnosen hinzu. Anwendungen sind für Schemaänderungen und domänenspezifische Datentransformationen zuständig. Die Console konsumiert RPC-Ergebnisse; sie besitzt keine Migrations-Engine und hält niemals Datenbank-Zugangsdaten.

Informationen zu Recovery und Benachrichtigungszustellung finden Sie unter [Betriebsdiagnose](diagnostics.md).
