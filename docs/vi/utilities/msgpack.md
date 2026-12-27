---
sidebar_position: 5
id: "vi/utilities/msgpack"
slug: "/vi/docs/utilities/msgpack"
title: "Thư viện msgpack"
description: "Mã hóa các giá trị RPC nhị phân, đăng ký kiểu dữ liệu JavaScript và đọc các khung MessagePack."
locale: "vi"
canonicalId: "utilities/msgpack"
canonicalSha256: "c69910eff62db047"
---

# @omnitron-dev/msgpack {#omnitron-dev-msgpack}

```bash
pnpm add @omnitron-dev/msgpack
```

Netron sử dụng gói này để mã hóa các tham số và kết quả RPC. Bộ tuần tự hóa mặc định xử lý dữ liệu thuần túy và cung cấp các codec mở rộng cho các giá trị JavaScript như `Date`, `Map`, `Set` và `BigInt`.

## Lựa chọn định dạng truyền tải {#why-messagepack-not-json}

Hãy sử dụng MessagePack khi đầu bên kia kỳ vọng payload nhị phân hoặc cả hai bên cùng dùng chung các codec mở rộng. JSON thuận tiện cho cấu hình dễ đọc với con người, nhật ký (log) và các HTTP client. Đối với ranh giới giao tiếp đa ngôn ngữ, hãy thống nhất cách biểu diễn ngày tháng, số nguyên và các giá trị mở rộng với điểm cuối (endpoint) còn lại.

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
| `Error` (bao gồm các lớp con) | 126 | name + stack + message + các trường riêng (own-fields) tùy chỉnh |
| `Date` | 125 | uint64 ms epoch |
| `Map<K, V>` | 124 | Khóa có thể là bất kỳ kiểu nào mã hóa được |
| `Set<T>` | 123 | |
| `RegExp` | 121 | Source + flags |
| `BigInt` | 120 | Độ chính xác tùy ý (được mã hóa thành chuỗi) |
| `Long` | 119 | Số nguyên 64-bit thông qua thư viện `long` |
| `Buffer` | định dạng bin | Đầu vào nhị phân cho bộ mã hóa. Bộ giải mã cũng đọc các byte đã mã hóa từ một view `Uint8Array`. |

Được đăng ký bởi `registerCommonTypesFor()` trên `serializer` mặc định tại thời điểm import, vì vậy `encode`/`decode` xử lý chúng ngay lập tức mà không cần cấu hình thêm.

## Phần mở rộng tùy chỉnh {#custom-extensions}

Đăng ký kiểu của riêng bạn trên một `Serializer` với một id duy nhất. Các kiểu người dùng sử dụng **1–99** (100–109 được dành riêng cho Netron, 110–118 cho các kiểu nội bộ, 119–126 cho các kiểu tích hợp ở trên; phạm vi hợp lệ là 0–127). Hàm callback `encode` **ghi vào buffer được cung cấp**; `decode` đọc từ đó:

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

Một đối tượng `new Serializer()` thuần túy khởi tạo ở trạng thái trống — hãy gọi `registerCommonTypesFor` nếu bạn cũng cần các kiểu gốc. Bên nhận cần đăng ký tương tự để giải mã kiểu đó một cách chính xác.

## Đọc thông điệp {#safe-decoding--trydecode}

`tryDecode` đọc giá trị đầu tiên. Nó trả về `null` nếu đầu vào chưa hoàn chỉnh hoặc gặp lỗi giải mã. Hãy dùng `decode` khi bạn cần nhận lỗi cho một khung (frame) hoàn chỉnh. Bên gọi sở hữu buffer đầu vào giữa các lần gọi.

Trên nhánh `main`, `bytesConsumed` là độ dài của giá trị được mã hóa đầu tiên. Bên gọi có thể giữ lại các byte còn lại cho lần đọc tiếp theo. Ví dụ này sử dụng hai thông điệp hoàn chỉnh để ranh giới giữa chúng được hiển thị rõ ràng.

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

Với bản npm `0.4.12`, hãy truyền cho `tryDecode` từng khung hoàn chỉnh một. Phiên bản phát hành đó báo cáo độ dài của buffer được cung cấp. Trên nhánh `main`, các hàm trợ giúp cấp cao nhất cũng tôn trọng vị trí đọc (read offset) hiện tại của `SmartBuffer`. Hãy dùng `serializer.decode(cursor)` để dịch chuyển con trỏ khi bạn đọc.

## Đo lường hiệu năng {#performance}

Hãy đo hiệu năng (benchmark) trên đúng payload và runtime bạn triển khai. Một yêu cầu RPC ngắn, một tập hợp lớn và một phần mở rộng đã đăng ký sẽ thực thi các nhánh mã khác nhau. Gói này so sánh riêng biệt quá trình mã hóa và giải mã. Từ một bản checkout Omni đã được build, hãy chạy

```sh
node packages/msgpack/bench/mixed-workload.js
node packages/msgpack/bench/large-arrays.js
```

Các phép đo giải mã trên nhánh `main` sử dụng đầu vào đã được mã hóa sẵn. Hãy ghi lại phiên bản Node, khối lượng công việc (workload) và kích thước đầu ra khi so sánh hai phiên bản sửa đổi.

## Bảo toàn lỗi qua quá trình mã hóa và giải mã {#error-round-trips}

`Error` (và các lớp con chuẩn của nó) được mã hóa bởi trình xử lý kiểu mở rộng 126 tích hợp sẵn — `name`, `message`, `stack` và bất kỳ trường **riêng (own)** tùy chỉnh nào đều được bảo toàn:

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

Chuỗi stack phía máy chủ được bảo toàn — rất hữu ích cho việc gỡ lỗi phân tán. Lưu ý rằng hàm tạo (constructor) được đối chiếu với một bảng nhỏ gồm các lớp lỗi **tích hợp sẵn** (`Error`, `TypeError`, `RangeError`, `SyntaxError`, `ReferenceError`, `EvalError`, `URIError`); một lớp tùy chỉnh `class FooError extends Error` vẫn bảo toàn dữ liệu và `.name` qua quá trình mã hóa và giải mã nhưng khi giải mã sẽ trả về một `Error` thuần túy chứ không phải `FooError`. Không có phương thức `registerError` trên `Serializer`.

## SmartBuffer {#smartbuffer}

Trình xây dựng buffer tự động mở rộng nội bộ, được xuất từ đường dẫn con `./smart-buffer`:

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

Cung cấp các phương thức có kiểu `writeXxx` / `readXxx` (UInt8/Int8, 16/32-bit BE, 64-bit BE qua `long`, float/double) cùng với `toBuffer()`, `getRemainingBuffer()` và các hàm tạo tĩnh `SmartBuffer.wrap()` / `SmartBuffer.fromBuffer()`. Tự động mở rộng; không cần định kích thước trước.

## Giao diện API {#api-surface}

| Thành phần xuất (Export) | Công dụng |
| --- | --- |
| `encode(value)` | Mã hóa một giá trị bằng bộ tuần tự hóa mặc định dùng chung. |
| `decode(bytes)` | Đọc một giá trị hoặc ném ra lỗi giải mã. |
| `tryDecode(bytes)` | Đọc một giá trị và độ dài đã tiêu thụ của nó, hoặc trả về `null`. Xem [Đọc thông điệp](#safe-decoding--trydecode) để biết quy cách đóng khung theo từng phiên bản phát hành. |
| `serializer` | Truy cập bộ tuần tự hóa dùng chung và các phần mở rộng đã đăng ký của nó. |
| `Serializer` | Tạo một bộ đăng ký codec độc lập với thành phần xuất có tên này. |
| `registerCommonTypesFor(instance)` | Đăng ký các phần mở rộng JavaScript phổ biến của gói trên một thực thể. |
| `SmartBuffer` | Xây dựng hoặc đọc các chuỗi byte. Import từ `@omnitron-dev/msgpack/smart-buffer`. |

## Nơi sử dụng trong hệ thống {#where-its-used-in-the-stack}

Bộ tuần tự hóa gói tin Netron của Titan và trình khách trình duyệt Netron đều cấu hình một `Serializer` với các codec mà các đầu ngang hàng (peer) của chúng dùng chung. Tầng gói tin cũng định nghĩa các tham chiếu dịch vụ và các lỗi có kiểu. [Tuần tự hóa Netron](../titan/netron/serialization.md)

## Tính tương thích định dạng truyền tải {#spec-compliance}

Các đối tượng thuần túy mã hóa các khóa chuỗi riêng có thể liệt kê (own enumerable string keys) của chúng. Trên nhánh `main`, tối đa 15 cặp sử dụng `fixmap`, từ 16 đến 65.535 sử dụng `map16`, và các đối tượng lớn hơn sử dụng `map32`. Các bài kiểm thử hai chiều bao phủ 65.535, 65.536 và 70.000 cặp với `@msgpack/msgpack`. Mỗi nút ngang hàng Omnitron gửi hoặc nhận một map có trên 65.535 cặp cần có bản sửa lỗi từ nhánh `main`. [Các định dạng map của MessagePack](https://github.com/msgpack/msgpack/blob/master/spec.md#map-format-family)

Một `Map` trong JavaScript sử dụng phần mở rộng 124 và bảo toàn kiểu của các khóa. Các nút ngang hàng sử dụng triển khai khác cần có các codec tương ứng cho các giá trị mở rộng của Omnitron.

## Khi nào nên dùng so với JSON {#when-to-use-vs-json}

| Sử dụng MessagePack | Sử dụng JSON |
| --------------- | -------- |
| RPC cần bảo toàn kiểu dữ liệu qua quá trình truyền nhận | HTTP API có thể gỡ lỗi trực tiếp trên trình duyệt |
| Lưu trữ nơi kích thước dữ liệu là yếu tố quan trọng | Tệp cấu hình |
| Payload chứa nhiều dữ liệu nhị phân | Nhật ký (log) dễ đọc với con người |
| Giao tiếp đa ngôn ngữ cần bảo toàn cấu trúc | Chuẩn web (REST, GraphQL) |

Đối với chính Omnitron: MessagePack cho tầng truyền tải, JSON cho tầng cấu hình / kiểm tra bởi con người.

## Xem thêm {#see-also}

- [Các transport của Netron](../frontend/netron/transports.md) — sử dụng gói này làm định dạng truyền tải mặc định
- [common](./common.md) — tiện ích cùng nhóm
- [eventemitter](./eventemitter.md) — được sử dụng cùng nhau trong titan-events
