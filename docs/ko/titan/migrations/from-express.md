---
sidebar_position: 3
id: "ko/titan/migrations/from-express"
slug: "/ko/docs/titan/migrations/from-express"
title: "Express에서 마이그레이션"
description: "일반 Node.js Express 서비스를 Titan으로 마이그레이션하는 방법을 안내합니다."
locale: "ko"
canonicalId: "titan/migrations/from-express"
canonicalSha256: "e006399364e119ff"
---

# Express에서 마이그레이션 {#from-express}

Express 서비스는 대개 비슷한 형태를 띱니다. 앱 객체, 미들웨어 스택, 라우터 파일 한두 개, `process.env`를 통한 임시적인 프로세스 수준 설정, 그리고 관측 가능성(observability)을 위한 `console.log`로 구성되곤 합니다. 이런 방식 자체가 잘못된 것은 아닙니다. 다만 Titan은 수동 연결(wiring) 대신 체계가 잡힌(opinionated) 컨테이너를 제공합니다.

이 문서의 목적은 프레임워크가 왜 더 나은지 설교하는 것이 아닙니다. 여러분이 Express로 작성한 코드와 Titan에서 그에 대응하는 코드 간의 **가장 작고 구체적인 매핑**을 보여 드림으로써, 이러한 전환이 가치가 있는지 직접 판단하실 수 있도록 돕는 데 있습니다.

## 한눈에 보기 {#at-a-glance}

| Express                              | Titan                                                |
| ------------------------------------ | ---------------------------------------------------- |
| `express()` 앱                      | `Application.create({ modules: [...] })`             |
| `app.use(mw)` 미들웨어             | HTTP `MiddlewarePipeline`을 통한 Netron RPC 미들웨어 |
| `app.get('/path', handler)`          | `@Public()`이 적용된 `@Service` 메서드                   |
| `req.body` / `req.query` / `req.params` | 일반 메서드 인자                            |
| `req.headers`                        | RPC `ExecutionContext` (인증, 트레이싱)               |
| `process.env`                        | `ConfigModule.forRoot({ schema, sources })`          |
| `console.log` / `winston` / `pino`   | 내장 `LoggerService` (내부적으로 pino 사용)       |
| `helmet` / `cors` / `compression`    | 트랜스포트 수준 옵션 또는 메서드별 미들웨어     |
| `joi` / `ajv` / `class-validator`    | Zod 스키마 + 클래스 수준 `@Contract(...)` (자동 RPC 입력 검증) 또는 `ValidationMiddleware`와 함께 `@Validate` 사용 |
| `error-handler` 미들웨어           | `TitanError` 서브클래스 (자동 직렬화)            |
| `node-cron`                          | `titan-scheduler` `@Cron(...)` 데코레이터             |
| `prom-client`                        | `titan-metrics` 카운터 / 게이지 / 히스토그램       |
| `winston-loki` / 파일 로테이션       | 로거 트랜스포트 (선언적으로 구성)         |
| `bull` / `bullmq` 큐             | `titan-notifications` (rotif) 또는 `titan-scheduler`   |
| 수동 `redis` 연결            | `titan-redis` (클러스터, sentinel, 이름 지정 인스턴스)  |
| 수동 우아한 종료(graceful shutdown) 핸들러    | 내장 수명 주기 (프로바이더의 `OnDestroy`, `@Module`의 `onStop` / `app.onStop`) |

## 나란히 비교하는 구체적 예시 {#a-side-by-side-concrete-example}

사용자를 생성하는 작은 REST 엔드포인트가 있다고 가정해 보겠습니다.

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

더 이상 직접 작성하지 않아도 되는 부분:

- **요청 본문 파싱(Body parsing).** 트랜스포트 계층이 타입이 지정된 인자를 직접 전달해 줍니다.
- **핸들러별 try/catch.** 타입이 지정된 에러를 throw하기만 하면 프레임워크가 와이어(wire) 포맷으로 직렬화합니다.
- **상태 코드 매핑.** `Errors.notFound(...)` / `Errors.validation(...)`가 자체 HTTP 대응 코드를 포함하고 있습니다.
- **Listen / 포트 관리.** Netron 트랜스포트에서 선언적으로 구성합니다.

## 미들웨어 매핑 {#mapping-middleware}

### 인증 {#authentication}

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

이 기능들은 서비스가 아니라 HTTP **트랜스포트**에 속합니다. Netron HTTP 트랜스포트에 직접 구성하세요:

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

### 요청 로깅 {#logging-requests}

Express:

```typescript
app.use(morgan('combined'));
```

Titan: 내장 로거를 활성화한 다음, HTTP 서버의 `MiddlewarePipeline`에 요청 로깅 미들웨어 함수를 등록합니다:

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

→ 전체 미들웨어 계약은 [Netron / 미들웨어](../netron/middleware.md)를 참고하세요.

## 설정 {#configuration}

임시적인 `process.env` 참조를 검증된 스키마로 대체하세요. 타입 안전성과 단일 진실 공급원(single source of truth)을 확보할 수 있습니다.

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

## 로깅 {#logging}

`console.log`와 `winston`을 걷어냅니다:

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

## 우아한 종료 {#graceful-shutdown}

Express에서는 `SIGTERM` / `SIGINT` 핸들러와 `server.close()` 오케스트레이션을 수동으로 작성해야 합니다. Titan은 이를 자동으로 처리합니다:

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

`Application`이 시그널 핸들러를 등록하고, `app.onStop()` 훅을 실행하며, `onDestroy()`를 통해 프로바이더를 정리하고, 역의존성 순서로 모듈 `onStop` 훅을 실행한 뒤 깔끔하게 종료합니다.

→ [Application / 종료](../application/shutdown.md)

## 백그라운드 작업 (cron, 큐) {#background-work-cron-queues}

| Express 구성                            | Titan 대응 기능                           |
| ---------------------------------------- | ------------------------------------------ |
| `node-cron` + 수동 핸들러             | `titan-scheduler` `@Cron('0 * * * *')`     |
| `bullmq` 큐 + 워커 프로세스          | `titan-notifications` rotif 백본       |
| 수동 setInterval                       | `@Interval(60_000)`                        |
| `setTimeout` + 상태 관리 코드               | `@Timeout(5_000)`                          |

→ [`SchedulerModule`](../modules/scheduler.mdx) 및 [`NotificationsModule`](../modules/notifications.mdx)을 참고하세요.

## 권장 마이그레이션 순서 {#migration-order--recommended}

1. **부트스트랩.** 기존 `express()` 앱을 Application 셸 내부에 감싸 함께 실행하면서 엔드포인트를 점진적으로 옮깁니다.
2. **설정 + 로거.** `process.env` 참조와 `console.log` 호출을 교체합니다. 타입 안전성과 구조화된 로그라는 이점을 즉시 얻을 수 있습니다.
3. **단일 엔드포인트.** 위험도가 낮은 엔드포인트 하나를 골라 `@Public()`이 적용된 `@Service`로 전환합니다. 필요한 경우 앞단에 얇은 Express 프록시를 둡니다:
   ```typescript
   app.post('/users', async (req, res) => {
     try { res.json(await usersService.create(req.body)); }
     catch (e) { /* map TitanError → status */ }
   });
   ```
4. **횡단 관심사(Cross-cutting concerns).** 미들웨어(인증, 속도 제한, 메트릭)를 Titan 모듈로 하나씩 교체합니다.
5. **백그라운드 작업.** cron / 큐를 scheduler / notifications 모듈로 마이그레이션합니다.
6. **연결 끊기(Cut the cord).** 모든 엔드포인트 전환이 끝나면 Express 프록시를 제거하고 Netron HTTP 트랜스포트를 직접 사용합니다.

## 얻게 되는 것 {#what-you-gain}

- **일급 기능으로 제공되는 검증, 에러, 로깅, 메트릭** — 나중에 덧붙이는 방식이 아닙니다.
- **트랜스포트 유연성.** 핸들러를 다시 작성하지 않고도 동일한 서비스가 HTTP, WS, TCP, Unix 상에서 동작합니다.
- **진정한 DI.** 테스트가 쉬워지고, 관심사가 깔끔하게 분리되며, 멀티테넌트 시나리오에서 컨텍스트별 오버라이드가 가능합니다.
- **운영 편의성.** 내장 우아한 종료, 헬스 프로브, 메트릭 엔드포인트, 추적 가능한 ID를 제공합니다.

## 포기해야 하는 것 {#what-you-give-up}

- **"파일 하나, 앱 하나"라는 가벼운 느낌.** Titan 애플리케이션은 구조화되어 있습니다. Express 코드가 200줄 미만인 서비스라면 구조적 이점이 크지 않을 수 있습니다.
- **요청/응답 사이클에 대한 직접 제어.** 필요할 일이 거의 없겠지만, 꼭 필요한 경우(예: 멀티파트 업로드를 바이트 단위로 스트리밍)에는 트랜스포트 수준의 우회 수단을 사용해야 합니다.
- **데코레이터 중심 코드 스타일.** 팀이 데코레이터 사용을 선호하지 않는다면 Titan이 무겁게 느껴질 수 있습니다.

## 참고 항목 {#see-also}

- [레시피 / 웹훅 수신기](../recipes/webhook-receiver.md) — 소규모 Express 서비스와 가장 직접적으로 대응되는 예시
- [개념 / 멘탈 모델](../concepts/mental-model.md)
- [`titan-metrics`](../modules/metrics.mdx) — `prom-client`에서 마이그레이션하는 서비스를 위한 카운터, 게이지 및 히스토그램
