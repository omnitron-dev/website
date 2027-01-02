---
sidebar_position: 2
id: "uk/utilities/common"
slug: "/uk/docs/utilities/common"
title: "Загальні утиліти"
description: "Предикати типів, допоміжні функції для промісів, інструменти для об'єктів, структури даних."
locale: "uk"
canonicalId: "utilities/common"
canonicalSha256: "eb076101d7a1372f"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Компактна бібліотека утиліт на TypeScript. Предикати типів під час виконання,
допоміжні засоби для життєвого циклу промісів, обмежене форматування помилок,
ергономічні інструменти для роботи з об'єктами та невеликі високопродуктивні
структури даних. Працює в Node.js, Bun і Deno.

Перевірено відповідно до `packages/common/src/`.

## Модулі {#modules}

| Модуль | Інтерфейс |
| ------ | --------- |
| `predicates` | Понад 50 предикатів типів під час виконання (`isString`, `isPlainObject`, `isPromise`, …) + прапорці платформи |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`: `maxDepth = 5`, `maxErrors = 10`) — обмежене форматування помилок включно з причинами `AggregateError` (для приховування облікових даних використовуйте `@omnitron-dev/titan/diagnostics`) |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Глибоке виключення властивостей, виключення за шляхом або за предикатом |
| `entries` | Типізовані `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Необмежена черга FIFO зі складністю O(1) |
| `timed-map` | TTL Map (записи з автоматичним завершенням терміну дії) |
| `p-limit` | Обмежувач паралельності промісів (`pLimit`, `limitFunction`) |
| `decimal` | Десяткова арифметика без втрати точності |

## Предикати типів {#type-predicates}

Понад 50 допоміжних предикатів під час виконання, що повертають `boolean` (зверніть увагу: у версії `v0.4.49` звуження типу TypeScript `is X` оголошують лише `isBigInt`, `isAsyncGenerator` та `Array.isArray`; решта предикатів повертають звичайний `boolean`):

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

Також прапорці платформи (встановлюються один раз під час імпорту):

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
передавання явного `value` вибирає суворе перевантаження `Promise<T>`.

### `defer()` — проміс із зовнішнім керуванням {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Використовуйте `defer<T>()`, коли один зворотний виклик завершує проміс, на який очікує інша частина застосунку. Дескриптор одразу надає `promise`, `resolve` і `reject`.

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
якщо той не завершився вчасно. Параметри — `{ unref?, signal? }` —
`signal` дає змогу зовнішньому коду перервати очікування достроково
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
необов'язковий `timeout` на кожну спробу та `match` для обмеження
помилок, що запускають повторну спробу (рядки, RegExp або класи помилок).
Передайте просте число, щоб задати `max` зі значеннями за замовчуванням для решти параметрів.
У разі успішної спроби `report` виконується за межами блоку `try` повторних спроб,
тому виняток у спостерігачі після фіксації результату передається безпосередньо до
викликача без повторного запуску вже завершеного зворотного виклику.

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

Виклики, що використовують один і той самий об'єкт, виконуються в порядку надходження;
різні об'єкти залишаються незалежними. Наступна операція запускається навіть тоді,
коли попередня завершилася відхиленням. Це координує змінні екземпляри бібліотек у
межах одного середовища виконання JavaScript, як це використовують Lumen та Prism для
спільного рушія Mermaid. Не очікуйте через `await` інший ексклюзивний виклик для того
самого об'єкта зсередини його операції: черга не є реентерабельною. Вона не забезпечує
ані міжпроцесного блокування, ані відкоту транзакцій.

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

Предикат отримує `(key, value, object)`. Видалення за крапковим шляхом
вимагає прапорця `{ path: true }` у третьому аргументі; без нього рядок
сприймається як точне ім'я ключа.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Параметри — `{ enumOnly = true, followProto = false, all = false }`.
Вони працюють зі звичайними об'єктами (власні та прототипні рядкові ключі) —
вони **не** перебирають записи `Map`/`Set`.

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

Побудована на однозв'язному списку — без перевиділення пам'яті для масиву.
Це **необмежена** черга: вона не має параметра місткості та автоматичного
витіснення; керуйте її розміром за допомогою `shift()` під час споживання.

### `TimedMap<K, V>` — мапа з автоматичним завершенням терміну дії {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Конструктор має вигляд `new TimedMap(timeoutMs = 1000, callback?)`; після завершення
терміну дії ключ за замовчуванням видаляється — зверніть увагу, що передавання власного
`callback(key)` **замінює** стандартне видалення (викличте `map.delete(key)` у своєму
зворотному виклику, якщо видалення все одно потрібне). Також доступні `has`, `delete`,
`clear`, `size`, `forEach`, `entries` та `values`. Кожен запис має власний `setTimeout` —
немає ані спільного проходу збирача сміття, ані методу `.dispose()`. Передайте
`(callback, timeout)` для конкретного ключа в `set()`, щоб перевизначити значення за замовчуванням.

### `pLimit(n)` / `limitFunction(fn, opts)` — обмежувач паралельності {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

Повернута функція `PLimitFunction` також надає `activeCount`, `pendingCount`,
`concurrency`, `clearQueue()` та `map(items, fn)`. `limitFunction(fn, { concurrency })`
безпосередньо обгортає окрему асинхронну функцію.

### `Decimal` — десяткова арифметика без втрати точності {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Створюйте через статичні методи `Decimal.from(value, precision?)` /
`Decimal.zero()` (конструктор є приватним). Методи: `add`,
`subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` /
`divideBy(other)`, `abs`, `negate`, порівняння (`equals`, `gt`,
`gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`
та `toString` / `toNumber` / `toBigInt`.

Для грошей і валют. Ніколи не покладайтеся на `Number` у таких обчисленнях.

#### Окремі допоміжні функції {#the-standalone-helpers}

Модуль також експортує 33 функції з рядковим входом і рядковим виходом для обчислень
із фіксованою точністю. Наведено весь інтерфейс без скорочень, адже неповний
список грошових утиліт спонукає писати тридцять другу функцію вручну. Кожна з них
приймає завершальний аргумент `precision`, який за замовчуванням дорівнює
`DEFAULT_PRECISION` (12).

| Арифметика | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | обидва операнди є рядками |
| `multiplyDecimal(a, multiplier: number)` | масштабування на звичайне число |
| `multiplyDecimals(a, b: string)` | множення двох десяткових рядків |
| `divideDecimal(a, divisor: number)` | ділення на звичайне число; кидає виняток при 0 |
| `divideDecimals(a, b: string)` | ділення двох десяткових рядків |
| `sumDecimals(values: string[])` | підсумовування масиву |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Звертайте увагу на пару однина/множина.** `multiplyDecimal` приймає `number`;
`multiplyDecimals` приймає десятковий `string`. Те саме стосується `divideDecimal` /
`divideDecimals`. Різниця в одну літеру та інший другий аргумент — компілятор
виявить помилку, а `any` — ні.

| Порівняння | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Округлення та форматування | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | нормалізація до заданої точності |
| `parseDecimal(v: string \| number)` | приймає число на межі системи |

| Криптовалютні одиниці | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Валідація | |
| --- | --- |
| `isValidDecimal(v)` | лише перевірка формату |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | повертає `{ valid, error? }`; `allowZero` за замовчуванням `true`, `allowNegative` — `false` |

**Результати доповнюються нулями до заданої точності**, а не обрізаються:
`percentOf('100', '2.5')` повертає `'2.500000000000'`, а не `'2.5'`. Порівнюйте за
допомогою `compareDecimals` або `isZero`, а не через `===` із літералом, набраним вручну.

Виняток становлять конвертери одиниць — вони повертають результат із власною точністю
монети, тому `satoshisToBtc(100000000n)` дає `'1.00000000'` (8 знаків), а не 12.

У напрямку до атомарних одиниць вони навмисно повертають `bigint`: для великих сум
кількість сатоші та піконеро перевищує `Number.MAX_SAFE_INTEGER`, тож тип `number` там
стає тією самою пасткою з втратою точності, якої покликана уникнути бібліотека `Decimal`.

## Нативна ідентичність процесу {#native-process-identity}

Точка входу `@omnitron-dev/common/process-identity`, призначена лише для Node,
поєднує ідентифікатор завантаження хоста з нативним моментом створення процесу.
Перевірки володіння в Omnitron і відновлення публікації в Lumen використовують одну
й ту саму реалізацію. Безпечний для браузера корінь пакета не завантажує нативні
зонди процесів.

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

`readProcessLifetime(pid)` повертає `alive` із непрозорим ідентифікатором, `dead`,
коли нативне спостереження доводить відсутність PID, або `unknown`, коли не вдається
встановити жодного з цих станів. Порівняння повертають `same`, `different` або `unknown`.
Ніколи не трактуйте результат `unknown` як дозвіл на захоплення ресурсів іншого процесу.

Linux використовує UUID завантаження ядра та тіки запуску процесу. macOS використовує
UUID сеансу завантаження та нативний час створення процесу в UTC. Застарілі позначки
створення за локальним часом не можуть самі по собі довести заміну процесу лише через
зміну часової мітки. Ці зонди поки що не підтримують Windows. Той самий підшлях також
експортує допоміжні функції для завантаження хоста та macOS:
`readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`,
`isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` та
`formatDarwinProcessLifetime`. Політики, очищення та рішення щодо життєвого циклу
залишайте на боці викликача.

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

Найчастіше вам знадобиться `arrify` — для об'єднання аргументів
формату «один або кілька» в узгоджений масив.

## Використання в стеку {#use-across-the-stack}

- **Titan Netron** використовує `TimedMap` (кеші токенів і політик), `describeError`
  та `isAsyncGenerator`.
- **`@omnitron-dev/msgpack`** використовує `isBuffer` та `isPlainObject`.
- **`@omnitron-dev/eventemitter`**, **`@omnitron-dev/lumen`** та
  **Omnitron** використовують `pLimit` для обмеженої паралельності.
- **`@omnitron-dev/lumen-ast`**, **`@omnitron-dev/prism`** та **Omnitron**
  використовують `runExclusive` для серіалізованих асинхронних критичних секцій.
- **`@omnitron-dev/titan-notifications`** використовує `defer` та `delay`.
- **Omnitron** використовує `@omnitron-dev/common/process-identity` для перевірок
  ідентичності процесів на рівні ОС.

## Дивіться також {#see-also}

- [eventemitter](./eventemitter.md) — споріднена утиліта, патерни асинхронного випромінювання подій
- [cuid](./cuid.md) — генерація ідентифікаторів
- [msgpack](./msgpack.md) — формат передавання даних
