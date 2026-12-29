---
sidebar_position: 5
id: "vi/utilities/msgpack"
slug: "/vi/docs/utilities/msgpack"
title: "Thư viện msgpack"
description: "Mã hóa giá trị RPC nhị phân, đăng ký các kiểu JavaScript và đọc khung dữ liệu MessagePack."
locale: "vi"
canonicalId: "utilities/msgpack"
canonicalSha256: "90249c50598c853a"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron sử dụng gói này để mã hóa các tham số và kết quả RPC. Bộ tuần tự hóa mặc định xử lý dữ liệu thuần và cung cấp các codec mở rộng cho những giá trị JavaScript như `Date`, `Map`, `Set` và `BigInt`.

## Chọn định dạng truyền dẫn {#why-messagepack-not-json}

Hãy dùng MessagePack khi đầu bên kia kỳ vọng payload nhị phân hoặc cả hai đầu dùng chung các codec mở rộng. JSON thuận tiện cho cấu hình dễ đọc, nhật ký (logs) và các HTTP client. Đối với ranh giới đa ngôn ngữ, hãy thống nhất cách biểu diễn ngày tháng, số nguyên và các giá trị mở rộng với đầu cuối còn lại.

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

Bộ tuần tự hóa mặc định đã đăng ký sẵn các kiểu mở rộng được dùng trong ví dụ này.

## Các kiểu gốc tích hợp sẵn {#built-in-native-types}

| Kiểu | Ext id | Ghi chú |
| ---- | ------ | ----- |
| `Error` (gồm cả lớp con) | 126 | name + stack + message + các thuộc tính riêng tùy chỉnh |
| `Date` | 125 | epoch ms dạng uint64 |
| `Map<K, V>` | 124 | Khóa có thể thuộc bất kỳ kiểu nào mã hóa được |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Chuỗi nguồn (source) + cờ (flags) |
| `BigInt` | 120 | Độ chính xác tùy ý (được mã hóa thành chuỗi) |
| `Long` | 119 | Số nguyên 64-bit qua thư viện `long` |
| `Buffer` | định dạng bin | Đầu vào nhị phân cho bộ mã hóa. Bộ giải mã cũng đọc các byte đã mã hóa từ một `Uint8Array` view. |

Được đăng ký bởi `registerCommonTypesFor()` trên `serializer` mặc định ngay tại thời điểm import, vì vậy `encode`/`decode` xử lý chúng ngay lập tức mà không cần cấu hình thêm.

## Mở rộng tùy chỉnh {#custom-extensions}

Đăng ký kiểu của riêng bạn trên một `Serializer` với một id duy nhất. Các kiểu người dùng sử dụng dải **1–99** (100–109 được dành riêng cho Netron, 110–118 cho các kiểu nội bộ, 119–126 cho các kiểu tích hợp ở trên; phạm vi hợp lệ là 0–127). Hàm callback `encode` **ghi vào buffer được cung cấp**; `decode` đọc từ đó:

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

Một `new Serializer()` khởi tạo trống — hãy gọi `registerCommonTypesFor` nếu bạn cũng cần các kiểu gốc. Đối với các giá trị cần hàm kiểm tra điều kiện tùy chỉnh thay vì constructor của lớp, hãy dùng `serializer.registerEncoder(id, check, encode)` đi kèm với `serializer.registerDecoder(id, decode)`. Bên nhận cần có đăng ký tương tự để giải mã kiểu dữ liệu đó chính xác.

## Đọc thông điệp {#safe-decoding--trydecode}

`tryDecode` đọc giá trị đầu tiên và trả về `{ value, bytesConsumed }`, trong đó `bytesConsumed` là độ dài byte chính xác của giá trị đã mã hóa đó. Hàm trả về `null` nếu dữ liệu đầu vào chưa đầy đủ hoặc gặp lỗi giải mã. Hãy dùng `decode` khi bạn cần ném ra lỗi đối với một khung dữ liệu hoàn chỉnh. Bên gọi sở hữu buffer đầu vào giữa các lần gọi và có thể cắt phần byte còn lại bằng `subarray(message.bytesConsumed)`. Ví dụ này dùng hai thông điệp hoàn chỉnh để làm rõ ranh giới giữa chúng.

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

Các hàm trợ giúp cấp cao nhất `decode` và `tryDecode` cũng tôn trọng vị trí đọc hiện tại (read offset) của một `SmartBuffer`. Hãy dùng `serializer.decode(cursor)` khi bạn muốn di chuyển con trỏ `SmartBuffer` tại chỗ trong lúc đọc.

## Đo lường hiệu năng {#performance}

Hãy benchmark đúng payload và runtime mà bạn triển khai. Một yêu cầu RPC ngắn, một tập hợp lớn và một phần mở rộng đã đăng ký sẽ đi qua các nhánh xử lý khác nhau. Gói này so sánh riêng biệt quá trình mã hóa và giải mã. Từ một bản checkout Omni đã build, chạy

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Các phép đo giải mã sử dụng đầu vào đã mã hóa sẵn. Hãy ghi lại phiên bản Node, khối lượng công việc và kích thước đầu ra khi so sánh hai bản chỉnh sửa.

## Bảo toàn lỗi qua vòng truyền {#error-round-trips}

`Error` (và các lớp con tiêu chuẩn của nó) được mã hóa bởi trình xử lý ext-type 126 tích hợp sẵn — `name`, `message`, `stack`, và mọi thuộc tính **riêng** tùy chỉnh đều được giữ nguyên:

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

Chuỗi stack phía máy chủ được bảo toàn — rất hữu ích cho việc gỡ lỗi phân tán. Lưu ý rằng constructor được đối chiếu với một bảng nhỏ gồm các lớp lỗi **tích hợp sẵn** (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`); một lớp tùy chỉnh `class FooError extends Error` sẽ truyền và khôi phục được dữ liệu cũng như `.name` của nó nhưng khi giải mã lại sẽ trở thành một `Error` thông thường, chứ không phải `FooError`. Không có phương thức `registerError` trên `Serializer`.

## SmartBuffer {#smartbuffer}

Trình tạo buffer tự động mở rộng nội bộ, được xuất từ đường dẫn con `./smart-buffer`:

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

Cung cấp các phương thức có định kiểu `writeXxx` / `readXxx` (UInt8/Int8, 16/32-bit BE, 64-bit BE qua `long`, float/double), các trình trợ giúp con trỏ/buffer (`roffset`, `woffset`, `length`, `skipRead`, `slice`, `toString`, `write`), `toBuffer()`, `getRemainingBuffer()`, cùng các constructor tĩnh `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Tự động mở rộng kích thước; không cần cấp phát trước.

## Giao diện API {#api-surface}

| Thành phần xuất | Mục đích sử dụng |
| --- | --- |
| `encode(value)` | Mã hóa một giá trị bằng bộ tuần tự hóa mặc định dùng chung. |
| `decode(bytes)` | Đọc một giá trị hoặc ném ra lỗi giải mã. |
| `tryDecode(bytes)` | Đọc một giá trị cùng số byte đã tiêu thụ chính xác `bytesConsumed`, hoặc trả về `null`. Xem [Đọc thông điệp](#safe-decoding--trydecode). |
| `serializer` | Truy cập bộ tuần tự hóa dùng chung và các phần mở rộng đã đăng ký trên đó. |
| `Serializer` | Tạo một registry codec độc lập bằng thành phần xuất có tên này. |
| `registerCommonTypesFor(instance)` | Đăng ký các phần mở rộng JavaScript phổ biến của gói trên một thực thể. |
| `SmartBuffer` | Xây dựng hoặc đọc các chuỗi byte. Nhập từ `@omnitron-dev/msgpack/smart-buffer`. |

## Nơi được sử dụng {#where-its-used-in-the-stack}

Bộ tuần tự hóa gói tin Netron của Titan và trình khách trình duyệt Netron đều cấu hình một `Serializer` với các codec mà các đầu bên kia dùng chung. Tầng gói tin cũng định nghĩa các tham chiếu dịch vụ và các lỗi có định kiểu. [Tuần tự hóa Netron](../titan/netron/serialization.md)

## Tương thích định dạng truyền {#spec-compliance}

Các đối tượng thuần mã hóa các khóa chuỗi có thể liệt kê (enumerable) của riêng chúng: tối đa 15 cặp dùng `fixmap`, từ 16 đến 65.535 dùng `map16`, và các đối tượng lớn hơn dùng `map32`. Các bài kiểm thử hai chiều bao phủ 65.535, 65.536 và 70.000 cặp với `@msgpack/msgpack`. [Các định dạng map của MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Một `Map` trong JavaScript sử dụng extension 124 và bảo toàn kiểu dữ liệu của các khóa. Các đầu bên kia dùng triển khai khác cần có các codec tương ứng cho các giá trị mở rộng của Omnitron.

## Khi nào dùng thay vì JSON {#when-to-use-vs-json}

| Dùng MessagePack | Dùng JSON |
| --------------- | -------- |
| RPC cần bảo toàn kiểu dữ liệu hai chiều | API HTTP dễ gỡ lỗi trên trình duyệt |
| Lưu trữ nơi kích thước là yếu tố quan trọng | Tệp cấu hình |
| Payload chứa nhiều dữ liệu nhị phân | Nhật ký (logs) dễ đọc cho con người |
| Đa ngôn ngữ và cần giữ nguyên cấu trúc | Chuẩn web (REST, GraphQL) |

Đối với chính Omnitron: MessagePack cho tầng truyền dẫn, JSON cho tầng cấu hình / kiểm tra trực quan bởi con người.

## Xem thêm {#see-also}

- [Các tầng truyền tải Netron](../frontend/netron/transports.md) — sử dụng gói này làm định dạng truyền mặc định
- [common](./common.md) — tiện ích cùng nhóm
- [eventemitter](./eventemitter.md) — được sử dụng cùng nhau trong titan-events
