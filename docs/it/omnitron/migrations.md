---
id: "it/omnitron/migrations"
slug: "/it/docs/omnitron/migrations"
title: "Migrazioni del database"
description: "Definisci, ispeziona ed esegui le migrazioni del database tramite l'API condivisa e la CLI di Omnitron."
locale: "it"
canonicalId: "omnitron/migrations"
canonicalSha256: "6a498271297cea00"
---

# Migrazioni del database {#database-migrations}

Usa `@omnitron-dev/omnitron/migration` per la definizione, l'esecuzione e
l'ispezione delle migrazioni. `omnitron migrate` utilizza quella stessa API. Le
applicazioni non necessitano di una dipendenza separata da Kysera né di una
seconda CLI per le migrazioni.

## Inizia con una sola configurazione {#start-with-one-configuration}

Installa Omnitron e il driver utilizzato dalla tua applicazione. Questo esempio
PostgreSQL acquisisce un pool tramite un adapter minimale; non inizializza Titan
DI né avvia il daemon.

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
predefinito è `status`; l'ispezione non applica mai le migrazioni. `--daemon`
seleziona esplicitamente il registry e il database del daemon. Non può essere
combinato con `--config`. `--to NAME` applica un prefisso inclusivo; `--steps N`
è valido solo per `down`. Argomenti non validi o in conflitto generano un errore
prima di aprire il database.

`verify` termina con codice di uscita 2 in caso di definizioni modificate, file
mancanti **o checksum sconosciuti**. Un'operazione riuscita termina con 0; altri
errori restituiscono un codice di uscita diverso da zero e includono la causa e le
indicazioni per il ripristino. L'output JSON utilizza il normale contratto di
Omnitron `{ ok, data }` / `{ ok: false, error, diagnostic }`.

Le scritture dirette di migrazione da CLI richiedono l'autorità sul ciclo di vita in modalità standalone. Su un controller registrato, usa il [piano dello schema backend](./cli.md#backend-replacement) per le modifiche allo schema del daemon. Per un ecosistema standalone che fornisce script di migrazione dei pacchetti, `omnitron infra migrate --dry-run` elenca i pacchetti risolti in ordine di dipendenza.

## Garanzie e limiti {#guarantees-and-limits}

| Meccanismo | Comportamento |
| --- | --- |
| Esecuzione | Kysera gestisce il motore unico, incluse la CLI e le API di compatibilità Titan |
| Locking PostgreSQL | Una connessione dedicata mantiene l'advisory lock ed esegue le migrazioni; un pool a connessione singola è sufficiente |
| Atomicità predefinita | Il corpo di ogni migrazione, la riga di cronologia e il checksum vengono confermati insieme |
| Atomicità in batch | `transactionMode: 'batch'` conferma l'intera operazione insieme; richiede il supporto alle transazioni e l'arresto in caso di errore |
| Ispezione | `status`, `inspect` e le esecuzioni dry run non creano tabelle né adottano cronologia |
| Integrità | Le definizioni SQL dispongono di digest del contenuto; le callback arbitrarie devono fornire un `checksum` stabile |
| Rollback | Definizioni mancanti o handler `down` mancanti rifiutano l'intero piano prima di qualsiasi rollback |
| Nuovo tentativo | Nessun nuovo tentativo alla cieca dopo un errore di connessione ambiguo; ispeziona prima la cronologia persistente |
| Pulizia | I comandi chiudono le connessioni di propria competenza e preservano sia gli errori operativi sia quelli di pulizia |

Le nuove esecuzioni di migrazione su PostgreSQL del daemon e su SQLite locale
registrano i checksum tramite quello stesso motore. Le definizioni procedurali
più datate del daemon contengono digest sorgente SHA-256 dichiarati, verificati
rispetto ai rispettivi file sorgente immutabili in CI; la traspilazione e i
percorsi di installazione non li modificano. Le nuove definizioni SQL usano
`defineSqlMigration` per derivare il proprio digest direttamente dall'SQL.

Un database nuovo deve superare `omnitron --json migrate up --daemon` seguito da
`omnitron --json migrate verify --daemon`. Le righe di cronologia più datate
prive di checksum restano `unverified`: né l'ispezione né un ulteriore `up`
inventano un'integrità storica o sostituiscono i tempi di esecuzione registrati.
I corpi e la cronologia delle migrazioni esistenti non vengono riscritti
aggiungendo una dichiarazione di checksum. L'aggiornamento di un daemon con
queste dichiarazioni richiede un guardian che supporti la
[transizione verificata dei metadati](./backend-handoff.md#checksum-metadata-on-existing-migrations).
La CLI candidata segnala un guardian precedente prima di modificare lo stato del
ciclo di vita; ciò è distinto dall'applicazione di una migrazione dello schema o
dall'adozione di hash storici.

PostgreSQL e SQLite supportano modifiche transazionali dello schema. I comandi
DDL di MySQL possono eseguire un commit implicito, quindi la modalità batch
rifiuta MySQL. SQLite non dispone di advisory lock tra processi: scrittori
concorrenti possono fallire con un errore di risorsa occupata. Serializza i
deployment e gestisci esplicitamente tale errore. Un processo che possiede un
pool di driver deve osservare i relativi eventi di errore asincroni oltre alle
promise delle query rifiutate.

La modalità batch accetta un handle del database radice, non una transazione
gestita dal chiamante. Gli hook di completamento dei plugin vengono eseguiti
dopo il commit del batch. `MigrationHookError.applied` indica che la modifica al
database è stata confermata anche se il relativo observer è fallito: non
eseguire nuovamente il corpo della migrazione per riparare un observer.

## Adotta un'applicazione esistente {#adopt-an-existing-application}

Preserva il journal distribuito, i nomi delle versioni, la codifica dei checksum
e l'identità di lock. Non creare un secondo journal né dedurre l'esecuzione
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
Mantieni l'identità invariata durante un rolling deployment. Le nuove
applicazioni usano un checksum inline e un campo monotonico `execution_order`;
i journal esistenti devono aderire esplicitamente al proprio layout effettivo.
L'adapter rifiuta una colonna di ordinamento richiesta se non esiste. La ricerca
della cronologia PostgreSQL segue il `search_path` della connessione; uno
`schema` esplicito vincola il journal a tale schema. Un sidecar dei checksum
configurato viene creato solo in scrittura; l'ispezione non lo crea mai. I
metodi personalizzati `MigrationHistory` supportano i vincoli di archiviazione
esistenti senza reimplementare esecuzione, transazioni o locking.

Una riga storica priva di checksum è **unverified**, non la prova di un sorgente
invariato. Dopo aver verificato gli artefatti applicati, usa le API esplicite
del runner `adoptChecksums()` o `baseline(names)`. Entrambe acquisiscono il lock
di migrazione; nessuna sovrascrive un digest esistente. Una baseline registra
l'esecuzione senza eseguire il corpo della migrazione, quindi richiede la prova
che lo schema corrisponda già.

`createHardenedRunner` e `runMigrationCli` preservano il precedente formato Titan
per journal, lock e checksum dei sorgenti delle funzioni per i deployment
esistenti. Il relativo comportamento trust-on-first-use e di rollback-drift
resta una policy di compatibilità; le nuove applicazioni devono usare
`createMigrationRunner`. I costruttori di errori legacy sono esportati come
`LegacyMigrationLockError` e `LegacyMigrationChecksumError`.

## Migrazioni di proprietà dello stack {#stack-owned-migrations}

Una dipendenza dal database non autorizza modifiche allo schema. Dichiara un
unico proprietario della migrazione tramite il suo alias applicativo; il nome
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
`MigrationBinding` è esportato da `@omnitron-dev/omnitron`. Ogni modulo esporta
l'esistente `defineMigrationConfig` mostrato sopra. Il suo adapter di
cronologia, la codifica dei checksum e il lock restano indipendenti; l'array
specifica l'ordine di esecuzione, non un journal unificato.

`config` è relativo alla `cwd` dichiarata dell'applicazione. La normale build
del pacchetto deve emettere `releaseConfig` all'interno del proprio payload
compilato. Le release locali selezionate e i deployment remoti utilizzano
esattamente quel membro dell'artefatto verificato. Membri mancanti, modificati o
che escono dal perimetro rifiutano l'esecuzione; un alias importato mantiene il
pacchetto del proprio produttore. Non è previsto alcun fallback a un checkout dei
sorgenti o a un altro migrator.

Lo stesso piano normalizzato guida l'avvio locale, il deployment remoto e la
diagnostica. Prima del provisioning, lo stack locale valida la proprietà, i
percorsi e le destinazioni di connessione risolte. Prima della prima connessione
di migrazione, ogni configurazione viene importata e le relative definizioni
vengono risolte in un processo figlio isolato. Le factory delle definizioni
devono limitarsi a caricare le definizioni; `connect()` gestisce la creazione
della connessione. L'esecuzione usa quindi `executeMigrationOperation` dall'SDK
dell'applicazione stessa. Le callback SQL e di connessione possono comunque
fallire a runtime; il preflight non è garanzia che una migrazione andrà a buon
fine.

Una configurazione riceve il `DATABASE_URL` completo e risolto, incluse le
opzioni TLS e di sessione. Il percorso del database deve corrispondere al
database dichiarato. Le opzioni della query non possono sostituire host, porta,
database o credenziali dell'URL. Proprietari in conflitto della stessa
destinazione risolta rifiutano il piano. La risoluzione gestita dal vault resta
parte del contratto d'ambiente esistente dello stack; i segreti non viaggiano
mai come argomenti da riga di comando.

La preparazione delle migrazioni valida `settings.appEnv` rispetto a ogni
applicazione nello stack prima di selezionare i proprietari delle migrazioni.
Le applicazioni non migranti possono avere i propri override dell'ambiente; un
nome applicativo sconosciuto rifiuta comunque il piano. Ogni migrator selezionato
riceve solo il proprio ambiente applicativo risolto, inclusi i segreti gestiti,
anziché l'ambiente di altri membri dello stack.

Tutti i programmi richiesti vengono preparati prima di eseguirne uno qualsiasi.
Una migrazione fallita blocca l'attivazione dell'applicazione candidata e una
migrazione interrotta non viene mai ritentata automaticamente. I registry
confermati in precedenza restano confermati: non esiste una transazione globale
tra registry o database. Usa modifiche di schema compatibili, backup e
`status`/`verify` prima di decidere come riprendere.

I proprietari espliciti delle migrazioni sugli stack remoti devono risiedere su
un unico nodo univoco, elaborato prima dei consumer. Più proprietari distribuiti
su nodi diversi vengono rifiutati prima del provisioning: il percorso di
deployment attuale non dispone di una barriera di migrazione globale.
Un'applicazione replicata non viene ridotta silenziosamente a un proprietario
delle migrazioni arbitrario.

### Script esistenti {#existing-scripts}

`migrate: true` preserva il programma convenzionale `src/database/migrate.ts` →
`dist/database/migrate.js`, utilizzando il nome del database come alias
applicativo. Per questa sintassi di compatibilità, una `cwd` omessa o impostata
alla root mantiene `apps/<database>`; un'altra `cwd` dichiarata ha la
precedenza. Lo script riceve `DATABASE_URL` e i campi di connessione con prefisso
dell'app del produttore originale. Questo contratto legacy non può preservare le
opzioni di query dell'URL e le rifiuta anziché scartare le impostazioni TLS o di
routing. `migrationDir`, che non ha mai controllato l'esecuzione, viene
rifiutato con l'indicazione correttiva di dichiarare un binding esplicito.

Un opt-in assente o falso implica nessuna migrazione. I nodi remoti non deducono
più il permesso da `DATABASE_URL` o dalla presenza di uno script convenzionale.
I binding booleani legacy descrivono il database locale di ciascun nodo; usa un
proprietario esplicito per un database condiviso. Le allocazioni di nodi non
proprietari non eseguono mai il provisioning né la migrazione dei servizi del
proprio controller.

### Anteprima e diagnostica {#preview-and-diagnosis}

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

L'aggiunta di `--release <id> --ledger <file>` (array JSON ordinato fino a
512 KiB per programma di migrazione) instrada l'esecuzione tramite
`OmnitronProject.reviewReleaseMigrations` e `migrateRelease`, validando il ledger
di ciascun programma rispetto ai binding PostgreSQL mantenuti, esaminando al
massimo una modifica in sola lettura al mount del gateway (`gatewayTransition`,
`activationAuthorized: false`), segnalando eventuali conflitti di risorse attive
*prima* dell'arresto dell'applicazione (e riverificando immediatamente prima
dell'esecuzione) e ammettendo il bypass revisionato per dump sconosciuti solo su
un container PostgreSQL dimostratamente ritirato (`retiredBackup`).

Un comando `omnitron infra migrate --stack <project>/<stack>` privo di
`--dry-run`, `--status`, oppure di entrambi `--review <sha256>` e
`--request-id <uuid>` viene rifiutato prima di aprire qualsiasi connessione al
database. Il riutilizzo di un `--request-id` esistente non riesegue mai una
migrazione; ispezionane invece lo stato con `--status <uuid>`. Il parametro
opzionale `[app]` restringe la revisione o l'esecuzione a un singolo alias
applicativo. `--status` termina con codice diverso da zero ogni volta che lo
`state` della ricevuta non è `succeeded`.

Senza `--stack`, su un ecosistema standalone privo di una policy di migrazione
dello stack registrata, `omnitron infra migrate [app] [--dry-run]` risolve i
pacchetti del workspace dotati di uno script `migrate` ed esegue
`pnpm run migrate` una volta per pacchetto in ordine di dipendenza. Una policy
esplicita `migrate: false` non ricade mai sugli script del workspace.

La diagnostica dello stack nella Console e nella CLI mostra i proprietari e la
disponibilità dei programmi senza eseguire configurazioni né aprire una
connessione al database. L'accesso al database, la compatibilità dello schema e il
completamento delle migrazioni restano evidenze separate. I worker di runtime
devono ispezionare lo schema richiesto tramite l'API di sola lettura del runner
invece di applicare DDL all'avvio.

## Controlla una release di ritorno prima della prima scrittura {#post-write-recovery}

Supponi che una nuova release aggiunga una colonna e inizi a scriverla. L'applicazione precedentemente in esecuzione potrebbe non comprendere più le righe archiviate. Esamina tre release rilasciate prima di pianificare una simulazione.

| Ruolo | Domanda |
| --- | --- |
| `incumbent` | Quale release serve attualmente il traffico? |
| `candidate` | Quali file di migrazione aggiunge la release proposta? |
| `recovery` | Quale release di ritorno può preservare tale cronologia dopo l'inizio delle scritture? |

L'entry point lato server `@omnitron-dev/omnitron/recovery-review` legge sorgenti Git locali, manifest e archivi. Questo helper restituisce i percorsi di migrazione da esaminare in QA.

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

Fornisci `registeredRoot` come directory di configurazione fisica assoluta e `apps` come elenco completo degli alias degli artefatti, inclusi i payload statici. Ogni ruolo necessita dei propri `release`, `manifestSha256`, `storeRoot` e `sourceRoot`. Usa i byte del manifest rilasciato e un checkout sorgente pulito con lo stesso prefisso di configurazione del progetto registrato.

Una discrepanza può identificare file non registrati, sorgenti assenti o checksum modificati. Conserva gli inventari originali e indaga sul ruolo interessato. `reviewHistoricalMigrationScope` può spiegare il confine storico del produttore per un packer supportato. Non concede alcuna autorizzazione al deployment.

Lo stesso entry point `@omnitron-dev/omnitron/recovery-review` esporta anche gli helper per il ripristino degli handler e la verifica dei transcript utilizzati durante la qualificazione offline:

- `prepareHandlerRecovery(request)` e `stageHandlerRecoveryInputs(request, staging)` validano e predispongono gli input di modifica degli handler nei tre ruoli.
- `reviewHandlerRecovery(request, proof)` verifica il piano di ripristino predisposto rispetto alle evidenze di replay acquisite (`HandlerReplayEvidence`).
- `reviewEsbuildInputs(request)` valida gli input del profilo esbuild fissato (`EsbuildProfile`, `EsbuildPins`) tra gli artefatti della release.
- `verifyRecoveryTranscript(input)` verifica un transcript di ripristino registrato rispetto ai risultati di qualificazione attesi (`RecoveryQualificationExpected`).

Una revisione dei sorgenti riuscita lascia comunque aperta la questione della compatibilità dei dati. Esegui la Pipeline di qualificazione del ripristino in QA isolato, esercita le nuove scritture e verifica la release di ritorno rispetto a tali righe. Conserva l'ID dell'esecuzione riuscita e il commit di sonda (`probeCommit` accetta OID Git completi in minuscolo SHA-1 a 40 caratteri o SHA-256 a 64 caratteri sia in Console sia in `reviewedDeploymentRecovery`). Consulta i [requisiti delle evidenze di release](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/README.md#check-three-issued-releases-offline).

## Migrazioni PostgreSQL additive sottoposte a revisione e data owner {#reviewed-additive-postgres-migrations}

I normali controlli di deployment `preserve` e `seamless` rifiutano le aggiunte alla cronologia delle migrazioni. Per applicare una migrazione PostgreSQL additiva sottoposta a revisione tra una release attiva immutabile **A** (incumbent), una candidata preparata **B** e una distinta release di ritorno preparata **C** (che condivide la cronologia delle migrazioni e i file statici di B pur potendo servire i dati scritti da B), usa `pnpm exec xec migrate-release` insieme a un data owner PostgreSQL installato in modo indipendente sul destinatario.

### Prerequisiti {#reviewed-additive-prerequisites}

- Accessi al database separati per applicazione e migrazione con controllo esterno su tutti i writer.
- Un punto di ripristino verificato e archiviazione di audit sul controller.
- Evidenze di simulazione QA isolate complete e interrotte (incluso il replay) prodotte da una definizione di Pipeline revisionata e verificate prima della registrazione.
- I deployment esistenti mantengono la propria policy di migrazione attuale fino alla registrazione esplicita; la CLI non può registrare un data owner su un host.

### Flusso di lavoro dell'operatore {#reviewed-additive-workflow}

1. **Predisponi una release di ritorno con lo stesso SDK (quando necessario):** usa `pnpm exec xec recovery-handlers --dry-run` (poi `--review <digest>`) per predisporre sostituzioni revisionate di handler TypeScript rispetto al commit B in un ref Git privato (`refs/omnitron/recovery/handlers-<review>`), esporta con `xec recovery-export` e rilascia con `xec recovery-issue`. Verifica in modo indipendente i programmi di migrazione storici della release incumbent con `reviewRegistryCliRelease` da `@omnitron-dev/omnitron/recovery-review`.
2. **Qualifica il set di release:** `pnpm exec xec migrate-release plan` scrive una definizione di Pipeline manuale per le release A, B e C e il commit di sonda del protocollo 3 (aggiungi `--approval` e `--approval-sha256` in modo coerente tra `plan`, `enrollment`, `review` e `apply` quando usi un delta di handler).
3. **Esporta e confronta gli input di registrazione:** dopo il successo della Pipeline QA, `pnpm exec xec migrate-release enrollment` esporta il digest di qualificazione e il fingerprint del proprietario (`deploymentAuthorized: false`) prima di associare il data owner dell'host.
4. **Esamina e applica:** esegui `pnpm exec xec migrate-release review`, ispeziona il `digest` restituito, quindi esegui `pnpm exec xec migrate-release apply` con `--review <digest>` e un nuovo `--operation-id <uuid>` in minuscolo.

| Esito | Significato |
| --- | --- |
| `accepted` | La candidata B ha superato la verifica e la readiness stabile (`3` finestre integre consecutive). |
| `returned` | L'incumbent A è ripresa sullo schema originale verificato, oppure la release di ritorno C ha superato la verifica sullo schema avanzato. |
| `cancelled` | La barriera iniziale per i writer è stata rifiutata con prova di nessuna modifica. |
| `held` | Non esiste alcuna azione successiva provata; preserva la prenotazione e ispeziona tramite `xec migrate-release status --operation-id <uuid>`. |

### API del data owner — `@omnitron-dev/omnitron/recovery-review` {#data-owner-api}

`@omnitron-dev/omnitron/recovery-review` esporta le primitive del data owner PostgreSQL lato host utilizzate dai destinatari registrati (`OmnitronPreservedDataOwner` su un socket Unix privato `0600` sotto `$OMNITRON_HOME/migration-owner/owner.sock`):

| Export | Responsabilità |
| --- | --- |
| `createPostgresDataOwner` / `serveMigrationDataOwner` | Associa un `MigrationContext` approvato (`qualification`, `layout`), un UUID di operazione, `MigrationDataHost` e `PostgresMigrationStore` al socket locale autenticato del proprietario Netron |
| `PostgresMigrationFence` / `readPostgresMigrationBarrier` | Isola i ruoli writer di PostgreSQL tra i database e legge lo stato della barriera |
| `PostgresMigrationStore` / `observePostgresMigration` | Persiste le ricevute durevoli dei comandi, verifica le partizioni mensili e osserva lo stato fisico di schema e cronologia |
| `createPreservedMigrationRunner` / `migrationReviewDigest` | Esegue transizioni di migrazione preservate e sottoposte a revisione e calcola i digest canonici SHA-256 di revisione |
| `reviewRegistryCliRelease` | Verifica i programmi di migrazione storici rilasciati dal registro rispetto ai pin di sorgente, SDK e lockfile (`RegistryCliReleaseRequest`) |

Consulta il [contratto del data owner installato](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/PRESERVED-MIGRATIONS.md) per le modalità di guasto, le regole di riconciliazione e i confini di ripristino.

## Uso programmatico e confini di responsabilità {#programmatic-use-and-responsibility-boundaries}

`executeMigrationOperation(config, options)` è il livello operativo riutilizzabile della CLI. Gestisce la chiusura e pulizia delle connessioni e restituisce informazioni sull'integrità. I runner diretti espongono `up`, `upTo`, `down`, `reset`, `inspect`, `baseline` e `adoptChecksums`. `createMigrationRunnerWithPlugins` aggiunge hook del ciclo di vita senza modificare il motore di esecuzione. Usa `migrationSqlClient(db)` per SQL parametrizzato sulla connessione corrente del runner. `loadMigrationFiles(directory)` condivide il file loader Node con la CLI di compatibilità e preserva i checksum esportati esplicitamente. `migrationLockKey(databaseName)` riproduce l'identità di lock storica di quella CLI per gli hook di avvio; mantieni la stessa identità su tutti gli entry point.

Kysera rimane installabile in modo indipendente e detiene i meccanismi di persistenza. Titan aggiunge DI, ciclo di vita delle connessioni e contesto transazionale ambientale. Omnitron aggiunge impostazioni operative predefinite, comandi e diagnostica. Le applicazioni gestiscono le modifiche allo schema e le trasformazioni dei dati specifiche del dominio. La Console consuma i risultati RPC; non dispone di alcun motore di migrazione e non detiene mai credenziali del database.

Per il ripristino e l'invio delle notifiche, consulta [Diagnostica operativa](diagnostics.md).
