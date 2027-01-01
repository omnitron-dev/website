---
sidebar_position: 2
id: "ru/utilities/common"
slug: "/ru/docs/utilities/common"
title: "Общие утилиты"
description: "Предикаты типов, вспомогательные функции для промисов, инструменты работы с объектами, структуры данных."
locale: "ru"
canonicalId: "utilities/common"
canonicalSha256: "4cda46cd771f263d"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Сфокусированная библиотека утилит на TypeScript. Предикаты типов времени выполнения,
вспомогательные функции для жизненного цикла промисов, ограниченное форматирование ошибок,
эргономичные инструменты для работы с объектами и компактные высокопроизводительные структуры данных.
Работает в Node.js, Bun и Deno.

Проверено по `packages/common/src/`.

## Модули {#modules}

| Модуль | Состав API |
| ------ | ---------- |
| `predicates` | Более 50 предикатов типов времени выполнения (`isString`, `isPlainObject`, `isPromise`, …) и флаги платформы |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`: `maxDepth = 5`, `maxErrors = 10`) — ограниченное форматирование ошибок, включая причины `AggregateError` (для маскирования учётных данных используйте `@omnitron-dev/titan/diagnostics`) |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Удаление свойств: глубокое, по пути или по предикату |
| `entries` | Типизированные `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Неограниченная очередь FIFO за O(1) |
| `timed-map` | TTL Map (записи с автоматическим истечением срока жизни) |
| `p-limit` | Ограничитель параллельного выполнения промисов (`pLimit`, `limitFunction`) |
| `decimal` | Десятичная арифметика без потери точности |

## Предикаты типов {#type-predicates}

Более 50 вспомогательных предикатов времени выполнения, возвращающих `boolean` (обратите внимание:
только `isBigInt`, `isAsyncGenerator` и `Array.isArray` объявляют сужение типа `is X` в TypeScript
в версии `v0.4.46`; остальные предикаты возвращают обычный `boolean`):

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

Плюс флаги платформы (устанавливаются один раз при импорте):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Вспомогательные функции для промисов {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // Promise<void | undefined>
const result = await delay(500, 'hello');           // Promise<string> — strict overload when value is passed
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

Вызов `delay(ms)` без аргумента `value` разрешается в TypeScript как `Promise<T | undefined>`;
передача явного значения `value` выбирает строгую перегрузку `Promise<T>`.

### `defer()` — внешне управляемый промис {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Используйте `defer<T>()`, когда один колбэк завершает промис, который ожидает другая часть приложения. Дескриптор сразу предоставляет `promise`, `resolve` и `reject`.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Оборачивает промис и отклоняется с ошибкой `Error('Timeout of 5000ms exceeded')`,
если промис не завершился вовремя. Опции: `{ unref?, signal? }` —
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
опциональный `timeout` на каждую попытку и `match` для ограничения того, какие
ошибки запускают повторную попытку (строки, регулярные выражения или классы ошибок). Передайте
просто число, чтобы задать `max` со значениями по умолчанию для остальных параметров. При успешной попытке
`report` выполняется вне блока `try` цикла повторов, поэтому исключение наблюдателя после фиксации результата
передаётся напрямую вызывающему коду без повторного запуска завершённого колбэка.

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

Вызовы для одного и того же объекта выполняются в порядке поступления; разные объекты остаются
независимыми. Следующая операция выполняется даже в том случае, если предыдущая отклонилась. Это
координирует изменяемые экземпляры библиотек внутри одной среды выполнения JavaScript — так же, как
Lumen и Prism используют это для общего движка Mermaid. Не ожидайте с помощью `await` другой
эксклюзивный вызов для того же объекта изнутри его операции: очередь не является реентерабельной.
Механизм не обеспечивает ни межпроцессную блокировку, ни откат транзакций.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Связующее звено между колбэками в стиле Node и промисами (`колбэки ↔ промисы`).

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

## Инструменты работы с объектами {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
omit(deep, ['secret'], { deep: true });                 // recursive omission across nested objects
```

Предикат принимает `(key, value, object)`. Удаление по путям с разделителем-точкой
требует флага `{ path: true }` в третьем аргументе; без него строка
воспринимается как точное имя ключа.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Опции: `{ enumOnly = true, followProto = false, all = false }`.
Эти функции работают с обычными объектами (собственные и прототипные строковые ключи) — они
**не** перебирают записи `Map`/`Set`.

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

Основана на односвязном списке — без перевыделения памяти под массив. Это
**неограниченная** очередь: у неё нет параметра вместимости и нет автоматического
вытеснения элементов; контролируйте её размер, вызывая `shift()` по мере обработки.

### `TimedMap<K, V>` — Map с автоистечением срока жизни {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Конструктор: `new TimedMap(timeoutMs = 1000, callback?)`; по истечении срока
ключ по умолчанию удаляется — учтите, что передача собственного `callback(key)`
**заменяет** удаление по умолчанию (вызовите `map.delete(key)` внутри вашего колбэка, если
удаление по-прежнему нужно). Также доступны `has`, `delete`, `clear`, `size`,
`forEach`, `entries` и `values`. У каждой записи
собственный `setTimeout` — общего фонового прохода сборки нет, как и метода `.dispose()`.
Передайте в `set()` индивидуальные `(callback, timeout)`, чтобы переопределить поведение по умолчанию.

### `pLimit(n)` / `limitFunction(fn, opts)` — ограничитель параллелизма {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

Возвращаемая функция `PLimitFunction` также предоставляет `activeCount`, `pendingCount`,
`concurrency`, `clearQueue()` и `map(items, fn)`. `limitFunction(fn, { concurrency })`
оборачивает напрямую одну асинхронную функцию.

### `Decimal` — десятичная арифметика без потери точности {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Создаётся через статические методы `Decimal.from(value, precision?)` /
`Decimal.zero()` (конструктор является приватным). Методы: `add`,
`subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` /
`divideBy(other)`, `abs`, `negate`, сравнения (`equals`, `gt`,
`gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`
и `toString` / `toNumber` / `toBigInt`.

Предназначено для денег и валют. Никогда не полагайтесь для этого на `Number`.

#### Отдельные вспомогательные функции {#the-standalone-helpers}

Модуль также экспортирует 33 функции со строками на входе и на выходе для вычислений
фиксированной точности. Здесь приведён весь набор, а не выборочный список, потому что
неполный перечень денежных хелперов — это повод написать тридцать вторую функцию
вручную. Каждая из них принимает завершающий аргумент `precision`, который по умолчанию равен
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

**Следите за парой «единственное / множественное число».** `multiplyDecimal` принимает `number`;
`multiplyDecimals` принимает десятичную строку `string`. То же самое для `divideDecimal` /
`divideDecimals`. Разница в одну букву и разный тип второго аргумента —
компилятор отловит путаницу, а `any` нет.

| Сравнение | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Округление и форматирование | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | нормализация до заданной точности |
| `parseDecimal(v: string \| number)` | принимает число на границе ввода |

| Криптоединицы | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Валидация | |
| --- | --- |
| `isValidDecimal(v)` | только проверка формата |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | возвращает `{ valid, error? }`; `allowZero` по умолчанию true, `allowNegative` — false |

**Результаты дополняются нулями до заданной точности**, а не обрезаются: `percentOf('100', '2.5')`
вернёт `'2.500000000000'`, а не `'2.5'`. Сравнивайте с помощью `compareDecimals` или
`isZero`, никогда не используйте `===` с литералом, набранным вручную.

Исключением являются конвертеры единиц — они отвечают в собственной точности своей монеты,
поэтому `satoshisToBtc(100000000n)` вернёт `'1.00000000'` (8 знаков), а не 12.

В сторону атомарных единиц они намеренно возвращают `bigint`: сатоши и пиконеро
превышают `Number.MAX_SAFE_INTEGER` при крупных суммах, поэтому `number` здесь — та же
ловушка с потерей точности, для защиты от которой создан `Decimal`.

## Нативная идентификация процессов {#native-process-identity}

Точка входа `@omnitron-dev/common/process-identity`, доступная только в Node, объединяет
идентификатор загрузки хоста с нативным временем рождения процесса. Проверки владения в Omnitron
и восстановление публикаций в Lumen используют одну и ту же реализацию. Безопасная для браузера
корневая точка входа не загружает нативные пробы процессов.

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
нативное наблюдение доказывает отсутствие PID, или `unknown`, когда не удаётся установить ни то, ни другое.
Сравнения возвращают `same`, `different` или `unknown`. Никогда не трактуйте результат
`unknown` как разрешение занять ресурсы другого процесса.

Linux использует UUID загрузки ядра и тики запуска процесса. macOS использует UUID сеанса
загрузки и нативное время рождения процесса в UTC. Устаревшие локальные метки времени рождения не могут
доказать подмену процесса только по изменённой временной метке. Эти пробы пока ещё
не поддерживают Windows. Тот же подпуть экспортирует вспомогательные функции для загрузки хоста и macOS:
`readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`,
`isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` и
`formatDarwinProcessLifetime`. Решения о политиках, очистке и жизненном цикле оставляйте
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

К `arrify` вы будете обращаться чаще всего — функция приводит аргументы формата
«одно значение или несколько» к единообразному массиву.

## Использование в стеке {#use-across-the-stack}

- Хуки жизненного цикла Titan используют `delay` для корректного завершения обработки.
- Middleware в Netron использует `retry` при временных ошибках.
- Демон Omnitron использует `TimedMap` для кэша токенов.
- `titan-cache` поставляется с собственным LRU, но использует `TimedMap` для
  вспомогательных структур.
- `titan-events` использует `defer` для паттерна «запрос/ответ».

## Смотрите также {#see-also}

- [eventemitter](./eventemitter.md) — родственная утилита, паттерны асинхронной генерации событий
- [cuid](./cuid.md) — генерация идентификаторов
- [msgpack](./msgpack.md) — сетевой формат сериализации
