---
sidebar_position: 13
id: "pl/omnitron/recipes"
slug: "/pl/docs/omnitron/recipes"
title: "Przepisy"
description: "Rozwiązania krok po kroku dla typowych wzorców wieloprocesowych."
locale: "pl"
canonicalId: "omnitron/recipes"
canonicalSha256: "859339e7ecc5329c"
---

# Przepisy {#recipes}

Gotowe do skopiowania i dostosowania wzorce dla układów operacyjnych, które
powtarzają się na produkcji. Każdy przepis pokazuje topologię,
kształt `defineSystem`, który ją materializuje, oraz pułapki, o których
warto wiedzieć.

W całym tekście użyto ogólnych nazw przykładowych: podstaw nazwy pasujące
do Twojej domeny.

## 1. Agregacja strumieniowa fan-in (pobieranie → agregacja → udostępnianie) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Kiedy stosować:** dane w czasie rzeczywistym napływające z wielu źródeł
zewnętrznych (połączenia WebSocket giełd, czujniki IoT, partnerskie API),
wymagające agregacji przed zapisem i udostępnieniem.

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

Cztery wpisy `IProcessEntry`, każdy z odrębnym zadaniem:

- **`collector`** — jeden proces utrzymuje wszystkie zewnętrzne połączenia WS
  i publikuje surowe ticki do strumienia Redis. Pojedyncza instancja
  (nie chcesz, aby N podów otwierało to samo połączenie WS z giełdą).
- **`stream-aggregator`** — konsumuje strumień, wylicza VWAP /
  agregaty dla poszczególnych symboli i zapisuje do bazy Postgres oraz pamięci podręcznej.
  Pojedyncza instancja z grupą konsumentów pozwala później skalować się poziomo
  przez dodawanie kolejnych.
- **`ohlcv-aggregator`** — generowanie świec obciążające CPU
  (5m / 1h / 1d). Pula N workerów z równoważeniem obciążenia P2C.
- **`http`** — publiczne API do odczytu oraz wyzwalacze `@Cron`, które zlecają
  pracę puli ohlcv przez `topology.access`.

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
  shutdown: { timeout: 15_000, drainConnections: true },
});
```

Aplikacje zatrzymują się w odwrotnej kolejności `dependsOn` (`defineSystem().shutdown.priority`
nie jest obecnie używane przez `stopAll()`), natomiast procesy wewnątrz tej aplikacji
domykają aktywne połączenia i pule przed zakończeniem działania.

### Dlaczego strumienie Redis (a nie pub/sub)? {#why-redis-streams-not-pubsub}

- **Trwałość** — XADD zapisuje dane trwale; subskrybenci mogą się rozłączyć i
  wznowić przetwarzanie od ostatniego potwierdzonego identyfikatora.
- **Grupy konsumentów** — wiele podów agregatora może dzielić pracę między sobą
  z gwarancją dostarczenia co najmniej raz (at-least-once).
- **Odtwarzanie** — ułatwia debugowanie przez ponowne uruchomienie agregatora od wcześniejszego
  identyfikatora strumienia.

Pub/sub działa w modelu fire-and-forget — dobrze nadaje się do unieważniania pamięci podręcznej,
ale jest nieodpowiedni dla surowych danych, których nie możesz stracić.

### Pułapki {#gotchas}

- **Pojedynczy proces kolektora.** Jeśli przeskalujesz kolektor do `instances: 2`,
  oba połączą się z tą samą giełdą — przekroczysz limity zapytań
  albo otrzymasz zduplikowane ticki.
- **Zaległości w strumieniu.** Jeśli agregator nie nadąża, XADD w końcu
  zakończy się błędem albo strumień rozrośnie się bez ograniczeń. Monitoruj długość
  strumienia (`XLEN`) i ustaw limit przycinania `MAXLEN ~` po stronie producenta.
- **Konflikty identyfikatorów grup konsumentów przy kroczącym restarcie.** Używaj
  stabilnych identyfikatorów konsumentów, aby rebalansowanie przebiegało czysto.
  Omnitron ustawia zmienną `OMNITRON_APP_NAME` (oraz `OMNITRON_PROJECT` /
  `OMNITRON_STACK` w trybie stosu) w środowisku wszystkich nadzorowanych procesów —
  wyznaczaj identyfikator konsumenta na ich podstawie, zamiast losować go przy każdym
  uruchomieniu. (Nie ma zmiennej `OMNITRON_INSTANCE_ID` dla pojedynczej instancji;
  instancji puli nie można indywidualnie adresować przez zmienne środowiskowe, co jest
  kolejnym powodem, by konsumentów strumienia utrzymywać tutaj jako pojedynczą instancję.)

## 2. Pula workerów obciążających CPU z równoważeniem P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Kiedy stosować:** ścieżki obsługi żądań wymagające kosztownych obliczeń CPU
(transformacje obrazów, transkodowanie wideo, generowanie dowodów ZK,
wnioskowanie ML, agregacja świec).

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

Moduł równoważenia obciążenia orkiestratora korzysta z algorytmu **power-of-two-choices**:
wybiera 2 losowych workerów i kieruje zadanie do mniej obciążonego z nich. Jest tani
obliczeniowo i zapewnia niemal optymalny rozkład — wypada lepiej niż round-robin przy
nierównomiernym obciążeniu.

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

- **Workery muszą być bezstanowe między wywołaniami.** Mechanizm przydziału w puli
  wybiera dowolnego workera — jeśli żądanie zapisze stan w pamięci workera na potrzeby
  kolejnego żądania, uzyskasz niespójność.
- **Ciężki rozruch na workera.** N procesów potomnych oznacza N kopii każdego
  modułu wczytywanego w procesie — Sharp / Tensorflow itp. zużywają pamięć RAM
  proporcjonalnie. Dobierz właściwą wartość `instances`.
- **`topology.access` jest obowiązkowe.** Bez niego `queryInterface`
  na usłudze workera nic nie zwraca — proces http po cichu wraca do wykonywania pracy
  wewnątrz procesu, a Ty zastanawiasz się, dlaczego pula stoi bezczynnie.

## 3. Zadania wyzwalane przez harmonogram kierowane do puli {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Kiedy stosować:** okresowe zadania obciążające CPU (nocne generowanie świec,
zestawienia raportów, wstępne rozgrzewanie pamięci podręcznej).

### Topologia {#topology-2}

Harmonogram działa w procesie http (lub dowolnym stale uruchomionym
procesie); zleca pracę sąsiedniej puli przez `topology`.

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

`@Cron` importuje się z `@omnitron-dev/titan-scheduler` (to
osobny pakiet względem podstawowych dekoratorów `@omnitron-dev/titan`).
Pokazana tutaj postać 6-polowa zawiera wiodące pole sekund;
standardowa postać 5-polowa również działa.

Wzorzec: **stale uruchomione procesy utrzymują harmonogram; pule wykonują
pracę.** Dzięki temu pętla zdarzeń http pozostaje responsywna (tylko rozsyła
zadania), a pula jest odizolowana od ruchu żądań.

### Pułapka — `instances > 1` na hoście harmonogramu {#gotcha--instances--1-on-the-scheduler-host}

Jeśli sam proces http działa jako pula (`instances: 4`),
`@Cron` uruchomi się 4× w każdym cyklu. Masz dwie opcje:

- Uruchamiaj harmonogram w dedykowanym procesie z pojedynczą instancją albo
- Użyj `titan-scheduler.persistence` z rozproszoną blokadą, aby w każdym
  cyklu zadanie uruchomiła tylko jedna instancja.

## 4. Aplikacja czasu rzeczywistego WebSocket obok HTTP RPC {#4-websocket-realtime-app-alongside-http-rpc}

**Kiedy stosować:** każda aplikacja obsługująca zarówno RPC w modelu żądanie/odpowiedź,
jak i powiadomienia push na żywo (czat, powiadomienia, pulpity).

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

Jeden proces obsługuje oba transporty; klienci mogą korzystać z tego, który
pasuje do wzorca ich sesji. Brama kieruje `/api/realtime/`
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
bezczynność bramy.

### Pułapki {#gotchas-2}

- **Uwierzytelnianie na WS** uruchamia się wyłącznie podczas **żądania aktualizacji połączenia (upgrade)**.
  Najbezpieczniejszym wzorcem jest zamknięcie i ponowne otwarcie WS po rotacji tokenu —
  nie próbuj ponownie uwierzytelniać aktywnego gniazda.
- **Lepkie sesje (sticky session)** przy skalowaniu usługi realtime na wiele podów.
  Używaj lepkiego równoważenia obciążenia albo trasuj według hasha identyfikatora użytkownika.
- **Nie współdziel portów `realtime` i `http` między podami.** Połączenie WS
  musi trafić na pod, który utrzymuje gniazdo użytkownika.

## 5. Wieloetapowy potok wpłat i rozliczeń {#5-multi-step-deposit--settlement-pipeline}

**Kiedy stosować:** przepływy pracy obejmujące wiele procesów lub systemów
zewnętrznych (przetwarzanie płatności, etapy łańcucha dostaw,
wieloetapowe potoki ML).

### Topologia {#topology-3}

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
shutdown: { timeout: 10_000, drainConnections: true },
```

Worker ma ustawione `critical: false` — jego brak nie zatrzymuje
demona. Nieudane wpłaty pojawiają się w metrykach i są ponawiane przy kolejnym
odpytaniu.

### Dlaczego osobny proces workera? {#why-a-separate-worker-process}

- **Izolacja awarii.** Błędny wpis w mempoolu zabija workera,
  a nie powierzchnię http; restarty po awarii odzyskują `deposit-worker`
  indywidualnie, bez restartowania `http`.
- **Niezależna obserwowalność.** Logi workera można filtrować
  oddzielnie; metryki są oznaczane tagami per worker.
- **Kroczące przeładowanie aplikacji.** `omnitron reload ledger` przełącza kolejno
  każdy proces potomny za pośrednictwem `ProcessSupervisor` (zauważ, że
  `omnitron restart <app>` dotyczy zarejestrowanej aplikacji najwyższego poziomu,
  takiej jak `ledger`, a nie nazwy pojedynczego podprocesu).

## 6. Magazyn obiektowy z transformacjami obrazów {#6-object-storage-with-image-transforms}

**Kiedy stosować:** każda usługa udostępniająca multimedia przesłane przez użytkowników,
która stosuje transformacje na żądanie (zmiana rozmiaru, konwersja formatu,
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
  historia zna mnóstwo tras „publicznego podglądu”, przez które wyciekały
  prywatne dane.
- **`maxRequestSize: '10gb'`** to jedno z niewielu miejsc, w których
  domyślne ustawienia Node są nierealistyczne. Ustaw je jawnie.
- **Strumieniuj odpowiedź.** Nie buforuj przekształconych obrazów w
  pamięci; kieruj strumień bezpośrednio do `Response.body`.

## 7. Izolacja danych najemców przez RLS {#7-per-tenant-data-isolation-via-rls}

**Kiedy stosować:** wielodostępny SaaS, w którym jedna instancja Postgres
przechowuje dane wielu najemców, a aplikacja wymusza
izolację.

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

Każdy backend w układzie fan-out używa **tego samego** wrappera
wywołań — więc polityka obowiązuje jednolicie niezależnie od tego, czy wywołanie
przychodzi przez http, websocket, czy między usługami.

### Pomijanie RLS w operacjach administracyjnych {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

`@BypassRLS()` jest celowo krzykliwy — rzuca się w oczy w diffach
przeglądu kodu. Szukaj go podczas audytu.

## 8. Tryb konserwacji przeładowywany w locie {#8-hot-reloadable-maintenance-mode}

**Kiedy stosować:** planowane przestoje, reagowanie na incydenty lub
kontrolowana degradacja usługi.

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

W przypadku okien konserwacyjnych obsługiwanych przez stos użyj wbudowanego
polecenia konserwacji stosu (albo opublikuj `[{ "path": "/", "deny": 503 }]` przez
[publiczne wejście należące do hosta](./infrastructure.md#host-owned-public-ingress), aby
wstrzymać jednego najemcę bez wpływu na pozostałych):

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

Bez restartu demona, bez rekonfiguracji LB, natychmiastowe przełączenie.

## 9. Konsola operatora za trasowaniem cebulowym {#9-onion-routed-operator-console}

**Kiedy stosować:** wrażliwe interfejsy operatorów (panel administracyjny,
pulpity incydentowe), które nie powinny mieć publicznego DNS / TLS.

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

`omnitron tor` wypisuje adresy `.onion` po uruchomieniu kontenera
tor (zazwyczaj 30–90 s). Klucze mieszkają na
trwałym wolumenie; ten sam adres przetrwa restart.

Obrona w głąb — nie zastępuje RBAC, ale całkowicie usuwa
interfejs operatora z pola publicznego skanowania.

## 10. Wewnątrzaplikacyjna siatka procesów przez topologię {#10-cross-app-service-mesh-via-topology}

**Kiedy stosować:** podział jednej aplikacji na wyspecjalizowane procesy (na
przykład proces bramy HTTP i skalowaną pulę workerów), które wywołują
wzajemnie swoje usługi Netron bez ręcznych adresów URL czy portów.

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

Pod maską Omnitron tworzy prywatną przestrzeń nazw Netron i gniazdo Unix
(`rpc.sock`) dla tego uruchomienia aplikacji. Proces `http` otrzymuje
przez DI proxy z równoważeniem obciążenia pod `createToken('topology:PriceFeed')`.

:::note{title="Granica aplikacji"}
Właściwości `topology.expose` i `topology.access` są rozwiązywane wyłącznie **w ramach
pojedynczego uruchomienia aplikacji** (`ApplicationTopology` izoluje szynę każdej aplikacji —
zobacz [izolację usług aplikacji](./topology.md#application-service-isolation)).
Aby wywołać usługę hostowaną przez *inną* aplikację, połącz się jawnie przez
jej skonfigurowany punkt końcowy Netron HTTP/WebSocket (`netron.connect(...)`) albo
wymieniaj dane przez infrastrukturę.
:::

## 11. Osobna baza danych na aplikację przy współdzielonej infrastrukturze {#11-per-app-database-with-shared-infrastructure}

**Kiedy stosować:** aplikacje potrzebujące izolacji danych bez rozrastania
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

Omnitron widzi obie deklaracje `database: true`, uruchamia
jeden kontener Postgres, tworzy w nim bazy danych `ledger` oraz `media`
i ustawia dla każdej aplikacji własną zmienną `DATABASE_URL` z odpowiednią
nazwą bazy danych.

Każda aplikacja odczytuje swoje `DATABASE_URL` ze środowiska i nie ma pojęcia
o istnieniu drugiej. Kopie zapasowe mogą obejmować jedną bazę danych bez dotykania
drugiej.

## 12. Hot-reload w trybie deweloperskim ze współdzielonymi zależnościami workspace {#12-dev-hot-reload-with-shared-workspace-deps}

**Kiedy używać:** w monorepo, którego aplikacje i współdzielone biblioteki są wspólnie rozwijane bezpośrednio z kodu źródłowego.

Użyj źródłowych punktów wejścia ze ścieżkami względnymi względem konfiguracji projektu:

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

Kompilator bootstrapu i bundler aplikacji muszą stosować tę samą politykę
rozwiązywania pakietów. Punkty wejścia TypeScript z workspace należą do
kompilowanego grafu importów wraz z ich względnymi importami i dekoratorami.
Skompilowane pakiety oraz wbudowane moduły Node pozostają zewnętrzne. Esbuild
następnie monitoruje zmiany w importowanych źródłach workspace i przebudowuje
odpowiednią aplikację; dla pakietów eksportujących kod źródłowy nie jest
potrzebny drugi watcher bibliotek.

Współdzielona biblioteka pozostaje właścicielem swoich zależności. Jeśli
importuje skompilowany pakiet zadeklarowany wyłącznie w tej bibliotece,
kompilacja uruchomieniowa musi zachować dokładnie to samo rozwiązanie zależności
i tę samą wersję. Aplikacje nie powinny powielać tych zależności wyłącznie po
to, aby spakowany deweloperski punkt wejścia mógł się załadować. Wygenerowane
lokalne kompilacje przenoszą się wraz z instalacją workspace; archiwa wydań
korzystają z własnego, niezależnie zweryfikowanego domknięcia zależności.

Aplikacje typu bootstrap korzystają z tego grafu importów. Opcje
`watch.directory`, `watch.include` i `watch.ignore` konfigurują watcher
systemu plików dla aplikacji opartych na poleceniach; dodawanie tam katalogów
nie rozszerza grafu importów aplikacji typu bootstrap. Pakiet eksportujący
wyłącznie `dist` jest zależnością skompilowaną: edycja jego nieimportowanego
katalogu `src` nie może automatycznie przebudować konsumenta.

Przed zaakceptowaniem konfiguracji deweloperskiej zmodyfikuj współdzieloną
bibliotekę w odizolowanym środowisku testowym (fixture) i zweryfikuj zarówno
świeży odczyt definicji, jak i przebudowę aplikacji. Sama udana kompilacja
wydania nie weryfikuje tej ścieżki źródłowej. Starszy rezydujący właściciel
może po aktualizacji backendu nadal używać niekompatybilnego kompilatora
definicji. Sprawdź `omnitron backend status` i zweryfikuj ścieżkę źródłową
tego właściciela; zastąp go wyłącznie w ramach przejrzanego przełączenia,
które zachowuje pozostałe obciążenia.

## 13. Wdrożenie z dwiema bazami danych na stos {#13-two-database-deploy-per-stack}

**Kiedy używać:** podczas uruchamiania środowisk dev i staging na tym samym
hoście bez kolizji.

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

Oba stosy działają równolegle obok siebie. Polecenie
`omnitron stack start <project> dev` uruchamia stos dev; analogicznie dla
staging. Nie współdzielą żadnego stanu.

## 14. Odbiornik webhooków obok RPC {#14-webhook-receiver-alongside-rpc}

**Kiedy używać:** podczas integracji z usługami zewnętrznymi wysyłającymi
zdarzenia (dostawcy płatności, platformy Git, powiadomienia SaaS).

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

Wzorzec: **szybko potwierdzaj, przetwarzaj asynchronicznie.** Zewnętrzni
nadawcy webhooków mają krótkie limity czasu (często 5 s); odpowiedź `200 OK`
w ciągu kilku milisekund sprawia, że nie trafiasz na ich listę ponownych prób.

## Zobacz też {#see-also}

- [Najlepsze praktyki](./best-practices.md) — wzorce powtarzające się
  we wszystkich przepisach
- [Konfiguracja](./configuration.md) — wszystkie użyte tutaj opcje
- [Infrastruktura](./infrastructure.md) — deklaratywne udostępnianie zasobów
- [Orkiestrator](./orchestrator.md) — jak orkiestrator uruchamia to wszystko
