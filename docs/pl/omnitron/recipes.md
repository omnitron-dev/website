---
sidebar_position: 13
id: "pl/omnitron/recipes"
slug: "/pl/docs/omnitron/recipes"
title: "Przepisy"
description: "Rozwiązania krok po kroku dla typowych wzorców wieloprocesowych."
locale: "pl"
canonicalId: "omnitron/recipes"
canonicalSha256: "39e272ea559e8a45"
---

# Przepisy {#recipes}

Wzorce do skopiowania i dostosowania dla struktur operacyjnych
często spotykanych na produkcji. Każdy przepis przedstawia topologię,
strukturę `defineSystem`, która ją realizuje, oraz pułapki,
o których warto wiedzieć.

W przykładach użyto nazw ogólnych — zastąp je nazwami odpowiednimi dla
swojej domeny.

## 1. Agregacja strumieniowa fan-in (pobieranie → agregacja → serwowanie) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Kiedy stosować:** dane w czasie rzeczywistym napływające z wielu zewnętrznych
źródeł (WebSockety giełdowe, czujniki IoT, API partnerów), które wymagają
agregacji przed zapisem i udostępnieniem.

### Topologia {#topology}

```mermaid
flowchart LR
  Ext1[Exchange A WS] -->|tick| C
  Ext2[Exchange B WS] -->|tick| C
  Ext3[Exchange C WS] -->|tick| C

  subgraph App["App: market"]
    C[collector<br/>process]
    SA[stream-aggregator<br/>process]
    O1[ohlcv-aggregator #1]
    O2[ohlcv-aggregator #2]
    H[http<br/>process]
  end

  C -- Redis stream XADD --> RS[(Redis Stream:<br/>raw.ticks)]
  RS -- XREADGROUP --> SA
  SA -- VWAP + write --> DB[(Postgres)]
  SA -- publish --> Cache[(Redis cache)]

  H -- @Cron triggers --> O1
  H -- @Cron triggers --> O2
  O1 -- candle compute --> DB
  O2 -- candle compute --> DB

  Browser -- REST/RPC --> H
  H -- read --> DB
  H -- read --> Cache
```

Cztery wpisy `IProcessEntry`, z których każdy ma ściśle określoną rolę:

- **`collector`** — pojedynczy proces utrzymuje wszystkie zewnętrzne połączenia WS
  i publikuje surowe ticki do strumienia Redis. Pojedyncza instancja
  (nie chcesz, aby N podów otwierało ten sam strumień WS giełdy).
- **`stream-aggregator`** — konsumuje strumień, oblicza VWAP /
  zestawienia dla poszczególnych symboli oraz zapisuje dane do bazy Postgres i pamięci podręcznej.
  Pojedyncza instancja z grupą konsumentów pozwala później łatwo skalować poziomo przez dodawanie kolejnych.
- **`ohlcv-aggregator`** — generowanie świec obciążające CPU
  (5m / 1h / 1d). Pula N workerów z równoważeniem obciążenia P2C.
- **`http`** — publiczne API do odczytu oraz wyzwalacze `@Cron`, które zlecają
  zadania do puli ohlcv za pośrednictwem `topology.access`.

### `defineSystem` {#definesystem}

```typescript
export default defineSystem({
  name: 'market',
  version: '1.0.0',
  processes: [
    {
      name: 'http',
      module: './app.module.js',
      transports: { http: { port: 3003, host: '0.0.0.0', cors: true } },
      topology: { access: ['OhlcvAggregatorWorker'] },   // ← consume sibling
      hooks: { afterCreate: wireAuth },
    },
    {
      name: 'collector',
      module: './workers/collector.module.js',
      health: { enabled: true, interval: 15_000, timeout: 10_000 },
    },
    {
      name: 'stream-aggregator',
      module: './workers/stream-aggregator.module.js',
      health: { enabled: true, interval: 15_000, timeout: 5_000 },
    },
    {
      name: 'ohlcv-aggregator',
      module: './workers/ohlcv-aggregator.module.js',
      instances: 2,
      health: { enabled: true, interval: 30_000, timeout: 5_000 },
      topology: { expose: true },                        // ← exposed for siblings
    },
  ],
  shutdown: { priority: 20, timeout: 15_000, drainConnections: true },
});
```

Zatrzymywanie i opróżnianie przebiega w kolejności odwrotnej do zależności: najpierw http przestaje przyjmować żądania,
następnie ohlcv kończy przetwarzanie bieżących świec, potem agregatory
opróżniają strumień, a na końcu collector zamyka połączenia WS.

### Dlaczego strumienie Redis (a nie pub/sub)? {#why-redis-streams-not-pubsub}

- **Trwałość** — XADD utrwala dane; subskrybenci mogą się rozłączyć i
  wznowić przetwarzanie od ostatniego potwierdzonego identyfikatora.
- **Grupy konsumentów** — wiele podów agregatora może dzielić pracę
  z gwarancją dostarczenia co najmniej raz (at-least-once).
- **Odtwarzanie (replay)** — łatwe debugowanie dzięki ponownemu uruchomieniu agregatora od wcześniejszego
  identyfikatora w strumieniu.

Pub/sub działa w modelu fire-and-forget — sprawdza się przy unieważnianiu pamięci podręcznej, ale nie nadaje się
do surowych danych, których nie możesz stracić.

### Pułapki {#gotchas}

- **Pojedynczy proces collectora.** Jeśli przeskalujesz collector do `instances: 2`,
  obie instancje połączą się z tą samą giełdą — przekroczysz limity zapytań
  albo otrzymasz zduplikowane ticki.
- **Zaległości w strumieniu.** Jeśli agregator nie nadąża, XADD w końcu
  zacznie zawodzić lub strumień urośnie bez ograniczeń. Monitoruj długość strumienia
  (`XLEN`) i ustaw po stronie producenta limit przycinania `MAXLEN ~`.
- **Konflikty ID w grupie konsumentów przy restarcie kroczącym (rolling restart).** Stosuj stabilne
  identyfikatory konsumentów, aby rebalansowanie przebiegało czysto. Omnitron przekazuje
  zmienną `OMNITRON_APP_NAME` — a przy uruchomieniu jako stack także `OMNITRON_PROJECT`
  i `OMNITRON_STACK` — do zmiennych środowiskowych wszystkich zarządzanych procesów;
  wyprowadź identyfikator konsumenta z tych zmiennych zamiast losowej wartości generowanej przy każdym starcie.
  (Nie ma zmiennej `OMNITRON_INSTANCE_ID` dla pojedynczej instancji; instancje w puli nie są
  indywidualnie adresowalne przez zmienne środowiskowe, co jest kolejnym powodem, by
  utrzymywać tu konsumentów strumienia jako pojedyncze instancje.)

## 2. Pula workerów obciążonych CPU z równoważeniem P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Kiedy stosować:** ścieżki obsługi żądań wymagające kosztownych obliczeń CPU
(przekształcenia obrazów, transkodowanie wideo, generowanie dowodów ZK,
inferencja ML, agregacja świec).

### Topologia {#topology-1}

```mermaid
flowchart LR
  HTTP[http process<br/>request thread]
  HTTP -- queryInterface<br/>'topology:Worker' --> Pool
  subgraph Pool["Worker pool"]
    W1[worker #1]
    W2[worker #2]
    W3[worker #3]
  end
  Pool -- power-of-two-choices<br/>pick least-busy of 2 random --> Selected
  Selected --> Compute[CPU work]
  Compute --> HTTP
```

### `defineSystem` {#definesystem-1}

```typescript
processes: [
  {
    name: 'http',
    module: './app.module.js',
    transports: { http: { port: 3000 } },
    topology: { access: ['ImageTransformWorker'] },
  },
  {
    name: 'image-transform',
    module: './workers/image-transform.module.js',
    instances: 4,                          // 4 forks — one CPU core each
    health: { enabled: true, interval: 30_000, timeout: 5_000 },
    topology: { expose: true },            // exposed to siblings
    // Optional autoscaling — pool resizes between 4 and 8:
    scaling: { strategy: 'auto', maxInstances: 8, targetCPU: 70 },
  },
]
```

Load balancer orkiestratora wykorzystuje algorytm **power-of-two-choices**:
wybiera 2 losowych workerów i przekazuje zadanie do mniej obciążonego. Jest tani
obliczeniowo i zapewnia niemal optymalne rozłożenie — przy nierównomiernym
obciążeniu wypada lepiej niż round-robin.

### Wywoływanie puli {#calling-the-pool}

```typescript
import { createToken } from '@omnitron-dev/titan/nexus';

const TRANSFORM_POOL_TOKEN = createToken<ImageTransformWorker>('topology:ImageTransformWorker');

@Injectable()
class ImageService {
  constructor(@Inject(TRANSFORM_POOL_TOKEN) private readonly pool: ImageTransformWorker) {}

  async transform(buffer: Buffer, opts: TransformOptions) {
    return this.pool.transform(buffer, opts);   // dispatches to least-busy
  }
}
```

### Pułapki {#gotchas-1}

- **Workery muszą być bezstanowe między wywołaniami.** Mechanizm puli
  wybiera dowolnego workera — jeśli żądanie zapisze stan w pamięci workera
  na potrzeby kolejnego żądania, uzyskasz niespójność.
- **Ciężki start każdego workera.** N rozwidleń (forków) oznacza N kopii każdego
  modułu działającego w procesie — Sharp / TensorFlow itp. zużywają pamięć RAM
  proporcjonalnie. Dobierz wartość `instances` odpowiednio do zasobów.
- **`topology.access` jest obowiązkowe.** Bez niego `queryInterface`
  dla usługi workera nic nie zwróci — proces http
  po cichu przełączy się na przetwarzanie we własnym procesie, a Ty będziesz się zastanawiać,
  dlaczego pula pozostaje bezczynna.

## 3. Zadania wyzwalane harmonogramem zlecane do puli {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Kiedy stosować:** okresowe zadania obciążające CPU (nocne generowanie świec,
zestawienia raportów, wstępne dogrzewanie pamięci podręcznej).

### Topologia {#topology-2}

Harmonogram działa w procesie http (lub w dowolnym stale działającym
procesie) i zleca zadania do siostrzanej puli przez `topology`.

```typescript
// In the http process (which holds the scheduler):
@Service('market@1.0.0')
class MarketService {
  constructor(@Inject(OHLCV_POOL_TOKEN) private readonly pool: OhlcvWorker) {}

  @Cron('0 */5 * * * *')                            // every 5 minutes
  async rebuild5MinCandles() {
    const symbols = await this.getActiveSymbols();
    await Promise.all(symbols.map(s => this.pool.rebuildCandle(s, '5m')));
  }

  @Cron('0 0 * * * *')                              // hourly
  async rebuild1HourCandles() {
    /* ... */
  }
}
```

Dekorator `@Cron` jest importowany z `@omnitron-dev/titan-scheduler` (to
pakiet oddzielny od podstawowych dekoratorów `@omnitron-dev/titan`).
Pokazana tu postać 6-polowa zawiera wiodące pole sekund;
standardowy format 5-polowy również działa.

Wzorzec: **stale działające procesy utrzymują harmonogram; pule wykonują
zadania.** Dzięki temu pętla zdarzeń procesu http pozostaje responsywna (jedynie
rozsyła zadania), a pula jest odizolowana od ruchu żądań.

### Pułapka — `instances > 1` na hoście harmonogramu {#gotcha--instances--1-on-the-scheduler-host}

Jeśli sam proces http działa jako pula (`instances: 4`), dekorator
`@Cron` uruchomi się 4× przy każdym wywołaniu. Masz dwa wyjścia:

- Uruchamiaj harmonogram w dedykowanym procesie jednoinstancyjnym albo
- Użyj `titan-scheduler.persistence` z blokadą rozproszoną, aby w danym momencie
  uruchamiała się tylko jedna instancja.

## 4. Aplikacja czasu rzeczywistego WebSocket obok HTTP RPC {#4-websocket-realtime-app-alongside-http-rpc}

**Kiedy stosować:** każda aplikacja obsługująca zarówno RPC w trybie żądanie/odpowiedź,
jak i powiadomienia push na żywo (czat, powiadomienia, panele monitorujące).

### `defineSystem` {#definesystem-2}

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  critical: true,
  transports: {
    http: {
      port: 3005, host: '0.0.0.0', cors: true,
      requestTimeout:    120_000,
      keepAliveTimeout:   65_000,
      headersTimeout:     70_000,
    },
    websocket: {
      port: 3006, host: '0.0.0.0', path: '/ws',
      keepAlive: { interval: 30_000, timeout: 10_000 },
    },
  },
  hooks: { afterCreate: wireAuth },
}],
```

Jeden proces obsługuje oba transporty; klienci mogą korzystać z tego,
który lepiej pasuje do wzorca ich sesji. Brama kieruje `/api/realtime/`
na `:3005`, a `/ws/` na `:3006`.

### Fragment konfiguracji bramy {#gateway-snippet}

```nginx
upstream realtime_backend { server ${UPSTREAM_REALTIME_HOST}:${UPSTREAM_REALTIME_PORT}; }
upstream realtime_ws      { server ${UPSTREAM_REALTIME_WS_HOST}:${UPSTREAM_REALTIME_WS_PORT}; }

location /api/realtime/ {
  proxy_pass http://realtime_backend;
}

location /ws/ {
  proxy_pass http://realtime_ws;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_read_timeout 7d;
}
```

`proxy_read_timeout 7d` pozwala długotrwałym połączeniom przetrwać
okresy bezczynności po stronie bramy.

### Pułapki {#gotchas-2}

- **Uwierzytelnianie w WS** odbywa się wyłącznie podczas **żądania upgrade**. Zamknięcie
  i ponowne otwarcie połączenia WS po rotacji tokenu jest najbezpieczniejszym wzorcem —
  nie próbuj ponownie uwierzytelniać aktywnego gniazda.
- **Lepkie sesje (sticky session)** podczas skalowania usługi realtime na wiele podów.
  Użyj lepkiego load balancera albo kieruj ruch na podstawie hasha identyfikatora użytkownika.
- **Nie współdziel portów `realtime` i `http` między podami.** Połączenie WS
  musi trafić do tego poda, który utrzymuje gniazdo danego użytkownika.

## 5. Wieloetapowy potok depozytów i rozliczeń {#5-multi-step-deposit--settlement-pipeline}

**Kiedy stosować:** przepływy pracy obejmujące wiele procesów /
systemów zewnętrznych (przetwarzanie płatności, etapy łańcucha dostaw,
wieloetapowe potoki ML).

### Topology {#topology-3}

```mermaid
flowchart LR
  External[External daemon] -->|polled| Worker
  subgraph App["App: ledger"]
    HTTP[http process<br/>RPC + scheduler]
    Worker[deposit-worker<br/>process]
  end
  Worker -- ACID transaction --> DB[(Postgres)]
  Worker -- enqueue notification --> Q[(Redis queue)]
  Q --> NotifyWorker[notification consumer]
```

### `defineSystem` {#definesystem-3}

```typescript
processes: [
  {
    name: 'http',
    module: './app.module.js',
    critical: true,
    transports: { http: { port: 3004 } },
    hooks: {
      afterCreate: async (app) => {
        await wireAuth(app);
        // Eager-load wallet providers so first request doesn't pay cold start:
        await app.container.resolveAsync(WALLET_PROVIDER_A);
        await app.container.resolveAsync(WALLET_PROVIDER_B);
        // Hot-reload runtime settings (commission rate, escrow days):
        const settings = await app.container.resolveAsync(RUNTIME_SETTINGS);
        await settings.loadAndApply();
      },
    },
  },
  {
    name: 'deposit-worker',
    module: './workers/deposit-worker.module.js',
    critical: false,
    startupTimeout: 120_000,         // wallet RPC warm-up takes time
    health: { enabled: true, interval: 30_000 },
  },
],
shutdown: { priority: 15, timeout: 10_000, drainConnections: true },
```

Worker ma ustawione `critical: false` — jego brak nie zatrzymuje
demona. Nieudane depozyty są widoczne w metrykach i ponawiane przy kolejnym
odpytaniu.

### Dlaczego oddzielny proces workera? {#why-a-separate-worker-process}

- **Izolacja awarii.** Błędny wpis z mempoola zabija workera,
  a nie warstwę http.
- **Niezależna obserwowalność.** Logi workera można filtrować
  oddzielnie, a metryki są oznaczane dla konkretnego workera.
- **Swoboda restartu.** `omnitron restart deposit-worker` restartuje
  workera bez wyłączania API.

## 6. Pamięć obiektowa z przekształceniami obrazów {#6-object-storage-with-image-transforms}

**Kiedy stosować:** każda usługa udostępniająca multimedia przesłane przez użytkowników,
która wykonuje przekształcenia na żądanie (zmiana rozmiaru, konwersja formatu,
znaki wodne).

### Topologia {#topology-4}

```mermaid
flowchart LR
  Browser -->|GET /render/image/...| HTTP
  subgraph App["App: media"]
    HTTP[http process<br/>3002]
    TW[transform-worker pool<br/>3 instances]
  end
  HTTP -- objectService.get --> S3[(S3-compatible)]
  HTTP -- topology dispatch --> TW
  TW -- Sharp pipeline --> CDN[(transform cache)]
  CDN --> Browser
```

### Własna trasa obok RPC {#custom-route-alongside-rpc}

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  transports: {
    http: {
      port: 3002,
      requestTimeout: 300_000,             // big uploads
      maxRequestSize: '10gb',
    },
  },
  topology: { access: ['ImageTransformWorker'] },
  customRoutes: [{
    method: 'GET',
    pattern: '/render/image/*',
    handler: async (req: Request): Promise<Response | null> => {
      const url = new URL(req.url);
      if (!url.pathname.startsWith('/render/image/')) return null;

      const { bucketId, objectName } = parsePath(url.pathname);
      const opts = transformService.parseTransformOptions(url.searchParams);

      // SAME auth gate as the RPC path — no auth bypass.
      const bucket = await bucketService.get('default', bucketId);
      if (!bucket.public) {
        const token = extractBearer(req);
        if (!token) return new Response('Unauthorized', { status: 401 });
        const authCtx = await jwtService.verify(token);
        await bucketService.assertAccess(bucket, authCtx, 'read');
      }

      const out = await transformService.render(bucketId, objectName, opts);
      return new Response(out.stream, {
        headers: {
          'content-type':   out.mime,
          'cache-control':  'public, max-age=31536000, immutable',
          'etag':           out.etag,
        },
      });
    },
  }],
}]
```

### Pułapki {#gotchas-3}

- **Własne trasy mogą omijać uwierzytelnianie RPC.** Powyższy przykład
  jawnie wywołuje `assertAccess('read')`. Nie pomijaj tego —
  historia pełna jest tras „publicznego podglądu”, przez które wyciekły
  prywatne dane.
- **`maxRequestSize: '10gb'`** to jedno z nielicznych miejsc, gdzie
  domyślne limity Node są nierealistyczne. Ustaw tę wartość jawnie.
- **Strumieniuj odpowiedź.** Nie buforuj przekształconych obrazów w
  pamięci; przekazuj strumień bezpośrednio do `Response.body`.

## 7. Izolacja danych najemców za pomocą RLS {#7-per-tenant-data-isolation-via-rls}

**Kiedy stosować:** wielodostępny (multi-tenant) SaaS, w którym jedna instancja Postgres
przechowuje dane wielu najemców, a izolację wymusza sama aplikacja.

### Wzorzec {#pattern}

```typescript
import { defineRLSSchema, filter } from '@kysera/rls';   // re-exported by @omnitron-dev/titan-database

// 1. Define the policy — policies are factory functions (filter / allow / validate),
//    and a filter returns a column-value object, not a raw sql`` fragment:
const schema = defineRLSSchema({
  users: {
    policies: [
      filter('read', ctx => ({ tenant_id: ctx.auth.tenantId })),
    ],
  },
});

// 2. Wire the RLS context wrapper
auth: {
  jwt: { enabled: true, tokenCacheTtl: 60_000 },
  invocationWrapper: createRlsInvocationWrapper(),   // sets tenantId in AsyncLocalStorage
},

// 3. Repositories pick it up automatically. Inject the Kysely connection
//    directly with @InjectConnection() (DatabaseManager has no `.connection`
//    getter — it exposes `await db.getConnection()`):
@Injectable()
class UserRepository {
  constructor(@InjectConnection() private db: Kysely<Database>) {}

  async findAll() {
    return this.db.selectFrom('users').selectAll().execute();
    // Kysera RLS plugin auto-adds `WHERE tenant_id = $current_tenant`
  }
}
```

Każdy backend w architekturze fan-out korzysta z **tego samego** wrappera
wywołań — polityka jest więc egzekwowana jednolicie niezależnie od tego, czy wywołanie
przychodzi przez http, websocket czy w komunikacji między usługami.

### Omijanie RLS przy operacjach administracyjnych {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

Dekorator `@BypassRLS()` jest celowo bardzo wyraźny — rzuca się w oczy w diffach
podczas code review. Wyszukuj go w trakcie audytu.

## 8. Tryb serwisowy przeładowywany na gorąco {#8-hot-reloadable-maintenance-mode}

**Kiedy stosować:** planowane okna serwisowe, reakcja na awarie lub
kontrolowana degradacja usług.

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

W przypadku okien serwisowych zarządzanych na poziomie stacka użyj wbudowanego polecenia
konserwacji stacka (albo opublikuj `[{ "path": "/", "deny": 503 }]` przez
[publiczny ingress zarządzany przez hosta](./infrastructure.md#host-owned-public-ingress), aby
wstrzymać jednego najemcę bez wpływu na pozostałych):

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

Bez restartu demona, bez rekonfiguracji load balancera — natychmiastowe przełączenie.

## 9. Konsola operatora dostępna przez sieć Onion {#9-onion-routed-operator-console}

**Kiedy stosować:** wrażliwe interfejsy operatorskie (panel administracyjny,
dashboardy incydentowe), które nie powinny mieć publicznego DNS ani TLS.

```typescript
infrastructure: {
  services: {
    gateway: { preset: 'openresty', config: { configDir: './infra/nginx' } },
    tor: {
      preset: 'tor',
      config: {
        hiddenServices: [
          { name: 'webapp', virtualPort: 80, target: 'host.docker.internal:9800' },
          { name: 'admin',  virtualPort: 80, target: 'host.docker.internal:8080' },
        ],
      },
    },
  },
},
```

`omnitron tor` wypisuje adresy `.onion` po uruchomieniu kontenera tor
(zwykle 30–90 s). Klucze są przechowywane na wolumenie trwałym,
dzięki czemu ten sam adres przetrwa restart.

Obrona warstwowa — nie zastępuje kontroli dostępu RBAC, ale całkowicie usuwa
panel operatora z zasięgu publicznego skanowania.

## 10. Siatka procesów wewnątrz aplikacji przez topologię {#10-cross-app-service-mesh-via-topology}

**Kiedy stosować:** podział jednej aplikacji na wyspecjalizowane procesy (na
przykład proces bramy HTTP oraz skalowaną pulę workerów), które wywołują
wzajemnie swoje usługi Netron bez ręcznego podawania adresów URL ani portów.

```typescript
// apps/trading/src/bootstrap.ts — one defineSystem({ ... })
processes: [
  // Worker pool exposes PriceFeed inside this application's private Netron bus:
  {
    name: 'market-worker',
    module: './market.module.js',
    instances: 2,
    topology: { expose: true },
  },
  // Sibling HTTP process receives a load-balanced proxy via DI:
  {
    name: 'http',
    module: './http.module.js',
    transports: { http: { port: 3000 } },
    topology: { access: ['PriceFeed'] },
  },
]
```

W tle Omnitron tworzy prywatną przestrzeń nazw Netron oraz gniazdo Unix
(`rpc.sock`) dla tego uruchomienia aplikacji. Proces `http` otrzymuje wstrzyknięte
przez DI proxy z równoważeniem obciążenia pod tokenem `createToken('topology:PriceFeed')`.

:::note{title="Granica aplikacji"}
`topology.expose` i `topology.access` rozwiązują odwołania wyłącznie **w obrębie pojedynczego
uruchomienia aplikacji** (`ApplicationTopology` izoluje magistralę każdej aplikacji —
zobacz [izolację usług aplikacji](./topology.md#application-service-isolation)).
Aby wywołać usługę hostowaną przez *inną* aplikację, połącz się jawnie przez
jej skonfigurowany punkt końcowy Netron HTTP/WebSocket (`netron.connect(...)`) albo wymieniaj
dane przez warstwę infrastruktury.
:::

## 11. Osobna baza danych na aplikację przy współdzielonej infrastrukturze {#11-per-app-database-with-shared-infrastructure}

**Kiedy stosować:** aplikacje wymagające izolacji danych bez mnożenia
infrastruktury.

```jsonc
// apps/ledger/config/default.json
{
  "omnitron": {
    "database": true,        // ← shared Postgres, dedicated database
    "redis":    true,
    "services": { "notifications": true }
  }
}

// apps/media/config/default.json
{
  "omnitron": {
    "database": true,
    "redis":    true,
    "s3":       true
  }
}
```

Omnitron wykrywa obie deklaracje `database: true`, uruchamia
jeden kontener Postgres, tworzy w nim bazę `ledger` oraz bazę `media`
i wstrzykuje każdej aplikacji zmienną `DATABASE_URL` z
odpowiednią nazwą bazy danych.

Każda aplikacja odczytuje swój `DATABASE_URL` ze zmiennych środowiskowych i nie ma pojęcia o
istnieniu drugiej. Kopie zapasowe mogą obejmować jedną bazę bez naruszania
drugiej.

## 12. Hot-reload w trybie deweloperskim ze współdzielonymi zależnościami przestrzeni roboczej {#12-dev-hot-reload-with-shared-workspace-deps}

**Kiedy używać:** monorepo, w którym aplikacje i współdzielone biblioteki są rozwijane
razem ze źródeł.

Użyj źródłowych punktów wejścia ze ścieżkami względnymi wobec konfiguracji projektu:

```typescript
// omnitron.config.ts
export default {
  project: 'media-platform',
  apps: [{ name: 'media', bootstrap: './apps/media/src/bootstrap.ts' }],
};
```

W pliku `omnitron.stacks.json`:

```json
{ "dev": { "type": "local", "apps": "all", "watch": true } }
```

```bash
omnitron stack diagnose media-platform dev
omnitron stack start media-platform dev --working-tree
```

Kompilator bootstrap oraz bundler aplikacji muszą stosować tę samą politykę
rozwiązywania pakietów. Punkty wejścia TypeScript w przestrzeni roboczej należą do
kompilowanego grafu importów, włącznie z ich importami względnymi oraz dekoratorami.
Skompilowane pakiety i wbudowane moduły Node pozostają zewnętrzne. Esbuild
obserwuje wówczas zmiany w importowanych źródłach przestrzeni roboczej i przebudowuje
aplikację, której one dotyczą; dla pakietów eksportujących źródła nie jest potrzebny
drugi watcher dla biblioteki.

Współdzielona biblioteka zachowuje własność swoich zależności. Jeśli importuje ona
skompilowany pakiet zadeklarowany wyłącznie w tej bibliotece, kompilacja uruchomieniowa
musi zachować dokładnie to samo rozwiązanie i tę samą wersję. Aplikacje nie powinny
powielać tych zależności jedynie po to, aby umożliwić załadowanie spakowanego punktu
wejścia w trybie deweloperskim. Wygenerowane kompilacje lokalne przemieszczają się
wraz z instalacją przestrzeni roboczej; archiwa wydań korzystają ze swojego niezależnie
zweryfikowanego domknięcia zależności.

Aplikacje bootstrap korzystają z tego grafu importów. Opcje `watch.directory`, `watch.include`
oraz `watch.ignore` konfigurują mechanizm obserwacji systemu plików dla aplikacji
opartych na poleceniach; dodanie tam katalogów nie rozszerza grafu importów aplikacji
bootstrap. Pakiet eksportujący wyłącznie `dist` jest zależnością skompilowaną: edycja
jego niezaimportowanego katalogu `src` nie może automatycznie przebudować konsumenta.

Przed zaakceptowaniem konfiguracji deweloperskiej zmień współdzieloną bibliotekę w
odizolowanym środowisku testowym (fixture) i zweryfikuj zarówno świeży odczyt
definicji, jak i przebudowę aplikacji. Sama udana kompilacja wydania nie weryfikuje tej
ścieżki źródłowej. Starszy proces rezydujący będący właścicielem może po aktualizacji
backendu nadal używać niekompatybilnego kompilatora definicji. Sprawdź
`omnitron backend status` i zakwalifikuj ścieżkę źródłową tego właściciela; zastąp go
wyłącznie poprzez zweryfikowane przejście, które zachowuje pozostałe obciążenia.

## 13. Wdrożenie z dwiema bazami danych na stos {#13-two-database-deploy-per-stack}

**Kiedy używać:** uruchamianie środowisk dev + staging na tym samym hoście bez
kolizji.

```typescript
stacks: {
  dev: {
    type: 'local',
    settings: {
      redisDbOffset:  0,
      portOffsets:    { postgres: 0,  redis: 0,  minio: 0  },
      containerPrefix: 'platform-dev',
    },
  },
  staging: {
    type: 'local',
    settings: {
      redisDbOffset:  5,
      portOffsets:    { postgres: 10, redis: 10, minio: 10 },
      containerPrefix: 'platform-staging',
    },
  },
}
```

Oba stosy działają równolegle obok siebie. `omnitron stack start <project> dev`
uruchamia stos dev; analogicznie dla staging. Nie współdzielą żadnego stanu.

## 14. Odbiornik webhooków obok RPC {#14-webhook-receiver-alongside-rpc}

**Kiedy używać:** integracja z zewnętrznymi usługami wypychającymi
zdarzenia (dostawcy płatności, platformy git, powiadomienia SaaS).

```typescript
processes: [{
  name: 'http',
  module: './app.module.js',
  customRoutes: [{
    method: 'POST',
    pattern: '/webhooks/payments',
    handler: async (req: Request): Promise<Response> => {
      // 1. Verify signature
      const body = await req.text();
      const sig  = req.headers.get('x-signature');
      if (!verifySignature(body, sig)) return new Response('unauthorized', { status: 401 });

      // 2. Idempotency
      const id = JSON.parse(body).id;
      if (await redis.exists(`webhook:processed:${id}`)) {
        return new Response('already processed', { status: 200 });
      }
      await redis.setex(`webhook:processed:${id}`, 86_400, '1');

      // 3. Hand off to a worker (no inline DB writes here)
      await queueClient.publish('payment.event', body);
      return new Response('ok', { status: 200 });
    },
  }],
}]
```

Wzorzec: **potwierdź szybko, przetwarzaj asynchronicznie.** Zewnętrzni nadawcy
webhooków mają krótkie limity czasu (często 5 s); odpowiedź `200 OK`
w ciągu kilku milisekund sprawia, że nie trafisz na ich listę ponownych prób.

## Zobacz także {#see-also}

- [Dobre praktyki](./best-practices.md) — wzorce powtarzające się
  we wszystkich przepisach
- [Konfiguracja](./configuration.md) — każda opcja użyta w tym miejscu
- [Infrastruktura](./infrastructure.md) — deklaratywne dostarczanie zasobów
- [Orkiestrator](./orchestrator.md) — jak orkiestrator uruchamia to wszystko
