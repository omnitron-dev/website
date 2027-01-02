---
sidebar_position: 2
id: "ko/titan/migrations/from-nestjs"
slug: "/ko/docs/titan/migrations/from-nestjs"
title: "NestJS에서 전환하기"
description: "NestJS에서 Titan으로의 개념별 매핑 안내입니다."
locale: "ko"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "f83860b45298310f"
---

# NestJS에서 전환하기 {#from-nestjs}

NestJS와 Titan은 데코레이터 기반의 컨테이너 중심 아키텍처를 공유하므로 대부분의 개념이 직접 대응됩니다. 실제 차이가 나는 부분은 Titan이 다른 설계 결정을 내린 지점들이며, 프레임워크의 의도와 어긋나지 않게 개발할 수 있도록 이 페이지에서 그 차이점을 명확히 짚어 드립니다.

## 한눈에 보기 {#at-a-glance}

| NestJS                              | Titan                                              | 비고                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | 동일한 구조                          |
| `@Injectable()`                     | `@Injectable()`                                    | 동일                                 |
| `@Controller()`                     | `@Service({ name, version })`                      | HTTP 라우트가 아닌 RPC 컨트랙트      |
| `@Get()` / `@Post()` 등             | `@Public()`                                        | 전송 계층 독립적 노출                |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | 동일                                 |
| `@Optional()`                       | `@Optional()`                                      | 동일                                 |
| `@Global()`                         | `@Global()` + DynamicModule의 `global: true`       | 둘 다 사용 가능                      |
| `OnModuleInit`                      | `OnInit` (프로바이더의 `onInit()`)                 | 이름이 약간 다름                     |
| `OnModuleDestroy`                   | `OnDestroy` (프로바이더의 `onDestroy()` / `dispose()`) | 이름이 약간 다름                 |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | 모듈 / 앱 수준 (프로바이더가 아님)   |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | 모듈 / 앱 수준 (프로바이더가 아님)   |
| `ModuleRef.get()`                   | `app.resolve(Token)` 또는 `container.resolve(Token)` | 동일한 개념                        |
| `DynamicModule`                     | `DynamicModule`                                    | 동일한 구조                          |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | 동일한 패턴                          |
| `HttpException` / `RpcException`    | `TitanError` 및 하위 클래스                        | 다른 계층 구조                       |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (내장)                              | 유사함, 다중 소스 병합               |
| `Logger`                            | `LoggerService` (내장 pino 기반)                   | 6개 레벨 (`trace`..`fatal` + `silent`) |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | 동일한 `@Cron` / `@Interval` 패턴    |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)             | 네이티브 다중 계층 (L1/L2)           |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)     | 세 가지 알고리즘                     |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | 다른 역할 분리                 |
| 가드 (`@UseGuards`)                 | `@Auth(...)` 또는 Netron을 통한 미들웨어           | 인증 전용 인터페이스                 |
| 인터셉터                            | RPC 미들웨어 (호출별) + DI 미들웨어 (해석별)       | 두 개의 구분된 계층                  |
| 파이프 (`@UsePipes`)                | 클래스 수준 `@Contract(...)` (자동 RPC 입력 검증) / `ValidationMiddleware`와 함께 쓰는 `@Validate` | class-validator가 아닌 Zod 스키마 |
| 필터 (`@UseFilters`)                | 오류 클래스 계층 구조 + 미들웨어                   | 오류는 이벤트가 아닌 값              |

## 가장 큰 차이 — 컨트롤러 vs 서비스 {#the-biggest-delta--controllers-vs-services}

가장 크게 전환해야 할 사고방식은 바로 이 부분입니다. NestJS 컨트롤러는 HTTP를 인식하지만(`@Get`, `@Post`, `@Param`, `@Body`), Titan의 `@Service`는 **전송 계층에 독립적(transport-agnostic)**입니다. 동일한 서비스 클래스를 HTTP, WebSocket, TCP, Unix 소켓으로 모두 호출할 수 있으며, 프레임워크는 전송 방식과 무관하게 동일한 메서드 본문으로 요청을 디스패치합니다.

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

URL과 파라미터 매핑은 더 이상 컨트랙트의 일부가 아닙니다. 클라이언트는 `users.findById('u_42')`를 직접 호출하며, 와이어 포맷(wire format)은 프레임워크가 알아서 처리합니다.

→ 전체 컨트랙트 시맨틱은 [Netron / 서비스](../netron/services.md)를 참고하세요.

## 생명주기 훅 {#lifecycle-hooks}

| NestJS 인터페이스            | Titan 대응 항목                                        | 실행 시점                               |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`@Injectable` / `@Service`의 `onInit()`)     | 생성 후, 시작 전                        |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | 프로바이더 `onInit` 완료 직후           |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | `app.stop()` 호출 시 (`app.onStop()` 먼저 실행 후, 프로바이더 `onDestroy()`, 그다음 모듈 `onStop()` 역순 실행) |
| `OnModuleDestroy`            | `OnDestroy` (프로바이더의 `onDestroy()` / `dispose()`) | `app.stop()` 시 `app.onStop()` 이후 및 모듈 `onStop(app)` **이전** |

Nexus DI는 `@Injectable()` / `@Service()` 프로바이더에서만 `onInit()`과 `onDestroy()` / `dispose()`를 호출한다는 점에 유의하세요. `onStart(app)`과 `onStop(app)`은 `@Module` 클래스에 배치하거나 `app.onStart()` / `app.onStop()` 콜백으로 등록해야 합니다. 모듈의 `onStop(app)`과 `app.onStop(() => ...)` 모두 `ShutdownReason`을 인자로 받지 않으므로, 종료 사유가 필요할 때는 `app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`를 구독하세요.

→ [애플리케이션 / 생명주기](../application/lifecycle.md)

## 유효성 검사 — class-validator → Zod {#validation--class-validator--zod}

NestJS에서는 보통 `class-validator` + `class-transformer`를 함께 사용합니다:

```typescript
// NestJS — DTO with decorators
class CreateUserDto {
  @IsEmail()      email: string;
  @MinLength(1)   @MaxLength(120) name: string;
}

@Post()
async create(@Body() input: CreateUserDto) { /* … */ }
```

Titan은 Zod(`@omnitron-dev/titan/validation`에서 다시 내보냄)를 사용합니다:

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

스키마 **자체가 곧** 타입입니다. 별도의 DTO 클래스나 장황한 데코레이터 나열 없이 `z.infer`만으로 정확한 컴파일 타임 타입을 얻을 수 있습니다.

→ [유효성 검사 / 컨트랙트](../validation/contracts.md)

## 오류 처리 — 예외 필터 → 타입 지정 오류 {#errors--exception-filters--typed-errors}

NestJS는 예외 필터를 통해 오류를 포착합니다:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan에서는 오류가 타입이 지정된 `TitanError` 값이며, 프레임워크가 `code`, `httpStatus`, `details`를 온전히 유지한 채 네트워크를 통해 직렬화합니다.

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

필터 클래스가 필요하지 않습니다. 오류 클래스 자체가 곧 와이어 컨트랙트입니다.

→ [오류](../errors/overview.md)

## DI 스코프 {#di-scopes}

| NestJS 스코프      | Titan 대응 항목 (Nexus) |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| (대응 항목 없음)   | `Scope.Scoped`           |

여기에 Titan의 [컨텍스트 기반 주입](../di/contextual-injection.md)이 더해집니다. 하나의 토큰에 여러 프로바이더를 등록하고 요청 컨텍스트마다 알맞은 프로바이더를 선택할 수 있습니다. 이는 NestJS의 요청 스코프 프로바이더와 가장 가까운 개념이지만, 테넌트별·피처 플래그별·환경별 분기까지 훨씬 더 폭넓은 시나리오를 포괄합니다.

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

또는 RPC 미들웨어를 전역으로 등록할 수도 있습니다. 미들웨어는 HTTP 서버의 `MiddlewarePipeline`에 등록하는 단순한 `(ctx, next)` 함수이며(`netron.use()`는 존재하지 않습니다), HTTP 서버가 이미 인증을 연결해 두므로 앱 부트스트랩 단계에서 나머지 미들웨어를 추가합니다:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / 미들웨어](../netron/middleware.md) 및 [Netron / 인증](../netron/authentication.md)

## 모듈 헬퍼 {#module-helpers}

NestJS는 테스트용으로 `Test.createTestingModule()` 같은 헬퍼를 제공합니다. Titan에서는 이미 모듈에 등록된 프로바이더를 오버라이드하려면 `app.start()` 전에 `app.register(token, def, { override: true })`를 사용하거나, 테스트 모듈 또는 `@omnitron-dev/testing/titan`의 `createTestModule`을 사용합니다(`Application.create({ providers })`는 `{ override: true }` 없이 루트 프로바이더를 추가하므로 `modules`에 이미 등록된 토큰에 대해서는 `DuplicateRegistrationError`를 발생시킵니다):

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
app.container.register(Database, { useClass: FakeDatabase }, { override: true });
await app.start();
```

→ [테스트 / DI 오버라이드](../testing/di-overrides.md)

## 권장 마이그레이션 순서 {#migration-order--recommended}

1. **부트스트랩.** 진입점을 `Application.create`로 옮기고, 기존 레거시 프로바이더는 `providers: [[TOKEN, { useValue: ... }]]`로 연결합니다.
2. **모듈 하나 선택.** 부담이 적은 기능 모듈 하나를 골라 컨트롤러 → `@Service`, DTO → Zod, 가드 → `@Auth` 순으로 전환합니다.
3. **생명주기.** `OnModuleInit` → `OnInit` 등으로 이름을 변경합니다.
4. **오류 처리.** `HttpException` 인스턴스를 `Errors` 네임스페이스로 교체합니다.
5. **설정 / 로깅.** `@nestjs/config`와 `Logger`를 제거합니다. 내장 대안이 자동으로 로드됩니다.
6. **모듈 단위로 반복.** 한 번에 전면 교체(big bang)하지 않고 교살자 무화과(Strangler-fig) 패턴으로 점진적으로 전환합니다.

## 얻을 수 있는 이점 {#what-you-gain}

- **전송 계층 독립적 RPC.** 핸들러를 중복 작성하지 않고도 동일한 서비스를 HTTP / WS / TCP / Unix 소켓으로 노출할 수 있습니다.
- **네이티브 시계열 메트릭.** `prom-client` 없이도 내장 스토리지 백엔드를 제공합니다.
- **엔드투엔드 타입 지정 오류.** 원시 상태 코드가 아니라 `code`, `httpStatus`, `details`가 그대로 유지되는 타입 지정 `TitanError` 인스턴스로 오류가 전달됩니다.
- **선택형 모듈 패키지.** 필요한 모듈과 그 모듈이 선언한 의존성만 설치하면 됩니다. Titan 코어 자체에 로깅, 유효성 검사, 전송 계층이 포함되어 있습니다.

## 달라지는 점(우열이 아닌 구조적 차이) {#whats-different-not-better-or-worse-just-different}

- **유효성 검사가 class-validator가 아닌 Zod 기반입니다.** 클래스 데코레이터가 많이 붙은 DTO 중심 코드베이스라면 재작성에 실질적인 작업량이 듭니다.
- **`@Get('/path')` 시맨틱이 없습니다.** RPC 우선 설계는 URL 라우트가 아니라 서비스 메서드 관점으로 사고해야 함을 의미합니다.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)`** (reason 인자가 없으며, `{ reason, details }`가 필요하면 `ApplicationEvent.ShutdownStart`를 구독해야 함) — API 형태가 약간 다릅니다.

## 함께 보기 {#see-also}

- [개념 / 설계 원칙](../concepts/design-principles.md)
- [레시피 / API 서비스 스택](../recipes/api-service.md) — 전형적인 NestJS REST API에 대응하는 Titan 구현
