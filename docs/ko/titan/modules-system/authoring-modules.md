---
sidebar_position: 4
id: "ko/titan/modules-system/authoring-modules"
slug: "/ko/docs/titan/modules-system/authoring-modules"
title: "모듈 작성하기"
description: "Titan 모듈을 구축, 패키징하고 커뮤니티와 공유하기 위해 배포하는 방법을 안내합니다."
locale: "ko"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "48270133ead9aeb2"
---

# 모듈 작성하기 {#authoring-a-module}

이 문서는 Titan 모듈을 구축하기 위한 표준 가이드입니다. 모든 공식 `titan-*` 패키지는 이 템플릿을 기반으로 제작되며, 도입할 가치가 있는 커뮤니티 모듈 역시 동일한 구조를 따릅니다.

목표는 **공식 모듈과 동일한 모습과 동작을 갖춘 모듈**을 만드는 것입니다. 타입이 지정된 `forRoot` 옵션, 수명 주기를 인식하는 서비스, 내보낸 토큰, 그리고 동일한 형식의 문서화를 통해 기존 애플리케이션에 별다른 문제 없이 바로 통합할 수 있도록 합니다.

## Titan에서 "모듈"의 의미 {#what-a-module-means-in-titan}

모듈은 `@Module` 데코레이터가 적용된 클래스로, 다음 역할을 수행합니다:

1. **프로바이더 선언** — 컨테이너에 제공하는 서비스들을 정의합니다.
2. **내보내기(exports) 선언** — 이 모듈을 가져오는(import) 대상에게 공개할 프로바이더를 지정합니다.
3. **선택적으로 `forRoot` (및 `forRootAsync`) 정적 팩토리 제공** — 호출자가 전달한 옵션을 바탕으로 프로바이더를 구성하여 `DynamicModule`을 반환합니다.

이 패턴을 사용하면 각 Titan 애플리케이션이 동일한 코드로도 필요에 맞는 바인딩을 구성하여 원하는 모듈 조합을 만들 수 있습니다.

## 패키지 구조 {#package-skeleton}

다음 디렉터리 구조에서 시작합니다:

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — @Module 클래스 + forRoot
  - `foo.service.ts` — 사용자에게 노출되는 메인 서비스
  - `foo.types.ts` — 공개 타입(옵션, 인터페이스)
  - `foo.tokens.ts` — 모든 내보내기에 대한 DI 토큰
  - `foo.decorators.ts` — 선택 사항: 필요한 경우 데코레이터 정의
  - `index.ts` — 공개 배럴(barrel) 파일
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### `package.json` 필수 사항 {#packagejson-essentials}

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

**항상** `@omnitron-dev/titan`을 일반 `dependencies`가 아닌 `peerDependency`로 선언해야 합니다. 그렇지 않으면 사용 측에 프레임워크 사본이 두 개 설치되어 DI가 조용히 깨지게 됩니다.

## 1단계 — 옵션 인터페이스 정의하기 {#step-1--define-the-options-interface}

모든 모듈의 `forRoot`는 단일 옵션 객체(options bag)를 인자로 받습니다. 인터페이스는 `*.types.ts`에 작성합니다:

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

네이밍 규칙:

- 인터페이스 이름 = `I` + 모듈 이름 + `ModuleOptions`
- 비동기 변형 = 동일 이름 + `Async`
- 모든 필드에 JSDoc으로 문서화 작성
- 선택적 필드는 `?`로 끝나며, 필수 필드는 붙이지 않음

## 2단계 — DI 토큰 정의하기 {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

사용자가 구현 코드까지 함께 불러오지 않고도 토큰만 임포트할 수 있도록 토큰은 별도의 파일에 둡니다.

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

**핵심 컨벤션:**

- 컨테이너가 의존성을 해결할 수 있도록 `@Injectable()`을 적용합니다.
- 전용 토큰을 통해 옵션 번들을 주입합니다. `IFooModuleOptions`를 직접 주입해서는 **절대 안 됩니다**.
- 사용자가 모듈의 동작 상태를 확인할 수 있도록 로거를 주입합니다.
- 서비스가 리소스를 보유하는 경우 프로바이더 수명 주기 훅(`OnInit`, `OnDestroy` / `dispose`)을 구현하고, 모듈이 외부 수명 주기를 관리하는 경우 `@Module` 클래스(`IModule`)에 모듈 훅(`onStart`, `onStop`)을 구현합니다.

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

**클래스의 `@Module({})`은 의도적으로 비워 둡니다.** 실제 프로바이더 목록이 담긴 `DynamicModule`은 `forRoot`/`forRootAsync` 메서드가 호출되는 시점에 생성됩니다.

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

진정으로 공개할 항목만 내보냅니다. 내부 헬퍼는 내보내지 않고 비공개로 유지합니다.

## 6단계 — 사용자용 README 작성하기 {#step-6--write-the-consumer-facing-readme}

README는 공개 계약(public contract)입니다. 다음 템플릿을 사용하세요(모든 공식 모듈이 동일한 형식을 사용합니다):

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

`ConfigModule`이나 다른 비동기 소스에서 옵션을 불러와야 하는 모듈의 경우, `forRootAsync`는 여러 팩토리 방식을 지원합니다:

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

모듈에 데코레이터(예: `@FooCache`, `@FooLog`)가 유용한 경우 `src/foo.decorators.ts`에 작성합니다:

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

또는 메서드 수준 데코레이터의 경우 `@omnitron-dev/titan/decorators`의 `createMethodInterceptor` 패턴을 따릅니다.

## 선택 사항 — 헬스 인디케이터 {#optional--health-indicator}

모듈이 외부 의존성과 통신하는 경우, 사용자가 [`titan-health`](../modules/health.mdx)에 등록할 수 있도록 헬스 인디케이터(health indicator)를 함께 제공하세요:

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

`FooHealthIndicator`와 `FOO_HEALTH_INDICATOR_TOKEN`으로 내보냅니다.

## 모듈 컨벤션 체크리스트 {#module-conventions-checklist}

모듈을 공유할 준비가 되면 다음 항목을 확인하세요:

- [ ] `@omnitron-dev/titan`이 (`dependency`가 아닌) `peerDependency`로 선언되어 있음
- [ ] 모듈 클래스 이름이 `TitanFooModule`임(공식 네이밍 규칙과 일치)
- [ ] `forRoot(options)`가 명시적인 `providers` / `exports`를 포함한 `DynamicModule`을 반환함
- [ ] 다른 모듈에서 옵션을 받아올 수 있는 경우 `forRootAsync(options)`가 존재함
- [ ] 모든 공개 내보내기가 `index.ts`에 있으며, 딥 임포트(deep import)를 통해 내부 구현이 노출되지 않음
- [ ] 모든 DI 토큰에 타입이 지정되어 있음(`createToken<T>(name)`)
- [ ] 메인 서비스에 `@Injectable()`이 적용되어 있음
- [ ] 상태 관리가 필요한 경우 수명 주기 훅(프로바이더의 `onInit` / `onDestroy`, `@Module` 클래스의 `onStart` / `onStop`)이 구현되어 있음
- [ ] 옵션 인터페이스가 JSDoc으로 완전히 문서화되어 있음
- [ ] README가 공식 모듈 형식을 따름
- [ ] 모듈이 외부 의존성을 소유한 경우 헬스 인디케이터를 내보냄
- [ ] 테스트 스위트가 정상 경로(happy path), 수명 주기, 오류 케이스를 모두 다룸

## 배포하기 {#publishing}

직접 만든 모듈을 배포하기 전에 패키지 내용을 점검하세요. 본인이 스코프(scope) 제어 권한을 가진 레지스트리를 선택해야 합니다. [Omnitron 리더](../../getting-started/package-registry.md#access)는 다운로드 권한만 가지고 있습니다.

```bash
pnpm build
npm pack --dry-run
```

Titan 문서에 포함하려면:

1. 패키지 URL과 한 줄 설명을 포함하여 [커뮤니티 모듈](../modules/community.mdx) 아래에 항목을 추가합니다.
2. 저장소 링크, 유지보수 약속, 문서 및 테스트 링크를 참조하여 `omnitron-dev/omni`에 PR을 엽니다.

## 종합 예제 — 완성된 `titan-foo` {#worked-example--complete-titan-foo}

모든 요소를 하나로 모으면 다음과 같습니다:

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

사용 측 코드:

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

모듈을 사용하는 개발자가 이 모듈이 공식 모듈인지 커뮤니티 모듈인지 구분할 수 없어야 합니다. 그것이 바로 기준입니다.

## 참고 자료 {#see-also}

- [모듈 시스템 / 모듈 정의하기](./defining-modules.md) — 모듈의 기본 개념
- [모듈 시스템 / 동적 모듈](./dynamic-modules.md) — forRoot / forRootAsync 패턴
- [커뮤니티 모듈](../modules/community.mdx) — 카탈로그에 모듈을 등록하는 방법
- [테스팅 / 모듈](../testing/modules.md) — 사용자가 신뢰할 수 있는 모듈 테스트 작성하기
