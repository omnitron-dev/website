---
sidebar_position: 2
id: "pl/utilities/common"
slug: "/pl/docs/utilities/common"
title: "Wspólne narzędzia"
description: "Predykaty typów, funkcje pomocnicze dla obietnic, operacje na obiektach i struktury danych."
locale: "pl"
canonicalId: "utilities/common"
canonicalSha256: "4cda46cd771f263d"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Kompaktowa biblioteka narzędziowa dla TypeScriptu. Zawiera predykaty typów działające w czasie wykonania, funkcje pomocnicze do obsługi obietnic, formatowanie błędów z ograniczeniem rozmiaru, ergonomiczne operacje na obiektach oraz małe, wydajne struktury danych. Działa w Node.js, Bun i Deno.

Zweryfikowano względem `packages/common/src/`.

## Moduły {#modules}

| Moduł | Zakres funkcjonalności |
| ------ | ------- |
| `predicates` | Ponad 50 predykatów typów w czasie wykonania (`isString`, `isPlainObject`, `isPromise`, …) + flagi platformy |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`: `maxDepth = 5`, `maxErrors = 10`) — ograniczone formatowanie błędów, w tym przyczyn `AggregateError` (do redagowania poświadczeń użyj `@omnitron-dev/titan/diagnostics`) |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Usuwanie właściwości obiektów: głębokie, oparte na ścieżkach lub na predykatach |
| `entries` | Typowane funkcje `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Nieograniczona kolejka FIFO o złożoności O(1) |
| `timed-map` | Mapa TTL (wpisy wygasające automatycznie) |
| `p-limit` | Ogranicznik współbieżności obietnic (`pLimit`, `limitFunction`) |
| `decimal` | Bezstratna arytmetyka dziesiętna |

## Predykaty typów {#type-predicates}

Ponad 50 predykatów działających w czasie wykonania zwracających `boolean` (uwaga: w wersji `v0.4.46` tylko `isBigInt`, `isAsyncGenerator` oraz `Array.isArray` deklarują zawężanie typów TypeScript typu `is X`; pozostałe predykaty zwracają zwykły typ `boolean`):

```typescript
import {
  isString, isNumber, isBoolean, isArray, isFunction,
  isPlainObject, isObject, isPromise, isError, isDate,
  isBuffer, isNull, isUndefined, isNil, isClass, isAsyncFunction,
} from '@omnitron-dev/common';

function classify(value: unknown): string {
  if (isString(value))      return `string: ${(value as string).toUpperCase()}`;
  if (isPlainObject(value)) return `keys: ${Object.keys(value as Record<string, unknown>).join(',')}`;
  if (isPromise(value))     return 'promise';
  return 'other';
}
```

Oraz flagi platformy (ustawiane jednorazowo podczas importu):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Funkcje pomocnicze dla obietnic {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // Promise<void | undefined>
const result = await delay(500, 'hello');           // Promise<string> — strict overload when value is passed
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

Wywołanie `delay(ms)` bez podania `value` zwraca w TypeScript typ `Promise<T | undefined>`; przekazanie jawnego argumentu `value` wybiera ścisłe przeciążenie `Promise<T>`.

### `defer()` — obietnica sterowana z zewnątrz {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Użyj `defer<T>()`, gdy jedno wywołanie zwrotne ma rozstrzygnąć obietnicę, na którą oczekuje inna część aplikacji. Zwrócony uchwyt od razu udostępnia właściwości `promise`, `resolve` oraz `reject`.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Opakowuje obietnicę; odrzuca ją z błędem `Error('Timeout of 5000ms exceeded')`, jeśli nie zakończy się w wyznaczonym czasie. Dostępne opcje to `{ unref?, signal? }` — `signal` pozwala zewnętrznemu kodowi przerwać oczekiwanie wcześniej (odrzuca z błędem `Error('Timeout aborted')`).

### `retry(callback, opts | max)` {#retrycallback-opts--max}

```typescript
import { retry } from '@omnitron-dev/common';

const data = await retry(
  ({ current }) => fetch(url).then(r => r.json()),   // callback gets { current } attempt no.
  {
    max:             5,           // max attempts
    timeout:         8_000,       // per-attempt timeout (ms), optional
    backoffBase:     500,         // base delay (ms), default 100
    backoffExponent: 2,           // multiplier, default 1.1
    match:           [NetworkError, /ECONN/],  // only retry matching errors
    name:            'fetchJson',
    report:          (msg, opts, err) => log(msg),
  },
);

// Shorthand — just a max attempt count:
await retry(() => doThing(), 3);
```

Wykładnicze opóźnienie (`backoffBase * backoffExponent^(attempt-1)`), opcjonalny limit czasu `timeout` na pojedynczą próbę oraz `match` ograniczające listę błędów wyzwalających ponowienie (ciągi znaków, wyrażenia regularne lub klasy błędów). Przekazanie samej liczby ustawia wartość `max` z domyślnymi ustawieniami dla reszty opcji. Po udanej próbie `report` jest wywoływane poza blokiem `try` pętli ponawiania, więc wyjątek rzucony przez obserwator po zatwierdzeniu trafia bezpośrednio do wywołującego bez ponownego uruchamiania zakończonego wywołania zwrotnego.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

Odpowiednik `Promise.all` dla obiektów — zachowuje nazwy kluczy.

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

Wywołania współdzielące ten sam obiekt wykonują się w kolejności zgłoszeń; wywołania dla różnych obiektów pozostają niezależne. Kolejna operacja zostaje uruchomiona nawet wtedy, gdy poprzednia zostanie odrzucona. Pozwala to koordynować mutowalne instancje bibliotek w ramach jednego środowiska uruchomieniowego JavaScript — w ten sposób Lumen i Prism korzystają ze współdzielonego silnika Mermaid. Nie oczekuj wewnątrz operacji na inne wywołanie wyłączne dla tego samego obiektu: kolejka nie jest wielobieżna (reentrant). Funkcja nie zapewnia blokowania międzyprocesowego ani wycofywania transakcji.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Mostek między wywołaniami zwrotnymi w stylu Node a obietnicami.

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

// Unlike Node's util.promisify, common's promisify ignores `util.promisify.custom`:
// by default it resolves to the first callback result (`stdout` string).
const execAsync = promisify(exec);
const stdout = await execAsync('git log');

// Pass `{ multiArgs: true }` to receive `[stdout, stderr]`:
const execAll = promisify(exec, { multiArgs: true });
const [out, err] = await execAll('git log');
```

## Operacje na obiektach {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
omit(deep, ['secret'], { deep: true });                 // recursive omission across nested objects
```

Predykat otrzymuje argumenty `(key, value, object)`. Usuwanie na podstawie ścieżki z kropkami wymaga przekazania flagi `{ path: true }` jako trzeciego argumentu; bez niej ciąg znaków jest traktowany jako dokładna nazwa klucza.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Dostępne opcje to `{ enumOnly = true, followProto = false, all = false }`. Funkcje te działają na zwykłych obiektach (własnych i odziedziczonych po prototypie kluczach łańcuchowych) — **nie** iterują po wpisach struktur `Map` ani `Set`.

## Struktury danych {#data-structures}

### `ListBuffer<T>` — kolejka FIFO o złożoności O(1) {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

Oparta na liście jednokierunkowej — bez realokacji tablicy. Jest to kolejka **nieograniczona**: nie przyjmuje parametru pojemności i nie usuwa automatycznie starszych elementów; jej rozmiar kontrolujesz, wywołując `shift()` podczas odbierania danych.

### `TimedMap<K, V>` — mapa z automatycznym wygasaniem {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Konstruktor ma postać `new TimedMap(timeoutMs = 1000, callback?)`; domyślnie po wygaśnięciu klucz jest usuwany — zwróć uwagę, że podanie własnego `callback(key)` **zastępuje** domyślne usuwanie (wywołaj `map.delete(key)` wewnątrz własnej funkcji zwrotnej, jeśli nadal chcesz usuwać wpis). Klasa udostępnia także `has`, `delete`, `clear`, `size`, `forEach`, `entries` oraz `values`. Każdy wpis ma własny `setTimeout` — nie ma wspólnego mechanizmu czyszczącego (GC) ani metody `.dispose()`. Przekaż parę `(callback, timeout)` dla konkretnego klucza do metody `set()`, aby nadpisać ustawienia domyślne.

### `pLimit(n)` / `limitFunction(fn, opts)` — ogranicznik współbieżności {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

Zwracana funkcja `PLimitFunction` udostępnia również właściwości i metody `activeCount`, `pendingCount`, `concurrency`, `clearQueue()` oraz `map(items, fn)`. Z kolei `limitFunction(fn, { concurrency })` bezpośrednio opakowuje pojedynczą funkcję asynchroniczną.

### `Decimal` — bezstratna arytmetyka dziesiętna {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Obiekty tworzy się za pomocą statycznych metod `Decimal.from(value, precision?)` / `Decimal.zero()` (konstruktor jest prywatny). Dostępne metody: `add`, `subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` / `divideBy(other)`, `abs`, `negate`, porównania (`equals`, `gt`, `gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)` oraz `toString` / `toNumber` / `toBigInt`.

Do obliczeń finansowych i walutowych. W tych zastosowaniach nigdy nie ufaj typowi `Number`.

#### Samodzielne funkcje pomocnicze {#the-standalone-helpers}

Moduł eksportuje również 33 funkcje typu string-in / string-out do obliczeń stałoprzecinkowych. Poniżej wymieniono cały zestaw zamiast wybranych przykładów, ponieważ niepełna lista funkcji do obsługi kwot pieniężnych prowokuje do ręcznego dopisania trzydziestej drugiej. Każda z tych funkcji przyjmuje na końcu argument `precision` o domyślnej wartości `DEFAULT_PRECISION` (12).

| Arytmetyka | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | oba operandy są łańcuchami znaków |
| `multiplyDecimal(a, multiplier: number)` | skalowanie przez zwykłą liczbę |
| `multiplyDecimals(a, b: string)` | mnożenie dwóch dziesiętnych łańcuchów znaków |
| `divideDecimal(a, divisor: number)` | dzielenie przez zwykłą liczbę; rzuca wyjątek dla 0 |
| `divideDecimals(a, b: string)` | dzielenie dwóch dziesiętnych łańcuchów znaków |
| `sumDecimals(values: string[])` | sumowanie tablicy |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Zwróć uwagę na pary w liczbie pojedynczej i mnogiej.** `multiplyDecimal` przyjmuje `number`, natomiast `multiplyDecimals` przyjmuje dziesiętny `string`. To samo dotyczy `divideDecimal` / `divideDecimals`. Różnią się jedną literą i typem drugiego argumentu — kompilator wyłapie pomyłkę, typ `any` już nie.

| Porównywanie | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Zaokrąglanie i formatowanie | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | normalizacja do zadanej precyzji |
| `parseDecimal(v: string \| number)` | akceptuje typ `number` na granicy systemu |

| Jednostki kryptowalut | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Walidacja | |
| --- | --- |
| `isValidDecimal(v)` | wyłącznie sprawdzenie formatu |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | zwraca `{ valid, error? }`; `allowZero` ma domyślnie wartość `true`, a `allowNegative` — `false` |

**Wyniki są dopełniane zerami do ustalonej precyzji**, a nie przycinane: `percentOf('100', '2.5')` daje `'2.500000000000'`, a nie `'2.5'`. Do porównań używaj `compareDecimals` lub `isZero`, a nigdy operatora `===` względem ręcznie wpisanego literału.

Wyjątkiem są konwertery jednostek — zwracają one wynik z precyzją właściwą dla danej waluty, dlatego `satoshisToBtc(100000000n)` daje `'1.00000000'` (8 miejsc po przecinku), a nie 12.

W kierunku jednostek atomowych celowo zwracają `bigint`: w przypadku dużych kwot liczba satoshi i piconeros przekracza `Number.MAX_SAFE_INTEGER`, więc użycie tam typu `number` stanowiłoby dokładnie tę samą stratną pułapkę, przed którą chroni `Decimal`.

## Natywna tożsamość procesu {#native-process-identity}

Punkt wejścia `@omnitron-dev/common/process-identity` przeznaczony wyłącznie dla Node łączy identyfikator uruchomienia hosta z natywnym czasem utworzenia procesu. Mechanizmy sprawdzania własności w Omnitron oraz odzyskiwania publikacji w Lumen korzystają z tej samej implementacji. Bezpieczny dla przeglądarek punkt główny nie ładuje natywnych sond procesów.

```typescript
import {
  readProcessLifetime,
  compareProcessLifetimes,
} from '@omnitron-dev/common/process-identity';

const before = readProcessLifetime(process.pid);
const after = readProcessLifetime(process.pid);
if (before.state === 'alive' && after.state === 'alive') {
  console.log(compareProcessLifetimes(before.identity, after.identity));
}
```

Funkcja `readProcessLifetime(pid)` zwraca `alive` wraz z nieprzezroczystym identyfikatorem, `dead`, gdy natywna obserwacja dowodzi nieobecności PID, albo `unknown`, gdy nie można jednoznacznie ustalić żadnego z tych stanów. Porównania zwracają `same`, `different` lub `unknown`. Nigdy nie interpretuj wyniku `unknown` jako przyzwolenia na przejęcie zasobów innego procesu.

Linux używa identyfikatora UUID rozruchu jądra oraz liczników startu procesu. macOS wykorzystuje identyfikator UUID sesji rozruchowej oraz natywny czas utworzenia procesu w UTC. Starsze czasy utworzenia w czasie lokalnym nie pozwalają udowodnić podmiany procesu na podstawie samego zmienionego znacznika czasu. Sondy te nie obsługują jeszcze systemu Windows. Ten sam podmoduł eksportuje również funkcje pomocnicze dla identyfikacji rozruchu hosta i macOS: `readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`, `isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` oraz `formatDarwinProcessLifetime`. Decyzje dotyczące polityki, czyszczenia i cyklu działania pozostawiaj po stronie wywołującego.

## Prymitywy {#primitives}

```typescript
import { noop, identity, truly, falsely, arrify } from '@omnitron-dev/common';

noop();                                  // returns undefined
identity(x);                              // returns x
truly();                                  // returns true
falsely();                                // returns false
arrify(value);                            // [value] if not array, else value
arrify(null);                             // []
arrify([1, 2]);                          // [1, 2]
```

Funkcją, po którą będziesz sięgać najczęściej, jest `arrify` — ujednolica ona argumenty typu „pojedynczy lub wiele” do spójnej tablicy.

## Zastosowanie w stosie technologicznym {#use-across-the-stack}

- Hooki cyklu działania Titan używają `delay` do kontrolowanego opróżniania (graceful drain).
- Middleware Netron używa `retry` do obsługi błędów przejściowych.
- Demon Omnitron używa `TimedMap` na potrzeby pamięci podręcznej tokenów.
- `titan-cache` dostarcza własną implementację LRU, ale korzysta z `TimedMap` do struktur pomocniczych.
- `titan-events` wykorzystuje `defer` do realizacji wzorca żądanie/odpowiedź.

## Zobacz także {#see-also}

- [eventemitter](./eventemitter.md) — pokrewny moduł narzędziowy, wzorce asynchronicznej emisji zdarzeń
- [cuid](./cuid.md) — generowanie identyfikatorów
- [msgpack](./msgpack.md) — format przesyłowy
