---
sidebar_position: 1
id: "ko/titan/decorators/index"
slug: "/ko/docs/titan/decorators"
title: "데코레이터"
description: "Titan이 제공하는 모든 데코레이터 — 역할, 사용 시점, 임포트 경로를 안내합니다."
locale: "ko"
canonicalId: "titan/decorators/index"
canonicalSha256: "238700796648601c"
---

# 데코레이터 {#decorators}

Titan의 데코레이터는 두 가지 경로에서 제공됩니다.

| 임포트 경로 | 제공 범위 |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | 핵심 세트: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | 전체 세트: 위 항목 모두에 더해 `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor` 및 커스텀 데코레이터 헬퍼(`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions`) |

일상적인 코드에서는 메인 엔트리에서 핵심 세트를 임포트하세요. 추가 기능이 필요할 때 `/decorators` 서브패스를 사용하면 됩니다.

## 클래스 레벨 {#class-level}

### `@Module(options)` {#moduleoptions}

클래스를 모듈로 표시합니다. 이 데코레이터가 없으면 모듈 레지스트리에서 해당 클래스를 인식할 수 없습니다.

```typescript
@Module({
  imports:   [LoggerModule, ConfigModule],
  providers: [UsersService, UsersRepository],
  exports:   [UsersService],
})
export class UsersModule {}
```

→ [모듈 정의하기](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

클래스를 DI(의존성 주입)로 해결 가능한 대상으로 표시합니다. 컨테이너가 인스턴스를 생성할 수 있으며, 생성자 매개변수는 의존성으로 자동 해결됩니다.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service`에는 `@Injectable()`이 내포되어 있습니다. 서비스가 아닌 헬퍼(리포지토리, 매퍼, 내부 유틸리티)에는 `@Injectable()`을 사용하세요.

→ [프로바이더](../di/providers.md)

### `@Service(options?)` {#serviceoptions}

클래스를 Netron RPC 서비스로 표시합니다.

```typescript
// String form — name + optional version
@Service('users@1.0.0')
class UsersService {}

// Object form
@Service({ name: 'users', version: '1.0.0' })
class UsersService {}

// Just a name (version becomes empty / unversioned)
@Service('users')
class UsersService {}

// Shared ServiceDescriptor form (from @omnitron-dev/netron-protocol)
@Service(UsersDescriptor)
class UsersService {}

// Defaults — derived from class name
@Service()
class UsersService {}
```

정규화된 식별자는 `name@version`입니다. 이름은 `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` 패턴과 일치해야 합니다 — 라틴 알파벳, 숫자, 그리고 네임스페이스 구분용 점(`.`)만 허용됩니다. 버전을 지정하는 경우 유효한 semver 형식이어야 합니다.

`@Service`에는 `@Injectable()`이 내포되어 있습니다.

→ [Netron 서비스](../netron/services.md)

### 스코프 단축 데코레이터 {#scope-shorthands}

```typescript
import { Singleton, Transient, Scoped, Request } from '@omnitron-dev/titan/decorators';

@Singleton()
class CacheService {}

@Transient()
class RequestBuilder {}

@Request()
class RequestContext {}
```

`Singleton`과 `Transient`는 메인 엔트리에서도 다시 내보내지며, `Scoped`와 `Request`는 `/decorators`에 위치합니다.

→ [스코프](../di/scopes.md)

### `@Global()` {#global}

모듈을 전역으로 표시합니다 — 별도의 명시적 임포트 없이 애플리케이션의 모든 모듈에서 해당 모듈의 내보내기(exports)를 사용할 수 있습니다.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

꼭 필요한 경우에만 제한적으로 사용하세요. 프레임워크 인프라 용도로 예약되어 있습니다.

## 메서드 레벨 — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

메서드(또는 프로퍼티)를 Netron을 통해 외부에 노출합니다. 옵션 객체에는 `auth`, `transports`, `readonly`, `holds` 및 메타데이터 전용 슬롯(`rateLimit`, `cache`, `audit`, `prefetch`)을 담을 수 있습니다. `@Public`이 없는 메서드는 프로세스 내부에서는 접근 가능하지만 RPC로 호출할 수는 없습니다.

> **실행 시 강제 필드 vs 메타데이터 전용 필드:** 런타임에 Netron은 `auth`, `transports`, `readonly`, `holds`(`holds: true`는 롱폴 대기 시간을 HTTP 지연 시간 윈도우에서 제외함)를 강제 적용합니다. 반면 `rateLimit`, `cache`, `audit`, `prefetch` 필드는 Reflect 메타데이터만 기록하며, Titan/Netron은 이 필드를 기반으로 속도 제한(rate limiting), 응답 캐싱, 감사(auditing), 프리페칭을 **자동으로 강제하지 않습니다**. 런타임 강제가 필요할 때는 `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`, `@omnitron-dev/titan-cache` 또는 Netron 미들웨어를 사용하세요.

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Enforced RPC options:
  @Public({
    auth:       { roles: ['admin'] },
    transports: ['ws', 'tcp'],
    holds:      false,
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public`은 **옵트인(opt-in)** 방식입니다. 기본값은 내부 전용이며, 프로세스 내부에서 문제없어 보이는 메서드라 하더라도 명시적 결정 없이 암묵적으로 RPC 호출 가능 상태가 되어서는 안 됩니다.

멤버의 `transports` 목록은 서비스 자체의 목록을 좁힐 수는 있지만 넓힐 수는 없습니다. 생략하면 제한이 없음을 의미하며 `[]`는 모든 원격 트랜스포트를 거부합니다. 동일한 규칙이 메서드와 프로퍼티, HTTP 및 영구(persistent) 트랜스포트 모두에 적용됩니다. [트랜스포트 경계](../netron/transports.md#configuring-transports)를 참고하세요. `@Public({ transports: [...] })`와 별도의 `@Auth(...)`는 어떤 데코레이터 순서로 작성해도 조합되며, 트랜스포트 옵션이 권한 부여 요구 사항을 지우지는 않습니다.

### `@Auth(config)` {#authconfig}

메서드의 인증 및 권한 부여를 구성합니다. 관심사의 더 깔끔한 분리를 위해 `@Public()`과 함께 사용하세요. `AuthConfig`의 구조는 다음과 같습니다.

```typescript
@Public()
@Auth({
  roles:       ['admin'],          // ANY role grants access
  permissions: ['users:read'],     // ALL permissions required
  scopes:      ['user.read'],      // ALL OAuth2 scopes required
  policies:    ['policy.name'],    // or { all: [...] } / { any: [...] } / expression
  allowAnonymous: false,
  inherit:        true,
  override:       false,
})
async findById(id: string) { /* … */ }
```

정책 프레임워크(`@omnitron-dev/titan/netron/auth`의 `BuiltInPolicies` 참고)는 재사용 가능한 `requireRole`, `requireAnyRole`, `requireAllRoles`, `requirePermission` 등의 정책을 제공합니다.

→ [Netron 인증](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

`@omnitron-dev/titan/netron/auth`의 `RateLimitConfig`를 사용하여 메서드에 Reflect 속도 제한 메타데이터(`method:rateLimit`)를 기록합니다.

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free', limit: 10, burst: 20 },
  tiers: {
    premium: { name: 'premium', limit: 100, burst: 150 },
  },
  window: 60_000,
})
async searchDocuments(query: string) { /* … */ }
```

`RateLimitConfig`에는 최상위 `limit` 프로퍼티가 없으며, 제한은 `defaultTier`와 `tiers`를 통해 구성합니다(각 `RateLimitTier`에는 `name: string`이 필요합니다).

> **메타데이터 전용:** `@omnitron-dev/titan/decorators`의 `@RateLimit`는 Reflect 메타데이터만 연결하며, Netron은 디스패치 중 이를 **자동으로 강제하지 않습니다**. 런타임에 속도 제한을 강제하려면 트랜스포트의 `TransportRequestLimiter`, Netron HTTP 속도 제한 미들웨어, 또는 `@omnitron-dev/titan-ratelimit`에서 내보내는 래핑 `@RateLimit` 데코레이터(`window` 대신 `windowMs`를 사용)를 사용하세요.

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

메서드에 Reflect 캐시 메타데이터(`method:cache`)를 기록합니다.

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional
  invalidateOn: ['user:updated'],                // optional
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

> **메타데이터 전용:** `@omnitron-dev/titan/decorators`의 `@Cache`는 메서드 호출 자체를 래핑하거나 캐싱하지 **않으며**, 커스텀 인터셉터나 도구를 위한 메타데이터만 저장합니다. 실제 캐싱을 위해서는 `@omnitron-dev/titan-cache`에서 `CacheService`를 주입하거나 인스턴스별 인메모리 메모이제이션에 `@Memoize()`를 사용하세요.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })` 및 `@Contract(contract)` {#validateschema-options-and-contractcontract}

Zod 스키마를 기준으로 입력(및 선택적으로 출력)을 검증합니다.

```typescript
import { z } from '@omnitron-dev/titan/validation';
import { Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

@Public()
@Validate({ input: CreateUserSchema })
async create(input: z.infer<typeof CreateUserSchema>) {
  // input is parsed and trusted here.
}

// Input-only shorthand — equivalent to @Validate({ input: schema })
@Public()
@ValidateInput(CreateUserSchema)
async createAlt(input: z.infer<typeof CreateUserSchema>) { /* … */ }

@Public()
@Validate({ input: FindByIdInput, output: UserSchema })
async findById(input: { id: string }) { /* input and output validated */ }
```

`@Validate`는 **메서드** 데코레이터입니다. 단순 스키마나 매개변수 데코레이터가 아니라 Zod 스키마로 구성된 `MethodContract` 옵션 객체(`{ input?, output?, errors?, stream?, options? }`)를 인자로 받습니다.

`@omnitron-dev/titan/decorators`에서 내보내는 다른 검증 관련 항목으로는 `ValidateInput`, `ValidateOutput`, `NoValidation`, `WithValidationOptions`, `Contract`(클래스 레벨 데코레이터), `contract`(빌더), 그리고 `Contracts`(`Contracts.crud(...)` 같은 계약 템플릿 네임스페이스)가 있습니다.

→ [검증](../validation/overview.md)

## 메서드 레벨 — 유틸리티 {#method-level--utilities}

### `@Memoize()` {#memoize}

인자의 `JSON.stringify` 결과를 키로 사용하여 메서드 결과를 인스턴스별로 메모이제이션합니다. 인메모리 전용이며 인스턴스가 유지되는 동안에만 유효합니다.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

실패 시 시도 사이에 **고정** 지연을 두고 메서드를 재시도합니다. `attempts`의 기본값은 3, `delay`의 기본값은 1000ms입니다.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

지수 백오프와 조건자 필터링을 데코레이터로 직접 사용하려면 `@omnitron-dev/titan/decorators`의 `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`를 사용하거나, `@omnitron-dev/titan/utils`의 `computeBackoff`를 직접 작성한 재시도 루프와 결합하세요. [복원력 / 재시도](../resilience/retry.md)를 참고하세요.

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

메서드를 지원 중단됨(deprecated)으로 표시하고 **호출될 때마다 경고를 로깅합니다**(인스턴스의 `logger` / `_logger` / `log` 또는 폴백 콘솔 경고를 통해 출력).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

`@omnitron-dev/titan/decorators`에서 내보내는 추가 유틸리티 메서드 인터셉터(및 `TimeoutError`)입니다. 메타데이터 전용 RPC 데코레이터와 달리, 이들은 런타임에 `descriptor.value`를 래핑합니다.

## 매개변수 레벨 {#parameter-level}

### `@Inject(token)` {#injecttoken}

이 매개변수에 대한 DI 토큰을 지정합니다. 심볼(symbol) 토큰과 멀티 토큰에는 필수이며, 클래스 토큰의 경우 선택 사항입니다(생성자 메타데이터에서 자동 감지됨).

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

의존성을 선택 사항으로 만듭니다. 등록된 프로바이더가 없으면 매개변수는 `undefined`를 전달받습니다.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

멀티 토큰에 등록된 모든 프로바이더를 주입합니다.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

`condition(context)`가 참이면 `token`을 주입하고, 그렇지 않으면 `fallback`으로 대체합니다.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

구성(configuration) 소스에서 값을 주입합니다. `@Value`는 구성 트리를 통해 값을 해결하고, `@InjectEnv`는 `process.env`를 읽으며, `@InjectConfig`는 `ConfigService`를 통해 값을 읽습니다([구성](../configuration/overview.md) 참고).

## 프로퍼티 레벨 {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

클래스 프로퍼티에 지연 게터(lazy getter)를 정의하고 첫 접근 시 의존성을 해결하는 **프로퍼티 데코레이터**(생성자 매개변수 데코레이터가 아님)입니다. 순환 의존성을 끊는 데 사용합니다.

→ [순환 의존성](../di/circular-dependencies.md)

## 라이프사이클 데코레이터 {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

`onInit` / `onDestroy` 라이프사이클 단계에서 실행되는 메서드를 표시합니다.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

`OnInit` / `OnDestroy` 인터페이스를 구현하는 것과 동일합니다. [라이프사이클 데코레이터](./lifecycle.md)를 참고하세요.

## 데코레이터 적용 순서 {#decorator-order}

**메타데이터 데코레이터**와 **래핑 인터셉터**를 구분해야 합니다.

- `@Public`, `@Auth`, `@RateLimit`, `@Cache`, `@Validate`는 `Reflect.defineMetadata(...)`만 호출합니다. 어떤 순서로 중첩하더라도 완전히 동일한 메타데이터가 생성되며, 호출 시점의 실행 순서는 선언 순서가 아니라 Netron의 요청 파이프라인에 의해 결정됩니다.
- `createMethodInterceptor`로 구현된 래핑 인터셉터(`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`)는 `descriptor.value`를 래핑하므로, 가장 바깥쪽 래퍼가 진입 시 가장 먼저 실행되고 반환 시 가장 마지막에 실행됩니다.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ 중첩에 관한 안내는 [메서드 트레이트](./method-traits.md)를 참고하세요.

## 안티패턴 {#anti-patterns}

- **비공개(private) 메서드에 `@Public` 데코레이터 적용하기.** 비공개 메서드는 외부에서 호출하도록 의도된 것이 아니므로, 이를 RPC로 호출 가능하게 만드는 것은 보안 위험을 초래합니다.
- **`@omnitron-dev/titan/decorators`의 `@RateLimit` 또는 `@Cache`가 런타임 제한이나 캐싱을 강제할 것이라 기대하기.** 이들은 Reflect 메타데이터만 기록합니다. 런타임 강제를 위해서는 `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` 및 `@omnitron-dev/titan-cache`를 사용하세요.
- **인스턴스 간 캐싱에 `@Memoize` 사용하기.** 메모이제이션은 인스턴스별로 동작합니다. 호출 및 인스턴스 전반에 걸친 공유 캐싱을 위해서는 `@omnitron-dev/titan-cache`의 `CacheService`를 주입하세요.
- **생성자에 데코레이터 적용하기.** Titan에서는 생성자에 붙은 데코레이터가 아무 동작도 하지 않습니다 — 프레임워크는 생성자 레벨이 아니라 클래스 레벨 데코레이터를 읽습니다. 메타데이터를 클래스로 옮기세요.
