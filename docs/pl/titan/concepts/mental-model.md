---
sidebar_position: 3
id: "pl/titan/concepts/mental-model"
slug: "/pl/docs/titan/concepts/mental-model"
title: "Model mentalny"
description: "Jak myśleć o działającej aplikacji Titan."
locale: "pl"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "92f493d7bc17eae7"
---

# Model mentalny {#mental-model}

Obraz działającej aplikacji Titan z trzech punktów widzenia:

## Punkt widzenia 1 — Spoza procesu {#viewpoint-1--from-outside-the-process}

Serwis Titan, widziany z poziomu sieci, to **zestaw nazwanych metod
ukrytych za wersjonowanym identyfikatorem**. Identyfikator ma postać `name@semver`,
metodami są wszystkie elementy oznaczone jako `@Public`, a formatem przesyłowym jest
Netron — wystarczy wybrać transport.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Klienta nie obchodzi, który kontener DI utworzył instancję serwisu,
który moduł go zadeklarował ani która faza cyklu życia jest właśnie uruchomiona. Liczy się
dla niego kontrakt sieciowy. **Kontraktem sieciowym jest interfejs
TypeScript.**

## Punkt widzenia 2 — Z wnętrza metody serwisu {#viewpoint-2--from-inside-a-service-method}

Wewnątrz ciała metody Twój serwis jest zwykłą klasą TypeScript:

```typescript
import { Inject } from '@omnitron-dev/titan';
import { Contract, Public, Service } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { contract } from '@omnitron-dev/titan/validation';

const OrdersContract = contract({ findById: { input: IdSchema } });

@Contract(OrdersContract)
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,                       // injected
    private readonly cache: CacheService,                   // injected
    @Inject(LOGGER_TOKEN) private readonly logger: ILogger, // injected
  ) {}

  @Public()
  async findById(id: string): Promise<Order> {
    this.logger.debug({ id }, 'findById');
    const cache = this.cache.getCache<Order>();
    const key = `order:${id}`;
    const cached = await cache.get(key);
    if (cached !== undefined) return cached;
    const order = await this.db.findOrder(id);
    await cache.set(key, order);
    return order;
  }
}
```

Co *nie* jest widoczne z poziomu ciała metody — ale faktycznie istnieje:

- Kontener utworzył instancję tego obiektu dokładnie raz (domyślny zakres:
  Singleton) i używa jej ponownie przy każdym wywołaniu.
- `this.logger` pochodzi z `LoggerModule` (i może zostać zawężony do danego zakresu przez
  `logger.child({ service: 'orders' })` lub `@Logger('orders')`).
- Ponieważ `@Contract(OrdersContract)` znajduje się nad `@Service`, Netron waliduje
  argument `id` względem `IdSchema` *zanim* wykona się ciało metody (rzucając
  `TitanError` `400 INVALID_ARGUMENT` w razie niezgodności; aby uzyskać walidację `@Validate` lub `output`
  z `422 ValidationError`, owiń metodę za pomocą `ValidationMiddleware`).
- Jeśli zainstalujesz `@omnitron-dev/titan/tracing` w swoim middleware wejściowym
  (`extractTraceparent` + `withTrace`), `currentTrace()` pozostaje powiązane w całym
  zakresie asynchronicznym (zwróć uwagę, że Netron w wersji `v0.4.47` nie propaguje
  automatycznie nagłówków `traceparent` — nagłówki wychodzące należy przekazać jawnie przez `formatTraceparent`).
- Zachowanie błędów w warstwie przesyłowej zależy od transportu:
  - `TitanError` (w tym podklasy takie jak `NetronError`, `HttpError`,
    `ValidationError`) przechodzi w nienaruszonym stanie wraz ze swoim `code`, `httpStatus`, `message`
    oraz `details` przez wszystkie transporty.
  - Zwykły `Error` / `TypeError` rzucony przez **HTTP** przechodzi przez
    `toTitanError` i jest zwracany jako `500 INTERNAL_ERROR`. W przypadku **transportów
    binarnych** (WebSocket, TCP, Unix) serializator msgpack koduje
    standardowe podklasy `Error` za pomocą ext `126`, zachowując tożsamość klasy oraz
    komunikat, a jednocześnie domyślnie usuwając ślady stosu (zob.
    [Serializacja](../netron/serialization.md)).

  Ma to znaczenie dla tego, co umieszczasz w komunikacie błędu: w transportach binarnych **komunikat
  przechodzi dosłownie**, więc `throw new Error(\`bad password for ${user}\`)`
  wysyła ten ciąg znaków do wywołującego. W przypadku spodziewanych błędów rzucaj `TitanError`
  ze świadomie dobranym komunikatem dla klienta, a wrażliwe szczegóły loguj osobno.

Piszesz metodę tak, jakby tych mechanizmów nie było. Framework podpina je
automatycznie.

## Punkt widzenia 3 — Z perspektywy cyklu życia {#viewpoint-3--from-the-lifecycles-perspective}

Maszyna stanów cyklu życia widzi aplikację jako **uporządkowany topologicznie
zbiór providerów**:

```
Container has these providers:
  ConfigService     (no deps)
  LoggerService     (depends on: ConfigService)
  Database          (depends on: ConfigService, LoggerService)
  CacheService      (depends on: ConfigService)
  OrdersService     (depends on: Database, CacheService, LoggerService)
  PaymentsService   (depends on: Database, OrdersService, LoggerService)

Topological order for onInit:
  ConfigService → LoggerService → Database → CacheService → OrdersService → PaymentsService

Topological order for onDestroy (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

Framework gwarantuje, że:

- Metoda `onInit` providera jest wywoływana dopiero wtedy, gdy rozwiąże się `onInit`
  każdej z jego zależności.
- Providery są zamykane (`onDestroy` / `dispose` / `@PreDestroy`) zanim
  ich moduły nadrzędne uruchomią `onStop` / `onDestroy` w odwrotnej kolejności
  zależności modułów.
- Błąd podczas zachłannego `onInit` odrzuca `Application.create()`; błąd
  podczas `onStart` modułu wycofuje uruchomione moduły przez `onStop` i zwalnia
  kontener.
- Błąd podczas `onStop` / `onDestroy` (bez przekroczenia limitu czasu) jest logowany, a
  czyszczenie trwa dalej dla pozostałych modułów/providerów.

To ta sama gwarancja, którą zapewniają nowoczesne frameworki DI (Spring, Guice,
Dagger). Implementacja stanów cyklu życia jest dostępna w
[repozytorium źródłowym](https://github.com/omnitron-dev/omni/blob/v0.4.47/packages/titan/src/application/_internal/lifecycle-state.ts).
Ten plik źródłowy nie jest wspieranym importem pakietu; użyj publicznych
[API aplikacji i cyklu życia](../../reference/api-index.mdx).

## Trzy rzeczy do przyswojenia {#three-things-to-internalise}

### 1. Kontener jest całym światem {#1-the-container-is-the-world}

Gdy zastanawiasz się „skąd bierze się X?”, odpowiedź brzmi: „kontener
rozwiązał go z providera zadeklarowanego w którymś module”. Zawsze.
Nie ma zmiennych globalnych. Nie ma singletonów przechowywanych na `Object` ani
importowanych z pliku `state.ts`. Jeśli łapiesz się na tym, że sięgasz po
stan na poziomie modułu, wychodzisz poza model Titan.

### 2. Metody to po prostu metody {#2-methods-are-just-methods}

Metoda `@Public` nie różni się niczym od metody prywatnej poza tym, że
Netron może kierować do niej wywołania. Możesz wywołać `this.findById(...)` z
wnętrza tej samej klasy — to zwykłe wywołanie metody. Możesz wywołać
`other.findById(...)` z innego serwisu w tym samym procesie — to zwykłe
wywołanie metody. Dopiero gdy wywołanie przechodzi przez sieć, do akcji wkracza
Netron — a jego udział jest niewidoczny dla ciała metody.

Dlatego testowanie serwisów Titan jest proste: utwórz instancję klasy z
zależnościami typu mock i wywołuj metody bezpośrednio. Nie jest potrzebny żaden
„klient testowy”, chyba że testujesz samą warstwę sieciową.

### 3. Framework usuwa się z drogi {#3-the-framework-gets-out-of-the-way}

Gdy `Application` już wystartuje, framework nie robi prawie nic
podczas obsługi żądania. Netron dekoduje pakiet, wyszukuje serwis w
mapie, waliduje parametry, wywołuje metodę i koduje wynik. Kontener
nie jest odpytywany przy każdym wywołaniu (serwisy są domyślnie singletonami;
ich instancje znajdują się już w pamięci). Cykl życia również nie jest
odpytywany (zakończył `onStart` i czeka na `onStop`).

Uruchamiasz metodę TypeScript w procesie Node.js. Framework
jest otaczającym rusztowaniem, a nie interpreterem wywoływanym przy każdym żądaniu.

## Co to oznacza dla wydajności {#what-this-means-for-performance}

Gorąca ścieżka serwisu Titan wygląda następująco:

1. Transport odbiera bajty.
2. msgpack deserializuje je do żądania.
3. Wyszukiwanie deskryptora serwisu (jedno wyszukanie w Map).
4. Walidacja parametrów (wstępnie skompilowany walidator Zod).
5. Wywołanie metody.
6. Serializacja wyniku.
7. Transport wysyła bajty.

Kroki 3–6 to kod frameworka. Mają złożoność O(1) na wywołanie. Kontener DI
nie znajduje się na gorącej ścieżce. Cykl życia nie znajduje się na gorącej ścieżce.
Szyna zdarzeń nie znajduje się na gorącej ścieżce.

Gdy optymalizujesz Titan pod kątem przepustowości, optymalizujesz ciało swojej metody,
swoje schematy walidacji oraz konfigurację transportu. Sam
framework jest w czasie wykonania praktycznie niewidoczny.

Zobacz [uruchamianie aplikacji](../application/bootstrap.md), aby poznać kolejność, w jakiej Titan buduje kontener i uruchamia transporty.
