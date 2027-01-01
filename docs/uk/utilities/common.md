---
sidebar_position: 2
id: "uk/utilities/common"
slug: "/uk/docs/utilities/common"
title: "Загальні утиліти (common)"
description: "Предикати типів, допоміжні функції для промісів, інструменти для об'єктів, структури даних."
locale: "uk"
canonicalId: "utilities/common"
canonicalSha256: "4cda46cd771f263d"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Спеціалізована бібліотека утиліт TypeScript. Предикати типів часу виконання,
допоміжні функції життєвого циклу промісів, обмежене форматування помилок,
ергономічні інструменти для об'єктів і компактні високопродуктивні структури
даних. Працює в Node.js, Bun і Deno.

Перевірено на основі `packages/common/src/`.

## Модулі {#modules}

| Модуль | Інтерфейс |
| ------ | --------- |
| `predicates` | Понад 50 предикатів типів часу виконання (`isString`, `isPlainObject`, `isPromise`, …) + прапорці платформи |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`: `maxDepth = 5`, `maxErrors = 10`) — обмежене форматування помилок включно з причинами `AggregateError` (для приховування облікових даних використовуйте `@omnitron-dev/titan/diagnostics`) |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Глибоке видалення властивостей / за шляхом / за предикатом |
| `entries` | Типізовані `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Необмежена FIFO-черга зі складністю O(1) |
| `timed-map` | TTL Map (записи з автоматичним завершенням терміну дії) |
| `p-limit` | Обмежувач конкурентності промісів (`pLimit`, `limitFunction`) |
| `decimal` | Десяткова арифметика без втрати точності |

## Предикати типів {#type-predicates}

Понад 50 допоміжних предикатів часу виконання, що повертають `boolean` (примітка:
у `v0.4.46` звуження типів через TypeScript `is X` оголошують лише `isBigInt`,
`isAsyncGenerator` та `Array.isArray`; решта предикатів повертають звичайний
`boolean`):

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

А також прапорці платформи (встановлюються один раз під час імпорту):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Допоміжні функції для промісів {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // Promise<void | undefined>
const result = await delay(500, 'hello');           // Promise<string> — strict overload when value is passed
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

Виклик `delay(ms)` без `value` у TypeScript повертає `Promise<T | undefined>`;
передавання явного `value` обирає суворе перевантаження `Promise<T>`.

### `defer()` — зовнішньо керований проміс {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Використовуйте `defer<T>()`, коли один зворотний виклик завершує проміс, на який очікує інша частина застосунку. Повернутий об'єкт одразу надає `promise`, `resolve` та `reject`.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Обгортає проміс; відхиляється з `Error('Timeout of 5000ms exceeded')`,
якщо той не завершиться вчасно. Параметри: `{ unref?, signal? }` —
`signal` дозволяє зовнішньому коду перервати очікування достроково
(відхиляється з `Error('Timeout aborted')`).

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

Експоненційна затримка (`backoffBase * backoffExponent^(attempt-1)`),
опційний `timeout` на кожну спробу та `match` для обмеження того, які
помилки спричиняють повторну спробу (рядки, регулярні вирази `RegExp` або класи
помилок). Передайте просто число, щоб задати `max` зі значеннями за
замовчуванням для решти параметрів. У разі успішної спроби `report` виконується
за межами блоку `try` повторної спроби, тому виняток, кинутий спостерігачем
після фіксації результату, передається безпосередньо до викликача без
повторного запуску завершеного зворотного виклику.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

`Promise.all` для об'єктів — зберігає ключі.

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

Виклики, що використовують один і той самий об'єкт, виконуються в порядку
надходження; різні об'єкти залишаються незалежними. Наступна операція
запускається навіть тоді, коли попередня відхиляється. Це координує змінювані
екземпляри бібліотек у межах одного середовища виконання JavaScript, як це
використовують Lumen і Prism для спільного рушія Mermaid. Не очікуйте через
`await` інший ексклюзивний виклик для того самого об'єкта зсередини його
операції: черга не є реентерабельною. Вона не забезпечує ні міжпроцесного
блокування, ні відкату транзакцій.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Зв'язують зворотні виклики в стилі Node ↔ проміси.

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

## Інструменти для об'єктів {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
omit(deep, ['secret'], { deep: true });                 // recursive omission across nested objects
```

Предикат отримує `(key, value, object)`. Видалення за шляхом із крапками
вимагає прапорця третім аргументом `{ path: true }`; без нього рядок
сприймається як точне ім'я ключа.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Параметри: `{ enumOnly = true, followProto = false, all = false }`.
Вони працюють зі звичайними об'єктами (власними/прототипними рядковими
ключами) — вони **не** ітерують записи `Map`/`Set`.

## Структури даних {#data-structures}

### `ListBuffer<T>` — черга FIFO зі складністю O(1) {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

Побудована на однозв'язному списку — без переалокації масивів. Це
**необмежена** черга: немає аргументу місткості та автоматичного
витіснення; контролюйте її розмір за допомогою `shift()` під час споживання.

### `TimedMap<K, V>` — асоціативний масив з автозавершенням терміну дії {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Конструктор має вигляд `new TimedMap(timeoutMs = 1000, callback?)`; після
завершення терміну дії ключ видаляється за замовчуванням — зверніть увагу, що
передавання власного `callback(key)` **замінює** видалення за замовчуванням
(викликайте `map.delete(key)` у вашому зворотному виклику, якщо видалення все
одно потрібне). Також надає `has`, `delete`, `clear`, `size`, `forEach`,
`entries` та `values`. Кожен запис має власний `setTimeout` — спільного проходу
збирання сміття немає, як і методу `.dispose()`. Передайте `(callback, timeout)`
для конкретного ключа у `set()`, щоб перевизначити значення за замовчуванням.

### `pLimit(n)` / `limitFunction(fn, opts)` — обмежувач конкурентності {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

Повернута `PLimitFunction` також надає `activeCount`, `pendingCount`,
`concurrency`, `clearQueue()` та `map(items, fn)`. `limitFunction(fn, { concurrency })`
безпосередньо обгортає одну асинхронну функцію.

### `Decimal` — десяткова арифметика без втрати точності {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Створюйте через статичні методи `Decimal.from(value, precision?)` /
`Decimal.zero()` (конструктор приватний). Методи: `add`,
`subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` /
`divideBy(other)`, `abs`, `negate`, порівняння (`equals`, `gt`,
`gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`
та `toString` / `toNumber` / `toBigInt`.

Для грошей і валют. Ніколи не покладайтеся на `Number` у таких випадках.

#### Окремі допоміжні функції {#the-standalone-helpers}

Модуль також експортує 33 функції з рядковим входом і рядковим виходом для
обчислень із фіксованою точністю. Це повний перелік, наведений цілком, а не
вибірково, оскільки неповний список грошових утиліт провокує написати тридцять
другу вручну. Кожна з них приймає завершальний аргумент `precision`, який за
замовчуванням дорівнює `DEFAULT_PRECISION` (12).

| Арифметика | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | обидва операнди є рядками |
| `multiplyDecimal(a, multiplier: number)` | масштабування на звичайне число |
| `multiplyDecimals(a, b: string)` | множення двох десяткових рядків |
| `divideDecimal(a, divisor: number)` | ділення на звичайне число; кидає помилку при 0 |
| `divideDecimals(a, b: string)` | ділення двох десяткових рядків |
| `sumDecimals(values: string[])` | сума масиву |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Зверніть увагу на пари в однині та множині.** `multiplyDecimal` приймає
`number`; `multiplyDecimals` приймає десятковий `string`. Те саме стосується
`divideDecimal` / `divideDecimals`. Різниця в одну літеру та інший другий
аргумент — компілятор виявить підміну, а `any` — ні.

| Порівняння | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Округлення та форматування | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | нормалізувати до заданої точності |
| `parseDecimal(v: string \| number)` | приймає число на межі системи |

| Криптовалютні одиниці | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → рядок | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → рядок | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Валідація | |
| --- | --- |
| `isValidDecimal(v)` | лише формат |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | повертає `{ valid, error? }`; `allowZero` за замовчуванням true, `allowNegative` — false |

**Результати доповнюються нулями до заданої точності**, а не обрізаються:
`percentOf('100', '2.5')` дає `'2.500000000000'`, а не `'2.5'`. Порівнюйте за
допомогою `compareDecimals` або `isZero`, і ніколи через `===` із літералом,
набраним вручну.

Конвертери одиниць є винятком — вони відповідають із власною точністю
відповідної монети, тому `satoshisToBtc(100000000n)` дає `'1.00000000'`
(8 знаків), а не 12.

У бік атомарних одиниць вони навмисно повертають `bigint`: для великих сум
кількість сатоші та піконеро перевищує `Number.MAX_SAFE_INTEGER`, тож тип
`number` там — та сама пастка втрати точності, для уникнення якої створено
`Decimal`.

## Нативна ідентичність процесу {#native-process-identity}

Доступна лише в Node точка входу `@omnitron-dev/common/process-identity`
поєднує ідентифікатор завантаження хоста з нативним часом народження процесу.
Перевірки володіння в Omnitron і відновлення публікації в Lumen використовують
ту саму реалізацію. Безпечний для браузера кореневий модуль не завантажує
нативні зонди процесів.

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

`readProcessLifetime(pid)` повертає `alive` із непрозорим ідентифікатором,
`dead`, коли нативне спостереження доводить відсутність PID, або `unknown`,
якщо не вдається встановити жодне з двох. Порівняння повертають `same`,
`different` або `unknown`. Ніколи не інтерпретуйте стан `unknown` як дозвіл на
захоплення ресурсів іншого процесу.

Linux використовує UUID завантаження ядра та тіки запуску процесу. macOS
використовує UUID сеансу завантаження та нативний час народження процесу в UTC.
Застарілий час народження в локальному часі не може довести заміну процесу лише
за зміненою часовою міткою. Ці зонди ще не підтримують Windows. Той самий
підшлях також експортує допоміжні функції для завантаження хоста та macOS:
`readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`,
`isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` та
`formatDarwinProcessLifetime`. Зберігайте рішення щодо політик, очищення та
життєвого циклу на боці викликача.

## Примітиви {#primitives}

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

`arrify` знадобиться вам найчастіше — вона об'єднує аргументи формату
«один-або-багато» в узгоджений масив.

## Використання в усьому стеку {#use-across-the-stack}

- Хуки життєвого циклу Titan використовують `delay` для плавного завершення роботи.
- Проміжне ПЗ Netron використовує `retry` для тимчасових помилок.
- Демон Omnitron використовує `TimedMap` для кешу токенів.
- `titan-cache` містить власний LRU, але використовує `TimedMap` для допоміжних структур.
- `titan-events` використовує `defer` для патерну запит/відповідь.

## Дивіться також {#see-also}

- [eventemitter](./eventemitter.md) — споріднена утиліта, патерни асинхронної емісії
- [cuid](./cuid.md) — генерація ідентифікаторів
- [msgpack](./msgpack.md) — формат передавання даних
