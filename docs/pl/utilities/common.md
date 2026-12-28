---
sidebar_position: 2
id: "pl/utilities/common"
slug: "/pl/docs/utilities/common"
title: "Narzędzia wspólne"
description: "Predykaty typów, funkcje pomocnicze dla Promise, narzędzia obiektowe, struktury danych."
locale: "pl"
canonicalId: "utilities/common"
canonicalSha256: "87e6209ea3dddf6a"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Skoncentrowana biblioteka narzędziowa dla TypeScriptu. Predykaty typów z poprawnym
zawężaniem typów, funkcje pomocnicze cyklu życia Promise, ograniczane formatowanie
błędów, ergonomiczne narzędzia obiektowe oraz niewielkie, wysokowydajne struktury
danych. Działa w środowiskach Node.js, Bun i Deno.

Zweryfikowano względem `packages/common/src/`.

## Moduły {#modules}

| Moduł | Zakres |
| ------ | ------- |
| `predicates` | Ponad 50 predykatów typów (`isString`, `isPlainObject`, `isPromise`, …) + flagi platformy |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`) — ograniczane formatowanie błędów z redakcją poświadczeń, w tym przyczyn `AggregateError` |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Głębokie / oparte na ścieżkach / oparte na predykatach pomijanie właściwości |
| `entries` | Typowane `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Nieograniczona kolejka FIFO o złożoności O(1) |
| `timed-map` | Mapa TTL (automatycznie wygasające wpisy) |
| `p-limit` | Ogranicznik współbieżności Promise |
| `decimal` | Bezstratna arytmetyka dziesiętna |

## Predykaty typów {#type-predicates}

Ponad 50 predykatów z poprawnymi typami zwracanymi `is X`, które zawężają typy:

```typescript
import {
  isString, isNumber, isBoolean, isArray, isFunction,
  isPlainObject, isObject, isPromise, isError, isDate,
  isBuffer, isNull, isUndefined, isNil, isClass, isAsyncFunction,
} from '@omnitron-dev/common';

function process(value: unknown) {
  if (isString(value))     return value.toUpperCase();   // ← narrowed to string
  if (isPlainObject(value)) return Object.keys(value);   // ← narrowed to object
  if (isPromise(value))    return value.then(handle);    // ← narrowed to Promise
  return value;
}
```

Oraz flagi platformy (ustawiane jednorazowo przy imporcie):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Funkcje pomocnicze dla Promise {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // sleep 1s
const result = await delay(500, 'hello');           // sleep 500ms then resolve 'hello'
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

### `defer()` — zewnętrznie kontrolowany Promise {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Użyj `defer<T>()`, gdy jedno wywołanie zwrotne rozstrzyga Promise, na który oczekuje inna część aplikacji. Zwracany uchwyt natychmiast udostępnia `promise`, `resolve` i `reject`.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Opakowuje Promise; odrzuca z błędem `Error('Timeout of 5000ms exceeded')`,
jeśli nie zostanie rozstrzygnięty na czas. Opcje to `{ unref?, signal? }` —
`signal` pozwala zewnętrznemu kodowi przerwać oczekiwanie wcześniej (odrzuca z
`Error('Timeout aborted')`).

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

Wykładnicze opóźnienie (`backoffBase * backoffExponent^(attempt-1)`),
opcjonalny limit czasu `timeout` na pojedynczą próbę oraz `match` do ograniczenia,
które błędy wyzwalają ponowną próbę (ciągi znaków, wyrażenia RegExp lub klasy
błędów). Przekaż samą liczbę, aby ustawić `max` z domyślnymi wartościami dla
pozostałych opcji.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

`Promise.all` dla obiektów — zachowuje klucze.

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

Wywołania współdzielące ten sam obiekt wykonują się w kolejności przyjścia; różne
obiekty pozostają niezależne. Kolejna operacja uruchamia się nawet wtedy, gdy
poprzednia zostanie odrzucona. Pozwala to koordynować mutowalne instancje bibliotek
w obrębie jednego środowiska uruchomieniowego JavaScript, tak jak robią to Lumen
i Prism dla współdzielonego silnika Mermaid. Nie oczekuj wewnątrz operacji na
kolejne wywołanie wyłączne dla tego samego obiektu: kolejka nie jest reentrantna.
Nie zapewnia ani blokad międzyprocesowych, ani wycofywania transakcji.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Most między funkcjami zwrotnymi w stylu Node a Promise.

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

const execAsync = promisify(exec);
const { stdout } = await execAsync('git log');
```

## Narzędzia obiektowe {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
```

Predykat otrzymuje argumenty `(key, value, object)`. Usuwanie po ścieżce z kropkami
wymaga flagi trzeciego argumentu `{ path: true }`; bez niej ciąg znaków jest
traktowany jako dokładna nazwa klucza.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Opcje to `{ enumOnly = true, followProto = false, all = false }`.
Funkcje te operują na zwykłych obiektach (klucze łańcuchowe własne/prototypu) —
**nie** iterują po wpisach `Map`/`Set`.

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

Oparta na liście jednokierunkowej — bez realokacji tablicy. Jest to kolejka
**nieograniczona**: nie ma argumentu pojemności ani automatycznego usuwania
elementów; kontroluj jej rozmiar, wywołując `shift()` podczas konsumowania.

### `TimedMap<K, V>` — mapa z automatycznym wygasaniem {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Konstruktor ma postać `new TimedMap(timeoutMs?, callback?)`; po wygaśnięciu
klucz jest usuwany (lub uruchamia się `callback(key)`, jeśli został podany).
Każdy wpis ma własny `setTimeout` — nie ma wspólnego czyszczenia GC ani metody
`.dispose()`. Przekaż do `set()` parę `(callback, timeout)` dla konkretnego
klucza, aby nadpisać wartość domyślną.

### `pLimit(n)` — ogranicznik współbieżności {#plimitn--concurrency-limiter}

```typescript
import { pLimit } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

### `Decimal` — bezstratna arytmetyka dziesiętna {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Twórz instancje za pomocą statycznych metod `Decimal.from(value, precision?)` /
`Decimal.zero()` (konstruktor jest prywatny). Metody: `add`,
`subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` /
`divideBy(other)`, `abs`, `negate`, porównania (`equals`, `gt`,
`gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`
oraz `toString` / `toNumber` / `toBigInt`.

Do pieniędzy i walut. Nigdy nie ufaj typowi `Number` w takich obliczeniach.

#### Samodzielne funkcje pomocnicze {#the-standalone-helpers}

Moduł eksportuje również 33 funkcje przyjmujące i zwracające ciągi znaków do
obliczeń o stałej precyzji. Jest to kompletna lista zamiast wybiórczego przykładu,
ponieważ niepełne zestawienie funkcji finansowych to prosta droga do napisania
trzydziestej drugiej ręcznie. Każda z nich przyjmuje opcjonalny końcowy argument
`precision` o wartości domyślnej `DEFAULT_PRECISION` (12).

| Arytmetyka | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | oba operandy są ciągami znaków |
| `multiplyDecimal(a, multiplier: number)` | skalowanie zwykłą liczbą |
| `multiplyDecimals(a, b: string)` | mnożenie dwóch dziesiętnych ciągów znaków |
| `divideDecimal(a, divisor: number)` | dzielenie przez zwykłą liczbę; rzuca wyjątek przy 0 |
| `divideDecimals(a, b: string)` | dzielenie dwóch dziesiętnych ciągów znaków |
| `sumDecimals(values: string[])` | sumowanie tablicy |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Zwróć uwagę na parę w liczbie pojedynczej i mnogiej.** `multiplyDecimal` przyjmuje `number`;
`multiplyDecimals` przyjmuje dziesiętny `string`. Tak samo dla `divideDecimal` /
`divideDecimals`. Jedna litera różnicy i inny drugi argument — kompilator
wyłapie pomyłkę, ale `any` już nie.

| Porównania | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Zaokrąglanie i formatowanie | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | normalizuje do zadanej precyzji |
| `parseDecimal(v: string \| number)` | akceptuje liczbę na granicy systemu |

| Jednostki kryptowalut | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → ciąg znaków | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → ciąg znaków | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Walidacja | |
| --- | --- |
| `isValidDecimal(v)` | tylko format |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | zwraca `{ valid, error? }`; `allowZero` domyślnie true, `allowNegative` false |

**Wyniki są dopełniane zerami do zadanej precyzji**, a nie przycinane: `percentOf('100', '2.5')`
to `'2.500000000000'`, a nie `'2.5'`. Porównuj za pomocą `compareDecimals` lub
`isZero`, nigdy przez `===` z wpisanym ręcznie literałem.

Konwertery jednostek są wyjątkiem — zwracają wynik w precyzji właściwej dla danej
monety, więc `satoshisToBtc(100000000n)` to `'1.00000000'` (8 miejsc), a nie 12.

W kierunku jednostek atomowych zwracają celowo `bigint`: satoshi i piconero
przekraczają `Number.MAX_SAFE_INTEGER` przy dużych kwotach, więc `number` w tym
miejscu stanowi tę samą stratną pułapkę, której `Decimal` ma zapobiegać.

## Natywna tożsamość procesu {#native-process-identity}

Dostępny wyłącznie w Node punkt wejścia `@omnitron-dev/common/process-identity`
łączy tożsamość rozruchu hosta z natywnym czasem utworzenia procesu. Kontrole
własności w Omnitron oraz odzyskiwanie publikacji w Lumen korzystają z tej samej
implementacji. Bezpieczny dla przeglądarek punkt główny nie ładuje natywnych sond
procesów.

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

`readProcessLifetime(pid)` zwraca `alive` wraz z nieprzezroczystym identyfikatorem,
`dead`, gdy natywna obserwacja dowodzi braku PID, albo `unknown`, gdy nie można
ustalić żadnego z powyższych. Porównania zwracają `same`, `different` lub `unknown`.
Nigdy nie interpretuj obserwacji `unknown` jako pozwolenia na przejęcie zasobów
innego procesu.

Linux wykorzystuje UUID rozruchu jądra oraz tiki startowe procesu. macOS używa
UUID sesji rozruchu i natywnego czasu utworzenia procesu w UTC. Starsze znaczniki
czasu lokalnego nie pozwalają udowodnić zastąpienia procesu wyłącznie na podstawie
zmienionego znacznika czasu. Te sondy nie obsługują jeszcze systemu Windows. Ten sam
podmoduł eksportuje także funkcje pomocnicze dla rozruchu hosta i macOS:
`readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`,
`isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` oraz
`formatDarwinProcessLifetime`. Decyzje dotyczące polityki, czyszczenia i cyklu
życia pozostaw po stronie wywołującego.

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

`arrify` to funkcja, po którą będziesz sięgać najczęściej — ujednolica argumenty
typu „pojedynczy lub wiele” do spójnej tablicy.

## Użycie w całym stosie {#use-across-the-stack}

- Haki cyklu życia Titan używają `delay` do kontrolowanego opróżniania (graceful drain).
- Warstwa pośrednia Netron używa `retry` przy błędach przejściowych.
- Demon Omnitron używa `TimedMap` dla pamięci podręcznej tokenów.
- `titan-cache` dostarcza własne LRU, ale używa `TimedMap` dla struktur
  pomocniczych.
- `titan-events` używa `defer` dla wzorca żądanie/odpowiedź.

## Zobacz także {#see-also}

- [eventemitter](./eventemitter.md) — bliźniacze narzędzie, wzorce emisji asynchronicznej
- [cuid](./cuid.md) — generowanie identyfikatorów
- [msgpack](./msgpack.md) — format przesyłowy
