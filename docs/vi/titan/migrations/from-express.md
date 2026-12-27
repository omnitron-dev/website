---
sidebar_position: 3
id: "vi/titan/migrations/from-express"
slug: "/vi/docs/titan/migrations/from-express"
title: "Chuyển đổi từ Express"
description: "Di chuyển một dịch vụ Express chạy trên Node thuần sang Titan."
locale: "vi"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "27575dbdc2c1ee69"
---

# Chuyển đổi từ Express {#from-express}

Các dịch vụ Express thường có một cấu trúc dễ nhận biết: một đối tượng
app, một chuỗi middleware, một hoặc hai tệp router, cấu hình cấp
tiến trình tùy biến qua `process.env`, và `console.log` để quan sát
trạng thái vận hành. Không có gì sai với cách làm đó cả — Titan chỉ
đổi phần đấu nối thủ công lấy một container có cấu trúc định sẵn.

Mục đích của trang này không phải là thuyết giảng vì sao một
framework lại tốt hơn; mà là chỉ cho bạn **bảng ánh xạ cụ thể
nhỏ nhất** giữa những gì bạn đã viết trong Express và phần tương đương
trong Titan, để bạn tự quyết định xem sự đánh đổi đó có đáng hay không.

## Tổng quan nhanh {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| Ứng dụng `express()`                 | `Application.create({ modules: [...] })`             |
| Middleware `app.use(mw)`             | Middleware Netron RPC qua `MiddlewarePipeline` HTTP  |
| `app.get('/path', handler)`          | Phương thức `@Service` kèm `@Public()`               |
| `req.body` / `req.query` / `req.params` | Các tham số phương thức thông thường              |
| `req.headers`                        | RPC `ExecutionContext` (xác thực, tracing)           |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | `LoggerService` tích hợp sẵn (dùng pino bên dưới)    |
| `helmet` / `cors` / `compression`    | Tùy chọn cấp transport hoặc middleware theo phương thức |
| `joi` / `ajv` / `class-validator`    | Schema Zod + `@Validate({ input: schema })`          |
| Middleware `error-handler`           | Các lớp con `TitanError` (tự động tuần tự hóa)       |
| `node-cron`                          | Decorator `@Cron(...)` của `titan-scheduler`         |
| `prom-client`                        | Các counter / gauge / histogram của `titan-metrics`  |
| `winston-loki` / xoay vòng tệp log   | Các transport của Logger (cấu hình theo lối khai báo) |
| Hàng đợi `bull` / `bullmq`           | `titan-notifications` (rotif) hoặc `titan-scheduler` |
| Kết nối `redis` thủ công             | `titan-redis` (cluster, sentinel, named instance)    |
| Handler tắt ứng dụng êm ả thủ công   | Vòng đời tích hợp sẵn (`OnStop` / `OnDestroy`)       |

## Một ví dụ cụ thể đặt cạnh nhau {#a-side-by-side-concrete-example}

Giả sử bạn có một endpoint REST nhỏ để tạo người dùng.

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
import { Application, Module, Service, Injectable, Inject }
  from '@omnitron-dev/titan';
import { Public, Validate } from '@omnitron-dev/titan/decorators';
import { z } from '@omnitron-dev/titan/validation';

const CreateUserSchema = z.object({ email: z.string().email() });
type  CreateUser       = z.infer<typeof CreateUserSchema>;

@Injectable()
class UserRepo { /* ... */ }

@Service('users@1.0.0')
class UsersService {
  constructor(private readonly repo: UserRepo) {}

  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: CreateUser) {
    return this.repo.create(input);
  }
}

@Module({ providers: [UserRepo, UsersService] })
class UsersModule {}

const app = await Application.create({ modules: [UsersModule] });
await app.start();
```

Những thứ bạn không còn phải tự viết nữa:

- **Phân tích body (Body parsing).** Tầng transport truyền sẵn cho bạn các tham số đã có kiểu dữ liệu.
- **Khối try/catch cho từng handler.** Chỉ cần ném ra một lỗi có kiểu xác định; framework sẽ tự tuần tự hóa lỗi đó trên đường truyền.
- **Ánh xạ mã trạng thái.** `Errors.notFound(...)` / `Errors.validation(...)` tự mang theo mã tương đương HTTP của riêng chúng.
- **Quản lý listen / cổng.** Được cấu hình theo lối khai báo trực tiếp trên Netron transport.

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

Những phần này thuộc về **transport** HTTP, không thuộc về service. Hãy cấu hình
trực tiếp trên HTTP transport của Netron:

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

### Ghi log yêu cầu {#logging-requests}

Express:

```typescript
app.use(morgan('combined'));
```

Titan: bật logger tích hợp sẵn, sau đó đăng ký một hàm
middleware ghi log yêu cầu trên `MiddlewarePipeline` của máy chủ HTTP:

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

→ Xem [Netron / Middleware](../netron/middleware.md) để nắm
đầy đủ giao ước middleware.

## Cấu hình {#configuration}

Thay thế các lần đọc `process.env` tùy tiện bằng một schema có kiểm tra hợp lệ. Bạn
sẽ có được sự an toàn kiểu dữ liệu và một nguồn chân lý duy nhất.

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
  schema:  AppConfigSchema,
  sources: [{ type: 'env', prefix: 'APP_' }],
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
// Titan
@Injectable()
class UsersService {
  constructor(private readonly logger: LoggerService) {}
  async create(input) {
    const user = await this.repo.create(input);
    this.logger.info({ id: user.id }, 'user created');
    return user;
  }
}
```

→ [`LoggerModule`](../modules/logger.mdx)

## Tắt ứng dụng êm ả {#graceful-shutdown}

Express đòi hỏi phải viết thủ công các handler cho `SIGTERM` / `SIGINT` và
điều phối `server.close()`. Titan xử lý việc này tự động:

```typescript
// Express
const server = app.listen(3000);
process.on('SIGTERM', () => server.close(() => process.exit(0)));
```

```typescript
// Titan
@Injectable()
class FlushBuffersOnShutdown implements OnStop {
  async onStop() { await this.bufferedWriter.flush(); }
}
```

`Application` sẽ đăng ký các signal handler, kích hoạt
`OnStop` → `OnDestroy` theo thứ tự phụ thuộc ngược, rồi thoát
một cách gọn gàng.

→ [Ứng dụng / Tắt ứng dụng](../application/shutdown.md)

## Tác vụ nền (cron, hàng đợi) {#background-work-cron-queues}

| Cách thiết lập trong Express             | Phần tương đương trong Titan               |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + handler thủ công           | `titan-scheduler` `@Cron('0 * * * *')`     |
| Hàng đợi `bullmq` + tiến trình worker    | Hạ tầng rotif của `titan-notifications`    |
| `setInterval` thủ công                   | `@Interval(60_000)`                        |
| `setTimeout` + tự quản lý trạng thái     | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx)
và [`NotificationsModule`](../modules/notifications.mdx).

## Thứ tự chuyển đổi — khuyến nghị {#migration-order--recommended}

1. **Khởi tạo vỏ bọc (Bootstrap).** Bọc ứng dụng `express()` của bạn bên trong một lớp vỏ Application
   chạy song song với nó — rồi chuyển dần từng endpoint sang.
2. **Cấu hình + logger.** Thay thế các lệnh đọc `process.env` và
   lời gọi `console.log`. Lợi ích thu được ngay lập tức (an toàn kiểu dữ liệu + log có
   cấu trúc).
3. **Một endpoint.** Chọn một endpoint ít rủi ro, chuyển nó thành một
   `@Service` kèm `@Public()`. Đặt phía trước nó một Express proxy mỏng
   nếu cần:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **Các thành phần dùng chung xuyên suốt.** Thay thế từng middleware (xác thực, giới hạn tần suất,
   metrics) bằng các module của Titan.
5. **Tác vụ nền.** Di chuyển các tác vụ cron / hàng đợi sang các module scheduler /
   notifications.
6. **Cắt bỏ hoàn toàn Express.** Khi toàn bộ các endpoint đã được chuyển đổi, hãy gỡ bỏ
   Express proxy và dùng trực tiếp Netron HTTP transport.

## Những gì bạn nhận được {#what-you-gain}

- **Kiểm tra hợp lệ, xử lý lỗi, ghi log, metrics là tính năng hạng nhất** — không phải
  thứ chắp vá thêm vào sau.
- **Tính linh hoạt về transport.** Cùng một service có thể chạy qua HTTP, WS,
  TCP, Unix mà không cần viết lại các handler.
- **DI thực thụ.** Kiểm thử dễ dàng hơn; tách bạch trách nhiệm rõ ràng hơn;
  hỗ trợ ghi đè theo ngữ cảnh cho các kịch bản multi-tenant.
- **Khả năng vận hành.** Tích hợp sẵn tắt ứng dụng êm ả, health probe,
  endpoint metrics và các ID có thể truy vết.

## Những gì bạn đánh đổi {#what-you-give-up}

- **Cảm giác "một tệp, một ứng dụng".** Các ứng dụng Titan có
  cấu trúc chặt chẽ. Nếu dịch vụ của bạn dưới 200 dòng Express,
  lợi ích về sự tiện lợi khi viết code sẽ không quá rõ rệt.
- **Quyền kiểm soát trực tiếp vòng đời request/response.** Bạn sẽ
  hiếm khi cần tới, nhưng nếu có nhu cầu (ví dụ: stream từng byte của một yêu cầu
  upload multipart), bạn sẽ phải dùng tới các điểm thoát ở cấp transport.
- **Phong cách code dùng nhiều decorator.** Nếu nhóm của bạn không thích dùng decorator,
  Titan sẽ mang lại cảm giác khá nặng nề.

## Xem thêm {#see-also}

- [Công thức / Bộ nhận Webhook](../recipes/webhook-receiver.md) —
  ví dụ tương đồng trực tiếp nhất với một dịch vụ Express nhỏ
- [Khái niệm / Mô hình tư duy](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — counter, gauge và histogram dành cho các dịch vụ chuyển đổi từ `prom-client`
