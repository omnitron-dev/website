---
id: "it/omnitron/migrations"
slug: "/it/docs/omnitron/migrations"
title: "Migrazioni del database"
description: "Definisci, ispeziona ed esegui le migrazioni del database tramite le API condivise e la CLI di Omnitron."
locale: "it"
canonicalId: "omnitron/migrations"
canonicalSha256: "edef310be0c79c85"
---

# Migrazioni del database {#database-migrations}

Usa `@omnitron-dev/omnitron/migration` per la definizione, l'esecuzione e
l'ispezione delle migrazioni. `omnitron migrate` utilizza la stessa API. Le
applicazioni non necessitano di una dipendenza separata da Kysera né di una
seconda CLI per le migrazioni.

## Iniziare con una sola configurazione {#start-with-one-configuration}

Installa Omnitron e il driver utilizzato dalla tua applicazione. Questo esempio
PostgreSQL prende in prestito un pool tramite un adapter minimale; non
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
seleziona esplicitamente il registro e il database del daemon e non può essere
combinato con `--config`. `--to NAME` applica un prefisso inclusivo;
`--steps N` è valido solo per `down`. Argomenti non validi o in conflitto
falliscono prima di aprire un database.

`verify` termina con codice di uscita 2 in caso di definizioni modificate, file
mancanti **o checksum sconosciuti**. Un'operazione riuscita termina con 0; altri
errori usano un codice di uscita diverso da zero e includono la causa e le
indicazioni per il ripristino. L'output JSON segue il normale contratto Omnitron
`{ ok, data }` / `{ ok: false, error, diagnostic }`.

Le scritture dirette di migrazione tramite CLI richiedono l'autorità standalone
sul ciclo di vita. Su un controller registrato, usa il [piano dello schema del backend](./cli.md#backend-replacement)
per le modifiche allo schema del daemon. Per un ecosistema standalone che
fornisce script di migrazione nei pacchetti, `omnitron infra migrate --dry-run`
elenca i pacchetti risolti in ordine di dipendenza.

## Garanzie e limiti {#guarantees-and-limits}

| Meccanismo | Comportamento |
| --- | --- |
| Esecuzione | Kysera gestisce il singolo engine, incluse la CLI e le API di compatibilità Titan |
| Locking PostgreSQL | Una singola connessione fissata mantiene il lock consultivo ed esegue le migrazioni; è sufficiente un pool con una sola connessione |
| Atomicità predefinita | Il corpo di ciascuna migrazione, la riga di cronologia e il checksum vengono confermati insieme |
| Atomicità in batch | `transactionMode: 'batch'` esegue il commit dell'intera operazione in blocco; richiede transazioni e interruzione in caso di errore |
| Ispezione | `status`, `inspect` e le esecuzioni dry-run non creano tabelle né adottano la cronologia |
| Integrità | Le definizioni SQL dispongono di digest del contenuto; le callback arbitrarie devono fornire un `checksum` stabile |
| Rollback | Definizioni mancanti o handler `down` assenti rifiutano l'intero piano prima di eseguire qualsiasi rollback |
| Retry | Nessun tentativo cieco dopo un errore di connessione ambiguo; ispeziona prima la cronologia persistente |
| Pulizia | I comandi chiudono le connessioni di loro proprietà e preservano sia gli errori dell'operazione sia quelli di pulizia |

Le nuove esecuzioni di migrazione per PostgreSQL del daemon e per SQLite locale
registrano i checksum tramite lo stesso engine. Le definizioni procedurali più
datate del daemon includono digest SHA-256 dichiarati sul sorgente, verificati
in CI rispetto ai rispettivi file sorgente immutabili; la transpilation e i
percorsi di installazione non li alterano. Le nuove definizioni SQL usano
`defineSqlMigration` per derivare il proprio digest direttamente dal codice SQL.

Un database nuovo deve superare `omnitron --json migrate up --daemon` seguito da
`omnitron --json migrate verify --daemon`. Le righe precedenti del journal prive
di checksum restano `unverified`: né l'ispezione né un ulteriore `up` inventano
un'integrità storica o sostituiscono i tempi di esecuzione registrati. I corpi
delle migrazioni esistenti e la cronologia non vengono riscritti aggiungendo una
dichiarazione di checksum. L'aggiornamento di un daemon con queste dichiarazioni
richiede un guardian che supporti la
[transizione verificata dei metadati](./backend-handoff.md#checksum-metadata-on-existing-migrations).
La CLI candidata segnala un guardian obsoleto prima di modificare lo stato del
ciclo di vita; questo passaggio è distinto dall'applicazione di una migrazione
dello schema o dall'adozione degli hash storici.

PostgreSQL e SQLite supportano le modifiche transazionali allo schema. Il DDL di
MySQL può eseguire commit impliciti, quindi la modalità batch rifiuta MySQL.
SQLite non dispone di un lock consultivo tra processi: scrittori concorrenti
possono fallire con un errore di risorsa occupata. Serializza i deploy e gestisci
esplicitamente tale errore. Un processo proprietario di un pool di driver deve
gestire i suoi eventi di errore asincroni oltre alle promise di query rifiutate.

La modalità batch accetta un handle radice del database, non una transazione
gestita dal chiamante. Gli hook di completamento dei plugin vengono eseguiti
dopo il commit del batch. `MigrationHookError.applied` indica che la modifica al
database è stata confermata anche se il relativo observer ha fallito: non
rieseguire il corpo della migrazione per riparare un observer.

## Adottare un'applicazione esistente {#adopt-an-existing-application}

Preserva il journal distribuito, i nomi di versione, la codifica dei checksum e
l'identità del lock. Non creare un secondo journal né dedurre l'avvenuta
esecuzione dalla presenza delle tabelle.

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

Le identità di lock testuali utilizzano `hashtext` di PostgreSQL, compatibile
con le applicazioni che in precedenza usavano `pg_advisory_xact_lock(hashtext(...))`.
Mantieni l'identità invariata durante un rolling deployment. Le nuove
applicazioni usano un checksum inline e un campo `execution_order` monotono; i
journal esistenti devono adeguarsi esplicitamente al proprio layout effettivo.
L'adapter rifiuta una colonna di ordinamento richiesta se non esiste. La ricerca
della cronologia su PostgreSQL segue il `search_path` della connessione; un
parametro `schema` esplicito vincola il journal a quello schema. Un sidecar dei
checksum configurato viene creato solo in scrittura; l'ispezione non lo crea
mai. I metodi personalizzati di `MigrationHistory` supportano i vincoli di
storage esistenti senza reimplementare esecuzione, transazioni o locking.

Una riga storica priva di checksum è **non verificata** (`unverified`), non una
prova che il sorgente sia rimasto invariato. Dopo aver verificato gli artefatti
applicati, usa le API esplicite del runner `adoptChecksums()` o `baseline(names)`.
Entrambe acquisiscono il lock di migrazione; nessuna sovrascrive un digest
esistente. Una baseline registra l'esecuzione senza eseguire il corpo della
migrazione, quindi richiede la prova che lo schema corrisponda già.

`createHardenedRunner` e `runMigrationCli` preservano il precedente formato
Titan di journal, lock e checksum sul sorgente delle funzioni per i deploy
esistenti. Il comportamento trust-on-first-use e di gestione del rollback-drift
restano policy di compatibilità; le nuove applicazioni dovrebbero utilizzare
`createMigrationRunner`. I costruttori di errore legacy sono esportati come
`LegacyMigrationLockError` e `LegacyMigrationChecksumError`.

## Migrazioni di proprietà dello stack {#stack-owned-migrations}

Una dipendenza da un database non autorizza le modifiche allo schema. Dichiara
un unico proprietario della migrazione tramite il suo alias applicativo; il nome
del database e la directory del pacchetto possono differire:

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
`MigrationBinding` è esportato da `@omnitron-dev/omnitron`. Ciascun modulo
esporta l'esistente `defineMigrationConfig` mostrato sopra. Il suo adapter di
cronologia, la codifica dei checksum e il lock restano indipendenti; l'array
specifica l'ordine di esecuzione, non un journal unificato.

`config` è relativo alla `cwd` dichiarata dall'applicazione. La normale build del
pacchetto deve emettere `releaseConfig` all'interno del proprio payload compilato.
Le release locali selezionate e i deploy remoti utilizzano esattamente quel
membro dell'artefatto verificato. Membri mancanti, modificati o che escono dal
perimetro previsto rifiutano l'esecuzione; un alias importato mantiene il
pacchetto del proprio produttore. Non esiste alcun fallback verso un checkout dei
sorgenti o verso un altro migrator.

Lo stesso piano normalizzato guida l'avvio locale, il deploy remoto e la
diagnosi. Prima del provisioning, lo stack locale convalida la proprietà, i
percorsi e le destinazioni di connessione risolte. Prima della prima connessione
di migrazione, ogni configurazione viene importata e le relative definizioni
vengono risolte in un processo figlio isolato. Le factory di definizione devono
limitarsi a caricare le definizioni; `connect()` gestisce la creazione della
connessione. L'esecuzione utilizza poi `executeMigrationOperation` dall'SDK
dell'applicazione stessa. Le callback SQL e di connessione possono comunque
fallire a runtime; il preflight non garantisce il successo di una migrazione.

Una configurazione riceve il `DATABASE_URL` completo e risolto, incluse le
opzioni TLS e di sessione. Il percorso del database deve corrispondere al database
dichiarato. Le opzioni di query non possono sostituire host, porta, database o
credenziali dell'URL. Proprietari in conflitto per la stessa destinazione risolta
fanno rifiutare il piano. La risoluzione del vault gestito resta parte del
contratto di ambiente esistente dello stack; i segreti non viaggiano mai come
argomenti da riga di comando.

La preparazione della migrazione convalida `settings.appEnv` rispetto a ogni
applicazione dello stack prima di selezionare i proprietari delle migrazioni. Le
applicazioni che non eseguono migrazioni possono avere i propri override di
ambiente; un nome di applicazione sconosciuto causa comunque il rifiuto del
piano. Ciascun migrator selezionato riceve solo il proprio ambiente applicativo
risolto, inclusi i segreti gestiti, anziché l'ambiente degli altri membri dello
stack.

Tutti i programmi richiesti vengono preparati prima di eseguirne alcuno. Una
migrazione fallita blocca l'attivazione dell'applicazione candidata e una
migrazione interrotta non viene mai ritentata automaticamente. I registri già
confermati rimangono confermati: non esiste una transazione globale tra registri
o database. Usa modifiche allo schema retrocompatibili, backup e
`status`/`verify` prima di decidere come riprendere.

I proprietari espliciti delle migrazioni sugli stack remoti devono risiedere su
un unico nodo non ambiguo, elaborato prima dei consumer. Più proprietari
distribuiti su nodi diversi vengono rifiutati prima del provisioning: il
percorso di deploy attuale non dispone di una barriera di migrazione globale.
Un'applicazione replicata non viene silenziosamente ridotta a un proprietario di
migrazione arbitrario.

### Script esistenti {#existing-scripts}

`migrate: true` preserva il programma convenzionale `src/database/migrate.ts` →
`dist/database/migrate.js`, usando il nome del database come alias
dell'applicazione. Per questa sintassi di compatibilità, una `cwd` omessa o
impostata alla root mantiene `apps/<database>`; un'altra `cwd` dichiarata ha la
precedenza. Lo script riceve `DATABASE_URL` e i campi di connessione con prefisso
dell'app del produttore originale. Questo contratto legacy non può preservare le
opzioni di query dell'URL e le rifiuta anziché scartare le impostazioni TLS o di
routing. `migrationDir`, che non ha mai controllato l'esecuzione, viene rifiutato
con l'indicazione di dichiarare un binding esplicito.

Un'abilitazione assente o impostata a false implica nessuna migrazione. I nodi
remoti non deducono più l'autorizzazione da `DATABASE_URL` o dalla presenza di
uno script convenzionale. I binding booleani legacy descrivono il database locale
di ciascun nodo; usa un proprietario esplicito per un database condiviso. Le
allocazioni di nodi non proprietari non effettuano mai il provisioning né migrano
i servizi del proprio controller.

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

# 5. Review and execute prepared local release migrations with a per-program ledger:
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json --dry-run
omnitron --json infra migrate --stack sample/dev --release <release-id> --ledger migration-ledger.json \
  --review <migration-digest> --request-id <operation-uuid>
```

L'aggiunta di `--release <id> --ledger <file>` (array JSON ordinato fino a 512
KiB per programma di migrazione) instrada attraverso
`OmnitronProject.reviewReleaseMigrations` e `migrateRelease`, convalidando il
ledger di ogni programma rispetto ai binding PostgreSQL mantenuti, esaminando al
massimo una modifica a un mount gateway in sola lettura (`gatewayTransition`,
`activationAuthorized: false`), segnalando i conflitti di risorse attive
*prima* dello spegnimento dell'applicazione (e riverificando immediatamente prima
dell'esecuzione) e ammettendo il bypass verificato per dump sconosciuto solo su
un container PostgreSQL dimostrabilmente dismesso (`retiredBackup`).

Un comando `omnitron infra migrate --stack <project>/<stack>` privo di
`--dry-run`, `--status`, oppure della coppia `--review <sha256>` e
`--request-id <uuid>` viene rifiutato prima di aprire qualsiasi connessione al
database. Riutilizzare un `--request-id` esistente non riesegue mai una
migrazione; ispezionane invece lo stato con `--status <uuid>`. Il parametro
opzionale `[app]` limita la revisione o l'esecuzione a un singolo alias
applicativo. `--status` termina con codice diverso da zero ogni volta che il
campo `state` della ricevuta non è `succeeded`.

Senza `--stack`, in un ecosistema standalone senza una policy di migrazione
dello stack registrata, `omnitron infra migrate [app] [--dry-run]` risolve i
pacchetti del workspace dotati di uno script `migrate` ed esegue
`pnpm run migrate` una volta per pacchetto in ordine di dipendenza. Una policy
esplicita `migrate: false` non ripiega mai sugli script del workspace.

La diagnosi dello stack in Console e da CLI mostra i proprietari e la
disponibilità dei programmi senza eseguire le configurazioni né aprire una
connessione al database. L'accesso al database, la compatibilità dello schema e
il completamento delle migrazioni rimangono evidenze separate. I worker a
runtime dovrebbero ispezionare lo schema richiesto tramite l'API di sola lettura
del runner anziché applicare istruzioni DDL all'avvio.

## Verifica di una release di rientro prima della prima scrittura {#post-write-recovery}

Supponiamo che una nuova release aggiunga una colonna e inizi a scriverci. L'applicazione precedentemente in esecuzione potrebbe non comprendere più le righe memorizzate. Esamina tre release emesse prima di pianificare una prova.

| Ruolo | Domanda |
| --- | --- |
| `incumbent` | Quale release serve attualmente il traffico? |
| `candidate` | Quali file di migrazione aggiunge la release proposta? |
| `recovery` | Quale release di rientro può preservare tale cronologia dopo l'inizio delle scritture? |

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

Fornisci `registeredRoot` come directory fisica assoluta di configurazione e `apps` come elenco completo degli alias degli artefatti, inclusi i payload statici. Ogni ruolo richiede i propri `release`, `manifestSha256`, `storeRoot` e `sourceRoot`. Utilizza i byte del manifest emesso e un checkout pulito dei sorgenti con lo stesso prefisso di configurazione del progetto registrato.

Una mancata corrispondenza può individuare file non registrati, sorgenti assenti o checksum modificati. Conserva gli inventari originali e indaga sul ruolo interessato. `reviewHistoricalMigrationScope` può chiarire il confine storico del producer per un packer supportato. Non concede alcuna autorizzazione al deploy.

Lo stesso entry point `@omnitron-dev/omnitron/recovery-review` esporta anche gli helper per il recovery degli handler e la verifica dei transcript utilizzati durante la qualificazione offline:

- `prepareHandlerRecovery(request)` e `stageHandlerRecoveryInputs(request, staging)` convalidano ed eseguono lo staging degli input di modifica degli handler attraverso i tre ruoli.
- `reviewHandlerRecovery(request, proof)` verifica il piano di recovery in staging rispetto alle evidenze di replay acquisite (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` convalida gli input del profilo esbuild bloccati (`EsbuildProfile`, `EsbuildPins`) tra gli artefatti di release.
- `verifyRecoveryTranscript(input)` verifica un transcript di recovery registrato rispetto ai risultati di qualificazione attesi (`RecoveryQualificationExpected`).

Una revisione dei sorgenti riuscita lascia comunque aperta una questione di compatibilità dei dati. Esegui la Pipeline di qualificazione del recovery in ambiente QA isolato, esercita le nuove scritture e verifica la release di rientro su quelle righe. Conserva l'ID dell'esecuzione riuscita e il commit di probe. Consulta i [requisiti delle evidenze di release](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/README.md#check-three-issued-releases-offline).

## Migrazioni PostgreSQL additive revisionate e data owner {#reviewed-additive-postgres-migrations}

I controlli ordinari di deploy `preserve` e `seamless` rifiutano le aggiunte alla cronologia delle migrazioni. Per applicare una migrazione PostgreSQL additiva revisionata su una release attiva immutabile **A** (incumbent), una candidata preparata **B** e una release di rientro preparata distinta **C** (che condivide la cronologia delle migrazioni e i file statici di B pur essendo in grado di servire i dati scritti da B), utilizza `pnpm exec xec migrate-release` insieme a un data owner PostgreSQL installato in modo indipendente sul destinatario.

### Prerequisiti {#reviewed-additive-prerequisites}

- Login al database separati per applicazione e migrazione, con controllo esterno su tutti i writer.
- Un punto di ripristino verificato e uno storage di audit sul controller.
- Evidenze isolate delle prove QA complete e interrotte (incluso il replay) prodotte da una definizione di Pipeline revisionata e verificate prima dell'enrollment.
- I deploy esistenti mantengono la propria policy di migrazione attuale fino all'enrollment esplicito; la CLI non può registrare un data owner su un host.

### Flusso di lavoro dell'operatore {#reviewed-additive-workflow}

1. **Prepara in staging una release di rientro con lo stesso SDK (quando necessario):** utilizza `pnpm exec xec recovery-handlers --dry-run` (quindi `--review <digest>`) per preparare in staging le sostituzioni revisionate degli handler TypeScript rispetto al commit B in un riferimento Git privato (`refs/omnitron/recovery/handlers-<review>`), esporta con `xec recovery-export` ed emetti con `xec recovery-issue`. Verifica in modo indipendente i programmi di migrazione storici dell'incumbent con `reviewRegistryCliRelease` da `@omnitron-dev/omnitron/recovery-review`.
2. **Qualifica il set di release:** `pnpm exec xec migrate-release plan` scrive una definizione manuale della Pipeline per le release A, B e C e per il commit di probe protocol-3 (aggiungi `--approval` e `--approval-sha256` in modo coerente tra `plan`, `enrollment`, `review` e `apply` quando utilizzi un delta degli handler).
3. **Esporta e confronta gli input di enrollment:** dopo il completamento con successo della Pipeline QA, `pnpm exec xec migrate-release enrollment` esporta il digest di qualificazione e l'impronta del data owner (`deploymentAuthorized: false`) prima di associare il data owner dell'host.
4. **Revisiona e applica:** esegui `pnpm exec xec migrate-release review`, ispeziona il `digest` restituito, quindi esegui `pnpm exec xec migrate-release apply` con `--review <digest>` e un nuovo `--operation-id <uuid>` in minuscolo.

| Esito | Significato |
| --- | --- |
| `accepted` | La candidata B ha superato la verifica e la readiness stabile (`3` finestre consecutive in stato sano). |
| `returned` | L'incumbent A ha ripreso l'esecuzione sullo schema originale verificato, oppure la release di rientro C ha superato la verifica sullo schema avanzato. |
| `cancelled` | Il blocco iniziale dei writer è stato rifiutato con la prova dell'assenza di modifiche. |
| `held` | Non esiste alcuna azione successiva dimostrata; preserva la prenotazione e ispeziona tramite `xec migrate-release status --operation-id <uuid>`. |

### API del data owner — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` esporta le primitive del data owner PostgreSQL lato host utilizzate dai destinatari registrati (`OmnitronPreservedDataOwner` su un socket Unix privato `0600` in `$OMNITRON_HOME/migration-owner/owner.sock`):

| Esportazione | Responsabilità |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Associa un `MigrationContext` approvato (`qualification`, `layout`), un UUID operazione, `MigrationDataHost` e `PostgresMigrationStore` al socket locale autenticato del data owner Netron |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Isola i ruoli writer PostgreSQL tra i database e legge lo stato della barriera |
| `PostgresMigrationStore` / `observePostgresMigration` | Rende persistenti le ricevute durevoli dei comandi, verifica le partizioni mensili e osserva lo stato fisico dello schema e della cronologia |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Esegue le transizioni delle migrazioni preservate revisionate e calcola i digest di revisione canonici SHA-256 |
| `reviewRegistryCliRelease` | Verifica i programmi di migrazione storici emessi dal registry rispetto ai vincoli di sorgenti, SDK e lockfile (`RegistryCliReleaseRequest`) |

Consulta il [contratto del data owner installato](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/PRESERVED-MIGRATIONS.md) per le modalità di guasto, le regole di riconciliazione e i confini di recovery.

## Uso programmatico e confini di responsabilità {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` è il livello operativo riutilizzabile della CLI. Gestisce la chiusura delle connessioni e restituisce informazioni di integrità. I runner diretti espongono `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` e `adoptChecksums`. `createMigrationRunnerWithPlugins` aggiunge hook del ciclo di vita senza modificare il motore di esecuzione. Utilizza `migrationSqlClient(db)` per SQL parametrizzato sulla connessione corrente del runner. `loadMigrationFiles(directory)` condivide il file loader di Node con la CLI di compatibilità e preserva i checksum esportati esplicitamente. `migrationLockKey(databaseName)` riproduce l'identità storica di lock di quella CLI per gli hook di avvio; mantieni la stessa identità su tutti gli entry point.

Kysera rimane installabile in modo indipendente e detiene i meccanismi di persistenza. Titan aggiunge DI, ciclo di vita delle connessioni e contesto transazionale ambientale. Omnitron aggiunge impostazioni operative predefinite, comandi e diagnostica. Le applicazioni gestiscono le modifiche allo schema e le trasformazioni dei dati specifiche del dominio. La Console consuma i risultati RPC; non dispone di alcun motore di migrazione e non detiene mai credenziali di database.

Per il recovery e l'invio delle notifiche, consulta la sezione [Diagnostica operativa](diagnostics.md).
