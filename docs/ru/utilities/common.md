---
sidebar_position: 2
id: "ru/utilities/common"
slug: "/ru/docs/utilities/common"
title: "Общие утилиты"
description: "Предикаты типов, помощники для промисов, инструменты для объектов, структуры данных."
locale: "ru"
canonicalId: "utilities/common"
canonicalSha256: "94eb8cfbb20ba4de"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Специализированная библиотека утилит на TypeScript. Предикаты типов времени выполнения,
помощники для жизненного цикла промисов, ограниченное форматирование ошибок, эргономичные
инструменты для объектов и небольшие высокопроизводительные структуры данных. Работает в Node.js,
Bun и Deno.

Проверено по `packages/common/src/`.

## Модули {#modules}

| Модуль | Возможности |
| ------ | ----------- |
| `predicates` | Более 50 предикатов типов времени выполнения (`isString`, `isPlainObject`, `isPromise`, …) + флаги платформы |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`: `maxDepth = 5`, `maxErrors = 10`) — ограниченное форматирование ошибок, включая причины `AggregateError` (для редактирования учётных данных используйте `@omnitron-dev/titan/diagnostics`) |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Глубокое удаление свойств, а также удаление по пути или по предикату |
| `entries` | Типизированные `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Неограниченная очередь FIFO со сложностью O(1) |
| `timed-map` | `Map` с TTL (автоматически истекающие записи) |
| `p-limit` | Ограничитель параллельного выполнения промисов (`pLimit`, `limitFunction`) |
| `decimal` | Десятичная арифметика без потери точности |

## Предикаты типов {#type-predicates}

Более 50 вспомогательных предикатов времени выполнения, возвращающих `boolean` (обратите внимание: в `v0.4.51` только `isBigInt`,
`isAsyncGenerator` и `Array.isArray` объявляют сужение типа TypeScript через type-guard `is X`;
остальные предикаты возвращают обычный `boolean`):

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

А также флаги платформы (устанавливаются однократно при импорте):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Помощники для промисов {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // Promise<void | undefined>
const result = await delay(500, 'hello');           // Promise<string> — strict overload when value is passed
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

Вызов `delay(ms)` без `value` в TypeScript разрешается в тип `Promise<T | undefined>`;
передача явного `value` выбирает строгую перегрузку `Promise<T>`.

### `defer()` — промис с внешним управлением {#defer--externally-controlled-promise}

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

Оборачивает промис; отклоняется с ошибкой `Error('Timeout of 5000ms exceeded')`,
если промис не завершится вовремя. Доступны параметры `{ unref?, signal? }` —
`signal` позволяет внешнему коду досрочно прервать ожидание (промис отклоняется с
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
опциональный `timeout` на каждую попытку и `match` для ограничения перечня
ошибок, запускающих повторную попытку (строки, `RegExp` или классы ошибок). Передайте
простое число, чтобы задать `max` со значениями по умолчанию для остальных параметров. При успешной попытке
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
независимыми. Следующая операция запускается, даже если предыдущая завершилась с ошибкой. Это
координирует работу с изменяемыми экземплярами библиотек в рамках одной среды выполнения JavaScript — так
Lumen и Prism используют общий движок Mermaid. Не ожидайте (`await`) другой эксклюзивный вызов
для того же объекта внутри его операции: очередь не является реентерабельной. Функция
не обеспечивает ни межпроцессную блокировку, ни откат транзакций.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Мост между колбэками в стиле Node и промисами (колбэки ↔ промисы).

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

## Инструменты для объектов {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
omit(deep, ['secret'], { deep: true });                 // recursive omission across nested objects
```

Предикат получает `(key, value, object)`. Для удаления по пути с точками
требуется флаг `{ path: true }` в третьем аргументе; без него строка
рассматривается как точное имя ключа.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Параметры: `{ enumOnly = true, followProto = false, all = false }`.
Эти функции работают с обычными объектами (собственными/прототипными строковыми ключами) — они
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

Построена на односвязном списке — без перевыделения памяти массивов. Это
**неограниченная** очередь: аргумент вместимости и автоматическое
вытеснение отсутствуют; контролируйте размер, вызывая `shift()` по мере потребления.

### `TimedMap<K, V>` — отображение с автоматическим истечением срока {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Конструктор имеет вид `new TimedMap(timeoutMs = 1000, callback?)`; по истечении срока
ключ удаляется по умолчанию — учтите, что передача пользовательского `callback(key)`
**заменяет** удаление по умолчанию (вызовите `map.delete(key)` внутри вашего колбэка, если
удаление по-прежнему нужно). Также доступны `has`, `delete`, `clear`, `size`,
`forEach`, `entries` и `values`. Каждая запись использует
собственный `setTimeout` — общего обхода сборщика мусора и метода `.dispose()` нет.
Передайте `(callback, timeout)` для конкретного ключа в `set()`, чтобы переопределить настройки по умолчанию.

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
оборачивает одну асинхронную функцию напрямую.

### `Decimal` — десятичная арифметика без потери точности {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Создаётся через статические методы `Decimal.from(value, precision?)` /
`Decimal.zero()` (конструктор приватный). Методы: `add`,
`subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` /
`divideBy(other)`, `abs`, `negate`, сравнения (`equals`, `gt`,
`gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`,
а также `toString` / `toNumber` / `toBigInt`.

Для денег и валют. Никогда не доверяйте им `Number`.

#### Отдельные вспомогательные функции {#the-standalone-helpers}

Модуль также экспортирует 33 функции вида «строка на входе / строка на выходе» для вычислений
с фиксированной точностью. Здесь приведён весь их состав целиком, а не выборочно, поскольку
неполный перечень функций для работы с деньгами подталкивает написать тридцать вторую
вручную. Каждая из них принимает в конце аргумент `precision`, по умолчанию равный
`DEFAULT_PRECISION` (12).

| Арифметика | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | оба операнда — строки |
| `multiplyDecimal(a, multiplier: number)` | масштабирование на обычное число |
| `multiplyDecimals(a, b: string)` | умножение двух десятичных строк |
| `divideDecimal(a, divisor: number)` | деление на обычное число; выбрасывает ошибку при 0 |
| `divideDecimals(a, b: string)` | деление двух десятичных строк |
| `sumDecimals(values: string[])` | суммирование массива |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Обратите внимание на пару единственного и множественного числа.** `multiplyDecimal` принимает `number`;
`multiplyDecimals` принимает десятичную строку `string`. То же самое относится к `divideDecimal` /
`divideDecimals`. Разница в одну букву и разный тип второго аргумента — компилятор отловит перестановку, а `any` — нет.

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
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Валидация | |
| --- | --- |
| `isValidDecimal(v)` | проверка только формата |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | возвращает `{ valid, error? }`; `allowZero` по умолчанию true, `allowNegative` — false |

**Результаты дополняются нулями до заданной точности**, а не обрезаются: `percentOf('100', '2.5')`
даёт `'2.500000000000'`, а не `'2.5'`. Сравнивайте с помощью `compareDecimals` или
`isZero`, но никогда через `===` с литералом, набранным вручную.

Исключение составляют конвертеры единиц — они возвращают результат с точностью конкретной
монеты, поэтому `satoshisToBtc(100000000n)` даёт `'1.00000000'` (8 знаков), а не 12.

В направлении атомарных единиц они намеренно возвращают `bigint`: сатоши и пиконеро
для крупных сумм превышают `Number.MAX_SAFE_INTEGER`, поэтому `number` здесь создаёт
ту же ловушку потери точности, для защиты от которой и существует `Decimal`.

## Нативная идентификация процессов {#native-process-identity}

Точка входа `@omnitron-dev/common/process-identity`, предназначенная только для Node, объединяет идентификатор загрузки хоста
с нативным временем создания процесса. Проверки владения в Omnitron и восстановление публикаций в Lumen
используют одну и ту же реализацию. Безопасный для браузера корневой экспорт не
загружает нативные зонды процессов.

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
нативное наблюдение доказывает отсутствие PID, или `unknown`, когда не удаётся установить
ни то, ни другое. Сравнения возвращают `same`, `different` или `unknown`. Никогда не трактуйте
неизвестный результат наблюдения как разрешение занять ресурсы другого процесса.

Linux использует UUID загрузки ядра и тики старта процесса. macOS использует UUID сеанса
загрузки и нативное время создания процесса в UTC. Устаревшее время создания по локальному времени не может
доказать подмену процесса только по изменившейся метке времени. Эти зонды пока не
поддерживают Windows. Тот же подпуть также экспортирует вспомогательные функции загрузки хоста и macOS:
`readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`,
`isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` и
`formatDarwinProcessLifetime`. Принятие решений о политике, очистке и жизненном цикле оставляйте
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

`arrify` — функция, к которой вы будете обращаться чаще всего: она объединяет
аргументы формата «один или несколько» в единообразный массив.

## Использование в стеке {#use-across-the-stack}

- **Titan Netron** использует `TimedMap` (кэши токенов и политик), `describeError`
  и `isAsyncGenerator`.
- **`@omnitron-dev/msgpack`** использует `isBuffer` и `isPlainObject`.
- **`@omnitron-dev/eventemitter`**, **`@omnitron-dev/lumen`** и
  **Omnitron** используют `pLimit` для ограничения параллелизма.
- **`@omnitron-dev/lumen-ast`**, **`@omnitron-dev/prism`** и **Omnitron**
  используют `runExclusive` для сериализованных асинхронных критических секций.
- **`@omnitron-dev/titan-notifications`** использует `defer` и `delay`.
- **Omnitron** использует `@omnitron-dev/common/process-identity` для проверок
  идентичности процессов на уровне ОС.

## Смотрите также {#see-also}

- [eventemitter](./eventemitter.md) — родственная утилита, паттерны асинхронной генерации событий
- [cuid](./cuid.md) — генерация идентификаторов
- [msgpack](./msgpack.md) — бинарный формат передачи данных
