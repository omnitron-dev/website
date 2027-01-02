---
sidebar_position: 3
id: "vi/titan/logging/processors"
slug: "/vi/docs/titan/logging/processors"
title: "Bộ xử lý Log"
description: "Pipeline ILogProcessor (biến đổi / loại bỏ, kế thừa bởi logger con) và mối liên hệ với tính năng redact gốc của Pino."
locale: "vi"
canonicalId: "titan/logging/processors"
canonicalSha256: "e57ce9fba9181bb2"
---

# Bộ xử lý Log {#log-processors}

Hãy đọc phần này trước: **các processor là một pipeline dạng hàm chạy trên đường dẫn nóng (hot path).**
Mọi `ILogProcessor` đã đăng ký đều chạy trên từng dòng log — thông qua
hook `logMethod` của Pino, vốn được kế thừa bởi logger gốc **và**
tất cả các logger con. Mỗi processor sẽ **biến đổi** bản ghi
(trả về đối tượng đã chỉnh sửa) hoặc **loại bỏ** hoàn toàn log đó (trả về
`null`/`undefined`). Việc che dữ liệu nhạy cảm (redaction) có hai hướng xử lý hoạt động hiệu quả: tùy chọn
`redact` gốc của Pino (khuyên dùng cho việc che theo đường dẫn đơn giản) và
`RedactionProcessor` (dành cho logic biến đổi/loại bỏ tùy ý).

## Cách pipeline hoạt động {#how-the-pipeline-runs}

`LoggerService` cài đặt pipeline làm hook `logMethod` của Pino khi
khởi tạo logger gốc
(hook `logMethod` trong `LoggerService.initialize`,
`packages/titan/src/modules/logger/logger.service.ts`). Vì
hook nằm trên logger gốc, **mọi logger con đều kế thừa nó** —
các processor được áp dụng ở mọi nơi, không chỉ trên logger gốc.

Với mỗi lệnh gọi log, service sẽ dựng bản ghi mà các processor nhận được,
chạy tuần tự từng processor theo thứ tự, sau đó loại bỏ log hoặc chuyển tiếp
các trường (có thể đã được biến đổi) trở lại Pino
(`LoggerService.runProcessors`). Cấu trúc bản ghi có dạng:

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

Sau khi đi qua pipeline, `level`/`time`/`msg` bị lược bỏ trước khi gọi Pino
vì chúng được **quản lý bởi Pino** — Pino sẽ tự phát lại các giá trị của riêng nó
(trong `runProcessors`). Một `Error` ở cấp cao nhất được giữ nguyên dưới dạng
đối tượng gốc để bộ tuần tự hóa lỗi gốc của Pino vẫn áp dụng được
(cũng trong `runProcessors`).

**Đường dẫn nhanh (Fast path).** Khi chưa có processor nào được đăng ký, hook chỉ là một
bước kiểm tra độ dài và chuyển thẳng qua (lệnh return sớm `processors.length === 0` trong hook), nhờ vậy
trường hợp thông thường vẫn giữ nguyên mức chi phí gốc của Pino — không tốn thêm tài nguyên.

**Đăng ký động.** Danh sách processor được đọc **theo tham chiếu trên
mỗi log**, vì vậy gọi `LoggerService.addProcessor()` sau khi khởi tạo sẽ có hiệu lực
ngay từ dòng log tiếp theo (`LoggerService.addProcessor`, với danh sách được dùng bên trong
`runProcessors`). Bạn cũng có thể đăng ký lúc khởi động thông qua
`LoggerModule.forRoot({ processors })`.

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

## Interface `ILogProcessor` {#the-ilogprocessor-interface}

```typescript
interface ILogProcessor {
  process(log: any): any | null;
}
```

Một processor chỉ gồm một phương thức `process(log)` trả về
đối tượng log đã biến đổi, hoặc `null`/`undefined` để loại bỏ bản ghi
(interface `ILogProcessor` trong `logger.types.ts`). Các processor chạy theo thứ tự đăng ký;
processor đầu tiên trả về `null`/`undefined` sẽ ngắt mạch phần còn lại và
không phát ra log nào (`runProcessors`).

## Che dữ liệu nhạy cảm (Redaction) {#redaction}

Việc che dữ liệu nhạy cảm có hai hướng xử lý hoạt động hiệu quả — hãy chọn theo nhu cầu:

- **Tùy chọn `redact` (khuyên dùng để che theo đường dẫn đơn giản).** Cơ chế
  redaction của chính Pino, được cấu hình qua tùy chọn module, chạy bên trong quá trình
  tuần tự hóa của Pino trên đường dẫn nóng. Nó được tối ưu hóa cho Pino và hỗ trợ
  ký tự đại diện `*` cùng cú pháp dấu ngoặc vuông. Xem chi tiết bên dưới.
- **Dùng processor (cho logic biến đổi/loại bỏ tùy ý).** Sử dụng
  pipeline `ILogProcessor` khi bạn cần che có điều kiện,
  logic liên kết giữa nhiều trường, tính toán giá trị mới hoặc loại bỏ bản ghi.
  `RedactionProcessor` đi kèm sẵn (bên dưới) là trường hợp đơn giản.

### `redact` (gốc của Pino) {#redact-pino-native}

Thiết lập tùy chọn module `redact`. `LoggerService` chuyển thẳng tùy chọn này cho
Pino khi khởi tạo logger gốc (`redact` trong `LoggerService.initialize`):

```typescript
LoggerModule.forRoot({
  redact: ['password', 'token', 'apiKey', 'headers.authorization', '*.creditCard'],
})
```

Đây là cơ chế redaction của chính Pino, do đó:

- Nó sử dụng **cú pháp đường dẫn của Pino**, bao gồm ký tự đại diện `*` và cú pháp dấu ngoặc
  vuông (`headers["x-api-key"]`).
- Các giá trị khớp sẽ mặc định được thay bằng `[Redacted]`. Trong
  `ILoggerModuleOptions`, `redact` được định kiểu là `string[]` — hãy dùng một
  `ILogProcessor` tùy chỉnh nếu bạn cần chuỗi che tùy chỉnh hoặc xóa hẳn khóa (truyền dạng đối tượng
  `{ paths, censor, remove }` của Pino đòi hỏi ép kiểu tường minh).
- Nó chạy bên trong bước tuần tự hóa của Pino, ngay trên đường dẫn nóng thực tế, cho
  mọi dòng log — bao gồm cả các logger con.

Bạn cũng có thể cung cấp danh sách này thông qua `ConfigService` dưới
khóa `logger.redact`, khóa mà `LoggerService` đọc lúc khởi động
(trong `LoggerService.getConfiguration`). **Hãy thiết lập danh sách theo từng ứng dụng** — Titan mặc định không
che trường nào (`redact: config.redact || []` trong
`LoggerService.initialize`), vì dữ liệu nào được coi là nhạy cảm
còn tùy thuộc vào từng dự án.

> **Redaction là lớp phòng vệ chiều sâu, không phải biện pháp kiểm soát chính.** Nó giúp chặn lại
> một trường vô tình lọt qua; đây không phải là giấy phép để bạn log các bí mật.
> Ngay từ đầu đừng đưa thông tin xác thực vào lệnh gọi log.

### `RedactionProcessor` {#redactionprocessor}

`RedactionProcessor` được export sẵn và triển khai `ILogProcessor`. Hàm khởi tạo
của nó nhận một tham số **theo vị trí** kiểu `string[]` gồm các đường dẫn phân tách bằng dấu chấm (không phải
đối tượng tùy chọn), và `process()` duyệt qua từng đường dẫn rồi thay thế
nút lá khớp bằng chuỗi ký tự `'[REDACTED]'`. Đường dẫn chỉ là các
phân đoạn dấu chấm nguyên văn — lớp này **không hỗ trợ ký tự đại diện `*`**
(mã nguồn: `RedactionProcessor` trong `logger.module.ts`):

```typescript
import { RedactionProcessor } from '@omnitron-dev/titan/module/logger';

const p = new RedactionProcessor(['password', 'token', 'headers.authorization']);
p.process({ password: 'hunter2' }); // → { password: '[REDACTED]' }

// Registered as a processor, it now redacts every line on the log path:
LoggerModule.forRoot({ processors: [p] });
```

Khi được đăng ký qua `forRoot({ processors })`, nó **thực sự** che các log của bạn —
chạy trên đường dẫn nóng như mọi processor khác. Hãy ưu tiên tùy chọn `redact`
của Pino cho việc che theo đường dẫn thuần túy (đã được tối ưu cho Pino và hỗ trợ
ký tự đại diện / chuỗi che tùy chỉnh); chỉ tìm đến processor khi bạn cần thêm sức mạnh
của pipeline processor (logic có điều kiện, loại bỏ bản ghi).

## Các cơ chế định hình khác {#other-shaping-mechanisms}

- **Để làm giàu** mọi dòng log với các trường tĩnh, bạn cũng có thể dùng `base`
  (`forRoot({ base: { region, version } })`) hoặc `setContext(...)`,
  cả hai đều đi thẳng vào các binding của Pino — gọn nhẹ hơn dùng
  processor khi trường dữ liệu là hằng số.
- **Để thêm ngữ cảnh theo từng request** (trace ID, user ID), hãy gắn một **logger
  con** — xem [Logger con](./child-loggers.md). Đây là
  cách chuẩn mực để đính kèm các trường theo phạm vi.
- **Để lọc theo mức độ (level)**, hãy thiết lập mức log (`forRoot({ level })` hoặc
  `setLevel`); Pino sẽ loại bỏ các bản ghi dưới ngưỡng trước khi tuần tự hóa —
  tiết kiệm hơn một processor loại bỏ bản ghi nếu chỉ cần cắt theo level.

## Đầu ra dễ đọc (Pretty output) {#pretty-output}

Đầu ra dễ đọc cho môi trường dev là trách nhiệm của Pino, không phải của processor. Xem
[Tổng quan về Logging](./overview.md) để biết cách module xử lý in đẹp
(qua pino-pretty) và cách lựa chọn giữa JSON và pretty.

## Các anti-pattern cần tránh {#anti-patterns}

- **Dùng processor để loại bỏ khi chỉ cần lọc theo level.** Để ẩn
  toàn bộ một mức log, hãy đặt `level` — Pino loại bỏ các bản ghi dưới ngưỡng trước khi
  tuần tự hóa, rẻ hơn việc chạy một processor trả về `null`.
- **Thực hiện tác vụ nặng trong `process()`.** Nó chạy trên mọi dòng log (sau bộ lọc
  level). Hãy giữ nó nhẹ nhàng; đẩy việc gửi log tốn kém sang một
  [transport](./transports.md), vốn chạy tách khỏi đường dẫn nóng.
- **Coi redaction là lớp bảo vệ quyền riêng tư duy nhất.** Nó chỉ là lớp phòng vệ chiều sâu.
  Ngay từ đầu đừng log các thông tin bí mật.
- **Dùng processor cho một trường hằng số.** Giá trị tĩnh thuộc về
  `base` hoặc `setContext`; giá trị theo phạm vi thuộc về logger con,
  không phải một phép biến đổi toàn cục.
