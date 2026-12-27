---
sidebar_position: 2
id: "vi/utilities/common"
slug: "/vi/docs/utilities/common"
title: "Tiện ích common"
description: "Hàm kiểm tra kiểu, công cụ hỗ trợ promise, thao tác đối tượng và cấu trúc dữ liệu."
locale: "vi"
canonicalId: "utilities/common"
canonicalSha256: "ad9e3c9c93a3d963"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Một thư viện tiện ích TypeScript chuyên biệt. Bao gồm các hàm kiểm tra kiểu (type predicate) với khả năng thu hẹp kiểu (narrowing) chính xác, công cụ quản lý vòng đời promise, công cụ thao tác đối tượng tiện dụng và các cấu trúc dữ liệu nhỏ gọn, hiệu năng cao. Hoạt động trên cả Node.js và Bun.

Đã được kiểm chứng dựa trên `packages/common/src/`.

## Các mô-đun {#modules}

| Mô-đun | Giao diện API |
| ------ | ------- |
| `predicates` | Hơn 50 hàm kiểm tra kiểu (`isString`, `isPlainObject`, `isPromise`, …) + các cờ nền tảng |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `callbackify` |
| `omit` | Loại bỏ thuộc tính theo chiều sâu / đường dẫn / hàm vị từ |
| `entries` | `entries` / `keys` / `values` có định kiểu đầy đủ |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Hàng đợi FIFO không giới hạn kích thước O(1) |
| `timed-map` | Map có TTL (tự động hết hạn các mục) |
| `p-limit` | Bộ giới hạn mức độ đồng thời cho promise |
| `decimal` | Số học thập phân không mất độ chính xác |

## Hàm kiểm tra kiểu {#type-predicates}

Hơn 50 hàm kiểm tra kiểu với kiểu trả về `is X` chuẩn xác giúp thu hẹp kiểu dữ liệu:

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

Cùng với các cờ nền tảng (được thiết lập một lần khi import):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Công cụ hỗ trợ Promise {#promise-helpers}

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

Hãy sử dụng `defer<T>()` khi một callback cần hoàn tất (settle) một promise mà một phần khác của ứng dụng đang await. Đối tượng trả về cung cấp sẵn `promise`, `resolve` và `reject` ngay lập tức.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Bao bọc một promise; reject với `Error('Timeout of 5000ms exceeded')`
nếu nó không hoàn tất kịp thời gian. Các tùy chọn gồm `{ unref?, signal? }` —
`signal` cho phép mã bên ngoài hủy sớm (reject với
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

Hỗ trợ cơ chế backoff theo hàm mũ (`backoffBase * backoffExponent^(attempt-1)`),
tùy chọn `timeout` cho mỗi lần thử và `match` để giới hạn những lỗi nào
sẽ kích hoạt thử lại (chuỗi, RegExp hoặc các lớp lỗi). Truyền vào một
số đơn lẻ để đặt giá trị `max` và dùng mặc định cho các tùy chọn còn lại.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

Tương tự `Promise.all` nhưng dành cho đối tượng — giữ nguyên các khóa (key).

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

Các lời gọi dùng chung một đối tượng sẽ chạy theo thứ tự đến; các đối tượng khác nhau vẫn
độc lập với nhau. Thao tác tiếp theo vẫn chạy ngay cả khi thao tác trước đó bị reject. Cơ chế này
điều phối các thực thể thư viện có trạng thái thay đổi được (mutable) bên trong một runtime JavaScript, như cách
Lumen và Prism sử dụng cho một engine Mermaid dùng chung. Không await một lời gọi exclusive khác
trên cùng đối tượng đó từ bên trong thao tác đang chạy: hàng đợi này không hỗ trợ tái nhập (reentrant). Nó
không cung cấp cơ chế khóa liên tiến trình (inter-process locking) hay khôi phục giao dịch (transaction rollback).

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Cầu nối chuyển đổi giữa callback kiểu Node ↔ promise.

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

const execAsync = promisify(exec);
const { stdout } = await execAsync('git log');
```

## Công cụ thao tác đối tượng {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
```

Hàm vị từ (predicate) nhận vào `(key, value, object)`. Để xóa theo đường dẫn dạng dấu chấm (dotted-path)
cần truyền cờ ở đối số thứ ba `{ path: true }`; nếu không có cờ này, chuỗi sẽ
được hiểu là tên khóa chính xác.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Các tùy chọn gồm `{ enumOnly = true, followProto = false, all = false }`.
Các hàm này thao tác trên đối tượng thuần túy (các khóa chuỗi riêng/prototype) — chúng
**không** duyệt qua các phần tử của `Map`/`Set`.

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

Được xây dựng dựa trên danh sách liên kết đơn — không cần cấp phát lại mảng. Đây là một
hàng đợi **không giới hạn** (unbounded): không có tham số dung lượng tối đa và không có cơ chế
tự động loại bỏ phần tử; bạn kiểm soát kích thước bằng cách gọi `shift()` khi xử lý.

### `TimedMap<K, V>` — map tự động hết hạn {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Hàm khởi tạo là `new TimedMap(timeoutMs?, callback?)`; khi hết hạn,
khóa sẽ bị xóa (hoặc chạy `callback(key)` nếu được cung cấp). Mỗi mục đều có
`setTimeout` riêng — không có tác vụ dọn dẹp (GC sweep) dùng chung và không có `.dispose()`.
Truyền `(callback, timeout)` cho từng khóa vào `set()` để ghi đè giá trị mặc định.

### `pLimit(n)` — giới hạn mức độ đồng thời {#plimitn--concurrency-limiter}

```typescript
import { pLimit } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

### `Decimal` — số học thập phân không mất độ chính xác {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Khởi tạo thông qua phương thức tĩnh `Decimal.from(value, precision?)` /
`Decimal.zero()` (hàm khởi tạo là private). Các phương thức gồm: `add`,
`subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` /
`divideBy(other)`, `abs`, `negate`, các phép so sánh (`equals`, `gt`,
`gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`,
và `toString` / `toNumber` / `toBigInt`.

Dành cho tiền tệ / tài chính. Tuyệt đối không tin tưởng kiểu `Number` cho các tác vụ này.

#### Các hàm trợ giúp độc lập {#the-standalone-helpers}

Mô-đun này cũng xuất ra 31 hàm nhận chuỗi / trả về chuỗi để tính toán với độ chính xác cố định.
Đây là toàn bộ danh sách API được liệt kê đầy đủ thay vì chỉ nêu ví dụ, vì một
danh sách hàm xử lý tiền tệ không đầy đủ sẽ dễ dẫn đến việc tự viết thêm hàm thứ 32
bằng tay. Mọi hàm đều nhận thêm tham số `precision` ở cuối với mặc định là
`DEFAULT_PRECISION` (12).

| Phép tính số học | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | cả hai toán hạng đều là chuỗi |
| `multiplyDecimal(a, multiplier: number)` | nhân theo một số thông thường |
| `multiplyDecimals(a, b: string)` | nhân hai chuỗi thập phân |
| `divideDecimal(a, divisor: number)` | chia cho một số thông thường; ném lỗi nếu chia cho 0 |
| `divideDecimals(a, b: string)` | chia hai chuỗi thập phân |
| `sumDecimals(values: string[])` | tính tổng một mảng |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Lưu ý cặp hàm số ít / số nhiều.** `multiplyDecimal` nhận một `number`;
`multiplyDecimals` nhận một `string` thập phân. Tương tự đối với `divideDecimal` /
`divideDecimals`. Chỉ khác nhau một chữ cái và kiểu đối số thứ hai — trình biên dịch
sẽ phát hiện nếu bạn truyền nhầm, còn kiểu `any` thì không.

| Phép so sánh | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Làm tròn và định dạng | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | chuẩn hóa về đúng độ chính xác |
| `parseDecimal(v: string \| number)` | chấp nhận kiểu number ở ranh giới đầu vào |

| Đơn vị tiền mã hóa | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` → string | |
| `xmrToAtomic(xmr: string)` → `bigint` | |

| Kiểm tra hợp lệ | |
| --- | --- |
| `isValidDecimal(v)` | chỉ kiểm tra định dạng |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | trả về `{ valid, error? }`; `allowZero` mặc định là true, `allowNegative` mặc định là false |

**Kết quả được đệm đủ số chữ số theo độ chính xác**, không cắt bớt: `percentOf('100', '2.5')`
cho ra `'2.500000000000'`, không phải `'2.5'`. Hãy so sánh bằng `compareDecimals` hoặc
`isZero`, tuyệt đối không dùng `===` với một chuỗi ký tự viết tay.

Các hàm chuyển đổi đơn vị là ngoại lệ — chúng trả về theo độ chính xác riêng của đồng tiền đó,
vì vậy `satoshisToBtc(100000000n)` cho kết quả `'1.00000000'` (8 chữ số thập phân), không phải 12.

Chúng cố ý trả về kiểu `bigint` khi chuyển sang đơn vị nguyên tử (atomic): satoshi và piconero
có thể vượt quá `Number.MAX_SAFE_INTEGER` đối với các khoản tiền lớn, nên việc dùng `number` ở đây chính là
cái bẫy mất độ chính xác mà `Decimal` được tạo ra để tránh.

## Định danh tiến trình gốc {#native-process-identity}

Entry `@omnitron-dev/common/process-identity` (chỉ dành cho Node) kết hợp định danh khởi động của máy chủ (host boot identity)
với thời điểm sinh tiến trình gốc (native process birth). Các bước kiểm tra quyền sở hữu của Omnitron và khôi phục
xuất bản của Lumen sử dụng cùng một bản triển khai này. Entry gốc an toàn cho trình duyệt (browser-safe root) không
nạp các bộ thăm dò tiến trình gốc.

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

`readProcessLifetime(pid)` trả về `alive` kèm theo một định danh mờ (opaque identity), `dead` khi
quá trình quan sát gốc chứng minh được PID không còn tồn tại, hoặc `unknown` khi không thể xác định
chắc chắn một trong hai trường hợp. Phép so sánh trả về `same`, `different` hoặc `unknown`. Không bao giờ diễn giải một
kết quả quan sát `unknown` là sự cho phép chiếm lấy tài nguyên của tiến trình khác.

Linux sử dụng kernel boot UUID và số tick bắt đầu tiến trình. macOS sử dụng boot
session UUID và thời điểm sinh tiến trình gốc theo giờ UTC. Thời điểm sinh theo giờ địa phương kiểu cũ không thể chứng minh
một tiến trình đã bị thay thế chỉ dựa vào sự thay đổi dấu thời gian. Các bộ thăm dò này hiện chưa
hỗ trợ Windows. Hãy giữ các quyết định về chính sách, dọn dẹp và vòng đời ở phía mã gọi.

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

`arrify` là hàm bạn sẽ dùng nhiều nhất — gom
các đối số dạng "một hoặc nhiều phần tử" thành một mảng nhất quán.

## Sử dụng trên toàn bộ stack {#use-across-the-stack}

- Các hook vòng đời của Titan sử dụng `delay` để xả kết nối êm đẹp (graceful drain).
- Middleware của Netron sử dụng `retry` cho các lỗi tạm thời.
- Daemon của Omnitron sử dụng `TimedMap` cho bộ nhớ đệm token.
- `titan-cache` tự cài đặt bộ nhớ đệm LRU riêng nhưng dùng `TimedMap` cho
  các cấu trúc phụ trợ.
- `titan-events` sử dụng `defer` cho mẫu yêu cầu/phản hồi (request/response).

## Xem thêm {#see-also}

- [eventemitter](./eventemitter.md) — tiện ích cùng họ, các mẫu phát sự kiện bất đồng bộ
- [cuid](./cuid.md) — sinh ID
- [msgpack](./msgpack.md) — định dạng truyền tải dữ liệu nhị phân
