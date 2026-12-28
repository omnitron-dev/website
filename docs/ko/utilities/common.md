---
sidebar_position: 2
id: "ko/utilities/common"
slug: "/ko/docs/utilities/common"
title: "공통 유틸리티 (common)"
description: "타입 서술어, 프로미스 헬퍼, 객체 도구 및 자료구조 라이브러리입니다."
locale: "ko"
canonicalId: "utilities/common"
canonicalSha256: "87e6209ea3dddf6a"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

핵심 기능에 집중한 TypeScript 유틸리티 라이브러리입니다. 적절한 타입 좁히기(narrowing)를 지원하는 타입 서술어, 프로미스 생명주기 헬퍼, 크기 제한이 적용된 오류 포맷팅, 사용하기 편리한 객체 도구, 그리고 작고 고성능인 자료구조를 제공합니다. Node.js, Bun, Deno에서 모두 동작합니다.

`packages/common/src/` 기준으로 검증되었습니다.

## 모듈 {#modules}

| 모듈 | 제공 기능 |
| ------ | ------- |
| `predicates` | 50개 이상의 타입 서술어(`isString`, `isPlainObject`, `isPromise` 등) 및 플랫폼 플래그 |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`) — `AggregateError` 원인을 포함하며 출력 길이를 제한하고 자격 증명을 마스킹하는 오류 포맷팅 |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | 중첩 객체 / 경로 기반 / 조건 함수 기반 속성 제외 |
| `entries` | 타입이 보장되는 `entries` / `keys` / `values` |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | O(1) 무제한 FIFO 큐 |
| `timed-map` | TTL Map(자동 만료 엔트리) |
| `p-limit` | 프로미스 동시성 제한기 |
| `decimal` | 무손실 10진수 산술 연산 |

## 타입 서술어 {#type-predicates}

적절한 `is X` 반환 타입으로 타입을 좁혀주는 50개 이상의 서술어를 제공합니다:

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

또한 모듈을 가져올 때 한 번 설정되는 플랫폼 플래그도 제공합니다:

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## 프로미스 헬퍼 {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // sleep 1s
const result = await delay(500, 'hello');           // sleep 500ms then resolve 'hello'
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

### `defer()` — 외부 제어 프로미스 {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

애플리케이션의 한 부분에서 대기(await)하는 프로미스를 다른 콜백에서 이행하거나 거부해야 할 때 `defer<T>()`를 사용합니다. 반환되는 핸들은 `promise`, `resolve`, `reject`를 즉시 제공합니다.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

프로미스를 감싸서 제한 시간 내에 완료되지 않으면 `Error('Timeout of 5000ms exceeded')`로 거부합니다. 옵션은 `{ unref?, signal? }`이며, `signal`을 통해 외부 코드에서 조기에 중단할 수 있습니다(이 경우 `Error('Timeout aborted')`로 거부됩니다).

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

지수 백오프(`backoffBase * backoffExponent^(attempt-1)`), 시도별 선택적 `timeout`, 그리고 재시도를 트리거할 오류를 제한하는 `match`(문자열, 정규표현식 또는 오류 클래스)를 지원합니다. 옵션 객체 대신 숫자만 전달하면 `max` 값을 설정하고 나머지는 기본값을 사용합니다.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

객체용 `Promise.all`로, 키 구조를 그대로 유지합니다.

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

같은 객체를 공유하는 호출은 도착 순서대로 실행되며, 서로 다른 객체는 독립적으로 실행됩니다. 이전 작업이 거부되더라도 다음 작업은 계속 실행됩니다. 이는 Lumen과 Prism이 공유 Mermaid 엔진에 사용하는 것처럼 단일 JavaScript 런타임 내에서 가변 라이브러리 인스턴스를 조율하기 위한 기능입니다. 작업 내부에서 동일한 객체에 대해 또 다른 배타적 호출을 `await`하지 마세요. 이 큐는 재진입(reentrant)을 지원하지 않습니다. 또한 프로세스 간 잠금이나 트랜잭션 롤백도 제공하지 않습니다.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Node 스타일 콜백과 프로미스 간을 변환합니다.

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

const execAsync = promisify(exec);
const { stdout } = await execAsync('git log');
```

## 객체 도구 {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
```

조건 함수(predicate)는 `(key, value, object)`를 인자로 받습니다. 점(.)으로 구분된 경로 기반 제거를 사용하려면 세 번째 인자로 `{ path: true }` 플래그를 전달해야 하며, 이 플래그가 없으면 문자열을 정확한 키 이름으로 취급합니다.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

옵션은 `{ enumOnly = true, followProto = false, all = false }`입니다. 이 함수들은 일반 객체(자체 및 프로토타입 문자열 키)에서 동작하며, `Map`이나 `Set`의 항목은 순회하지 **않습니다**.

## 자료구조 {#data-structures}

### `ListBuffer<T>` — O(1) FIFO 큐 {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

단일 연결 리스트를 기반으로 동작하므로 배열 재할당이 발생하지 않습니다. 이는 **무제한** 큐로, 용량 인자나 자동 제거 기능이 없으므로 소비할 때 `shift()`를 호출해 크기를 관리해야 합니다.

### `TimedMap<K, V>` — 자동 만료 맵 {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

생성자는 `new TimedMap(timeoutMs?, callback?)` 형태이며, 만료 시 키가 삭제되거나(또는 `callback(key)`이 제공된 경우 해당 콜백이 실행됨) 처리됩니다. 각 항목마다 개별 `setTimeout`을 사용하므로 공용 GC 스윕이나 `.dispose()` 메서드는 없습니다. 기본 설정을 재정의하려면 `set()`에 키별 `(callback, timeout)`을 전달하세요.

### `pLimit(n)` — 동시성 제한기 {#plimitn--concurrency-limiter}

```typescript
import { pLimit } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

### `Decimal` — 무손실 10진수 산술 연산 {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

정적 메서드인 `Decimal.from(value, precision?)` 또는 `Decimal.zero()`를 통해 생성합니다(생성자는 private입니다). 제공되는 메서드는 `add`, `subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` / `divideBy(other)`, `abs`, `negate`, 비교 메서드(`equals`, `gt`, `gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`, 그리고 `toString` / `toNumber` / `toBigInt`입니다.

금액 및 통화 계산을 위한 클래스입니다. 이러한 용도에 `Number` 타입을 절대 신뢰하지 마세요.

#### 독립 실행형 헬퍼 {#the-standalone-helpers}

이 모듈은 고정 정밀도 연산을 위해 문자열을 입력받아 문자열을 반환하는 33개의 함수도 내보냅니다. 금액 관련 헬퍼 목록이 불완전하면 결국 32번째 함수를 직접 손으로 작성하게 되기 때문에, 일부만 예시로 들지 않고 전체 API를 나열합니다. 모든 함수는 기본값이 `DEFAULT_PRECISION`(12)인 마지막 `precision` 인자를 받습니다.

| 산술 연산 | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | 두 피연산자 모두 문자열입니다 |
| `multiplyDecimal(a, multiplier: number)` | 일반 숫자로 배율을 적용합니다 |
| `multiplyDecimals(a, b: string)` | 두 10진수 문자열을 곱합니다 |
| `divideDecimal(a, divisor: number)` | 일반 숫자로 나눕니다(0으로 나누면 예외 발생) |
| `divideDecimals(a, b: string)` | 두 10진수 문자열을 나눕니다 |
| `sumDecimals(values: string[])` | 배열의 합계를 구합니다 |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**단수/복수 함수 쌍에 주의하세요.** `multiplyDecimal`은 `number`를 받고, `multiplyDecimals`는 10진수 `string`을 받습니다. `divideDecimal`과 `divideDecimals`도 마찬가지입니다. 철자 한 글자 차이로 두 번째 인자의 타입이 달라지므로, 잘못 혼용해도 컴파일러는 잡아내지만 `any` 타입에서는 놓칠 수 있습니다.

| 비교 연산 | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| 반올림 및 포맷팅 | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | 정밀도에 맞게 정규화합니다 |
| `parseDecimal(v: string \| number)` | 경계 지점에서 숫자를 입력으로 허용합니다 |

| 암호화폐 단위 | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| 유효성 검사 | |
| --- | --- |
| `isValidDecimal(v)` | 형식만 검사합니다 |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | `{ valid, error? }`를 반환합니다; `allowZero`의 기본값은 true, `allowNegative`의 기본값은 false입니다 |

**결과는 끝자리가 잘리지 않고 정밀도 자리수만큼 0으로 채워집니다.** 예를 들어 `percentOf('100', '2.5')`의 결과는 `'2.5'`가 아니라 `'2.500000000000'`입니다. 값을 비교할 때는 직접 입력한 리터럴과 `===`로 비교하지 말고 `compareDecimals` 또는 `isZero`를 사용하세요.

단위 변환 함수는 예외입니다. 해당 코인 고유의 정밀도로 반환하므로 `satoshisToBtc(100000000n)`은 소수점 12자리가 아닌 `'1.00000000'`(8자리)을 반환합니다.

원자 단위(atomic unit) 방향으로 변환할 때 의도적으로 `bigint`를 반환합니다. 사토시(satoshi)와 피코네로(piconero)는 큰 금액에서 `Number.MAX_SAFE_INTEGER`를 초과하므로, 여기에 `number`를 사용하면 `Decimal`이 해결하고자 하는 정밀도 손실 함정에 그대로 빠지게 됩니다.

## 네이티브 프로세스 식별 {#native-process-identity}

Node 전용 엔트리인 `@omnitron-dev/common/process-identity`는 호스트 부팅 식별자와 네이티브 프로세스 생성 시점을 결합합니다. Omnitron의 소유권 확인과 Lumen의 게시 복구 기능은 동일한 구현을 사용합니다. 브라우저 안전 루트 엔트리는 네이티브 프로세스 프로브를 로드하지 않습니다.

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

`readProcessLifetime(pid)`는 불투명(opaque) 식별자와 함께 `alive`를 반환하거나, 네이티브 관찰을 통해 해당 PID가 존재하지 않음이 증명되면 `dead`를 반환하며, 둘 다 확정할 수 없으면 `unknown`을 반환합니다. 비교 결과는 `same`, `different` 또는 `unknown`을 반환합니다. `unknown` 관찰 결과를 다른 프로세스의 리소스를 회수할 수 있는 권한으로 해석해서는 안 됩니다.

Linux에서는 커널 부팅 UUID와 프로세스 시작 틱(tick)을 사용합니다. macOS에서는 부팅 세션 UUID와 UTC 기준 네이티브 프로세스 생성 시각을 사용합니다. 레거시 로컬 시간 기반 생성 시각은 타임스탬프 변경만으로 프로세스가 교체되었음을 증명할 수 없습니다. 이러한 프로브는 아직 Windows를 지원하지 않습니다. 동일한 하위 경로에서는 호스트 부팅 및 macOS용 헬퍼인 `readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`, `isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity`, `formatDarwinProcessLifetime`도 함께 내보냅니다. 정책, 정리 및 생명주기 결정은 호출자 측에서 처리하도록 유지하세요.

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

가장 자주 사용하게 될 함수는 `arrify`로, 단일 값 또는 다중 값 인자를 일관된 배열로 통합해 줍니다.

## 스택 전반에서의 활용 {#use-across-the-stack}

- Titan의 생명주기 훅은 정상적인 드레인(graceful drain)을 위해 `delay`를 사용합니다.
- Netron의 미들웨어는 일시적인 오류 처리를 위해 `retry`를 사용합니다.
- Omnitron의 데몬은 토큰 캐시에 `TimedMap`을 사용합니다.
- `titan-cache`는 자체 LRU를 포함하지만 보조 구조에는 `TimedMap`을 사용합니다.
- `titan-events`는 요청/응답 패턴에 `defer`를 사용합니다.

## 참고 문서 {#see-also}

- [eventemitter](./eventemitter.md) — 형제 유틸리티, 비동기 이벤트 발행 패턴
- [cuid](./cuid.md) — ID 생성
- [msgpack](./msgpack.md) — 와이어 포맷
