---
sidebar_position: 1
id: "vi/titan/logging/overview"
slug: "/vi/docs/titan/logging/overview"
title: "Ghi log"
description: "Ghi log có cấu trúc dựa trên pino với child logger, transport và processor."
locale: "vi"
canonicalId: "titan/logging/overview"
canonicalSha256: "5fa5c172ad32410a"
---

# Ghi log {#logging}

`LoggerModule` là một trong hai module cốt lõi được tự động nạp cùng mọi
ứng dụng Titan (module còn lại là `ConfigModule`). Vô hiệu hóa bằng
`disableCoreModules: true` nếu bạn cần tự cung cấp module riêng.

```typescript
import {
  LoggerModule,
  LoggerService,
  ConsoleTransport,
  RedactionProcessor,
  Logger,
  Log,
  Monitor,
  LOGGER_TOKEN,
  LOGGER_SERVICE_TOKEN,
  type ILogger,
  type ILoggerOptions,
  type ILoggerModuleOptions,
  type ITransport,
  type ILogProcessor,
} from '@omnitron-dev/titan/module/logger';
```

## Giao diện `ILogger` {#the-ilogger-interface}

```typescript
interface ILogger {
  // Six levels (Pino-compatible). Each is overloaded: object-first
  // (Pino v9 style) or message-first.
  trace(obj: object, msg?: string, ...args: any[]): void;
  trace(msg: string, ...args: any[]): void;
  debug(obj: object, msg?: string, ...args: any[]): void;
  debug(msg: string, ...args: any[]): void;
  info(obj: object, msg?: string, ...args: any[]): void;
  info(msg: string, ...args: any[]): void;
  warn(obj: object, msg?: string, ...args: any[]): void;
  warn(msg: string, ...args: any[]): void;
  error(obj: object, msg?: string, ...args: any[]): void;
  error(msg: string, ...args: any[]): void;
  fatal(obj: object, msg?: string, ...args: any[]): void;
  fatal(msg: string, ...args: any[]): void;

  // Child logger with bound context
  child(bindings: object): ILogger;

  // Timing + level control
  time(label?: string): () => void;       // returns a stop() that logs elapsed ms
  isLevelEnabled(level: LogLevel): boolean;
  setLevel(level: LogLevel): void;
  getLevel(): LogLevel;
}
```

> **Sáu mức độ.** `ILogger` cung cấp đầy đủ bộ mức độ của Pino —
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`. `LogLevel` là
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`.

> **Chữ ký ưu tiên object.** Theo Pino v9, hãy truyền dữ liệu có cấu trúc
> **trước**, sau đó mới đến thông điệp: `logger.info({ userId }, 'login')`.
> Gọi chỉ với một chuỗi thuần cũng hoạt động: `logger.info('login')`.

## Cách sử dụng tối thiểu {#the-minimal-usage}

```typescript
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  // LOGGER_TOKEN yields an ILogger — the thing with the level methods.
  // `LoggerService` is the module facade and has no `.info()`; from it you
  // reach a logger through `.logger` or `.child({ … })`.
  constructor(@Inject(LOGGER_TOKEN) private readonly logger: ILogger) {}

  @Public()
  async findById(id: string) {
    this.logger.info({ id }, 'findById');   // object first, message second
    return this.repo.findById(id);
  }
}
```

Kết quả đầu ra (JSON, theo định dạng pino):

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## Tại sao cần logger có cấu trúc {#why-a-structured-logger}

Ba lý do:

1. **Khả năng tìm kiếm.** Một dòng log là một JSON object với các trường
   được đặt tên. `level=error service=users method=findById userId=u_42`
   có thể truy vấn được; còn chuỗi văn bản tự do thì không.
2. **Lan truyền ngữ cảnh.** Một child logger kế thừa ngữ cảnh của logger cha.
   Một logger theo phạm vi request tự động gắn thẻ mọi bản ghi log
   với trace ID, user ID và call ID.
3. **Hiệu năng.** Pino hoạt động bất đồng bộ và tránh tuần tự hóa JSON
   trong đường thực thi nóng (hot path).

## Thiết lập mức độ log {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Ghi đè mức độ theo từng ngữ cảnh thông qua child logger (`child` nhận vào
một object tùy chọn có bao gồm `level` trên pino).

## Định dạng đầu ra (JSON, hoặc dạng đẹp trong dev) {#output-format-json-or-pretty-in-dev}

Mặc định logger ghi ra **JSON có cấu trúc**, mỗi dòng một bản ghi —
đúng định dạng mà các công cụ thu thập log (Loki, ELK, Datadog) mong đợi. Hãy giữ nguyên cấu hình này trên môi trường production.

Để có đầu ra dễ đọc trên máy cục bộ, hãy bật `prettyPrint` (hoặc bí danh `pretty`,
hoặc khóa `logger.prettyPrint` của ConfigService). Khi đó logger sẽ sử dụng
[`pino-pretty`](https://github.com/pinojs/pino-pretty) — một dependency đã khai báo —
làm đích ghi stdout, tạo ra các dòng có màu sắc và dễ đọc cho người dùng.
pino-pretty ghi trực tiếp vào fd 1:

```typescript
LoggerModule.forRoot({
  prettyPrint: true,   // colorised human-readable output for dev
})
```

```yaml
# or via ConfigService
logger:
  prettyPrint: true
```

`LoggerService` chọn đầu ra dạng đẹp khi `prettyPrint === true`, khi
bí danh `pretty` là true, hoặc khi môi trường là `development` và
không có cờ nào bị đặt tường minh là `false`; ngược lại, nó giữ nguyên
JSON có cấu trúc (nhánh `prettyPrint` trong `LoggerService.initialize`,
`packages/titan/src/modules/logger/logger.service.ts`).
Hãy tắt tùy chọn này (dùng JSON) trên môi trường production để các công cụ thu thập log có thể phân tích từng dòng.

Bạn vẫn có thể dẫn đầu ra JSON qua `pino-pretty` ở bên ngoài nếu
muốn (`node dist/main.js | npx pino-pretty`), vì JSON của logger hoàn toàn
tương thích với `pino-pretty`.

## Các decorator {#decorators}

```typescript
import { Logger, Log, Monitor } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  @Logger() private readonly logger!: ILogger;          // property injection

  @Public()
  @Log()                                                 // auto-log entry/exit
  async findById(id: string) { /* … */ }

  @Public()
  @Monitor()                                             // track performance
  async heavyMethod(input: Input) { /* … */ }
}
```

## Tích hợp với tracing {#integration-with-tracing}

Nếu một ngữ cảnh trace đang hoạt động, mọi dòng log trong cùng phạm vi
bất đồng bộ có thể mang theo `traceId` và `spanId`. Kết nối tính năng này thông qua một
`ILogProcessor` đọc giá trị từ `currentTrace()`:

```typescript
import { currentTrace } from '@omnitron-dev/titan/tracing';
import type { ILogProcessor } from '@omnitron-dev/titan/module/logger';

const TraceContextProcessor: ILogProcessor = {
  process(record) {
    const trace = currentTrace();
    if (trace) {
      record.traceId = trace.traceId;
      record.spanId  = trace.spanId;
    }
    return record;
  },
};

LoggerModule.forRoot({ processors: [TraceContextProcessor] });
```

Đối chiếu các bản ghi log giữa các dịch vụ theo `traceId` trong công cụ tổng hợp log của bạn.

## Các hàm hỗ trợ {#helpers}

- `createNullLogger()` — trả về một `ILogger` loại bỏ
  mọi dữ liệu log. Hữu ích trong các bài kiểm thử.
- `isLogger(value)` — hàm kiểm tra kiểu (type guard).

## Các token {#tokens}

| Token                          | Mục đích                             |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | `ILogger` mặc định                   |
| `LOGGER_SERVICE_TOKEN`         | Lớp bao bọc `LoggerService`          |
| `LOGGER_OPTIONS_TOKEN`         | Gói tùy chọn đã phân giải            |
| `LOGGER_TRANSPORTS_TOKEN`      | Các transport đã đăng ký             |
| `LOGGER_PROCESSORS_TOKEN`      | Các processor đã đăng ký             |

## Đọc tiếp {#read-on}

- [Transports](./transports.md) — các đích ghi có thể cắm thêm (pluggable).
- [Processors](./processors.md) — pipeline chuyển đổi / lọc log.
- [Child Loggers](./child-loggers.md) — ngữ cảnh gắn kết sẵn.
