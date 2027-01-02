---
sidebar_position: 4
id: "it/troubleshooting"
slug: "/it/docs/troubleshooting"
title: "FAQ e risoluzione dei problemi"
description: "Domande frequenti e difficoltà comuni lungo tutto lo stack."
locale: "it"
canonicalId: "troubleshooting"
canonicalSha256: "c2d91064f6c61db0"
---

# FAQ e risoluzione dei problemi {#faq-troubleshooting}

Per `E401`, versioni di pacchetto mancanti, integrità del lockfile o un errore di età minima di rilascio, inizia dalla [diagnostica del registry](./getting-started/package-registry.md#troubleshooting).

Le domande e gli errori più frequenti. Le pagine dei singoli
moduli includono ciascuna una sezione "Anti-pattern" — questa pagina
raccoglie quelli trasversali.

## FAQ {#faq}

### Perché usare i decorator? {#why-decorators}

Titan legge le dichiarazioni di servizi, moduli e iniezioni dai decorator di TypeScript. Per la configurazione pubblicata, abilita `experimentalDecorators` ed `emitDecoratorMetadata` e importa `reflect-metadata` prima del bootstrap. I token espliciti identificano le interfacce a runtime. [Avvio rapido](./getting-started/quickstart.md) · [Dependency injection](./titan/di/overview.md)

### Perché un container DI personalizzato (Nexus)? {#why-a-custom-di-container-nexus}

Nexus gestisce i provider all'interno di Titan. Un token identifica cosa risolvere, un provider descrive come costruirlo e lo scope controlla per quanto tempo vive l'istanza. Un pool di database può durare per l'intero ciclo di vita dell'applicazione, mentre un contesto di richiesta appartiene a una singola chiamata. [Dichiarazioni dei provider](./titan/di/providers.md) · [Scope](./titan/di/scopes.md)

### Perché MessagePack anziché JSON sul wire? {#why-messagepack-over-json-for-the-wire}

Il protocollo binario di Netron utilizza MessagePack. Entrambe le estremità devono concordare sui tipi di estensione quando un valore richiede qualcosa in più rispetto a un semplice numero, stringa, oggetto o array. Titan registra codec per valori come `Date`, `Map` e `BigInt`. La dimensione codificata dipende dai messaggi effettivi. [Tipi wire e codici di estensione](./titan/netron/serialization.md)

### Perché un unico daemon e non sidecar per singola app? {#why-one-daemon-not-per-app-sidecars}

Ogni nodo espone un unico control plane per le applicazioni registrate. La CLI e la Console usano Netron per leggere lo stato e richiedere operazioni sul ciclo di vita. Con l'esecuzione residente, l'owner mantiene i processi delle applicazioni e il guardian supervisiona il backend. Questo consente di sostituire il backend preservando le applicazioni in esecuzione. [Architettura illustrata del nodo](./omnitron/architecture.md) · [Sostituzione del backend](./omnitron/backend-handoff.md)

### Perché un monorepo? {#why-monorepo}

Il workspace consente ai maintainer di modificare insieme il contratto di un servizio, il relativo client e i test. Le applicazioni in repository separati possono pubblicare i propri tipi condivisi come pacchetto. Entrambe le organizzazioni richiedono comunque un piano di compatibilità quando client e server vengono distribuiti in modo indipendente. [Struttura del workspace](./foundations/monorepo.md)

### Titan è pronto per la produzione? {#is-titan-production-ready}

Valuta i percorsi da cui dipende la tua applicazione. Metti alla prova l'avvio, lo shutdown controllato, il fallimento delle dipendenze, le migrazioni e il ripristino sotto un carico rappresentativo. La guida alla readiness elenca i controlli e la pagina sulla compatibilità indica i runtime supportati. [Prontezza per la produzione](./deployment/production-readiness.md) · [Compatibilità](./reference/compatibility.md)

### Perché non esiste il modulo X? {#why-isnt-there-x-module}

La [mappa dei moduli](./titan/modules/module-map.mdx) elenca le integrazioni pubblicate e le relative responsabilità. Per una funzionalità specifica dell'applicazione, dichiara i suoi provider, le dipendenze e il ciclo di vita come modulo Titan. [Creare un modulo](./titan/modules-system/authoring-modules.md)

### Posso usare Bun o Deno? {#can-i-use-bun-or-deno}

Il daemon di Omnitron gira su Node.js. Alcuni pacchetti libreria testano anche API selezionate su Bun e Deno. Verifica la coppia pacchetto-runtime importata dalla tua applicazione. [Copertura cross-runtime](./testing/cross-runtime.md) · [Compatibilità](./reference/compatibility.md)

### Come funzionano prezzi e licenze? {#how-does-pricing--licensing-work}

Il repository pubblico di Omnitron è distribuito sotto licenza MIT. La licenza stabilisce i termini per l'uso e la distribuzione del codice. Hosting, domini ed eventuali servizi esterni abilitati comportano costi separati. [Licenza](https://github.com/omnitron-dev/omni/blob/v0.4.51/LICENSE)

### Quando NON conviene usare questo stack? {#when-should-i-not-use-this-stack}

Scegli i pacchetti di cui il tuo progetto ha bisogno. Lumen può pubblicare un sito statico su un normale web host. Xec può eseguire una singola automazione in modo indipendente. Un browser può chiamare Netron tramite `netron-browser` senza React. Il supervisor è rilevante quando desideri un control plane persistente per processi e infrastruttura. [Casi d'uso di Lumen](./lumen/use-cases.md) · [Starter di progetto](./omnitron/projects.md#choose-a-project) · [Compatibilità](./reference/compatibility.md)

## Risoluzione dei problemi {#troubleshooting}

### "Cannot resolve token X" {#cannot-resolve-token-x}

Il container non è riuscito a trovare un provider per il token `X`. Cause:

| Causa | Soluzione |
| ----- | --------- |
| Modulo non importato | Aggiungerlo a `imports: [...]` del modulo padre |
| Provider mancante | Aggiungere `{provide: TOKEN, useClass: ...}` a `providers: [...]` |
| Dipendenza circolare | Ispezionare il grafo delle dipendenze ed estrarre il provider condiviso oppure introdurre un confine esplicito |
| Due versioni di `@omnitron-dev/titan` installate | `pnpm why @omnitron-dev/titan` — dovrebbe segnalare una sola versione risolta |
| Riferimento al modulo errato (es. importazione dell'app `Foo` mentre il servizio è in `Bar`) | Usare `app.resolve(TOKEN)` per l'introspezione, quindi tracciare le dichiarazioni |

### "Container class identity mismatch" {#container-class-identity-mismatch}

Questo errore compare quando si avvia un'app in modalità module-worker di Omnitron:

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

Causa: l'app ha bloccato una versione di `@omnitron-dev/titan` diversa
rispetto al daemon, **oppure** il workspace ha `node_modules`
paralleli che risolvono il pacchetto in modo differente.

Soluzione: `pnpm dedupe`, poi `pnpm why @omnitron-dev/titan` — deve
restituire una sola versione risolta. In caso contrario, allineare gli
intervalli delle peer-dependency tra i pacchetti.

### L'app si avvia, ma la prima richiesta rimane in sospeso {#app-boots-but-first-request-hangs}

Probabilmente un servizio pesante non è ancora stato inizializzato. Eseguirne il caricamento anticipato in
`afterCreate`:

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

Vedere [Best practice / Eager-loading dei servizi pesanti](./omnitron/best-practices.md#eager-loading-heavy-services).

### Il watcher si attiva continuamente in dev {#watcher-fires-constantly-in-dev}

Per prima cosa identificare il watcher. Le applicazioni bootstrap utilizzano il grafo di importazione di esbuild;
le applicazioni basate su comandi utilizzano il watcher del filesystem. File di test, dipendenze
e directory di output generate vengono ignorati dal watcher del filesystem per
impostazione predefinita, inclusi `node_modules`, `dist`, `.turbo`, `coverage` e `.next`.

Le esclusioni aggiuntive sono **segmenti di percorso**, non espressioni glob:

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

Non usare `**/dist/**`: non è un segmento valido per il matching. Ispezionare il percorso modificato nel
log e rimuovere un watcher ridondante invece di monitorare l'output generato
dai pacchetti esterni di un'applicazione bootstrap. Vedere
[sviluppo in workspace condiviso](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps).

### Un pacchetto sorgente del workspace fallisce durante la lettura di una definizione di bootstrap {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

Se un pacchetto che esporta sorgenti importa un modulo fratello `.js` che esiste solo come
TypeScript, il semplice caricamento in Node non è sufficiente. Il lettore della definizione deve
compilare quel grafo del workspace con la stessa policy del bundler dell'applicazione.
Anche i decorator e le parameter property richiedono la compilazione; la sola modifica
di un'estensione di importazione non risolve questo contratto.

Controllare sia l'owner attivo sia il backend con `omnitron backend status`.
Un handoff del backend preserva il codice già caricato dall'owner. Verificare il percorso dei
sorgenti di sviluppo rispetto all'esatto runtime dell'owner prima di avviare i workload; mantenere ogni
eventuale sostituzione necessaria dell'owner dietro un piano concreto di pausa e rollback. Non
copiare file JavaScript nelle directory dei sorgenti e non sostituire una release fissa mentre
si dichiara che il source watching del backend è abilitato.

### "Daemon already running" {#daemon-already-running}

Eseguire `omnitron backend status` e `omnitron status` per identificare il backend attivo, il relativo owner e le applicazioni in esecuzione. Un solo identificatore di processo non può stabilire la titolarità dopo un riavvio. Per un aggiornamento del runtime interrotto, ispezionare il piano salvato con `omnitron runtime update status`; la sua ricevuta identifica l'azione di ripristino supportata. [Ciclo di vita del daemon](./omnitron/daemon.md) · [Aggiornamenti del runtime](./omnitron/cli.md#local-runtime-updates)

### Oscillazioni di heartbeat / discovery {#heartbeat--discovery-flapping}

Identificare il livello che ha segnalato la perdita. `omnitron node check` verifica la connessione al nodo registrato. Un'applicazione che utilizza Titan Discovery mantiene il proprio heartbeat e TTL nel proprio registro. Confrontare gli intervalli effettivi tra gli heartbeat, la latenza del registro e il TTL configurato prima di modificarne le soglie. [Guida alla calibrazione del TTL di Discovery](./titan/modules/discovery.mdx#ttl-tuning-guide)

### La build fallisce con "broken anchor" {#build-fails-with-broken-anchor}

I link Markdown di Lumen utilizzano ID di ancoraggio derivati
dai titoli. Se ci si collega a `#someAnchor` ma il titolo è
`## Some long heading`, l'ancora è `#some-long-heading`.

Soluzione: far corrispondere lo slug generato automaticamente. Eseguire la build; l'avviso
mostra il percorso risolto.

### Il componente React effettua troppi re-render {#react-component-re-renders-too-often}

Per prima cosa distinguere un render React da una richiesta di rete utilizzando il pannello Network del browser. Netron React deriva la chiave di cache dal servizio, dal metodo e dagli argomenti serializzati. Un array appena allocato contenente gli stessi valori può comunque identificare la stessa query.

Se una richiesta si ripete, controllare la chiave, i remount del componente, `staleTime`, l'invalidazione e le impostazioni di refetch. Se la chiave e il conteggio delle richieste sono stabili, usare il profiler di React per individuare lo stato o il render del componente padre che è cambiato. [Opzioni di cache delle query e refetch](./frontend/netron/caching.md#cache-key)

### Errore TypeScript "Type X is not assignable to type Y" dopo una modifica sul server {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

Confrontare gli argomenti e il tipo di ritorno del chiamante con la nuova dichiarazione del servizio. Aggiornare il consumer e i relativi test rispetto al contratto previsto. Se client e server vengono distribuiti separatamente, introdurre una transizione compatibile prima di richiedere la nuova struttura. [Contratti dei servizi](./titan/netron/services.md)

### "Maximum call stack exceeded" nel middleware {#maximum-call-stack-exceeded-in-middleware}

Middleware ricorsivo — di solito un middleware che chiama `next()`
e rientra nello stesso middleware (guardia dimenticata, retry
infinito).

Soluzione: limitare il numero di tentativi e assicurarsi che `next()` venga invocato esattamente una volta per
esecuzione.

### La webapp mostra ChunkLoadError dopo il deploy {#webapp-shows-chunkloaderror-after-deploy}

Vecchio HTML memorizzato nella cache del browser di un utente tenta di scaricare chunk JS eliminati dalla
build precedente.

Soluzioni (combinarle entrambe):
1. **Mantenere online i chunk con hash precedenti tra un rilascio e l'altro:** trasferire gli asset
   della build precedente nel pool immutabile di asset statici dell'host tramite
   `omnitron --json fleet publish-assets` (oppure `carryPreviousBuildForward` /
   `publishLocalAssets` — vedere [Pool immutabili di asset statici](./omnitron/releases.md#immutable-static-asset-pools)),
   e servire un vero `404` con `Cache-Control: no-store` per gli asset mancanti anziché
   un fallback HTML della SPA.
2. **Ripristino pulito nel browser:** utilizzare `useUpdateMonitor` /
   `isChunkLoadError` di Prism (o un listener globale `error`/`unhandledrejection`) per
   ricaricare la pagina una volta per sessione quando un bundle attivo viene sostituito.

### Ingress dell'host bloccato in `recoveryPending` o conflitto di generazione {#host-ingress-recovery-pending}

Un comando interrotto `omnitron infra ingress configure`, `apply`, `restore`,
`rollback-takeover`, o `remove` lascia un journal di pubblicazione persistente, oppure
un altro operatore ha fatto avanzare la generazione dell'ingress dell'host prima dell'esecuzione del tuo `apply`.

- Ispezionare prima lo stato: `omnitron --json infra ingress status` (`generation`,
  `observedGeneration`, `ownerRevisions`, `recoveryPending`).
- Se `recoveryPending` è true dopo un crash o un reload fallito, riconciliare
  esplicitamente il journal con `omnitron --json infra ingress recover` prima
  di riprovare qualsiasi deploy.
- In caso di conflitto di generazione, rileggere lo stato, rieseguire `infra ingress validate` con
  il nuovo `expectedGeneration` e applicare soltanto il tuo manifest
  owner `(project, stack, app)`. Vedere [Ingress pubblico gestito dall'host](./omnitron/infrastructure.md#host-owned-public-ingress).

### Aggiornamento del backend o reload del gateway locale bloccato dopo un'interruzione {#backend-upgrade-recovery}

- Se un backend candidato ha fallito dopo aver pubblicato il proprio certificato o è terminato
  in stato di attesa `unconfirmed`, ispezionare il piano di ripristino con
  `omnitron backend installation --recovery` e
  `omnitron backend recover <checkpoint> --certified-candidate --check` (oppure
  `omnitron backend recover --current-state --check`), quindi applicare solo il
  digest di revisione corrispondente (`--review <digest>`). Vedere
  [Handoff del backend](./omnitron/backend-handoff.md).
- Se un riavvio locale di Docker ha interrotto il cablaggio degli upstream del gateway su un checkout
  invariato, visualizzare l'anteprima del ripristino con `omnitron stack revalidate <project> <stack> --checkout-restart`
  e applicare il digest di revisione corrispondente (`--review <sha256>`). Quando si applica anche
  una modifica a `lua/*.lua` tra due distinti SHA Git completi, visualizzare l'anteprima
  con `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate`
  e applicare con `--review <sha256>`.

### Redis "ECONNREFUSED" all'avvio in dev {#redis-econnrefused-on-dev-boot}

Il container dell'infrastruttura non è avviato. In alternativa:

- `omnitron up` (esegue il provisioning automatico dell'infrastruttura).
- `omnitron infra up` (solo infrastruttura).
- Controllare `omnitron infra status` (alias `ps`).

### Migrazione del database bloccata {#database-migration-locked}

Il runner non è riuscito ad acquisire il lock di migrazione. Controllare il deploy già in corso e ispezionare lo stato della migrazione per lo stesso database. In PostgreSQL, `pg_locks` identifica i detentori degli advisory lock e `pg_stat_activity` identifica le relative sessioni. Gli advisory lock a livello di sessione vengono rilasciati quando la connessione che li detiene termina. `pg_advisory_unlock_all()` influisce solo sulla sessione che lo invoca.

Lasciare che la migrazione attiva termini oppure utilizzare la procedura di ripristino del deploy proprietario. Una volta che il detentore ha terminato, verificare la cronologia delle migrazioni e i checksum prima di riprovare. [Migrazioni Omnitron](./omnitron/migrations.md) · [Advisory lock in PostgreSQL](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out" {#health-probe-times-out}

L'endpoint di health impiega più tempo di `health.timeout`
(predefinito 5 s).

Cause:
- Il probe esegue una query DB reale — dovrebbe usare il riepilogo di health
  memorizzato in cache.
- Un indicatore rimane bloccato — eseguire `omnitron health-check <app>` per ottenere il
  report dettagliato per singolo probe e individuare l'indicatore lento.

Soluzione: pre-memorizzare in cache il risultato di health; impostare timeout per singolo indicatore.

### "JWT expired" subito dopo l'accesso {#jwt-expired-but-i-just-signed-in}

Controllare l'orologio del verificatore rispetto al servizio emittente e confrontare i claim di scadenza e inizio validità del token con la tolleranza di scarto configurata. Mantenere il token negli strumenti attendibili dell'applicazione. Correggere prima la deriva dell'orologio, quindi esaminare la durata dell'access token e la gestione del refresh. [Emissione e rotazione dei token](./auth/token-issuance.md)

### Il comando CLI non restituisce nulla {#cli-command-returns-nothing}

Usare `--json` per vedere l'output grezzo. La maggior parte dei comandi sopprime
l'output se non c'è nulla da mostrare.

```bash
omnitron --json status
```

### La pull-request fallisce la CI su un test non correlato {#pull-request-fails-ci-on-unrelated-test}

Verificare la presenza di stato condiviso tra i test. Cause comuni:
- `vi.useFakeTimers()` non ripristinato — si propaga al test successivo.
- Stato di mock singleton — `vi.clearAllMocks()` in `beforeEach`.
- Riga nel DB lasciata da un test senza rollback.
- Scritture su filesystem al di fuori di `tmp/`.

Eseguire il test fallito in isolamento: `vitest run path/to/file.test.ts -t 'test name'`.

## Dove cercare dopo {#where-to-look-next}

Se la domanda precedente non è stata d'aiuto:

| Sintomo | Pagina |
| ------- | ------ |
| Problema specifico di un modulo | La pagina del modulo → sezione "Anti-pattern" |
| Problema RPC / wire | [Trasporti Netron](./frontend/netron/transports.md) + [errori](./frontend/netron/errors.md) |
| Problema di autenticazione | [Auth & RBAC](./omnitron/auth-rbac.md) |
| Il daemon non si avvia | [Daemon](./omnitron/daemon.md) |
| Problema nei test | [Testing](./testing/index.md) |
| Lentezza / CPU elevata | [Osservabilità](./omnitron/observability.md) |
| Infrastruttura (Postgres/Redis) | [Infrastruttura](./omnitron/infrastructure.md) |
| Il componente si renderizza in modo errato | [Componenti Prism](./frontend/prism/components.md) |
| Vuoi contribuire con una correzione | [Contribuire](./community/contributing.md) |

## Vedi anche {#see-also}

- [Confronto](./comparison.md) — contesto su "perché questo stack"
- [Best practice](./omnitron/best-practices.md) — pattern che
  prevengono la maggior parte dei problemi sopra descritti
- [Architettura](./foundations/architecture.md) — come si compongono i livelli
