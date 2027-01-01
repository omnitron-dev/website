---
sidebar_position: 2
id: "ko/titan/migrations/from-nestjs"
slug: "/ko/docs/titan/migrations/from-nestjs"
title: "NestJS에서 마이그레이션하기"
description: "NestJS에서 Titan으로의 개념별 매핑 가이드입니다."
locale: "ko"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "eea3e8ea4c526f76"
---

# NestJS에서 마이그레이션하기 {#from-nestjs}

NestJS와 Titan은 데코레이터 기반의 컨테이너 중심 아키텍처를 공유하므로 대부분의 개념이 직접 매핑됩니다. 실제로 차이가 나는 부분은 Titan이 다른 설계 결정을 내린 지점들이며, 이 문서에서는 프레임워크와 충돌하지 않도록 이러한 차이점을 명확하게 짚어 드립니다.

## 한눈에 보기 {#at-a-glance}

| NestJS                              | Titan                                              | 비고                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | 동일한 형태                           |
| `@Injectable()`                     | `@Injectable()`                                    | 동일                                 |
| `@Controller()`                     | `@Service({ name, version })`                      | HTTP 라우트가 아닌 RPC 계약          |
| `@Get()` / `@Post()` 등             | `@Public()`                                        | 전송 계층에 독립적인 노출            |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | 동일                                 |
| `@Optional()`                       | `@Optional()`                                      | 동일                                 |
| `@Global()`                         | `@Global()` + DynamicModule의 `global: true`       | 둘 다 사용 가능                       |
| `OnModuleInit`                      | `OnInit` (프로바이더의 `onInit()`)                 | 약간 다른 이름                        |
| `OnModuleDestroy`                   | `OnDestroy` (프로바이더의 `onDestroy()` / `dispose()`) | 약간 다른 이름                    |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | 모듈 / 앱 수준 (프로바이더 아님)     |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | 모듈 / 앱 수준 (프로바이더 아님)     |
| `ModuleRef.get()`                   | `app.resolve(Token)` 또는 `container.resolve(Token)` | 동일한 개념                        |
| `DynamicModule`                     | `DynamicModule`                                    | 동일한 형태                           |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | 동일한 패턴                           |
| `HttpException` / `RpcException`    | `TitanError` 및 하위 클래스                        | 다른 계층 구조                        |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (내장)                              | 유사함, 다중 소스 병합                |
| `Logger`                            | `LoggerService` (내장 pino 기반)                   | 6개 레벨 (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | 동일한 `@Cron` / `@Interval` 패턴     |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | 네이티브 멀티 티어 (L1/L2)            |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | 세 가지 알고리즘                      |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | 다른 구성 방식                  |
| Guards (`@UseGuards`)               | `@Auth(...)` 또는 Netron 기반 미들웨어             | 인증 전용 인터페이스                  |
| Interceptors                        | RPC 미들웨어 (호출별) + DI 미들웨어 (해결별)       | 두 개의 별도 계층                     |
| Pipes (`@UsePipes`)                 | 클래스 수준 `@Contract(...)` (자동 RPC 입력 검증) / `ValidationMiddleware`와 함께 `@Validate` | class-validator가 아닌 Zod 스키마 |
| Filters (`@UseFilters`)             | 오류 클래스 계층 구조 + 미들웨어                   | 오류는 이벤트가 아닌 값               |

## 가장 큰 차이점 — 컨트롤러 vs 서비스 {#the-biggest-delta--controllers-vs-services}

가장 큰 사고방식의 전환이 필요한 부분입니다. NestJS 컨트롤러는 HTTP를 인식하지만(`@Get`, `@Post`, `@Param`, `@Body`), Titan의 `@Service`는 **전송 계층에 독립적(transport-agnostic)**입니다. 동일한 서비스 클래스를 HTTP, WebSocket, TCP, Unix 소켓을 통해 모두 호출할 수 있으며, 프레임워크는 전송 방식과 무관하게 동일한 메서드 본문으로 디스패치합니다.

```typescript
// NestJS
@Controller('users')
class UsersController {
  @Get(':id')
  async findById(@Param('id') id: string) { return this.repo.find(id); }

  @Post()
  async create(@Body() input: CreateUserDto) { return this.repo.create(input); }
}

// Titan — place @Contract above @Service for automatic Netron RPC input validation
const UsersContract = contract({ create: { input: CreateUserSchema } });

@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { return this.repo.find(id); }

  @Public()
  async create(input: CreateUser) { return this.repo.create(input); }
}
```

URL과 파라미터 매핑은 더 이상 계약(contract)의 일부가 아닙니다. 클라이언트는 `users.findById('u_42')`를 직접 호출하며, 와이어 포맷(wire format)은 프레임워크가 처리합니다.

→ 전체 계약 시맨틱은 [Netron / 서비스](../netron/services.md)를 참고하시기 바랍니다.

## 생명주기 훅 {#lifecycle-hooks}

| NestJS 인터페이스            | Titan 대응 항목                                        | 실행 시점                               |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`@Injectable` / `@Service`의 `onInit()`)     | 인스턴스 생성 후, 시작 전               |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | 프로바이더 `onInit` 완료 후             |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | `app.stop()` 호출 시 (역순 실행)        |
| `OnModuleDestroy`            | `OnDestroy` (프로바이더의 `onDestroy()` / `dispose()`) | 최종 DI 컨테이너 해제 단계              |

Nexus DI는 `@Injectable()` / `@Service()` 프로바이더에서만 `onInit()`과 `onDestroy()` / `dispose()`를 호출한다는 점에 유의하시기 바랍니다. `onStart(app)`와 `onStop(app)`은 `@Module` 클래스에 배치하거나 `app.onStart()` / `app.onStop()` 콜백으로 등록해야 합니다. 모듈의 `onStop(app)`이나 `app.onStop(() => ...)` 모두 `ShutdownReason`을 전달받지 않으므로, 종료 사유가 필요한 경우 `app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`를 구독하시기 바랍니다.

→ [애플리케이션 / 생명주기](../application/lifecycle.md)

## 유효성 검증 — class-validator → Zod {#validation--class-validator--zod}

NestJS에서는 일반적으로 `class-validator` + `class-transformer`를 사용합니다.

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan에서는 `@omnitron-dev/titan/validation`에서 재내보내기(re-export)하는 Zod를 사용합니다.

```typescript
// Titan — schema-first
const CreateUserSchema = z.object({
  email: z.string().email(),
  name:  z.string().min(1).max(120),
});

const UsersContract = contract({
  create: { input: CreateUserSchema },
});

@Contract(UsersContract)          // automatic Netron RPC input validation (400 INVALID_ARGUMENT)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
}
// For @Validate or output validation (422 ValidationError), wrap the service
// via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
```

스키마가 **곧** 타입입니다. 별도의 DTO 클래스도, 수많은 데코레이터도 필요 없으며, `z.infer`를 통해 정확한 컴파일 타임 타입을 바로 얻을 수 있습니다.

→ [유효성 검증 / 계약](../validation/contracts.md)

## 오류 처리 — 예외 필터 → 타입이 지정된 오류 {#errors--exception-filters--typed-errors}

NestJS는 필터를 통해 예외를 포착합니다.

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan에서는 오류가 하나의 값이며, 프레임워크가 클래스 정보를 유지한 채로 네트워크(wire)를 통해 직렬화하여 전달합니다.

```typescript
// Titan
import { Errors, ErrorCode, TitanError } from '@omnitron-dev/titan/errors';

throw Errors.notFound('user', id);

// On the client:
try { await users.findById('missing'); }
catch (e) {
  if (e instanceof TitanError && e.code === ErrorCode.NOT_FOUND) { /* handle */ }
}
```

필터 클래스가 필요하지 않습니다. 오류 클래스 자체가 와이어 계약(wire contract)입니다.

→ [오류 처리](../errors/overview.md)

## DI 스코프 {#di-scopes}

| NestJS 스코프      | Titan 대응 항목 (Nexus) |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| (대응 항목 없음)   | `Scope.Scoped`           |

여기에 더해 Titan은 [컨텍스트 기반 주입](../di/contextual-injection.md)을 제공합니다. 하나의 토큰에 여러 프로바이더를 연결하고 요청 컨텍스트에 따라 선택하는 방식입니다. 이는 NestJS의 요청 스코프(request-scoped) 프로바이더와 가장 유사하지만, 테넌트별·피처 플래그별·환경별 선택 등 더 넓은 활용 범위를 다룹니다.

## 가드 / 미들웨어 {#guards--middleware}

NestJS:

```typescript
@UseGuards(JwtAuthGuard)
@Get(':id')
async findById(@Param('id') id: string) { /* … */ }
```

Titan:

```typescript
@Public()
@Auth({ roles: ['user'] })
async findById(id: string) { /* … */ }
```

또는 RPC 미들웨어를 전역으로 등록할 수도 있습니다. 미들웨어는 HTTP 서버의 `MiddlewarePipeline`에 등록되는 단순한 `(ctx, next)` 함수입니다(`netron.use()`는 존재하지 않습니다). HTTP 서버가 이미 인증을 연결하므로, 앱 부트스트랩에서는 나머지 미들웨어를 추가합니다.

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / 미들웨어](../netron/middleware.md) 및 [Netron / 인증](../netron/authentication.md)

## 모듈 헬퍼 {#module-helpers}

NestJS에는 테스트를 위한 `Test.createTestingModule()` 같은 헬퍼가 있습니다. Titan에서는 `app.start()` 전에 `app.register(token, def, { override: true })`를 사용하여 모듈에 이미 등록된 프로바이더를 재정의하거나, 테스트 모듈 또는 `@omnitron-dev/testing/titan`의 `createTestModule`을 사용할 수 있습니다(`Application.create({ providers })`는 `{ override: true }` 없이 루트 프로바이더를 추가하므로 `modules`에 이미 등록된 토큰에 대해 `DuplicateRegistrationError`를 발생시킨다는 점에 유의하시기 바랍니다).

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — register module, then override before start()
const app = new Application({
  processHandlers:         false,
  disableGracefulShutdown: true,
});
await app.registerModule(UsersModule);
app.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();
```

→ [테스팅 / DI 재정의](../testing/di-overrides.md)

## 권장 마이그레이션 순서 {#migration-order--recommended}

1. **부트스트랩.** 진입점을 `Application.create`로 옮기고, 기존 레거시 프로바이더는 `providers: [[TOKEN, { useValue: ... }]]`를 통해 브리지합니다.
2. **모듈 하나부터 시작.** 영향도가 낮은 기능 모듈 하나를 골라 컨트롤러 → `@Service`, DTO → Zod, 가드 → `@Auth`로 전환합니다.
3. **생명주기.** `OnModuleInit` → `OnInit` 등으로 이름을 변경합니다.
4. **오류 처리.** `HttpException` 인스턴스를 `Errors` 네임스페이스로 교체합니다.
5. **설정 / 로깅.** `@nestjs/config`와 `Logger`를 제거합니다. 내장된 동등 기능이 자동으로 로드됩니다.
6. **모듈 단위로 반복.** 한 번에 모두 바꾸는 빅뱅 방식이 아니라 스트랭글러 피그(Strangler-fig) 패턴으로 점진적으로 전환합니다.

## 얻게 되는 이점 {#what-you-gain}

- **전송 계층 독립적 RPC.** 핸들러를 중복 작성하지 않고도 동일한 서비스를 HTTP / WS / TCP / Unix를 통해 제공할 수 있습니다.
- **네이티브 시계열 메트릭.** prom-client 없이 내장 스토리지 백엔드를 바로 사용할 수 있습니다.
- **종단 간 타입 지정 오류.** 오류가 단순 상태 코드가 아닌 클래스 형태로 전달됩니다.
- **선택적 모듈 패키지.** 필요한 모듈과 그에 선언된 의존성만 설치하면 됩니다. Titan 코어 자체에 로깅, 유효성 검증, 전송 계층이 모두 포함되어 있습니다.

## 달라지는 점 (우열이 아닌 설계 차이) {#whats-different-not-better-or-worse-just-different}

- **유효성 검증이 class-validator가 아닌 Zod입니다.** 코드베이스가 클래스 데코레이터 기반 DTO에 크게 의존하고 있다면 재작성에 상당한 작업이 필요합니다.
- **`@Get('/path')` 시맨틱이 없습니다.** RPC 우선(RPC-first) 설계란 URL 라우트가 아니라 서비스 메서드를 중심으로 사고하는 것을 의미합니다.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)` (`reason` 인자 없음; `{ reason, details }`가 필요하면 `ApplicationEvent.ShutdownStart` 구독)** — API 형태가 약간 다릅니다.

## 참고 문서 {#see-also}

- [개념 / 설계 원칙](../concepts/design-principles.md)
- [레시피 / API 서비스 스택](../recipes/api-service.md) — 표준 NestJS REST API에 대응하는 Titan 구현 예제
