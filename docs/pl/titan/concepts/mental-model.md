---
sidebar_position: 3
id: "pl/titan/concepts/mental-model"
slug: "/pl/docs/titan/concepts/mental-model"
title: "Model mentalny"
description: "Jak myśleć o działającej aplikacji Titan."
locale: "pl"
canonicalId: "titan/concepts/mental-model"
canonicalSha256: "84801fe5682c1f12"
---

# Model mentalny {#mental-model}

Obraz działającej aplikacji Titan z trzech perspektyw:

## Perspektywa 1 — Spoza procesu {#viewpoint-1--from-outside-the-process}

Usługa Titan widziana z sieci to **zbiór nazwanych metod ukrytych za
wersjonowanym identyfikatorem**. Identyfikatorem jest `name@semver`,
metodami są wszystkie elementy oznaczone jako `@Public`, a formatem
przesyłu (wire format) jest Netron — wystarczy wybrać transport.

```
http://localhost:3000  → service "users@1.0.0":
                          findById(id: string): Promise<User|null>
                          create(input: CreateInput): Promise<User>
                          remove(id: string): Promise<void>
```

Klienta nie obchodzi, który kontener DI utworzył instancję usługi,
który moduł ją zadeklarował ani jaka faza cyklu życia jest aktualnie
wykonywana. Liczy się dla niego wyłącznie kontrakt sieciowy.
**Kontraktem sieciowym jest interfejs TypeScript.**

## Perspektywa 2 — Z wnętrza metody usługi {#viewpoint-2--from-inside-a-service-method}

Wewnątrz ciała metody Twoja usługa jest zwykłą klasą TypeScript:

```typescript
@Service('orders@1.0.0')
export class OrdersService {
  constructor(
    private readonly db:    Database,    // injected
    private readonly cache: CacheService, // injected
    private readonly logger: Logger,     // injected
  ) {}

  @Public()
  @Validate({ input: IdSchema })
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

Czego *nie* widać z poziomu ciała metody — choć faktycznie istnieje:

- Kontener utworzył instancję tego obiektu dokładnie raz (domyślny
  zakres: Singleton) i używa jej ponownie przy każdym wywołaniu.
- `this.logger` jest powiązany z nazwą usługi, więc każdy wpis w logach
  automatycznie zawiera `service: 'orders'`.
- Parametr `id` został zwalidowany względem `IdSchema` *zanim*
  rozpoczęło się wykonywanie ciała metody.
- Do bieżącego zakresu asynchronicznego podpięty jest kontekst śledzenia
  (trace context); wywołania innych usług z tej metody automatycznie
  go propagują.
- Cokolwiek rzuci ta metoda, dotrze do klienta **jako instancja swojej
  własnej klasy**. `TitanError` dotrze jako `TitanError` wraz ze swoim
  `code`, `message` i szczegółami; zwykły `Error` dotrze jako `Error`,
  a `TypeError` jako `TypeError` — serializator rejestruje standardowe
  błędy obok `TitanError`, dzięki czemu tożsamość klasy zostaje zachowana
  w transmisji sieciowej. Nie ma żadnej klasy `NetronError` ani
  opakowania `InternalError`.

  Ma to znaczenie dla tego, co umieszczasz w komunikacie błędu:
  **komunikat przechodzi przez sieć dosłownie**, więc
  `throw new Error(\`bad password for ${user}\`)` wyśle ten ciąg
  znaków do wywołującego. Domyślnie usuwany jest zrzut stosu (zobacz
  [Serializacja](../netron/serialization.md)), natomiast sam komunikat
  już nie. Rzucaj `TitanError` ze świadomie dobranym komunikatem dla
  wszystkiego, co klient powinien zobaczyć, a szczegóły loguj osobno.

Piszesz metodę tak, jakby tych mechanizmów nie było. Framework podpina
je za Ciebie.

## Perspektywa 3 — Z punktu widzenia cyklu życia {#viewpoint-3--from-the-lifecycles-perspective}

Maszyna stanów cyklu życia postrzega aplikację jako **topologicznie
uporządkowany zbiór providerów**:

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

Topological order for onStop (reverse):
  PaymentsService → OrdersService → CacheService → Database → LoggerService → ConfigService
```

Framework gwarantuje, że:

- Metoda `onInit` providera jest wywoływana dopiero po zakończeniu
  `onInit` wszystkich jego zależności.
- Metoda `onStop` providera jest wywoływana przed `onStop`
  którejkolwiek z jego zależności.
- Błąd podczas `onInit` przerywa całe uruchamianie; na częściowo
  zainicjalizowanych providerach wywoływane jest `onStop` w ramach
  czyszczenia.
- Błąd podczas `onStop` nie przerywa zamykania aplikacji; błąd zostaje
  zalogowany, a następnie uruchamiane jest `onStop` kolejnego providera.

Jest to ta sama gwarancja, którą zapewniają współczesne frameworki DI
(Spring, Guice, Dagger). Implementacja stanu cyklu życia jest dostępna
w [repozytorium źródłowym](https://github.com/omnitron-dev/omni/blob/v0.4.43/packages/titan/src/application/_internal/lifecycle-state.ts).
Ten plik źródłowy nie jest wspieranym importem pakietu; korzystaj z publicznych
[API aplikacji i cyklu życia](../../reference/api-index.mdx).

## Trzy rzeczy, które warto przyswoić {#three-things-to-internalise}

### 1. Kontener jest całym światem {#1-the-container-is-the-world}

Gdy zastanawiasz się „skąd bierze się X?”, odpowiedź brzmi: „kontener
rozwiązał to z providera zadeklarowanego w jakimś module”. Zawsze.
Nie ma zmiennych globalnych. Nie ma singletonów przechowywanych na
`Object` ani importowanych z pliku `state.ts`. Jeśli zauważysz, że
sięgasz po stan na poziomie modułu, wychodzisz poza model Titana.

### 2. Metody to po prostu metody {#2-methods-are-just-methods}

Metoda `@Public` nie różni się niczym od metody prywatnej poza tym, że
Netron może przekierowywać do niej wywołania. Możesz wywołać
`this.findById(...)` z wnętrza tej samej klasy — to zwykłe wywołanie
metody. Możesz wywołać `other.findById(...)` z innej usługi w tym samym
procesie — to także zwykłe wywołanie metody. Netron wkracza dopiero
wtedy, gdy wywołanie przekracza granicę sieciową — a jego udział jest
niewidoczny dla ciała metody.

Właśnie dlatego testowanie usług Titan jest proste: tworzysz instancję
klasy z zamockowanymi zależnościami i wywołujesz metody bezpośrednio. Nie
potrzebujesz żadnego „klienta testowego”, chyba że testujesz samą
warstwę sieciową.

### 3. Framework usuwa się z drogi {#3-the-framework-gets-out-of-the-way}

Po uruchomieniu `Application` framework w trakcie obsługi żądania nie
robi prawie nic. Netron dekoduje pakiet, wyszukuje usługę w mapie,
waliduje parametry, wywołuje metodę i koduje wynik. Kontener nie jest
odpytywany przy każdym wywołaniu (usługi są domyślnie singletonami;
ich instancje są już w pamięci). Cykl życia również nie jest angażowany
(zakończył już `onStart` i czeka na `onStop`).

Uruchamiasz metodę TypeScript w procesie Node.js. Framework stanowi
otaczające rusztowanie, a nie interpreter działający przy każdym
wywołaniu.

## Co to oznacza dla wydajności {#what-this-means-for-performance}

Gorąca ścieżka (hot path) usługi Titan wygląda następująco:

1. Transport odbiera bajty.
2. msgpack deserializuje je do żądania.
3. Wyszukanie deskryptora usługi (jedno wyszukanie w Map).
4. Walidacja parametrów (wstępnie skompilowany walidator Zod).
5. Wywołanie metody.
6. Serializacja wyniku.
7. Transport wysyła bajty.

Kroki 3–6 to kod frameworka. Mają złożoność O(1) na wywołanie. Kontener
DI nie znajduje się na gorącej ścieżce. Cykl życia nie znajduje się na
gorącej ścieżce. Magistrala zdarzeń (event bus) nie znajduje się na
gorącej ścieżce.

Gdy optymalizujesz Titana pod kątem przepustowości, dostrajasz ciało
swojej metody, schematy walidacji oraz konfigurację transportu. Sam
framework jest w czasie wykonania praktycznie niezauważalny.

Zobacz [uruchamianie aplikacji](../application/bootstrap.md), aby poznać kolejność, w jakiej Titan buduje kontener i uruchamia transporty.
