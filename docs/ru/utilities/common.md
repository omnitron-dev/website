---
sidebar_position: 2
id: "ru/utilities/common"
slug: "/ru/docs/utilities/common"
title: "Общие утилиты"
description: "Предикаты типов, вспомогательные функции для промисов, инструменты для объектов, структуры данных."
locale: "ru"
canonicalId: "utilities/common"
canonicalSha256: "ad9e3c9c93a3d963"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Сфокусированная библиотека утилит для TypeScript. Предикаты типов с корректным
сужением типов, вспомогательные функции для жизненного цикла промисов, эргономичные
инструменты для работы с объектами и компактные высокопроизводительные структуры данных.
Работает в Node.js и Bun.

Проверено по `packages/common/src/`.

## Модули {#modules}

| Модуль | Состав API |
| ------ | ---------- |
| `predicates` | 50+ предикатов типов (`isString`, `isPlainObject`, `isPromise`, …) + флаги платформы |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `callbackify` |
| `omit` | Глубокое исключение свойств, исключение по пути или по предикату |
| `entries` | Типизированные `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Неограниченная очередь FIFO за O(1) |
| `timed-map` | Map с TTL (автоматическое истечение срока записей) |
| `p-limit` | Ограничитель параллельного выполнения промисов |
| `decimal` | Десятичная арифметика без потери точности |

## Предикаты типов {#type-predicates}

Более 50 предикатов с корректными возвращаемыми типами `is X`, выполняющими сужение типов:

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

А также флаги платформы (вычисляются один раз при импорте):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Вспомогательные функции для промисов {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // sleep 1s
const result = await delay(500, 'hello');           // sleep 500ms then resolve 'hello'
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

### `defer()` — промис с внешним управлением {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Используйте `defer<T>()`, когда один колбэк завершает промис, который ожидает другая часть приложения. Возвращаемый объект сразу предоставляет `promise`, `resolve` и `reject`.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Оборачивает промис и отклоняет его с ошибкой `Error('Timeout of 5000ms exceeded')`,
если он не завершился вовремя. Поддерживаются параметры `{ unref?, signal? }` —
`signal` позволяет внешнему коду прервать ожидание досрочно (отклоняется с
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

Экспоненциальная задержка (`backoffBase * backoffExponent^(attempt-1)`),
опциональный `timeout` на каждую попытку и параметр `match` для ограничения
списка ошибок, вызывающих повтор (строки, регулярные выражения `RegExp` или
классы ошибок). Передайте просто число, чтобы задать `max` со значениями по
умолчанию для остальных параметров.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

Аналог `Promise.all` для объектов — сохраняет ключи.

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

Вызовы, использующие один и тот же объект, выполняются в порядке поступления;
вызовы для разных объектов остаются независимыми. Следующая операция запускается
даже в том случае, если предыдущая отклонилась с ошибкой. Это позволяет
координировать изменяемые экземпляры библиотек в рамках одного JavaScript-рантайма —
так Lumen и Prism работают с общим движком Mermaid. Не используйте `await` для
другого эксклюзивного вызова того же объекта внутри его операции: очередь не
является реентерабельной. Функция не обеспечивает ни межпроцессную блокировку,
ни откат транзакций.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Связующее звено между колбэками в стиле Node.js ↔ промисами.

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

const execAsync = promisify(exec);
const { stdout } = await execAsync('git log');
```

## Инструменты для объектов {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
```

Предикат принимает аргументы `(key, value, object)`. Для удаления по путям
через точку требуется флаг `{ path: true }` в третьем аргументе; без него
строка воспринимается как точное имя ключа.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Параметры: `{ enumOnly = true, followProto = false, all = false }`.
Эти функции работают с обычными объектами (собственными строковыми ключами
и ключами прототипа) — они **не** перебирают записи `Map`/`Set`.

## Структуры данных {#data-structures}

### `ListBuffer<T>` — очередь FIFO за O(1) {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

Основана на односвязном списке — без перевыделения памяти под массивы.
Это **неограниченная** очередь: в ней нет параметра вместимости и
автоматического вытеснения; контролируйте её размер, вызывая `shift()`
по мере обработки элементов.

### `TimedMap<K, V>` — Map с автоматическим истечением срока {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Конструктор: `new TimedMap(timeoutMs?, callback?)`; по истечении срока
ключ удаляется (или вызывается `callback(key)`, если он задан). У каждой
записи собственный `setTimeout` — общего прохода сборки и метода `.dispose()`
нет. Чтобы переопределить поведение по умолчанию для конкретного ключа,
передайте `(callback, timeout)` в `set()`.

### `pLimit(n)` — ограничитель параллелизма {#plimitn--concurrency-limiter}

```typescript
import { pLimit } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

### `Decimal` — десятичная арифметика без потерь {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Создавайте экземпляры через статические методы `Decimal.from(value, precision?)` /
`Decimal.zero()` (конструктор приватный). Методы: `add`,
`subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` /
`divideBy(other)`, `abs`, `negate`, сравнения (`equals`, `gt`,
`gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`,
а также `toString` / `toNumber` / `toBigInt`.

Предназначен для работы с деньгами и валютами. Никогда не используйте для них `Number`.

#### Отдельные вспомогательные функции {#the-standalone-helpers}

Модуль также экспортирует 31 функцию с форматом «строка на входе — строка на выходе»
для вычислений с фиксированной точностью. Здесь приведён весь список целиком, а не
выборка, потому что неполный перечень функций для работы с деньгами провоцирует написать
тридцать вторую вручную. Каждая из них принимает завершающий аргумент `precision`,
который по умолчанию равен `DEFAULT_PRECISION` (12).

| Арифметика | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | оба операнда — строки |
| `multiplyDecimal(a, multiplier: number)` | масштабирование на обычное число |
| `multiplyDecimals(a, b: string)` | умножение двух десятичных строк |
| `divideDecimal(a, divisor: number)` | деление на обычное число; выбрасывает ошибку при делении на 0 |
| `divideDecimals(a, b: string)` | деление двух десятичных строк |
| `sumDecimals(values: string[])` | суммирование массива |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Обращайте внимание на единственное и множественное число в названиях.**
`multiplyDecimal` принимает `number`, а `multiplyDecimals` — десятичную строку
`string`. То же касается пары `divideDecimal` / `divideDecimals`. Отличие в одну
букву и разный тип второго аргумента — компилятор поймает подмену, а тип `any` — нет.

| Сравнение | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Округление и форматирование | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | нормализация к заданной точности |
| `parseDecimal(v: string \| number)` | принимает число на границе ввода |

| Криптовалютные единицы | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` → string | |
| `xmrToAtomic(xmr: string)` → `bigint` | |

| Валидация | |
| --- | --- |
| `isValidDecimal(v)` | только проверка формата |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | возвращает `{ valid, error? }`; `allowZero` по умолчанию `true`, `allowNegative` — `false` |

**Результаты дополняются нулями до заданной точности**, а не обрезаются:
`percentOf('100', '2.5')` вернёт `'2.500000000000'`, а не `'2.5'`.
Для сравнения используйте `compareDecimals` или `isZero`, а не оператор `===`
со строковым литералом, набранным вручную.

Исключение составляют конвертеры единиц — они возвращают результат с точностью
конкретной монеты, поэтому `satoshisToBtc(100000000n)` вернёт `'1.00000000'`
(8 знаков), а не 12.

При переводе в атомарные единицы они намеренно возвращают `bigint`: для больших
сумм количество сатоши и пиконеро превышает `Number.MAX_SAFE_INTEGER`, так что
`number` здесь стал бы той самой ловушкой с потерей точности, для защиты от
которой и создан `Decimal`.

## Нативная идентификация процессов {#native-process-identity}

Точка входа `@omnitron-dev/common/process-identity`, доступная только в Node.js,
объединяет идентификатор загрузки хоста с нативным временем создания процесса.
Проверки владения в Omnitron и восстановление публикаций в Lumen используют одну
и ту же реализацию. Безопасная для браузера корневая точка входа не загружает
нативные проверки процессов.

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

`readProcessLifetime(pid)` возвращает `alive` с непрозрачным идентификатором,
`dead`, когда нативное наблюдение доказывает отсутствие PID, или `unknown`, если
не удаётся установить ни то, ни другое. Сравнения возвращают `same`, `different`
или `unknown`. Никогда не трактуйте результат `unknown` как разрешение занять
ресурсы другого процесса.

В Linux используются UUID загрузки ядра и тики запуска процесса. В macOS — UUID
сеанса загрузки и нативное время создания процесса в UTC. Устаревшие метки
времени создания в локальном времени не позволяют доказать подмену процесса только
по изменению временной метки. Windows этими проверками пока не поддерживается.
Логику политик, очистки и управления жизненным циклом оставляйте на стороне
вызывающего кода.

## Примитивы {#primitives}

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

Чаще всего вам пригодится `arrify` — она объединяет аргументы формата
«один или несколько» в единообразный массив.

## Использование в стеке {#use-across-the-stack}

- Хуки жизненного цикла в Titan используют `delay` для плавного завершения работы.
- Промежуточное ПО Netron использует `retry` для обработки временных сбоев.
- Демон Omnitron использует `TimedMap` для кэша токенов.
- `titan-cache` поставляется с собственным LRU-кэшем, но использует `TimedMap`
  для вспомогательных структур.
- `titan-events` использует `defer` для паттерна запрос/ответ.

## Смотрите также {#see-also}

- [eventemitter](./eventemitter.md) — родственная утилита, паттерны асинхронной генерации событий
- [cuid](./cuid.md) — генерация идентификаторов
- [msgpack](./msgpack.md) — формат передачи данных
