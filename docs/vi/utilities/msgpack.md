---
sidebar_position: 5
id: "vi/utilities/msgpack"
slug: "/vi/docs/utilities/msgpack"
title: "Thư viện msgpack"
description: "Mã hóa các giá trị RPC nhị phân, đăng ký kiểu dữ liệu JavaScript và đọc khung dữ liệu MessagePack."
locale: "vi"
canonicalId: "utilities/msgpack"
canonicalSha256: "63668fc3f4dfd3ca"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron sử dụng gói này để mã hóa các tham số và kết quả RPC. Bộ tuần tự hóa mặc định
xử lý dữ liệu thuần túy và cung cấp các codec mở rộng cho các giá trị JavaScript
như `Date`, `Map`, `Set` và `BigInt`.

## Lựa chọn định dạng truyền tải {#why-messagepack-not-json}

Sử dụng MessagePack khi một nút ngang hàng mong đợi dữ liệu tải nhị phân hoặc cả hai nút
chia sẻ cùng các codec mở rộng. JSON thuận tiện cho cấu hình dễ đọc với con người, nhật ký
và các HTTP client. Đối với ranh giới đa ngôn ngữ, hãy thống nhất cách biểu diễn
ngày tháng, số nguyên và các giá trị mở rộng với điểm cuối còn lại.

## Bắt đầu nhanh {#quick-start}

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const data = {
  name:    'Alice',
  joined:  new Date(),
  tags:    new Set(['admin', 'pro']),
  roles:   new Map([['users', 'owner'], ['projects', 'editor']]),
  amount:  10n ** 18n,                     // BigInt
};

const buf = encode(data);                  // Uint8Array
const result = decode(buf);

result.joined instanceof Date;             // true
result.tags  instanceof Set;               // true
result.roles instanceof Map;               // true
typeof result.amount === 'bigint';         // true
```

Bộ tuần tự hóa mặc định đã đăng ký sẵn các kiểu mở rộng được sử dụng trong ví dụ này.

## Các kiểu gốc tích hợp sẵn {#built-in-native-types}

| Kiểu | ID mở rộng | Ghi chú |
| ---- | ------ | ----- |
| `Error` (bao gồm các lớp con) | 126 | name + stack + message + các trường riêng tùy chỉnh |
| `Date` | 125 | uint64 ms epoch |
| `Map<K, V>` | 124 | Khóa có thể là bất kỳ kiểu nào mã hóa được |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Source + flags |
| `BigInt` | 120 | Độ chính xác tùy ý (mã hóa dưới dạng chuỗi) |
| `Long` | 119 | Số nguyên 64-bit thông qua thư viện `long` |
| `Buffer` | định dạng bin | Đầu vào nhị phân cho bộ mã hóa. Bộ giải mã cũng đọc các byte đã mã hóa từ một view `Uint8Array`. |

Được đăng ký bởi `registerCommonTypesFor()` trên `serializer` mặc định
tại thời điểm import, vì vậy `encode`/`decode` xử lý chúng ngay lập tức.

## Kiểu mở rộng tùy chỉnh {#custom-extensions}

Đăng ký kiểu dữ liệu riêng của bạn trên một `Serializer` với một ID duy nhất. Các kiểu
người dùng sử dụng **1–99** (100–109 được dành riêng cho Netron, 110–118 cho các
kiểu nội bộ, 119–126 cho các kiểu tích hợp sẵn ở trên; dải hợp lệ là
0–127). Hàm callback `encode` **ghi vào buffer được cung cấp**;
`decode` đọc từ buffer đó:

```typescript
import { Serializer, registerCommonTypesFor } from '@omnitron-dev/msgpack';

class GeoPoint {
  constructor(public lat: number, public lng: number) {}
}

const serializer = new Serializer();
registerCommonTypesFor(serializer);    // keep Date/Map/Set/Error/… support

serializer.register(
  20,                                          // user ext id (1–99)
  GeoPoint,                                    // class constructor
  (point, buf) => {                            // encode: write into buf
    serializer.encode(point.lat, buf);
    serializer.encode(point.lng, buf);
  },
  (buf) => {                                   // decode: read from buf
    const lat = serializer.decode(buf);
    const lng = serializer.decode(buf);
    return new GeoPoint(lat, lng);
  },
);

const data = serializer.encode(new GeoPoint(51.5, -0.12));   // Uint8Array
const point = serializer.decode(data);   // GeoPoint { lat: 51.5, lng: -0.12 }
```

Một `new Serializer()` thuần túy khởi tạo ở trạng thái trống — hãy gọi `registerCommonTypesFor`
nếu bạn cũng cần các kiểu gốc. Đối với các giá trị yêu cầu hàm kiểm tra vị từ (predicate) tùy chỉnh
thay vì hàm tạo lớp, hãy sử dụng `serializer.registerEncoder(id, check, encode)`
kết hợp với `serializer.registerDecoder(id, decode)` — lưu ý rằng không giống như
`register()` có `encode(obj, buf)` ghi vào một `SmartBuffer` và trả về
`void`, hàm callback `encode(obj)` của `registerEncoder` phải **trả về một `Buffer`**
chứa các byte dữ liệu đã mã hóa. Bên nhận cần đăng ký
giống hệt như vậy để giải mã kiểu dữ liệu chính xác.

## Đọc một thông điệp {#safe-decoding--trydecode}

`tryDecode` đọc giá trị đầu tiên và trả về `{ value, bytesConsumed }` trong đó
`bytesConsumed` là độ dài byte chính xác của giá trị đã mã hóa đó. Hàm trả về
`null` nếu đầu vào chưa đầy đủ hoặc có lỗi giải mã. Hãy dùng `decode` khi bạn cần
ngoại lệ được ném ra cho một khung dữ liệu hoàn chỉnh. Bên gọi giữ quyền sở hữu buffer đầu vào giữa
các lần gọi và có thể cắt các byte còn lại bằng `subarray(message.bytesConsumed)`.
Ví dụ này sử dụng hai thông điệp hoàn chỉnh để ranh giới giữa chúng được hiển thị rõ.

```typescript
import { encode, tryDecode } from '@omnitron-dev/msgpack';

const first = encode({ id: 1 });
const second = encode({ id: 2 });
const batch = new Uint8Array(first.length + second.length);
batch.set(first);
batch.set(second, first.length);

const message = tryDecode(batch);
if (message) {
  console.log(message.value.id); // 1
  const remaining = batch.subarray(message.bytesConsumed);
  console.log(tryDecode(remaining)?.value.id); // 2
}
```

Các hàm trợ giúp cấp cao nhất `decode` và `tryDecode` cũng tôn trọng vị trí đọc
hiện tại của `SmartBuffer`. Hãy sử dụng `serializer.decode(cursor)` khi bạn muốn di chuyển
con trỏ `SmartBuffer` tại chỗ trong quá trình đọc.

## Đo lường hiệu năng {#performance}

Hãy đo hiệu năng trên dữ liệu tải và môi trường thực thi mà bạn triển khai. Một yêu cầu RPC ngắn,
một tập hợp dữ liệu lớn và một kiểu mở rộng đã đăng ký sẽ đi qua các luồng xử lý khác nhau. Gói này
so sánh việc mã hóa và giải mã một cách riêng biệt. Từ một bản sao mã nguồn Omni đã được biên dịch, hãy chạy

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Các phép đo giải mã sử dụng đầu vào đã được mã hóa sẵn. Hãy ghi lại phiên bản Node,
khối lượng công việc và kích thước đầu ra khi so sánh hai bản sửa đổi.

## Truyền khứ hồi lỗi {#error-round-trips}

`Error` (và các lớp con tiêu chuẩn của nó) được mã hóa bởi trình xử lý kiểu mở rộng 126
tích hợp sẵn — `name`, `message`, `stack` và mọi trường
**riêng** tùy chỉnh đều được bảo toàn:

```typescript
const err = new TypeError('must be a valid email');
(err as any).field = 'email';

const wire    = encode(err);
const decoded = decode(wire) as any;

decoded instanceof TypeError;   // true — standard error classes reconstruct
decoded.message;                // 'must be a valid email'
decoded.field;                  // 'email' — custom field preserved
decoded.stack;                  // original server-side stack string
```

Chuỗi stack phía máy chủ được bảo toàn — rất hữu ích cho việc gỡ lỗi
phân tán. Lưu ý rằng hàm tạo được đối chiếu với một bảng nhỏ các
lớp lỗi **tích hợp sẵn** (`Error`, `TypeError`, `RangeError`,
`SyntaxError`, `ReferenceError`, `EvalError`, `URIError`); một lớp tùy chỉnh
`class FooError extends Error` sẽ truyền khứ hồi được dữ liệu và `.name` của nó nhưng
khi giải mã lại trở thành một `Error` thông thường, không phải `FooError`. Không có
phương thức `registerError` trên `Serializer`.

## SmartBuffer {#smartbuffer}

Trình tạo buffer tự động mở rộng nội bộ, được export từ
đường dẫn con `./smart-buffer`:

```typescript
import { SmartBuffer } from '@omnitron-dev/msgpack/smart-buffer';
import Long from 'long';

const buf = new SmartBuffer();        // optional initialCapacity arg
buf.writeUInt32BE(0xdeadbeef);
buf.writeUInt8(0x2a);
// 64-bit takes `number | Long`, NOT a bigint literal — `123n` does not
// typecheck. Pass a number when the value fits in a double, or a `Long`.
buf.writeInt64BE(123);
buf.writeInt64BE(Long.fromString('9007199254740993'));
const out = buf.toBuffer();

// Reading back:
const reader = SmartBuffer.wrap(out);
reader.readUInt32BE();                // 0xdeadbeef
```

Cung cấp các phương thức có kiểu `writeXxx` / `readXxx` (UInt8/Int8,
16/32-bit BE, 64-bit BE qua `long`, float/double), các trình trợ giúp con trỏ/buffer
(`roffset`, `woffset`, `length`, `skipRead`, `slice`, `toString`, `write`),
`toBuffer()`, `getRemainingBuffer()`, và các hàm tạo tĩnh `SmartBuffer.wrap()` /
`SmartBuffer.fromBuffer()`. Tự động mở rộng kích thước; không cần
cấp phát kích thước trước.

## Bề mặt API {#api-surface}

| Thành phần export | Cách dùng |
| --- | --- |
| `encode(value)` | Mã hóa một giá trị bằng bộ tuần tự hóa mặc định dùng chung. |
| `decode(bytes)` | Đọc một giá trị hoặc ném ra lỗi giải mã. |
| `tryDecode(bytes)` | Đọc một giá trị và số `bytesConsumed` chính xác của nó, hoặc trả về `null`. Xem [Đọc một thông điệp](#safe-decoding--trydecode). |
| `serializer` | Truy cập bộ tuần tự hóa dùng chung và các kiểu mở rộng đã đăng ký của nó. |
| `Serializer` | Tạo một bộ đăng ký codec độc lập với thành phần export có tên này. |
| `registerCommonTypesFor(instance)` | Đăng ký các kiểu mở rộng JavaScript phổ biến của gói trên một thực thể. |
| `SmartBuffer` | Xây dựng hoặc đọc các chuỗi byte. Import từ `@omnitron-dev/msgpack/smart-buffer`. |

## Nơi sử dụng trong hệ thống {#where-its-used-in-the-stack}

Bộ tuần tự hóa gói tin Netron của Titan và Netron browser client đều cấu hình một
`Serializer` với các codec mà các nút ngang hàng dùng chung. Tầng gói tin cũng định nghĩa
các tham chiếu dịch vụ và các lỗi có kiểu. [Tuần tự hóa Netron](../titan/netron/serialization.md)

## Khả năng tương thích truyền tải {#spec-compliance}

Các đối tượng thuần túy mã hóa các khóa chuỗi riêng có thể liệt kê của chúng: tối đa 15 cặp dùng
`fixmap`, từ 16 đến 65.535 dùng `map16`, và các đối tượng lớn hơn dùng `map32`.
Các bài kiểm thử hai chiều bao phủ 65.535, 65.536 và 70.000 cặp với
`@msgpack/msgpack`. [Định dạng map của MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Một `Map` trong JavaScript sử dụng kiểu mở rộng 124 và bảo toàn kiểu dữ liệu của các khóa.
Các nút ngang hàng sử dụng triển khai khác cần có các codec tương ứng cho các
giá trị mở rộng của Omnitron.

## Khi nào dùng thay cho JSON {#when-to-use-vs-json}

| Sử dụng MessagePack | Sử dụng JSON |
| --------------- | -------- |
| RPC cần bảo toàn kiểu dữ liệu qua lại | Các HTTP API dễ gỡ lỗi trên trình duyệt |
| Lưu trữ khi kích thước dữ liệu là yếu tố quan trọng | Các tệp cấu hình |
| Dữ liệu tải nặng về nhị phân | Nhật ký dễ đọc cho con người |
| Đa ngôn ngữ cần bảo toàn cấu trúc | Các chuẩn web (REST, GraphQL) |

Đối với chính Omnitron: MessagePack cho tầng truyền tải, JSON cho tầng
cấu hình / kiểm tra bởi con người.

## Xem thêm {#see-also}

- [Các giao thức truyền tải Netron](../frontend/netron/transports.md) — sử dụng gói này làm định dạng truyền tải mặc định
- [common](./common.md) — tiện ích cùng nhóm
- [eventemitter](./eventemitter.md) — được sử dụng cùng nhau trong titan-events
