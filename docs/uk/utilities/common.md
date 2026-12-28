---
sidebar_position: 2
id: "uk/utilities/common"
slug: "/uk/docs/utilities/common"
title: "Спільні утиліти"
description: "Предикати типів, допоміжні функції для промісів, інструменти для об'єктів, структури даних."
locale: "uk"
canonicalId: "utilities/common"
canonicalSha256: "87e6209ea3dddf6a"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Сфокусована бібліотека утиліт для TypeScript. Предикати типів із коректним
звуженням, допоміжні функції для життєвого циклу промісів, обмежене форматування
помилок, ергономічні інструменти для роботи з об'єктами та компактні високопродуктивні
структури даних. Працює в Node.js, Bun і Deno.

Перевірено відповідно до `packages/common/src/`.

## Модулі {#modules}

| Модуль | Інтерфейс |
| ------ | ------- |
| `predicates` | Понад 50 предикатів типів (`isString`, `isPlainObject`, `isPromise`, …) + прапорці платформи |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`) — обмежене форматування помилок із приховуванням облікових даних, включно з причинами `AggregateError` |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Глибоке видалення властивостей, а також видалення за шляхом або предикатом |
| `entries` | Типізовані `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Необмежена FIFO-черга зі складністю O(1) |
| `timed-map` | Map із TTL (автоматичне видалення записів після завершення часу життя) |
| `p-limit` | Обмежувач паралельності для промісів |
| `decimal` | Десяткова арифметика без втрати точності |

## Предикати типів {#type-predicates}

Понад 50 предикатів із коректними типами повернення `is X`, що звужують тип:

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

Плюс прапорці платформи (встановлюються один раз під час імпорту):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Допоміжні функції для промісів {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // sleep 1s
const result = await delay(500, 'hello');           // sleep 500ms then resolve 'hello'
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

### `defer()` — проміс із зовнішнім керуванням {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Використовуйте `defer<T>()`, коли один колбек завершує проміс, на який очікує інша частина застосунку. Отриманий об'єкт одразу надає `promise`, `resolve` і `reject`.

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
якщо він не завершився вчасно. Параметри — `{ unref?, signal? }`:
`signal` дозволяє зовнішньому коду перервати очікування достроково (відхиляється з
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

Експоненційна затримка (`backoffBase * backoffExponent^(attempt-1)`),
опційний `timeout` на кожну спробу та `match` для обмеження того, які
помилки запускають повторну спробу (рядки, регулярні вирази `RegExp` або класи помилок). Передайте
звичайне число, щоб задати `max` зі значеннями за замовчуванням для решти параметрів.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

Аналог `Promise.all` для об'єктів — зберігає ключі.

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

Виклики, що стосуються одного й того самого об'єкта, виконуються в порядку надходження; різні об'єкти залишаються
незалежними. Наступна операція запускається навіть тоді, коли попередня відхиляється. Це
координує змінювані екземпляри бібліотек у межах одного середовища виконання JavaScript, як це використовують
Lumen і Prism для спільного рушія Mermaid. Не очікуйте через `await` інший ексклюзивний виклик
для того самого об'єкта зсередини його операції: черга не є реентерабельною. Вона
не забезпечує ані міжпроцесного блокування, ані відкоту транзакцій.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Міст між колбеками в стилі Node ↔ промісами.

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

const execAsync = promisify(exec);
const { stdout } = await execAsync('git log');
```

## Інструменти для об'єктів {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
```

Предикат отримує `(key, value, object)`. Видалення за крапковим шляхом
вимагає прапорця третім аргументом `{ path: true }`; без нього рядок
сприймається як точне ім'я ключа.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Параметри — `{ enumOnly = true, followProto = false, all = false }`.
Ці функції працюють зі звичайними об'єктами (власними або прототипними рядковими ключами) — вони
**не** перебирають елементи `Map`/`Set`.

## Структури даних {#data-structures}

### `ListBuffer<T>` — FIFO-черга зі складністю O(1) {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

Побудована на однозв'язному списку — без перерозподілу масивів. Це
**необмежена** черга: тут немає аргументу місткості та автоматичного
витіснення; керуйте її розміром, викликаючи `shift()` у міру споживання елементів.

### `TimedMap<K, V>` — Map з автоматичним завершенням терміну дії {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Конструктор має вигляд `new TimedMap(timeoutMs?, callback?)`; після завершення терміну дії
ключ видаляється (або виконується `callback(key)`, якщо його передано). Кожен запис має
власний `setTimeout` — тут немає спільного циклу збирання сміття і немає `.dispose()`.
Передайте `(callback, timeout)` для конкретного ключа у `set()`, щоб перевизначити значення за замовчуванням.

### `pLimit(n)` — обмежувач паралельності {#plimitn--concurrency-limiter}

```typescript
import { pLimit } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

### `Decimal` — десяткова арифметика без втрати точності {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Створюйте екземпляри через статичні методи `Decimal.from(value, precision?)` /
`Decimal.zero()` (конструктор є приватним). Методи: `add`,
`subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` /
`divideBy(other)`, `abs`, `negate`, порівняння (`equals`, `gt`,
`gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`,
а також `toString` / `toNumber` / `toBigInt`.

Призначено для грошей і валют. Ніколи не покладайтеся на `Number` у таких обчисленнях.

#### Окремі допоміжні функції {#the-standalone-helpers}

Модуль також експортує 33 функції формату «рядок на вході / рядок на виході» для обчислень
із фіксованою точністю. Це повний перелік інтерфейсу, наведений цілком, а не вибірково, оскільки
неповний список допоміжних функцій для грошей лише підштовхує до того, щоб написати тридцять другу функцію
вручну. Кожна з них приймає останній аргумент `precision`, що за замовчуванням дорівнює
`DEFAULT_PRECISION` (12).

| Арифметика | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | обидва операнди є рядками |
| `multiplyDecimal(a, multiplier: number)` | масштабування на звичайне число |
| `multiplyDecimals(a, b: string)` | множення двох десяткових рядків |
| `divideDecimal(a, divisor: number)` | ділення на звичайне число; викидає помилку при діленні на 0 |
| `divideDecimals(a, b: string)` | ділення двох десяткових рядків |
| `sumDecimals(values: string[])` | підсумовування масиву |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Звертайте увагу на пари в однині/множині.** `multiplyDecimal` приймає `number`;
`multiplyDecimals` приймає десятковий `string`. Те саме стосується `divideDecimal` /
`divideDecimals`. Різниця в одну літеру та інший тип другого аргументу —
компілятор виявить підміну, а `any` — ні.

| Порівняння | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Округлення та форматування | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | нормалізує до заданої точності |
| `parseDecimal(v: string \| number)` | приймає число на межі системи |

| Криптовалютні одиниці | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → рядок | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → рядок | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Валідація | |
| --- | --- |
| `isValidDecimal(v)` | лише перевірка формату |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | повертає `{ valid, error? }`; `allowZero` за замовчуванням true, `allowNegative` — false |

**Результати доповнюються нулями до потрібної точності**, а не обрізаються: `percentOf('100', '2.5')`
дає `'2.500000000000'`, а не `'2.5'`. Порівнюйте за допомогою `compareDecimals` або
`isZero`, і ніколи не використовуйте `===` із літералом, набраним вручну.

Конвертери одиниць є винятком — вони повертають результат із точністю відповідної монети,
тож `satoshisToBtc(100000000n)` дає `'1.00000000'` (8 знаків), а не 12.

У бік атомарних одиниць вони навмисно повертають `bigint`: сатоші та піконеро
перевищують `Number.MAX_SAFE_INTEGER` для великих сум, тож тип `number` тут є
тією самою пасткою втрати точності, для уникнення якої й створено `Decimal`.

## Нативна ідентичність процесу {#native-process-identity}

Точка входу `@omnitron-dev/common/process-identity`, доступна лише в Node, поєднує ідентифікатор
завантаження хоста з нативним моментом народження процесу. Перевірки володіння в Omnitron і
відновлення публікацій у Lumen використовують ту саму реалізацію. Безпечний для браузера корінь пакету
не завантажує нативні зонди процесів.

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

`readProcessLifetime(pid)` повертає `alive` із непрозорим ідентифікатором, `dead`, коли
нативне спостереження доводить відсутність PID, або `unknown`, коли не вдається встановити
жодне з двох. Порівняння повертають `same`, `different` або `unknown`. Ніколи не трактуйте
невідомий результат спостереження як дозвіл на захоплення ресурсів іншого процесу.

Linux використовує UUID завантаження ядра та тіки запуску процесу. macOS використовує UUID
сесії завантаження та нативний час народження процесу в UTC. Застарілі часи народження в локальному часі не можуть довести
заміну процесу лише за зміненою позначкою часу. Ці зонди ще не підтримують Windows.
Той самий підшлях також експортує допоміжні функції для завантаження хоста та macOS:
`readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`,
`isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` та
`formatDarwinProcessLifetime`. Залишайте рішення щодо політик, очищення та життєвого циклу на боці
коду, що викликає.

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

`arrify` — це функція, до якої ви звертатиметеся найчастіше: вона об'єднує
аргументи формату «один або багато» в узгоджений масив.

## Використання в стеку {#use-across-the-stack}

- Хуки життєвого циклу Titan використовують `delay` для коректного завершення роботи (graceful drain).
- Проміжне ПЗ Netron використовує `retry` для тимчасових помилок.
- Демон Omnitron використовує `TimedMap` для кешу токенів.
- `titan-cache` має власний LRU, але використовує `TimedMap` для
  допоміжних структур.
- `titan-events` використовує `defer` для шаблону запит/відповідь.

## Дивіться також {#see-also}

- [eventemitter](./eventemitter.md) — споріднена утиліта, патерни асинхронної емісії подій
- [cuid](./cuid.md) — генерація ідентифікаторів
- [msgpack](./msgpack.md) — мережевий формат серіалізації
