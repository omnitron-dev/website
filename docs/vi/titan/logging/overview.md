---
sidebar_position: 1
id: "vi/titan/logging/overview"
slug: "/vi/docs/titan/logging/overview"
title: "Ghi log"
description: "Ghi log có cấu trúc dựa trên pino với child logger, transport và processor."
locale: "vi"
canonicalId: "titan/logging/overview"
canonicalSha256: "2f59ffee5f8c6920"
---

# Ghi log {#logging}

`LoggerModule` là một trong các dịch vụ lõi được tự động nạp cùng mọi
ứng dụng Titan (bên cạnh `ConfigModule` và singleton `Netron` `NETRON_TOKEN`).
Hãy tắt bằng `disableCoreModules: true` nếu bạn cần tự cung cấp triển khai riêng.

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
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`. `LogLevel` có kiểu
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`.

> **Chữ ký ưu tiên đối tượng (object-first).** Theo Pino v9, hãy truyền dữ liệu
> có cấu trúc **trước**, sau đó mới đến thông điệp: `logger.info({ userId }, 'login')`.
> Lời gọi chỉ truyền chuỗi đơn thuần cũng hoạt động: `logger.info('login')`.

## Cách dùng tối giản {#the-minimal-usage}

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

Kết quả đầu ra (JSON, định dạng theo pino):

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## Tại sao nên dùng logger có cấu trúc {#why-a-structured-logger}

Ba lý do:

1. **Khả năng tìm kiếm.** Một dòng log là một đối tượng JSON với các
   trường được đặt tên. `level=error service=users method=findById userId=u_42`
   có thể truy vấn được; còn một chuỗi văn bản tự do thì không.
2. **Lan truyền ngữ cảnh.** Một child logger kế thừa ngữ cảnh từ logger cha
   của nó. Một logger theo phạm vi request sẽ tự động gắn thẻ mọi dòng log
   với trace ID, user ID và call ID.
3. **Hiệu năng.** Pino hoạt động bất đồng bộ và tránh việc tuần tự hóa (serialisation) JSON
   trên đường dẫn nóng (hot path).

## Thiết lập mức độ log {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Ghi đè mức độ theo từng ngữ cảnh thông qua child logger — `ILogger.child(bindings)`
nhận một đối tượng bindings duy nhất, sau đó gọi `child.setLevel('debug')` trên
child logger được trả về.

## Định dạng đầu ra (JSON, hoặc định dạng đẹp trong môi trường dev) {#output-format-json-or-pretty-in-dev}

Mặc định, logger ghi **JSON có cấu trúc**, mỗi bản ghi trên một dòng —
đúng với định dạng mà các công cụ thu thập log (Loki, ELK, Datadog) mong đợi. Hãy giữ nguyên thiết lập này trên production.

Để có đầu ra dễ đọc hơn trên máy cục bộ, hãy đặt `prettyPrint: true` trong
`LoggerModule.forRoot(...)` (hoặc các khóa `ConfigService` là `logger.prettyPrint` / `logger.pretty`).
Khi đó logger sẽ sử dụng [`pino-pretty`](https://github.com/pinojs/pino-pretty) — một dependency đã khai báo sẵn — làm đích stdout, tạo ra các dòng log có màu sắc và dễ đọc cho con người. pino-pretty ghi trực tiếp ra fd 1:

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

`LoggerService` chỉ chọn đầu ra định dạng đẹp (`prettyDecision()`) **khi stdout
là một TTY (`process.stdout.isTTY === true`)** và `prettyPrint === true`,
`pretty === true`, hoặc `environment === 'development'` (với điều kiện không có cờ nào đặt thành
`false`). Khi stdout **không** phải là TTY (pipe, daemon, container Docker
không có TTY), `LoggerService` luôn từ chối đầu ra định dạng đẹp và giữ nguyên
JSON có cấu trúc (đồng thời ghi một thông báo duy nhất một lần nếu đầu ra định dạng đẹp được yêu cầu tường minh). Dấu thời gian ở chế độ định dạng đẹp sử dụng UTC (`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`).
Hãy tắt đầu ra định dạng đẹp trên production để các công cụ thu thập log có thể phân tích từng dòng.

Bạn vẫn có thể pipe đầu ra JSON qua `pino-pretty` từ bên ngoài nếu
muốn (`node dist/main.js | npx pino-pretty`), vì JSON của logger
tương thích với `pino-pretty`.

## Decorator {#decorators}

```typescript
import { Logger, Log, Monitor } from '@omnitron-dev/titan/module/logger';

@Service({ name: 'users' })
class UsersService {
  @Logger() private readonly logger!: ILogger;          // lazy property injection

  @Public()
  @Log()                                                 // auto-log entry/exit
  async findById(id: string) { /* … */ }

  @Public()
  @Monitor()                                             // track performance
  async heavyMethod(input: Input) { /* … */ }
}
```

`@Logger(name?)` phân giải `LOGGER_SERVICE_TOKEN` **một cách lười (lazy)** thông qua tham chiếu ngược
tới container trong lần truy cập thuộc tính đầu tiên và gắn tên `name || this.constructor.name`.
Nếu thuộc tính được đọc bên trong constructor *trước khi* container gắn kết
vào thực thể (instance), nó sẽ trả về một null logger không được lưu vào cache (các lần đọc sau khi khởi tạo xong
sẽ phân giải và lưu cache child logger thực).

## Tích hợp với tracing {#integration-with-tracing}

Nếu một ngữ cảnh trace đang hoạt động, mọi dòng log trong cùng phạm vi
bất đồng bộ có thể mang theo `traceId` và `spanId`. Kết nối việc này thông qua một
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

Đối chiếu các log giữa các dịch vụ theo `traceId` trong trình tổng hợp log của bạn.

## Hàm hỗ trợ {#helpers}

- `createNullLogger()` — trả về một `ILogger` loại bỏ
  mọi thứ. Hữu ích trong các bài kiểm thử.
- `isLogger(value)` — hàm kiểm tra kiểu (type guard).

## Token {#tokens}

| Token                          | Mục đích                             |
| ------------------------------ | ------------------------------------ |
| `LOGGER_TOKEN`                 | `ILogger` mặc định                   |
| `LOGGER_SERVICE_TOKEN`         | Lớp bọc `LoggerService`              |
| `LOGGER_OPTIONS_TOKEN`         | Gói tùy chọn đã phân giải            |
| `LOGGER_TRANSPORTS_TOKEN`      | Các transport đã đăng ký             |
| `LOGGER_PROCESSORS_TOKEN`      | Các processor đã đăng ký             |

## Đọc tiếp {#read-on}

- [Transport](./transports.md) — các đích xuất log có thể cắm thêm (pluggable).
- [Processor](./processors.md) — luồng xử lý biến đổi / lọc log.
- [Child Logger](./child-loggers.md) — ngữ cảnh được ràng buộc sẵn.
