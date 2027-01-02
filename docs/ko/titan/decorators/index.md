---
sidebar_position: 1
id: "ko/titan/decorators/index"
slug: "/ko/docs/titan/decorators"
title: "데코레이터"
description: "Titan이 제공하는 모든 데코레이터 — 각 데코레이터의 역할, 사용 시점, 그리고 가져올(import) 경로를 안내합니다."
locale: "ko"
canonicalId: "titan/decorators/index"
canonicalSha256: "299358f01b185fce"
---

# 데코레이터 {#decorators}

Titan의 데코레이터는 두 가지 경로에서 제공됩니다.

| 가져오기 경로                          | 제공 범위                                                   |
| -------------------------------------- | ----------------------------------------------------------- |
| `@omnitron-dev/titan`                  | 핵심 세트: `Service`, `Injectable`, `Inject`, `Optional`, `Singleton`, `Transient`, `Module`, `PostConstruct`, `PreDestroy` |
| `@omnitron-dev/titan/decorators`       | 전체 세트: 위 항목 전체에 더해 `Public`, `Auth`, `RateLimit`, `Cache`, `Scoped`, `Request`, `Global`, `Lazy`, `InjectAll`, `InjectMany`, `ConditionalInject`, `Value`, `InjectEnv`, `InjectConfig`, `Memoize`, `Retry`, `Deprecated`, `Validate`, `Contract`, `NoValidation`, `ValidateInput`, `ValidateOutput`, `WithValidationOptions`, `contract`, `Contracts`, `contractBuilder`, `Timeout`, `TimeoutError`, `Retryable`, `Log`, `Monitor` 및 커스텀 데코레이터 헬퍼(`createDecorator`, `createMethodInterceptor`, `createPropertyInterceptor`, `createParameterizedDecorator`, `combineDecorators`, `getCustomMetadata`, `getAllCustomMetadata`, `hasDecorator`, `getDecoratorOptions` — `v0.4.51`에서는 `CustomDecoratorConfig.hooks.onResolve`가 런타임에 구현되어 있지 않음에 유의하세요) |

일상적인 코드에서는 메인 엔트리에서 핵심 세트를 가져와 사용하고, 추가 기능이 필요할 때 `/decorators` 하위 경로를 사용하세요.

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

→ [모듈 정의하기](../modules-system/defining-modules.md)

### `@Injectable(options?)` {#injectableoptions}

클래스를 DI(의존성 주입)로 해결 가능하도록 표시합니다. 컨테이너가 해당 클래스를 생성할 수 있으며, 생성자 매개변수는 의존성으로 해결됩니다.

```typescript
@Injectable()
export class UsersRepository {
  constructor(private readonly db: Database) {}
}
```

`@Service`에는 `@Injectable()`이 내포되어 있습니다. 서비스가 아닌 헬퍼(리포지토리, 매퍼, 내부 유틸리티 등)에는 `@Injectable()`을 사용하세요.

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

정규화된 식별자(qualified identifier) 형식은 `name@version`입니다. `name`은 `/^[a-zA-Z0-9]+(\.[a-zA-Z0-9]+)*$/` 패턴과 일치해야 하며, 영문자, 숫자, 점(네임스페이스 구분용)만 사용할 수 있습니다. `version`을 지정하는 경우 유효한 semver 형식이어야 합니다.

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

`Singleton`과 `Transient`는 메인 엔트리에서도 다시 내보내지며(re-export), `Scoped`와 `Request`는 `/decorators`에 있습니다.

→ [스코프](../di/scopes.md)

### `@Global()` {#global}

모듈을 전역으로 표시합니다. 명시적인 `imports` 없이도 애플리케이션의 모든 모듈에서 해당 모듈의 export를 사용할 수 있게 됩니다.

```typescript
@Global()
@Module({
  providers: [LoggerService],
  exports:   [LoggerService],
})
class LoggerModule {}
```

필요한 경우에만 제한적으로 사용하세요. 프레임워크 인프라 용도로 예약되어 있습니다.

## 메서드 수준 — RPC {#method-level--rpc}

### `@Public(options?)` {#publicoptions}

메서드(또는 프로퍼티)를 Netron을 통해 외부에 노출합니다. 옵션 객체에는 `auth`, `transports`, `readonly`, `holds`와 메타데이터 전용 슬롯(`rateLimit`, `cache`, `audit`, `prefetch`)을 포함할 수 있습니다. `@Public`이 없는 메서드는 프로세스 내부에서는 보이지만 RPC로 호출할 수는 없습니다.

> **강제 적용 필드 vs 메타데이터 전용 필드:** 런타임에 Netron은 `auth`, `transports`, `readonly`, `holds`(`holds: true`는 HTTP 지연 시간 윈도우에서 롱폴 대기 시간을 제외함)를 강제 적용합니다. 반면 `rateLimit`, `cache`, `audit`, `prefetch` 필드는 Reflect 메타데이터만 기록하며, Titan/Netron은 이 필드들을 바탕으로 속도 제한(rate limiting), 응답 캐싱, 감사(auditing), 프리페치(prefetching)를 **자동으로 수행하지 않습니다**. 런타임에 강제 적용이 필요한 경우 `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit`, `@omnitron-dev/titan-cache`, 또는 Netron 미들웨어를 사용하세요.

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

`@Public`은 **옵트인(opt-in)** 방식입니다. 기본값은 내부 전용이며, 프로세스 내부에서는 문제없어 보이는 메서드가 명시적 결정 없이 조용히 RPC 호출 가능 상태가 되어서는 안 됩니다.

멤버의 `transports` 목록은 서비스 자체의 목록을 좁힐 수만 있으며, 넓힐 수는 없습니다. 생략하면 제한이 없음을 의미하고, `[]`는 모든 원격 트랜스포트를 거부합니다. 동일한 규칙이 메서드와 프로퍼티, HTTP 및 영구(persistent) 트랜스포트 모두에 적용됩니다. 자세한 내용은 [트랜스포트 경계](../netron/transports.md#configuring-transports)를 참조하세요. `@Public({ transports: [...] })`와 별도의 `@Auth(...)`는 어떤 순서로 조합해도 함께 동작하며, 트랜스포트 옵션이 인증/인가 요구 사항을 지우지는 않습니다.

### `@Auth(config)` {#authconfig}

메서드의 인증 및 인가를 구성합니다. 관심사를 깔끔하게 분리하려면 `@Public()`과 함께 사용하세요. `AuthConfig`의 구조는 다음과 같습니다.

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

정책 프레임워크(`@omnitron-dev/titan/netron/auth`의 `BuiltInPolicies` 참조)는 재사용 가능한 `requireRole`, `requireAnyRole`, `requireAllRoles`, `requirePermission` 등의 정책을 제공합니다.

→ [Netron 인증](../netron/authentication.md)

### `@RateLimit(config)` {#ratelimitconfig}

`@omnitron-dev/titan/netron/auth`의 `RateLimitConfig`를 사용하여 메서드에 속도 제한 Reflect 메타데이터(`method:rateLimit`)를 기록합니다.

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

`RateLimitConfig`에는 최상위 `limit` 프로퍼티가 없으며, 제한 값은 `defaultTier`와 `tiers`(각 `RateLimitTier`에는 `name: string`이 필수)를 통해 구성합니다.

> **메타데이터 전용:** `@omnitron-dev/titan/decorators`의 `@RateLimit`은 Reflect 메타데이터만 연결할 뿐, Netron이 디스패치 시 이를 **자동으로 강제 적용하지는 않습니다**. 런타임에 속도 제한을 적용하려면 트랜스포트의 `TransportRequestLimiter`, Netron HTTP 속도 제한 미들웨어, 또는 `@omnitron-dev/titan-ratelimit`에서 내보내는 래핑용 `@RateLimit` 데코레이터(`window` 대신 `windowMs`를 받음)를 사용하세요.

→ [titan-ratelimit](../modules/ratelimit.mdx)

### `@Cache(config)` {#cacheconfig}

메서드에 캐시 Reflect 메타데이터(`method:cache`)를 기록합니다.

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

> **메타데이터 전용:** `@omnitron-dev/titan/decorators`의 `@Cache`는 메서드 호출 자체를 래핑하거나 캐싱하지 않으며, 커스텀 인터셉터나 도구를 위한 메타데이터만 저장합니다. 실제 캐싱을 수행하려면 `@omnitron-dev/titan-cache`에서 `CacheService`를 주입하거나 인스턴스별 인메모리 메모이제이션을 위해 `@Memoize()`를 사용하세요.

→ [titan-cache](../modules/cache.mdx)

### `@Validate({ input, output })`와 `@Contract(contract)` {#validateschema-options-and-contractcontract}

서비스 클래스(`@Contract`) 또는 개별 메서드(`@Validate`, `@ValidateInput`, `@ValidateOutput`)에 Zod 스키마를 연결합니다.

```typescript
import { contract, z } from '@omnitron-dev/titan/validation';
import { Contract, Public, Service, Validate, ValidateInput } from '@omnitron-dev/titan/decorators';

const UsersContract = contract(
  {
    create:   { input: CreateUserSchema },
    findById: { input: FindByIdInput, output: UserSchema },
  },
  { name: 'users', version: '1.0.0' },
);

// Place @Contract ABOVE @Service (or pass @Service({ name, version, contract })).
// Netron RPC dispatch automatically validates `contract.input` (failing with 400 INVALID_ARGUMENT).
@Contract(UsersContract)
@Service('users@1.0.0')
class UsersService {
  @Public()
  async create(input: z.infer<typeof CreateUserSchema>) {
    // input has been validated against UsersContract.methods.create.input.
  }

  // @Validate / @ValidateInput / @ValidateOutput record method metadata;
  // enforce them (and `output` / `stream` schemas, throwing 422 ValidationError)
  // via `new ValidationMiddleware(new ValidationEngine())` (`applyToInstance` / `wrapService` / `wrapMethod`).
  @ValidateInput(CreateUserSchema)
  async createLocal(input: z.infer<typeof CreateUserSchema>) { /* … */ }

  @Validate({ input: FindByIdInput, output: UserSchema })
  async findByIdLocal(input: { id: string }) { /* … */ }
}
```

> **자동 RPC 디스패치 vs `ValidationMiddleware`:** `v0.4.51`에서 Netron RPC 디스패치는 클래스 수준의 `@Contract(...)` `input` 스키마만 강제 적용합니다(실패 시 `TitanError` `400 INVALID_ARGUMENT`를 throw). WebSocket / TCP / Unix 트랜스포트가 계약(contract) 메타데이터를 전달받을 수 있도록 `@Contract`는 `@Service` **위에** 배치하거나 `@Service({ name, version, contract })` 내부에 `contract`를 전달하세요. 메서드 데코레이터(`@Validate`, `@ValidateInput`, `@ValidateOutput`, `@NoValidation`, `@WithValidationOptions`)와 `output`/`stream` 검사는 `@omnitron-dev/titan/validation`의 `new ValidationMiddleware(new ValidationEngine())`(`applyToInstance` / `wrapService` / `wrapMethod`)로 래핑한 경우에만 실행됩니다.

`@Validate`는 단순 스키마나 매개변수 데코레이터가 아니라 `MethodContract` 객체(`{ input?, output?, errors?, stream?, options? }`)를 받는 **메서드** 데코레이터입니다. `@omnitron-dev/titan/decorators`에서 제공하는 기타 유효성 검사 내보내기 항목으로는 `ValidateInput`, `ValidateOutput`, `NoValidation`, `WithValidationOptions`, `Contract`, `contract`, `contractBuilder`, 그리고 `Contracts`(`Contracts.crud(...)` 등의 템플릿 네임스페이스)가 있습니다.

→ [유효성 검사](../validation/overview.md)

## 메서드 수준 — 유틸리티 {#method-level--utilities}

### `@Memoize()` {#memoize}

인수의 `JSON.stringify` 결과를 키로 사용하여 메서드 결과를 인스턴스별로 메모이제이션합니다. 인메모리에서만 동작하며 해당 인스턴스의 수명 동안 유지됩니다.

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

데코레이터에서 직접 지수 백오프(exponential backoff)와 조건부 필터링을 사용하려면 `@omnitron-dev/titan/decorators`의 `@Retryable({ attempts?, delay?, maxDelay?, backoff?, retryOn? })`를 사용하거나, `@omnitron-dev/titan/utils`의 `computeBackoff`를 직접 작성한 재시도 루프와 결합하세요. 자세한 내용은 [복원력 / 재시도](../resilience/retry.md)를 참조하세요.

### `@Deprecated({ message?, version? })` {#deprecated-message-version-}

메서드를 사용 중단 예정(deprecated)으로 표시하고 **호출될 때마다 경고를 로깅합니다**(인스턴스의 `logger` / `_logger` / `log`를 사용하거나, 없을 경우 콘솔 경고로 폴백).

```typescript
@Deprecated({ message: 'Use findById instead', version: '2.0.0' })
async getUser(id: string) { /* … */ }
```

### `@Timeout({ ms })`, `@Retryable(...)`, `@Log({...})`, `@Monitor({...})` {#timeout-ms--retryable-log-monitor}

`@omnitron-dev/titan/decorators`에서 내보내는 추가 유틸리티 메서드 인터셉터(및 `TimeoutError`)입니다. 메타데이터 전용 RPC 데코레이터와 달리, 이 데코레이터들은 런타임에 `descriptor.value`를 래핑합니다.

## 매개변수 수준 {#parameter-level}

### `@Inject(token)` {#injecttoken}

해당 매개변수의 DI 토큰을 지정합니다. 심볼(symbol) 토큰과 멀티 토큰(multi-token)에는 필수이며, 클래스 토큰의 경우 생성자 메타데이터에서 자동 감지되므로 선택 사항입니다.

```typescript
constructor(
  @Inject(LOGGER_TOKEN) private readonly logger: ILogger,
  private readonly db: Database,                            // class token; @Inject not needed
) {}
```

### `@Optional()` {#optional}

의존성을 선택 사항으로 지정합니다. 등록된 프로바이더가 없으면 매개변수는 `undefined`를 전달받습니다.

```typescript
constructor(
  @Optional() @Inject(METRICS_TOKEN) private readonly metrics?: IMetrics,
) {}
```

### `@InjectAll(token)`, `@InjectMany(token)` {#injectalltoken-injectmanytoken}

멀티 토큰에 등록된 모든 프로바이더를 주입합니다.

### `@ConditionalInject(token, condition, fallback?)` {#conditionalinject}

인수가 없는 조건 함수 `condition(): boolean`이 `true`를 반환하면 `token`을 주입하고, 그렇지 않으면 `fallback`으로 대체합니다.

### `@Value(path, default?)`, `@InjectEnv(key, default?)`, `@InjectConfig(path)` {#valuepath-default-injectenvkey-default-injectconfigpath}

구성(configuration) 소스에서 값을 주입합니다. `@Value`는 구성 트리를 통해 값을 해결하고, `@InjectEnv`는 `process.env`를 읽으며, `@InjectConfig`는 `ConfigService`를 통해 값을 읽습니다([구성(Configuration)](../configuration/overview.md) 참조).

## 프로퍼티 수준 {#property-level}

### `@Lazy(tokenFactory)` {#lazytokenfactory}

생성자 매개변수 데코레이터가 아닌 **프로퍼티 데코레이터**로, 클래스 프로퍼티에 지연 getter를 정의하고 첫 접근 시 의존성을 해결합니다. 순환 의존성을 끊기 위해 사용합니다.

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

`OnInit` / `OnDestroy` 인터페이스를 구현하는 것과 동일합니다. 자세한 내용은 [라이프사이클 데코레이터](./lifecycle.md)를 참조하세요.

## 데코레이터 순서 {#decorator-order}

**메타데이터 데코레이터**와 **래핑 인터셉터**를 구분해야 합니다.

- `@Public`, `@Auth`, `@RateLimit`, `@Cache`, `@Validate`는 `Reflect.defineMetadata(...)`만 호출합니다. 메서드 메타데이터 데코레이터를 어떤 순서로 쌓아도 정확히 동일한 메타데이터가 생성되며, 호출 시점의 실행 순서는 선언 순서가 아니라 Netron의 요청 파이프라인에 의해 결정됩니다. (클래스 수준 유효성 검사의 경우 클래스 데코레이터가 아래에서 위로 평가되고 `@Contract`가 기존 `'netron:service'` 메타데이터에 병합되므로 `@Contract(...)`를 `@Service(...)` **위에** 배치하거나 `@Service({ name, version, contract })`에 `contract`를 전달하세요.)
- `createMethodInterceptor`로 구현된 래핑 인터셉터(`@Memoize`, `@Retry`, `@Retryable`, `@Timeout`, `@Log`, `@Monitor`, `@Deprecated`)는 `descriptor.value`를 래핑하므로, 가장 바깥쪽 래퍼가 진입 시 가장 먼저 실행되고 반환 시 가장 마지막에 실행됩니다.

```typescript
@Public()
@Auth({ roles: ['admin'] })
@Validate({ input: InputSchema })
@Timeout({ ms: 5_000 })
async dangerousOp(input: Input) { /* … */ }
```

→ 데코레이터 중첩 가이드라인은 [메서드 특성](./method-traits.md)을 참조하세요.

## 안티 패턴 {#anti-patterns}

- **비공개(private) 메서드에 `@Public`을 붙이는 경우.** 비공개 메서드는 외부에서 호출하도록 의도된 것이 아니므로, 이를 RPC로 호출 가능하게 만드는 것은 보안 위험입니다.
- **`@omnitron-dev/titan/decorators`의 `@RateLimit`이나 `@Cache`가 런타임 제한이나 캐싱을 강제할 것이라 기대하는 경우.** 이 데코레이터들은 Reflect 메타데이터만 기록합니다. 런타임 강제 적용을 위해서는 `TransportRequestLimiter` / `@omnitron-dev/titan-ratelimit` 및 `@omnitron-dev/titan-cache`를 사용하세요.
- **인스턴스 간 캐싱에 `@Memoize`를 사용하는 경우.** 메모이제이션은 인스턴스별로만 동작합니다. 여러 호출과 인스턴스 간에 공유되는 캐싱을 위해서는 `@omnitron-dev/titan-cache`에서 `CacheService`를 주입하세요.
- **생성자에 데코레이터를 붙이는 경우.** Titan에서는 생성자에 붙인 데코레이터가 아무 동작도 하지 않습니다. 프레임워크는 생성자 수준이 아니라 클래스 수준의 데코레이터를 읽으므로 메타데이터는 클래스로 옮기세요.
