---
sidebar_position: 4
id: "vi/titan/logging/child-loggers"
slug: "/vi/docs/titan/logging/child-loggers"
title: "Logger con"
description: "Gắn ngữ cảnh vào một instance logger — service, request, trace."
locale: "vi"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "eeb70c0f00aab10e"
---

# Logger con {#child-loggers}

Logger con (child logger) là một logger được gắn thêm ngữ cảnh (context) vào bên trong. Mọi dòng log được ghi thông qua logger con sẽ tự động mang theo các trường đã được gắn này.

Đây là cách chuẩn để bổ sung các trường theo từng lần gọi hoặc từng request mà không phải lặp lại chúng ở mọi nơi gọi log.

## Tạo logger con {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

Logger con sẽ mang theo các trường đã gắn trong suốt vòng đời của nó. Hãy truyền nó xuống các hàm helper, vào các service khác hoặc vào các queue handler — mọi dòng log đi qua nó đều có chung ngữ cảnh đó.

## Tự động gắn theo từng service {#per-service-binding-automatic}

Mỗi `LoggerService` được inject vào một class `@Service` đều tự động là một logger con được gắn với `service: <ClassName>`:

```typescript
@Service('users@1.0.0')
class UsersService {
  constructor(private readonly logger: LoggerService) {}
  // logger.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

Bạn không cần phải tự thiết lập điều này; framework sẽ tự động kết nối giúp bạn.

## Gắn theo từng lần gọi qua context {#per-call-binding-via-context}

Đối với các lệnh gọi Netron, một logger theo phạm vi request (request-scoped) luôn sẵn sàng trong `NetronContext`. Nó đã được gắn sẵn:

| Trường          | Nguồn                                   |
| --------------- | --------------------------------------- |
| `service`       | Định danh của service                   |
| `method`        | Phương thức đang được gọi               |
| `traceId`       | Ngữ cảnh trace                          |
| `spanId`        | Ngữ cảnh trace                          |
| `requestId`     | Được tạo mới cho mỗi lần gọi            |
| `userId`        | Ngữ cảnh xác thực (nếu đã xác thực)     |

Sử dụng nó thông qua `@Context()`:

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  ctx.logger.debug({ id }, 'looking up user');
  return this.repo.findById(id);
}
```

Mọi dòng log từ phương thức này đều mang theo ngữ cảnh của request — không cần truyền thủ công.

## Xuyên qua các ranh giới bất đồng bộ {#across-async-boundaries}

Logger con đi qua các ranh giới bất đồng bộ bằng cách *truyền tham chiếu*. Chúng không tự động lan truyền qua `AsyncLocalStorage` (không giống như trace context). Nếu bạn khởi chạy một tác vụ chạy nền, hãy truyền logger theo:

```typescript
@Public()
async findById(id: string, @Context() ctx: NetronContext) {
  const logger = ctx.logger;        // capture
  void this.warmCache(id, logger);  // pass into the task
  return this.repo.findById(id);
}

private async warmCache(id: string, logger: ILogger) {
  logger.debug({ id }, 'warming cache');
  // …
}
```

Để lan truyền qua các chuỗi lời gọi sâu nơi việc truyền tham số trở nên bất tiện, hãy sử dụng tính năng tích hợp trace — các dòng log sẽ tự động mang theo `traceId` và `spanId` từ trace context đang hoạt động.

## Không truyền logger cha {#dont-pass-the-parent-logger}

Một lỗi phổ biến:

```typescript
// Wrong — uses the unbound parent.
@Public()
async findById(id: string) {
  this.logger.info({ id }, 'looking up');   // no requestId, no traceId
}
```

Hãy inject `@Context()` và dùng `ctx.logger` thay thế. Logger cha `this.logger` không có ngữ cảnh của từng lần gọi.

## Hiệu năng {#performance}

Việc tạo một logger con rất nhẹ (chỉ là một bản sao nông của các trường đã gắn trên logger cha). Chi phí ghi log qua logger con tương đương với ghi log qua logger cha.

Một mẫu phổ biến trong các vòng lặp dày đặc:

```typescript
// Bind once outside the loop.
const itemLogger = ctx.logger.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

Logger con chỉ được tạo một lần; mỗi lần ghi log có chi phí bình thường.

## Các phản mẫu (Anti-patterns) {#anti-patterns}

- **Tạo lại cùng một logger con ở mỗi lần gọi.** Nếu bạn thấy mình phải viết `this.logger.child({ service: 'X' })` ở khắp mọi nơi, đó chính là thứ mà `@Context()` đã cung cấp sẵn cho bạn.
- **Thay đổi các trường đã gắn sau khi gắn.** Các trường của logger con bị đóng băng tại thời điểm khởi tạo. Để thay đổi ngữ cảnh, hãy tạo một logger con mới.
- **Ghi log bằng `console.log`.** Việc này bỏ qua hoàn toàn framework — không có ngữ cảnh, không có log level, không có định tuyến transport. Luôn sử dụng logger được inject.

→ Quay lại [Tổng quan về Logging](./overview.md).
