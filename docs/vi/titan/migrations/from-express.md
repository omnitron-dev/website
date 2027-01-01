---
sidebar_position: 3
id: "vi/titan/migrations/from-express"
slug: "/vi/docs/titan/migrations/from-express"
title: "Chuyển đổi từ Express"
description: "Chuyển đổi một dịch vụ Express thuần Node sang Titan."
locale: "vi"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "b773cbb24145eefe"
---

# Chuyển đổi từ Express {#from-express}

Các dịch vụ Express thường có một cấu trúc quen thuộc: một đối tượng
app, một chuỗi middleware, một hoặc hai tệp router, cấu hình
ở cấp tiến trình theo kiểu tùy biến qua `process.env`, và `console.log`
để quan sát hệ thống. Không có gì sai với cách làm đó — Titan chỉ
đánh đổi phần kết nối thủ công lấy một container có định hướng kiến trúc rõ ràng.

Mục đích của trang này không phải là thuyết giảng vì sao một
framework lại tốt hơn; mà là chỉ ra cho bạn **ánh xạ cụ thể nhỏ nhất**
giữa những gì bạn viết trong Express và phần tương đương của nó
trong Titan, để bạn có thể tự quyết định xem sự đánh đổi này có xứng đáng hay không.

## Tổng quan nhanh {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| Ứng dụng `express()`                 | `Application.create({ modules: [...] })`             |
| Middleware `app.use(mw)`             | Middleware RPC của Netron thông qua HTTP `MiddlewarePipeline` |
| `app.get('/path', handler)`          | Phương thức `@Service` với `@Public()`               |
| `req.body` / `req.query` / `req.params` | Các tham số phương thức thuần túy                 |
| `req.headers`                        | RPC `ExecutionContext` (xác thực, tracing)           |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | `LoggerService` tích hợp sẵn (dùng pino bên dưới)    |
| `helmet` / `cors` / `compression`    | Tùy chọn ở tầng transport hoặc middleware cho từng phương thức |
| `joi` / `ajv` / `class-validator`    | Schema Zod + `@Contract(...)` ở cấp lớp (tự động kiểm tra đầu vào RPC) hoặc `@Validate` cùng `ValidationMiddleware` |
| Middleware `error-handler`           | Các lớp con `TitanError` (tự động tuần tự hóa)       |
| `node-cron`                          | Decorator `@Cron(...)` của `titan-scheduler`         |
| `prom-client`                        | Counter / gauge / histogram của `titan-metrics`      |
| `winston-loki` / xoay vòng tệp log   | Các transport của logger (cấu hình theo kiểu khai báo) |
| Hàng đợi `bull` / `bullmq`           | `titan-notifications` (rotif) hoặc `titan-scheduler` |
| Kết nối `redis` thủ công             | `titan-redis` (cluster, sentinel, instance có tên)   |
| Các handler tắt ứng dụng an toàn thủ công | Vòng đời tích hợp sẵn (`OnDestroy` trên provider, `onStop` trên `@Module` / `app.onStop`) |

## Ví dụ cụ thể song song {#a-side-by-side-concrete-example}

Giả sử bạn có một endpoint REST nhỏ dùng để tạo người dùng.

```typescript
// Express — index.ts
import express from 'express';
import { z } from 'zod';

const app = express();
app.use(express.json());

const CreateUserSchema = z.object({ email: z.string().email() });

app.post('/users', async (req, res, next) => {
  try {
    const input = CreateUserSchema.parse(req.body);
    const user  = await repo.create(input);
    res.status(201).json(user);
  } catch (e) {
    next(e);
  }
});

app.use((err, _req, res, _next) => {
  if (err.name === 'ZodError') return res.status(400).json({ error: err.errors });
  console.error(err);
  res.status(500).json({ error: 'internal' });
});

app.listen(3000);
```

```typescript
// Titan — equivalent
import { Application, Module, Service, Injectable }
  from '@omnitron-dev/titan';
import { Contract, Public } from '@omnitron-dev/titan/decorators';
import { contract, z } from '@omnitron-dev/titan/validation';

const CreateUserSchema = z.object({ email: z.string().email() });
type  CreateUser       = z.infer<typeof CreateUserSchema>;

const UsersContract = contract(
  { create: { input: CreateUserSchema } },
  { name: 'users', version: '1.0.0' },
);

@Injectable()
class UserRepo { /* ... */ }

@Contract(UsersContract)          // place above @Service for automatic RPC input validation
@Service('users@1.0.0')
class UsersService {
  constructor(private readonly repo: UserRepo) {}

  @Public()
  async create(input: CreateUser) {
    return this.repo.create(input);
  }
}

@Module({ providers: [UserRepo, UsersService] })
class UsersModule {}

const app = await Application.create({ modules: [UsersModule] });
await app.start();
```

Những thứ bạn không cần tự viết nữa:

- **Phân tích cú pháp body.** Tầng transport sẽ truyền cho bạn các tham số đã có kiểu dữ liệu.
- **Khối try/catch cho từng handler.** Chỉ cần ném ra một lỗi có kiểu; framework sẽ tự tuần tự hóa nó qua đường truyền.
- **Ánh xạ mã trạng thái.** `Errors.notFound(...)` / `Errors.validation(...)` tự mang theo các mã HTTP tương đương của riêng chúng.
- **Quản lý listen / cổng.** Được cấu hình theo kiểu khai báo trên Netron transport.

## Ánh xạ middleware {#mapping-middleware}

### Xác thực {#authentication}

```typescript
// Express
app.use((req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer\s+/, '');
  if (!token) return res.status(401).end();
  req.user = verifyJwt(token);
  next();
});
```

```typescript
// Titan — use titan-auth
import { TitanAuthModule } from '@omnitron-dev/titan-auth';
import { Public, Auth } from '@omnitron-dev/titan/decorators';

@Module({
  imports: [TitanAuthModule.forRoot({ jwtSecret: env.JWT_SECRET })],
})
class AppModule {}

// In your service — @Auth declares the requirement; the verified
// AuthContext is carried on the RPC ExecutionContext, not a parameter.
@Service('users@1.0.0')
class UsersService {
  @Public()
  @Auth({ roles: ['user'] })
  async me() { /* … */ }
}
```

### CORS / Helmet / Compression {#cors--helmet--compression}

Những thành phần này thuộc về **transport** HTTP, không phải dịch vụ. Hãy cấu hình trực tiếp trên Netron HTTP transport:

```typescript
import { HttpTransport } from '@omnitron-dev/titan/netron/transport/http';

netron.registerTransport('http', () => new HttpTransport());
netron.registerTransportServer('http', {
  name: 'api-http',
  options: {
    port: 3000,
    cors: { origin: 'https://example.com' },
    // compression, helmet-style headers, etc.
  },
});
```

### Ghi log request {#logging-requests}

Express:

```typescript
app.use(morgan('combined'));
```

Titan: bật logger tích hợp sẵn, sau đó đăng ký một hàm middleware ghi log request trên `MiddlewarePipeline` của HTTP server:

```typescript
LoggerModule.forRoot({ level: 'info' });

// A middleware is a plain (ctx, next) function, registered on the
// pipeline — there is no netron.use().
const requestLogging: MiddlewareFunction = async (ctx, next) => {
  const t0 = performance.now();
  await next();
  logger.info({ method: ctx.methodName, ms: performance.now() - t0 });
};
pipeline.use(requestLogging);
```

→ Xem [Netron / Middleware](../netron/middleware.md) để biết
đầy đủ giao ước middleware.

## Cấu hình {#configuration}

Thay thế các lệnh đọc `process.env` tùy biến bằng một schema được kiểm tra tính hợp lệ. Bạn
sẽ có an toàn kiểu và một nguồn chân lý duy nhất.

```typescript
// Express — typical
const PORT      = parseInt(process.env.PORT ?? '3000', 10);
const REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';
```

```typescript
// Titan
import { ConfigModule } from '@omnitron-dev/titan/module/config';
import { z } from 'zod';

const AppConfigSchema = z.object({
  port:     z.coerce.number().default(3000),
  redisUrl: z.string().url(),
});

ConfigModule.forRoot({
  schema:            AppConfigSchema,
  validateOnStartup: true,
  sources:           [{ type: 'env', prefix: 'APP_' }],
});
```

→ [`ConfigModule`](../modules/config.mdx)

## Ghi log {#logging}

Bỏ `console.log` và `winston`:

```typescript
// Express
console.log(`[${new Date().toISOString()}] user created`, { id });
```

```typescript
// Titan — LoggerModule registers LOGGER_TOKEN and LOGGER_SERVICE_TOKEN (not the LoggerService class)
import { Inject, Injectable } from '@omnitron-dev/titan';
import { LOGGER_TOKEN, type ILogger } from '@omnitron-dev/titan/module/logger';

@Injectable()
class UsersService {
  constructor(@Inject(LOGGER_TOKEN) private readonly logger: ILogger) {}
  async create(input) {
    const user = await this.repo.create(input);
    this.logger.info({ id: user.id }, 'user created');
    return user;
  }
}
```

→ [`LoggerModule`](../modules/logger.mdx)

## Tắt ứng dụng an toàn {#graceful-shutdown}

Express yêu cầu tự viết các handler `SIGTERM` / `SIGINT` và
điều phối `server.close()`. Titan xử lý việc này tự động:

```typescript
// Express
const server = app.listen(3000);
process.on('SIGTERM', () => server.close(() => process.exit(0)));
```

```typescript
// Titan — providers implement OnDestroy (`onDestroy()`), while @Module classes and app.onStop() handle stop hooks
@Injectable()
class FlushBuffersOnShutdown implements OnDestroy {
  async onDestroy() { await this.bufferedWriter.flush(); }
}
```

`Application` sẽ đăng ký các signal handler, chạy `app.onStop()` và
các hook `onStop` của module, giải phóng các provider thông qua `onDestroy()`, và thoát
một cách sạch sẽ.

→ [Ứng dụng / Tắt ứng dụng](../application/shutdown.md)

## Tác vụ nền (cron, hàng đợi) {#background-work-cron-queues}

| Thiết lập Express                        | Tương đương trong Titan                    |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + handler thủ công           | `titan-scheduler` `@Cron('0 * * * *')`     |
| Hàng đợi `bullmq` + tiến trình worker    | Nền tảng rotif `titan-notifications`       |
| setInterval thủ công                     | `@Interval(60_000)`                        |
| `setTimeout` + theo dõi trạng thái thủ công | `@Timeout(5_000)`                       |

→ [`SchedulerModule`](../modules/scheduler.mdx)
và [`NotificationsModule`](../modules/notifications.mdx).

## Thứ tự chuyển đổi — khuyến nghị {#migration-order--recommended}

1. **Khởi tạo lớp vỏ.** Bọc ứng dụng `express()` của bạn bên trong một lớp vỏ `Application`
   chạy song song với nó — rồi dần dần chuyển từng endpoint sang.
2. **Cấu hình + logger.** Thay thế các lệnh đọc `process.env` và
   lời gọi `console.log`. Lợi ích đạt được ngay lập tức (an toàn kiểu + log
   có cấu trúc).
3. **Một endpoint.** Chọn một endpoint ít rủi ro, chuyển nó thành một
   `@Service` với `@Public()`. Đặt một proxy Express mỏng phía trước nó
   nếu cần:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Các mối quan tâm xuyên suốt.** Thay thế từng middleware (xác thực, giới hạn tốc độ,
   metrics) bằng các module của Titan.
5. **Tác vụ nền.** Chuyển các cron / hàng đợi sang các module scheduler /
   notifications.
6. **Ngắt kết nối hoàn toàn.** Khi tất cả endpoint đã được chuyển đổi xong, hãy gỡ bỏ
   proxy Express và sử dụng trực tiếp Netron HTTP transport.

## Những gì bạn nhận được {#what-you-gain}

- **Kiểm tra dữ liệu, lỗi, ghi log, metrics là thành phần hạng nhất** — không phải
  gắn chắp vá thêm vào.
- **Tính linh hoạt của transport.** Cùng một dịch vụ hoạt động qua HTTP, WS,
  TCP, Unix mà không cần viết lại handler.
- **DI thực thụ.** Kiểm thử dễ hơn; phân tách trách nhiệm rõ ràng hơn;
  hỗ trợ ghi đè theo ngữ cảnh cho các kịch bản đa đối tượng thuê (multi-tenant).
- **Khả năng vận hành.** Tắt ứng dụng an toàn tích hợp sẵn, health probe,
  endpoint metrics, và các ID phục vụ truy vết.

## Những gì bạn đánh đổi {#what-you-give-up}

- **Cảm giác "một tệp, một ứng dụng".** Các ứng dụng Titan có
  cấu trúc rõ ràng. Nếu dịch vụ của bạn chỉ dưới 200 dòng Express, lợi ích
  về tính tiện dụng là không quá lớn.
- **Quyền kiểm soát trực tiếp vòng đời request/response.** Bạn sẽ
  hiếm khi cần đến, nhưng nếu cần (ví dụ: stream dữ liệu upload multipart
  theo từng byte), bạn sẽ phải dùng tới các lối thoát ở tầng transport.
- **Phong cách mã nguồn nhiều decorator.** Nếu đội ngũ của bạn không thích dùng decorator,
  Titan sẽ mang lại cảm giác nặng nề.

## Xem thêm {#see-also}

- [Công thức / Bộ nhận webhook](../recipes/webhook-receiver.md) —
  ví dụ tương đồng trực tiếp nhất với một dịch vụ Express nhỏ
- [Khái niệm / Mô hình tư duy](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — counter, gauge và histogram cho các dịch vụ chuyển đổi từ `prom-client`
