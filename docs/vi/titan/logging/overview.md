---
sidebar_position: 1
id: "vi/titan/logging/overview"
slug: "/vi/docs/titan/logging/overview"
title: "Ghi log"
description: "Ghi log có cấu trúc dựa trên pino với child logger, transport và processor."
locale: "vi"
canonicalId: "titan/logging/overview"
canonicalSha256: "1c3df92c5ea9f048"
---

# Ghi log {#logging}

`LoggerModule` là một trong các dịch vụ cốt lõi được tự động tải cùng mọi ứng dụng
Titan (bên cạnh `ConfigModule` và singleton `Netron` `NETRON_TOKEN`).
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

> **Sáu mức log.** `ILogger` cung cấp đầy đủ bộ mức của Pino —
> `trace`, `debug`, `info`, `warn`, `error`, `fatal`. `LogLevel` là
> `'fatal' | 'error' | 'warn' | 'info' | 'debug' | 'trace' | 'silent'`.

> **Chữ ký ưu tiên đối tượng (object-first).** Theo quy ước của Pino v9, hãy truyền dữ liệu
> có cấu trúc **trước**, sau đó mới đến thông điệp: `logger.info({ userId }, 'login')`.
> Lời gọi chỉ với chuỗi thuần túy vẫn hoạt động: `logger.info('login')`.

## Cách dùng tối thiểu {#the-minimal-usage}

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

Đầu ra (JSON, với định dạng pino):

```json
{"level":"info","time":"2026-05-15T20:00:00.000Z","service":"users","msg":"findById","id":"u_42"}
```

## Vì sao nên dùng logger có cấu trúc {#why-a-structured-logger}

Có ba lý do:

1. **Khả năng tìm kiếm.** Một dòng log là một đối tượng JSON với các trường
   được đặt tên. `level=error service=users method=findById userId=u_42`
   có thể truy vấn được; còn một chuỗi văn bản tự do thì không.
2. **Truyền ngữ cảnh.** Một child logger kế thừa ngữ cảnh từ logger cha của
   nó. Một logger theo phạm vi yêu cầu (request-scoped) tự động gắn thẻ mọi
   bản ghi log với trace ID, user ID và call ID.
3. **Hiệu năng.** Pino hoạt động bất đồng bộ và tránh tuần tự hóa JSON
   trên đường dẫn nóng (hot path).

## Thiết lập mức log {#setting-the-level}

```typescript
LoggerModule.forRoot({
  level: process.env.LOG_LEVEL ?? 'info',
})
```

Ghi đè mức log theo từng ngữ cảnh thông qua child logger (`child` chấp nhận
một gói tùy chọn bao gồm `level` trên pino).

## Định dạng đầu ra (JSON, hoặc định dạng đẹp trong môi trường dev) {#output-format-json-or-pretty-in-dev}

Mặc định, logger ghi ra **JSON có cấu trúc**, mỗi bản ghi trên một dòng —
đúng định dạng mà các công cụ thu thập log (Loki, ELK, Datadog) mong đợi. Hãy giữ cấu hình này trong môi trường production.

Để đầu ra dễ đọc hơn cho người dùng trên máy cục bộ, hãy đặt `prettyPrint` (hoặc bí danh
`pretty`, hoặc khóa ConfigService `logger.prettyPrint`). Khi đó, logger
sử dụng [`pino-pretty`](https://github.com/pinojs/pino-pretty) — một dependency đã được
khai báo sẵn — làm đích ghi stdout, tạo ra các dòng có màu sắc và
dễ đọc. pino-pretty ghi trực tiếp vào fd 1:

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

`LoggerService` chỉ chọn đầu ra dạng đẹp (`prettyDecision()`) **khi stdout
là một TTY (`process.stdout.isTTY === true`)** và thỏa mãn một trong các điều kiện `prettyPrint === true`,
`pretty === true`, hoặc `environment === 'development'` (trong đó không có cờ nào được đặt là
`false`). Khi stdout **không** phải TTY (pipe, daemon, container Docker
không có TTY), `LoggerService` luôn từ chối đầu ra dạng đẹp và giữ nguyên
JSON có cấu trúc (đồng thời ghi một thông báo một lần nếu đầu ra dạng đẹp được yêu cầu
tường minh). Dấu thời gian dạng đẹp sử dụng UTC (`translateTime: 'UTC:yyyy-mm-dd HH:MM:ss.l'`).
Hãy tắt đầu ra dạng đẹp trong môi trường production để các công cụ thu thập log có thể phân tích cú pháp từng dòng.

Bạn vẫn có thể chuyển hướng đầu ra JSON qua `pino-pretty` từ bên ngoài nếu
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

`@Logger(name?)` phân giải `LOGGER_SERVICE_TOKEN` **một cách lười biếng (lazily)** thông qua
tham chiếu ngược tới container trong lần truy cập thuộc tính đầu tiên và gắn tên `name || this.constructor.name`.
Nếu thuộc tính được đọc bên trong constructor *trước khi* container gắn
vào thực thể (instance), nó sẽ trả về một null logger không được lưu đệm (các lần đọc tiếp theo sau khi khởi tạo xong
sẽ phân giải và lưu đệm child logger thực sự).

## Tích hợp với tracing {#integration-with-tracing}

Nếu một ngữ cảnh trace đang hoạt động, mọi dòng log trong cùng phạm vi bất đồng bộ
đều có thể mang `traceId` và `spanId`. Hãy kết nối cơ chế này thông qua một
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

Liên kết các bản ghi log giữa các dịch vụ theo `traceId` trong trình tổng hợp log của bạn.

## Hàm trợ giúp {#helpers}

- `createNullLogger()` — trả về một `ILogger` loại bỏ mọi thứ.
  Hữu ích trong các bài kiểm thử.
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

- [Transports](./transports.md) — các đích ghi có thể cắm thêm (pluggable).
- [Processors](./processors.md) — pipeline biến đổi / lọc.
- [Child Loggers](./child-loggers.md) — ngữ cảnh được ràng buộc.
