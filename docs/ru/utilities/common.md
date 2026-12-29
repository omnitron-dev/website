---
sidebar_position: 2
id: "ru/utilities/common"
slug: "/ru/docs/utilities/common"
title: "Общие утилиты"
description: "Предикаты типов, помощники для промисов, инструменты для объектов, структуры данных."
locale: "ru"
canonicalId: "utilities/common"
canonicalSha256: "a36640d98587398b"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Сфокусированная библиотека TypeScript-утилит: предикаты типов времени выполнения,
помощники для жизненного цикла промисов, ограниченное форматирование ошибок,
эргономичные инструменты для работы с объектами и компактные высокопроизводительные
структуры данных. Работает в Node.js, Bun и Deno.

Проверено по `packages/common/src/`.

## Модули {#modules}

| Модуль | Интерфейс |
| ------ | ------- |
| `predicates` | Более 50 предикатов типов времени выполнения (`isString`, `isPlainObject`, `isPromise`, …) + флаги платформы |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`: `maxDepth = 5`, `maxErrors = 10`) — ограниченное форматирование ошибок, включая причины `AggregateError` (для маскирования учётных данных используйте `@omnitron-dev/titan/diagnostics`) |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Глубокое исключение свойств, по пути или по предикату |
| `entries` | Типизированные `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Неограниченная FIFO-очередь за O(1) |
| `timed-map` | Map с TTL (автоматически истекающие записи) |
| `p-limit` | Ограничитель параллелизма промисов (`pLimit`, `limitFunction`) |
| `decimal` | Десятичная арифметика без потерь точности |

## Предикаты типов {#type-predicates}

Более 50 вспомогательных предикатов времени выполнения, возвращающих `boolean`
(обратите внимание: в `v0.4.43` только `isBigInt`, `isAsyncGenerator` и `Array.isArray`
объявляют сужение типа TypeScript через type guard `is X`; остальные предикаты
возвращают обычный `boolean`):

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

А также флаги платформы (устанавливаются один раз при импорте):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Помощники для промисов {#promise-helpers}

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

Используйте `defer<T>()`, когда один колбэк завершает промис, которого ожидает
другая часть приложения. Возвращаемый объект сразу предоставляет `promise`,
`resolve` и `reject`.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Оборачивает промис и отклоняет его с `Error('Timeout of 5000ms exceeded')`,
если он не завершился вовремя. Опции имеют вид `{ unref?, signal? }` —
`signal` позволяет внешнему коду прервать ожидание досрочно (промис отклоняется
с `Error('Timeout aborted')`).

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
опциональный `timeout` на каждую попытку и параметр `match`, ограничивающий,
какие ошибки запускают повтор (строки, `RegExp` или классы ошибок). Передайте
простое число, чтобы задать `max` со значениями по умолчанию для остальных
параметров.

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

Вызовы, разделяющие один и тот же объект, выполняются в порядке поступления;
разные объекты остаются независимыми. Следующая операция запускается, даже если
предыдущая завершилась с ошибкой. Это позволяет координировать изменяемые
экземпляры библиотек в рамках одного рантайма JavaScript, как это делают Lumen и
Prism для общего движка Mermaid. Не ожидайте (`await`) другой эксклюзивный вызов
для того же объекта изнутри его собственной операции: очередь не является
реентерабельной. Она не обеспечивает ни межпроцессную блокировку, ни откат
транзакций.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Связывают колбэки в стиле Node ↔ промисы.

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

Предикат получает `(key, value, object)`. Для удаления по точечному пути
требуется флаг `{ path: true }` в третьем аргументе; без него строка
воспринимается как точное имя ключа.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Опции имеют вид `{ enumOnly = true, followProto = false, all = false }`.
Эти функции работают с обычными объектами (собственные и прототипные строковые
ключи) — они **не** перебирают записи `Map` или `Set`.

## Структуры данных {#data-structures}

### `ListBuffer<T>` — FIFO-очередь за O(1) {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

Реализована на односвязном списке — без переаллокации массивов. Это
**неограниченная** очередь: у неё нет аргумента ёмкости и автоматического
вытеснения элементов; регулируйте размер, вызывая `shift()` по мере потребления.

### `TimedMap<K, V>` — словарь с автоматическим истечением срока действия {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Конструктор имеет вид `new TimedMap(timeoutMs = 1000, callback?)`; по истечении
срока ключ удаляется по умолчанию — учтите, что передача собственного
`callback(key)` **заменяет** удаление по умолчанию (вызовите `map.delete(key)`
внутри колбэка, если удаление всё ещё нужно). Также доступны `has`, `delete`,
`clear`, `size`, `forEach`, `entries` и `values`. Каждая запись имеет собственный
`setTimeout` — общего сборщика мусора по таймеру нет, как и метода `.dispose()`.
Чтобы переопределить поведение по умолчанию для конкретного ключа, передайте
`(callback, timeout)` в `set()`.

### `pLimit(n)` / `limitFunction(fn, opts)` — ограничитель параллелизма {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

Возвращаемая `PLimitFunction` также предоставляет `activeCount`, `pendingCount`,
`concurrency`, `clearQueue()` и `map(items, fn)`. `limitFunction(fn, { concurrency })`
напрямую оборачивает одну асинхронную функцию.

### `Decimal` — десятичная арифметика без потерь точности {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Создавайте экземпляры через статические методы `Decimal.from(value, precision?)` /
`Decimal.zero()` (конструктор приватный). Методы: `add`, `subtract`,
`multiply(n)` / `multiplyBy(other)`, `divide(n)` / `divideBy(other)`, `abs`,
`negate`, сравнения (`equals`, `gt`, `gte`, `lt`, `lte`, `compare`),
`round`/`floor`/`ceil(decimalPlaces)` и `toString` / `toNumber` / `toBigInt`.

Для денег и валют. Никогда не полагайтесь на `Number` в таких расчётах.

#### Отдельные вспомогательные функции {#the-standalone-helpers}

Модуль также экспортирует 33 функции с входом и выходом в виде строк для
вычислений с фиксированной точностью. Приведён весь набор целиком, а не выборка,
потому что неполный список помощников для работы с деньгами провоцирует написать
тридцать вторую функцию вручную. Каждая из них принимает завершающий аргумент
`precision`, по умолчанию равный `DEFAULT_PRECISION` (12).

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

**Обратите внимание на пару в единственном и множественном числе.**
`multiplyDecimal` принимает `number`, а `multiplyDecimals` — десятичную строку
`string`. То же самое относится к `divideDecimal` / `divideDecimals`. Разница в
одну букву и другой тип второго аргумента — компилятор поймает перестановку,
а `any` — нет.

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

| Криптовалютные единицы | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Валидация | |
| --- | --- |
| `isValidDecimal(v)` | только формат |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | возвращает `{ valid, error? }`; `allowZero` по умолчанию `true`, `allowNegative` — `false` |

**Результаты дополняются нулями до заданной точности**, а не обрезаются:
`percentOf('100', '2.5')` даёт `'2.500000000000'`, а не `'2.5'`. Сравнивайте
через `compareDecimals` или `isZero`, никогда не через `===` со строковым
литералом, набранным вручную.

Исключением являются конвертеры единиц — они возвращают результат с точностью
самой монеты, поэтому `satoshisToBtc(100000000n)` равно `'1.00000000'` (8 знаков),
а не 12.

В сторону атомарных единиц они намеренно возвращают `bigint`: для крупных сумм
количество сатоши и пиконеро превышает `Number.MAX_SAFE_INTEGER`, поэтому `number`
здесь стал бы той же ловушкой с потерей точности, ради избавления от которой и
создан `Decimal`.

## Нативная идентификация процессов {#native-process-identity}

Точка входа `@omnitron-dev/common/process-identity`, доступная только в Node,
объединяет идентификатор загрузки хоста с нативным временем рождения процесса.
Проверки владения в Omnitron и восстановление публикаций в Lumen используют
одну и ту же реализацию. Безопасный для браузера корневой модуль не загружает
нативные пробы процессов.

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
не удаётся достоверно установить ни то, ни другое. Сравнения возвращают `same`,
`different` или `unknown`. Никогда не трактуйте результат `unknown` как
разрешение забрать ресурсы другого процесса.

Linux использует UUID загрузки ядра и тики запуска процесса. macOS использует
UUID загрузочной сессии и нативное время рождения процесса в UTC. Устаревшие
метки рождения по локальному времени не позволяют доказать замену процесса
только по изменившейся временной метке. Эти пробы пока не поддерживают Windows.
Этот же подпуть экспортирует вспомогательные функции для загрузки хоста и macOS:
`readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`,
`isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` и
`formatDarwinProcessLifetime`. Решения о политике, очистке и жизненном цикле
оставляйте на стороне вызывающего кода.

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

К `arrify` вы будете обращаться чаще всего — эта функция приводит аргументы
вида «один или несколько» к единообразному массиву.

## Использование в стеке {#use-across-the-stack}

- Хуки жизненного цикла Titan используют `delay` для плавного завершения работы.
- Middleware в Netron используют `retry` для обработки временных ошибок.
- Демон Omnitron использует `TimedMap` для кеша токенов.
- `titan-cache` поставляется с собственным LRU, но использует `TimedMap` для
  вспомогательных структур.
- `titan-events` использует `defer` для паттерна «запрос/ответ».

## См. также {#see-also}

- [eventemitter](./eventemitter.md) — родственная утилита, паттерны асинхронной генерации событий
- [cuid](./cuid.md) — генерация идентификаторов
- [msgpack](./msgpack.md) — бинарный формат обмена
