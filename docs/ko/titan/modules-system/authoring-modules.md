---
sidebar_position: 4
id: "ko/titan/modules-system/authoring-modules"
slug: "/ko/docs/titan/modules-system/authoring-modules"
title: "모듈 작성하기"
description: "커뮤니티와 공유하기 위해 Titan 모듈을 빌드, 패키징 및 배포하는 방법입니다."
locale: "ko"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "55a4b1dbad4d9ab9"
---

# 모듈 작성하기 {#authoring-a-module}

이 문서는 Titan 모듈을 제작하기 위한 표준 레시피입니다. 모든 공식 `titan-*` 패키지가 이 템플릿을 기반으로 제작되며, 도입할 가치가 있는 커뮤니티 모듈 역시 동일한 구조를 따릅니다.

목표는 **공식 모듈처럼 보이고 동작하는 모듈**을 만드는 것입니다. 타입이 지정된 `forRoot` 옵션, 수명 주기를 인식하는 서비스, 내보내진 토큰, 동일한 형식의 문서를 갖추어 기존 애플리케이션에 위화감 없이 바로 적용할 수 있어야 합니다.

## Titan에서 "모듈"이 의미하는 바 {#what-a-module-means-in-titan}

모듈은 다음과 같은 역할을 수행하는 `@Module` 데코레이터가 붙은 클래스입니다.

1. **프로바이더 선언** — 컨테이너에 제공하는 서비스입니다.
2. **내보내기 선언** — 가져오는(import) 대상에게 공개되는 프로바이더입니다.
3. **선택적으로 `forRoot`(및 `forRootAsync`) 정적 팩토리 제공** — 호출자가 전달한 옵션으로 프로바이더를 구성하여 `DynamicModule`을 반환합니다.

이 패턴을 통해 각 Titan 애플리케이션은 동일한 코드와 서로 다른 바인딩을 사용하여 필요한 구성으로 모듈 집합을 조합할 수 있습니다.

## 패키지 골격 {#package-skeleton}

다음 디렉터리 구조로 시작합니다.

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — @Module 클래스 + forRoot
  - `foo.service.ts` — 소비자에게 노출되는 메인 서비스
  - `foo.types.ts` — 공개 타입(옵션, 인터페이스)
  - `foo.tokens.ts` — 모든 내보내기를 위한 DI 토큰
  - `foo.decorators.ts` — 선택 사항: 필요한 경우 데코레이터
  - `index.ts` — 공개 배럴
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### `package.json` 핵심 사항 {#packagejson-essentials}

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

**항상** `@omnitron-dev/titan`을 `peerDependency`로 선언해야 하며, 일반 의존성으로 선언해서는 안 됩니다. 그렇지 않으면 소비자의 환경에 프레임워크 사본이 두 개 설치되어 DI가 조용히 실패하게 됩니다.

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

export interface IFooModuleAsyncOptions {
  imports?: any[];
  useFactory?: (...args: any[]) => Promise<IFooModuleOptions> | IFooModuleOptions;
  inject?: any[];
  isGlobal?: boolean;
}
```

명명 관례:

- 인터페이스 이름 = `I` + 모듈 이름 + `ModuleOptions`
- 비동기 변형 = 동일 이름 + `Async`
- 모든 필드는 JSDoc으로 문서화
- 선택적 필드는 `?`로 끝나며, 필수 필드에는 붙이지 않음

## 2단계 — DI 토큰 정의하기 {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

소비자가 구현체를 함께 끌어들이지 않고도 토큰을 가져올 수 있도록 토큰은 별도의 파일에 작성합니다.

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
      this.logger.debug('fetch', { path });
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

**주요 관례:**

- 컨테이너가 해결할 수 있도록 `@Injectable()`을 붙입니다.
- 전용 토큰을 통해 옵션 번들을 주입하며, `IFooModuleOptions`를 직접 주입하지 **않습니다**.
- 소비자가 모듈의 동작을 확인할 수 있도록 로거를 주입합니다.
- 서비스가 리소스를 보유하는 경우 서비스에 프로바이더 수명 주기 훅(`OnInit`, `OnDestroy` / `dispose`)을 구현하고, 모듈이 외부 수명 주기를 관리하는 경우 `@Module` 클래스(`IModule`)에 모듈 훅(`onStart`, `onStop`)을 구현합니다.

## 4단계 — 모듈 클래스 작성하기 {#step-4--write-the-module-class}

```typescript
// src/foo.module.ts

import { Module, type DynamicModule } from '@omnitron-dev/titan';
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
   * Configure FooModule with async options — resolves options via
   * a factory that can inject other providers.
   */
  static forRootAsync(options: IFooModuleAsyncOptions): DynamicModule {
    return {
      module: TitanFooModule,
      global: options.isGlobal,
      imports: options.imports,
      providers: [
        {
          provide:    FOO_OPTIONS_TOKEN,
          useFactory: options.useFactory!,
          inject:     options.inject ?? [],
        },
        { provide: FOO_SERVICE_TOKEN, useClass: FooService },
      ],
      exports: [FOO_SERVICE_TOKEN],
    };
  }
}
```

클래스의 **`@Module({})`은 의도적으로 비워 둡니다**. 실제 프로바이더 목록은 호출 시점에 `forRoot`/`forRootAsync` 메서드가 생성하는 `DynamicModule`에 포함됩니다.

## 5단계 — 공개 배럴 작성하기 {#step-5--write-the-public-barrel}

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

진정으로 공개해야 하는 것만 내보냅니다. 내부 헬퍼는 내보내지 않고 유지합니다.

## 6단계 — 소비자용 README 작성하기 {#step-6--write-the-consumer-facing-readme}

README는 공개 계약입니다. 다음 골격(모든 공식 모듈이 사용하는 것과 동일한 형식)을 사용합니다.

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

`ConfigModule`이나 다른 비동기 소스에서 옵션을 로드해야 하는 모듈을 위해 `forRootAsync`는 여러 가지 팩토리를 지원합니다.

### `useFactory` (가장 일반적) {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [ConfigService],
})
```

### `useClass` — 자체 의존성이 있는 팩토리용 {#useclass--for-factories-with-their-own-dependencies}

```typescript
@Injectable()
export class FooOptionsFactory implements IFooOptionsFactory {
  constructor(private readonly config: ConfigService) {}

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

모듈에 데코레이터(예: `@FooCache`, `@FooLog`)가 유용한 경우 `src/foo.decorators.ts`에 작성합니다.

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

또는 메서드 수준 데코레이터의 경우 `@omnitron-dev/titan/decorators`의 `createMethodInterceptor` 패턴을 따릅니다.

## 선택 사항 — 상태 표시기 {#optional--health-indicator}

모듈이 외부 의존성과 통신하는 경우, 소비자가 [`titan-health`](../modules/health.mdx)에 등록할 수 있도록 상태 표시기를 함께 제공합니다.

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

`FooHealthIndicator` + `FOO_HEALTH_INDICATOR_TOKEN`으로 내보냅니다.

## 모듈 관례 체크리스트 {#module-conventions-checklist}

모듈을 공유할 준비가 되었을 때 다음 사항을 확인합니다.

- [ ] `@omnitron-dev/titan`이 `dependency`가 아닌 `peerDependency`로 선언되어 있음
- [ ] 모듈 클래스 이름이 `TitanFooModule`임(공식 명명 규칙과 일치)
- [ ] `forRoot(options)`가 명시적인 `providers` / `exports`를 포함한 `DynamicModule`을 반환함
- [ ] 옵션을 다른 모듈에서 가져올 수 있는 경우 `forRootAsync(options)`가 존재함
- [ ] 모든 공개 내보내기가 `index.ts`에 있으며, 딥 임포트를 통해 내부 구현이 새어 나가지 않음
- [ ] 모든 DI 토큰에 타입이 지정되어 있음(`createToken<T>(name)`)
- [ ] 메인 서비스가 `@Injectable()`임
- [ ] 상태 관리가 필요한 곳에 수명 주기 훅(프로바이더의 `onInit` / `onDestroy`, `@Module` 클래스의 `onStart` / `onStop`)이 구현되어 있음
- [ ] 옵션 인터페이스가 JSDoc으로 완전히 문서화되어 있음
- [ ] README가 공식 모듈 형식을 따름
- [ ] 모듈이 외부 의존성을 소유하는 경우 상태 표시기가 내보내짐
- [ ] 테스트 스위트가 정상 경로 + 수명 주기 + 오류 사례를 다룸

## 배포하기 {#publishing}

직접 만든 모듈을 배포하기 전에 패키지 내용을 점검합니다. 스코프를 직접 제어할 수 있는 레지스트리를 선택하세요. [Omnitron 리더](../../getting-started/package-registry.md#access)는 다운로드 권한만 가지고 있습니다.

```bash
pnpm build
npm pack --dry-run
```

Titan 문서에 포함하려면 다음을 진행합니다.

1. [커뮤니티 모듈](../modules/community.mdx) 아래에 패키지 URL과 한 줄 목적을 추가합니다.
2. 저장소 링크, 유지보수 약속, 문서 및 테스트 링크를 참조하여 `omnitron-dev/omni`에 PR을 엽니다.

## 실전 예제 — 완성된 `titan-foo` {#worked-example--complete-titan-foo}

모두 종합하면 다음과 같습니다.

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

소비자:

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

모듈을 사용하는 소비자가 공식 모듈인지 커뮤니티 모듈인지 구분할 수 없어야 합니다. 그것이 바로 기준입니다.

## 참고 자료 {#see-also}

- [모듈 시스템 / 모듈 정의하기](./defining-modules.md) — 모듈 기초
- [모듈 시스템 / 동적 모듈](./dynamic-modules.md) — forRoot / forRootAsync 패턴
- [커뮤니티 모듈](../modules/community.mdx) — 카탈로그에 모듈을 등록하는 방법
- [테스트 / 모듈](../testing/modules.md) — 소비자가 신뢰할 수 있는 모듈 테스트 작성하기
