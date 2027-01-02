---
sidebar_position: 3
id: "pl/titan/concepts/mental-model"
slug: "/pl/docs/titan/concepts/mental-model"
title: "Model mentalny"
description: "Poznaj działającą aplikację Titan z trzech perspektyw — kontraktu sieciowego Netron, wnętrza serwisów DI oraz cyklu życia modułów."
locale: "pl"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "b5bc956ca8a9eacc"
---

# Model mentalny {#mental-model}

Obraz działającej aplikacji Titan widziany z trzech perspektyw:

## Punkt widzenia 1 — Z zewnątrz procesu {#viewpoint-1--from-outside-the-process}

Serwis Titan widziany od strony sieci to **zestaw nazwanych metod
ukrytych za wersjonowanym identyfikatorem**. Identyfikator ma postać `name@semver`,
metody to wszystko, co zostało oznaczone dekoratorem `@Public`, a formatem
komunikacji w sieci jest Netron — z dowolnie wybranym transportem.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Klienta nie obchodzi, który kontener DI utworzył instancję serwisu,
który moduł go zadeklarował ani jaka faza cyklu życia aktualnie trwa. Liczy się
wyłącznie kontrakt sieciowy. **Kontraktem sieciowym jest interfejs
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

To, czego *nie* widać bezpośrednio w ciele metody — ale co faktycznie się dzieje:

- Kontener utworzył instancję tego obiektu dokładnie raz (domyślny zakres:
  Singleton) i używa jej ponownie przy każdym wywołaniu.
- `this.logger` pochodzi z `LoggerModule` (i można zawęzić jego kontekst za pomocą
  `logger.child({ service: 'orders' })` lub `@Logger('orders')`).
- Ponieważ `@Contract(OrdersContract)` znajduje się nad `@Service`, Netron waliduje
  argument `id` względem `IdSchema` *zanim* uruchomi się ciało metody (rzucając
  `TitanError` `400 INVALID_ARGUMENT` w razie niezgodności; dla `@Validate` lub
  walidacji `output` z `422 ValidationError` należy opakować wywołanie za pomocą `ValidationMiddleware`).
- Jeśli zainstalujesz `@omnitron-dev/titan/tracing` w swoim middleware wejściowym
  (`extractTraceparent` + `withTrace`), `currentTrace()` pozostaje powiązane w ramach
  całego zakresu asynchronicznego (zwróć uwagę, że Netron nie propaguje automatycznie
  nagłówków `traceparent` w wersji `v0.4.51` — nagłówki wychodzące należy przekazać jawnie przez `formatTraceparent`).
- Zachowanie błędów w warstwie sieciowej zależy od transportu:
  - `TitanError` (w tym podklasy takie jak `NetronError`, `HttpError`,
    `ValidationError`) jest przesyłany w nienaruszonej postaci ze swoimi polami `code`, `httpStatus`, `message`
    oraz `details` przez wszystkie transporty.
  - Zwykły `Error` / `TypeError` rzucony przez **HTTP** przechodzi przez
    `toTitanError` i jest zwracany jako `500 INTERNAL_ERROR`. W przypadku **transportów
    binarnych** (WebSocket, TCP, Unix) serializator msgpack koduje
    standardowe podklasy `Error` za pomocą rozszerzenia ext `126`, zachowując tożsamość klasy oraz
    komunikat, a domyślnie usuwając zrzut stosu (zobacz
    [Serializacja](../netron/serialization.md)).

  Ma to znaczenie przy dobieraniu treści komunikatów błędów: w transportach binarnych **komunikat
  przechodzi przez sieć dosłownie**, więc `throw new Error(\`bad password for ${user}\`)`
  wyśle ten ciąg znaków bezpośrednio do wywołującego. W przypadku przewidywalnych błędów rzucaj `TitanError` z przemyślanym
  komunikatem przeznaczonym dla klienta, a wrażliwe szczegóły loguj osobno.

Piszesz metodę tak, jakby tych mechanizmów nie było. Framework podpina
je automatycznie.

## Punkt widzenia 3 — Z perspektywy cyklu życia {#viewpoint-3--from-the-lifecycles-perspective}

Maszyna stanów cyklu życia postrzega aplikację jako **uporządkowany topologicznie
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

- `onInit` danego providera jest wywoływane dopiero wtedy, gdy `onInit` każdej jego
  zależności zakończy się pomyślnie.
- Providery są niszczone (`onDestroy` / `dispose` / `@PreDestroy`) zanim
  posiadające je moduły wykonają `onStop` / `onDestroy` w odwrotnej kolejności zależności
  między modułami.
- Błąd podczas zachłannego `onInit` odrzuca `Application.create()`; błąd
  podczas `onStart` modułu wycofuje uruchomione moduły poprzez `onStop` i zwalnia
  kontener.
- Błąd podczas `onStop` / `onDestroy` (bez przekroczenia limitu czasu) jest logowany, a
  sprzątanie pozostałych modułów/providerów jest kontynuowane.

Jest to taka sama gwarancja, jaką zapewniają nowoczesne frameworki DI (Spring, Guice, Dagger).
Implementacja stanu cyklu życia jest dostępna w
[repozytorium źródłowym](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/titan/src/application/_internal/lifecycle-state.ts).
Ten plik źródłowy nie jest wspieranym importem pakietu; korzystaj z publicznych
[API aplikacji i cyklu życia](../../reference/api-index.mdx).

## Trzy rzeczy, które warto sobie przyswoić {#three-things-to-internalise}

### 1. Kontener jest całym światem {#1-the-container-is-the-world}

Gdy zastanawiasz się „skąd bierze się X?”, odpowiedź brzmi: „kontener
rozwiązał go z providera zadeklarowanego w jakimś module”. Zawsze.
Nie ma zmiennych globalnych. Nie ma singletonów przechowywanych na `Object` ani
importowanych z pliku `state.ts`. Jeśli łapiesz się na tym, że sięgasz po
stan na poziomie modułu, wychodzisz poza model Titan.

### 2. Metody to po prostu metody {#2-methods-are-just-methods}

Metoda `@Public` nie różni się niczym od metody prywatnej poza tym, że
Netron może kierować do niej wywołania. Możesz wywołać `this.findById(...)` z
wnętrza tej samej klasy — jest to zwykłe wywołanie metody. Możesz wywołać
`other.findById(...)` z innego serwisu w tym samym procesie — jest to
zwykłe wywołanie metody. Dopiero gdy wywołanie przekracza granicę sieci, włącza się
Netron — a jego udział jest niewidoczny dla ciała metody.

Dlatego testowanie serwisów Titan jest tak proste: utwórz instancję klasy ze
zamockowanymi zależnościami i wywołuj metody bezpośrednio. Nie potrzebujesz żadnego „klienta testowego”,
chyba że testujesz samą warstwę sieciową.

### 3. Framework usuwa się z drogi {#3-the-framework-gets-out-of-the-way}

Gdy `Application` już wystartuje, framework nie robi podczas żądania niemal
nic. Netron dekoduje pakiet, wyszukuje serwis w
mapie, waliduje parametry, wywołuje metodę i koduje wynik. Kontener
nie jest odpytywany przy każdym wywołaniu (serwisy są domyślnie singletonami;
ich instancje są już w pamięci). Cykl życia nie jest
odpytywany (zakończył `onStart` i czeka na `onStop`).

Uruchamiasz metodę TypeScript w procesie Node.js. Framework
jest otaczającym ją rusztowaniem, a nie interpreterem uruchamianym przy każdym wywołaniu.

## Co to oznacza dla wydajności {#what-this-means-for-performance}

Gorąca ścieżka serwisu Titan wygląda następująco:

1. Transport odbiera bajty.
2. msgpack deserializuje dane do żądania.
3. Wyszukanie deskryptora serwisu (jedno wyszukanie w Map).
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
