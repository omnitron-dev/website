---
sidebar_position: 5
id: "vi/utilities/msgpack"
slug: "/vi/docs/utilities/msgpack"
title: "Tiện ích msgpack"
description: "Mã hóa giá trị RPC nhị phân, đăng ký các kiểu JavaScript và đọc khung dữ liệu MessagePack."
locale: "vi"
canonicalId: "utilities/msgpack"
canonicalSha256: "d6ee5bd6278b38d0"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron sử dụng gói này để mã hóa các tham số và kết quả RPC. Bộ tuần tự hóa mặc định xử lý dữ liệu thuần túy và cung cấp các codec mở rộng cho các kiểu giá trị JavaScript như `Date`, `Map`, `Set` và `BigInt`.

## Lựa chọn định dạng truyền tải {#why-messagepack-not-json}

Sử dụng MessagePack khi một đầu cuối mong đợi payload nhị phân hoặc cả hai đầu cuối dùng chung các codec mở rộng. JSON thuận tiện cho cấu hình dễ đọc, nhật ký (logs) và các HTTP client. Đối với ranh giới đa ngôn ngữ, hãy thống nhất cách biểu diễn ngày tháng, số nguyên và các giá trị mở rộng với đầu cuối còn lại.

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

Bộ tuần tự hóa mặc định tự động đăng ký các kiểu mở rộng được sử dụng trong ví dụ này.

## Các kiểu gốc tích hợp sẵn {#built-in-native-types}

| Kiểu | Mã Ext | Ghi chú |
| ---- | ------ | ----- |
| `Error` (bao gồm các lớp con) | 126 | name + stack + message + các thuộc tính riêng tùy chỉnh |
| `Date` | 125 | dấu thời gian epoch tính bằng mili-giây uint64 |
| `Map<K, V>` | 124 | Khóa có thể là bất kỳ kiểu nào có thể mã hóa được |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Source + flags |
| `BigInt` | 120 | Độ chính xác tùy ý (được mã hóa dưới dạng chuỗi) |
| `Long` | 119 | Số nguyên 64-bit thông qua thư viện `long` |
| `Buffer` | định dạng bin | Đầu vào nhị phân cho bộ mã hóa. Bộ giải mã cũng đọc các byte đã mã hóa từ một view `Uint8Array`. |

Các kiểu này được đăng ký bởi `registerCommonTypesFor()` trên `serializer` mặc định tại thời điểm import, vì vậy `encode`/`decode` có thể xử lý chúng ngay lập tức.

## Các kiểu mở rộng tùy chỉnh {#custom-extensions}

Đăng ký kiểu dữ liệu của riêng bạn trên một `Serializer` với một id duy nhất. Các kiểu người dùng sử dụng dải **1–99** (100–109 được dành riêng cho Netron, 110–118 cho các kiểu nội bộ, 119–126 cho các kiểu tích hợp sẵn ở trên; dải hợp lệ là 0–127). Hàm callback `encode` **ghi vào bộ đệm được cung cấp**; `decode` đọc từ bộ đệm đó:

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

Một thực thể `new Serializer()` trống ban đầu không có kiểu nào — hãy gọi `registerCommonTypesFor` nếu bạn cũng cần các kiểu gốc. Bên nhận cần đăng ký tương tự để giải mã kiểu dữ liệu này một cách chính xác.

## Đọc thông điệp {#safe-decoding--trydecode}

`tryDecode` đọc giá trị đầu tiên và trả về `{ value, bytesConsumed }`, trong đó `bytesConsumed` là độ dài byte chính xác của giá trị đã mã hóa đó. Hàm trả về `null` nếu dữ liệu đầu vào chưa đầy đủ hoặc có lỗi giải mã. Hãy sử dụng `decode` khi bạn cần ném ra lỗi cho một khung dữ liệu hoàn chỉnh. Bên gọi giữ quyền sở hữu bộ đệm đầu vào giữa các lần gọi và có thể cắt phần byte còn lại bằng `subarray(message.bytesConsumed)`. Ví dụ này sử dụng hai thông điệp hoàn chỉnh để ranh giới giữa chúng được thể hiện rõ ràng.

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

Các hàm trợ giúp cấp cao nhất `decode` và `tryDecode` cũng tôn trọng vị trí đọc hiện tại của `SmartBuffer`. Hãy sử dụng `serializer.decode(cursor)` khi bạn muốn con trỏ `SmartBuffer` tiến lên tại chỗ trong quá trình đọc.

## Đo lường hiệu năng {#performance}

Hãy benchmark đúng loại payload và môi trường runtime mà bạn triển khai. Một yêu cầu RPC ngắn, một tập hợp dữ liệu lớn và một kiểu mở rộng đã đăng ký sẽ thực thi theo các luồng xử lý khác nhau. Gói này so sánh riêng biệt quá trình mã hóa và giải mã. Từ một bản checkout Omni đã được build sẵn, hãy chạy

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Các phép đo giải mã sử dụng dữ liệu đầu vào đã được mã hóa trước. Hãy ghi lại phiên bản Node, khối lượng công việc và kích thước đầu ra khi so sánh hai bản sửa đổi.

## Truyền tải khứ hồi cho Error {#error-round-trips}

`Error` (và các lớp con tiêu chuẩn của nó) được mã hóa bởi trình xử lý ext-type 126 tích hợp sẵn — `name`, `message`, `stack` và bất kỳ thuộc tính **riêng** tùy chỉnh nào đều được bảo toàn:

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

Chuỗi stack phía máy chủ được giữ nguyên — rất hữu ích cho việc gỡ lỗi phân tán. Lưu ý rằng hàm khởi tạo được đối chiếu với một bảng nhỏ các lớp lỗi **tích hợp sẵn** (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`); một lớp tùy chỉnh `class FooError extends Error` sẽ bảo toàn được dữ liệu và `.name` qua quá trình truyền tải khứ hồi nhưng khi giải mã sẽ trả về dưới dạng `Error` thông thường, chứ không phải `FooError`. Không có phương thức `registerError` trên `Serializer`.

## SmartBuffer {#smartbuffer}

Trình tạo bộ đệm tự động mở rộng nội bộ, được xuất từ đường dẫn phụ `./smart-buffer`:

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

Cung cấp các phương thức có kiểu `writeXxx` / `readXxx` (UInt8/Int8, 16/32-bit BE, 64-bit BE thông qua `long`, float/double) cùng với `toBuffer()`, `getRemainingBuffer()`, và các hàm khởi tạo tĩnh `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Tự động mở rộng dung lượng; không cần cấp phát kích thước trước.

## Bề mặt API {#api-surface}

| Thành phần xuất | Công dụng |
| --- | --- |
| `encode(value)` | Mã hóa một giá trị bằng bộ tuần tự hóa mặc định dùng chung. |
| `decode(bytes)` | Đọc một giá trị hoặc ném ra lỗi giải mã. |
| `tryDecode(bytes)` | Đọc một giá trị cùng số byte chính xác `bytesConsumed`, hoặc trả về `null`. Xem [Đọc thông điệp](#safe-decoding--trydecode). |
| `serializer` | Truy cập bộ tuần tự hóa dùng chung và các kiểu mở rộng đã đăng ký của nó. |
| `Serializer` | Tạo một bộ đăng ký codec độc lập bằng thành phần xuất có tên này. |
| `registerCommonTypesFor(instance)` | Đăng ký các kiểu mở rộng JavaScript phổ biến của gói trên một thực thể. |
| `SmartBuffer` | Tạo hoặc đọc chuỗi byte. Import từ `@omnitron-dev/msgpack/smart-buffer`. |

## Nơi được sử dụng {#where-its-used-in-the-stack}

Bộ tuần tự hóa gói tin Netron của Titan và trình khách trình duyệt Netron đều cấu hình một `Serializer` với các codec mà hai đầu cuối dùng chung. Tầng gói tin cũng định nghĩa các tham chiếu dịch vụ và các lỗi có kiểu. [Tuần tự hóa Netron](../titan/netron/serialization.md)

## Khả năng tương thích giao thức truyền tải {#spec-compliance}

Các đối tượng thuần túy mã hóa các khóa chuỗi có thể liệt kê của riêng chúng: tối đa 15 cặp sử dụng `fixmap`, từ 16 đến 65.535 cặp sử dụng `map16`, và các đối tượng lớn hơn sử dụng `map32`. Các bài kiểm thử hai chiều bao phủ 65.535, 65.536 và 70.000 cặp với `@msgpack/msgpack`. [Các định dạng map của MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Một `Map` trong JavaScript sử dụng kiểu mở rộng 124 và bảo toàn kiểu dữ liệu của các khóa. Các đầu cuối sử dụng một trình triển khai khác cần có các codec tương ứng cho các giá trị mở rộng của Omnitron.

## Khi nào nên dùng so với JSON {#when-to-use-vs-json}

| Dùng MessagePack | Dùng JSON |
| --------------- | -------- |
| RPC nơi các kiểu dữ liệu phải được bảo toàn khứ hồi | Các HTTP API dễ gỡ lỗi trên trình duyệt |
| Lưu trữ nơi kích thước dữ liệu là yếu tố quan trọng | Tệp cấu hình |
| Payload nặng về dữ liệu nhị phân | Nhật ký (logs) dễ đọc cho con người |
| Đa ngôn ngữ cần bảo toàn cấu trúc | Các chuẩn web (REST, GraphQL) |

Đối với chính Omnitron: dùng MessagePack cho tầng truyền tải (wire), dùng JSON cho tầng cấu hình / kiểm tra thủ công bởi con người.

## Xem thêm {#see-also}

- [Các phương thức truyền tải Netron](../frontend/netron/transports.md) — sử dụng gói này làm định dạng truyền tải mặc định
- [common](./common.md) — tiện ích cùng nhóm
- [eventemitter](./eventemitter.md) — được sử dụng cùng nhau trong titan-events
