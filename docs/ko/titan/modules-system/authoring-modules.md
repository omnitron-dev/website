---
sidebar_position: 4
id: "ko/titan/modules-system/authoring-modules"
slug: "/ko/docs/titan/modules-system/authoring-modules"
title: "모듈 작성하기"
description: "커뮤니티와 공유할 Titan 모듈을 빌드하고 패키징하며 게시하는 방법입니다."
locale: "ko"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "3680136bef8e7c38"
---

# 모듈 작성하기 {#authoring-a-module}

이 문서는 Titan 모듈을 작성하기 위한 표준 레시피입니다. 모든 공식 `titan-*` 패키지는 이 템플릿을 기반으로 구축되며, 도입할 가치가 있는 모든 커뮤니티 모듈 역시 동일한 구조를 따릅니다.

목표는 **공식 모듈과 동일한 형태와 동작을 갖춘 모듈**을 만드는 것입니다. 즉, 타입이 지정된 `forRoot` 옵션, 생명주기를 인식하는 서비스, 내보낸 토큰을 갖추고, 동일한 형식으로 문서화되어 기존 애플리케이션에 별다른 이질감 없이 바로 적용할 수 있어야 합니다.

## Titan에서 "모듈"의 의미 {#what-a-module-means-in-titan}

모듈은 `@Module` 데코레이터가 적용된 클래스로, 다음 역할을 수행합니다.

1. **프로바이더 선언** — 컨테이너에 제공하는 서비스입니다.
2. **내보내기(exports) 선언** — 가져오는 측(importer)에 노출할 프로바이더입니다.
3. **선택적으로 `forRoot`(및 `forRootAsync`) 정적 팩토리 제공** — `DynamicModule`을 반환하며, 호출자가 전달한 옵션으로 프로바이더를 구성합니다.

이 패턴을 사용하면 각 Titan 애플리케이션이 필요한 구성에 맞춰 모듈 집합을 조합할 수 있습니다. 즉, 동일한 코드로 서로 다른 바인딩을 구성할 수 있습니다.

## 패키지 기본 구조 {#package-skeleton}

다음 레이아웃에서 시작하세요.

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — `@Module` 클래스 및 `forRoot`
  - `foo.service.ts` — 소비자에게 노출되는 주요 서비스
  - `foo.types.ts` — 공개 타입(옵션, 인터페이스)
  - `foo.tokens.ts` — 모든 내보내기를 위한 DI 토큰
  - `foo.decorators.ts` — 선택 사항: 필요한 경우 데코레이터
  - `index.ts` — 공개 배럴(barrel) 파일
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### `package.json` 필수 설정 {#packagejson-essentials}

```json
{
  "name": "@your-scope/titan-foo",
  "version": "0.1.0",
  "type": "module",
  "main": "dist/index.js",
  "types": "dist/index.d.ts",
  "exports": {
    ".": { "types": "./dist/index.d.ts", "default": "./dist/index.js" }
  },
  "peerDependencies": {
    "@omnitron-dev/titan": "^0.1.0"
  },
  "scripts": {
    "build": "tsc -p tsconfig.json"
  }
}
```

**항상** `@omnitron-dev/titan`을 `peerDependency`로 선언해야 하며, 일반 `dependency`로 선언해서는 안 됩니다. 그렇지 않으면 소비자 측에 프레임워크 복사본이 두 개 설치되어 DI가 조용히 깨지게 됩니다.

## 1단계 — 옵션 인터페이스 정의하기 {#step-1--define-the-options-interface}

모든 모듈의 `forRoot`는 단일 옵션 객체를 받습니다. 인터페이스는 `*.types.ts`에 작성합니다.

```typescript
// src/foo.types.ts

export interface IFooModuleOptions {
  /** Required: API key for the upstream service */
  apiKey: string;

  /** Optional: request timeout in milliseconds */
  timeoutMs?: number;

  /** Optional: enable verbose logging */
  debug?: boolean;

  /** Optional: make module global */
  isGlobal?: boolean;
}

import type { ModuleAsyncOptions, AsyncOptionsFactory } from '@omnitron-dev/titan/nexus';

export interface IFooOptionsFactory extends AsyncOptionsFactory<IFooModuleOptions> {
  createOptions(): Promise<IFooModuleOptions> | IFooModuleOptions;
}

export interface IFooModuleAsyncOptions extends ModuleAsyncOptions<IFooModuleOptions, IFooOptionsFactory> {}
```

관례적인 명명 규칙은 다음과 같습니다.

- 인터페이스 이름 = `I` + 모듈 이름 + `ModuleOptions`
- 비동기 변형 = 동일 이름 + `Async`
- 모든 필드에 JSDoc으로 문서화
- 선택적 필드는 `?`로 끝나고, 필수 필드는 붙이지 않음

## 2단계 — DI 토큰 정의하기 {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

소비자가 구현 코드를 끌어오지 않고도 토큰을 가져올 수 있도록 토큰은 별도의 파일에 둡니다.

## 3단계 — 서비스 작성하기 {#step-3--write-the-service}

```typescript
// src/foo.service.ts

import { Injectable, Inject } from '@omnitron-dev/titan';
import { LOGGER_SERVICE_TOKEN, type ILoggerModule }
  from '@omnitron-dev/titan/module/logger';
import { FOO_OPTIONS_TOKEN } from './foo.tokens.js';
import type { IFooModuleOptions } from './foo.types.js';

@Injectable()
export class FooService {
  private readonly logger;

  constructor(
    @Inject(FOO_OPTIONS_TOKEN)        private readonly options: IFooModuleOptions,
    @Inject(LOGGER_SERVICE_TOKEN)     loggerModule: ILoggerModule,
  ) {
    this.logger = loggerModule.child({ context: 'FooService' });
  }

  async fetch(path: string): Promise<unknown> {
    if (this.options.debug) {
      this.logger.debug({ path }, 'fetch');
    }
    // …actual work using this.options.apiKey, this.options.timeoutMs
    return { path };
  }

  // Lifecycle hooks — implement if the service holds external state
  async onInit(): Promise<void> {
    // E.g. validate credentials before serving traffic
  }

  async onDestroy(): Promise<void> {
    // E.g. close connections / drain queues
  }
}
```

**주요 규칙:**

- 컨테이너가 해결(resolve)할 수 있도록 `@Injectable()`을 적용합니다.
- 옵션 번들은 전용 토큰을 통해 주입합니다. `IFooModuleOptions`를 직접 주입해서는 **절대 안 됩니다**.
- 소비자가 모듈의 동작을 확인할 수 있도록 로거(logger)를 주입합니다.
- 서비스가 리소스를 보유하는 경우 프로바이더 생명주기 훅(`OnInit`, `OnDestroy` / `dispose`)을 서비스에 구현하고, 모듈이 외부 생명주기를 관리하는 경우 `@Module` 클래스(`IModule`)에 모듈 훅(`onStart`, `onStop`)을 구현합니다.

## 4단계 — 모듈 클래스 작성하기 {#step-4--write-the-module-class}

```typescript
// src/foo.module.ts

import { Module, type DynamicModule } from '@omnitron-dev/titan';
import { createAsyncOptionsProvider } from '@omnitron-dev/titan/nexus';
import { FOO_SERVICE_TOKEN, FOO_OPTIONS_TOKEN } from './foo.tokens.js';
import { FooService } from './foo.service.js';
import type { IFooModuleOptions, IFooModuleAsyncOptions } from './foo.types.js';

@Module({})
export class TitanFooModule {
  /**
   * Configure FooModule with static options.
   */
  static forRoot(options: IFooModuleOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      providers: [
        { provide: FOO_OPTIONS_TOKEN, useValue: options },
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }

  /**
   * Configure FooModule with async options — supports `useFactory`,
   * `useClass`, and `useExisting` via `createAsyncOptionsProvider`.
   */
  static forRootAsync(options: IFooModuleAsyncOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      imports: options.imports,
      providers: [
        ...createAsyncOptionsProvider(FOO_OPTIONS_TOKEN, options),
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }
}
```

클래스의 **`@Module({})`은 의도적으로 비워 둡니다**. 실제 프로바이더 목록은 호출 시점에 `forRoot`/`forRootAsync` 메서드가 반환하는 `DynamicModule`에 포함됩니다.

## 5단계 — 공개 배럴 파일 작성하기 {#step-5--write-the-public-barrel}

```typescript
// src/index.ts

export { TitanFooModule } from './foo.module.js';
export { FooService } from './foo.service.js';
export type {
  IFooModuleOptions,
  IFooModuleAsyncOptions,
} from './foo.types.js';
export {
  FOO_SERVICE_TOKEN,
  FOO_OPTIONS_TOKEN,
} from './foo.tokens.js';

// Decorators, if any:
// export { Foo } from './foo.decorators.js';
```

진정으로 공개할 대상만 내보냅니다. 내부 헬퍼는 내보내지 않고 비공개로 유지합니다.

## 6단계 — 소비자용 README 작성하기 {#step-6--write-the-consumer-facing-readme}

README는 공개 계약서입니다. 모든 공식 모듈이 사용하는 다음 기본 구조를 사용하세요.

```markdown
# @your-scope/titan-foo

> One-sentence description.

## Install

\`\`\`bash
pnpm add @your-scope/titan-foo @omnitron-dev/titan
\`\`\`

## Quickstart

\`\`\`typescript
import { TitanFooModule } from '@your-scope/titan-foo';

@Module({
  imports: [TitanFooModule.forRoot({ apiKey: env.FOO_API_KEY })],
})
class AppModule {}
\`\`\`

## Options

| Option       | Type     | Default | Description |
| ------------ | -------- | ------- | ----------- |
| `apiKey`     | string   | —       | …           |
| `timeoutMs`  | number   | 5000    | …           |

## Services

| Class         | Token                  | Purpose |
| ------------- | ---------------------- | ------- |
| `FooService`  | `FOO_SERVICE_TOKEN`    | …       |

## Lifecycle

…

## Anti-patterns

…
```

## 선택 사항 — 비동기 옵션 패턴 {#optional--async-options-patterns}

`ConfigModule`이나 다른 비동기 소스에서 옵션을 로드해야 하는 모듈을 위해, `forRootAsync`는 여러 팩토리 방식을 지원합니다.

### `useFactory` (가장 일반적) {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [CONFIG_SERVICE_TOKEN],
})
```

### `useClass` — 자체 의존성을 가진 팩토리용 {#useclass--for-factories-with-their-own-dependencies}

```typescript
@Injectable()
export class FooOptionsFactory implements IFooOptionsFactory {
  constructor(@Inject(CONFIG_SERVICE_TOKEN) private readonly config: ConfigService) {}

  createOptions(): IFooModuleOptions {
    return { apiKey: this.config.get('foo.apiKey') };
  }
}

TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useClass: FooOptionsFactory,
})
```

### `useExisting` — 팩토리 클래스가 이미 제공된 경우 {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## 선택 사항 — 데코레이터 {#optional--decorators}

모듈에 `@FooCache`, `@FooLog`와 같은 데코레이터가 유용하다면 `src/foo.decorators.ts`에 작성합니다.

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

또는 메서드 수준 데코레이터의 경우 `@omnitron-dev/titan/decorators`의 `createMethodInterceptor` 패턴을 따르세요.

## 선택 사항 — 헬스 인디케이터 {#optional--health-indicator}

모듈이 외부 의존성과 통신한다면, 소비자가 [`titan-health`](../modules/health.mdx)에 등록할 수 있도록 헬스 인디케이터(health indicator)를 함께 제공하세요.

```typescript
// src/foo.health.ts

import { Injectable } from '@omnitron-dev/titan';
import type { IHealthIndicator, HealthIndicatorResult }
  from '@omnitron-dev/titan-health';

@Injectable()
export class FooHealthIndicator implements IHealthIndicator {
  name = 'foo';

  constructor(private readonly foo: FooService) {}

  async check(): Promise<HealthIndicatorResult> {
    try {
      await this.foo.ping();
      return { status: 'healthy' };
    } catch (e) {
      return { status: 'unhealthy', message: String(e) };
    }
  }
}
```

이를 `FooHealthIndicator` + `FOO_HEALTH_INDICATOR_TOKEN`으로 내보냅니다.

## 모듈 규칙 체크리스트 {#module-conventions-checklist}

모듈을 공유할 준비가 되었을 때 다음 사항을 확인하세요.

- [ ] `@omnitron-dev/titan`이 (`dependency`가 아닌) `peerDependency`로 선언되어 있음
- [ ] 모듈 클래스 이름이 `TitanFooModule`임 (공식 명명 규칙 준수)
- [ ] `forRoot(options)`가 명시적인 `providers` / `exports`를 포함한 `DynamicModule`을 반환함
- [ ] 다른 모듈에서 옵션을 가져올 수 있는 경우 `forRootAsync(options)`가 구현되어 있음
- [ ] 모든 공개 내보내기가 `index.ts`에 있으며, 딥 임포트(deep import)를 통해 내부 구현이 노출되지 않음
- [ ] 모든 DI 토큰에 타입이 지정되어 있음 (`createToken<T>(name)`)
- [ ] 주요 서비스에 `@Injectable()`이 적용되어 있음
- [ ] 상태 관리가 필요한 경우 생명주기 훅(프로바이더의 `onInit` / `onDestroy`, `@Module` 클래스의 `onStart` / `onStop`)이 구현되어 있음
- [ ] 옵션 인터페이스가 JSDoc으로 완전히 문서화되어 있음
- [ ] README가 공식 모듈 형식을 따름
- [ ] 모듈이 외부 의존성을 소유하는 경우 헬스 인디케이터가 내보내짐
- [ ] 테스트 스위트가 정상 경로, 생명주기, 오류 케이스를 모두 다룸

## 게시하기 {#publishing}

직접 만든 모듈을 게시하기 전에 패키지 내용을 검사하세요. 자신이 스코프를 제어할 수 있는 레지스트리를 선택해야 합니다. [Omnitron 리더](../../getting-started/package-registry.md#access)는 다운로드 권한만 가지고 있습니다.

```bash
pnpm build
npm pack --dry-run
```

Titan 문서에 포함하려면 다음 절차를 따르세요.

1. [커뮤니티 모듈](../modules/community.mdx) 아래에 패키지 URL과 한 줄 설명을 항목으로 추가합니다.
2. 저장소 링크, 유지보수 계획(commitment), 문서 및 테스트 링크를 참조하여 `omnitron-dev/omni`에 PR을 엽니다.

## 실전 예제 — 완성된 `titan-foo` {#worked-example--complete-titan-foo}

지금까지의 내용을 모두 종합하면 다음과 같습니다.

```typescript
// src/index.ts (final state)

export { TitanFooModule }       from './foo.module.js';
export { FooService }           from './foo.service.js';
export { FooHealthIndicator }   from './foo.health.js';

export {
  FOO_SERVICE_TOKEN,
  FOO_OPTIONS_TOKEN,
  FOO_HEALTH_INDICATOR_TOKEN,
} from './foo.tokens.js';

export type {
  IFooModuleOptions,
  IFooModuleAsyncOptions,
} from './foo.types.js';

export { InjectFoo } from './foo.decorators.js';
```

소비자 측 코드:

```typescript
import { TitanFooModule, InjectFoo, type FooService } from '@your-scope/titan-foo';

@Module({
  imports: [TitanFooModule.forRoot({ apiKey: env.FOO_API_KEY })],
  providers: [MyService],
})
class AppModule {}

@Injectable()
class MyService {
  constructor(@InjectFoo() private readonly foo: FooService) {}

  async fetchSomething() {
    return this.foo.fetch('/data');
  }
}
```

여러분의 모듈을 사용하는 소비자가 이 모듈이 공식 모듈인지 커뮤니티 모듈인지 구분할 수 없어야 합니다. 그것이 바로 기준입니다.

## 참고 항목 {#see-also}

- [모듈 시스템 / 모듈 정의하기](./defining-modules.md) — 모듈의 기본 개념
- [모듈 시스템 / 동적 모듈](./dynamic-modules.md) — `forRoot` / `forRootAsync` 패턴
- [커뮤니티 모듈](../modules/community.mdx) — 카탈로그에 모듈을 등록하는 방법
- [테스팅 / 모듈](../testing/modules.md) — 소비자가 신뢰할 수 있는 모듈 테스트 작성하기
