---
sidebar_position: 2
id: "vi/utilities/common"
slug: "/vi/docs/utilities/common"
title: "Tiện ích dùng chung"
description: "Các hàm kiểm tra kiểu, trình trợ giúp Promise, công cụ đối tượng và cấu trúc dữ liệu."
locale: "vi"
canonicalId: "utilities/common"
canonicalSha256: "a36640d98587398b"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Một thư viện tiện ích TypeScript chuyên biệt. Cung cấp các hàm kiểm tra kiểu khi chạy, trình trợ giúp vòng đời promise, định dạng lỗi có giới hạn, các công cụ xử lý đối tượng tiện dụng và các cấu trúc dữ liệu nhỏ gọn hiệu năng cao. Hoạt động trong Node.js, Bun và Deno.

Đã được xác minh với `packages/common/src/`.

## Các mô-đun {#modules}

| Mô-đun | Giao diện API |
| ------ | ------- |
| `predicates` | Hơn 50 hàm kiểm tra kiểu khi chạy (`isString`, `isPlainObject`, `isPromise`, …) + cờ nền tảng |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`: `maxDepth = 5`, `maxErrors = 10`) — định dạng lỗi có giới hạn bao gồm các nguyên nhân `AggregateError` (để ẩn thông tin xác thực nhạy cảm, hãy dùng `@omnitron-dev/titan/diagnostics`) |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Loại bỏ thuộc tính theo chiều sâu / theo đường dẫn / theo hàm vị từ |
| `entries` | `entries` / `keys` / `values` có định kiểu |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Hàng đợi FIFO không giới hạn O(1) |
| `timed-map` | Map có TTL (tự động hết hạn phần tử) |
| `p-limit` | Bộ giới hạn mức độ đồng thời cho Promise (`pLimit`, `limitFunction`) |
| `decimal` | Số học thập phân không mất độ chính xác |

## Các hàm kiểm tra kiểu {#type-predicates}

Hơn 50 hàm vị từ khi chạy trả về `boolean` (lưu ý: chỉ `isBigInt`, `isAsyncGenerator` và `Array.isArray` khai báo thu hẹp type-guard `is X` trong TypeScript ở `v0.4.43`; các hàm vị từ còn lại trả về `boolean` thông thường):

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

Cùng với các cờ nền tảng (được thiết lập một lần khi import):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Các trình trợ giúp Promise {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // sleep 1s
const result = await delay(500, 'hello');           // sleep 500ms then resolve 'hello'
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

### `defer()` — promise được điều khiển từ bên ngoài {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Dùng `defer<T>()` khi một callback hoàn tất promise mà một phần khác của ứng dụng đang await. Handle trả về cung cấp ngay lập tức `promise`, `resolve` và `reject`.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Bao bọc một promise; reject với `Error('Timeout of 5000ms exceeded')` nếu nó không hoàn tất kịp thời gian. Các tùy chọn gồm `{ unref?, signal? }` — `signal` cho phép mã bên ngoài hủy sớm (reject với `Error('Timeout aborted')`).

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

Lùi thời gian theo hàm mũ (`backoffBase * backoffExponent^(attempt-1)`), hỗ trợ tùy chọn `timeout` cho từng lần thử và `match` để giới hạn những lỗi nào kích hoạt thử lại (chuỗi, RegExp hoặc lớp lỗi). Truyền một số thuần túy để đặt `max` cùng các giá trị mặc định cho phần còn lại.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

`Promise.all` dành cho đối tượng — giữ nguyên các khóa.

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

Các lời gọi dùng chung một đối tượng sẽ chạy theo thứ tự đến; các đối tượng khác nhau vẫn độc lập. Thao tác tiếp theo vẫn chạy ngay cả khi thao tác trước đó bị reject. Cơ chế này điều phối các thực thể thư viện có trạng thái thay đổi bên trong một JavaScript runtime duy nhất, như cách Lumen và Prism sử dụng cho một engine Mermaid dùng chung. Không await một lời gọi exclusive khác cho cùng đối tượng đó từ bên trong thao tác của nó: hàng đợi này không hỗ trợ tái nhập (non-reentrant). Nó cũng không cung cấp khóa liên tiến trình hay rollback giao dịch.

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Cầu nối giữa callback kiểu Node ↔ promise.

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

## Công cụ xử lý đối tượng {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
omit(deep, ['secret'], { deep: true });                 // recursive omission across nested objects
```

Hàm vị từ nhận `(key, value, object)`. Việc xóa theo đường dẫn phân cách bằng dấu chấm yêu cầu cờ ở tham số thứ ba `{ path: true }`; nếu không có cờ này, một chuỗi sẽ được coi là tên khóa chính xác.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Các tùy chọn gồm `{ enumOnly = true, followProto = false, all = false }`. Các hàm này thao tác trên đối tượng thuần túy (các khóa chuỗi riêng hoặc thuộc prototype) — chúng **không** duyệt các phần tử của `Map`/`Set`.

## Cấu trúc dữ liệu {#data-structures}

### `ListBuffer<T>` — hàng đợi FIFO O(1) {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

Được xây dựng trên danh sách liên kết đơn — không cấp phát lại mảng. Đây là hàng đợi **không giới hạn**: không có tham số dung lượng và không tự động loại bỏ phần tử; bạn kiểm soát kích thước bằng cách gọi `shift()` khi tiêu thụ.

### `TimedMap<K, V>` — map tự động hết hạn {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Hàm khởi tạo là `new TimedMap(timeoutMs = 1000, callback?)`; khi hết hạn, khóa sẽ bị xóa theo mặc định — lưu ý rằng việc cung cấp `callback(key)` tùy chỉnh sẽ **thay thế** hành vi xóa mặc định (hãy gọi `map.delete(key)` bên trong callback nếu bạn vẫn muốn xóa). Lớp cũng cung cấp `has`, `delete`, `clear`, `size`, `forEach`, `entries` và `values`. Mỗi phần tử có bộ đếm `setTimeout` riêng — không có lượt quét GC dùng chung và không có `.dispose()`. Truyền `(callback, timeout)` theo từng khóa vào `set()` để ghi đè mặc định.

### `pLimit(n)` / `limitFunction(fn, opts)` — bộ giới hạn đồng thời {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

`PLimitFunction` được trả về cũng cung cấp `activeCount`, `pendingCount`, `concurrency`, `clearQueue()` và `map(items, fn)`. `limitFunction(fn, { concurrency })` bọc trực tiếp một hàm bất đồng bộ đơn lẻ.

### `Decimal` — số học thập phân không mất độ chính xác {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Khởi tạo thông qua phương thức tĩnh `Decimal.from(value, precision?)` / `Decimal.zero()` (hàm khởi tạo ở chế độ private). Các phương thức gồm: `add`, `subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` / `divideBy(other)`, `abs`, `negate`, các phép so sánh (`equals`, `gt`, `gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)` và `toString` / `toNumber` / `toBigInt`.

Dành cho tiền tệ. Đừng bao giờ tin tưởng `Number` cho các phép tính đó.

#### Các hàm trợ giúp độc lập {#the-standalone-helpers}

Mô-đun này cũng xuất ra 33 hàm nhận chuỗi vào / trả chuỗi ra cho các phép toán có độ chính xác cố định. Toàn bộ giao diện được liệt kê đầy đủ thay vì chỉ lấy mẫu, bởi một danh sách hàm tiền tệ không đầy đủ sẽ dễ khiến bạn tự viết tay thêm hàm thứ ba mươi hai. Mọi hàm đều nhận tham số `precision` ở cuối với giá trị mặc định là `DEFAULT_PRECISION` (12).

| Số học | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | cả hai toán hạng đều là chuỗi |
| `multiplyDecimal(a, multiplier: number)` | nhân theo một số thông thường |
| `multiplyDecimals(a, b: string)` | nhân hai chuỗi thập phân |
| `divideDecimal(a, divisor: number)` | chia cho một số thông thường; ném lỗi khi chia cho 0 |
| `divideDecimals(a, b: string)` | chia hai chuỗi thập phân |
| `sumDecimals(values: string[])` | tính tổng một mảng |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Chú ý cặp tên số ít/số nhiều.** `multiplyDecimal` nhận `number`; `multiplyDecimals` nhận `string` thập phân. Tương tự với `divideDecimal` / `divideDecimals`. Chỉ khác nhau một chữ cái và kiểu của tham số thứ hai — trình biên dịch bắt được lỗi hoán đổi, còn `any` thì không.

| So sánh | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Làm tròn và định dạng | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | chuẩn hóa về đúng độ chính xác |
| `parseDecimal(v: string \| number)` | chấp nhận một số ở ranh giới đầu vào |

| Đơn vị tiền mã hóa | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Kiểm tra hợp lệ | |
| --- | --- |
| `isValidDecimal(v)` | chỉ kiểm tra định dạng |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | trả về `{ valid, error? }`; `allowZero` mặc định là true, `allowNegative` là false |

**Kết quả được đệm thêm chữ số cho đủ độ chính xác**, không cắt bớt: `percentOf('100', '2.5')` là `'2.500000000000'`, không phải `'2.5'`. Hãy so sánh bằng `compareDecimals` hoặc `isZero`, đừng bao giờ dùng `===` với một chuỗi hằng bạn tự gõ bằng tay.

Các hàm chuyển đổi đơn vị là ngoại lệ — chúng trả về theo độ chính xác riêng của đồng tiền đó, vì vậy `satoshisToBtc(100000000n)` là `'1.00000000'` (8 chữ số thập phân), không phải 12.

Chúng cố ý trả về `bigint` theo chiều đơn vị nguyên tử: satoshi và piconero vượt quá `Number.MAX_SAFE_INTEGER` với các khoản lớn, nên dùng `number` ở đó chính là cái bẫy mất độ chính xác mà `Decimal` sinh ra để tránh.

## Danh tính tiến trình gốc {#native-process-identity}

Điểm vào chỉ dành cho Node `@omnitron-dev/common/process-identity` kết hợp danh tính khởi động máy chủ (host boot identity) với thời điểm sinh của tiến trình gốc. Các bước kiểm tra quyền sở hữu của Omnitron và khôi phục xuất bản của Lumen dùng chung một cài đặt. Điểm vào gốc an toàn cho trình duyệt không nạp các đầu dò tiến trình gốc.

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

`readProcessLifetime(pid)` trả về `alive` kèm một danh tính mờ (opaque identity), `dead` khi quan sát gốc chứng minh được PID không tồn tại, hoặc `unknown` khi không thể xác lập cả hai. Phép so sánh trả về `same`, `different` hoặc `unknown`. Không bao giờ diễn giải một kết quả quan sát `unknown` là quyền chiếm đoạt tài nguyên của tiến trình khác.

Linux sử dụng boot UUID của kernel và số tick bắt đầu của tiến trình. macOS sử dụng boot session UUID và thời điểm sinh tiến trình gốc theo UTC. Các thời điểm sinh theo giờ địa phương kiểu cũ không thể chứng minh tiến trình đã bị thay thế chỉ dựa vào một dấu thời gian thay đổi. Các đầu dò này chưa hỗ trợ Windows. Cùng subpath đó cũng xuất ra các hàm trợ giúp cho host-boot và macOS: `readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`, `isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` và `formatDarwinProcessLifetime`. Hãy giữ các quyết định về chính sách, dọn dẹp và vòng đời ở phía mã gọi.

## Các hàm cơ bản {#primitives}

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

`arrify` là hàm bạn sẽ dùng nhiều nhất — gộp các tham số dạng "một hoặc nhiều" thành một mảng nhất quán.

## Sử dụng trên toàn ngăn xếp {#use-across-the-stack}

- Các hook vòng đời của Titan sử dụng `delay` để rút kết nối êm ái (graceful drain).
- Middleware của Netron sử dụng `retry` cho các lỗi tạm thời.
- Daemon của Omnitron sử dụng `TimedMap` cho bộ nhớ đệm token.
- `titan-cache` tự cung cấp LRU riêng nhưng sử dụng `TimedMap` cho các cấu trúc phụ trợ.
- `titan-events` sử dụng `defer` cho mẫu yêu cầu/phản hồi.

## Xem thêm {#see-also}

- [eventemitter](./eventemitter.md) — tiện ích đồng hành, các mẫu phát sự kiện bất đồng bộ
- [cuid](./cuid.md) — tạo ID
- [msgpack](./msgpack.md) — định dạng truyền tải
