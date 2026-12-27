---
sidebar_position: 1
id: "ko/titan/decorators/index"
slug: "/ko/docs/titan/decorators"
title: "데코레이터"
description: "Titan이 제공하는 모든 데코레이터의 역할, 사용 시점, 임포트 경로를 안내합니다."
locale: "ko"
canonicalId: "titan/decorators/index"
canonicalSha256: "f3f8f07f288bd5f0"
---

# 데코레이터 {#decorators}

Titan의 데코레이터는 두 가지 경로에서 제공됩니다.

| 임포트 경로 | 제공 범위 |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan` | 핵심 데코레이터: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators` | 전체 데코레이터: 위 항목 모두에 더해 `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `contract`, `Timeout`, `Retryable`, `Log`, `Monitor` |

일반적인 코드에서는 메인 엔트리에서 핵심 데코레이터를 임포트하고, 추가 기능이 필요할 때 `/decorators` 하위 경로를 사용합니다.

## 클래스 수준 {#class-level}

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

→ [모듈 정의](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

클래스를 DI로 해결할 수 있도록 표시합니다. 컨테이너가 인스턴스를 생성할 수 있으며, 생성자 매개변수는 의존성으로 해결됩니다.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service`에는 `@Injectable()`이 내포되어 있습니다. 서비스가 아닌 헬퍼(리포지토리, 매퍼, 내부 유틸리티 등)에는 `@Injectable()`을 사용합니다.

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

// Defaults — derived from class name
@Service()
class UsersService {}
```

정규화된 식별자는 `name@version` 형식입니다. `name`은 `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` 패턴과 일치해야 하며, 영문자, 숫자, 점(`.`)만 허용됩니다(점은 네임스페이스 구분용). `version`을 지정하는 경우 유효한 semver여야 합니다.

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

`Singleton`과 `Transient`는 메인 엔트리에서도 다시 내보내며, `Scoped`와 `Request`는 `/decorators`에 있습니다.

→ [스코프](../di/scopes.md)

### `@Global()` {#global}

모듈을 전역 모듈로 표시합니다. 전역 모듈의 내보내기는 명시적인 임포트 없이 애플리케이션의 모든 모듈에서 사용할 수 있습니다.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

꼭 필요한 경우에만 제한적으로 사용하며, 주로 프레임워크 인프라용으로 예약되어 있습니다.

## 메서드 수준 — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

메서드(또는 프로퍼티)를 Netron을 통해 노출합니다. 옵션 객체에는 `auth`, `rateLimit`, `cache`, `audit`, `prefetch`, `transports`, `readonly` 구성을 전달할 수 있습니다. `@Public`이 없는 메서드는 프로세스 내부에서는 접근할 수 있지만 RPC로 호출할 수는 없습니다.

```typescript
@Service('users@1.0.0')
class UsersService {
  // Plain exposure.
  @Public()
  async findById(id: string) { /* … */ }

  // Inline configuration of everything @Public knows about.
  @Public({
    auth:      { roles: ['admin'] },
    rateLimit: { limit: 100, window: 60_000 },
    cache:     { ttl: 30_000 },
    transports: ['ws', 'tcp'],
  })
  async heavyMethod(query: string) { /* … */ }

  private internalHelper() { /* not exposed */ }
}
```

`@Public`은 **옵트인(opt-in)** 방식입니다. 기본값은 내부 전용이며, 프로세스 내부에서 정상적으로 동작하는 메서드가 명시적인 결정 없이 암묵적으로 RPC 호출 가능 상태가 되어서는 안 됩니다.

멤버의 `transports` 목록은 서비스 자체의 목록을 좁힐 수만 있으며 확장할 수는 없습니다. 생략하면 제한이 없음을 의미하고, `[]`는 모든 원격 트랜스포트를 거부합니다. 동일한 규칙이 메서드와 프로퍼티, HTTP 및 영구 트랜스포트 모두에 적용됩니다. [트랜스포트 경계](../netron/transports.md#configuring-transports)를 참고하세요.
`@Public({ transports: [...] })`와 별도의 `@Auth(...)`는 데코레이터 순서와 무관하게 조합되며, 트랜스포트 옵션이 권한 부여 요구 사항을 지우지는 않습니다.

### `@Auth(config)` {#authconfig}

메서드의 인증 및 권한 부여를 구성합니다. 관심사를 더욱 깔끔하게 분리하려면 `@Public()`과 함께 사용합니다. `AuthConfig`의 형태는 다음과 같습니다.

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

속도 제한(rate limiting)을 구성합니다. 기본 형태는 다음과 같습니다.

```typescript
@Public()
@RateLimit({ limit: 100, window: 60_000 })   // 100 requests per minute
async searchDocuments(query: string) { /* … */ }
```

고급(티어 기반) 형태는 다음과 같습니다.

```typescript
@Public()
@RateLimit({
  defaultTier: { name: 'free',    limit: 10,  burst: 20  },
  tiers:       { premium:        { limit: 100, burst: 150 } },
  window:      60_000,
})
async searchDocuments(query: string) { /* … */ }
```

실제 `RateLimitConfig`는 `@omnitron-dev/titan/netron/auth/rate-limiter.ts`에 정의되어 있습니다.

이 데코레이터는 제한 설정을 **기록**합니다. 즉, Netron의 권한 부여 계층이 읽는 메타데이터를 작성합니다. `@omnitron-dev/titan-ratelimit`에서 내보내는 같은 이름의 또 다른 데코레이터는 메서드를 **래핑**하여 자체적으로 제한을 적용합니다. 두 데코레이터는 임포트 경로와 옵션(`window` 대 `windowMs`)으로 구분되므로, 둘을 혼용하는 스택은 컴파일되더라도 코드에서 읽히는 의도와 다르게 동작할 수 있습니다.

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

메서드 결과를 캐싱합니다. 형태는 다음과 같습니다.

```typescript
@Public()
@Cache({
  ttl:          30_000,                          // ms
  keyGenerator: (args) => `user:${args[0]}`,     // optional; default uses args hash
  invalidateOn: ['user:updated'],                // events that bust this cache
  maxSize:      1_000,
})
async findById(id: string) { /* … */ }
```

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

`@Validate`는 **메서드** 데코레이터입니다. 단일 스키마나 매개변수 데코레이터가 아니라, Zod 스키마들로 구성된 `MethodContract` 옵션 객체(`{ input?, output?, errors?, stream?, options? }`)를 인수로 받습니다.

그 밖의 검증 데코레이터로는 `ValidateInput`, `ValidateOutput`, `NoValidation`, `Contracts`(클래스 수준), `contract`(빌더)가 있습니다.

→ [검증](../validation/overview.md)

## 메서드 수준 — 유틸리티 {#method-level--utilities}

### `@Memoize()` {#memoize}

인수의 `JSON.stringify` 결과를 키로 사용하여 인스턴스별로 메서드 결과를 메모이제이션합니다. 메모리에만 저장되며 인스턴스 수명 동안 유지됩니다.

```typescript
@Memoize()
private computeHash(input: string) { /* … */ }
```

### `@Retry({ attempts?, delay? })` {#retry-attempts-delay-}

실패 시 시도 사이에 **고정** 지연 시간을 두고 메서드를 재시도합니다. `attempts`의 기본값은 3, `delay`의 기본값은 1000 ms입니다.

```typescript
@Retry({ attempts: 3, delay: 200 })
async fetchUpstream() { /* … */ }
```

지수 백오프(exponential backoff)와 분류기(classifier) 기반 판단이 필요한 경우 `@omnitron-dev/titan/utils`의 `computeBackoff` 헬퍼를 직접 작성한 재시도 루프와 함께 사용하세요. [복원력 / 재시도](../resilience/retry.md)를 참고하세요.

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

메서드를 사용 중단(deprecated)으로 표시합니다. 메타데이터 전용이며 프레임워크가 별도의 경고를 로깅하지는 않습니다.

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

`@omnitron-dev/titan/decorators/utility.ts`에 있는 추가 유틸리티 인터셉터입니다. 사용 빈도는 상대적으로 낮으며, 최신 시그니처는 소스를 참고하세요.

## 매개변수 수준 {#parameter-level}

### `@Inject(token)` {#injecttoken}

해당 매개변수의 DI 토큰을 지정합니다. 심볼 토큰과 멀티 토큰에는 필수이며, 클래스 토큰의 경우 생성자 메타데이터에서 자동으로 감지되므로 선택 사항입니다.

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

의존성을 선택 사항으로 지정합니다. 등록된 프로바이더가 없으면 매개변수에 `undefined`가 전달됩니다.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

멀티 토큰에 등록된 모든 프로바이더를 주입합니다.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

구성 소스에서 값을 주입합니다. `@Value`는 구성 트리를 통해 값을 해결하고, `@InjectEnv`는 `process.env`를 읽으며, `@InjectConfig`는 `ConfigService`를 통해 값을 읽습니다([구성](../configuration/overview.md) 참고).

### `@Lazy(tokenFactory)` {#lazytokenfactory}

처음 사용할 때 지연 해결되는 토큰을 주입합니다. 순환 의존성을 끊기 위해 사용합니다.

→ [순환 의존성](../di/circular-dependencies.md)

## 라이프사이클 데코레이터 {#lifecycle-decorators}

### `@PostConstruct()`, `@PreDestroy()` {#postconstruct-predestroy}

`onInit` / `onDestroy` 라이프사이클 단계에서 실행할 메서드를 표시합니다.

```typescript
@PostConstruct()
async warm() { /* … */ }

@PreDestroy()
async drain() { /* … */ }
```

`OnInit` / `OnDestroy` 인터페이스를 구현하는 것과 동일합니다. [라이프사이클 데코레이터](./lifecycle.md)를 참고하세요.

## 데코레이터 순서 {#decorator-order}

데코레이터를 중첩할 때 선언 순서는 **바깥쪽에서 안쪽(outermost-first)**이며, 호출 시 실행 순서는 **안쪽에서 바깥쪽(inside-out)**입니다.

```typescript
@Public()                                              //  ← outer
@Auth({ roles: ['admin'] })                            //
@RateLimit({ limit: 10, window: 60_000 })              //
@Validate({ input: InputSchema })                      //  ← inner, runs first
async dangerousOp(input: Input) { /* … */ }
```

→ 중첩 가이드는 [메서드 트레이트](./method-traits.md)를 참고하세요.

## 안티패턴 {#anti-patterns}

- **비공개 메서드에 `@Public` 적용:** 비공개 메서드는 외부 호출용이 아니므로 이를 RPC로 호출 가능하게 만드는 것은 보안 위험입니다.
- **인라인 구성과 데코레이터 혼용:** `@Public({ auth: …, rateLimit: …, cache: … })`는 `@Public() @Auth(…) @RateLimit(…) @Cache(…)`를 중첩한 것과 동일합니다. 프로젝트마다 한 가지 스타일을 선택해 일관되게 사용하세요.
- **인스턴스 간 캐싱에 `@Memoize` 사용:** 메모이제이션은 인스턴스별로만 적용됩니다. 여러 호출과 클라이언트 간에 캐시를 공유하려면 `@Cache`를 사용하세요.
- **생성자에 데코레이터 적용:** Titan에서는 생성자에 붙인 데코레이터가 아무 동작도 하지 않습니다. 프레임워크는 생성자 수준이 아니라 클래스 수준의 데코레이터를 읽으므로 메타데이터를 클래스로 옮기세요.
