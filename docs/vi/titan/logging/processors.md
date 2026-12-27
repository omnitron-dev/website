---
sidebar_position: 3
id: "vi/titan/logging/processors"
slug: "/vi/docs/titan/logging/processors"
title: "Bộ xử lý Log"
description: "Pipeline ILogProcessor (biến đổi / loại bỏ, kế thừa bởi child logger) và mối liên hệ với tùy chọn redact gốc của Pino."
locale: "vi"
canonicalId: "titan/logging/processors"
canonicalSha256: "3786fea705daab24"
---

# Bộ xử lý Log {#log-processors}

Đọc phần này trước: **các bộ xử lý (processor) là một pipeline hàm chạy trên hot-path.** Mọi `ILogProcessor` đã đăng ký đều chạy trên từng dòng log — thông qua hook `logMethod` của Pino, vốn được kế thừa bởi root logger **và** tất cả các child logger. Mỗi bộ xử lý sẽ **biến đổi** bản ghi (trả về đối tượng đã chỉnh sửa) hoặc **loại bỏ** hoàn toàn log đó (trả về `null`/`undefined`). Việc ẩn dữ liệu nhạy cảm (redaction) có hai hướng hoạt động: tùy chọn `redact` gốc của Pino (khuyến nghị cho việc ẩn theo đường dẫn đơn giản) và `RedactionProcessor` (cho logic biến đổi/loại bỏ tùy ý).

## Cách pipeline hoạt động {#how-the-pipeline-runs}

`LoggerService` cài đặt pipeline này dưới dạng hook `logMethod` của Pino khi khởi tạo root logger (hook `logMethod` trong `LoggerService.initialize`, `packages/titan/src/modules/logger/logger.service.ts`). Vì hook nằm trên root logger nên **mọi child logger đều kế thừa nó** — các bộ xử lý được áp dụng ở mọi nơi, không chỉ trên root.

Với mỗi lệnh gọi log, service sẽ dựng bản ghi mà các bộ xử lý nhìn thấy, chạy lần lượt từng bộ xử lý theo thứ tự, rồi loại bỏ log hoặc chuyển tiếp các trường (có thể đã được biến đổi) trở lại Pino (`LoggerService.runProcessors`). Cấu trúc bản ghi như sau:

```typescript
{
  level: '<string label>',   // e.g. 'info' — pino-managed, re-emitted by pino
  time:  1715800000000,      // ms epoch — pino-managed, re-emitted by pino
  ...childBindings,          // bindings from base / setContext / child()
  ...perCallFields,          // the object you passed: logger.info({ id }, …)
  msg:   'the message',      // present when a message was passed
  // err: <Error>            // present only for a top-level Error argument
}
```

Sau khi qua pipeline, `level`/`time`/`msg` sẽ bị lược bỏ trước khi gọi tiếp vì chúng **do pino quản lý** — pino sẽ tự xuất lại các giá trị riêng của nó (trong `runProcessors`). Một `Error` ở cấp cao nhất được giữ nguyên dưới dạng đối tượng gốc để bộ tuần tự hóa lỗi (error serialiser) gốc của Pino vẫn được áp dụng (cũng trong `runProcessors`).

**Luồng nhanh (Fast path).** Khi không có bộ xử lý nào được đăng ký, hook chỉ là một phép kiểm tra độ dài và truyền thẳng qua (lệnh return sớm `processors.length === 0` trong hook), do đó trường hợp thông thường vẫn giữ nguyên chi phí xử lý gốc của Pino — hoàn toàn không phát sinh thêm chi phí.

**Đăng ký động.** Danh sách bộ xử lý được đọc **theo tham chiếu trên mỗi log**, vì vậy việc gọi `LoggerService.addProcessor()` sau khi khởi tạo sẽ có hiệu lực ngay ở dòng log tiếp theo (`LoggerService.addProcessor`, với danh sách được đọc bên trong `runProcessors`). Bạn cũng có thể đăng ký ngay khi khởi động thông qua `LoggerModule.forRoot({ processors })`.

```typescript
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

// Transform: enrich every line with a static field
const RegionProcessor: ILogProcessor = {
  process(record) {
    record.region = process.env.REGION ?? 'unknown';
    return record;            // return the (modified) record to keep it
  },
};

// Drop: suppress health-check noise entirely
const DropHealthChecks: ILogProcessor = {
  process(record) {
    if (record.path === '/healthz') return null;  // null/undefined → log dropped
    return record;
  },
};

LoggerModule.forRoot({ processors: [RegionProcessor, DropHealthChecks] });
```

## Giao diện `ILogProcessor` {#the-ilogprocessor-interface}

```typescript
interface ILogProcessor {
  process(log: any): any | null;
}
```

Một bộ xử lý chỉ gồm một phương thức `process(log)` duy nhất trả về đối tượng log đã biến đổi, hoặc `null`/`undefined` để loại bỏ bản ghi (giao diện `ILogProcessor` trong `logger.types.ts`). Các bộ xử lý chạy theo thứ tự đăng ký; bộ xử lý đầu tiên trả về `null`/`undefined` sẽ ngắt mạch (short-circuit) toàn bộ phần còn lại và không xuất ra gì cả (`runProcessors`).

## Ẩn dữ liệu nhạy cảm (Redaction) {#redaction}

Việc ẩn dữ liệu nhạy cảm có hai hướng hoạt động — hãy chọn theo nhu cầu:

- **Tùy chọn `redact` (khuyến nghị cho việc ẩn theo đường dẫn đơn giản).** Cơ chế ẩn dữ liệu riêng của Pino, được cấu hình trên tùy chọn module, chạy bên trong quá trình tuần tự hóa (serialisation) của Pino trên hot path. Nó được tối ưu cho Pino và hỗ trợ ký tự đại diện `*` cũng như cú pháp ngoặc vuông. Xem chi tiết bên dưới.
- **Một bộ xử lý (cho logic biến đổi/loại bỏ tùy ý).** Sử dụng pipeline `ILogProcessor` khi bạn cần ẩn có điều kiện, logic liên trường, giá trị tính toán, hoặc loại bỏ bản ghi. `RedactionProcessor` tích hợp sẵn (bên dưới) là trường hợp đơn giản.

### `redact` (Pino gốc) {#redact-pino-native}

Thiết lập tùy chọn module `redact`. `LoggerService` chuyển thẳng tùy chọn này tới Pino khi khởi tạo root logger (`redact` trong `LoggerService.initialize`):

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

Đây là cơ chế ẩn dữ liệu riêng của Pino, vì vậy:

- Nó sử dụng **cú pháp đường dẫn của Pino**, bao gồm ký tự đại diện `*` và cú pháp ngoặc vuông (`headers["x-api-key"]`).
- Các giá trị khớp mặc định được thay thế bằng `[Redacted]`; Pino cũng hỗ trợ che bằng giá trị tùy chỉnh hoặc xóa hoàn toàn khóa thông qua dạng đối tượng (`{ paths, censor, remove }`).
- Nó chạy bên trong quá trình tuần tự hóa của Pino, ngay trên hot path thực tế, cho mọi dòng log — bao gồm cả các child logger.

Bạn cũng có thể cung cấp danh sách thông qua `ConfigService` dưới khóa `logger.redact`, khóa này được `LoggerService` đọc khi khởi động (trong `LoggerService.getConfiguration`). **Hãy cấu hình danh sách này cho từng ứng dụng** — Titan mặc định không ẩn bất kỳ trường nào (`redact: config.redact || []` trong `LoggerService.initialize`), vì dữ liệu nào được coi là nhạy cảm tùy thuộc vào từng dự án cụ thể.

> **Ẩn dữ liệu chỉ là lớp phòng vệ theo chiều sâu (defence-in-depth), không phải biện pháp kiểm soát chính.** Nó giúp bắt lại một trường vô tình lọt qua; chứ không phải lý do để ghi bí mật vào log. Ngay từ đầu đừng đưa thông tin xác thực vào lệnh gọi log.

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` được export và triển khai `ILogProcessor`. Hàm khởi tạo của nó nhận một tham số **theo vị trí** kiểu `string[]` gồm các đường dẫn phân tách bằng dấu chấm (không phải đối tượng tùy chọn), và `process()` duyệt qua từng đường dẫn để thay thế nút lá khớp bằng chuỗi nguyên văn `'[REDACTED]'`. Các đường dẫn chỉ hỗ trợ các đoạn phân tách bằng dấu chấm theo nghĩa đen — lớp này **không hỗ trợ ký tự đại diện `*`** (mã nguồn: `RedactionProcessor` trong `logger.module.ts`):

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

Khi được đăng ký qua `forRoot({ processors })`, nó **sẽ** ẩn dữ liệu trong log của bạn — nó chạy trên hot path giống như bất kỳ bộ xử lý nào khác. Hãy ưu tiên tùy chọn `redact` của Pino cho việc ẩn theo đường dẫn thông thường (nó được tối ưu cho Pino và hỗ trợ ký tự đại diện / chuỗi che tùy chỉnh); chỉ dùng đến processor khi bạn cần thêm sức mạnh của pipeline bộ xử lý (logic có điều kiện, loại bỏ bản ghi).

## Các cơ chế định hình khác {#other-shaping-mechanisms}

- **Để bổ sung** các trường tĩnh vào mọi dòng log, bạn cũng có thể dùng `base` (`forRoot({ base: { region, version } })`) hoặc `setContext(...)`, cả hai đều đi thẳng vào các binding của Pino — gọn nhẹ hơn nhiều so với viết một bộ xử lý khi giá trị trường là hằng số.
- **Để thêm ngữ cảnh theo từng request** (trace ID, user ID), hãy gắn một **child logger** — xem [Child Loggers](./child-loggers.md). Đây là cách làm chuẩn mực để đính kèm các trường theo từng phạm vi (scope).
- **Để lọc theo mức độ (level)**, hãy thiết lập mức log (`forRoot({ level })` hoặc `setLevel`); Pino sẽ loại bỏ các bản ghi dưới ngưỡng trước khi tuần tự hóa — tiết kiệm chi phí hơn so với dùng bộ xử lý loại bỏ chỉ để lọc mức log thuần túy.

## Đầu ra dễ đọc (Pretty output) {#pretty-output}

Đầu ra dễ đọc cho môi trường phát triển là trách nhiệm của Pino, không phải của bộ xử lý. Xem [Tổng quan về Logging](./overview.md) để biết cách module xử lý in định dạng đẹp (pretty-print thông qua pino-pretty) và cách lựa chọn giữa JSON và pretty.

## Các anti-pattern cần tránh {#anti-patterns}

- **Dùng bộ xử lý để loại bỏ bản ghi khi chỉ cần cắt theo level.** Để tắt toàn bộ một mức log, hãy thiết lập `level` — Pino loại bỏ các bản ghi dưới ngưỡng trước khi tuần tự hóa, nhẹ hơn việc chạy một bộ xử lý trả về `null`.
- **Thực hiện tác vụ nặng trong `process()`.** Hàm này chạy trên mọi dòng log (sau bộ lọc level). Hãy giữ nó thật gọn nhẹ; đẩy các tác vụ gửi log tốn kém sang một [transport](./transports.md), vốn chạy ngoài hot path.
- **Xem việc ẩn dữ liệu là lớp bảo vệ quyền riêng tư duy nhất.** Nó chỉ là lớp phòng vệ theo chiều sâu. Ngay từ đầu đừng ghi bí mật ra log.
- **Dùng bộ xử lý cho một trường hằng số.** Giá trị tĩnh nên đặt ở `base` hoặc `setContext`; giá trị theo từng phạm vi nên đặt trên một child logger, chứ không phải một phép biến đổi toàn cục.
