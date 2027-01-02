---
sidebar_position: 4
id: "zh-tw/titan/modules-system/authoring-modules"
slug: "/zh-tw/docs/titan/modules-system/authoring-modules"
title: "撰寫模組"
description: "如何建置、打包並發布 Titan 模組，與社群分享。"
locale: "zh-tw"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "48270133ead9aeb2"
---

# 撰寫模組 {#authoring-a-module}

這是建置 Titan 模組的標準範本。每個官方 `titan-*` 套件都是基於此範本建構，而任何值得採用的社群模組也都會遵循相同的結構。

我們的目標是打造**外觀與行為都與官方模組一致的模組**：具備強型別的 `forRoot` 選項、支援生命週期的服務、匯出的 Token，並以相同的格式撰寫文件，讓使用者能毫無意外地直接整合進現有應用程式中。

## 「模組」在 Titan 中的含義 {#what-a-module-means-in-titan}

模組是一個帶有 `@Module` 裝飾器的類別，負責：

1. **宣告提供者（providers）** — 提供給 DI 容器的服務。
2. **宣告匯出項目（exports）** — 讓匯入該模組的其他模組可見並使用的提供者。
3. **選擇性提供 `forRoot`（以及 `forRootAsync`）**靜態工廠方法，回傳 `DynamicModule`，依據呼叫端傳入的選項來設定其提供者。

這種模式讓每個 Titan 應用程式都能以所需的設定組合各自的模組集——相同的程式碼，不同的繫結設定。

## 套件骨架 {#package-skeleton}

請從以下目錄結構開始：

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — @Module 類別與 forRoot
  - `foo.service.ts` — 暴露給使用者的主要服務
  - `foo.types.ts` — 公開型別（選項、介面）
  - `foo.tokens.ts` — 每個匯出項目的 DI Token
  - `foo.decorators.ts` — 選用：如有需要的裝飾器
  - `index.ts` — 公開匯出入口（barrel）
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### `package.json` 核心設定 {#packagejson-essentials}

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

**務必**將 `@omnitron-dev/titan` 宣告為 `peerDependency`，切勿將其列為一般相依套件。否則使用者端可能會安裝兩份框架副本，導致 DI 在無預警的情況下失效。

## 步驟 1 — 定義選項介面 {#step-1--define-the-options-interface}

每個模組的 `forRoot` 都只接收單一選項物件。請將介面定義在 `*.types.ts` 中：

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

命名慣例：

- 介面名稱 = `I` + 模組名稱 + `ModuleOptions`
- 非同步變體 = 同上 + `Async`
- 每個欄位皆須附上 JSDoc 註解
- 選用欄位以 `?` 結尾；必填欄位則不加

## 步驟 2 — 定義 DI Token {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

將 Token 放在獨立檔案中，讓使用者在匯入時不必一併引入實作程式碼。

## 步驟 3 — 撰寫服務 {#step-3--write-the-service}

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

**核心慣例：**

- 加上 `@Injectable()`，讓 DI 容器能夠解析該服務。
- 透過專屬 Token 注入選項物件；**切勿**直接注入 `IFooModuleOptions`。
- 注入記錄器（logger），讓使用者能掌握模組的運作狀態。
- 若服務持有資源，請在服務上實作提供者生命週期勾點（`OnInit`、`OnDestroy` / `dispose`）；當模組管理外部生命週期時，請在 `@Module` 類別（`IModule`）上實作模組勾點（`onStart`、`onStop`）。

## 步驟 4 — 撰寫模組類別 {#step-4--write-the-module-class}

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

類別上的 **`@Module({})` 是刻意留空的** —— `forRoot`/`forRootAsync` 方法會在呼叫時產生包含實際提供者清單的 `DynamicModule`。

## 步驟 5 — 撰寫公開匯出入口（Barrel） {#step-5--write-the-public-barrel}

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

僅匯出真正公開的 API，內部輔助函式應維持未匯出狀態。

## 步驟 6 — 撰寫面向使用者的 README {#step-6--write-the-consumer-facing-readme}

README 即為公開的使用合約。請使用以下骨架（與所有官方模組採用的格式相同）：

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

## 選用 — 非同步選項模式 {#optional--async-options-patterns}

若模組的選項需要從 `ConfigModule` 或其他非同步來源載入，`forRootAsync` 支援以下幾種工廠模式：

### `useFactory`（最常見） {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [ConfigService],
})
```

### `useClass` — 適用於擁有自身相依性的工廠 {#useclass--for-factories-with-their-own-dependencies}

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

### `useExisting` — 當工廠類別已由外部提供時 {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## 選用 — 裝飾器 {#optional--decorators}

若你的模組適合搭配裝飾器使用（例如 `@FooCache`、`@FooLog`），請將其放在 `src/foo.decorators.ts`：

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

若是方法層級的裝飾器，請遵循 `@omnitron-dev/titan/decorators` 中的 `createMethodInterceptor` 模式。

## 選用 — 健康狀態指標 {#optional--health-indicator}

若你的模組會與外部相依服務通訊，請一併提供健康狀態指標，讓使用者能將其註冊至 [`titan-health`](../modules/health.mdx)：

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

請將其匯出為 `FooHealthIndicator` 與 `FOO_HEALTH_INDICATOR_TOKEN`。

## 模組慣例檢查清單 {#module-conventions-checklist}

當你的模組準備好分享時，請確認以下項目：

- [ ] `@omnitron-dev/titan` 設為 `peerDependency`（而非 `dependency`）
- [ ] 模組類別命名為 `TitanFooModule`（符合官方命名規範）
- [ ] `forRoot(options)` 回傳帶有明確 `providers` / `exports` 的 `DynamicModule`
- [ ] 若選項可能來自其他模組，已提供 `forRootAsync(options)`
- [ ] 所有公開匯出皆位於 `index.ts`；沒有透過深層匯入洩漏內部實作
- [ ] 每個 DI Token 皆具備型別定義（`createToken<T>(name)`）
- [ ] 主要服務已標記 `@Injectable()`
- [ ] 凡是需要管理狀態處，皆已實作生命週期勾點（提供者上的 `onInit` / `onDestroy`；`@Module` 類別上的 `onStart` / `onStop`）
- [ ] 選項介面已完整撰寫 JSDoc 文件註解
- [ ] README 遵循官方模組格式
- [ ] 若模組擁有外部相依服務，已匯出健康狀態指標
- [ ] 測試套件涵蓋正常流程、生命週期與錯誤情境

## 發布套件 {#publishing}

在發布自己的模組前，請先檢查套件內容，並選擇你擁有範圍（scope）控制權的套件庫。[Omnitron 讀取者](../../getting-started/package-registry.md#access)僅擁有下載權限。

```bash
pnpm build
npm pack --dry-run
```

若要將模組收錄至 Titan 官方文件：

1. 在[社群模組](../modules/community.mdx)中新增一筆項目，附上套件網址與單行用途說明。
2. 向 `omnitron-dev/omni` 發起 PR，註明你的儲存庫位址、維護承諾以及文件與測試連結。

## 完整範例 — 實作 `titan-foo` {#worked-example--complete-titan-foo}

完整整合如下：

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

使用端：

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

使用者在使用你的模組時，應該感受不出它是官方模組還是社群模組——這就是我們追求的標準。

## 延伸閱讀 {#see-also}

- [模組系統 / 定義模組](./defining-modules.md) — 模組基礎概念
- [模組系統 / 動態模組](./dynamic-modules.md) — `forRoot` 與 `forRootAsync` 模式
- [社群模組](../modules/community.mdx) — 如何將你的模組註冊至目錄中
- [測試 / 模組](../testing/modules.md) — 為你的模組撰寫值得使用者信賴的測試
