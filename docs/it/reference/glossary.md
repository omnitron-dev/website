---
sidebar_position: 2
id: "it/reference/glossary"
slug: "/it/docs/reference/glossary"
title: "Glossario"
description: "Tutti i termini utilizzati nello stack, con riferimenti incrociati."
locale: "it"
canonicalId: "reference/glossary"
canonicalSha256: "76d4ebdefb9ebd66"
---

# Glossario {#glossary}

Termini utilizzati in tutto lo stack. Con riferimenti incrociati; fai clic per
aprire la pagina di approfondimento.

## A {#a}

**Application** — L'oggetto radice di Titan creato da
`Application.create(module, options)`. Gestisce il container DI,
i transport di Netron e gli hook del ciclo di vita.
→ [Application](../titan/application)

**`@Auth(opts)`** — Decoratore di metodo da `@omnitron-dev/titan/decorators`
che protegge una chiamata RPC di Netron tramite ruolo/permesso/policy.
`@Auth({ roles: ['admin'] })`. (`@omnitron-dev/titan-auth` fornisce decoratori separati
`@RequireAuth` / `@RequireRole`.)
→ [Autenticazione Netron](../titan/netron/authentication.md)

**`AuthenticationClient`** — Gestore dello stato di autenticazione lato browser
(da `@omnitron-dev/netron-browser`): memorizza i token,
li aggiorna automaticamente e li sincronizza tra le schede.
→ [Autenticazione netron-browser](../frontend/netron/auth.md)

**Autoscaler** — Lo scaler integrato del pool di worker di `titan-pm`.
Regola `instances` in base a CPU / profondità della coda / memoria.
→ [titan-pm](../titan/modules/pm.mdx)

## B {#b}

**Backoff** — Ritardo esponenziale tra i tentativi di retry.
`computeBackoff()` è la primitiva condivisa.

**`BackendPool`** — Client RPC multi-backend; instrada le chiamate verso
diversi server Netron in base al pattern del nome del servizio.
→ [Multi-backend](../frontend/netron/multi-backend.md)

**Block** — Componente composito ad alto livello di Prism — `<AuthBlock>`,
`<DashboardBlock>`, `<DataGridBlock>`.
→ [Blocchi Prism](../frontend/prism/blocks.md)

**Bootstrap** — L'entry point per singola app che esporta
`defineSystem({...})`. L'orchestrator lo importa per conoscere
la topologia dei processi dell'app.
→ [Configurazione](../omnitron/configuration.md)

## C {#c}

**Cache key** — `[service, method, args]` per `useQuery`.
Gli argomenti vengono confrontati con deep-equal.

**`@Cacheable`** — Memorizza nella cache (memoize) il valore di ritorno di un metodo in `titan-cache`.

**`cuid`** — Generatore di ID URL-safe resistente alle collisioni.
→ [cuid](../utilities/cuid.md)

**Circuit breaker** — Scatta dopo N fallimenti consecutivi;
va in fail-fast per il periodo di cooldown. Passa in half-open con una sonda.
→ [Client browser / Interfaccia HTTP fluent](../frontend/netron/browser.md#fluent-http-interface--caching-retry-circuit-breaking)

**Classic mode** — Modalità di avvio per singola app in cui un singolo fork esegue
l'intero bootstrap end-to-end. Da confrontare con **module-worker mode**.

**Cluster** — Insieme di daemon Omnitron con leader election +
replica dello stato. Diverso da **fleet** (nessuna elezione).
→ [Cluster + Fleet](../omnitron/cluster.md)

**`cnf.fp`** — Claim JWT che associa un access token di breve durata a
un refresh token ID di lunga durata tramite HMAC. Invalida immediatamente
l'access token quando la catena di refresh viene ruotata.

**Codegen** — Passaggio di traduzione tra server e client (ad esempio,
OpenAPI → TS, protobuf → TS). Questo stack utilizza **zero** codegen.

**Container** — Il registro DI; risolve e memorizza nella cache i provider.
Basato sulla primitiva Nexus.

**Container identity check** — Controllo al boot che garantisce che la
classe `Container` importata dai moduli di un'app sia fisicamente
la stessa classe di quella del daemon. Versioni diverse causano
un errore esplicito anziché un malfunzionamento oscuro.

**Contextual injection** — Stesso token DI, provider diversi
selezionati per contesto di richiesta (multi-tenant, multi-ambiente).

**Contract** — L'interfaccia TypeScript del servizio. Il contratto
tra server e client.

## D {#d}

**Daemon** — Il processo supervisore a lunga esecuzione di Omnitron.
Sempre attivo; tutto il resto (CLI, webapp) è transitorio.
→ [Daemon](../omnitron/daemon.md)

**Decorator** — Sintassi dei metadati di TypeScript. `@Service`,
`@Public`, `@Inject`, ecc. Guida la grammatica DI + Netron.
→ [Catalogo dei decoratori](../titan/modules/decorators-catalog.mdx)

**`defineEcosystem(config)`** — Funzione in `omnitron.config.ts`
che dichiara l'ecosistema (app, stack, infrastruttura,
supervisione).

**`defineSystem(definition)`** — Funzione nel file `bootstrap.ts` della singola app
che dichiara la topologia dei processi (`IProcessEntry[]`).

**DI** — Dependency injection. Il container risolve le dipendenze
dichiarate tramite costruttore o `@Inject(token)`.

**Discovery** — Primitiva di service discovery (`titan-discovery`).
Registro basato su Redis con heartbeat; compatibile con ambienti multi-pod.

**DLQ** — Dead-letter queue. Le notifiche fallite finiscono qui per
l'ispezione manuale.

**DTO** — Data Transfer Object. Una struttura tipizzata restituita da un
metodo RPC.

## E {#e}

**Ecosystem** — Configurazione di progetto di livello superiore (`omnitron.config.ts`).
Elenca app, stack, supervisione, infrastruttura.

**Edge** — Runtime progettati per richieste di breve durata vicine agli utenti
(Cloudflare Workers, Deno Deploy). Non supportati dal daemon Omnitron
(solo Node).

**Event-bus** — Distribuzione di eventi tra servizi. `titan-events`
fornisce un bus in-process; `titan-notifications` aggiunge la consegna
durevole tra processi.

## F {#f}

**Fan-out architecture** — Configurazione di produzione: un'app di identità
+ N app specialistiche che condividono JWT + registro di sessione Redis.

**`<Field>`** — Namespace di campi form di Prism legati a RHF (`Field.Text`,
`Field.Select`, …), abbinato a `zodResolver` e opzionalmente a builder di validazione
localizzati `<SchemaProvider>`.

**Fleet** — Inventario di daemon remoti indirizzati tramite alias.
Distinto da **cluster** (che aggiunge la leader election).

**`forFeature(...)`** — Factory di modulo che aggiunge una configurazione aggiuntiva
per singola funzionalità (repository, indicatori, client con nome) dopo
`forRoot`.

**`forRoot(opts)`** / **`forRootAsync({useFactory, inject})`** —
Factory di modulo di primo livello. Configurazione sincrona vs asincrona.

**`forWorker(...)`** — Factory specifica di `titan-notifications` per
il pod worker (rispetto al pod producer).

## G {#g}

**Gateway** — Reverse proxy OpenResty/Lua incluso in Omnitron.
Provisionato per ogni stack; supporta la modalità di manutenzione in Lua.

**Glossary** — Questa pagina.

## H {#h}

**Health probe** — Controllo Live/Ready che restituisce lo stato
del servizio. Alimentato dagli indicatori di `titan-health`.

**Hook** — Callback del ciclo di vita (`beforeStart`, `afterStart`,
`onHealthCheck`, ecc.) dichiarata su `IAppDefinition` /
`IProcessEntry`.

## I {#i}

**Infrastructure subsystem** — Il provisioner dichiarativo di Omnitron
per Postgres / Redis / S3 / container personalizzati.
→ [Infrastruttura](../omnitron/infrastructure.md)

**`@Inject(token)`** — Decoratore DI che contrassegna un parametro o una
proprietà per la risoluzione basata su token.

**`@Injectable()`** — Decoratore di classe che contrassegna una classe come
istanziabile tramite DI.

**`IProcessEntry`** — Specifica per singolo processo in `defineSystem`.
Diventa esattamente un fork (o N se `instances > 1`).

## J {#j}

**JWKS** — JSON Web Key Set. Chiavi pubbliche usate per verificare i JWT
RS256; ruotate tramite URL.

**JWT** — JSON Web Token. La credenziale di autenticazione predefinita.

## K {#k}

**Kb** — Framework per knowledge base che alimenta `omnitron kb mcp`.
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

**Lua maintenance flag** — Flag a livello di gateway in Redis; attivalo
per restituire 503 con una pagina di manutenzione senza riavvio.

**Lumen** — Sistema di compilazione e pubblicazione di documenti (`@omnitron-dev/lumen`,
`lumen-ast`, `lumen-ui`, `lumen-migrate`, `titan-lumen`).
→ [Panoramica di Lumen](../lumen/overview.md)

## M {#m}

**MCP** — Model Context Protocol. Standard che consente agli agenti AI di
scoprire e invocare strumenti. Il server MCP di Omnitron espone 60 strumenti tipizzati
(49 strumenti daemon + 11 strumenti KB).
→ [MCP](../omnitron/mcp.md)

**MessagePack** — Formato di serializzazione binario. Formato wire predefinito
di Netron; preserva Date / Map / Set / BigInt / Error.
→ [msgpack](../utilities/msgpack.md)

**Middleware** — Hook collegabile per singola chiamata. Tre fasi:
pre-request / post-response / error.
→ [Middleware](../frontend/netron/middleware.md)

**Module** — Un'unità di composizione. Classe con `@Module({...})`.
Dichiara provider + import + export.

**Module-worker mode** — Modalità di avvio per singola app in cui ciascuna
`IProcessEntry` è un fork separato che importa solo il file del modulo
di quel processo. Da confrontare con **classic mode**.

## N {#n}

**Nexus** — Il container DI personalizzato utilizzato da Titan. Basato su
token di classe; supporta la contextual injection.

**Netron** — Il piano RPC di Titan. Lo stesso `@Service` su quattro
transport. → [Netron](../titan/netron)

**Node** — Un processo Node.js OPPURE un nodo del fleet (macchina).
Disambiguato dal contesto.

**`NodeInfo`** — Metadati per singolo nodo di Discovery: ID, indirizzo,
servizi, timestamp.

## O {#o}

**`OmnitronDaemon`** — Il servizio RPC principale del daemon.
32 metodi: start/stop/restart/scale/inspect/watch/ecc.
→ [Riferimento ai servizi](../omnitron/services-reference.md)

**Operator** — Utente umano / agente che controlla la piattaforma tramite CLI /
console / MCP. Inoltre: ruolo RBAC intermedio
(`viewer < operator < admin`).

**Orchestrator** — Sottosistema all'interno del daemon che gestisce
l'avvio per singola app (bootstrap loader, ts-compiler, file-watcher,
dependency-resolver, …).
→ [Orchestrator](../omnitron/orchestrator.md)

## P {#p}

**P2C** — Bilanciamento del carico Power-of-two-choices. Sceglie 2 worker
casuali; instrada verso quello meno carico. Bilanciamento quasi ottimale.

**PaaS** — Platform-as-a-Service. Fly.io / Railway / Render.

**`@PostConstruct`** / **`@PreDestroy`** — Decoratori del ciclo di vita
sui metodi.

**`@Process()`** — Contrassegna una classe come processo worker
di `titan-pm`.

**`@Public()`** — Espone un metodo su Netron (core);
marcatore di bypass dell'autenticazione (titan-auth); marcatore IPC per worker (titan-pm).
Tre decoratori, effetti diversi — distinti dall'import.

**Pillar** — Livello principale dello stack: Titan, Netron,
Prism, Lumen, Omnitron.

**`<PrismProvider>`** — Provider radice per i componenti Prism;
configura il tema MUI, snackbar, ecc.

## Q {#q}

**Query cache** — Cache di netron-react integrata con React e basata su
QueryCache. Alimenta `useQuery` / `useMutation`.

## R {#r}

**RBAC** — Role-Based Access Control. Tre ruoli integrati:
viewer, operator, admin.

**Reconciler** — Ciclo del sottosistema Infrastructure: servizi dichiarati
contro container effettivi; crea / ricrea / riavvia /
rimuove.

**RLS** — Row-Level Security. Funzionalità di Postgres; il plugin Kysera di
`titan-database` applica l'isolamento dei tenant a livello SQL.

**Route** — In RPC: nulla (i servizi possiedono metodi, non URL).
Nella webapp: percorso di react-router-dom.

## S {#s}

**Sandbox** — Scope DI isolato per contesto. Usato per la
gestione di richieste multi-tenant.

**Schema-aware form** — Pattern `<SchemaProvider>` + `<Field>` di Prism.
Lo schema guida tipo di input, obbligatorietà e vincoli.

**Service** — Classe con `@Service('name@version')`. Espone
metodi `@Public()` su Netron.

**Service descriptor** — Metadati a runtime su un servizio:
nome, versione, metodi, schemi. Restituiti da
`getServiceDescriptor`.

**Session** — Sessione di autenticazione utente. ID memorizzato in Redis sotto
`omni:session:{sid}`; revoca istantanea tramite eliminazione.

**Stack** — Ambiente con nome in un progetto (dev / staging /
prod). Ognuno può avere i propri override infrastrutturali.

**Stale-while-revalidate** — Strategia di cache: serve dati stale e aggiorna
in background. Le opzioni di `titan-cache` con questo nome sono dichiarate ma non
utilizzate dalla sua implementazione attuale.

## T {#t}

**TTL** — Time-to-live. Usato per voci della cache, record di sessione,
heartbeat di discovery.

**`titan-X`** — Pacchetto ufficiale del workspace installabile separatamente (ad esempio,
`titan-auth`, `titan-cache`).

**Topology** — Dichiarazione per singolo processo di `expose` /
`access` che controlla la service mesh tra processi.

**Transport** — Formato di trasporto su rete. Netron ne supporta quattro: HTTP, WS, TCP,
Unix.

**Tutorial** — La guida passo-passo in 6 passaggi.
→ [Tutorial](../tutorial)

## U {#u}

**Unix socket** — Meccanismo IPC locale. Piano di gestione predefinito
del daemon Omnitron (`~/.omnitron/daemon.sock`).

**Uptime bar** — Visualizzazione a 90 giorni verde/giallo/rosso per nodo
nella webapp.

## V {#v}

**`@Validate({ input: schema })`** — Decoratore che esegue uno schema zod prima
del corpo del metodo. Un input non valido genera `Errors.validation`.

**Viewer** — Ruolo RBAC più basso. Sola lettura: list / inspect /
status / metrics / health / logs.

## W {#w}

**WAL** — Write-Ahead Log. Utilizzato da `titan-telemetry-relay` per il
buffering durevole.

**Worker pool** — Gruppo di processi multi-istanza con bilanciamento
del carico P2C; gestito da `titan-pm`.

## Z {#z}

**Zod** — Libreria di schemi. Utilizzata ovunque per la validazione,
la configurazione e i tipi di contratto. Riesportata da
`@omnitron-dev/titan/validation`.

**Zero codegen** — La proprietà distintiva dello stack: nessun
codice generato tra server e client; il compilatore TypeScript è
l'unica fonte di verità.

## Vedi anche {#see-also}

- [Riferimento ai pacchetti](./packages.md) — ogni pacchetto npm
- [Architettura](../foundations/architecture.md) — cosa va dove
- [Confronto](../comparison.md) — i termini nel contesto delle alternative
