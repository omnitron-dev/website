---
sidebar_position: 2
id: "vi/utilities/common"
slug: "/vi/docs/utilities/common"
title: "Tiện ích chung"
description: "Các hàm kiểm tra kiểu (type predicate), trình hỗ trợ promise, công cụ xử lý đối tượng và cấu trúc dữ liệu."
locale: "vi"
canonicalId: "utilities/common"
canonicalSha256: "87e6209ea3dddf6a"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Một thư viện tiện ích TypeScript tập trung: các hàm kiểm tra kiểu (type predicate) với khả năng thu hẹp kiểu chuẩn xác, trình hỗ trợ vòng đời promise, định dạng lỗi có giới hạn kích thước, công cụ thao tác đối tượng tiện dụng và các cấu trúc dữ liệu nhỏ gọn hiệu năng cao. Hoạt động trên Node.js, Bun và Deno.

Đã được kiểm chứng dựa trên `packages/common/src/`.

## Các mô-đun {#modules}

| Mô-đun | Giao diện API |
| ------ | ------- |
| `predicates` | Hơn 50 hàm kiểm tra kiểu (`isString`, `isPlainObject`, `isPromise`, …) + cờ nền tảng |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`) — định dạng lỗi có giới hạn độ dài, ẩn thông tin nhạy cảm, bao gồm cả các nguyên nhân `AggregateError` |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Loại bỏ thuộc tính theo chiều sâu / theo đường dẫn / theo hàm điều kiện |
| `entries` | Các hàm `entries` / `keys` / `values` có kiểu dữ liệu chặt chẽ |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Hàng đợi FIFO không giới hạn kích thước với độ phức tạp O(1) |
| `timed-map` | Map có TTL (tự động hết hạn các phần tử) |
| `p-limit` | Bộ giới hạn số lượng promise chạy đồng thời |
| `decimal` | Số học thập phân không mất độ chính xác |

## Các hàm kiểm tra kiểu {#type-predicates}

Hơn 50 hàm kiểm tra kiểu với kiểu trả về `is X` chuẩn xác giúp thu hẹp kiểu (type narrowing):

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

Cùng các cờ nền tảng (được thiết lập một lần khi import):

```typescript
import { isWindows, linux, darwin, isNodejs } from '@omnitron-dev/common';

if (darwin && isNodejs) {
  // macOS + Node.js — both true / false constants
}
```

## Các trình hỗ trợ Promise {#promise-helpers}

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

Sử dụng `defer<T>()` khi một callback xử lý kết quả của một promise mà một phần khác của ứng dụng đang await. Đối tượng trả về cung cấp ngay lập tức `promise`, `resolve` và `reject`.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Bọc một promise; reject với `Error('Timeout of 5000ms exceeded')` nếu promise không hoàn tất kịp thời gian. Các tùy chọn gồm `{ unref?, signal? }` — `signal` cho phép mã bên ngoài hủy sớm (reject với `Error('Timeout aborted')`).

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

Hỗ trợ exponential backoff (`backoffBase * backoffExponent^(attempt-1)`), `timeout` tùy chọn cho từng lần thử và `match` để giới hạn những lỗi nào sẽ kích hoạt thử lại (chuỗi, RegExp hoặc lớp lỗi). Truyền một số đơn lẻ để đặt `max` với các giá trị mặc định cho phần còn lại.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

Tương tự `Promise.all` nhưng dành cho đối tượng — giữ nguyên các khóa.

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

Các lời gọi dùng chung một đối tượng sẽ chạy theo thứ tự đến; các đối tượng khác nhau vẫn độc lập với nhau. Thao tác tiếp theo vẫn chạy ngay cả khi thao tác trước đó bị reject. Cơ chế này điều phối các thực thể thư viện có trạng thái khả biến bên trong một JavaScript runtime duy nhất, như cách Lumen và Prism dùng cho engine Mermaid dùng chung. Không await một lời gọi exclusive khác cho cùng đối tượng đó từ bên trong chính thao tác của nó: hàng đợi không hỗ trợ tái nhập (non-reentrant). Hàm này không cung cấp khóa liên tiến trình (inter-process locking) hay hoàn tác giao dịch (transaction rollback).

### `promisify(fn)` / `callbackify(fn)` {#promisifyfn--callbackifyfn}

Chuyển đổi qua lại giữa callback kiểu Node ↔ promise.

```typescript
import { promisify } from '@omnitron-dev/common';
import { exec } from 'node:child_process';

const execAsync = promisify(exec);
const { stdout } = await execAsync('git log');
```

## Công cụ xử lý đối tượng {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
```

Hàm điều kiện (predicate) nhận vào `(key, value, object)`. Việc xóa theo đường dẫn dạng dấu chấm yêu cầu cờ ở tham số thứ ba là `{ path: true }`; nếu không có cờ này, chuỗi sẽ được coi là tên khóa chính xác.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Các tùy chọn gồm `{ enumOnly = true, followProto = false, all = false }`. Các hàm này thao tác trên đối tượng thuần (plain object — các khóa chuỗi thuộc đối tượng hoặc prototype) — chúng **không** duyệt qua các phần tử của `Map`/`Set`.

## Cấu trúc dữ liệu {#data-structures}

### `ListBuffer<T>` — Hàng đợi FIFO O(1) {#listbuffert--o1-fifo-queue}

```typescript
import { ListBuffer } from '@omnitron-dev/common';

const buffer = new ListBuffer<LogEntry>();
buffer.push(entry);                  // O(1) enqueue
const oldest = buffer.shift();       // O(1) dequeue (undefined when empty)
buffer.length;                        // current count (getter)
buffer.clear();                       // empty it
```

Được xây dựng trên danh sách liên kết đơn — không cấp phát lại mảng. Đây là hàng đợi **không giới hạn** (unbounded): không có tham số dung lượng tối đa và không tự động loại bỏ phần tử cũ; hãy kiểm soát kích thước bằng cách gọi `shift()` khi tiêu thụ dữ liệu.

### `TimedMap<K, V>` — Map tự động hết hạn {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Hàm khởi tạo là `new TimedMap(timeoutMs?, callback?)`; khi hết hạn, khóa sẽ bị xóa (hoặc `callback(key)` sẽ chạy nếu được cung cấp). Mỗi phần tử có `setTimeout` riêng — không có chu kỳ quét dọn chung (GC sweep) và không có `.dispose()`. Truyền `(callback, timeout)` riêng cho từng khóa vào `set()` để ghi đè giá trị mặc định.

### `pLimit(n)` — Bộ giới hạn đồng thời {#plimitn--concurrency-limiter}

```typescript
import { pLimit } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

### `Decimal` — Số học thập phân không mất độ chính xác {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Khởi tạo qua các phương thức tĩnh `Decimal.from(value, precision?)` / `Decimal.zero()` (hàm khởi tạo là private). Các phương thức: `add`, `subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` / `divideBy(other)`, `abs`, `negate`, các phép so sánh (`equals`, `gt`, `gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)` và `toString` / `toNumber` / `toBigInt`.

Dành cho tiền tệ. Đừng bao giờ tin tưởng `Number` cho các phép tính này.

#### Các hàm hỗ trợ độc lập {#the-standalone-helpers}

Mô-đun này cũng xuất ra 33 hàm nhận chuỗi / trả về chuỗi cho các phép toán độ chính xác cố định. Toàn bộ giao diện API đều được liệt kê đầy đủ thay vì chỉ lấy ví dụ, bởi một danh sách các hàm xử lý tiền tệ không đầy đủ rất dễ khiến lập trình viên tự viết tay một hàm thứ ba mươi hai. Mọi hàm đều nhận tham số cuối `precision` với giá trị mặc định là `DEFAULT_PRECISION` (12).

| Phép toán số học | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | cả hai toán hạng đều là chuỗi |
| `multiplyDecimal(a, multiplier: number)` | nhân với một số thông thường |
| `multiplyDecimals(a, b: string)` | nhân hai chuỗi thập phân |
| `divideDecimal(a, divisor: number)` | chia cho một số thông thường; ném lỗi nếu chia cho 0 |
| `divideDecimals(a, b: string)` | chia hai chuỗi thập phân |
| `sumDecimals(values: string[])` | tính tổng một mảng |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Lưu ý cặp hàm số ít/số nhiều.** `multiplyDecimal` nhận một `number`; `multiplyDecimals` nhận một `string` thập phân. Tương tự với `divideDecimal` / `divideDecimals`. Chỉ khác nhau một chữ cái và kiểu của tham số thứ hai — trình biên dịch sẽ bắt được nếu truyền nhầm, còn `any` thì không.

| So sánh | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Làm tròn và định dạng | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | chuẩn hóa về đúng độ chính xác quy định |
| `parseDecimal(v: string \| number)` | chấp nhận `number` tại ranh giới đầu vào |

| Đơn vị tiền mã hóa | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → string | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → string | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Kiểm tra hợp lệ | |
| --- | --- |
| `isValidDecimal(v)` | chỉ kiểm tra định dạng |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | trả về `{ valid, error? }`; `allowZero` mặc định là true, `allowNegative` mặc định là false |

**Kết quả được đệm đủ số chữ số theo độ chính xác**, không bị cắt gọn: `percentOf('100', '2.5')` cho ra `'2.500000000000'`, chứ không phải `'2.5'`. Hãy so sánh bằng `compareDecimals` hoặc `isZero`, đừng bao giờ dùng `===` với một chuỗi viết tay.

Các hàm chuyển đổi đơn vị là ngoại lệ — chúng trả về theo độ chính xác riêng của đồng tiền đó, nên `satoshisToBtc(100000000n)` cho ra `'1.00000000'` (8 chữ số thập phân), không phải 12.

Chúng chủ đích trả về `bigint` ở chiều đơn vị nhỏ nhất (atomic): satoshi và piconero vượt quá `Number.MAX_SAFE_INTEGER` với các số tiền lớn, nên dùng `number` ở đó cũng mắc phải đúng cái bẫy mất độ chính xác mà `Decimal` được tạo ra để tránh.

## Định danh tiến trình gốc (Native process identity) {#native-process-identity}

Điểm truy cập chỉ dành cho Node `@omnitron-dev/common/process-identity` kết hợp định danh khởi động máy chủ (host boot identity) với thời điểm khởi tạo tiến trình gốc. Các bước kiểm tra quyền sở hữu của Omnitron và cơ chế khôi phục xuất bản của Lumen dùng chung cùng một cài đặt này. Điểm truy cập gốc an toàn cho trình duyệt không nạp các trình dò tiến trình gốc.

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

`readProcessLifetime(pid)` trả về `alive` kèm một định danh mờ (opaque identity), `dead` khi quan sát gốc chứng minh PID không còn tồn tại, hoặc `unknown` khi không thể xác minh được cả hai trường hợp trên. Các phép so sánh trả về `same`, `different` hoặc `unknown`. Đừng bao giờ diễn giải kết quả quan sát `unknown` là quyền được chiếm đoạt tài nguyên của tiến trình khác.

Linux sử dụng boot UUID của kernel và số tick khởi động tiến trình. macOS sử dụng boot session UUID và thời điểm khởi tạo tiến trình gốc theo UTC. Thời điểm khởi tạo dạng giờ địa phương cũ (legacy local-time) không thể tự nó chứng minh một tiến trình đã bị thay thế chỉ từ việc dấu thời gian thay đổi. Các trình dò này hiện chưa hỗ trợ Windows. Cùng một đường dẫn con (subpath) này cũng xuất các hàm hỗ trợ cho host-boot và macOS: `readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`, `isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` và `formatDarwinProcessLifetime`. Hãy giữ các quyết định về chính sách, dọn dẹp và vòng đời ở phía mã gọi.

## Các hàm cơ bản (Primitives) {#primitives}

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

`arrify` là hàm bạn sẽ dùng nhiều nhất — gom các tham số dạng "một hoặc nhiều" về thành một mảng nhất quán.

## Sử dụng xuyên suốt stack {#use-across-the-stack}

- Các lifecycle hook của Titan sử dụng `delay` để xả tải êm (graceful drain).
- Middleware của Netron sử dụng `retry` cho các lỗi tạm thời.
- Daemon của Omnitron sử dụng `TimedMap` cho bộ nhớ đệm token.
- `titan-cache` tự triển khai LRU riêng nhưng sử dụng `TimedMap` cho các cấu trúc phụ trợ.
- `titan-events` sử dụng `defer` cho mô hình yêu cầu/phản hồi (request/response).

## Xem thêm {#see-also}

- [eventemitter](./eventemitter.md) — tiện ích cùng nhóm, các mẫu phát sự kiện bất đồng bộ
- [cuid](./cuid.md) — tạo ID
- [msgpack](./msgpack.md) — định dạng truyền tải (wire format)
