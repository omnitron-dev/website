---
sidebar_position: 2
id: "ko/utilities/common"
slug: "/ko/docs/utilities/common"
title: "공용 유틸리티 (common)"
description: "타입 서술어, 프로미스 헬퍼, 객체 도구 및 자료 구조를 제공합니다."
locale: "ko"
canonicalId: "utilities/common"
canonicalSha256: "94eb8cfbb20ba4de"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

핵심 기능에 집중한 TypeScript 유틸리티 라이브러리입니다. 런타임 타입 서술어, 프로미스 수명 주기 헬퍼, 범위가 제한된 오류 포맷팅, 인체공학적인 객체 도구, 그리고 작고 고성능인 자료 구조를 제공합니다. Node.js, Bun, Deno에서 모두 동작합니다.

`packages/common/src/`를 기준으로 검증되었습니다.

## 모듈 {#modules}

| 모듈 | 제공 기능 |
| ------ | ------- |
| `predicates` | 50개 이상의 런타임 타입 서술어(`isString`, `isPlainObject`, `isPromise` 등) 및 플랫폼 플래그 |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`: `maxDepth = 5`, `maxErrors = 10`) — `AggregateError` 원인을 포함한 범위 제한 오류 포맷팅(자격 증명 마스킹에는 `@omnitron-dev/titan/diagnostics` 사용) |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | 중첩(deep) / 경로 기반 / 서술어 기반 속성 제외 |
| `entries` | 타입이 지정된 `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | O(1) 무제한 FIFO 큐 |
| `timed-map` | TTL 맵(자동 만료 항목) |
| `p-limit` | 프로미스 동시성 제한기(`pLimit`, `limitFunction`) |
| `decimal` | 무손실 십진 연산 |

## 타입 서술어 {#type-predicates}

`boolean`을 반환하는 50개 이상의 런타임 서술어 헬퍼입니다(참고: `v0.4.51`에서는 `isBigInt`, `isAsyncGenerator`, `Array.isArray`만 TypeScript의 `is X` 타입 가드 내로잉을 선언하며, 나머지 서술어는 일반 `boolean`을 반환합니다):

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

이와 함께 플랫폼 플래그도 제공합니다(임포트 시 한 번 설정됨):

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

TypeScript에서 `value` 없이 `delay(ms)`를 호출하면 `Promise<T | undefined>`로 리졸브되며, 명시적인 `value`를 전달하면 엄격한 `Promise<T>` 오버로드가 선택됩니다.

### `defer()` — 외부에서 제어 가능한 프로미스 {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

애플리케이션의 한쪽에서 프로미스를 대기(await)하는 동안 다른 콜백에서 해당 프로미스를 완료(settle)해야 할 때 `defer<T>()`를 사용합니다. 반환된 핸들은 `promise`, `resolve`, `reject`를 즉시 제공합니다.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

프로미스를 감싸며, 제한 시간 내에 완료되지 않으면 `Error('Timeout of 5000ms exceeded')`로 거부(reject)합니다. 옵션은 `{ unref?, signal? }`이며, `signal`을 통해 외부 코드에서 조기에 중단할 수 있습니다(`Error('Timeout aborted')`로 거부됨).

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

지수 백오프(`backoffBase * backoffExponent^(attempt-1)`), 시도별 선택적 `timeout`, 그리고 재시도를 트리거할 오류를 제한하는 `match`(문자열, 정규표현식 또는 오류 클래스)를 지원합니다. 숫자만 단독으로 전달하면 `max`를 설정하고 나머지는 기본값을 사용합니다. 시도가 성공하면 `report`는 재시도의 `try` 블록 외부에서 실행되므로, 커밋 이후 옵저버가 예외를 던지더라도 완료된 콜백을 다시 실행하지 않고 호출자에게 직접 전파됩니다.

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

동일한 객체를 공유하는 호출은 도착 순서대로 실행되며, 서로 다른 객체는 독립적으로 유지됩니다. 이전 작업이 거부되더라도 다음 작업은 실행됩니다. 이는 Lumen과 Prism에서 공유 Mermaid 엔진을 다루는 것처럼 단일 JavaScript 런타임 내부의 가변 라이브러리 인스턴스를 조율할 때 사용됩니다. 작업 내부에서 동일한 객체에 대해 또 다른 배타적 호출을 대기(await)하지 마십시오. 이 큐는 재진입(reentrant)을 지원하지 않으며, 프로세스 간 잠금이나 트랜잭션 롤백도 제공하지 않습니다.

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

서술어 함수는 `(key, value, object)`를 인수로 받습니다. 점 표기법(dotted-path) 제거를 사용하려면 세 번째 인수로 `{ path: true }` 플래그를 전달해야 하며, 이 플래그가 없으면 문자열은 정확한 키 이름으로 취급됩니다.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

옵션은 `{ enumOnly = true, followProto = false, all = false }`입니다. 이 함수들은 일반 객체(자체/프로토타입 문자열 키)에서 동작하며, `Map`/`Set` 항목은 순회하지 **않습니다**.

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

단일 연결 리스트를 기반으로 하여 배열 재할당이 발생하지 않습니다. 이는 **무제한(unbounded)** 큐이므로 용량 제한 인수나 자동 축출 기능이 없으며, 소비할 때 `shift()`를 호출하여 크기를 조절해야 합니다.

### `TimedMap<K, V>` — 자동 만료 맵 {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

생성자는 `new TimedMap(timeoutMs = 1000, callback?)`입니다. 만료 시 기본적으로 키가 삭제되지만, 사용자 정의 `callback(key)`을 제공하면 기본 삭제 동작을 **대체**한다는 점에 유의하십시오(여전히 삭제를 원한다면 콜백 내부에서 `map.delete(key)`를 호출해야 합니다). 또한 `has`, `delete`, `clear`, `size`, `forEach`, `entries`, `values`를 제공합니다. 각 항목은 고유한 `setTimeout`을 가지며, 공유 GC 스윕이나 `.dispose()`는 없습니다. 기본 동작을 재정의하려면 `set()`에 키별 `(callback, timeout)`을 전달하십시오.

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

### `Decimal` — 무손실 십진 연산 {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

정적 메서드인 `Decimal.from(value, precision?)` / `Decimal.zero()`를 통해 생성합니다(생성자는 비공개입니다). 메서드에는 `add`, `subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` / `divideBy(other)`, `abs`, `negate`, 비교(`equals`, `gt`, `gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`, 그리고 `toString` / `toNumber` / `toBigInt`가 있습니다.

금액과 통화 계산용으로 사용하십시오. 이러한 용도에는 절대 `Number`를 신뢰하지 마십시오.

#### 독립 실행형 헬퍼 {#the-standalone-helpers}

이 모듈은 고정 소수점 연산을 위해 문자열 입력/문자열 출력을 수행하는 33개의 함수도 내보냅니다. 금액 헬퍼 목록이 불완전하면 서른두 번째 함수를 직접 손으로 작성하게 될 여지가 있으므로, 일부만 발췌하지 않고 전체 API를 나열합니다. 모든 함수는 마지막 인수로 기본값이 `DEFAULT_PRECISION`(12)인 `precision`을 받습니다.

| 산술 연산 | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | 두 피연산자 모두 문자열 |
| `multiplyDecimal(a, multiplier: number)` | 일반 숫자로 배율 조정 |
| `multiplyDecimals(a, b: string)` | 두 십진 문자열 곱하기 |
| `divideDecimal(a, divisor: number)` | 일반 숫자로 나누기, 0이면 예외 발생 |
| `divideDecimals(a, b: string)` | 두 십진 문자열 나누기 |
| `sumDecimals(values: string[])` | 배열 합계 |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**단수/복수 쌍에 주의하십시오.** `multiplyDecimal`은 `number`를 받고, `multiplyDecimals`는 십진 `string`을 받습니다. `divideDecimal` / `divideDecimals`도 마찬가지입니다. 글자 하나 차이에 두 번째 인수의 타입이 다르므로, 두 함수를 바꿔 쓰면 컴파일러가 잡아주지만 `any` 타입에서는 잡지 못합니다.

| 비교 연산 | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| 반올림 및 포맷팅 | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | 지정된 정밀도(`precision`)에 맞춰 정규화 |
| `parseDecimal(v: string \| number)` | 경계 지점에서 숫자 입력 허용 |

| 암호화폐 단위 | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| 유효성 검사 | |
| --- | --- |
| `isValidDecimal(v)` | 형식만 검사 |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | `{ valid, error? }` 반환, `allowZero` 기본값은 `true`, `allowNegative` 기본값은 `false` |

**결과는 잘리지 않고 정밀도에 맞춰 패딩됩니다.** `percentOf('100', '2.5')`는 `'2.5'`가 아니라 `'2.500000000000'`입니다. 직접 입력한 리터럴과 `===`로 비교하지 말고 `compareDecimals` 또는 `isZero`로 비교하십시오.

단위 변환기는 예외적으로 각 코인 고유의 정밀도로 결과를 반환하므로, `satoshisToBtc(100000000n)`은 12자리가 아니라 `'1.00000000'`(8자리)입니다.

원자 단위(atomic) 방향에서는 의도적으로 `bigint`를 반환합니다. 사토시(satoshi)와 피코네로(piconero)는 큰 금액에서 `Number.MAX_SAFE_INTEGER`를 초과하므로, 이 경우 `number`를 사용하면 `Decimal`이 피하고자 하는 바로 그 손실 함정에 빠지게 됩니다.

## 네이티브 프로세스 식별 {#native-process-identity}

Node 전용 `@omnitron-dev/common/process-identity` 진입점은 호스트 부팅 식별자와 네이티브 프로세스 생성 시점을 결합합니다. Omnitron 소유권 확인과 Lumen 발행 복구가 동일한 구현을 사용합니다. 브라우저 안전 루트 진입점은 네이티브 프로세스 프로브를 로드하지 않습니다.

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

`readProcessLifetime(pid)`는 불투명한 식별자와 함께 `alive`를 반환하거나, 네이티브 관측을 통해 PID 부재가 입증되면 `dead`를, 둘 다 확정할 수 없으면 `unknown`을 반환합니다. 비교 결과는 `same`, `different` 또는 `unknown`을 반환합니다. `unknown` 관측 결과를 다른 프로세스의 리소스를 회수할 수 있는 허용 신호로 해석하지 마십시오.

Linux는 커널 부팅 UUID와 프로세스 시작 틱을 사용합니다. macOS는 부팅 세션 UUID와 UTC 네이티브 프로세스 생성 시점을 사용합니다. 레거시 로컬 시간 기반 생성 시점은 변경된 타임스탬프만으로 프로세스 교체를 증명할 수 없습니다. 이러한 프로브는 아직 Windows를 지원하지 않습니다. 동일한 하위 경로에서는 호스트 부팅 및 macOS 헬퍼인 `readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`, `isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity`, `formatDarwinProcessLifetime`도 내보냅니다. 정책, 정리 및 수명 주기 결정은 호출자 측에서 관리하십시오.

## 기본 유틸리티 {#primitives}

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

"단일 값 또는 다수 값" 인수를 일관된 배열로 통합해 주는 `arrify`가 가장 자주 사용하게 될 함수입니다.

## 스택 전반에서의 활용 {#use-across-the-stack}

- **Titan Netron**은 `TimedMap`(토큰 및 정책 캐시), `describeError`, `isAsyncGenerator`를 사용합니다.
- **`@omnitron-dev/msgpack`**은 `isBuffer`와 `isPlainObject`를 사용합니다.
- **`@omnitron-dev/eventemitter`**, **`@omnitron-dev/lumen`**, **Omnitron**은 제한된 동시성을 위해 `pLimit`를 사용합니다.
- **`@omnitron-dev/lumen-ast`**, **`@omnitron-dev/prism`**, **Omnitron**은 직렬화된 비동기 임계 영역을 위해 `runExclusive`를 사용합니다.
- **`@omnitron-dev/titan-notifications`**는 `defer`와 `delay`를 사용합니다.
- **Omnitron**은 OS 수준의 프로세스 식별 확인을 위해 `@omnitron-dev/common/process-identity`를 사용합니다.

## 참고 {#see-also}

- [eventemitter](./eventemitter.md) — 형제 유틸리티, 비동기 이벤트 발행 패턴
- [cuid](./cuid.md) — ID 생성
- [msgpack](./msgpack.md) — 와이어 포맷
