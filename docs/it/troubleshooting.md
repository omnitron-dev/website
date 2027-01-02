---
sidebar_position: 4
id: "it/troubleshooting"
slug: "/it/docs/troubleshooting"
title: "FAQ e risoluzione dei problemi"
description: "Domande frequenti e ostacoli comuni lungo l'intero stack."
locale: "it"
canonicalId: "troubleshooting"
canonicalSha256: "93ea7eb9aa6eef08"
---

# FAQ e risoluzione dei problemi {#faq-troubleshooting}

Per errori `E401`, versioni dei pacchetti mancanti, problemi di integrità del lockfile o errori legati all'età minima di rilascio, inizia dalla [diagnostica del registry](./getting-started/package-registry.md#troubleshooting).

Le domande e gli errori più frequenti. Le pagine dei singoli moduli
includono ciascuna una sezione "Anti-pattern" — questa pagina raccoglie
quelli trasversali.

## FAQ {#faq}

### Perché i decoratori? {#why-decorators}

Titan legge le dichiarazioni di servizi, moduli e iniezioni dai decoratori TypeScript. Per la configurazione pubblicata, abilita `experimentalDecorators` ed `emitDecoratorMetadata` e importa `reflect-metadata` prima del bootstrap. I token espliciti identificano le interfacce a runtime. [Avvio rapido](./getting-started/quickstart.md) · [Dependency injection](./titan/di/overview.md)

### Perché un container DI personalizzato (Nexus)? {#why-a-custom-di-container-nexus}

Nexus gestisce i provider all'interno di Titan. Un token identifica cosa risolvere, un provider descrive come costruirlo e lo scope controlla la durata dell'istanza. Un pool di database può vivere per l'intero ciclo di vita dell'applicazione, mentre un contesto di richiesta appartiene a una singola chiamata. [Dichiarazione dei provider](./titan/di/providers.md) · [Scope](./titan/di/scopes.md)

### Perché MessagePack anziché JSON per il formato wire? {#why-messagepack-over-json-for-the-wire}

Il protocollo binario di Netron utilizza MessagePack. Entrambe le estremità devono concordare sui tipi di estensione quando un valore richiede più di un semplice numero, stringa, oggetto o array. Titan registra codec per valori come `Date`, `Map` e `BigInt`. La dimensione codificata dipende dai messaggi effettivi. [Tipi wire e codici di estensione](./titan/netron/serialization.md)

### Perché un solo daemon e non sidecar per singola app? {#why-one-daemon-not-per-app-sidecars}

Ogni nodo espone un unico control plane per le applicazioni registrate. La CLI e la Console usano Netron per leggere lo stato e richiedere operazioni sul ciclo di vita. Con l'esecuzione residente, l'owner mantiene i processi applicativi e il guardian supervisiona il backend. Questo consente alla sostituzione del backend di preservare le applicazioni in esecuzione. [Architettura illustrata del nodo](./omnitron/architecture.md) · [Sostituzione del backend](./omnitron/backend-handoff.md)

### Perché un monorepo? {#why-monorepo}

Il workspace permette ai manutentori di modificare insieme un contratto di servizio, il relativo client e i rispettivi test. Le applicazioni in repository separati possono pubblicare i propri tipi condivisi come pacchetto. Entrambe le configurazioni richiedono comunque un piano di compatibilità quando client e server vengono distribuiti in modo indipendente. [Struttura del workspace](./foundations/monorepo.md)

### Titan è pronto per la produzione? {#is-titan-production-ready}

Valuta i percorsi da cui dipende la tua applicazione. Metti alla prova avvio, arresto controllato, dipendenze non funzionanti, migrazioni e ripristino sotto carico rappresentativo. La guida alla readiness elenca le verifiche e la pagina sulla compatibilità indica i runtime supportati. [Prontezza alla produzione](./deployment/production-readiness.md) · [Compatibilità](./reference/compatibility.md)

### Perché manca il modulo X? {#why-isnt-there-x-module}

La [mappa dei moduli](./titan/modules/module-map.mdx) elenca le integrazioni pubblicate e le relative responsabilità. Per una funzionalità specifica dell'applicazione, dichiara i suoi provider, le sue dipendenze e il ciclo di vita come modulo Titan. [Scrivere un modulo](./titan/modules-system/authoring-modules.md)

### Posso usare Bun o Deno? {#can-i-use-bun-or-deno}

Il daemon Omnitron viene eseguito su Node.js. Alcuni pacchetti di libreria testano inoltre API selezionate su Bun e Deno. Verifica la coppia pacchetto e runtime importata dalla tua applicazione. [Copertura cross-runtime](./testing/cross-runtime.md) · [Compatibilità](./reference/compatibility.md)

### Come funzionano prezzi e licenza? {#how-does-pricing--licensing-work}

Il repository pubblico di Omnitron è distribuito sotto licenza MIT. La sua licenza stabilisce i termini per l'utilizzo e la distribuzione del codice. Hosting, domini ed eventuali servizi esterni attivati comportano costi separati. [Licenza](https://github.com/omnitron-dev/omni/blob/v0.4.48/LICENSE)

### Quando NON usare questo stack? {#when-should-i-not-use-this-stack}

Scegli i pacchetti di cui il tuo progetto ha bisogno. Lumen può pubblicare un sito statico su un normale web host. Xec può eseguire una singola automazione in modo indipendente. Un browser può chiamare Netron tramite `netron-browser` senza React. Il supervisor è utile quando desideri un control plane persistente per processi e infrastruttura. [Casi d'uso di Lumen](./lumen/use-cases.md) · [Starter di progetto](./omnitron/projects.md#choose-a-project) · [Compatibilità](./reference/compatibility.md)

## Risoluzione dei problemi {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

Il container non è riuscito a trovare un provider per il token `X`. Cause:

| Causa | Soluzione |
| ----- | --- |
| Modulo non importato | Aggiungilo a `imports: [...]` del modulo padre |
| Provider mancante | Aggiungi `{provide: TOKEN, useClass: ...}` a `providers: [...]` |
| Dipendenza circolare | Ispeziona il percorso delle dipendenze ed estrai il provider condiviso oppure introduci un confine esplicito |
| Due versioni di `@omnitron-dev/titan` installate | `pnpm why @omnitron-dev/titan` — dovrebbe riportare una sola versione risolta |
| Riferimento al modulo errato (ad es. importazione dell'app `Foo` quando il servizio è in `Bar`) | Usa `app.resolve(TOKEN)` per l'introspezione, quindi traccia le dichiarazioni |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Questo errore compare quando avvii un'app in modalità module-worker di Omnitron:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Causa: l'app ha fissato una versione di `@omnitron-dev/titan` diversa rispetto al daemon, **oppure** il workspace ha directory `node_modules` parallele che si risolvono in modo diverso.

Soluzione: esegui `pnpm dedupe`, poi `pnpm why @omnitron-dev/titan` — deve restituire una sola versione risolta. In caso contrario, allinea gli intervalli delle peer dependency tra i pacchetti.

### L'app si avvia, ma la prima richiesta rimane in sospeso {#app-boots-but-first-request-hangs}

Probabilmente un servizio pesante non è ancora stato inizializzato. Esegui il caricamento eager in `afterCreate`:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Vedi [Best practice / Caricamento eager di servizi pesanti](./omnitron/best-practices.md#eager-loading-heavy-services).

### Il watcher si attiva continuamente in dev {#watcher-fires-constantly-in-dev}

Per prima cosa identifica il watcher. Le applicazioni bootstrap utilizzano il grafo degli import di esbuild; le applicazioni basate su comandi utilizzano il watcher del filesystem. I file di test, le dipendenze e le directory di output generate vengono ignorati per impostazione predefinita dal watcher del filesystem, inclusi `node_modules`, `dist`, `.turbo`, `coverage` e `.next`.

Le esclusioni aggiuntive sono **segmenti di percorso**, non espressioni glob:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

Non usare `**/dist/**`: non è un segmento corrispondente. Ispeziona il percorso modificato nel log e rimuovi un watcher ridondante invece di osservare l'output generato dai pacchetti esterni di un'applicazione bootstrap. Vedi [sviluppo in workspace condivisi](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Un pacchetto sorgente del workspace fallisce durante la lettura di una definizione di bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Se un pacchetto che esporta sorgenti importa un modulo `.js` adiacente che esiste solo come TypeScript, il semplice caricamento tramite Node non è sufficiente. Il lettore delle definizioni deve compilare quel grafo del workspace con la stessa policy del bundler dell'applicazione. Anche i decorator e le parameter property richiedono la compilazione; cambiare semplicemente l'estensione di un import non risolve quel contratto.

Verifica l'owner attivo e il backend con `omnitron backend status`. Un passaggio di consegne del backend preserva il codice caricato dall'owner. Verifica il percorso sorgente di sviluppo rispetto all'esatto runtime dell'owner prima di avviare i carichi di lavoro; proteggi qualsiasi sostituzione necessaria dell'owner con un piano concreto di pausa e rollback. Non copiare file JavaScript nelle directory dei sorgenti né sostituire una release fissa dichiarando che il source watching del backend è abilitato.

### "Daemon already running" {#daemon-already-running}

Esegui `omnitron backend status` e `omnitron status` per identificare il backend attivo, il relativo owner e le applicazioni in esecuzione. Un identificatore di processo da solo non può stabilire la titolarità dopo un riavvio. Per un aggiornamento del runtime interrotto, ispeziona il piano salvato con `omnitron runtime update status`; la sua ricevuta identifica l'azione di ripristino supportata. [Ciclo di vita del daemon](./omnitron/daemon.md) · [Aggiornamenti del runtime](./omnitron/cli.md#local-runtime-updates)

### Flapping di heartbeat / discovery {#heartbeat--discovery-flapping}

Identifica il livello che ha segnalato la perdita. `omnitron node check` verifica la connessione del nodo registrato. Un'applicazione che utilizza Titan Discovery mantiene il proprio heartbeat e TTL nel proprio registro. Confronta gli intervalli effettivi di heartbeat, la latenza del registro e il TTL configurato prima di modificarne le soglie. [Ottimizzazione del TTL di Discovery](./titan/modules/discovery.mdx#ttl-tuning-guide)

### La build fallisce con "broken anchor" {#build-fails-with-broken-anchor}

I link Markdown di Lumen utilizzano ID di ancoraggio derivati dai titoli. Se crei un link verso `#someAnchor` ma il titolo è `## Some long heading`, l'ancora è `#some-long-heading`.

Soluzione: fai corrispondere lo slug generato automaticamente. Esegui la build; l'avviso mostra il percorso risolto.

### Il componente React effettua troppi re-render {#react-component-re-renders-too-often}

Per prima cosa distingui un render React da una richiesta di rete utilizzando il pannello Network del browser. Netron React deriva la chiave di cache dal servizio, dal metodo e dagli argomenti serializzati. Un nuovo array allocato con gli stessi valori può comunque identificare la stessa query.

Se una richiesta si ripete, controlla la chiave, i remount del componente, `staleTime`, l'invalidazione e le impostazioni di refetch. Se la chiave e il conteggio delle richieste sono stabili, utilizza il profiler di React per individuare lo stato o il render del componente padre che è cambiato. [Cache delle query e opzioni di refetch](./frontend/netron/caching.md#cache-key)

### Errore TypeScript "Type X is not assignable to type Y" dopo una modifica sul server {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Confronta gli argomenti e il tipo di ritorno del chiamante con la nuova dichiarazione del servizio. Aggiorna il consumer e i relativi test in base al contratto previsto. Se client e server vengono distribuiti separatamente, introduci una transizione compatibile prima di richiedere la nuova struttura. [Contratti di servizio](./titan/netron/services.md)

### "Maximum call stack exceeded" nei middleware {#maximum-call-stack-exceeded-in-middleware}

Middleware ricorsivo — di solito un middleware che chiama `next()` rientrando nello stesso middleware (guard dimenticata, tentativi infiniti).

Soluzione: limita i tentativi e assicurati che `next()` venga chiamato esattamente una volta per invocazione.

### La webapp mostra ChunkLoadError dopo il deploy {#webapp-shows-chunkloaderror-after-deploy}

Il vecchio HTML salvato nella cache del browser di un utente tenta di recuperare chunk JS eliminati della build precedente.

Soluzioni (combinale entrambe):
1. **Mantieni online i chunk con hash precedenti tra le release:** riporta gli asset della build precedente nel pool immutabile di asset statici dell'host tramite `omnitron --json fleet publish-assets` (o `carryPreviousBuildForward` / `publishLocalAssets` — vedi [Pool immutabili di asset statici](./omnitron/releases.md#immutable-static-asset-pools)), e restituisci un vero `404` con `Cache-Control: no-store` per gli asset mancanti anziché un fallback HTML della SPA.
2. **Ripristina in modo pulito nel browser:** utilizza `useUpdateMonitor` / `isChunkLoadError` di Prism (o un listener globale su `error`/`unhandledrejection`) per ricaricare la pagina una volta per sessione quando un bundle attivo viene sostituito.

### L'ingress dell'host è bloccato in `recoveryPending` o in conflitto di generazione {#host-ingress-recovery-pending}

Un comando interrotto tra `omnitron infra ingress configure`, `apply`, `restore`, `rollback-takeover` o `remove` lascia un journal di pubblicazione persistente, oppure un altro operatore ha avanzato la generazione dell'ingress dell'host prima dell'esecuzione del tuo apply.

- Ispeziona prima lo stato: `omnitron --json infra ingress status` (`generation`, `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Se `recoveryPending` è true dopo un crash o un ricaricamento fallito, riconcilia esplicitamente il journal con `omnitron --json infra ingress recover` prima di ritentare qualsiasi deploy.
- In caso di conflitto di generazione, rileggi lo stato, riesegui `infra ingress validate` con il nuovo `expectedGeneration` e applica solo il tuo manifest owner `(project, stack, app)`. Vedi [Ingress pubblico gestito dall'host](./omnitron/infrastructure.md#host-owned-public-ingress).

### Aggiornamento del backend o ricaricamento del gateway locale bloccato dopo un'interruzione {#backend-upgrade-recovery}

- Se un backend candidato è fallito dopo aver pubblicato il proprio certificato o è terminato sotto un blocco `unconfirmed`, ispeziona il piano di ripristino con `omnitron backend installation --recovery` e `omnitron backend recover <checkpoint> --certified-candidate --check` (oppure `omnitron backend recover --current-state --check`), quindi applica solo il review digest corrispondente (`--review <digest>`). Vedi [Passaggio di consegne del backend](./omnitron/backend-handoff.md).
- Se un riavvio locale di Docker ha interrotto il collegamento upstream del gateway, verifica e ricarica con `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate`.

### Redis "ECONNREFUSED" all'avvio in dev {#redis-econnrefused-on-dev-boot}

Il container dell'infrastruttura non è avviato. Puoi eseguire:

- `omnitron up` (esegue il provisioning automatico dell'infrastruttura).
- `omnitron infra up` (solo l'infrastruttura).
- Controlla `omnitron infra status` (alias `ps`).

### Migrazione del database bloccata {#database-migration-locked}

Il runner non è riuscito ad acquisire il lock di migrazione. Controlla il deploy già in corso e ispeziona lo stato delle migrazioni per lo stesso database. In PostgreSQL, `pg_locks` identifica chi detiene gli advisory lock e `pg_stat_activity` ne identifica le sessioni. Gli advisory lock a livello di sessione vengono rilasciati quando la connessione detentrice termina. `pg_advisory_unlock_all()` ha effetto solo sulla sessione che la chiama.

Lascia terminare la migrazione attiva oppure utilizza la procedura di ripristino del deploy proprietario. Una volta che il detentore ha terminato, verifica la cronologia delle migrazioni e i checksum prima di riprovare. [Migrazioni Omnitron](./omnitron/migrations.md) · [Advisory lock in PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

L'endpoint di health impiega più tempo di `health.timeout` (impostazione predefinita 5 s).

Cause:
- Il probe esegue una vera query al DB — dovrebbe usare il riepilogo di health memorizzato in cache.
- Un indicatore si blocca — esegui `omnitron health-check <app>` per ottenere il report dettagliato per singolo probe e individuare l'indicatore lento.

Soluzione: memorizza in anticipo in cache il risultato di health; imposta timeout per singolo indicatore.

### "JWT expired" ma ho appena effettuato l'accesso {#jwt-expired-but-i-just-signed-in}

Controlla l'orologio del verificatore rispetto al servizio emittente e confronta i claim di scadenza e di inizio validità del token con la tolleranza di disallineamento (skew) configurata. Mantieni il token all'interno degli strumenti attendibili dell'applicazione. Correggi prima il clock drift, quindi rivedi la durata dell'access token e la gestione del refresh. [Emissione e rotazione dei token](./auth/token-issuance.md)

### Il comando CLI non restituisce nulla {#cli-command-returns-nothing}

Usa `--json` per vedere l'output grezzo. La maggior parte dei comandi sopprime l'output se non c'è nulla da mostrare.

```bash
omnitron --json status
```

### La pull request fallisce nella CI su un test non correlato {#pull-request-fails-ci-on-unrelated-test}

Verifica la presenza di stato condiviso tra i test. Cause comuni:
- `vi.useFakeTimers()` non ripristinato — influisce sul test successivo.
- Stato di mock singleton — esegui `vi.clearAllMocks()` in `beforeEach`.
- Riga nel DB rimasta da un test senza rollback.
- Scritture sul filesystem al di fuori di `tmp/`.

Esegui il test fallito in isolamento: `vitest run path/to/file.test.ts -t 'test name'`.

## Dove guardare successivamente {#where-to-look-next}

Se le domande precedenti non ti hanno aiutato:

| Sintomo | Pagina |
| ------- | ---- |
| Problema specifico del modulo | La pagina del modulo → sezione "Anti-pattern" |
| Problema RPC / wire | [Trasporti Netron](./frontend/netron/transports.md) + [errori](./frontend/netron/errors.md) |
| Problema di autenticazione | [Auth e RBAC](./omnitron/auth-rbac.md) |
| Il daemon non si avvia | [Daemon](./omnitron/daemon.md) |
| Problema nei test | [Testing](./testing/index.md) |
| Lentezza / CPU elevata | [Osservabilità](./omnitron/observability.md) |
| Infrastruttura (Postgres/Redis) | [Infrastruttura](./omnitron/infrastructure.md) |
| Rendering errato del componente | [Componenti Prism](./frontend/prism/components.md) |
| Vuoi contribuire con una correzione | [Contribuire](./community/contributing.md) |

## Vedi anche {#see-also}

- [Confronto](./comparison.md) — contesto su "perché questo stack"
- [Best practice](./omnitron/best-practices.md) — pattern che prevengono la maggior parte dei problemi precedenti
- [Architettura](./foundations/architecture.md) — come si compongono i livelli
