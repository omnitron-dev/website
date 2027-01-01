---
sidebar_position: 2
id: "ko/utilities/common"
slug: "/ko/docs/utilities/common"
title: "공통 유틸리티"
description: "타입 술어, 프로미스 헬퍼, 객체 도구 및 자료 구조를 제공합니다."
locale: "ko"
canonicalId: "utilities/common"
canonicalSha256: "eb8905af6dc7fc37"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

핵심 기능에 집중한 TypeScript 유틸리티 라이브러리입니다. 런타임 타입 술어(type predicate), 프로미스(promise) 수명 주기 헬퍼, 범위가 제한된 오류 포매팅, 직관적인 객체 도구 및 작고 고성능인 자료 구조를 제공합니다. Node.js, Bun, Deno에서 동작합니다.

`packages/common/src/` 기준으로 검증되었습니다.

## 모듈 {#modules}

| 모듈 | 제공 기능 |
| ---- | --------- |
| `predicates` | 50개 이상의 런타임 타입 술어(`isString`, `isPlainObject`, `isPromise` 등) + 플랫폼 플래그 |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`: `maxDepth = 5`, `maxErrors = 10`) — `AggregateError` 원인을 포함한 제한된 오류 포매팅(자격 증명 마스킹에는 `@omnitron-dev/titan/diagnostics`를 사용합니다) |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | 깊은 속성 / 경로 기반 / 술어 기반 속성 제외 |
| `entries` | 타입이 지정된 `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | O(1) 무제한 FIFO 큐 |
| `timed-map` | TTL 맵(자동 만료 엔트리) |
| `p-limit` | 프로미스 동시성 제한기(`pLimit`, `limitFunction`) |
| `decimal` | 무손실 십진수 연산 |

## 타입 술어 {#type-predicates}

`boolean`을 반환하는 50개 이상의 런타임 술어 헬퍼입니다(참고: `v0.4.45`에서는 `isBigInt`, `isAsyncGenerator`, `Array.isArray`만 TypeScript의 `is X` 타입 가드 좁히기를 선언하며, 나머지 술어는 일반 `boolean`을 반환합니다):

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

여기에 플랫폼 플래그(임포트 시 한 번 설정됨)도 함께 제공됩니다:

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## 프로미스 헬퍼 {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // Promise<void | undefined>
const result = await delay(500, 'hello');           // Promise<string> — strict overload when value is passed
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

`value` 없이 `delay(ms)`를 호출하면 TypeScript에서 `Promise<T | undefined>`로 리졸브되며, 명시적으로 `value`를 전달하면 엄격한 `Promise<T>` 오버로드가 선택됩니다.

### `defer()` — 외부 제어 프로미스 {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

한 콜백이 프로미스를 완료(settle)하고 애플리케이션의 다른 부분이 해당 프로미스를 `await`해야 할 때 `defer<T>()`를 사용합니다. 반환된 핸들은 즉시 `promise`, `resolve`, `reject`를 제공합니다.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

프로미스를 감싸며, 제한 시간 내에 완료되지 않으면 `Error('Timeout of 5000ms exceeded')`로 거부(reject)합니다. 옵션은 `{ unref?, signal? }`이며, `signal`을 사용하면 외부 코드에서 조기에 중단할 수 있습니다(이 경우 `Error('Timeout aborted')`로 거부됩니다).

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

지수 백오프(`backoffBase * backoffExponent^(attempt-1)`), 선택적 시도별 `timeout`, 그리고 재시도를 트리거할 오류를 제한하는 `match`(문자열, RegExp 또는 오류 클래스)를 지원합니다. 숫자 하나만 전달하면 `max`를 설정하고 나머지는 기본값을 사용합니다. 시도가 성공하면 `report`는 재시도 `try` 블록 바깥에서 실행되므로, 커밋 이후 옵저버가 예외를 던지더라도 완료된 콜백을 다시 실행하지 않고 호출자에게 직접 전달됩니다.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

객체용 `Promise.all`로, 키를 그대로 유지합니다.

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

동일한 객체를 공유하는 호출은 도착 순서대로 실행되며, 서로 다른 객체는 독립적으로 유지됩니다. 이전 작업이 거부(reject)되더라도 다음 작업이 실행됩니다. 이는 Lumen과 Prism이 공유 Mermaid 엔진을 다루는 방식처럼 단일 JavaScript 런타임 내부에서 가변 라이브러리 인스턴스를 조율할 때 사용됩니다. 작업 내부에서 같은 객체에 대한 또 다른 배타적 호출을 `await`하지 마십시오. 이 큐는 재진입(reentrant)을 지원하지 않습니다. 또한 프로세스 간 잠금이나 트랜잭션 롤백을 제공하지 않습니다.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Node 스타일 콜백과 프로미스 간을 연결합니다.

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

## 객체 도구 {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
omit(deep, ['secret'], { deep: true });                 // recursive omission across nested objects
```

술어 함수는 `(key, value, object)`를 인자로 받습니다. 점으로 구분된 경로(dotted-path)를 제거하려면 세 번째 인자로 `{ path: true }` 플래그를 전달해야 하며, 이 플래그가 없으면 문자열을 정확한 키 이름으로 취급합니다.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

옵션은 `{ enumOnly = true, followProto = false, all = false }`입니다. 이 함수들은 일반 객체(자체/프로토타입 문자열 키)에서 동작하며, `Map`/`Set` 엔트리는 순회하지 **않습니다**.

## 자료 구조 {#data-structures}

### `ListBuffer<T>` — O(1) FIFO 큐 {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

단일 연결 리스트(singly-linked list)를 기반으로 하여 배열 재할당이 발생하지 않습니다. 이 큐는 **무제한(unbounded)** 큐이므로 용량 인자나 자동 축출(eviction)이 없으며, 소비할 때 `shift()`를 호출해 크기를 관리해야 합니다.

### `TimedMap<K, V>` — 자동 만료 맵 {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

생성자는 `new TimedMap(timeoutMs = 1000, callback?)`입니다. 만료 시 기본적으로 키가 삭제되지만, 사용자 지정 `callback(key)`를 제공하면 기본 삭제 동작을 **대체**한다는 점에 유의하십시오(여전히 삭제를 원한다면 콜백 내부에서 `map.delete(key)`를 호출해야 합니다). 또한 `has`, `delete`, `clear`, `size`, `forEach`, `entries`, `values`를 제공합니다. 각 엔트리는 고유한 `setTimeout`을 가지므로 공유 GC 스윕이나 `.dispose()`는 없습니다. 기본값을 재정의하려면 `set()`에 키별 `(callback, timeout)`을 전달합니다.

### `pLimit(n)` / `limitFunction(fn, opts)` — 동시성 제한기 {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

반환된 `PLimitFunction`은 `activeCount`, `pendingCount`, `concurrency`, `clearQueue()`, `map(items, fn)`도 제공합니다. `limitFunction(fn, { concurrency })`는 단일 비동기 함수를 직접 감쌉니다.

### `Decimal` — 무손실 십진수 연산 {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

생성자가 private이므로 정적 메서드 `Decimal.from(value, precision?)` / `Decimal.zero()`를 통해 생성합니다. 제공되는 메서드는 `add`, `subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` / `divideBy(other)`, `abs`, `negate`, 비교 메서드(`equals`, `gt`, `gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`, 그리고 `toString` / `toNumber` / `toBigInt`입니다.

금액이나 통화 계산에 사용합니다. 이러한 용도에는 절대 `Number`를 신뢰하지 마십시오.

#### 독립형 헬퍼 함수 {#the-standalone-helpers}

이 모듈은 고정 정밀도 연산을 위해 문자열을 입력받아 문자열을 반환하는 33개의 함수도 내보냅니다. 일부만 추려 놓은 목록을 보면 서른두 번째 금액 헬퍼를 직접 손으로 작성하고 싶은 유혹이 생기기 때문에, 전체 API를 빠짐없이 나열합니다. 모든 함수는 마지막에 `DEFAULT_PRECISION`(12)을 기본값으로 하는 `precision` 인자를 받습니다.

| 산술 연산 | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | 두 피연산자 모두 문자열입니다 |
| `multiplyDecimal(a, multiplier: number)` | 일반 숫자로 배율 곱셈을 수행합니다 |
| `multiplyDecimals(a, b: string)` | 두 십진수 문자열을 곱합니다 |
| `divideDecimal(a, divisor: number)` | 일반 숫자로 나눕니다. 0이면 예외를 발생시킵니다 |
| `divideDecimals(a, b: string)` | 두 십진수 문자열을 나눕니다 |
| `sumDecimals(values: string[])` | 배열의 합계를 구합니다 |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**단수/복수 쌍에 주의하십시오.** `multiplyDecimal`은 `number`를 받고, `multiplyDecimals`는 십진수 `string`을 받습니다. `divideDecimal` / `divideDecimals`도 마찬가지입니다. 글자 하나 차이로 두 번째 인자 타입이 달라지므로 컴파일러는 잘못된 사용을 잡아내지만 `any`는 잡아내지 못합니다.

| 비교 | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| 반올림 및 포매팅 | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | 정밀도에 맞춰 정규화합니다 |
| `parseDecimal(v: string \| number)` | 경계에서 숫자를 입력으로 받습니다 |

| 암호화폐 단위 | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → 문자열 | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → 문자열 | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| 유효성 검사 | |
| --- | --- |
| `isValidDecimal(v)` | 형식만 검사합니다 |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | `{ valid, error? }`를 반환합니다. `allowZero`의 기본값은 true이고 `allowNegative`의 기본값은 false입니다 |

**결과는 잘리지 않고 정밀도에 맞춰 0으로 채워집니다.** 즉, `percentOf('100', '2.5')`는 `'2.5'`가 아니라 `'2.500000000000'`입니다. 직접 입력한 리터럴과 `===`로 비교하지 말고 `compareDecimals`나 `isZero`로 비교하십시오.

단위 변환기는 예외로, 각 코인 고유의 정밀도로 응답하므로 `satoshisToBtc(100000000n)`은 12자리가 아닌 `'1.00000000'`(소수점 이하 8자리)입니다.

원자 단위(atomic) 방향으로 변환할 때 의도적으로 `bigint`를 반환합니다. 사토시(satoshi)와 피코네로(piconero)는 큰 금액에서 `Number.MAX_SAFE_INTEGER`를 초과하므로, 이 경우 `number`를 사용하면 `Decimal`이 피하고자 하는 동일한 손실 함정에 빠지게 됩니다.

## 네이티브 프로세스 식별 {#native-process-identity}

Node 전용 `@omnitron-dev/common/process-identity` 진입점은 호스트 부팅 식별자와 네이티브 프로세스 생성 시점을 결합합니다. Omnitron 소유권 확인과 Lumen 게시 복구가 동일한 구현을 사용합니다. 브라우저 안전 루트(browser-safe root)는 네이티브 프로세스 프로브를 로드하지 않습니다.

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

`readProcessLifetime(pid)`는 불투명(opaque) 식별자와 함께 `alive`를 반환하거나, 네이티브 관찰로 PID 부재가 입증되면 `dead`를 반환하며, 둘 다 확정할 수 없을 때는 `unknown`을 반환합니다. 비교 결과는 `same`, `different` 또는 `unknown`을 반환합니다. 알 수 없음(`unknown`) 관찰 결과를 다른 프로세스의 리소스를 가져와도 된다는 허가로 해석해서는 절대 안 됩니다.

Linux는 커널 부팅 UUID와 프로세스 시작 틱(tick)을 사용합니다. macOS는 부팅 세션 UUID와 UTC 네이티브 프로세스 생성 시점을 사용합니다. 레거시 로컬 시간 기반 생성 시점은 타임스탬프 변경만으로는 프로세스 교체를 입증할 수 없습니다. 이러한 프로브는 아직 Windows를 지원하지 않습니다. 동일한 서브패스(subpath)는 호스트 부팅 및 macOS 헬퍼인 `readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`, `isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity`, `formatDarwinProcessLifetime`도 내보냅니다. 정책, 정리 및 수명 주기 결정은 호출자 측에 두십시오.

## 프리미티브 {#primitives}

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

`arrify`는 가장 자주 찾게 될 함수로, "단일 값 또는 다중 값" 인자를 일관된 배열로 합쳐 줍니다.

## 스택 전반에서의 활용 {#use-across-the-stack}

- Titan의 수명 주기 훅은 우아한 드레인(graceful drain)을 위해 `delay`를 사용합니다.
- Netron의 미들웨어는 일시적 오류 처리를 위해 `retry`를 사용합니다.
- Omnitron의 데몬은 토큰 캐시에 `TimedMap`을 사용합니다.
- `titan-cache`는 자체 LRU를 포함하지만 보조 구조에는 `TimedMap`을 사용합니다.
- `titan-events`는 요청/응답 패턴에 `defer`를 사용합니다.

## 함께 보기 {#see-also}

- [eventemitter](./eventemitter.md) — 형제 유틸리티, 비동기 이벤트 방출 패턴
- [cuid](./cuid.md) — ID 생성
- [msgpack](./msgpack.md) — 와이어 포맷
