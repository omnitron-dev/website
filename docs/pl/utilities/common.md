---
sidebar_position: 2
id: "pl/utilities/common"
slug: "/pl/docs/utilities/common"
title: "Narzędzia wspólne"
description: "Predykaty typów, funkcje pomocnicze dla Promise, narzędzia do obiektów, struktury danych."
locale: "pl"
canonicalId: "utilities/common"
canonicalSha256: "0762f323ba7c476f"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Zwięzła biblioteka narzędziowa dla TypeScriptu. Predykaty typów w czasie wykonania,
funkcje pomocnicze cyklu życia Promise, ograniczone formatowanie błędów, ergonomiczne
narzędzia do obiektów oraz niewielkie, wydajne struktury danych. Działa w Node.js,
Bun i Deno.

Zweryfikowano względem `packages/common/src/`.

## Moduły {#modules}

| Moduł | Zakres |
| ------ | ------- |
| `predicates` | Ponad 50 predykatów typów w czasie wykonania (`isString`, `isPlainObject`, `isPromise`, …) + flagi platformy |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`: `maxDepth = 5`, `maxErrors = 10`) — ograniczone formatowanie błędów, w tym przyczyn `AggregateError` (do redagowania poświadczeń użyj `@omnitron-dev/titan/diagnostics`) |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Głębokie pomijanie właściwości, według ścieżki lub predykatu |
| `entries` | Typowane `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Nieograniczona kolejka FIFO o złożoności O(1) |
| `timed-map` | Mapa z TTL (automatycznie wygasające wpisy) |
| `p-limit` | Ogranicznik współbieżności Promise (`pLimit`, `limitFunction`) |
| `decimal` | Bezstratna arytmetyka dziesiętna |

## Predykaty typów {#type-predicates}

Ponad 50 pomocniczych predykatów w czasie wykonania zwracających `boolean` (uwaga: w wersji `v0.4.47`
zawężanie typów TypeScript `is X` deklarują jedynie `isBigInt`, `isAsyncGenerator`
oraz `Array.isArray`; pozostałe predykaty zwracają zwykły `boolean`):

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
await delay(1_000);                                  // Promise<void | undefined>
const result = await delay(500, 'hello');           // Promise<string> — strict overload when value is passed
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

Wywołanie `delay(ms)` bez `value` zwraca w TypeScript typ `Promise<T | undefined>`;
przekazanie jawnego `value` wybiera ścisłe przeciążenie `Promise<T>`.

### `defer()` — Promise sterowana z zewnątrz {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Użyj `defer<T>()`, gdy jeden callback rozstrzyga Promise, na którą oczekuje inna część aplikacji. Zwracany uchwyt od razu udostępnia `promise`, `resolve` i `reject`.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Opakowuje Promise; odrzuca ją z błędem `Error('Timeout of 5000ms exceeded')`,
jeśli nie zakończy się na czas. Opcje to `{ unref?, signal? }` —
`signal` pozwala kodowi zewnętrznemu na wcześniejsze przerwanie (odrzuca z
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

Wykładnicze wycofywanie (`backoffBase * backoffExponent^(attempt-1)`),
opcjonalny `timeout` dla pojedynczej próby oraz `match` ograniczające, które
błędy wyzwalają ponowienie (ciągi znaków, wyrażenia regularne lub klasy błędów). Przekazanie
samej liczby ustawia `max` z wartościami domyślnymi dla reszty opcji. Przy udanej próbie
`report` wykonuje się poza blokiem `try` ponawiania, więc obserwator rzucający wyjątek po zatwierdzeniu
przekazuje błąd bezpośrednio do wywołującego bez ponownego uruchamiania ukończonego wywołania zwrotnego.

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

Wywołania współdzielące ten sam obiekt wykonują się w kolejności nadejścia; różne obiekty pozostają
niezależne. Kolejna operacja uruchamia się nawet wtedy, gdy poprzednia zostanie odrzucona. Koordynuje to
mutowalne instancje bibliotek w ramach jednego środowiska uruchomieniowego JavaScript, tak jak w
Lumen i Prism dla współdzielonego silnika Mermaid. Nie oczekuj wewnątrz operacji na kolejne wywołanie wyłączne
dla tego samego obiektu: kolejka nie jest reentrantna. Mechanizm nie
zapewnia ani blokowania międzyprocesowego, ani wycofywania transakcji.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Most między wywołaniami zwrotnymi w stylu Node a Promise.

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

## Narzędzia do obiektów {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
omit(deep, ['secret'], { deep: true });                 // recursive omission across nested objects
```

Predykat otrzymuje `(key, value, object)`. Usuwanie według ścieżek z kropkami
wymaga przekazania jako trzeciego argumentu flagi `{ path: true }`; bez niej ciąg znaków jest
traktowany jako dokładna nazwa klucza.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Opcje to `{ enumOnly = true, followProto = false, all = false }`.
Funkcje działają na zwykłych obiektach (własne/prototypowe klucze typu string) — **nie**
iterują po wpisach `Map`/`Set`.

## Struktury danych {#data-structures}

### `ListBuffer<T>` — kolejka FIFO O(1) {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

Oparta na liście jednokierunkowej — bez realokacji tablicy. Jest to kolejka
**nieograniczona**: nie przyjmuje argumentu pojemności i nie ma automatycznego
usuwania elementów; jej rozmiar kontrolujesz wywołując `shift()` podczas konsumowania.

### `TimedMap<K, V>` — mapa z automatycznym wygasaniem {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Konstruktor ma postać `new TimedMap(timeoutMs = 1000, callback?)`; po wygaśnięciu
klucz jest domyślnie usuwany — pamiętaj, że przekazanie własnego `callback(key)`
**zastępuje** domyślne usuwanie (wywołaj `map.delete(key)` w swoim callbacku, jeśli
nadal chcesz usuwać wpis). Udostępnia również `has`, `delete`, `clear`, `size`,
`forEach`, `entries` oraz `values`. Każdy wpis ma
własny `setTimeout` — nie ma wspólnego czyszczenia przez GC ani metody `.dispose()`.
Przekaż `(callback, timeout)` dla konkretnego klucza do `set()`, aby nadpisać wartość domyślną.

### `pLimit(n)` / `limitFunction(fn, opts)` — ogranicznik współbieżności {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

Zwracana funkcja `PLimitFunction` udostępnia również `activeCount`, `pendingCount`,
`concurrency`, `clearQueue()` oraz `map(items, fn)`. `limitFunction(fn, { concurrency })`
bezpośrednio opakowuje pojedynczą funkcję asynchroniczną.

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

Do pieniędzy / walut. Nigdy nie ufaj w tych zastosowaniach typowi `Number`.

#### Samodzielne funkcje pomocnicze {#the-standalone-helpers}

Moduł eksportuje również 33 funkcje przyjmujące i zwracające ciągi znaków do obliczeń
stałoprzecinkowych. Jest to pełny interfejs — wymieniony w całości zamiast wybiórczo, ponieważ
niepełna lista funkcji pomocniczych dla pieniędzy jest zachętą do napisania trzydziestej drugiej
ręcznie. Każda z nich przyjmuje końcowy argument `precision` z wartością domyślną
`DEFAULT_PRECISION` (12).

| Arytmetyka | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | oba operandy są ciągami znaków |
| `multiplyDecimal(a, multiplier: number)` | skalowanie zwykłą liczbą |
| `multiplyDecimals(a, b: string)` | mnożenie dwóch ciągów dziesiętnych |
| `divideDecimal(a, divisor: number)` | dzielenie przez zwykłą liczbę; rzuca wyjątek przy 0 |
| `divideDecimals(a, b: string)` | dzielenie dwóch ciągów dziesiętnych |
| `sumDecimals(values: string[])` | sumowanie tablicy |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Zwróć uwagę na pary liczba pojedyncza/mnoga.** `multiplyDecimal` przyjmuje `number`;
`multiplyDecimals` przyjmuje dziesiętny `string`. To samo dotyczy `divideDecimal` /
`divideDecimals`. Różnią się jedną literą i drugim argumentem —
kompilator wyłapie pomyłkę, ale `any` już nie.

| Porównania | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Zaokrąglanie i formatowanie | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | normalizacja do zadanej precyzji |
| `parseDecimal(v: string \| number)` | akceptuje liczbę na granicy systemu |

| Jednostki kryptowalut | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Walidacja | |
| --- | --- |
| `isValidDecimal(v)` | wyłącznie format |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | zwraca `{ valid, error? }`; `allowZero` domyślnie true, `allowNegative` false |

**Wyniki są dopełniane zerami do zadanej precyzji**, a nie przycinane: `percentOf('100', '2.5')`
daje `'2.500000000000'`, a nie `'2.5'`. Porównuj za pomocą `compareDecimals` lub
`isZero`, nigdy za pomocą `===` z ręcznie wpisanym literałem.

Wyjątkiem są konwertery jednostek — zwracają one wynik z precyzją właściwą dla danej
monety, więc `satoshisToBtc(100000000n)` to `'1.00000000'` (8 miejsc), a nie 12.

W kierunku jednostek atomowych celowo zwracają `bigint`: przy dużych kwotach satoshi i piconero
przekraczają `Number.MAX_SAFE_INTEGER`, więc użycie tam typu `number` byłoby
dokładnie tą samą stratną pułapką, której `Decimal` ma zapobiegać.

## Natywna tożsamość procesu {#native-process-identity}

Dostępny wyłącznie w Node punkt wejścia `@omnitron-dev/common/process-identity` łączy tożsamość rozruchu
hosta z natywnym czasem utworzenia procesu. Mechanizmy sprawdzania własności w Omnitron oraz odzyskiwania
publikacji w Lumen korzystają z tej samej implementacji. Bezpieczny dla przeglądarek punkt główny nie
ładuje natywnych sond procesów.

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

`readProcessLifetime(pid)` zwraca `alive` z nieprzezroczystą tożsamością, `dead`, gdy
natywna obserwacja dowodzi braku PID, albo `unknown`, gdy nie można ustalić
żadnego z powyższych. Porównania zwracają `same`, `different` lub `unknown`. Nigdy nie interpretuj
wyniku `unknown` jako pozwolenia na przejęcie zasobów innego procesu.

Linux używa UUID rozruchu jądra oraz taktów startu procesu. macOS używa UUID
sesji rozruchowej oraz natywnego czasu utworzenia procesu w UTC. Starsze czasy utworzenia w czasie lokalnym nie mogą dowieść
zastąpienia procesu wyłącznie na podstawie zmienionego znacznika czasu. Sondy te nie obsługują jeszcze
systemu Windows. Ta sama podścieżka eksportuje również funkcje pomocnicze rozruchu hosta i macOS:
`readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`,
`isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` oraz
`formatDarwinProcessLifetime`. Decyzje dotyczące polityki, czyszczenia i cyklu życia pozostaw po stronie
wywołującego.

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

`arrify` jest funkcją, po którą będziesz sięgać najczęściej — sprowadza
argumenty typu „pojedyncza wartość lub wiele” do spójnej tablicy.

## Wykorzystanie w stosie {#use-across-the-stack}

- **Titan Netron** używa `TimedMap` (pamięci podręczne tokenów i polityk), `describeError`
  oraz `isAsyncGenerator`.
- **`@omnitron-dev/msgpack`** używa `isBuffer` i `isPlainObject`.
- **`@omnitron-dev/eventemitter`**, **`@omnitron-dev/lumen`** oraz
  **Omnitron** używają `pLimit` do ograniczonej współbieżności.
- **`@omnitron-dev/lumen-ast`**, **`@omnitron-dev/prism`** oraz **Omnitron**
  używają `runExclusive` do serializowanych asynchronicznych sekcji krytycznych.
- **`@omnitron-dev/titan-notifications`** używa `defer` i `delay`.
- **Omnitron** używa `@omnitron-dev/common/process-identity` do sprawdzania tożsamości
  procesów na poziomie systemu operacyjnego.

## Zobacz też {#see-also}

- [eventemitter](./eventemitter.md) — pokrewne narzędzie, wzorce asynchronicznej emisji
- [cuid](./cuid.md) — generowanie identyfikatorów
- [msgpack](./msgpack.md) — format przesyłowy
