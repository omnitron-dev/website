---
sidebar_position: 4
id: "ko/titan/di/tokens"
slug: "/ko/docs/titan/di/tokens"
title: "토큰"
description: "클래스, 심볼, 멀티, 지연(lazy), 비동기, 선택적, 설정, 스트림 등 다양한 토큰 패밀리를 살펴봅니다."
locale: "ko"
canonicalId: "titan/di/tokens"
canonicalSha256: "9765d2fbebc03952"
---

# 토큰 {#tokens}

토큰은 컨테이너가 프로바이더를 조회할 때 사용하는 키입니다. Nexus는 다양한 사용 사례에 맞는 풍부한 토큰 생성자 패밀리를 제공합니다.

```typescript
import {
  createToken,
  createMultiToken,
  createLazyToken,
  createOptionalToken,
  createAsyncToken,
  createConfigToken,
  createScopedToken,
  createStreamToken,
  isToken,
  isMultiToken,
  isOptionalToken,
  tokenFromClass,
  getTokenName,
} from '@omnitron-dev/titan/nexus';
```

## 토큰 인터페이스 {#token-interface}

모든 토큰은 다음 인터페이스를 구현합니다:

```typescript
interface Token<T = any> {
  readonly id:       symbol;
  readonly name:     string;
  readonly metadata: TokenMetadata;
  readonly type?:    T;
  toString(): string;
}
```

팬텀 속성 `type?: T`는 컴파일 타임 타입 검사를 위한 값 타입을 전달하며, 런타임에는 참조 동등성(식별자 = `id` 심볼)으로 토큰을 매칭합니다.

## 토큰 종류 {#token-kinds}

### 클래스 토큰 — 클래스 자체 {#class-token--the-class-itself}

```typescript
@Service({ name: 'users' })
class UsersService {}

container.resolve(UsersService);    // class is the token
```

구체적인 클래스가 있다면 그 클래스 **자체**가 토큰이 됩니다. 이는 서비스 클래스에서 가장 관용적으로 사용되는 형태입니다.

### 심볼 토큰 — `createToken<T>(name)` {#symbol-token--createtokentname}

```typescript
interface ILogger { info(msg: string): void; }
const LOGGER = createToken<ILogger>('Logger');

container.register(LOGGER, { useClass: ConsoleLogger });
const logger = container.resolve(LOGGER);  // ILogger
```

이름은 디버그 레이블인 **동시에** 레지스트리 키 역할을 합니다. `createToken`은 프로세스 전역 레지스트리에 이름별로 캐싱하므로, 메타데이터 없이 호출한 두 번의 `createToken('Logger')`는 **동일한** 토큰 인스턴스를 반환합니다. 런타임에는 여전히 `symbol` 식별자로 토큰을 매칭하며, 레지스트리는 단지 주어진 이름에 대해 해당 식별자가 공유되도록 보장할 뿐입니다.

사용 대상: 인터페이스, 설정 번들, 서드파티 타입.

### 멀티 토큰 — `createMultiToken<T>(name)` {#multi-token--createmultitokentname}

```typescript
const VALIDATORS = createMultiToken<IValidator>('Validators');

container.register(VALIDATORS, { useClass: EmailValidator }, { multi: true });
container.register(VALIDATORS, { useClass: PasswordValidator }, { multi: true });

const validators = container.resolveAll(VALIDATORS);  // IValidator[]
```

`resolveAll(token)`(또는 `@omnitron-dev/titan/decorators`의 `@InjectAll(token)`)을 사용하세요. `container.resolve(VALIDATORS)`는 첫 번째 프로바이더만 반환합니다. 사용 대상: 플러그인 등록, 미들웨어 체인, 유효성 검사기.
자세한 내용은 [다중 주입](./multi-injection.md)을 참조하세요.

### 선택적 토큰 — `createOptionalToken<T>(name)` {#optional-token--createoptionaltokentname}

```typescript
const METRICS = createOptionalToken<IMetrics>('Metrics');

@Service({ name: 'users' })
class UsersService {
  constructor(@Inject(METRICS) private readonly metrics?: IMetrics) {}
  // metrics is undefined if no provider was registered.
}
```

런타임에는 `isOptionalToken(token)`으로 이 토큰을 구분합니다.

### 지연 토큰 — `createLazyToken<T>(name, metadata?)` {#lazy-token--createlazytokentname-metadata}

```typescript
const AUTH = createLazyToken<AuthService>('Auth');
```

토큰을 지연(`isLazy: true`)으로 표시합니다. `container.resolveLazy(AUTH)`와 함께 사용하면 처음 사용할 때까지 인스턴스 생성을 지연할 수 있습니다.
순환 임포트 그래프를 끊는 데 유용합니다. 자세한 내용은 [순환 의존성](./circular-dependencies.md)을 참조하세요.

### 비동기 토큰 — `createAsyncToken<T>(name)` {#async-token--createasynctokentname}

```typescript
const REMOTE = createAsyncToken<RemoteService>('Remote');

container.register(REMOTE, {
  useFactory: async () => connectRemote(),
  async:      true,
});

const remote = await container.resolveAsync(REMOTE);
```

### 설정 토큰 — `createConfigToken<T>(name, { validate?, defaults? })` {#config-token--createconfigtokentname--validate-defaults-}

설정 번들 전용의 타입이 지정된 토큰으로, 설정 토큰 정의를 읽는 컨슈머를 위해 선택적인 `validate` 및 `defaults` 메타데이터를 포함합니다.

### 스트림 토큰 — `createStreamToken<T>(name)` {#stream-token--createstreamtokentname}

스트리밍 값(비동기 이터러블)을 위한 토큰입니다. 프로바이더가 데이터를 지속적으로 생성(yield)하는 고급 패턴에서 사용됩니다.

### 스코프 토큰 — `createScopedToken<T>(name, scope)` {#scoped-token--createscopedtokentname-scope}

문서화 및 검사를 위해 토큰에 `scope` 메타데이터 필드를 추가합니다(`RegistrationService`는 `token.scope`를 자동으로 강제하지 않으므로, 생명주기 스코프를 적용하려면 프로바이더 정의, `@Injectable({ scope })`, 또는 등록 옵션에 `scope`를 설정하세요).

## 클래스 → 토큰 헬퍼 {#class--token-helper}

```typescript
const token = tokenFromClass(UsersService);
// Equivalent to using UsersService directly as the token,
// but returns the canonical Token<UsersService> object.
```

클래스에서 토큰을 다시 도출하지 않고 로그나 오류 메시지 등에 토큰을 전달해야 할 때 유용합니다.

## 토큰 주입하기 {#injecting-tokens}

클래스 내부에서 클래스가 아닌 토큰을 주입할 때는 `@Inject(TOKEN)`을 사용합니다:

```typescript
import { Inject } from '@omnitron-dev/titan';
import { InjectAll } from '@omnitron-dev/titan/decorators';

@Service({ name: 'users' })
class UsersService {
  constructor(
    @Inject(LOGGER)        private readonly logger:     ILogger,
    @InjectAll(VALIDATORS) private readonly validators: IValidator[],
    @Inject(Database)      private readonly db:         Database,  // class token
  ) {}
}
```

클래스 토큰에는 `@Inject`가 필요하지 않습니다. Titan은 TypeScript가 방출하는 생성자 메타데이터를 사용하기 때문입니다. 반면 심볼 기반 토큰은 TypeScript가 메타데이터를 방출할 수 없으므로 항상 `@Inject`가 필요합니다.

## 토큰 고유성 {#token-uniqueness}

토큰은 런타임에 `symbol` 식별자로 매칭되며, `createToken`은 이름 키 기반의 프로세스 전역 레지스트리로 이 식별자를 뒷받침합니다. 따라서 메타데이터 없이 호출한 두 번의 `createToken('Logger')`는 **동일한** 토큰을 반환합니다. 메타데이터를 전달하면 캐시를 우회하여 캐싱되지 않은 새로운 토큰을 생성합니다.

명확성을 위해 독립적으로 생성된 토큰을 이름 기반 레지스트리로 일치시키는 데 의존하기보다, 공유 모듈에 공유 토큰을 한 번만 선언하고 모든 곳에서 임포트해 사용하는 것이 좋습니다.

## 토큰 명명 규칙 {#token-naming-conventions}

| 규칙                | 예시                                  |
| ------------------- | ------------------------------------- |
| `SCREAMING_SNAKE`   | `LOGGER`, `API_KEY`, `DB_POOL`        |
| 설명적인 이름       | `'Logger'`, `'DatabasePool'`          |
| 접미사 `_TOKEN`     | `LOGGER_TOKEN` (에코시스템 모듈)      |
| 접미사 `_OPTIONS`   | `LOGGER_OPTIONS`, `CACHE_OPTIONS`     |

에코시스템 모듈(`titan-cache`, `titan-redis` 등)은 내보내는 토큰에 일관되게 `_TOKEN` 접미사를 사용합니다.

## 안티패턴 {#anti-patterns}

- **단순 문자열 또는 심볼 토큰 사용.** `ServiceIdentifier<T>`는 컴파일 타임과 런타임 모두에서 원시 `string` 및 `symbol` 토큰을 허용하지만, 단순 문자열은 팬텀 값 타입을 가지지 않아 조용한 오타 충돌을 유발할 수 있습니다. 타입이 지정된 식별자를 위해서는 `createToken<T>(name)`을 사용하는 것이 좋습니다.
- **구현 파일에 토큰 선언.** `LOGGER`를 주입받는 컨슈머가 토큰을 얻기 위해 구현체까지 임포트해야 해서는 안 됩니다. 구현체도 함께 임포트할 수 있도록 토큰은 별도 파일(또는 `*.tokens.ts` 배럴 파일)에 배치하세요.
- **사용처에서 토큰 재생성.** `createToken`이 전역 레지스트리를 통해 단순 이름을 일치시켜 주긴 하지만, 각 호출 지점에서 토큰을 다시 생성하는 방식은 취약합니다(오타가 나거나 메타데이터 인자가 추가되면 식별자가 달라집니다). 항상 동일한 토큰 인스턴스를 임포트하세요.
