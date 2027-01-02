---
sidebar_position: 2
id: "it/reference/glossary"
slug: "/it/docs/reference/glossary"
title: "Glossario"
description: "Tutti i termini usati nello stack, con rimandi incrociati."
locale: "it"
canonicalId: "reference/glossary"
canonicalSha256: "ede9d3828a67cfd5"
---

# Glossario {#glossary}

Termini usati in tutto lo stack. Con rimandi incrociati; fai clic per aprire la
pagina di approfondimento.

## A {#a}

**Application** — L'oggetto radice di Titan creato tramite
`Application.create(module, options)`. Gestisce il container DI,
i transport di Netron e gli hook del ciclo di vita.
→ [Application](../titan/application)

**`@Auth(opts)`** — Decoratore di metodo di `@omnitron-dev/titan/decorators`
che protegge una chiamata RPC Netron in base a ruolo/permesso/policy.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` fornisce i decoratori
distinti `@RequireAuth` / `@RequireRole`.)
→ [Autenticazione Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Gestore dello stato di autenticazione lato browser
(da `@omnitron-dev/netron-browser`): memorizza i token,
li aggiorna automaticamente e li sincronizza tra le schede.
→ [Autenticazione netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Lo scaler integrato per pool di worker di `titan-pm`.
Regola `instances` in base a CPU / profondità della coda / memoria.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Ritardo esponenziale tra i tentativi di ripetizione.
`computeBackoff()` è la primitiva condivisa.

**`BackendPool`** — Gestore sottostante del pool di connessioni utilizzato da
`MultiBackendClient` (`createMultiBackendClient`) per l'inizializzazione lazy
dei backend, lo stato di health/draining e il ciclo di vita (`MultiBackendClient`
instrada le chiamate ai server Netron per pattern di nome del servizio tramite `ServiceRouter`).
→ [Multi-backend](../frontend/netron/multi-backend.md)

**Block** — Componente composito ad alto livello di Prism — `AuthBlock` (`AuthBlock.Login`,
`AuthBlock.Register`, ecc.), `<DashboardBlock>`, `<DataGridBlock>`.
→ [Blocchi Prism](../frontend/prism/blocks.md)

**Bootstrap** — L'entry point per app che esporta
`defineSystem({...})`. L'orchestrator lo importa per conoscere
la topologia dei processi di un'app.
→ [Configurazione](../omnitron/configuration.md)

## C {#c}

**Cache key** — `[service, method, args]` per `useQuery`.
Gli argomenti vengono confrontati con deep-equal.

**`@Cacheable`** — Esegue la memoizzazione del valore restituito da un metodo in `titan-cache`.

**`cuid`** — Generatore di ID URL-safe resistente alle collisioni.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Scatta dopo N fallimenti consecutivi;
va in fail-fast per il periodo di cooldown. Passa a half-open con una sonda.
→ [Client browser / Interfaccia HTTP fluent](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Modalità legacy di avvio per singola app (`mode: 'classic'`, `entry.script`)
che esegue il fork di un singolo script standalone senza `bootstrap` / `defineSystem()`.
Da confrontare con **bootstrap mode** (`mode: 'bootstrap'`, `entry.bootstrap`), che
carica `defineSystem()` e supervisiona i worker per singolo processo e in pool.

**Cluster** — Insieme di daemon Omnitron con leader election +
replica dello stato. Diverso da **fleet** (nessuna elezione).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Claim JWT che associa un access token a breve durata a
un refresh token id a lunga durata tramite HMAC. Invalida immediatamente l'access
token quando la catena di refresh effettua la rotazione.

**Codegen** — Passaggio di traduzione tra server e client (es.
OpenAPI → TS, protobuf → TS). Questo stack usa **zero** codegen.

**Container** — Il registro DI; risolve e mette in cache i provider.
Costruito sulla primitiva Nexus.

**Container identity check** — Controllo al boot che garantisce che la
classe `Container` importata dai moduli di un'app sia fisicamente
la stessa classe di quella del daemon. Versioni diverse generano
un errore esplicito anziché un fallimento misterioso.

**Contextual injection** — Stesso token DI, provider diversi
selezionati per contesto di richiesta (multi-tenant, multi-ambiente).

**Contract** — L'interfaccia TypeScript del servizio. Il contratto
tra server e client.

## D {#d}

**Daemon** — Il processo supervisore a lunga esecuzione di Omnitron.
Sempre attivo; tutto il resto (CLI, webapp) è transitorio.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — Sintassi dei metadati TypeScript. `@Service`,
`@Public`, `@Inject`, ecc. Guida la grammatica DI + Netron.
→ [Catalogo dei decoratori](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Funzione in `omnitron.config.ts`
che dichiara l'ecosistema (app, stack, infrastruttura,
supervisione).

**`defineSystem(definition)`** — Funzione nel file `bootstrap.ts` della singola app
che dichiara la topologia dei processi (`IProcessEntry[]`).

**DI** — Dependency injection. Il container risolve le dipendenze
dichiarate tramite costruttore o `@Inject(token)`.

**Discovery** — Primitiva di service-discovery (`titan-discovery`).
Registro basato su Redis con heartbeat; multi-pod-aware.

**DLQ** — Dead-letter queue. Le notifiche fallite finiscono qui per
ispezione manuale.

**DTO** — Data Transfer Object. Una struttura tipizzata restituita da un
metodo RPC.

## E {#e}

**Ecosystem** — Configurazione di primo livello del progetto (`omnitron.config.ts`).
Elenca app, stack, supervisione, infrastruttura.

**Edge** — Runtime progettati per richieste di breve durata vicino agli utenti
(Cloudflare Workers, Deno Deploy). Non supportati dal daemon
Omnitron (solo Node).

**Event-bus** — Distribuzione di eventi cross-service. `titan-events`
fornisce un bus in-process; `titan-notifications` aggiunge la consegna durevole
cross-process.

## F {#f}

**Fan-out architecture** — Architettura di produzione: un'app di identità
+ N app specialistiche che condividono JWT + registro di sessione Redis.

**`<Field>`** — Namespace dei campi form di Prism collegati a RHF (`Field.Text`,
`Field.Select`, …), abbinato a `zodResolver` e opzionalmente a `<SchemaProvider>`
per builder di validazione localizzati.

**Fleet** — Inventario di daemon remoti indirizzati per alias.
Distinto da **cluster** (che aggiunge la leader election).

**`forFeature(...)`** — Factory di modulo che aggiunge configurazione aggiuntiva
per singola feature (repository, indicatori, client con nome) dopo
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Factory di modulo di primo livello. Configurazione sincrona vs asincrona.

**`forWorker(...)`** — Factory specifica di `titan-notifications` per
il pod worker (rispetto al pod producer).

## G {#g}

**Gateway** — Reverse proxy OpenResty/Lua incluso in Omnitron.
Provisionato per ogni stack; supporta la modalità di manutenzione Lua.

**Glossary** — Questa pagina.

## H {#h}

**Health probe** — Controllo Live/Ready che restituisce lo stato
del servizio. Basato sugli indicatori di `titan-health`.

**Hook** — Callback del ciclo di vita (`beforeStart`, `afterStart`,
`onHealthCheck`, ecc.) dichiarata su `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** — Provisioner dichiarativo di Omnitron
per Postgres / Redis / S3 / container personalizzati.
→ [Infrastruttura](../omnitron/infrastructure.md)

**`@Inject(token)`** — Decoratore DI che contrassegna un parametro o
una proprietà per la risoluzione basata su token.

**`@Injectable()`** — Decoratore di classe che contrassegna una classe come
istanziabile tramite DI.

**`IProcessEntry`** — Specifica per singolo processo in `defineSystem`.
Diventa esattamente un fork (oppure N se `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Chiavi pubbliche usate per verificare i
JWT RS256; ruotate tramite URL.

**JWT** — JSON Web Token. La credenziale di autenticazione predefinita.

## K {#k}

**Kb** — Framework per knowledge base alla base di `omnitron kb mcp`.
→ [kb](../utilities/kb.md)

**Kysera** — Kysely + plugin inclusi in `titan-database` —
RLS, soft-delete, timestamp, audit.

## L {#l}

**L1 / L2 cache** — Cache a due livelli: L1 in-process (LRU/LFU),
L2 in Redis (durevole).

**Leader election** — Coordinamento basato su lease PostgreSQL per la modalità cluster
(`discovery: 'postgres'`, `leaseTtlMs` predefinito 15 s, `heartbeatInterval`
predefinito 2 s).

**Lifecycle** — `onInit` → `onStart` → `onStop` → `onDestroy` (`onInit`/`onDestroy` sui provider; `onStart`/`onStop` sulle classi `@Module` e sugli hook di `Application`).

**Logger** — Logger strutturato basato su pino; modulo integrato.

**Lua maintenance flag** — Toggle a livello di gateway in Redis; attivalo
per restituire 503 con la pagina di manutenzione senza riavvio.

**Lumen** — Compilatore di documenti e sistema di pubblicazione (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Panoramica di Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Standard che consente agli agenti AI di
scoprire e invocare tool. Il server MCP di Omnitron espone 62 tool tipizzati
(51 tool del daemon + 11 tool KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Formato di serializzazione binario. Formato wire predefinito
di Netron; preserva Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook collegabile per singola chiamata. Tre fasi:
pre-request / post-response / error.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Unità di composizione. Classe con `@Module({...})`.
Dichiara provider + import + export.

**Module-worker mode** — Modalità di avvio per singola app in cui ogni
`IProcessEntry` è un fork separato che importa solo il file di modulo di quel
processo. Da confrontare con **classic mode**.

## N {#n}

**Nexus** — Il container DI personalizzato usato da Titan. Basato su
token di classe; supporta la contextual injection.

**Netron** — Il piano RPC di Titan. Lo stesso `@Service` su quattro
transport. → [Netron](../titan/netron)

**Node** — Un processo Node.js OPPURE un nodo della fleet (macchina).
Disambiguato dal contesto.

**`NodeInfo`** — Metadati per singolo nodo di Discovery: ID, indirizzo,
servizi, timestamp.

## O {#o}

**`OmnitronDaemon`** — Il servizio RPC principale del daemon.
32 metodi: start/stop/restart/scale/inspect/watch/ecc.
→ [Riferimento servizi](../omnitron/services-reference.md)

**Operator** — Persona / agente che controlla la piattaforma tramite CLI /
console / MCP. Inoltre: ruolo RBAC intermedio
(`viewer < operator < admin`).

**Orchestrator** — Sottosistema interno al daemon che gestisce
l'avvio per singola app (bootstrap loader, ts-compiler, file-watcher,
dependency-resolver, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Bilanciamento del carico Power-of-two-choices. Sceglie 2 worker
casuali; instrada verso quello meno carico. Bilanciamento quasi ottimale.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Decoratori del ciclo di vita
sui metodi.

**`@Process()`** — Contrassegna una classe come processo worker di
`titan-pm`.

**`@Public()`** — Espone un metodo su Netron (core);
marcatore di bypass dell'autenticazione (titan-auth); marcatore IPC per worker (titan-pm).
Tre decoratori, effetti diversi — distinti tramite import.

**Pillar** — Livello di primo piano dello stack: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Provider radice per i componenti Prism;
configura tema MUI, snackbar, ecc.

## Q {#q}

**Query cache** — Cache di netron-react integrata con React basata su
QueryCache. Alimenta `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Role-Based Access Control. Tre ruoli predefiniti:
viewer, operator, admin.

**Reconciler** — Ciclo del sottosistema Infrastructure: servizi dichiarati
rispetto ai container reali; crea / ricrea / riavvia /
rimuove.

**RLS** — Row-Level Security. Funzionalità di Postgres; il plugin Kysera
di `titan-database` applica l'isolamento dei tenant a livello SQL.

**Route** — In RPC: nulla (i servizi possiedono metodi, non URL).
Nella webapp: percorso di react-router-dom.

## S {#s}

**Sandbox** — Scope DI isolato per contesto. Usato per la gestione
delle richieste multi-tenant.

**Schema-aware form** — Pattern `<SchemaProvider>` + `<Field>` di Prism.
Lo schema guida tipo di input, obbligatorietà, vincoli.

**Service** — Classe con `@Service('name@version')`. Espone
metodi `@Public()` su Netron.

**Service descriptor** — Metadati a runtime su un servizio:
nome, versione, metodi, schemi. Restituito da
`getServiceDescriptor`.

**Session** — Sessione di autenticazione utente. Nelle app Titan che usano `@omnitron-dev/titan-auth/preset/shared-session`,
gli ID di sessione sono memorizzati in Redis sotto `omni:session:{sid}` con revoca
istantanea tramite eliminazione; le sessioni umane di Omnitron Console/daemon sono memorizzate in
PostgreSQL (`omnitron_sessions`).

**Stack** — Ambiente con nome in un progetto (dev / staging /
prod). Ciascuno può avere i propri override infrastrutturali.

**Stale-while-revalidate** — Strategia di cache: serve dati stale e li aggiorna
in background. Le opzioni di `titan-cache` con questo nome sono dichiarate ma non
utilizzate dall'implementazione attuale.

## T {#t}

**TTL** — Time-to-live. Usato per voci di cache, record di sessione,
heartbeat di discovery.

**`titan-X`** — Pacchetto ufficiale del workspace installabile separatamente (es.
`titan-auth`, `titan-cache`).

**Topology** — Dichiarazione per singolo processo di `expose` /
`access` che controlla la service mesh tra processi.

**Transport** — Formato di trasporto su rete. Netron ne supporta quattro: HTTP, WS, TCP,
Unix.

**Tutorial** — Il percorso guidato in 6 passaggi.
→ [Tutorial](../tutorial)

## U {#u}

**Unix socket** — Meccanismo IPC locale. Piano di gestione predefinito del
daemon Omnitron (`~/.omnitron/daemon.sock`).

**Uptime bar** — Visualizzazione a 90 giorni in verde/giallo/rosso per nodo
nella webapp.

## V {#v}

**`@Validate({ input: schema })`** — Decoratore di metodo che allega metadati di
validazione Zod consumati da `ValidationMiddleware` (che solleva `ValidationError`
da `@omnitron-dev/titan/validation`). La validazione automatica sul wire di Netron
utilizza `@Contract(...)` a livello di classe e solleva `TitanError` (`ErrorCode.INVALID_ARGUMENT`).

**Viewer** — Ruolo RBAC con i privilegi minimi. Solo lettura: elenco / ispezione /
stato / metriche / health / log.

## W {#w}

**WAL** — Write-Ahead Log. Utilizzato da `titan-telemetry-relay` per il
buffering durevole.

**Worker pool** — Gruppo di processi multi-istanza con bilanciamento del
carico P2C; gestito da `titan-pm`.

## Z {#z}

**Zod** — Libreria di schemi. Utilizzata ovunque per validazione,
configurazione e tipi di contratto. Riesportata da
`@omnitron-dev/titan/validation`.

**Zero codegen** — La caratteristica distintiva dello stack: nessun
codice generato tra server e client; il compilatore TypeScript è
l'unica fonte di verità.

## Vedi anche {#see-also}

- [Riferimento dei pacchetti](./packages.md) — ogni pacchetto npm
- [Architettura](../foundations/architecture.md) — cosa va dove
- [Confronto](../comparison.md) — termini nel contesto delle alternative
