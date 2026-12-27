---
id: "it/omnitron/migrations"
slug: "/it/docs/omnitron/migrations"
title: "Migrazioni del database"
description: "Definisci, ispeziona ed esegui le migrazioni del database tramite l'API condivisa e la CLI di Omnitron."
locale: "it"
canonicalId: "omnitron/migrations"
canonicalSha256: "2151783160b26999"
---

# Migrazioni del database {#database-migrations}

Usa `@omnitron-dev/omnitron/migration` per la definizione, l'esecuzione e
l'ispezione delle migrazioni. `omnitron migrate` utilizza quella stessa API. Le applicazioni non necessitano di una
dipendenza Kysera separata né di una seconda CLI per le migrazioni.

## Iniziare con una sola configurazione {#start-with-one-configuration}

Installa Omnitron e il driver utilizzato dalla tua applicazione. Questo esempio PostgreSQL
prende in prestito un pool tramite un adapter minimale; non inizializza Titan DI né avvia
il daemon.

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

`--config path/to/config.ts` seleziona un'altra configurazione. Il comando predefinito
è `status`; l'ispezione non applica mai migrazioni. `--daemon` seleziona esplicitamente
il registry e il database del daemon. Non può essere combinato con `--config`.
`--to NAME` applica un prefisso inclusivo; `--steps N` è valido solo per `down`.
Argomenti non validi o in conflitto falliscono prima dell'apertura di un database.

`verify` termina con codice di uscita 2 in caso di definizioni modificate, file mancanti **o checksum
sconosciuti**. Un'operazione riuscita termina con 0; altri errori usano un codice di uscita
diverso da zero e includono la causa e le indicazioni per il ripristino. L'output JSON utilizza il
normale contratto di Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Le scritture dirette delle migrazioni tramite CLI richiedono l'autorità sul ciclo di vita in modalità standalone. Su un controller registrato, usa il [piano dello schema del backend](./cli.md#backend-replacement) per le modifiche allo schema del daemon. Per un ecosistema standalone che fornisce script di migrazione nei pacchetti, `omnitron infra migrate --dry-run` elenca i pacchetti risolti in ordine di dipendenza.

## Garanzie e limiti {#guarantees-and-limits}

| Meccanismo | Comportamento |
| --- | --- |
| Esecuzione | Kysera gestisce il singolo motore, incluse le API CLI e di compatibilità Titan |
| Locking PostgreSQL | Una connessione dedicata mantiene l'advisory lock ed esegue le migrazioni; un pool con una sola connessione è sufficiente |
| Atomicità predefinita | Il corpo di ciascuna migrazione, la riga di cronologia e il checksum vengono sottoposti a commit insieme |
| Atomicità in batch | `transactionMode: 'batch'` esegue il commit dell'intera operazione insieme; richiede transazioni e interruzione in caso di errori |
| Ispezione | `status`, `inspect` e le esecuzioni dry run non creano tabelle né adottano cronologie preesistenti |
| Integrità | Le definizioni SQL hanno digest del contenuto; i callback arbitrari devono fornire un `checksum` stabile |
| Rollback | Definizioni mancanti o handler `down` mancanti rifiutano l'intero piano prima di qualsiasi rollback |
| Nuovo tentativo | Nessun nuovo tentativo alla cieca dopo un errore di connessione ambiguo; ispezionare prima la cronologia persistente |
| Pulizia | I comandi chiudono le connessioni di loro proprietà e preservano sia gli errori dell'operazione sia quelli di pulizia |

Le nuove esecuzioni di migrazione su PostgreSQL del daemon e SQLite locale registrano i checksum tramite
quello stesso motore. Le definizioni procedurali più vecchie del daemon riportano digest SHA-256
dichiarati sul sorgente, verificati rispetto ai loro file sorgente immutabili in CI; la transpilation
e i percorsi di installazione non li modificano. Le nuove definizioni SQL usano
`defineSqlMigration` per derivare il loro digest direttamente dall'SQL.

Un database nuovo deve superare `omnitron --json migrate up --daemon` seguito da
`omnitron --json migrate verify --daemon`. Le righe più vecchie del journal prive di checksum
restano `unverified`: né l'ispezione né un altro `up` inventano un'integrità storica
né sostituiscono i tempi di esecuzione registrati. I corpi e la cronologia delle migrazioni esistenti
non vengono riscritti aggiungendo una dichiarazione di checksum. L'aggiornamento di un daemon
con queste dichiarazioni richiede un guardian che supporti la
[transizione verificata dei metadati](./backend-handoff.md#checksum-metadata-on-existing-migrations).
La CLI candidata segnala un guardian più vecchio prima di modificare lo stato del ciclo di vita;
questo è distinto dall'applicare una migrazione dello schema o dall'adottare gli hash storici.

PostgreSQL e SQLite supportano modifiche transazionali dello schema. Il DDL di MySQL può eseguire il commit
implicitamente, quindi la modalità batch rifiuta MySQL. SQLite non dispone di advisory lock
tra processi: scrittori concorrenti possono fallire con un errore di busy. Serializza i deployment e
gestisci esplicitamente tale errore. Un processo che possiede un pool di driver deve osservare
i suoi eventi di errore asincroni così come le promise delle query rigettate.

La modalità batch accetta un handle root del database, non una transazione di proprietà del chiamante. Gli hook
di completamento dei plugin vengono eseguiti dopo il commit del batch. `MigrationHookError.applied` significa
che la modifica al database è stata confermata anche se il suo osservatore è fallito: non rieseguire il
corpo della migrazione per riparare un osservatore.

## Adottare un'applicazione esistente {#adopt-an-existing-application}

Preserva il journal distribuito, i nomi delle versioni, la codifica dei checksum e l'identità
del lock. Non creare un secondo journal né dedurre l'esecuzione dall'esistenza delle tabelle.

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

Le identità di lock testuali usano `hashtext` di PostgreSQL, compatibili con applicazioni
che in precedenza usavano `pg_advisory_xact_lock(hashtext(...))`. Mantieni l'identità
invariata durante un rolling deployment. Le nuove applicazioni usano un checksum inline
e un `execution_order` monotono; i journal esistenti devono aderire esplicitamente al proprio layout
effettivo. L'adapter rifiuta una colonna di ordinamento richiesta che non esiste.
La ricerca della cronologia PostgreSQL segue il `search_path` della connessione; uno `schema`
esplicito vincola il journal a quello schema. Un sidecar di checksum configurato viene creato
solo in scrittura; l'ispezione non lo crea mai. Metodi `MigrationHistory` personalizzati supportano i vincoli di archiviazione esistenti senza
reimplementare esecuzione, transazioni o locking.

Una riga storica priva di checksum è **unverified**, non è una prova di sorgente invariato.
Dopo aver esaminato gli artefatti applicati, utilizza le API esplicite del runner
`adoptChecksums()` o `baseline(names)`. Entrambe acquisiscono il lock di migrazione;
nessuna delle due sovrascrive un digest esistente. Una baseline registra l'esecuzione senza
eseguire il corpo della migrazione, quindi richiede la prova che lo schema corrisponda già.

`createHardenedRunner` e `runMigrationCli` preservano il precedente formato Titan di journal,
lock e checksum del sorgente delle funzioni per i deployment esistenti. I loro comportamenti di
trust-on-first-use e rollback-drift restano policy di compatibilità;
le nuove applicazioni dovrebbero usare `createMigrationRunner`. I costruttori di errori legacy
sono esportati come `LegacyMigrationLockError` e `LegacyMigrationChecksumError`.

## Migrazioni di proprietà dello stack {#stack-owned-migrations}

Una dipendenza da un database non autorizza le modifiche dello schema. Dichiara un unico proprietario
delle migrazioni tramite il suo alias applicativo; il nome del database e la directory del pacchetto possono differire:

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

Un singolo binding può essere un oggetto invece di un array. Il tipo `MigrationBinding`
è esportato da `@omnitron-dev/omnitron`. Ciascun modulo esporta il
`defineMigrationConfig` esistente mostrato sopra. Il suo adapter di cronologia, la codifica dei checksum e
il lock restano indipendenti; l'array specifica l'ordine di esecuzione, non un journal unificato.

`config` è relativo alla `cwd` dichiarata dell'applicazione. La normale build del pacchetto
deve emettere `releaseConfig` all'interno del proprio payload compilato. Le release locali selezionate
e i deployment remoti utilizzano quel membro esatto dell'artefatto verificato. Membri mancanti,
modificati o che escono dal perimetro rifiutano l'esecuzione; un alias importato mantiene il pacchetto del proprio
produttore. Non esiste alcun fallback verso un checkout dei sorgenti o un altro migrator.

Lo stesso piano normalizzato guida l'avvio locale, il deployment remoto e la diagnosi.
Prima del provisioning, lo stack locale valida proprietà, percorsi e destinazioni di
connessione risolte. Prima della prima connessione di migrazione, ogni config viene
importata e le sue definizioni vengono risolte in un processo figlio isolato. Le factory delle definizioni
devono limitarsi a caricare le definizioni; `connect()` gestisce la creazione della connessione. L'esecuzione utilizza quindi
`executeMigrationOperation` dall'SDK dell'applicazione stessa. I callback SQL e di connessione
possono comunque fallire a runtime; il preflight non è una prova che una migrazione avrà
successo.

Una config riceve il `DATABASE_URL` completo e risolto, incluse le opzioni TLS e di
sessione. Il percorso del database deve corrispondere al database dichiarato. Le opzioni di query non possono
sostituire host, porta, database o credenziali dell'URL. Proprietari in conflitto della stessa
destinazione risolta rifiutano il piano. La risoluzione tramite vault gestito resta parte del
contratto d'ambiente esistente dello stack; i segreti non viaggiano mai come argomenti dei comandi.

La preparazione delle migrazioni valida `settings.appEnv` rispetto a ogni applicazione nello
stack prima di selezionare i proprietari delle migrazioni. Le applicazioni che non eseguono migrazioni possono avere i propri
override d'ambiente; un nome applicativo sconosciuto rifiuta comunque il piano.
Ciascun migrator selezionato riceve solo il proprio ambiente applicativo risolto,
inclusi i segreti gestiti, anziché l'ambiente di altri membri dello stack.

Tutti i programmi richiesti vengono preparati prima di eseguirne alcuno. Una migrazione fallita blocca
l'attivazione dell'applicazione candidata e una migrazione interrotta non viene mai ritentata
automaticamente. I registry già confermati restano confermati: non esiste alcuna transazione globale
tra registry o database. Usa modifiche di schema compatibili, backup
e `status`/`verify` prima di decidere come riprendere.

I proprietari espliciti delle migrazioni sugli stack remoti devono occupare un unico nodo non ambiguo, elaborato
prima dei consumer. Più proprietari distribuiti su nodi diversi vengono rifiutati prima del
provisioning: il percorso di deployment attuale non ha alcuna barriera globale di migrazione. Un'applicazione
replicata non viene ridotta silenziosamente a un proprietario arbitrario delle migrazioni.

### Script esistenti {#existing-scripts}

`migrate: true` preserva il programma convenzionale `src/database/migrate.ts` →
`dist/database/migrate.js`, con il nome del database come alias applicativo.
Per questa sintassi di compatibilità, una `cwd` omessa o root mantiene `apps/<database>`;
un'altra `cwd` dichiarata ha la precedenza. Lo script riceve `DATABASE_URL` e i
campi di connessione con prefisso dell'applicazione del produttore originale. Questo contratto legacy non può
preservare le opzioni di query dell'URL e le rifiuta invece di scartare le impostazioni TLS o di
routing. `migrationDir`, che non ha mai controllato l'esecuzione, viene rifiutato con il rimedio
di dichiarare un binding esplicito.

L'opt-in assente o falso implica nessuna migrazione. I nodi remoti non deducono più i permessi
da `DATABASE_URL` o dalla presenza di uno script convenzionale. I binding booleani legacy
descrivono il database locale di ciascun nodo; usa un proprietario esplicito per un database condiviso.
Le allocazioni su nodi non proprietari non effettuano mai il provisioning né migrano i servizi del proprio controller.

### Anteprima e diagnosi {#preview-and-diagnosis}

Per uno stack registrato, le migrazioni vengono eseguite tramite il contratto di revisione ed esecuzione
`OmnitronProject` del daemon (`reviewStackMigrations`, `migrateStack`,
`getStackMigration`):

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

Un semplice `omnitron infra migrate --stack <project>/<stack>` senza `--dry-run`,
`--status` oppure entrambi `--review <sha256>` e `--request-id <uuid>` viene rifiutato
prima di aprire qualsiasi connessione al database. Riutilizzare un `--request-id` esistente non
riesegue mai una migrazione; ispezionane invece lo stato con `--status <uuid>`. L'opzione facoltativa
`[app]` restringe la revisione o l'esecuzione a un solo alias applicativo. `--status`
termina con codice di uscita diverso da zero ogni volta che lo `state` della ricevuta non è `succeeded`.

Senza `--stack`, su un ecosistema standalone senza alcuna policy di migrazione di stack registrata,
`omnitron infra migrate [app] [--dry-run]` risolve i pacchetti del workspace
con uno script `migrate` ed esegue `pnpm run migrate` una volta per pacchetto in
ordine di dipendenza. Una policy esplicita `migrate: false` non ricade mai sugli
script del workspace.

La diagnosi dello stack in Console e CLI mostra i proprietari e la disponibilità dei programmi senza eseguire
le config né aprire una connessione al database. Accesso al database, compatibilità dello schema e
completamento delle migrazioni restano evidenze distinte. I worker di runtime dovrebbero ispezionare lo
schema richiesto tramite l'API runner in sola lettura invece di applicare DDL all'avvio.

## Verificare una release di ritorno prima della prima scrittura {#post-write-recovery}

Supponiamo che una nuova release aggiunga una colonna e inizi a scriverci. L'applicazione in esecuzione in precedenza potrebbe non essere più in grado di interpretare le righe salvate. Esamina tre release emesse prima di pianificare una prova.

| Ruolo | Domanda |
| --- | --- |
| `incumbent` | Quale release serve attualmente il traffico? |
| `candidate` | Quali file di migrazione aggiunge la release proposta? |
| `recovery` | Quale release di ritorno può preservare tale cronologia dopo l'inizio delle scritture? |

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

Fornisci `registeredRoot` come directory fisica assoluta di configurazione e `apps` come elenco completo degli alias degli artefatti, inclusi i payload statici. Ciascun ruolo richiede i propri `release`, `manifestSha256`, `storeRoot` e `sourceRoot`. Usa i byte del manifest emesso e un checkout pulito dei sorgenti con lo stesso prefisso di configurazione del progetto registrato.

Una discrepanza può individuare file non registrati, sorgenti assenti o checksum modificati. Conserva gli inventari originali e indaga sul ruolo interessato. `reviewHistoricalMigrationScope` può spiegare il confine storico del produttore per un packer supportato. Non concede alcuna autorizzazione al deploy.

Lo stesso entry point `@omnitron-dev/omnitron/recovery-review` esporta anche gli helper per il ripristino degli handler e la verifica delle trascrizioni utilizzati durante la qualificazione offline:

- `prepareHandlerRecovery(request)` e `stageHandlerRecoveryInputs(request, staging)`
  validano e preparano in staging gli input di modifica degli handler tra i tre ruoli.
- `reviewHandlerRecovery(request, proof)` verifica il piano di ripristino in staging
  rispetto alle evidenze di replay acquisite (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` valida gli input del profilo esbuild fissato
  (`EsbuildProfile`, `EsbuildPins`) tra gli artefatti della release.
- `verifyRecoveryTranscript(input)` verifica una trascrizione di ripristino registrata
  rispetto ai risultati di qualificazione attesi (`RecoveryQualificationExpected`).

Una revisione riuscita dei sorgenti lascia comunque aperta la questione della compatibilità dei dati. Esegui la Pipeline di qualificazione del ripristino in un ambiente QA isolato, esercita le nuove scritture e verifica la release di ritorno rispetto a quelle righe. Conserva l'ID dell'esecuzione riuscita e il commit di probe. Consulta i
[requisiti delle evidenze di release](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/README.md#check-three-issued-releases-offline).

## Migrazioni PostgreSQL additive revisionate e data owner {#reviewed-additive-postgres-migrations}

I normali controlli di deploy `preserve` e `seamless` rifiutano le aggiunte alla cronologia delle migrazioni. Per applicare una migrazione PostgreSQL additiva revisionata su una release attiva immutabile **A** (incumbent), una candidata preparata **B** e una distinta release di ritorno preparata **C** (che condivide la cronologia delle migrazioni e i file statici di B pur essendo in grado di servire i dati scritti da B), utilizza `pnpm exec xec migrate-release` insieme a un data owner PostgreSQL installato in modo indipendente sul destinatario.

### Prerequisiti {#reviewed-additive-prerequisites}

- Credenziali di accesso al database separate per applicazione e migrazione, con controllo esterno su tutti i writer.
- Un punto di ripristino verificato e uno storage di audit sul controller.
- Evidenze di prove QA isolate complete e interrotte (incluso il replay) prodotte da una definizione di Pipeline revisionata e verificate prima dell'enrollment.
- I deploy esistenti mantengono la propria policy di migrazione attuale fino all'enrollment esplicito; la CLI non può registrare un data owner su un host.

### Flusso di lavoro dell'operatore {#reviewed-additive-workflow}

1. **Prepara in staging una release di ritorno con lo stesso SDK (quando necessario):** usa
   `pnpm exec xec recovery-handlers --dry-run` (poi `--review <digest>`) per
   preparare in staging le sostituzioni revisionate degli handler TypeScript rispetto al commit B in un
   ref Git privato (`refs/omnitron/recovery/handlers-<review>`), esporta con
   `xec recovery-export` ed emetti con `xec recovery-issue`. Verifica i programmi
   di migrazione storici dell'incumbent in modo indipendente con `reviewRegistryCliRelease`
   da `@omnitron-dev/omnitron/recovery-review`.
2. **Qualifica il set di release:** `pnpm exec xec migrate-release plan` scrive una
   definizione di Pipeline manuale per le release A, B e C e il commit di probe
   protocol-3 (aggiungi `--approval` e `--approval-sha256` in modo coerente tra `plan`,
   `enrollment`, `review` e `apply` quando utilizzi un delta degli handler).
3. **Esporta e confronta gli input di enrollment:** dopo il successo della Pipeline QA,
   `pnpm exec xec migrate-release enrollment` esporta il digest di qualificazione
   e l'impronta del proprietario (`deploymentAuthorized: false`) prima di associare il
   data owner dell'host.
4. **Revisiona e applica:** esegui `pnpm exec xec migrate-release review`, ispeziona il
   `digest` restituito, quindi esegui `pnpm exec xec migrate-release apply` con
   `--review <digest>` e un nuovo `--operation-id <uuid>` in minuscolo.

| Esito | Significato |
| --- | --- |
| `accepted` | La candidata B ha superato la verifica e la readiness stabile (`3` finestre sane consecutive). |
| `returned` | L'incumbent A ha ripreso sullo schema originale verificato, oppure la release di ritorno C ha superato la verifica sullo schema avanzato. |
| `cancelled` | Il fence iniziale dei writer è stato rifiutato con prova di nessuna modifica. |
| `held` | Non esiste alcuna azione successiva dimostrata; preserva la prenotazione e ispeziona tramite `xec migrate-release status --operation-id <uuid>`. |

### API del data owner — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` esporta le primitive lato host del data
owner PostgreSQL utilizzate dai destinatari sottoposti a enrollment (`OmnitronPreservedDataOwner` su
un socket Unix privato `0600` sotto `$OMNITRON_HOME/migration-owner/owner.sock`):

| Export | Responsabilità |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Associa un `MigrationContext` approvato (`qualification`, `layout`), un UUID di operazione, `MigrationDataHost` e `PostgresMigrationStore` al socket Netron locale autenticato del proprietario |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Isola tramite fence i ruoli writer PostgreSQL tra i database e legge lo stato della barriera |
| `PostgresMigrationStore` / `observePostgresMigration` | Persiste ricevute durevoli dei comandi, verifica le partizioni mensili e osserva lo stato fisico di schema e cronologia |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Esegue transizioni revisionate di migrazione preservata e calcola digest canonici di revisione SHA-256 |
| `reviewRegistryCliRelease` | Verifica i programmi di migrazione storici emessi dal registry rispetto ai pin di sorgenti, SDK e lockfile (`RegistryCliReleaseRequest`) |

Consulta il [contratto del data owner installato](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/PRESERVED-MIGRATIONS.md)
per le modalità di guasto, le regole di riconciliazione e i confini di ripristino.

## Utilizzo programmatico e confini di responsabilità {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` è il livello operativo riutilizzabile
della CLI. Gestisce la chiusura e pulizia della connessione e restituisce informazioni sull'integrità. I runner
diretti espongono `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` e
`adoptChecksums`. `createMigrationRunnerWithPlugins` aggiunge hook del ciclo di vita senza
modificare il motore di esecuzione. Usa `migrationSqlClient(db)` per eseguire SQL parametrizzato
sulla connessione corrente del runner. `loadMigrationFiles(directory)` condivide il
caricatore di file Node con la CLI di compatibilità e preserva i checksum espliciti esportati.
`migrationLockKey(databaseName)` riproduce l'identità storica di lock di quella CLI
per gli hook di avvio; mantieni la stessa identità in tutti gli entry point.

Kysera rimane installabile in modo indipendente e gestisce i meccanismi di persistenza.
Titan aggiunge DI, ciclo di vita della connessione e contesto di transazione ambientale. Omnitron
aggiunge valori predefiniti operativi, comandi e diagnostica. Le applicazioni sono responsabili delle modifiche allo schema
e delle trasformazioni dei dati specifiche del dominio. La Console consuma i risultati RPC;
non dispone di un motore di migrazione e non possiede mai le credenziali del database.

Per il ripristino e l'invio delle notifiche, consulta [Diagnostica operativa](diagnostics.md).
