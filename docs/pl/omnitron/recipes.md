---
sidebar_position: 13
id: "pl/omnitron/recipes"
slug: "/pl/docs/omnitron/recipes"
title: "Przepisy"
description: "Rozwiązania krok po kroku dla typowych wzorców wieloprocesowych."
locale: "pl"
canonicalId: "omnitron/recipes"
canonicalSha256: "46bd29a56229bd24"
---

# Przepisy {#recipes}

Wzorce typu „skopiuj i dostosuj” dla scenariuszy operacyjnych,
które powtarzają się na produkcji. Każdy przepis pokazuje topologię,
strukturę `defineSystem`, która ją materializuje, oraz pułapki,
o których warto wiedzieć.

W całym dokumencie użyto ogólnych nazw przykładowych: podmień je
na nazwy pasujące do swojej domeny.

## 1. Zbieranie strumieniowe fan-in (pobieranie → agregacja → udostępnianie) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Kiedy stosować:** gdy dane napływają w czasie rzeczywistym z wielu
źródeł zewnętrznych (WebSockety giełdowe, czujniki IoT, API partnerów)
i wymagają agregacji przed zapisem oraz udostępnieniem.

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

Cztery wpisy `IProcessEntry`, każdy z osobnym zadaniem:

- **`collector`** — jeden proces utrzymuje wszystkie zewnętrzne
  połączenia WS i publikuje surowe ticki do strumienia Redis. Pojedyncza
  instancja (nie chcesz, aby N podów otwierało ten sam giełdowy WS).
- **`stream-aggregator`** — konsumuje strumień, wylicza VWAP /
  zestawienia dla poszczególnych symboli i zapisuje dane w Postgresie
  oraz cache. Pojedyncza instancja z grupą konsumentów pozwala później
  skalować się horyzontalnie przez dodawanie kolejnych.
- **`ohlcv-aggregator`** — generowanie świec obciążające CPU
  (5m / 1h / 1d). Pula N workerów z równoważeniem obciążenia P2C.
- **`http`** — publiczne API do odczytu + wyzwalacze `@Cron`, które
  zlecają zadania puli ohlcv za pośrednictwem `topology.access`.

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

Aplikacje zatrzymują się w odwrotnej kolejności względem `dependsOn`
(pole `defineSystem().shutdown.priority` nie jest obecnie używane przez
`stopAll()`), natomiast procesy wewnątrz tej aplikacji przed zakończeniem
bezpiecznie domykają aktywne połączenia i opróżniają pule.

### Dlaczego strumienie Redis (a nie pub/sub)? {#why-redis-streams-not-pubsub}

- **Trwałość** — XADD utrwala dane; subskrybenci mogą się rozłączyć
  i wznowić odczyt od ostatniego potwierdzonego identyfikatora.
- **Grupy konsumentów** — wiele podów agregatora może dzielić pracę
  z gwarancją dostarczenia co najmniej raz (at-least-once).
- **Odtwarzanie (replay)** — debuguj, uruchamiając agregator ponownie
  od wcześniejszego identyfikatora w strumieniu.

Pub/sub działa w modelu fire-and-forget — dobrze sprawdza się przy
unieważnianiu cache, ale nie nadaje się do surowych danych, których
nie możesz stracić.

### Pułapki {#gotchas}

- **Pojedynczy proces kolektora.** Jeśli przeskalujesz collector do
  `instances: 2`, obie instancje połączą się z tą samą giełdą —
  przekroczysz limity zapytań albo otrzymasz zduplikowane ticki.
- **Zaległości w strumieniu.** Jeśli agregator nie nadąża, XADD
  w końcu zacznie kończyć się błędem albo strumień rozrośnie się bez
  granic. Monitoruj długość strumienia (`XLEN`) i ustaw u producenta
  limit przycinania `MAXLEN ~`.
- **Konflikty ID w grupie konsumentów podczas restartu kroczącego (rolling restart).**
  Stosuj stabilne identyfikatory konsumentów, aby równoważenie było
  czyste. Omnitron wstrzykuje `OMNITRON_APP_NAME` (a w trybie stosu
  także `OMNITRON_PROJECT` / `OMNITRON_STACK`) do środowiska wszystkich
  nadzorowanych procesów — wyprowadzaj identyfikator konsumenta właśnie
  z tych zmiennych, zamiast używać losowej wartości generowanej przy
  każdym starcie. (Nie ma zmiennej `OMNITRON_INSTANCE_ID` dla
  poszczególnych instancji; instancje puli nie są indywidualnie
  adresowalne przez env, co jest kolejnym powodem, by w tym scenariuszu
  utrzymywać konsumentów strumienia jako pojedyncze instancje.)

## 2. Pula workerów obciążonych CPU z równoważeniem P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Kiedy stosować:** na ścieżkach żądań wymagających kosztownych
obliczeń CPU (transformacje obrazów, transkodowanie wideo, generowanie
dowodów ZK, wnioskowanie ML, agregacja świec).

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

Mechanizm równoważenia obciążenia orkiestratora korzysta z algorytmu
**power-of-two-choices**: wybiera 2 losowych workerów i wysyła zadanie
do mniej obciążonego. Jest tani obliczeniowo i zapewnia niemal optymalny
rozkład — przy nierównomiernym obciążeniu wypada lepiej niż round-robin.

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

- **Workery muszą być bezstanowe między wywołaniami.** Dyspozytor puli
  wybiera dowolnego workera — jeśli żądanie zapisze stan w pamięci
  workera na potrzeby kolejnego żądania, uzyskasz niespójność.
- **Ciężki start każdego workera.** N procesów potomnych (fork) oznacza
  N kopii każdego modułu działającego w procesie — Sharp / Tensorflow /
  itp. zużywają RAM proporcjonalnie do ich liczby. Dobierz właściwą
  wartość `instances`.
- **`topology.access` jest obowiązkowe.** Bez tego wpisu
  `queryInterface` dla usługi workera nic nie zwraca — proces http po
  cichu wraca do wykonywania pracy we własnym procesie, a Ty się
  zastanawiasz, dlaczego pula stoi bezczynnie.

## 3. Praca wyzwalana harmonogramem i zlecana puli {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Kiedy stosować:** okresowe zadania obciążające CPU (nocne generowanie
świec, agregowanie raportów, wstępne dogrzewanie cache).

### Topologia {#topology-2}

Harmonogram (scheduler) działa w procesie http (lub dowolnym procesie
działającym bez przerwy) i zleca pracę sąsiedniej puli przez `topology`.

```typescript
// In the http process (which holds the scheduler):
import { Cron, CronExpression } from '@omnitron-dev/titan-scheduler';

@Service('market@1.0.0')
class MarketService {
  constructor(@Inject(OHLCV_POOL_TOKEN) private readonly pool: OhlcvWorker) {}

  @Cron(CronExpression.EVERY_5_MINUTES)              // every 5 minutes
  async rebuild5MinCandles() {
    const symbols = await this.getActiveSymbols();
    await Promise.all(symbols.map(s => this.pool.rebuildCandle(s, '5m')));
  }

  @Cron(CronExpression.EVERY_HOUR)                   // hourly
  async rebuild1HourCandles() {
    /* ... */
  }
}
```

`@Cron` i `CronExpression` są importowane z `@omnitron-dev/titan-scheduler`
(osobnego pakietu względem podstawowych dekoratorów z `@omnitron-dev/titan`).
`CronExpression` to typowana unia standardowych predefiniowanych harmonogramów
5-polowych i 6-polowych (takich jak `CronExpression.EVERY_5_MINUTES` oraz
`CronExpression.EVERY_HOUR`).

Wzorzec: **procesy działające bez przerwy przechowują harmonogram; pule
wykonują pracę.** Dzięki temu pętla zdarzeń http pozostaje responsywna
(tylko zleca zadania), a pula jest odizolowana od ruchu żądań.

### Pułapka — `instances > 1` na hoście harmonogramu {#gotcha--instances--1-on-the-scheduler-host}

Jeśli proces http sam działa jako pula (`instances: 4`), `@Cron` uruchomi
się 4× w każdym cyklu. Możesz:

- uruchomić harmonogram w dedykowanym procesie z pojedynczą instancją, albo
- użyć `titan-scheduler.persistence` z blokadą rozproszoną, aby w
  danym cyklu uruchamiała się tylko jedna instancja.

## 4. Aplikacja WebSocket czasu rzeczywistego obok HTTP RPC {#4-websocket-realtime-app-alongside-http-rpc}

**Kiedy stosować:** dowolna aplikacja obsługująca jednocześnie
żądania/odpowiedzi RPC oraz powiadomienia push na żywo (czat,
powiadomienia, dashboardy).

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
który lepiej pasuje do wzorca ich sesji. Bramka (gateway) kieruje ruch
`/api/realtime/` na `:3005`, a `/ws/` na `:3006`.

### Fragment konfiguracji bramki {#gateway-snippet}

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

Ustawienie `proxy_read_timeout 7d` pozwala długotrwałym połączeniom
przetrwać bezczynność bramki.

### Pułapki {#gotchas-2}

- **Uwierzytelnianie na WS** wykonuje się wyłącznie przy **żądaniu
  upgrade**. Najbezpieczniejszym wzorcem jest zamknięcie i ponowne
  otwarcie połączenia WS po rotacji tokenu — nie próbuj ponownie
  uwierzytelniać aktywnego gniazda.
- **Sesje lepkie (sticky sessions)** podczas skalowania usługi realtime
  na wiele podów. Użyj albo lepkiego równoważenia obciążenia (sticky LB),
  albo routingu po skrócie identyfikatora użytkownika (user-id hash).
- **Nie współdziel portów `realtime` i `http` między podami.** Połączenie
  WS musi trafić na pod utrzymujący gniazdo użytkownika.

## 5. Wieloetapowy potok depozytów i rozliczeń {#5-multi-step-deposit--settlement-pipeline}

**Kiedy stosować:** przepływy pracy obejmujące wiele procesów /
systemów zewnętrznych (przetwarzanie płatności, etapy łańcucha dostaw,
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

Worker ma ustawienie `critical: false` — jego brak nie powoduje
oznaczenia aplikacji jako uszkodzonej/niezdrowej ani eskalacji do jej
nadzorcy (supervisor). Nieudane depozyty są widoczne w metrykach i
ponawiane przy kolejnym odpytywaniu (poll).

### Dlaczego osobny proces workera? {#why-a-separate-worker-process}

- **Izolacja awarii.** Błędny wpis w mempoolu zabija workera, a nie
  warstwę http; restarty po awarii przywracają sam `deposit-worker`
  bez restartowania `http`.
- **Niezależna obserwowalność.** Logi workera można filtrować osobno,
  a metryki są tagowane osobno dla poszczególnych workerów.
- **Stopniowe przeładowanie aplikacji (rolling reload).** Polecenie
  `omnitron reload ledger` kolejno restartuje każdy proces potomny
  przez `ProcessSupervisor` (zwróć uwagę, że `omnitron restart <app>`
  dotyczy aplikacji najwyższego poziomu zarejestrowanej np. jako
  `ledger`, a nie nazwy pojedynczego procesu podrzędnego).

## 6. Przechowywanie obiektów z transformacjami obrazów {#6-object-storage-with-image-transforms}

**Kiedy stosować:** dowolna usługa przechowująca media przesyłane przez
użytkowników i stosująca transformacje na żądanie (zmiana rozmiaru,
konwersja formatu, znaki wodne).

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

- **Własne trasy mogą ominąć uwierzytelnianie RPC.** Powyższy przykład
  jawnie wywołuje `assertAccess('read')`. Nie pomijaj tego kroku —
  historia jest pełna tras typu „publiczny podgląd”, które ujawniły
  prywatne dane.
- **`maxRequestSize: '10gb'`** to jedno z niewielu miejsc, w których
  domyślne wartości Node są nierealistyczne. Ustaw tę opcję jawnie.
- **Strumieniuj odpowiedź.** Nie buforuj przekształconych obrazów w
  pamięci; przekieruj strumień bezpośrednio do `Response.body`.

## 7. Izolacja danych per tenant przez RLS {#7-per-tenant-data-isolation-via-rls}

**Kiedy stosować:** model SaaS typu multi-tenant, w którym jedna
instancja Postgresa przechowuje dane wielu tenantów, a izolację
egzekwuje aplikacja.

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

Każdy backend w Twojej architekturze fan-out używa **tego samego**
wrappera wywołań — dzięki czemu polityka działa jednolicie niezależnie
od tego, czy wywołanie przychodzi przez http, websocket, czy komunikację
między usługami.

### Omijanie RLS w operacjach administracyjnych {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

Dekorator `@BypassRLS()` jest celowo dobrze widoczny — od razu pojawia
się w diffach podczas code review. Wyszukuj go w trakcie audytu.

## 8. Tryb konserwacji przeładowywany na gorąco {#8-hot-reloadable-maintenance-mode}

**Kiedy stosować:** planowany przestój, reakcja na incydent lub
kontrolowane ograniczanie funkcjonalności (graceful degradation).

```mermaid
flowchart LR
  Op["Operator: set maintenance flag"] --> R[(Redis)]
  Request["Incoming request"] --> LB["Gateway Lua check"]
  LB -->|"Read flag, cached for 1 second"| R
  LB --> Flag{"Maintenance enabled?"}
  Flag -->|Yes| Page["Serve maintenance.html<br/>HTTP 503"]
  Flag -->|No| Backend["Pass through to backends"]
```

W przypadku okien konserwacyjnych dla stosu użyj wbudowanego polecenia
konserwacji stosu (lub opublikuj `[{ "path": "/", "deny": 503 }]` za
pośrednictwem [publicznego ingressu obsługiwanego przez hosta](./infrastructure.md#host-owned-public-ingress),
aby wstrzymać obsługę jednego tenanta bez wpływu na pozostałych):

```bash
# Built-in stack maintenance window
omnitron stack maintenance my-project prod on --minutes 15
omnitron stack maintenance my-project prod off

# Or flip a custom gateway Lua Redis flag directly
redis-cli SET platform:maintenance 1
redis-cli DEL platform:maintenance
```

Bez restartu demona, bez rekonfiguracji LB — natychmiastowe przełączenie.

## 9. Konsola operatora za routingiem Onion {#9-onion-routed-operator-console}

**Kiedy stosować:** wrażliwe interfejsy operatorskie (panel
administracyjny, dashboardy incydentów), które nie powinny mieć
publicznego DNS / TLS.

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

Polecenie `omnitron tor` wypisuje adresy `.onion` po zakończeniu
inicjalizacji kontenera tor (zwykle 30–90 s). Klucze są przechowywane
na trwałym wolumenie, więc ten sam adres zachowuje się po restarcie.

Obrona warstwowa (defence in depth) — nie zastępuje RBAC, ale całkowicie
usuwa powierzchnię operatorską z publicznego skanowania.

## 10. Wewnątrzaplikacyjna siatka procesów przez topology {#10-cross-app-service-mesh-via-topology}

**Kiedy stosować:** dzielenie jednej aplikacji na wyspecjalizowane
procesy (na przykład proces bramki HTTP i skalowaną pulę workerów),
które wywołują nawzajem swoje usługi Netron bez ręcznego konfigurowania
adresów URL ani portów.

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

Pod maską Omnitron tworzy prywatną przestrzeń nazw Netron oraz gniazdo
Unix (`rpc.sock`) dla tego uruchomienia aplikacji. Proces `http`
otrzymuje przez DI proxy z równoważeniem obciążenia pod tokenem
`createToken('topology:PriceFeed')`.

:::note{title="Granica aplikacji"}
`topology.expose` i `topology.access` są rozwiązywane wyłącznie
**w ramach pojedynczego uruchomienia aplikacji** (`ApplicationTopology`
izoluje szynę każdej aplikacji — zobacz:
[izolacja usług aplikacji](./topology.md#application-service-isolation)).
Aby wywołać usługę hostowaną przez *inną* aplikację, połącz się jawnie
przez jej skonfigurowany punkt końcowy HTTP/WebSocket Netron
(`netron.connect(...)`) albo współdziel dane przez infrastrukturę.
:::

## 11. Osobna baza danych per aplikacja na wspólnej infrastrukturze {#11-per-app-database-with-shared-infrastructure}

**Kiedy stosować:** aplikacje wymagające izolacji danych bez nadmiernego
rozrastania się infrastruktury.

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

Omnitron wykrywa obie deklaracje `database: true`, przygotowuje jeden
kontener Postgresa, tworzy w nim bazy `ledger` i `media`, a następnie
wstrzykuje każdej aplikacji zmienną `DATABASE_URL` z odpowiednią nazwą
bazy danych.

Każda aplikacja odczytuje swój `DATABASE_URL` z env i nie wie o
istnieniu drugiej. Kopie zapasowe można wykonywać dla jednej bazy bez
naruszania drugiej.

## 12. Hot-reload w trybie deweloperskim ze współdzielonymi zależnościami workspace {#12-dev-hot-reload-with-shared-workspace-deps}

**Kiedy stosować:** w monorepo, w którym aplikacje i współdzielone biblioteki
są rozwijane razem bezpośrednio ze źródeł.

Wskaż źródłowe punkty wejścia, podając ścieżki względem konfiguracji
projektu:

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
rozwiązywania pakietów. Punkty wejścia pakietów TypeScript w workspace należą do
kompilowanego grafu importów wraz z ich importami względnymi oraz dekoratorami.
Skompilowane pakiety i wbudowane moduły Node pozostają zewnętrzne. Esbuild
obserwuje wtedy zmiany w zaimportowanych źródłach z workspace i przebudowuje
aplikację, której dotyczy zmiana; dla pakietów eksportujących źródła nie jest
potrzebny drugi watcher bibliotek.

Współdzielona biblioteka zachowuje własność swoich zależności. Jeśli importuje
skompilowany pakiet zadeklarowany wyłącznie w tej bibliotece, build
uruchomieniowy musi zachować dokładnie to samo rozwiązanie zależności i tę samą
wersję. Aplikacje nie powinny powielać tych zależności wyłącznie po to, aby
zbundlowany punkt wejścia w trybie deweloperskim mógł się załadować.
Wygenerowane lokalne buildy przenoszą się wraz z instalacją workspace; archiwa
wydań korzystają z własnego, niezależnie zweryfikowanego domknięcia zależności.

Aplikacje typu bootstrap korzystają z tego grafu importów. Ustawienia
`watch.directory`, `watch.include` oraz `watch.ignore` konfigurują watcher
systemu plików dla aplikacji opartych na poleceniach; dodanie tam katalogów nie
rozszerza grafu importów aplikacji typu bootstrap. Pakiet eksportujący wyłącznie
`dist` jest zależnością skompilowaną: edycja jego niezaimportowanego katalogu
`src` nie może automatycznie przebudować konsumenta.

Przed zaakceptowaniem konfiguracji deweloperskiej zmień współdzieloną
bibliotekę w odizolowanym fixture i zweryfikuj zarówno świeży odczyt definicji,
jak i przebudowę aplikacji. Sam pomyślny build wydaniowy nie weryfikuje tej
ścieżki źródłowej. Starszy rezydujący właściciel może po aktualizacji backendu
nadal używać niekompatybilnego kompilatora definicji. Sprawdź wynik polecenia
`omnitron backend status` i przeprowadź kwalifikację ścieżki źródłowej tego
właściciela; zastąp go wyłącznie w ramach przejrzanego przejścia, które
zachowuje pozostałe obciążenia.

## 13. Wdrożenie dwóch baz danych na stack {#13-two-database-deploy-per-stack}

**Kiedy stosować:** gdy uruchamiasz środowiska dev i staging na tym samym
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

Oba stacki działają równolegle. Polecenie `omnitron stack start <project> dev`
uruchamia stack dev; analogicznie dla staging. Nie współdzielą żadnego stanu.

## 14. Odbiornik webhooków obok RPC {#14-webhook-receiver-alongside-rpc}

**Kiedy stosować:** podczas integracji z zewnętrznymi usługami wysyłającymi
zdarzenia metodą push (operatorzy płatności, platformy Git, powiadomienia SaaS).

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

Wzorzec: **szybko potwierdzaj, przetwarzaj asynchronicznie.** Zewnętrzni nadawcy
webhooków stosują restrykcyjne limity czasu (często 5 s); odpowiedź `200 OK` w
ciągu kilku milisekund pozwala uniknąć trafienia na ich listę ponownych prób.

## Zobacz też {#see-also}

- [Najlepsze praktyki](./best-practices.md) — wzorce powtarzające się
  we wszystkich recepturach
- [Konfiguracja](./configuration.md) — każda opcja użyta w tym dokumencie
- [Infrastruktura](./infrastructure.md) — deklaratywne udostępnianie zasobów
- [Orkiestrator](./orchestrator.md) — jak orkiestrator uruchamia to wszystko
