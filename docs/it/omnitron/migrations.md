---
id: "it/omnitron/migrations"
slug: "/it/docs/omnitron/migrations"
title: "Migrazioni del database"
description: "Definisci, ispeziona ed esegui le migrazioni del database tramite l'API condivisa e la CLI di Omnitron."
locale: "it"
canonicalId: "omnitron/migrations"
canonicalSha256: "762a339a356e5260"
---

# Migrazioni del database {#database-migrations}

Usa `@omnitron-dev/omnitron/migration` per la definizione, l'esecuzione e
l'ispezione delle migrazioni. `omnitron migrate` utilizza la stessa API. Le
applicazioni non necessitano di una dipendenza separata da Kysera né di una
seconda CLI per le migrazioni.

## Iniziare con una sola configurazione {#start-with-one-configuration}

Installa Omnitron e il driver utilizzato dalla tua applicazione. Questo esempio
per PostgreSQL ottiene in prestito un pool tramite un adapter ristretto; non
inizializza Titan DI né avvia il daemon.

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

`--config path/to/config.ts` seleziona un'altra configurazione. Il comando
predefinito è `status`; l'ispezione non applica mai migrazioni. `--daemon`
seleziona esplicitamente il registry e il database del daemon. Non può essere
combinato con `--config`. `--to NAME` applica un prefisso inclusivo; `--steps N`
è valido solo per `down`. Argomenti non validi o in conflitto falliscono prima
di aprire un database.

`verify` termina con codice di uscita 2 in caso di definizioni modificate, file
mancanti **o checksum sconosciuti**. Un'operazione riuscita termina con 0; altri
errori utilizzano un codice di uscita diverso da zero e includono la causa e le
indicazioni per il ripristino. L'output JSON segue il consueto contratto
Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Le scritture dirette tramite CLI delle migrazioni richiedono l'autorità
standalone sul ciclo di vita. Su un controller registrato (enrolled), usa il
[piano dello schema del backend](./cli.md#backend-replacement) per le modifiche
allo schema del daemon. Per un ecosistema standalone che fornisce script di
migrazione dei pacchetti, `omnitron infra migrate --dry-run` elenca i pacchetti
risolti in ordine di dipendenza.

## Garanzie e limiti {#guarantees-and-limits}

| Meccanismo | Comportamento |
| --- | --- |
| Esecuzione | Kysera gestisce il motore unico, incluse la CLI e le API di compatibilità di Titan |
| Lock su PostgreSQL | Una singola connessione dedicata mantiene l'advisory lock ed esegue le migrazioni; un pool con una connessione è sufficiente |
| Atomicità predefinita | Il corpo di ogni migrazione, la riga di cronologia e il checksum vengono confermati insieme in un commit |
| Atomicità in batch | `transactionMode: 'batch'` conferma l'intera operazione insieme; richiede le transazioni e l'arresto in caso di errori |
| Ispezione | `status`, `inspect` e le esecuzioni dry-run non creano tabelle né adottano la cronologia |
| Integrità | Le definizioni SQL dispongono di digest del contenuto; le callback arbitrarie devono fornire un `checksum` stabile |
| Rollback | Definizioni mancanti o handler `down` mancanti rifiutano l'intero piano prima di qualsiasi rollback |
| Riprova | Nessun nuovo tentativo alla cieca dopo un errore di connessione ambiguo; ispezionare prima la cronologia persistente |
| Pulizia | I comandi chiudono le connessioni di propria proprietà e preservano sia gli errori dell'operazione sia quelli di pulizia |

Le nuove esecuzioni di migrazione su PostgreSQL del daemon e su SQLite locale
registrano i checksum tramite lo stesso motore. Le definizioni procedurali più
vecchie del daemon contengono digest SHA-256 dichiarati dei sorgenti, verificati
rispetto ai loro file sorgente immutabili in CI; la traspilazione e i percorsi
di installazione non li modificano. Le nuove definizioni SQL utilizzano
`defineSqlMigration` per derivare il proprio digest direttamente dall'SQL.

Un database nuovo deve superare `omnitron --json migrate up --daemon` seguito da
`omnitron --json migrate verify --daemon`. Le righe più vecchie del journal
prive di checksum rimangono `unverified`: né l'ispezione né un altro `up`
inventano un'integrità storica né sostituiscono i tempi di esecuzione registrati.
I corpi delle migrazioni esistenti e la cronologia non vengono riscritti
aggiungendo una dichiarazione di checksum. L'aggiornamento di un daemon con
queste dichiarazioni richiede un guardian che supporti la
[transizione dei metadati verificata](./backend-handoff.md#checksum-metadata-on-existing-migrations).
La CLI candidata segnala un guardian più vecchio prima di modificare lo stato del
ciclo di vita; questo passaggio è distinto dall'applicazione di una migrazione
dello schema o dall'adozione degli hash storici.

PostgreSQL e SQLite supportano modifiche transazionali dello schema. I DDL di
MySQL possono eseguire il commit implicitamente, pertanto la modalità batch
rifiuta MySQL. SQLite non dispone di un advisory lock tra processi: scrittori
concorrenti possono fallire con un errore di risorsa occupata (busy). Serializza
i deployment e gestisci esplicitamente questo errore. Un processo che possiede
un pool di driver deve osservare i relativi eventi di errore asincroni oltre
alle promise delle query rifiutate.

La modalità batch accetta un handle di database radice, non una transazione di
proprietà del chiamante. Gli hook di completamento dei plugin vengono eseguiti
dopo il commit del batch. `MigrationHookError.applied` indica che la modifica al
database è stata confermata anche se il relativo observer è fallito: non eseguire
nuovamente il corpo della migrazione per riparare un observer.

## Adottare un'applicazione esistente {#adopt-an-existing-application}

Preserva il journal distribuito, i nomi delle versioni, la codifica dei checksum
e l'identità del lock. Non creare un secondo journal né dedurre l'esecuzione
dall'esistenza delle tabelle.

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

Le identità di lock testuali usano `hashtext` di PostgreSQL, compatibile con le
applicazioni che in precedenza utilizzavano `pg_advisory_xact_lock(hashtext(...))`.
Mantieni invariata l'identità durante un rolling deployment. Le nuove
applicazioni utilizzano un checksum inline e un `execution_order` monotonico; i
journal esistenti devono aderire esplicitamente al proprio layout effettivo.
L'adapter rifiuta una colonna di ordinamento richiesta che non esiste. La
ricerca della cronologia in PostgreSQL segue il `search_path` della connessione;
uno `schema` esplicito fissa il journal a quello schema. Un sidecar configurato
per i checksum viene creato solo in scrittura; l'ispezione non lo crea mai. I
metodi `MigrationHistory` personalizzati supportano i vincoli di archiviazione
esistenti senza reimplementare esecuzione, transazioni o locking.

Una riga storica priva di checksum è **unverified**, non è una prova di
sorgente invariato. Dopo aver esaminato gli artefatti applicati, usa le API
esplicite `adoptChecksums()` o `baseline(names)` del runner. Entrambe acquisiscono
il lock di migrazione; nessuna sovrascrive un digest esistente. Una baseline
registra l'esecuzione senza eseguire il corpo della migrazione, quindi richiede
la prova che lo schema corrisponda già.

`createHardenedRunner` e `runMigrationCli` preservano il formato precedente del
journal, del lock e del checksum del sorgente delle funzioni di Titan per i
deployment esistenti. Il relativo comportamento di trust-on-first-use e di
rollback-drift rimane come policy di compatibilità; le nuove applicazioni
dovrebbero usare `createMigrationRunner`. I costruttori di errore legacy sono
esportati come `LegacyMigrationLockError` e `LegacyMigrationChecksumError`.

## Migrazioni di proprietà dello stack {#stack-owned-migrations}

Una dipendenza da un database non autorizza modifiche allo schema. Dichiara un
proprietario della migrazione tramite il suo alias applicativo; il nome del
database e la directory del pacchetto possono differire:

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

Un singolo binding può essere un oggetto anziché un array. Il tipo
`MigrationBinding` viene esportato da `@omnitron-dev/omnitron`. Ogni modulo
esporta la funzione `defineMigrationConfig` esistente mostrata sopra. Il
relativo history adapter, la codifica del checksum e il lock restano
indipendenti; l'array specifica l'ordine di esecuzione, non un journal fuso.

`config` è relativo alla `cwd` dichiarata dall'applicazione. La build ordinaria
del pacchetto deve emettere `releaseConfig` all'interno del proprio payload
compilato. Le release locali selezionate e i deployment remoti utilizzano quel
membro esatto dell'artefatto verificato. Membri mancanti, modificati o che
escono dal perimetro (escaping) rifiutano l'esecuzione; un alias importato
mantiene il pacchetto del proprio produttore. Non esiste alcun fallback a un
checkout dei sorgenti o a un altro migrator.

Lo stesso piano normalizzato guida l'avvio locale, il deployment remoto e la
diagnosi. Prima del provisioning, lo stack locale convalida la proprietà, i
percorsi e le destinazioni di connessione risolte. Prima della prima connessione
di migrazione, ogni configurazione viene importata e le relative definizioni
vengono risolte in un processo figlio isolato. Le factory delle definizioni
devono soltanto caricare le definizioni; `connect()` gestisce la creazione della
connessione. L'esecuzione utilizza quindi `executeMigrationOperation` dall'SDK
stesso dell'applicazione. Le callback SQL e di connessione possono comunque
fallire a runtime; il preflight non è una prova che una migrazione avrà successo.

Una configurazione riceve il `DATABASE_URL` completo e risolto, incluse le
opzioni TLS e di sessione. Il percorso del database deve corrispondere al
database dichiarato. Le opzioni della query non possono sostituire host, porta,
database o credenziali dell'URL. Proprietari in conflitto della stessa
destinazione risolta rifiutano il piano. La risoluzione del vault gestito rimane
parte del contratto dell'ambiente esistente dello stack; i segreti non viaggiano
mai come argomenti della riga di comando.

La preparazione della migrazione convalida `settings.appEnv` rispetto a ogni
applicazione nello stack prima di selezionare i proprietari delle migrazioni. Le
applicazioni che non eseguono migrazioni possono avere i propri override
d'ambiente; un nome di applicazione sconosciuto rifiuta comunque il piano. Ogni
migrator selezionato riceve solo il proprio ambiente applicativo risolto,
inclusi i segreti gestiti, anziché l'ambiente di altri membri dello stack.

Tutti i programmi richiesti vengono preparati prima di eseguirne uno qualsiasi.
Una migrazione fallita blocca l'attivazione dell'applicazione candidata e una
migrazione interrotta non viene mai riprovata automaticamente. I registry su cui
è già stato eseguito il commit restano confermati: non esiste alcuna transazione
globale tra registry o database. Usa modifiche di schema compatibili, backup e
`status`/`verify` prima di decidere come riprendere.

I proprietari espliciti delle migrazioni sugli stack remoti devono occupare un
nodo univoco, elaborato prima dei consumer. Più proprietari distribuiti su nodi
diversi vengono rifiutati prima del provisioning: il percorso di deployment
corrente non dispone di alcuna barriera di migrazione globale. Un'applicazione
replicata non viene silenziosamente ridotta a un proprietario di migrazione
arbitrario.

### Script esistenti {#existing-scripts}

`migrate: true` preserva il programma convenzionale `src/database/migrate.ts` →
`dist/database/migrate.js`, con il nome del database come alias applicativo. Per
questa forma di compatibilità, una `cwd` omessa o radice mantiene
`apps/<database>`; un'altra `cwd` dichiarata ha la precedenza. Lo script riceve
`DATABASE_URL` e i campi di connessione con prefisso dell'app del produttore
originale. Questo contratto legacy non può preservare le opzioni di query
dell'URL e le rifiuta anziché eliminare le impostazioni TLS o di routing.
`migrationDir`, che non ha mai controllato l'esecuzione, viene rifiutato con il
rimedio di dichiarare un binding esplicito.

Un opt-in assente o falso significa nessuna migrazione. I nodi remoti non
deducono più il permesso da `DATABASE_URL` o dalla presenza di uno script
convenzionale. I binding booleani legacy descrivono il database locale di
ciascun nodo; usa un proprietario esplicito per un database condiviso. Le
allocazioni di nodi non proprietari non effettuano mai il provisioning né la
migrazione dei servizi del proprio controller.

### Anteprima e diagnosi {#preview-and-diagnosis}

Per uno stack registrato, le migrazioni vengono eseguite tramite il contratto di
revisione ed esecuzione `OmnitronProject` del daemon (`reviewStackMigrations`,
`migrateStack`, `getStackMigration`):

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

Un comando `omnitron infra migrate --stack <project>/<stack>` semplice senza
`--dry-run`, `--status`, oppure sia `--review <sha256>` sia `--request-id <uuid>`
viene rifiutato prima di aprire qualsiasi connessione al database. Riutilizzare
un `--request-id` esistente non riesegue mai una migrazione; ispezionane invece
lo stato con `--status <uuid>`. L'opzione `[app]` restringe la revisione o
l'esecuzione a un solo alias applicativo. `--status` termina con codice diverso
da zero ogniqualvolta lo `state` della ricevuta non è `succeeded`.

Senza `--stack`, su un ecosistema standalone privo di una policy di migrazione
dello stack registrata, `omnitron infra migrate [app] [--dry-run]` risolve i
pacchetti del workspace con uno script `migrate` ed esegue `pnpm run migrate`
una volta per pacchetto in ordine di dipendenza. Una policy esplicita
`migrate: false` non ricade mai sugli script del workspace.

La diagnosi dello stack tramite Console e CLI mostra i proprietari e la
disponibilità dei programmi senza eseguire le configurazioni né aprire una
connessione al database. L'accesso al database, la compatibilità dello schema e
il completamento della migrazione rimangono evidenze separate. I worker a
runtime dovrebbero ispezionare lo schema richiesto tramite l'API del runner in
sola lettura anziché applicare DDL all'avvio.

## Verificare una release di ritorno prima della prima scrittura {#post-write-recovery}

Supponi che una nuova release aggiunga una colonna e inizi a scrivervi. L'applicazione
in esecuzione in precedenza potrebbe non essere più in grado di interpretare le righe memorizzate. Esamina tre
release emesse prima di pianificare una prova.

| Ruolo | Domanda |
| --- | --- |
| `incumbent` | Quale release serve attualmente il traffico? |
| `candidate` | Quali file di migrazione aggiunge la release proposta? |
| `recovery` | Quale release di ritorno può preservare quella cronologia dopo l'inizio delle scritture? |

L'entry point lato server `@omnitron-dev/omnitron/recovery-review` legge
sorgenti Git locali, manifest e archivi. Questo helper restituisce i percorsi
delle migrazioni da esaminare in QA.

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

Fornisci `registeredRoot` come directory fisica assoluta di configurazione
e `apps` come elenco completo degli alias degli artefatti, inclusi i payload statici.
Ogni ruolo necessita di `release`, `manifestSha256`, `storeRoot` e
`sourceRoot` propri. Usa i byte del manifest emesso e un checkout pulito dei sorgenti
con lo stesso prefisso di configurazione del progetto registrato.

Una discrepanza può individuare file non registrati, sorgenti assenti o checksum modificati.
Conserva gli inventari originali e indaga sul ruolo interessato.
`reviewHistoricalMigrationScope` può spiegare il confine storico del producer
per un packer supportato. Non concede alcuna autorizzazione al deploy.

Lo stesso entry point `@omnitron-dev/omnitron/recovery-review` esporta anche gli
helper per il ripristino degli handler e la verifica dei transcript utilizzati durante la
qualificazione offline:

- `prepareHandlerRecovery(request)` e `stageHandlerRecoveryInputs(request, staging)`
  validano e preparano in staging gli input delle modifiche agli handler tra i tre ruoli.
- `reviewHandlerRecovery(request, proof)` verifica il piano di ripristino preparato in staging
  rispetto alle evidenze di replay acquisite (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` valida gli input fissati del profilo esbuild
  (`EsbuildProfile`, `EsbuildPins`) attraverso gli artefatti della release.
- `verifyRecoveryTranscript(input)` verifica un transcript di ripristino registrato
  rispetto ai risultati di qualificazione attesi (`RecoveryQualificationExpected`).

Una revisione dei sorgenti riuscita lascia comunque aperta una questione di compatibilità dei dati.
Esegui la Pipeline di qualificazione del ripristino in un ambiente QA isolato, esercita le nuove
scritture e verifica la release di ritorno rispetto a quelle righe. Conserva l'ID dell'esecuzione
riuscita e il commit di verifica. Consulta i
[requisiti delle evidenze di release](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/README.md#check-three-issued-releases-offline).

## Uso programmatico e confini di responsabilità {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` è il livello operativo riutilizzabile
della CLI. Gestisce la pulizia delle connessioni e restituisce informazioni di integrità. I runner
diretti espongono `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` e
`adoptChecksums`. `createMigrationRunnerWithPlugins` aggiunge hook del ciclo di vita senza
modificare il motore di esecuzione. Usa `migrationSqlClient(db)` per SQL parametrizzato
sulla connessione corrente del runner. `loadMigrationFiles(directory)` condivide il
file loader Node con la CLI di compatibilità e preserva i checksum espliciti esportati.
`migrationLockKey(databaseName)` riproduce l'identità storica di lock di quella CLI
per gli hook di avvio; mantieni la stessa identità in tutti gli entry point.

Kysera rimane installabile in modo indipendente e detiene i meccanismi di persistenza.
Titan aggiunge DI, ciclo di vita delle connessioni e contesto transazionale ambientale. Omnitron
aggiunge valori predefiniti operativi, comandi e diagnostica. Le applicazioni detengono le modifiche allo
schema e le trasformazioni dei dati specifiche del dominio. La Console consuma i risultati
RPC; non dispone di un motore di migrazione e non possiede mai le credenziali del database.

Per il ripristino e la consegna delle notifiche, consulta [Diagnostica operativa](diagnostics.md).
