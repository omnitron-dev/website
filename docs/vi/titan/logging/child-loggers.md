---
sidebar_position: 4
id: "vi/titan/logging/child-loggers"
slug: "/vi/docs/titan/logging/child-loggers"
title: "Logger con"
description: "Gắn ngữ cảnh vào một thực thể logger — dịch vụ, yêu cầu, trace."
locale: "vi"
canonicalId: "titan/logging/child-loggers"
canonicalSha256: "067bdcc641444399"
---

# Logger con {#child-loggers}

Logger con là một logger được gắn thêm ngữ cảnh bổ sung. Mọi dòng
log được ghi thông qua logger con sẽ tự động mang theo các trường đã gắn.

Đây là cách đúng đắn để thêm các trường theo từng lần gọi hoặc từng yêu cầu mà không
phải lặp lại chúng ở mọi điểm gọi.

## Tạo một logger con {#creating-a-child}

```typescript
const child = this.logger.child({ requestId: 'r_42', userId: 'u_91' });

child.info('processing');
// → {"level":"info","requestId":"r_42","userId":"u_91","msg":"processing", …}

// Object-first when you have per-call fields:
child.error({ reason: 'db timeout' }, 'oops');
// → {"level":"error","requestId":"r_42","userId":"u_91","reason":"db timeout","msg":"oops", …}
```

Logger con sẽ mang theo các trường đã gắn mãi mãi. Hãy truyền nó xuống
các hàm trợ giúp, vào các dịch vụ khác, vào các trình xử lý hàng đợi — mọi dòng log
đi qua nó đều có cùng ngữ cảnh.

## Gắn ngữ cảnh theo từng dịch vụ {#per-service-binding-automatic}

Tiêm `ILogger` thông qua `LOGGER_TOKEN` (không phải `LoggerService`, vốn là
factory `ILoggerModule` cung cấp `create`, `child`, `setLevel` và `logger`)
và gắn một logger con cho dịch vụ một lần duy nhất trong hàm khởi tạo — không có cơ chế
tự động gắn tên lớp:

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }
  // this.log.info('hello') → {"service":"UsersService","msg":"hello"}
}
```

## Gắn ngữ cảnh theo từng lần gọi qua ngữ cảnh invocation và trace {#per-call-binding-via-context}

Bên trong bất kỳ trình xử lý Netron `@Public()` nào, hãy đọc ngữ cảnh cuộc gọi đang hoạt động từ
`getCurrentInvocationContext()` (`@omnitron-dev/titan/netron`) và span đang hoạt động
từ `currentTrace()` (`@omnitron-dev/titan/tracing`) để tạo một
logger con cho từng yêu cầu:

| Trường          | Nguồn                                   |
| --------------- | --------------------------------------- |
| `serviceName`   | `invocation?.serviceName`               |
| `methodName`    | `invocation?.methodName`                |
| `requestId`     | `invocation?.requestId`                 |
| `peerId`        | `invocation?.peerId`                    |
| `userId`        | `invocation?.auth?.userId`              |
| `traceId`       | `currentTrace()?.traceId`               |
| `spanId`        | `currentTrace()?.spanId`                |

```typescript
import { Service, Inject } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';
import { currentTrace } from '@omnitron-dev/titan/tracing';

@Service('users@1.0.0')
class UsersService {
  private readonly log: ILogger;

  constructor(@Inject(LOGGER_TOKEN) logger: ILogger) {
    this.log = logger.child({ service: 'UsersService' });
  }

  private requestLogger(): ILogger {
    const inv = getCurrentInvocationContext();
    const trace = currentTrace();
    return this.log.child({
      requestId: inv?.requestId,
      userId: inv?.auth?.userId,
      traceId: trace?.traceId,
      spanId: trace?.spanId,
    });
  }

  @Public()
  async findById(id: string) {
    const log = this.requestLogger();
    log.debug({ id }, 'looking up user');
    return { id };
  }
}
```

## Xuyên qua các ranh giới bất đồng bộ {#across-async-boundaries}

Logger con vượt qua các ranh giới bất đồng bộ chạy nền bằng cách *truyền tham chiếu*.
Nếu bạn khởi chạy một tác vụ nền bên ngoài vòng đời yêu cầu, hãy giữ lại
logger con đã gắn ngữ cảnh và truyền nó vào:

```typescript
const log = this.requestLogger();
void this.warmCache(id, log);
```

Đối với các chuỗi lời gọi trông giống đồng bộ trong cùng một yêu cầu, `currentTrace()` và
`getCurrentInvocationContext()` được lan truyền tự động thông qua `AsyncLocalStorage`.

## Không ghi log bằng logger gốc chưa gắn ngữ cảnh {#dont-pass-the-parent-logger}

Một sai lầm phổ biến là ghi log trực tiếp trên `ILogger` gốc mà không gắn
các trường dịch vụ hoặc yêu cầu — các bản ghi kết quả không mang theo `service`,
`requestId` hay `userId`, làm chậm quá trình phân loại sự cố. Hãy gắn một logger con cho dịch vụ trong
hàm khởi tạo và tạo logger con cho yêu cầu qua `getCurrentInvocationContext()`
và `currentTrace()` tại điểm đầu vào.

## Hiệu năng {#performance}

Việc tạo một logger con rất nhẹ (nó là bản sao nông các trường đã gắn
của logger cha). Chi phí ghi log qua logger con tương đương với ghi log
qua logger cha.

Một mẫu phổ biến trong các vòng lặp chặt:

```typescript
// Bind once outside the loop.
const itemLogger = log.child({ batch: 'b_42' });

for (const item of items) {
  itemLogger.debug({ id: item.id }, 'processing item');
}
```

Logger con chỉ được tạo một lần; mỗi lần ghi log có chi phí bình thường.

## Các phản mẫu {#anti-patterns}

- **Tạo lại cùng một logger con tĩnh ở mỗi lần gọi.** Hãy gắn
  `this.log = logger.child({ service: 'X' })` một lần trong hàm khởi tạo thay vì
  khởi tạo lại ở mỗi lần gọi phương thức.
- **Thay đổi các trường đã gắn sau khi gắn.** Các trường của logger con
  được đóng băng khi tạo. Để thay đổi ngữ cảnh, hãy tạo một logger con mới.
- **Ghi log qua `console.log`.** Bỏ qua framework — không có
  ngữ cảnh, không có mức log, không có định tuyến transport. Luôn sử dụng
  logger đã được tiêm vào.

→ Quay lại [Tổng quan về ghi log](./overview.md).
