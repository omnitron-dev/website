---
id: "it/omnitron/migrations"
slug: "/it/docs/omnitron/migrations"
title: "Migrazioni del database"
description: "Definisci, ispeziona ed esegui le migrazioni del database tramite le API e la CLI condivise di Omnitron."
locale: "it"
canonicalId: "omnitron/migrations"
canonicalSha256: "79d565c4817b41f0"
---

# Migrazioni del database {#database-migrations}

Usa `@omnitron-dev/omnitron/migration` per definire, eseguire e ispezionare le migrazioni. `omnitron migrate` utilizza la stessa API. Le applicazioni non hanno bisogno di una dipendenza separata da Kysera né di una seconda CLI per le migrazioni.

## Inizia con una configurazione {#start-with-one-configuration}

Installa Omnitron e il driver utilizzato dalla tua applicazione. Questo esempio PostgreSQL prende in prestito un pool tramite un adattatore minimale; non inizializza Titan DI né avvia il demone.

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

`--config path/to/config.ts` seleziona un'altra configurazione. Il comando predefinito è `status`; l'ispezione non applica mai migrazioni. `--daemon` seleziona esplicitamente il registry e il database del demone e non può essere combinato con `--config`. `--to NAME` applica un prefisso inclusivo; `--steps N` è valido solo per `down`. Argomenti non validi o in conflitto falliscono prima di aprire un database.

`verify` termina con codice di uscita 2 in caso di definizioni modificate, file mancanti **o checksum sconosciuti**. Un'operazione riuscita termina con 0; gli altri errori usano un codice di uscita diverso da zero e includono la causa e le indicazioni per il ripristino. L'output JSON segue il consueto contratto di Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Le scritture dirette delle migrazioni da CLI richiedono l'autorità sul ciclo di vita standalone. Su un controller registrato, utilizza il [piano di schema del backend](./cli.md#backend-replacement) per le modifiche allo schema del demone. Per un ecosistema standalone che fornisce script di migrazione dei pacchetti, `omnitron infra migrate --dry-run` elenca i pacchetti risolti in ordine di dipendenza.

## Garanzie e limiti {#guarantees-and-limits}

| Meccanismo | Comportamento |
| --- | --- |
| Esecuzione | Kysera gestisce l'unico motore, incluse la CLI e le API di compatibilità di Titan |
| Locking PostgreSQL | Una singola connessione dedicata mantiene l'advisory lock ed esegue le migrazioni; un pool con una sola connessione è sufficiente |
| Atomicità predefinita | Il corpo di ogni migrazione, la riga nello storico e il checksum vengono confermati insieme |
| Atomicità batch | `transactionMode: 'batch'` conferma l'intera operazione insieme; richiede il supporto alle transazioni e l'interruzione in caso di errore |
| Ispezione | `status`, `inspect` e i dry run non creano tabelle né adottano lo storico esistente |
| Integrità | Le definizioni SQL hanno digest basati sul contenuto; le callback arbitrarie devono fornire un `checksum` stabile |
| Rollback | Definizioni mancanti o handler `down` assenti rifiutano l'intero piano prima di eseguire qualsiasi rollback |
| Nuovo tentativo | Nessun retry automatico alla cieca dopo un errore di connessione ambiguo; ispeziona prima lo storico persistente |
| Pulizia | I comandi chiudono le proprie connessioni e preservano sia gli errori dell'operazione sia quelli di pulizia |

Le nuove esecuzioni di migrazione su PostgreSQL per il demone e su SQLite locale registrano i checksum tramite lo stesso motore. Le precedenti definizioni procedurali del demone includono digest SHA-256 dichiarati sul sorgente, verificati in CI rispetto ai file sorgente immutabili; la transpilazione e i percorsi di installazione non li alterano. Le nuove definizioni SQL usano `defineSqlMigration` per derivare il digest direttamente dall'SQL.

Un database nuovo deve superare `omnitron --json migrate up --daemon` seguito da `omnitron --json migrate verify --daemon`. Le righe più vecchie del journal prive di checksum restano `unverified`: né l'ispezione né un altro `up` inventano un'integrità storica o sostituiscono i tempi di esecuzione registrati. L'aggiunta di una dichiarazione di checksum non riscrive i corpi delle migrazioni esistenti né lo storico. L'aggiornamento di un demone con queste dichiarazioni richiede un guardian che supporti la [transizione verificata dei metadati](./backend-handoff.md#checksum-metadata-on-existing-migrations). La CLI candidata segnala un guardian meno recente prima di modificare lo stato del ciclo di vita; questo passaggio è distinto dall'applicazione di una migrazione di schema o dall'adozione degli hash storici.

PostgreSQL e SQLite supportano modifiche transazionali allo schema. Le istruzioni DDL di MySQL possono eseguire commit impliciti, quindi la modalità batch rifiuta MySQL. SQLite non dispone di advisory lock tra processi: scritture concorrenti possono fallire con un errore di risorsa occupata. Serializza i deploy e gestisci esplicitamente tale errore. Un processo che possiede un pool del driver deve osservare i relativi eventi di errore asincroni oltre alle promise di query rifiutate.

La modalità batch accetta un handle di database root, non una transazione gestita dal chiamante. Gli hook di completamento dei plugin vengono eseguiti dopo il commit del batch. `MigrationHookError.applied` indica che la modifica al database è stata confermata anche se il relativo observer ha fallito: non rieseguire il corpo della migrazione per riparare un observer.

## Adotta un'applicazione esistente {#adopt-an-existing-application}

Preserva il journal distribuito, i nomi delle versioni, la codifica dei checksum e l'identità del lock. Non creare un secondo journal e non dedurre l'esecuzione dall'esistenza delle tabelle.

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

Le identità di lock testuali utilizzano `hashtext` di PostgreSQL, compatibile con le applicazioni che in precedenza usavano `pg_advisory_xact_lock(hashtext(...))`. Mantieni invariata l'identità durante un rolling deployment. Le nuove applicazioni usano un checksum inline e un `execution_order` monotono; i journal esistenti devono dichiarare esplicitamente il proprio layout effettivo. L'adattatore rifiuta una colonna di ordinamento richiesta se non esiste. La ricerca dello storico su PostgreSQL segue il `search_path` della connessione; uno `schema` esplicito vincola il journal a quello schema. Un sidecar configurato per i checksum viene creato solo in scrittura; l'ispezione non lo crea mai. I metodi personalizzati di `MigrationHistory` supportano i vincoli di archiviazione esistenti senza reimplementare esecuzione, transazioni o locking.

Una riga storica priva di checksum è **unverified**, non la prova che il sorgente sia rimasto invariato. Dopo aver esaminato gli artefatti applicati, usa le API esplicite `adoptChecksums()` o `baseline(names)` del runner. Entrambe acquisiscono il lock di migrazione; nessuna sovrascrive un digest esistente. Una baseline registra l'esecuzione senza eseguire il corpo della migrazione, quindi richiede la verifica che lo schema corrisponda già.

`createHardenedRunner` e `runMigrationCli` preservano il precedente formato Titan per journal, lock e checksum basato sul sorgente delle funzioni nei deploy esistenti. I comportamenti di trust-on-first-use e rollback-drift restano policy di compatibilità; le nuove applicazioni dovrebbero usare `createMigrationRunner`. I costruttori di errore legacy sono esportati come `LegacyMigrationLockError` e `LegacyMigrationChecksumError`.

## Migrazioni gestite dallo stack {#stack-owned-migrations}

Una dipendenza da un database non autorizza modifiche allo schema. Dichiara un unico owner delle migrazioni tramite il suo alias applicativo; il nome del database e la directory del pacchetto possono differire:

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

Un singolo binding può essere un oggetto anziché un array. Il tipo `MigrationBinding` è esportato da `@omnitron-dev/omnitron`. Ogni modulo esporta l'esistente `defineMigrationConfig` mostrato sopra. Il suo adattatore per lo storico, la codifica dei checksum e il lock restano indipendenti; l'array specifica l'ordine di esecuzione, non un journal unificato.

`config` è relativo alla `cwd` dichiarata dall'applicazione. La normale build del pacchetto deve emettere `releaseConfig` all'interno del proprio payload compilato. Le release locali selezionate e i deploy remoti utilizzano esattamente quel membro dell'artefatto verificato. Membri mancanti, modificati o che escono dal perimetro rifiutano l'esecuzione; un alias importato mantiene il pacchetto del proprio produttore. Non esiste alcun fallback a un checkout dei sorgenti o a un altro migrator.

Lo stesso piano normalizzato guida l'avvio locale, il deploy remoto e la diagnosi. Prima del provisioning, lo stack locale valida la titolarità, i percorsi e le destinazioni di connessione risolte. Prima della prima connessione di migrazione, ogni configurazione viene importata e le relative definizioni vengono risolte in un processo figlio isolato. Le factory delle definizioni devono limitarsi a caricare le definizioni; `connect()` gestisce la creazione della connessione. L'esecuzione utilizza quindi `executeMigrationOperation` dall'SDK proprio dell'applicazione. Le callback SQL e di connessione possono comunque fallire a runtime; il controllo preliminare non garantisce che una migrazione avrà successo.

Una configurazione riceve il `DATABASE_URL` completo e risolto, incluse le opzioni TLS e di sessione. Il percorso del database deve corrispondere al database dichiarato. Le opzioni della query string non possono sostituire host, porta, database o credenziali dell'URL. Owner in conflitto per la stessa destinazione risolta fanno rifiutare il piano. La risoluzione del vault gestito resta parte del contratto di ambiente esistente dello stack; i segreti non viaggiano mai come argomenti dei comandi.

La preparazione della migrazione valida `settings.appEnv` rispetto a ogni applicazione dello stack prima di selezionare gli owner delle migrazioni. Le applicazioni che non eseguono migrazioni possono avere i propri override di ambiente; un nome di applicazione sconosciuto fa comunque rifiutare il piano. Ciascun migrator selezionato riceve solo il proprio ambiente applicativo risolto, inclusi i segreti gestiti, anziché l'ambiente degli altri membri dello stack.

Tutti i programmi richiesti vengono preparati prima di eseguirne alcuno. Una migrazione fallita blocca l'attivazione dell'applicazione candidata e una migrazione interrotta non viene mai ritentata automaticamente. I registry su cui è già stato eseguito il commit restano confermati: non esiste una transazione globale tra registry o database diversi. Usa modifiche allo schema compatibili, backup e `status`/`verify` prima di decidere come riprendere.

Gli owner espliciti delle migrazioni sugli stack remoti devono risiedere su un unico nodo non ambiguo, elaborato prima dei consumer. Più owner distribuiti su nodi diversi vengono rifiutati prima del provisioning: il percorso di deploy attuale non dispone di una barriera globale di migrazione. Un'applicazione replicata non viene ridotta silenziosamente a un owner arbitrario delle migrazioni.

### Script esistenti {#existing-scripts}

`migrate: true` preserva il programma convenzionale `src/database/migrate.ts` → `dist/database/migrate.js`, usando il nome del database come alias applicativo. Per questa sintassi di compatibilità, una `cwd` omessa o impostata alla root mantiene `apps/<database>`; un'altra `cwd` dichiarata ha la precedenza. Lo script riceve `DATABASE_URL` e i campi di connessione con prefisso dell'applicazione del produttore originale. Questo contratto legacy non può preservare le opzioni di query dell'URL e le rifiuta anziché scartare le impostazioni TLS o di routing. `migrationDir`, che non ha mai controllato l'esecuzione, viene rifiutato indicando come rimedio la dichiarazione di un binding esplicito.

Un opt-in assente o impostato a false significa nessuna migrazione. I nodi remoti non deducono più il permesso da `DATABASE_URL` o dalla presenza di uno script convenzionale. I binding booleani legacy descrivono il database locale di ciascun nodo; usa un owner esplicito per un database condiviso. Le allocazioni di nodi non owner non effettuano mai il provisioning né la migrazione dei servizi del proprio controller.

### Anteprima e diagnosi {#preview-and-diagnosis}

```bash
omnitron infra migrate --stack dev --dry-run
omnitron infra migrate --stack dev
```

Il comando standalone utilizza gli stessi target dichiarati e le configurazioni ordinate. Legge l'ambiente esplicito dell'applicazione e dello stack, oppure l'ambiente chiamante; non inventa valori predefiniti di connessione né interroga un vault gestito. Uno stack registrato o remoto richiede il controller eletto. Se non esiste alcuna policy di migrazione del database, il percorso precedente `infra migrate` invocato esplicitamente continua a eseguire gli script `migrate` dei pacchetti del workspace in ordine di dipendenza. Una policy esplicitamente impostata a false non ricade mai su tali script.

In Omnitron 0.4.12 e 0.4.13, selezionare uno stack dichiarato non rende disponibile l'ambiente applicativo risolto dell'owner a questo comando standalone. Se l'URL del database esiste solo in quell'ambiente gestito, la pianificazione fallisce prima dell'esecuzione di qualsiasi SQL di migrazione. L'owner dichiarato della migrazione e la capacità della CLI di risolverne la connessione sono verifiche distinte.

La diagnosi dello stack da Console e CLI mostra gli owner e la disponibilità dei programmi senza eseguire le configurazioni né aprire una connessione al database. L'accesso al database, la compatibilità dello schema e il completamento delle migrazioni restano evidenze separate. I worker a runtime dovrebbero ispezionare lo schema richiesto tramite l'API read-only del runner anziché applicare DDL all'avvio.

## Verificare una release di ritorno prima della prima scrittura {#post-write-recovery}

Supponiamo che una nuova release aggiunga una colonna e inizi a scriverci. L'applicazione precedentemente in esecuzione potrebbe non essere più in grado di interpretare le righe salvate. Esamina tre release emesse prima di pianificare una prova generale.

| Ruolo | Domanda |
| --- | --- |
| `incumbent` | Quale release serve attualmente il traffico? |
| `candidate` | Quali file di migrazione aggiunge la release proposta? |
| `recovery` | Quale release di ritorno è in grado di preservare tale cronologia una volta iniziate le scritture? |

L'entry point lato server `@omnitron-dev/omnitron/recovery-review` legge i sorgenti Git locali, i manifest e gli archivi. Questo helper restituisce i percorsi delle migrazioni da esaminare in QA.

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

Fornisci `registeredRoot` come directory fisica assoluta di configurazione e `apps` come elenco completo degli alias degli artefatti, inclusi i payload statici. Ogni ruolo necessita dei propri `release`, `manifestSha256`, `storeRoot` e `sourceRoot`. Utilizza i byte del manifest emesso e un checkout pulito dei sorgenti con lo stesso prefisso di configurazione del progetto registrato.

Una discrepanza può individuare file non registrati, sorgenti assenti o checksum modificati. Conserva gli inventari originali e indaga sul ruolo interessato. `reviewHistoricalMigrationScope` può spiegare il confine storico del producer per un packer supportato. Non concede alcuna autorizzazione al deploy.

Una revisione dei sorgenti riuscita lascia comunque aperta la questione della compatibilità dei dati. Esegui la pipeline di qualificazione del ripristino in un ambiente QA isolato, esercita le nuove scritture e verifica la release di ritorno su tali righe. Conserva l'ID dell'esecuzione riuscita e il commit del probe. Consulta i [requisiti di evidenza della release](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/README.md#check-three-issued-releases-offline).

## Uso programmatico e confini di responsabilità {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` è il livello operativo riutilizzabile della CLI. Gestisce la chiusura e il cleanup delle connessioni e restituisce informazioni sull'integrità. I runner diretti espongono `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` e `adoptChecksums`. `createMigrationRunnerWithPlugins` aggiunge hook del ciclo di vita senza modificare il motore di esecuzione. Usa `migrationSqlClient(db)` per eseguire SQL parametrizzato sulla connessione corrente del runner. `loadMigrationFiles(directory)` condivide il caricatore di file Node con la CLI di compatibilità e preserva i checksum espliciti esportati. `migrationLockKey(databaseName)` riproduce l'identità storica del lock di quella CLI per gli hook di avvio; mantieni la stessa identità su tutti gli entry point.

Kysera rimane installabile in modo indipendente e gestisce i meccanismi di persistenza. Titan aggiunge DI, ciclo di vita delle connessioni e contesto transazionale ambientale. Omnitron aggiunge impostazioni operative predefinite, comandi e diagnostica. Le applicazioni sono responsabili delle modifiche allo schema e delle trasformazioni dei dati specifiche del dominio. La Console consuma i risultati RPC; non dispone di un motore di migrazione e non possiede mai le credenziali del database.

Per il ripristino e l'invio delle notifiche, consulta [Diagnostica operativa](diagnostics.md).
