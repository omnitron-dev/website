---
sidebar_position: 2
id: "ru/utilities/common"
slug: "/ru/docs/utilities/common"
title: "Общие утилиты (common)"
description: "Предикаты типов, вспомогательные функции для промисов, инструменты для работы с объектами и структуры данных."
locale: "ru"
canonicalId: "utilities/common"
canonicalSha256: "87e6209ea3dddf6a"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Компактная библиотека утилит на TypeScript. Предикаты типов с корректным
сужением типов, вспомогательные функции для управления жизненным циклом промисов,
ограниченное форматирование ошибок, эргономичные инструменты для работы с объектами
и небольшие высокопроизводительные структуры данных. Работает в Node.js,
Bun и Deno.

Проверено по исходному коду в `packages/common/src/`.

## Модули {#modules}

| Модуль | Состав API |
| ------ | ---------- |
| `predicates` | Более 50 предикатов типов (`isString`, `isPlainObject`, `isPromise`, …) + флаги платформы |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`) — ограниченное форматирование ошибок с редактированием учётных данных, включая причины `AggregateError` |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Глубокое удаление свойств, а также удаление по пути или предикату |
| `entries` | Типизированные функции `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Неограниченная очередь FIFO со сложностью O(1) |
| `timed-map` | `Map` с TTL (автоматически истекающие записи) |
| `p-limit` | Ограничитель параллелизма промисов |
| `decimal` | Десятичная арифметика без потери точности |

## Предикаты типов {#type-predicates}

Более 50 предикатов с корректными возвращаемыми типами вида `is X`, выполняющими сужение типа:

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

### `defer()` — внешне управляемый промис {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Используйте `defer<T>()`, когда один колбэк завершает промис, которого ожидает другая часть приложения. Возвращаемый объект сразу предоставляет `promise`, `resolve` и `reject`.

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
если он не завершится вовремя. Поддерживаются опции `{ unref?, signal? }` —
`signal` позволяет внешнему коду прервать ожидание досрочно (промис отклоняется
с ошибкой `Error('Timeout aborted')`).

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
необязательный `timeout` для каждой попытки и параметр `match`, ограничивающий
список ошибок, при которых выполняется повтор (строки, регулярные выражения или классы ошибок).
Передайте просто число, чтобы задать `max` со значениями по умолчанию для остальных параметров.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

`Promise.all` для объектов — сохраняет ключи.

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

Вызовы для одного и того же объекта выполняются в порядке поступления; вызовы для разных объектов
остаются независимыми. Следующая операция запускается даже в том случае, если предыдущая завершилась с ошибкой.
Это позволяет координировать изменяемые экземпляры библиотек внутри одной среды выполнения JavaScript —
например, так Lumen и Prism используют общий движок Mermaid. Не ожидайте внутри операции другой
эксклюзивный вызов для того же объекта: очередь не является реентерабельной. Функция не обеспечивает
ни межпроцессную блокировку, ни откат транзакций.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Мост между колбэками в стиле Node.js ↔ промисами.

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

const execAsync = promisify(exec);
const { stdout } = await execAsync('git log');
```

## Инструменты для работы с объектами {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
```

Предикат получает аргументы `(key, value, object)`. Для удаления по пути с точками
требуется третий аргумент с флагом `{ path: true }`; без него строка
трактуется как точное имя ключа.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Доступны опции `{ enumOnly = true, followProto = false, all = false }`.
Эти функции работают с обычными объектами (собственные и прототипные строковые ключи) — они
**не** перебирают элементы `Map`/`Set`.

## Структуры данных {#data-structures}

### `ListBuffer<T>` — очередь FIFO со сложностью O(1) {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

Построена на основе односвязного списка — без перевыделения памяти под массивы. Это
**неограниченная** очередь: у неё нет параметра вместимости и автоматического
вытеснения; управляйте размером, вызывая `shift()` по мере потребления элементов.

### `TimedMap<K, V>` — словарь с автоматическим истечением срока жизни {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Конструктор имеет вид `new TimedMap(timeoutMs?, callback?)`; по истечении времени
ключ удаляется (или вызывается `callback(key)`, если он передан). У каждой записи
собственный таймер `setTimeout` — общего фонового прохода сборки и метода `.dispose()` нет.
Передайте `(callback, timeout)` для конкретного ключа в метод `set()`, чтобы переопределить поведение по умолчанию.

### `pLimit(n)` — ограничитель параллелизма {#plimitn--concurrency-limiter}

```typescript
import { pLimit } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

### `Decimal` — десятичная арифметика без потери точности {#decimal--lossless-decimal-arithmetic}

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
`gte`, `lt`, `lte`, `compare`), округления `round`/`floor`/`ceil(decimalPlaces)`
и преобразования `toString` / `toNumber` / `toBigInt`.

Предназначен для денежных сумм и валют. Никогда не доверяйте типу `Number` в финансовых расчётах.

#### Автономные вспомогательные функции {#the-standalone-helpers}

Модуль также экспортирует 33 функции для вычислений с фиксированной точностью,
принимающие и возвращающие строки. Здесь приведён весь набор целиком, а не выборочные примеры,
поскольку неполный список денежных утилит провоцирует написать тридцать вторую
вручную. Каждая функция принимает необязательный последний аргумент `precision`, по умолчанию равный
`DEFAULT_PRECISION` (12).

| Арифметика | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | оба операнда — строки |
| `multiplyDecimal(a, multiplier: number)` | масштабирование на обычное число |
| `multiplyDecimals(a, b: string)` | перемножение двух десятичных строк |
| `divideDecimal(a, divisor: number)` | деление на обычное число; выбрасывает исключение при 0 |
| `divideDecimals(a, b: string)` | деление двух десятичных строк |
| `sumDecimals(values: string[])` | суммирование массива |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Обращайте внимание на единственное и множественное число в названиях.** `multiplyDecimal` принимает `number`, а
`multiplyDecimals` — десятичную строку `string`. То же самое касается `divideDecimal` /
`divideDecimals`. Отличие в одну букву и другой тип второго аргумента —
компилятор поймает перепутанный вызов, а вот `any` — нет.

| Сравнение | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Округление и форматирование | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | нормализует к заданной точности |
| `parseDecimal(v: string \| number)` | принимает число на границе системы |

| Криптовалютные единицы | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → строка | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → строка | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Валидация | |
| --- | --- |
| `isValidDecimal(v)` | только проверка формата |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | возвращает `{ valid, error? }`; по умолчанию `allowZero` равно `true`, `allowNegative` — `false` |

**Результаты дополняются нулями до заданной точности**, а не обрезаются: `percentOf('100', '2.5')`
вернёт `'2.500000000000'`, а не `'2.5'`. Сравнивайте значения с помощью `compareDecimals` или
`isZero`, никогда не используйте `===` со строковым литералом, набранным вручную.

Исключение составляют конвертеры единиц — они возвращают результат с собственной
точностью монеты, поэтому `satoshisToBtc(100000000n)` вернёт `'1.00000000'` (8 знаков после запятой), а не 12.

При переводе в атомарные единицы они намеренно возвращают `bigint`: для крупных сумм сатоши и пиконеро
превышают `Number.MAX_SAFE_INTEGER`, поэтому использование `number` здесь создало бы
ту самую ловушку с потерей точности, ради избежания которой и создан `Decimal`.

## Нативная идентификация процессов {#native-process-identity}

Доступная только в Node.js точка входа `@omnitron-dev/common/process-identity` объединяет идентификатор
загрузки хоста с нативным временем рождения процесса. Проверки владения в Omnitron и восстановление
публикаций в Lumen используют одну и ту же реализацию. Безопасный для браузера корневой экспорт не
загружает нативные проверки процессов.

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

`readProcessLifetime(pid)` возвращает `alive` с непрозрачным идентификатором, `dead`, когда
нативная проверка доказывает отсутствие PID, или `unknown`, если не удаётся достоверно установить
ни то, ни другое. Сравнения возвращают `same`, `different` или `unknown`. Никогда не трактуйте
статус `unknown` как разрешение забрать ресурсы другого процесса.

В Linux используются UUID загрузки ядра и тики запуска процесса. В macOS применяются UUID
сеанса загрузки и нативное время рождения процесса в UTC. Устаревшие метки времени рождения в локальном времени не могут доказать
подмену процесса только по изменившейся временной метке. Эти проверки пока не поддерживают
Windows. Этот же подпуть экспортирует вспомогательные функции для загрузки хоста и macOS:
`readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`,
`isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` и
`formatDarwinProcessLifetime`. Политику, очистку и решения о жизненном цикле оставляйте
на стороне вызывающего кода.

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

Чаще всего вам пригодится `arrify` — она приводит аргументы
формата «один или несколько» к единообразному массиву.

## Использование в стеке {#use-across-the-stack}

- В хуках жизненного цикла Titan используется `delay` для плавного завершения работы.
- В middleware Netron используется `retry` для обработки временных ошибок.
- В демоне Omnitron используется `TimedMap` для кеша токенов.
- `titan-cache` поставляется с собственным LRU, но использует `TimedMap` для
  вспомогательных структур.
- `titan-events` использует `defer` для паттерна «запрос/ответ».

## Смотрите также {#see-also}

- [eventemitter](./eventemitter.md) — родственная утилита, паттерны асинхронной генерации событий
- [cuid](./cuid.md) — генерация идентификаторов
- [msgpack](./msgpack.md) — бинарный формат передачи данных
