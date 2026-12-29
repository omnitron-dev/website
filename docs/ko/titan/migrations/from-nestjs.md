---
sidebar_position: 2
id: "ko/titan/migrations/from-nestjs"
slug: "/ko/docs/titan/migrations/from-nestjs"
title: "NestJS에서 전환하기"
description: "NestJS에서 Titan으로의 개념별 매핑 가이드입니다."
locale: "ko"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "91e8ac96e1358ea2"
---

# NestJS에서 전환하기 {#from-nestjs}

NestJS와 Titan은 데코레이터 기반의 컨테이너 중심 아키텍처를 공유하므로 대부분의 개념이 일대일로 대응됩니다. 실질적인 차이는 Titan이 다른 설계 결정을 내린 부분에 있으며, 프레임워크와 불필요하게 충돌하지 않도록 이 문서에서 해당 차이점을 명확히 짚어 드립니다.

## 한눈에 보기 {#at-a-glance}

| NestJS                              | Titan                                              | 비고                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | 동일한 형태                          |
| `@Injectable()`                     | `@Injectable()`                                    | 동일                                 |
| `@Controller()`                     | `@Service({ name, version })`                      | HTTP 라우트가 아닌 RPC 계약          |
| `@Get()` / `@Post()` 등             | `@Public()`                                        | 전송 계층에 구애받지 않는 노출       |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | 동일                                 |
| `@Optional()`                       | `@Optional()`                                      | 동일                                 |
| `@Global()`                         | `@Global()` + DynamicModule의 `global: true`       | 둘 다 사용 가능                      |
| `OnModuleInit`                      | `OnInit` (프로바이더의 `onInit()`)                 | 이름만 약간 다름                     |
| `OnModuleDestroy`                   | `OnDestroy` (프로바이더의 `onDestroy()` / `dispose()`) | 이름만 약간 다름                 |
| `OnApplicationBootstrap`            | `@Module` `onStart(app)` / `app.onStart()`         | 모듈/앱 수준 (프로바이더 아님)       |
| `OnApplicationShutdown`             | `@Module` `onStop(app)` / `app.onStop()`           | 모듈/앱 수준 (프로바이더 아님)       |
| `ModuleRef.get()`                   | `app.resolve(Token)` 또는 `container.resolve(Token)` | 동일한 개념                        |
| `DynamicModule`                     | `DynamicModule`                                    | 동일한 형태                          |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | 동일한 패턴                          |
| `HttpException` / `RpcException`    | `TitanError` 및 하위 클래스                        | 다른 계층 구조                       |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (내장)                              | 유사함, 다중 소스 병합 지원          |
| `Logger`                            | `LoggerService` (내장 pino 기반)                   | 6단계 (`trace`..`fatal` + `silent`)  |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | 동일한 `@Cron` / `@Interval` 패턴    |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | 네이티브 다중 계층 (L1/L2)           |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | 세 가지 알고리즘 제공                |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | 다른 역할 분해                 |
| 가드 (`@UseGuards`)                 | `@Auth(...)` 또는 Netron 기반 미들웨어             | 인증 전용 인터페이스                 |
| 인터셉터                            | RPC 미들웨어 (호출 단위) + DI 미들웨어 (해결 단위) | 두 개의 분리된 계층                  |
| 파이프 (`@UsePipes`)                | `@Validate({ input: schema })` / `@Contract(...)`  | class-validator가 아닌 Zod 스키마    |
| 필터 (`@UseFilters`)                | 에러 클래스 계층 + 미들웨어                        | 에러는 이벤트가 아닌 값              |

## 가장 큰 차이점 — 컨트롤러 vs 서비스 {#the-biggest-delta--controllers-vs-services}

가장 큰 사고의 전환이 필요한 부분입니다. NestJS 컨트롤러는 HTTP를 인식합니다(`@Get`, `@Post`, `@Param`, `@Body`). 반면 Titan의 `@Service`는 **전송 계층에 독립적(transport-agnostic)**입니다. 동일한 서비스 클래스를 HTTP, WebSocket, TCP, Unix 소켓으로 모두 호출할 수 있으며, 프레임워크가 전송 방식과 무관하게 동일한 메서드 본문으로 요청을 전달합니다.

```typescript
// NestJS
@Controller('users')
class UsersController {
  @Get(':id')
  async findById(@Param('id') id: string) { return this.repo.find(id); }

  @Post()
  async create(@Body() input: CreateUserDto) { return this.repo.create(input); }
}

// Titan
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string) { return this.repo.find(id); }

  @Public()
  @Validate({ input: CreateUserSchema })
  async create(input: CreateUser) { return this.repo.create(input); }
}
```

URL과 파라미터 매핑은 더 이상 계약(contract)의 일부가 아닙니다. 클라이언트는 `users.findById('u_42')`를 직접 호출하며, 와이어 포맷(wire format)은 프레임워크가 담당합니다.

→ 전체 계약 시맨틱은 [Netron / 서비스](../netron/services.md)를 참고하세요.

## 생명주기 훅 {#lifecycle-hooks}

| NestJS 인터페이스            | 대응하는 Titan 기능                                    | 실행 시점                               |
| ---------------------------- | ------------------------------------------------------ | --------------------------------------- |
| `OnModuleInit`               | `OnInit` (`@Injectable` / `@Service`의 `onInit()`)     | 생성 직후, 시작 전                      |
| `OnApplicationBootstrap`     | `@Module` `onStart(app)` / `app.onStart()`             | 프로바이더의 `onInit` 완료 후           |
| `OnApplicationShutdown(sig)` | `@Module` `onStop(app)` / `app.onStop()`               | `app.stop()` 호출 시 (역순)             |
| `OnModuleDestroy`            | `OnDestroy` (프로바이더의 `onDestroy()` / `dispose()`) | 최종 DI 컨테이너 해제 단계              |

참고로 Nexus DI는 `@Injectable()` / `@Service()` 프로바이더에 대해서만 `onInit()` 및 `onDestroy()` / `dispose()`를 호출합니다. `onStart(app)`와 `onStop(app)`는 `@Module` 클래스에 정의하거나 `app.onStart()` / `app.onStop()` 콜백으로 등록해야 합니다. 또한 모듈의 `onStop(app)`나 `app.onStop(() => ...)`에는 `ShutdownReason`이 전달되지 않으므로, 종료 사유가 필요할 때는 `app.on(ApplicationEvent.ShutdownStart, ({ reason, details }) => …)`를 구독하세요.

→ [애플리케이션 / 생명주기](../application/lifecycle.md)

## 유효성 검사 — class-validator → Zod {#validation--class-validator--zod}

NestJS에서는 보통 `class-validator` + `class-transformer`를 사용합니다:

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

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) { /* … */ }
```

스키마가 **곧** 타입입니다. 별도의 DTO 클래스나 장황한 데코레이터 나열 없이도 `z.infer`가 정확한 컴파일 타임 타입을 제공합니다.

→ [유효성 검사 / 계약](../validation/contracts.md)

## 에러 처리 — 예외 필터 → 타입이 지정된 에러 {#errors--exception-filters--typed-errors}

NestJS는 필터를 통해 예외를 가로챕니다:

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan에서는 에러가 하나의 값이며, 프레임워크가 클래스 정보를 유지한 채 네트워크 너머로 직렬화합니다.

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

필터 클래스가 필요 없습니다. 에러 클래스 자체가 와이어 계약(wire contract)입니다.

→ [에러](../errors/overview.md)

## DI 스코프 {#di-scopes}

| NestJS 스코프      | 대응하는 Titan 기능 (Nexus) |
| ------------------ | --------------------------- |
| `Scope.DEFAULT`    | `Scope.Singleton`           |
| `Scope.REQUEST`    | `Scope.Request`             |
| `Scope.TRANSIENT`  | `Scope.Transient`           |
| (대응 항목 없음)   | `Scope.Scoped`              |

여기에 더해 Titan의 [컨텍스트 기반 주입](../di/contextual-injection.md)을 사용할 수 있습니다. 하나의 토큰에 여러 프로바이더를 등록하고 요청 컨텍스트에 따라 선택하는 방식으로, NestJS의 요청 스코프 프로바이더와 가장 유사하면서도 테넌트별, 기능 플래그별, 환경별 등 훨씬 폭넓은 조건을 다룰 수 있습니다.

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

또는 RPC 미들웨어를 전역으로 등록할 수도 있습니다. 미들웨어는 HTTP 서버의 `MiddlewarePipeline`에 등록하는 일반 `(ctx, next)` 함수이며(`netron.use()`는 존재하지 않음), 인증은 HTTP 서버가 이미 연결하므로 애플리케이션 부트스트랩에서 나머지 미들웨어를 추가합니다:

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / 미들웨어](../netron/middleware.md) 및 [Netron / 인증](../netron/authentication.md)

## 모듈 헬퍼 {#module-helpers}

NestJS에는 테스트용 `Test.createTestingModule()` 같은 헬퍼가 있습니다. Titan에서는 **마지막에** 등록하여 프로바이더를 오버라이드합니다. `Application.create`에 `providers` 튜플 배열을 전달하면 모듈 자체 프로바이더가 연결된 뒤에 등록되므로, 동일 토큰에 대해 마지막으로 등록된 항목이 우선 적용됩니다:

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — providers are [token, providerDefinition] tuples
const app = await Application.create({
  modules:                 [UsersModule],
  providers:               [[Database, { useClass: FakeDatabase }]],
  processHandlers:         false,
  disableGracefulShutdown: true,
});
```

→ [테스트 / DI 오버라이드](../testing/di-overrides.md)

## 권장 마이그레이션 순서 {#migration-order--recommended}

1. **부트스트랩.** 진입점을 `Application.create`로 옮기고, 기존 프로바이더는 `providers: [[TOKEN, { useValue: ... }]]`로 연결합니다.
2. **모듈 하나 선택.** 부담이 적은 기능 모듈을 하나 골라 컨트롤러 → `@Service`, DTO → Zod, 가드 → `@Auth`로 변환합니다.
3. **생명주기.** `OnModuleInit`을 `OnInit`으로 바꾸는 등 생명주기 훅 이름을 변경합니다.
4. **에러.** `HttpException` 인스턴스를 `Errors` 네임스페이스로 교체합니다.
5. **설정 / 로깅.** `@nestjs/config`와 `Logger`를 제거합니다. 내장된 동등 기능이 자동으로 로드됩니다.
6. **모듈 단위로 반복.** 한 번에 전부 바꾸는 빅뱅 방식 대신 점진적(Strangler-fig)으로 전환합니다.

## 전환 시 얻게 되는 이점 {#what-you-gain}

- **전송 계층 독립적 RPC.** 핸들러를 중복 작성하지 않고도 동일한 서비스를 HTTP / WS / TCP / Unix로 제공할 수 있습니다.
- **네이티브 시계열 메트릭.** `prom-client` 없이 내장 스토리지 백엔드를 바로 사용할 수 있습니다.
- **종단 간 타입 에러.** 상태 코드가 아니라 에러 클래스 자체가 그대로 전달됩니다.
- **선택적 모듈 패키지.** 필요한 모듈과 해당 모듈이 선언한 의존성만 설치하면 됩니다. 로깅, 유효성 검사, 전송 계층은 Titan 코어에 기본 포함되어 있습니다.

## 달라지는 점 (우열이 아닌 설계 차이) {#whats-different-not-better-or-worse-just-different}

- **유효성 검사에 class-validator 대신 Zod 사용.** 코드베이스에 클래스 데코레이터 기반 DTO가 많다면 재작성에 상당한 작업이 필요합니다.
- **`@Get('/path')` 시맨틱 없음.** RPC 우선 설계는 URL 라우트가 아니라 서비스 메서드 관점으로 사고하는 것을 의미합니다.
- **`OnApplicationShutdown(signal)` → `@Module` `onStop(app)` / `app.onStop(() => …)` (reason 인자 없음; `{ reason, details }`가 필요하면 `ApplicationEvent.ShutdownStart` 구독)** — API 형태가 다소 다릅니다.

## 함께 보기 {#see-also}

- [개념 / 설계 원칙](../concepts/design-principles.md)
- [레시피 / API 서비스 스택](../recipes/api-service.md) — 전형적인 NestJS REST API에 대응하는 Titan 구성
