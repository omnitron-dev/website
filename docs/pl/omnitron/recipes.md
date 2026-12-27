---
sidebar_position: 13
id: "pl/omnitron/recipes"
slug: "/pl/docs/omnitron/recipes"
title: "Przepisy"
description: "Rozwiązania krok po kroku dla typowych wzorców wieloprocesowych."
locale: "pl"
canonicalId: "omnitron/recipes"
canonicalSha256: "fd7e9ee1228310f4"
---

# Przepisy {#recipes}

Wzorce do skopiowania i dostosowania dla struktur operacyjnych,
które regularnie powtarzają się na produkcji. Każdy przepis przedstawia
topologię, kształt funkcji `defineSystem`, który ją materializuje, oraz pułapki,
o których warto wiedzieć.

W przykładach użyto ogólnych nazw: zastąp je nazwami pasującymi do Twojej
domeny.

## 1. Przetwarzanie strumieniowe fan-in (pobieranie → agregacja → udostępnianie) {#1-stream-based-fan-in-ingest--aggregate--serve}

**Kiedy używać:** dane w czasie rzeczywistym napływają z wielu zewnętrznych
źródeł (WebSockety giełdowe, czujniki IoT, API partnerów) i wymagają
agregacji przed zapisem oraz udostępnieniem.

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

Cztery wpisy `IProcessEntry`, z których każdy odpowiada za inne zadanie:

- **`collector`** — jeden proces utrzymuje wszystkie zewnętrzne połączenia
  WS i publikuje surowe ticki do strumienia Redis. Pojedyncza instancja
  (nie chcesz, aby N podów otwierało jednocześnie to samo połączenie WS z giełdą).
- **`stream-aggregator`** — konsumuje strumień, wylicza VWAP /
  agregaty dla poszczególnych symboli i zapisuje je do bazy Postgres + cache.
  Pojedyncza instancja z grupą konsumentów pozwala później skalować się
  horyzontalnie przez dodanie kolejnych.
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

Wygaszanie odbywa się w kolejności odwrotnej do zależności: najpierw http
przestaje przyjmować żądania, następnie ohlcv kończy przetwarzanie bieżących
świec, potem agregatory opróżniają strumień, a na końcu collector zamyka
połączenia WS.

### Dlaczego strumienie Redis (a nie pub/sub)? {#why-redis-streams-not-pubsub}

- **Trwałość** — XADD zapisuje dane trwale; subskrybenci mogą się rozłączyć
  i wznowić odczyt od ostatniego potwierdzonego identyfikatora.
- **Grupy konsumentów** — wiele podów agregatora może dzielić między siebie
  pracę z gwarancją dostarczenia co najmniej raz (at-least-once).
- **Odtwarzanie** — umożliwia debugowanie przez ponowne uruchomienie agregatora
  od wcześniejszego identyfikatora w strumieniu.

Mechanizm pub/sub działa w modelu fire-and-forget — sprawdza się przy
unieważnianiu pamięci podręcznej, ale nie nadaje się do surowych danych,
których utrata jest niedopuszczalna.

### Pułapki {#gotchas}

- **Pojedynczy proces collectora.** Jeśli przeskalujesz collector do `instances: 2`,
  obie instancje połączą się z tą samą giełdą — przekroczysz limity zapytań
  albo otrzymasz duplikaty ticków.
- **Zaległości w strumieniu.** Jeśli agregator nie nadąża, XADD w końcu zacznie
  zwracać błędy lub strumień rozrośnie się bez ograniczeń. Monitoruj długość
  strumienia (`XLEN`) i ustaw przycinanie za pomocą limitu `MAXLEN ~` po stronie producenta.
- **Konflikty ID w grupie konsumentów podczas restartu kroczącego.** Używaj
  stabilnych identyfikatorów konsumenta, aby rebalansowanie przebiegało czysto.
  Omnitron przekazuje zmienną `OMNITRON_APP_NAME` (oraz `OMNITRON_PROJECT` / `OMNITRON_STACK`
  w trybie stosu) wszystkim procesom pod swoją kontrolą — wyprowadzaj
  identyfikator konsumenta właśnie z nich zamiast generować losową wartość przy
  każdym uruchomieniu. (Nie ma zmiennej `OMNITRON_INSTANCE_ID` dla konkretnej
  instancji; instancje w puli nie są indywidualnie adresowalne przez zmienne
  środowiskowe, co jest kolejnym powodem, by konsumentów strumienia utrzymywać
  tutaj jako pojedyncze instancje).

## 2. Pula workerów obciążających CPU z równoważeniem P2C {#2-cpu-bound-worker-pool-with-p2c-balancing}

**Kiedy używać:** ścieżki żądań wymagające kosztownych obliczeń CPU
(przekształcanie obrazów, transkodowanie wideo, generowanie dowodów ZK,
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

Load balancer orkiestratora korzysta z algorytmu **power-of-two-choices**:
wybiera losowo 2 workerów i przekazuje zadanie do mniej obciążonego. Tani
obliczeniowo i dający niemal optymalne rozłożenie obciążenia — przy
nierównomiernym ruchu wypada lepiej niż round-robin.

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

- **Workery muszą być bezstanowe między wywołaniami.** Pula kieruje żądanie
  do dowolnego workera — jeśli jedno wywołanie zapisze stan w pamięci workera
  na potrzeby kolejnego żądania, uzyskasz niespójne wyniki.
- **Ciężki start każdego workera.** N forków oznacza N kopii każdego
  modułu działającego w procesie — Sharp / Tensorflow itp. zużywają RAM
  proporcjonalnie do liczby instancji. Dobierz wartość `instances` rozsądnie.
- **`topology.access` jest obowiązkowe.** Bez niego `queryInterface`
  dla usługi workera nic nie zwróci — proces http po cichu przełączy się
  na wykonywanie pracy lokalnie w swoim procesie, a Ty będziesz się
  zastanawiać, dlaczego pula stoi bezczynnie.

## 3. Zadania wyzwalane przez harmonogram i zlecane do puli {#3-scheduler-triggered-work-dispatched-to-a-pool}

**Kiedy używać:** okresowe zadania obciążające CPU (nocne generowanie świec,
zestawienia raportów, wstępne rozgrzewanie pamięci podręcznej).

### Topologia {#topology-2}

Harmonogram działa w procesie http (lub w dowolnym procesie działającym
stale); zleca zadania do sąsiedniej puli za pośrednictwem `topology`.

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

Dekorator `@Cron` jest importowany z `@omnitron-dev/titan-scheduler` (oddzielnego
pakietu względem podstawowych dekoratorów z `@omnitron-dev/titan`).
Pokazana tu postać 6-polowa zawiera początkowe pole sekund;
standardowy format 5-polowy również działa.

Wzorzec: **procesy działające stale utrzymują harmonogram; pule wykonują
pracę.** Dzięki temu pętla zdarzeń http pozostaje responsywna (tylko
zleca zadania), a pula jest odizolowana od ruchu z żądań.

### Pułapka — `instances > 1` na hoście harmonogramu {#gotcha--instances--1-on-the-scheduler-host}

Jeśli sam proces http działa jako pula (`instances: 4`),
`@Cron` wykona się 4× w każdym cyklu. Możesz wtedy:

- Uruchomić harmonogram w dedykowanym procesie z jedną instancją albo
- Użyć `titan-scheduler.persistence` z blokadą rozproszoną, aby w każdym
  cyklu uruchamiała się tylko jedna instancja.

## 4. Aplikacja WebSocket czasu rzeczywistego obok HTTP RPC {#4-websocket-realtime-app-alongside-http-rpc}

**Kiedy używać:** każda aplikacja obsługująca zarówno RPC typu żądanie/odpowiedź,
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

Jeden proces obsługuje oba transporty; klienci mogą korzystać z tego, który
lepiej pasuje do wzorca ich sesji. Bramka kieruje ruch z `/api/realtime/`
na `:3005`, a z `/ws/` na `:3006`.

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

Dyrektywa `proxy_read_timeout 7d` pozwala długotrwałym połączeniom przetrwać
okresy bezczynności po stronie bramki.

### Pułapki {#gotchas-2}

- **Uwierzytelnianie w WS** odbywa się wyłącznie na **żądaniu upgrade**.
  Najbezpieczniejszym wzorcem po rotacji tokenu jest zamknięcie i ponowne
  otwarcie połączenia WS — nie próbuj ponownie uwierzytelniać otwartego gniazda.
- **Sticky session** przy skalowaniu realtime na wiele podów.
  Użyj sticky LB albo trasowania po skrócie identyfikatora użytkownika.
- **Nie współdziel portów `realtime` i `http` między podami.** Połączenie WS
  musi trafić na ten pod, który utrzymuje gniazdo danego użytkownika.

## 5. Wieloetapowy potok wpłat / rozliczeń {#5-multi-step-deposit--settlement-pipeline}

**Kiedy używać:** przepływy pracy obejmujące wiele procesów /
zewnętrznych systemów (przetwarzanie płatności, etapy łańcucha dostaw,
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
shutdown: { priority: 15, timeout: 10_000, drainConnections: true },
```

Worker ma ustawione `critical: false` — jego brak nie zatrzymuje
daemona. Nieudane wpłaty są widoczne w metrykach i ponawiane przy kolejnym
odpytaniu.

### Dlaczego osobny proces workera? {#why-a-separate-worker-process}

- **Izolacja awarii.** Wadliwy wpis z mempoola zabija tylko workera,
  a nie warstwę http.
- **Niezależna obserwowalność.** Logi workera można filtrować osobno,
  a metryki są otagowane na poziomie workera.
- **Swoboda restartu.** Polecenie `omnitron restart deposit-worker`
  przeładowuje workera bez wyłączania API.

## 6. Magazyn obiektowy z transformacjami obrazów {#6-object-storage-with-image-transforms}

**Kiedy używać:** każda usługa serwująca multimedia przesłane przez
użytkowników i wykonująca transformacje na żądanie (zmiana rozmiaru,
konwersja formatu, nakładanie znaków wodnych).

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
  historia zna wiele tras „publicznego podglądu”, przez które wyciekały
  prywatne dane.
- **`maxRequestSize: '10gb'`** to jedno z niewielu miejsc, w których
  domyślne wartości Node są nierealistyczne. Ustaw je jawnie.
- **Strumieniuj odpowiedź.** Nie buforuj przekształconych obrazów w
  pamięci; przekieruj strumień bezpośrednio do `Response.body`.

## 7. Izolacja danych najemców przez RLS {#7-per-tenant-data-isolation-via-rls}

**Kiedy używać:** wielonajemcowy SaaS, w którym jedna instancja Postgres
przechowuje dane wielu najemców, a aplikacja wymusza izolację.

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

Każdy backend w architekturze fan-out używa **tego samego** wrappera
wywołań — dzięki czemu polityka jest egzekwowana jednolicie niezależnie
od tego, czy żądanie przychodzi przez http, websocket, czy w komunikacji
między usługami.

### Omijanie RLS przy operacjach administracyjnych {#bypassing-rls-for-admin-operations}

```typescript
@Public({ auth: { roles: ['admin'] } })
@BypassRLS()                                // explicit per-method opt-out
async listAllUsersAcrossTenants() {
  return this.db.selectFrom('users').selectAll().execute();
}
```

Dekorator `@BypassRLS()` celowo rzuca się w oczy — jest od razu widoczny
w diffach podczas code review. Wyszukuj go w trakcie audytu.

## 8. Tryb konserwacji przełączany na gorąco {#8-hot-reloadable-maintenance-mode}

**Kiedy używać:** planowana przerwa techniczna, reakcja na incydent lub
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

Blok Lua w bramce (zob. [Dobre praktyki](./best-practices.md#reverse-proxy-with-maintenance-mode-flag-in-redis))
odczytuje przy każdym żądaniu flagę z Redisa, buforowaną przez 1 s. Możesz
ją przełączyć z poziomu dowolnego interfejsu operatora — CLI, aplikacji
webowej lub bezpośrednio przez `redis-cli`.

```bash
# Enable maintenance
redis-cli SET platform:maintenance 1
# Disable
redis-cli DEL platform:maintenance
```

Bez restartu daemona, bez rekonfiguracji LB — natychmiastowe przełączenie.

## 9. Konsola operatora dostępna przez sieć Onion {#9-onion-routed-operator-console}

**Kiedy używać:** wrażliwe interfejsy operatorskie (panel administracyjny,
pulpity incydentów), które nie powinny mieć publicznego wpisu DNS ani TLS.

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

Polecenie `omnitron tor` wypisuje adresy `.onion` po uruchomieniu
kontenera tor (zwykle po 30–90 s). Klucze znajdują się na trwałym
wolumenie, więc ten sam adres zostaje zachowany po restarcie.

Obrona warstwowa — nie zastępuje RBAC, ale całkowicie usuwa
interfejs operatora z zasięgu publicznego skanowania.

## 10. Międzyaplikacyjna siatka usług przez topologię {#10-cross-app-service-mesh-via-topology}

**Kiedy używać:** aplikacje, które muszą wywoływać usługi z innych
aplikacji bezpośrednio, a nie tylko za pośrednictwem współdzielonej
infrastruktury (bazy danych, kolejki).

```typescript
// app: ledger
processes: [{
  name: 'http',
  module: './app.module.js',
  topology: { access: ['PriceFeed'] },        // ← from a different app
  // ...
}]

// app: market — exposes PriceFeed
processes: [{
  name: 'http',
  module: './app.module.js',
  topology: { expose: true },                  // ledger can now resolve it
}]
```

Pod spodem Omnitron rejestruje `PriceFeed` na szynie Netron
daemona podczas startu aplikacji `market`. Proces `http` aplikacji ledger
otrzymuje przez DI proxy z równoważeniem obciążenia pod tokenem
`createToken('topology:PriceFeed')`.

Żadnych adresów URL, żadnego kodu do wykrywania usług, żadnego DNS —
podejście czysto deklaratywne.

## 11. Osobna baza danych dla aplikacji na współdzielonej infrastrukturze {#11-per-app-database-with-shared-infrastructure}

**Kiedy używać:** aplikacje wymagające izolacji danych bez mnożenia
elementów infrastruktury.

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
jeden kontener Postgres, tworzy w nim bazy `ledger` oraz `media`
i wstrzykuje do każdej aplikacji zmienną `DATABASE_URL` z odpowiednią
nazwą bazy.

Każda aplikacja odczytuje własną zmienną `DATABASE_URL` ze środowiska
i nie ma pojęcia o istnieniu drugiej. Kopie zapasowe mogą obejmować
jedną bazę bez naruszania drugiej.

## 12. Hot-reload w środowisku deweloperskim ze współdzielonymi zależnościami workspace {#12-dev-hot-reload-with-shared-workspace-deps}

**Kiedy stosować:** monorepo, w którym aplikacje i współdzielone biblioteki są rozwijane
razem bezpośrednio ze źródeł.

Używaj źródłowych punktów wejścia ze ścieżkami względnymi wobec konfiguracji projektu:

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
rozwiązywania pakietów. Punkty wejścia TypeScript w workspace należą do
kompilowanego grafu importów, w tym ich importy względne i dekoratory. Skompilowane
pakiety oraz wbudowane moduły Node pozostają zewnętrzne. Esbuild obserwuje następnie
zmiany w zaimportowanych źródłach workspace i przebudowuje odpowiednią aplikację;
dla pakietów eksportujących źródła nie jest potrzebny drugi watcher bibliotek.

Współdzielona biblioteka zachowuje własność swoich zależności. Jeśli importuje
skompilowany pakiet zadeklarowany wyłącznie w tej bibliotece, build uruchomieniowy
musi zachować dokładnie to samo rozwiązanie i tę samą wersję. Aplikacje nie powinny
powtarzać tych zależności jedynie po to, aby umożliwić załadowanie zbundlowanego
punktu wejścia w trybie deweloperskim. Generowane buildy lokalne przenoszą się wraz
z instalacją workspace; archiwa wydaniowe korzystają z własnego, niezależnie
zweryfikowanego domknięcia zależności.

Aplikacje bootstrapowe korzystają z tego grafu importów. Opcje `watch.directory`,
`watch.include` oraz `watch.ignore` konfigurują watcher systemu plików dla aplikacji
opartych na poleceniach; dodanie tam katalogów nie rozszerza grafu importów aplikacji
bootstrapowej. Pakiet eksportujący wyłącznie `dist` jest zależnością skompilowaną:
edycja jego niezaimportowanego katalogu `src` nie może automatycznie przebudować
konsumenta.

Przed zaakceptowaniem konfiguracji deweloperskiej zmodyfikuj współdzieloną bibliotekę
w izolowanym środowisku testowym (fixture) i zweryfikuj zarówno świeży odczyt
definicji, jak i przebudowę aplikacji. Sam udany build wydaniowy nie weryfikuje tej
ścieżki źródłowej. Starszy rezydujący właściciel może po aktualizacji backendu nadal
używać niekompatybilnego kompilatora definicji. Sprawdź `omnitron backend status`
i zakwalifikuj ścieżkę źródłową tego właściciela; zastąp go wyłącznie poprzez
zweryfikowane przejście, które zachowuje pozostałe obciążenia.

## 13. Wdrożenie z dwiema bazami danych na stack {#13-two-database-deploy-per-stack}

**Kiedy stosować:** uruchamianie środowisk dev oraz staging na tym samym hoście
bez kolizji.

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

Oba stacki działają obok siebie. Polecenie `omnitron stack start <project> dev`
uruchamia stack dev; analogicznie dla staging. Nie współdzielą żadnego stanu.

## 14. Odbiornik webhooków obok RPC {#14-webhook-receiver-alongside-rpc}

**Kiedy stosować:** integracja z zewnętrznymi usługami wypychającymi zdarzenia
(dostawcy płatności, platformy git, powiadomienia SaaS).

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

Wzorzec: **potwierdzaj szybko, przetwarzaj asynchronicznie.** Zewnętrzni nadawcy
webhooków mają agresywne limity czasu (często 5 s); odpowiedź `200 OK`
w ciągu kilku milisekund chroni przed trafieniem na ich listę ponownych prób.

## Zobacz także {#see-also}

- [Dobre praktyki](./best-practices.md) — wzorce powtarzające się
  we wszystkich przepisach
- [Konfiguracja](./configuration.md) — każda opcja użyta tutaj
- [Infrastruktura](./infrastructure.md) — deklaratywne udostępnianie zasobów
- [Orkiestrator](./orchestrator.md) — jak orkiestrator uruchamia to wszystko
