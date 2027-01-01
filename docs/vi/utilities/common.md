---
sidebar_position: 2
id: "vi/utilities/common"
slug: "/vi/docs/utilities/common"
title: "Tiện ích chung (common)"
description: "Các hàm kiểm tra kiểu, hàm trợ giúp promise, công cụ xử lý object và cấu trúc dữ liệu."
locale: "vi"
canonicalId: "utilities/common"
canonicalSha256: "4cda46cd771f263d"
---

# @omnitron-dev/common {#omnitron-dev-common}

```bash
pnpm add @omnitron-dev/common
```

Một thư viện tiện ích TypeScript tập trung. Bao gồm các hàm kiểm tra kiểu tại thời điểm chạy (runtime type predicates), các hàm trợ giúp vòng đời promise, định dạng lỗi có giới hạn, các công cụ xử lý object tiện dụng, và các cấu trúc dữ liệu nhỏ gọn hiệu năng cao. Hoạt động trong Node.js, Bun và Deno.

Đã được kiểm chứng dựa trên `packages/common/src/`.

## Các mô-đun {#modules}

| Mô-đun | Phạm vi chức năng |
| ------ | ------- |
| `predicates` | Hơn 50 hàm kiểm tra kiểu tại runtime (`isString`, `isPlainObject`, `isPromise`, …) + cờ nền tảng |
| `errors` | `describeError(error, options?)` (`DescribeErrorOptions`: `maxDepth = 5`, `maxErrors = 10`) — định dạng lỗi có giới hạn bao gồm cả các nguyên nhân `AggregateError` (để che giấu thông tin xác thực, hãy dùng `@omnitron-dev/titan/diagnostics`) |
| `promise` | `defer`, `delay`, `timeout`, `retry`, `props`, `runExclusive`, `promisify`, `promisifyAll`, `callbackify`, `nodeify`, `finally`, `try`, `universalify`, `universalifyFromPromise` |
| `omit` | Loại bỏ thuộc tính lồng sâu / theo đường dẫn / theo điều kiện |
| `entries` | `entries` / `keys` / `values` có kiểu dữ liệu chặt chẽ |
| `primitives` | `noop`, `identity`, `truly`, `falsely`, `arrify` |
| `list-buffer` | Hàng đợi FIFO không giới hạn có độ phức tạp O(1) |
| `timed-map` | TTL Map (tự động hết hạn các mục) |
| `p-limit` | Bộ giới hạn đồng thời cho promise (`pLimit`, `limitFunction`) |
| `decimal` | Số học thập phân không mất độ chính xác |

## Các hàm kiểm tra kiểu {#type-predicates}

Hơn 50 hàm trợ giúp kiểm tra kiểu tại runtime trả về `boolean` (lưu ý: chỉ `isBigInt`, `isAsyncGenerator`, và `Array.isArray` khai báo thu hẹp kiểu `is X` của TypeScript trong `v0.4.46`; các hàm kiểm tra còn lại trả về `boolean` thuần túy):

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

## Các hàm trợ giúp Promise {#promise-helpers}

### `delay(ms, value?, opts?)` {#delayms-value-opts}

```typescript
await delay(1_000);                                  // Promise<void | undefined>
const result = await delay(500, 'hello');           // Promise<string> — strict overload when value is passed
await delay(60_000, undefined, { unref: true });    // doesn't block event loop
```

Gọi `delay(ms)` không có `value` sẽ trả về `Promise<T | undefined>` trong TypeScript; truyền một `value` tường minh sẽ chọn overload `Promise<T>` nghiêm ngặt.

### `defer()` — promise được điều khiển từ bên ngoài {#defer--externally-controlled-promise}

```typescript
import { defer } from '@omnitron-dev/common';

const { promise, resolve } = defer<string>();

queueMicrotask(() => resolve('connected'));
console.log(await promise); // connected
```

Dùng `defer<T>()` khi một callback hoàn tất (settle) một promise mà một phần khác của ứng dụng đang `await`. Handle này cung cấp ngay lập tức `promise`, `resolve` và `reject`.

### `timeout(promise, ms, opts?)` {#timeoutpromise-ms-opts}

```typescript
import { timeout } from '@omnitron-dev/common';

const result = await timeout(
  fetchData(),
  5_000,
  { signal: abortController.signal },
);
```

Bọc một promise; reject với `Error('Timeout of 5000ms exceeded')` nếu nó không hoàn tất kịp thời gian. Các tùy chọn gồm `{ unref?, signal? }` — `signal` cho phép mã bên ngoài hủy sớm (reject với `Error('Timeout aborted')`).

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

Tăng dần thời gian chờ theo cấp số nhân (`backoffBase * backoffExponent^(attempt-1)`), tùy chọn `timeout` cho từng lần thử, và `match` để giới hạn những lỗi nào sẽ kích hoạt thử lại (chuỗi, RegExp, hoặc lớp lỗi). Truyền vào một số đơn lẻ để thiết lập `max` cùng các giá trị mặc định cho phần còn lại. Ở lần thử thành công, `report` chạy bên ngoài khối `try` của retry để nếu một observer ném lỗi sau khi commit thì lỗi đó được trả trực tiếp ra bên gọi mà không chạy lại callback đã hoàn thành.

### `props(obj)` {#propsobj}

```typescript
const result = await props({
  user:    fetchUser(id),
  posts:   fetchPosts(id),
  friends: fetchFriends(id),
});
// { user: User, posts: Post[], friends: User[] } — all awaited
```

`Promise.all` dành cho object — giữ nguyên các key.

### `runExclusive(resource, operation)` {#runexclusive}

```typescript
import { runExclusive } from '@omnitron-dev/common';

const output = await runExclusive(renderer, async () => {
  renderer.configure(options);
  return renderer.render(source);
});
```

Các lời gọi dùng chung cùng một object sẽ chạy theo thứ tự đến; các object khác nhau vẫn độc lập với nhau. Tác vụ tiếp theo vẫn chạy ngay cả khi tác vụ trước đó bị reject. Cơ chế này điều phối các instance thư viện có trạng thái thay đổi được bên trong một JavaScript runtime, như cách Lumen và Prism dùng cho một engine Mermaid dùng chung. Không được `await` một lời gọi exclusive khác cho chính object đó từ bên trong tác vụ của nó: hàng đợi này không hỗ trợ tái nhập (non-reentrant). Nó cũng không cung cấp khóa liên tiến trình hay rollback giao dịch.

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

## Công cụ xử lý Object {#object-tools}

### `omit(obj, keys | predicate | regex | string, opts?)` {#omitobj-keys--predicate--regex--string-opts}

```typescript
import { omit } from '@omnitron-dev/common';

omit(user, ['password', 'salt']);                       // remove specific keys
omit(payload, (key, value) => value == null);           // predicate (key, value, object)
omit(state, /^_/);                                       // regex on key
omit(deep, 'user.credentials', { path: true });         // dotted path (requires { path: true })
omit(deep, ['secret'], { deep: true });                 // recursive omission across nested objects
```

Hàm điều kiện (predicate) nhận vào `(key, value, object)`. Việc xóa theo đường dẫn dấu chấm (dotted-path) yêu cầu cờ ở tham số thứ ba `{ path: true }`; nếu không có cờ này, một chuỗi sẽ được xử lý như tên key chính xác.

### `entries(obj, opts?)` / `keys(obj, opts?)` / `values(obj, opts?)` {#entriesobj-opts--keysobj-opts--valuesobj-opts}

```typescript
import { entries, keys } from '@omnitron-dev/common';

entries({ a: 1, b: 2 });                           // [['a', 1], ['b', 2]]
keys(obj, { all: true });                           // include non-enumerable + prototype keys
keys(obj, { followProto: true });                   // walk the prototype chain
```

Các tùy chọn gồm `{ enumOnly = true, followProto = false, all = false }`. Các hàm này thao tác trên plain object (các key chuỗi riêng của object hoặc trên prototype) — chúng **không** duyệt các mục của `Map`/`Set`.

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

Được xây dựng trên danh sách liên kết đơn — không cấp phát lại mảng. Đây là một hàng đợi **không giới hạn**: không có tham số dung lượng và không tự động loại bỏ phần tử; hãy kiểm soát kích thước bằng cách gọi `shift()` khi tiêu thụ dữ liệu.

### `TimedMap<K, V>` — map tự động hết hạn {#timedmapk-v--auto-expiring-map}

```typescript
import { TimedMap } from '@omnitron-dev/common';

const cache = new TimedMap<string, User>(60_000);      // default 60s TTL per key
cache.set('u_42', user);                               // expires after 60s
cache.set('u_43', user, undefined, 300_000);           // custom 5min TTL (callback, ttl)
cache.get('u_42');                                     // returns User or undefined
```

Hàm khởi tạo là `new TimedMap(timeoutMs = 1000, callback?)`; khi hết hạn, key mặc định sẽ bị xóa — lưu ý rằng việc cung cấp một `callback(key)` tùy chỉnh sẽ **thay thế** hành vi xóa mặc định (hãy gọi `map.delete(key)` bên trong callback của bạn nếu bạn vẫn muốn xóa). Cấu trúc này cũng cung cấp `has`, `delete`, `clear`, `size`, `forEach`, `entries`, và `values`. Mỗi mục có một `setTimeout` riêng — không có chu kỳ quét dọn chung và không có `.dispose()`. Truyền `(callback, timeout)` cho từng key vào `set()` để ghi đè cấu hình mặc định.

### `pLimit(n)` / `limitFunction(fn, opts)` — bộ giới hạn đồng thời {#plimitn--concurrency-limiter}

```typescript
import { pLimit, limitFunction } from '@omnitron-dev/common';

const limit = pLimit(5);
const results = await Promise.all(
  urls.map(url => limit(() => fetch(url))),
);
// At most 5 fetches in flight at any moment.
```

`PLimitFunction` được trả về cũng cung cấp `activeCount`, `pendingCount`, `concurrency`, `clearQueue()`, và `map(items, fn)`. `limitFunction(fn, { concurrency })` bọc trực tiếp một hàm bất đồng bộ đơn lẻ.

### `Decimal` — số học thập phân không mất độ chính xác {#decimal--lossless-decimal-arithmetic}

```typescript
import { Decimal } from '@omnitron-dev/common';

const total = Decimal.from('0.1').add('0.2');    // exact 0.3 (use Decimal.from, not new)
const tax   = Decimal.from(amount).multiplyBy('0.08');
const cents = total.toString();                   // string
const num   = total.toNumber();                   // number (lossy — use sparingly)
```

Khởi tạo thông qua phương thức tĩnh `Decimal.from(value, precision?)` / `Decimal.zero()` (hàm tạo ở chế độ private). Các phương thức: `add`, `subtract`, `multiply(n)` / `multiplyBy(other)`, `divide(n)` / `divideBy(other)`, `abs`, `negate`, so sánh (`equals`, `gt`, `gte`, `lt`, `lte`, `compare`), `round`/`floor`/`ceil(decimalPlaces)`, và `toString` / `toNumber` / `toBigInt`.

Dùng cho tiền tệ. Đừng bao giờ tin tưởng `Number` cho những trường hợp đó.

#### Các hàm trợ giúp độc lập {#the-standalone-helpers}

Mô-đun này cũng xuất ra 33 hàm nhận chuỗi / trả về chuỗi cho các phép toán có độ chính xác cố định. Đây là toàn bộ giao diện được liệt kê đầy đủ thay vì chỉ lấy mẫu, bởi vì một danh sách hàm tiền tệ không đầy đủ sẽ dễ dẫn đến việc phải tự viết tay thêm một hàm thứ ba mươi hai. Mỗi hàm đều nhận một tham số `precision` ở cuối với giá trị mặc định là `DEFAULT_PRECISION` (12).

| Số học | |
| --- | --- |
| `addDecimals(a, b)` · `subtractDecimals(a, b)` | cả hai toán hạng đều là chuỗi |
| `multiplyDecimal(a, multiplier: number)` | nhân tỷ lệ với một số thông thường |
| `multiplyDecimals(a, b: string)` | nhân hai chuỗi thập phân |
| `divideDecimal(a, divisor: number)` | chia cho một số thông thường; ném lỗi khi chia cho 0 |
| `divideDecimals(a, b: string)` | chia hai chuỗi thập phân |
| `sumDecimals(values: string[])` | tính tổng một mảng |
| `percentOf(amount, percent)` | `percentOf('100', '2.5')` → `'2.500000000000'` |
| `absDecimal(v)` · `minDecimal(a, b)` · `maxDecimal(a, b)` · `zero()` | |

**Chú ý cặp hàm số ít/số nhiều.** `multiplyDecimal` nhận một `number`; `multiplyDecimals` nhận một `string` thập phân. Tương tự với `divideDecimal` / `divideDecimals`. Chỉ khác nhau một chữ cái và kiểu của tham số thứ hai — trình biên dịch sẽ bắt được lỗi truyền nhầm, còn kiểu `any` thì không.

| So sánh | |
| --- | --- |
| `compareDecimals(a, b)` | `-1 \| 0 \| 1` |
| `isGreater` · `isGreaterOrEqual` · `isLess` · `isLessOrEqual` `(a, b)` | |
| `isZero(v)` · `isPositive(v)` · `isNegative(v)` | |

| Làm tròn và định dạng | |
| --- | --- |
| `roundDecimal(v, decimalPlaces)` · `floorDecimal` · `ceilDecimal` | |
| `formatDecimal(v)` | chuẩn hóa về độ chính xác đã định |
| `parseDecimal(v: string \| number)` | chấp nhận một `number` ở ranh giới đầu vào |

| Đơn vị tiền mã hóa | |
| --- | --- |
| `satoshisToBtc(sat: bigint \| number \| string)` → chuỗi | |
| `btcToSatoshis(btc: string)` → `bigint` | |
| `atomicToXmr(atomic: bigint \| number \| string)` · `piconerosToXmr(...)` → chuỗi | |
| `xmrToAtomic(xmr: string)` · `xmrToPiconeros(xmr: string)` → `bigint` | |

| Kiểm tra hợp lệ | |
| --- | --- |
| `isValidDecimal(v)` | chỉ kiểm tra định dạng |
| `validateAmount(amount, { minAmount?, maxAmount?, precision?, allowZero?, allowNegative? })` | trả về `{ valid, error? }`; `allowZero` mặc định là true, `allowNegative` là false |

**Kết quả được đệm thêm chữ số 0 cho đủ độ chính xác**, chứ không cắt bớt: `percentOf('100', '2.5')` là `'2.500000000000'`, không phải `'2.5'`. Hãy so sánh bằng `compareDecimals` hoặc `isZero`, đừng bao giờ dùng `===` với một chuỗi ký tự bạn tự gõ bằng tay.

Các hàm chuyển đổi đơn vị là ngoại lệ — chúng trả về kết quả theo độ chính xác riêng của đồng tiền đó, nên `satoshisToBtc(100000000n)` là `'1.00000000'` (8 chữ số thập phân), không phải 12.

Chúng cố ý trả về `bigint` theo chiều đơn vị nguyên tử: satoshi và piconero vượt quá `Number.MAX_SAFE_INTEGER` với các số tiền lớn, vì vậy dùng `number` ở đó chính là cái bẫy mất độ chính xác mà `Decimal` sinh ra để tránh.

## Định danh tiến trình gốc {#native-process-identity}

Entry point chỉ dành cho Node `@omnitron-dev/common/process-identity` kết hợp định danh khởi động máy chủ với thời điểm khởi sinh tiến trình gốc. Các bước kiểm tra quyền sở hữu của Omnitron và quá trình khôi phục phát hành của Lumen đều dùng cùng một hiện thực này. Entry point gốc an toàn cho trình duyệt không tải các probe tiến trình gốc.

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

`readProcessLifetime(pid)` trả về `alive` kèm một định danh mờ (opaque identity), `dead` khi quan sát gốc chứng minh được PID không tồn tại, hoặc `unknown` khi không thể xác định được cả hai trường hợp trên. Các phép so sánh trả về `same`, `different` hoặc `unknown`. Không bao giờ diễn giải kết quả quan sát `unknown` như sự cho phép chiếm đoạt tài nguyên của một tiến trình khác.

Linux sử dụng kernel boot UUID và số tick khởi động tiến trình. macOS sử dụng boot session UUID và thời điểm khởi sinh tiến trình gốc theo UTC. Thời điểm khởi sinh theo giờ địa phương kiểu cũ không thể tự chứng minh một tiến trình đã bị thay thế chỉ dựa vào dấu thời gian thay đổi. Các probe này hiện chưa hỗ trợ Windows. Cùng subpath đó cũng xuất ra các hàm trợ giúp cho host-boot và macOS: `readHostBootIdentity`, `isStableHostBootIdentity`, `provesDifferentHostBoot`, `isStableDarwinBootIdentity`, `isLegacyDarwinBootIdentity` và `formatDarwinProcessLifetime`. Hãy giữ các quyết định về chính sách, dọn dẹp và vòng đời ở phía bên gọi.

## Các hàm nguyên thủy {#primitives}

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

`arrify` là hàm bạn sẽ dùng nhiều nhất — gom các tham số dạng "một hoặc nhiều" thành một mảng nhất quán.

## Sử dụng xuyên suốt stack {#use-across-the-stack}

- Các lifecycle hook của Titan sử dụng `delay` để xả tải êm (graceful drain).
- Middleware của Netron sử dụng `retry` cho các lỗi tạm thời.
- Daemon của Omnitron sử dụng `TimedMap` cho bộ nhớ đệm token.
- `titan-cache` đi kèm LRU riêng nhưng sử dụng `TimedMap` cho các cấu trúc phụ trợ.
- `titan-events` sử dụng `defer` cho mô hình request/response.

## Xem thêm {#see-also}

- [eventemitter](./eventemitter.md) — tiện ích cùng nhóm, các mẫu phát sự kiện bất đồng bộ
- [cuid](./cuid.md) — tạo ID
- [msgpack](./msgpack.md) — định dạng truyền tải (wire format)
