---
sidebar_position: 2
id: "ko/titan/migrations/from-nestjs"
slug: "/ko/docs/titan/migrations/from-nestjs"
title: "NestJS에서 전환하기"
description: "NestJS에서 Titan으로의 개념별 매핑 가이드입니다."
locale: "ko"
canonicalId: "titan/migrations/from-nestjs"
canonicalSha256: "9c73e0af4485ef47"
---

# NestJS에서 전환하기 {#from-nestjs}

NestJS와 Titan은 데코레이터 기반의 컨테이너 중심 접근 방식을 공유하므로 대부분의 개념이 직접 매핑됩니다. 실제 차이점은 Titan이 다른 설계 결정을 내린 부분에 있으며, 이 페이지에서는 프레임워크와 충돌하지 않고 자연스럽게 전환할 수 있도록 이러한 차이점을 명확히 안내합니다.

## 한눈에 보기 {#at-a-glance}

| NestJS                              | Titan                                              | 비고                                 |
| ----------------------------------- | -------------------------------------------------- | ------------------------------------ |
| `@Module()`                         | `@Module()`                                        | 동일한 구조                          |
| `@Injectable()`                     | `@Injectable()`                                    | 동일                                 |
| `@Controller()`                     | `@Service({ name, version })`                      | HTTP 라우트가 아닌 RPC 계약          |
| `@Get()` / `@Post()` 등             | `@Public()`                                        | 전송 계층에 독립적인 노출            |
| `@Inject(TOKEN)`                    | `@Inject(TOKEN)`                                   | 동일                                 |
| `@Optional()`                       | `@Optional()`                                      | 동일                                 |
| `@Global()`                         | `@Global()` + `DynamicModule`의 `global: true`     | 둘 다 사용 가능                      |
| `OnModuleInit`                      | `OnInit`                                           | 이름이 약간 다름                     |
| `OnModuleDestroy`                   | `OnDestroy`                                        | 이름이 약간 다름                     |
| `OnApplicationBootstrap`            | `OnStart`                                          | 이름이 약간 다름                     |
| `OnApplicationShutdown`             | `OnStop`                                           | 최종 정리를 위한 `OnDestroy` 추가    |
| `ModuleRef.get()`                   | `app.resolve(Token)` 또는 `container.resolve(Token)` | 동일한 개념                        |
| `DynamicModule`                     | `DynamicModule`                                    | 동일한 구조                          |
| `forRoot / forRootAsync`            | `forRoot / forRootAsync`                           | 동일한 패턴                          |
| `HttpException` / `RpcException`    | `TitanError` 및 하위 클래스                        | 다른 계층 구조                       |
| `ConfigModule` (`@nestjs/config`)   | `ConfigModule` (내장)                              | 유사함, 다중 소스 병합               |
| `Logger`                            | `LoggerService` (내장 pino 기반)                   | 4가지 레벨                           |
| `ScheduleModule` (`@nestjs/schedule`) | `SchedulerModule` (`titan-scheduler`)            | 동일한 `@Cron` / `@Interval` 패턴    |
| `CacheModule` (`@nestjs/cache-manager`) | `TitanCacheModule` (`titan-cache`)              | 네이티브 다중 계층(L1/L2)            |
| `ThrottlerModule` (`@nestjs/throttler`) | `TitanRateLimitModule` (`titan-ratelimit`)      | 세 가지 알고리즘                     |
| `BullModule` / `BullMQModule`       | `SchedulerModule` (cron) + `NotificationsModule` (rotif) | 다른 구성 방식                 |
| 가드 (`@UseGuards`)                 | `@Auth(...)` 또는 Netron을 통한 미들웨어           | 인증 전용 인터페이스                 |
| 인터셉터                            | RPC 미들웨어 (호출별) + DI 미들웨어 (해결별)       | 두 개의 구분된 계층                  |
| 파이프 (`@UsePipes`)                | `@Validate({ input: schema })` / `@Contract(...)`  | `class-validator`가 아닌 Zod 스키마  |
| 필터 (`@UseFilters`)                | 오류 클래스 계층 구조 + 미들웨어                   | 오류는 이벤트가 아닌 값임            |

## 가장 큰 차이 — 컨트롤러 대 서비스 {#the-biggest-delta--controllers-vs-services}

가장 큰 사고방식의 전환은 컨트롤러와 서비스의 차이입니다. NestJS 컨트롤러는 HTTP를 인식합니다(`@Get`, `@Post`, `@Param`, `@Body`). 반면 Titan의 `@Service`는 **전송 계층에 독립적**입니다. 동일한 서비스 클래스에 HTTP, WebSocket, TCP, Unix 소켓을 통해 모두 접근할 수 있으며, 프레임워크가 전송 방식과 무관하게 동일한 메서드 본문으로 디스패치합니다.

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

URL과 파라미터 매핑은 더 이상 계약의 일부가 아닙니다. 클라이언트는 `users.findById('u_42')`를 직접 호출하며, 와이어 포맷은 프레임워크가 처리합니다.

→ 전체 계약 시맨틱은 [Netron / 서비스](../netron/services.md)를 참고하세요.

## 라이프사이클 훅 {#lifecycle-hooks}

| NestJS 인터페이스            | Titan 인터페이스        | 실행 시점                               |
| ---------------------------- | ----------------------- | --------------------------------------- |
| `OnModuleInit`               | `OnInit`                | 생성 후, 시작 전                        |
| `OnApplicationBootstrap`     | `OnStart`               | 모든 `onInit`이 완료된 후               |
| `OnApplicationShutdown(sig)` | `OnStop`                | `app.stop()` 호출 시 (의존성 역순)      |
| `OnModuleDestroy`            | `OnDestroy`             | 최종 정리 단계                          |

기존 훅을 이에 맞게 매핑하세요. `OnApplicationShutdown`의 `signal` 인자는 `ShutdownReason`에 해당하지만, `OnStop` 인터페이스 메서드는 인자를 받지 않습니다. 종료 사유가 필요한 경우 `app.onStop((reason, details) => …)`를 통해 종료 핸들러를 등록하면 해당 정보를 전달받을 수 있습니다.

→ [애플리케이션 / 라이프사이클](../application/lifecycle.md)

## 유효성 검사 — class-validator → Zod {#validation--class-validator--zod}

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

Titan에서는 Zod(`@omnitron-dev/titan/validation`에서 재내보내기됨)를 사용합니다.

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

스키마 자체가 **곧** 타입입니다. 별도의 DTO 클래스나 장황한 데코레이터 나열 없이 `z.infer`만으로 정확한 컴파일 타임 타입을 얻을 수 있습니다.

→ [유효성 검사 / 계약](../validation/contracts.md)

## 오류 처리 — 예외 필터 → 타입이 지정된 오류 {#errors--exception-filters--typed-errors}

NestJS는 필터를 통해 예외를 포착합니다.

```typescript
// NestJS
@Catch(NotFoundException)
class NotFoundFilter implements ExceptionFilter { /* … */ }

throw new NotFoundException('user not found');
```

Titan에서는 오류가 값으로 취급되며, 프레임워크가 클래스 정보를 유지한 채 네트워크 너머로 직렬화합니다.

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

필터 클래스가 필요하지 않습니다. 오류 클래스 자체가 와이어 계약이 됩니다.

→ [오류](../errors/overview.md)

## DI 스코프 {#di-scopes}

| NestJS 스코프      | Titan 대응 항목 (Nexus)  |
| ------------------ | ------------------------ |
| `Scope.DEFAULT`    | `Scope.Singleton`        |
| `Scope.REQUEST`    | `Scope.Request`          |
| `Scope.TRANSIENT`  | `Scope.Transient`        |
| (대응 항목 없음)   | `Scope.Scoped`           |

여기에 Titan의 [컨텍스트 기반 주입](../di/contextual-injection.md)이 더해집니다. 하나의 토큰에 대해 여러 프로바이더를 등록하고 요청 컨텍스트에 따라 선택할 수 있습니다. 이는 NestJS의 요청 스코프 프로바이더와 가장 유사한 기능이지만, 테넌트별, 피처 플래그별, 환경별 등 더 폭넓은 범위를 지원합니다.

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

또는 RPC 미들웨어를 전역으로 등록할 수도 있습니다. 미들웨어는 HTTP 서버의 `MiddlewarePipeline`에 등록하는 일반 `(ctx, next)` 함수이며(`netron.use()`는 존재하지 않음), HTTP 서버가 인증을 이미 연결하고 나머지 미들웨어는 앱 부트스트랩 과정에서 추가됩니다.

```typescript
pipeline.use(authMiddlewareFn);
pipeline.use(rateLimitMiddlewareFn);
```

→ [Netron / 미들웨어](../netron/middleware.md) 및 [Netron / 인증](../netron/authentication.md)

## 모듈 헬퍼 {#module-helpers}

NestJS는 테스트를 위해 `Test.createTestingModule()`과 같은 헬퍼를 제공합니다. Titan에서는 프로바이더를 **마지막에** 등록하여 오버라이드합니다. `Application.create`에 `providers` 튜플 배열을 전달하면 해당 항목이 모듈 자체 프로바이더 이후에 연결되므로, 동일 토큰에 대해 마지막으로 등록된 항목이 우선 적용됩니다.

```typescript
// NestJS
const module = await Test.createTestingModule({
  providers: [UsersService],
}).overrideProvider(Database).useClass(FakeDatabase).compile();

// Titan — providers are [token, providerDefinition] tuples
const app = await Application.create({
  modules:    [UsersModule],
  providers:  [[Database, { useClass: FakeDatabase }]],
  disableGracefulShutdown: true,
});
```

→ [테스트 / DI 오버라이드](../testing/di-overrides.md)

## 권장 마이그레이션 순서 {#migration-order--recommended}

1. **부트스트랩.** 진입점을 `Application.create`로 옮기고, 기존 프로바이더는 `providers: [[TOKEN, { useValue: ... }]]`를 통해 연결합니다.
2. **단일 모듈 전환.** 중요도가 낮은 기능 모듈 하나를 선택해 컨트롤러 → `@Service`, DTO → Zod, 가드 → `@Auth` 순으로 전환합니다.
3. **라이프사이클.** `OnModuleInit` → `OnInit` 등으로 이름을 변경합니다.
4. **오류 처리.** `HttpException` 인스턴스를 `Errors` 네임스페이스로 교체합니다.
5. **설정 / 로깅.** `@nestjs/config`와 `Logger`를 제거합니다. 내장 대응 기능이 자동으로 로드됩니다.
6. **모듈 단위로 반복.** 한 번에 전면 교체하지 않고 Strangler-fig 패턴으로 점진적으로 전환합니다.

## 얻을 수 있는 이점 {#what-you-gain}

- **전송 계층에 독립적인 RPC.** 핸들러를 중복 작성하지 않고도 동일한 서비스를 HTTP / WS / TCP / Unix 소켓으로 제공할 수 있습니다.
- **네이티브 시계열 메트릭.** `prom-client` 없이 내장 스토리지 백엔드를 사용할 수 있습니다.
- **종단 간 타입이 지정된 오류.** 오류가 단순 상태 코드가 아닌 클래스 형태로 전달됩니다.
- **선택적 모듈 패키지.** 선택한 모듈과 선언된 의존성만 설치하면 됩니다. Titan 코어 자체에 로깅, 유효성 검사, 전송 계층이 포함되어 있습니다.

## 달라지는 점 (우열이 아닌 구조적 차이) {#whats-different-not-better-or-worse-just-different}

- **유효성 검사는 `class-validator`가 아닌 Zod를 사용합니다.** 클래스 데코레이터가 많이 적용된 DTO가 코드베이스에 많다면 재작성 작업이 필요합니다.
- **`@Get('/path')` 시맨틱이 없습니다.** RPC 우선 방식은 URL 라우트가 아니라 서비스 메서드를 기준으로 사고하는 것을 의미합니다.
- **`OnApplicationShutdown(signal)` → `OnStop` (인자 없음); `ShutdownReason`은 `app.onStop((reason, details) => …)`로 등록한 핸들러에 전달됩니다** — API가 약간 다릅니다.

## 함께 보기 {#see-also}

- [개념 / 설계 원칙](../concepts/design-principles.md)
- [레시피 / API 서비스 스택](../recipes/api-service.md) — 표준 NestJS REST API에 대응하는 Titan 구현 예시
