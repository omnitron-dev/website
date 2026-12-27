---
sidebar_position: 4
id: "zh-tw/titan/modules-system/authoring-modules"
slug: "/zh-tw/docs/titan/modules-system/authoring-modules"
title: "編寫模組"
description: "如何建置、封裝並發布 Titan 模組，以分享給社群使用。"
locale: "zh-tw"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "e4fe0b46b191a153"
---

# 編寫模組 {#authoring-a-module}

這是建立 Titan 模組的標準做法。每一個官方 `titan-*` 套件都是依據這套範本建置，任何值得採用的社群模組也都會遵循相同的結構。

我們的目標是打造出**外觀與行為都與官方模組一致的模組**：具備型別化的 `forRoot` 選項、可感知生命週期的服務、匯出的 token，並以相同格式撰寫文件，讓使用者能毫無意外地直接放進現有應用程式中使用。

## 在 Titan 中「模組」是什麼 {#what-a-module-means-in-titan}

模組是一個帶有 `@Module` 裝飾器的類別，負責：

1. **宣告 provider** — 它提供給容器的服務。
2. **宣告 exports** — 對匯入此模組的外部模組可見的 provider。
3. **選擇性提供 `forRoot`（以及 `forRootAsync`）**靜態工廠方法，回傳 `DynamicModule`，依據呼叫端傳入的選項來設定其 provider。

這種模式讓每個 Titan 應用程式都能以所需的組態組合出一組模組——同一份程式碼，不同的繫結設定。

## 套件骨架 {#package-skeleton}

請從以下目錄結構開始：

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — @Module 類別與 forRoot
  - `foo.service.ts` — 提供給使用者的主要服務
  - `foo.types.ts` — 公開型別（選項、介面）
  - `foo.tokens.ts` — 每個匯出項目的 DI token
  - `foo.decorators.ts` — 選用：如有需要可加入裝飾器
  - `index.ts` — 公開匯出入口（barrel）
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### `package.json` 必備設定 {#packagejson-essentials}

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

**務必**將 `@omnitron-dev/titan` 宣告為 `peerDependency` — 絕對不要將它列為一般的 `dependency`。否則使用者端最終會存在兩份框架複本，導致 DI 在無聲無息中失效。

## 步驟 1 — 定義選項介面 {#step-1--define-the-options-interface}

每個模組的 `forRoot` 都會接收單一的選項物件。請將介面放在 `*.types.ts` 中：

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

慣例命名規則：

- 介面名稱 = `I` + 模組名稱 + `ModuleOptions`
- 非同步變體 = 相同名稱 + `Async`
- 每個欄位都加上 JSDoc 文件註解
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

Token 會放在獨立的檔案中，讓使用者只需匯入 token，而不必一併拉入實作程式碼。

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
    this.logger = loggerModule.getLogger().child({ context: 'FooService' });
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

**關鍵慣例：**

- 加上 `@Injectable()`，讓容器能夠解析此服務。
- 透過專屬的 token 注入選項套件（options bundle）；**絕對不要**直接注入 `IFooModuleOptions`。
- 注入 logger，讓使用者能清楚看到模組目前的運作狀態。
- 如果服務持有資源，請實作生命週期介面（`OnInit`、`OnStart`、`OnStop`、`OnDestroy`）。

## 步驟 4 — 撰寫模組類別 {#step-4--write-the-module-class}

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

類別上的 **`@Module({})` 是刻意保持空白的** — `forRoot`／`forRootAsync` 方法會在呼叫時產生一個 `DynamicModule`，其中才包含實際的 provider 清單。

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

只匯出真正屬於公開 API 的項目。內部輔助函式應維持未匯出狀態。

## 步驟 6 — 撰寫面向使用者的 README {#step-6--write-the-consumer-facing-readme}

README 就是對外公開的契約。請使用以下骨架（這與每個官方模組所使用的格式完全相同）：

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

對於需要從 `ConfigModule` 或其他非同步來源載入選項的模組，`forRootAsync` 支援以下幾種工廠模式：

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

### `useClass` — 適用於本身具有相依項目的工廠類別 {#useclass--for-factories-with-their-own-dependencies}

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

### `useExisting` — 當工廠類別已被提供時 {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## 選用 — 裝飾器 {#optional--decorators}

如果你的模組適合搭配裝飾器使用（例如 `@FooCache`、`@FooLog`），請將它放在 `src/foo.decorators.ts`：

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

或者針對方法層級的裝飾器，可遵循 `@omnitron-dev/titan/decorators` 中的 `createMethodInterceptor` 模式。

## 選用 — 健康檢查指標 {#optional--health-indicator}

如果你的模組會與外部相依服務通訊，請一併提供健康檢查指標，讓使用者能將它註冊到 [`titan-health`](../modules/health.mdx)：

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

請將其匯出為 `FooHealthIndicator` + `FOO_HEALTH_INDICATOR_TOKEN`。

## 模組慣例檢查清單 {#module-conventions-checklist}

當你的模組準備好要分享時，請確認以下項目：

- [ ] `@omnitron-dev/titan` 為 `peerDependency`（而非 `dependency`）
- [ ] 模組類別命名為 `TitanFooModule`（符合官方命名慣例）
- [ ] `forRoot(options)` 回傳帶有明確 `providers` / `exports` 的 `DynamicModule`
- [ ] 若選項可能來自其他模組，則有提供 `forRootAsync(options)`
- [ ] 所有公開匯出項目皆集中於 `index.ts`；沒有透過深層匯入洩漏內部實作
- [ ] 每個 DI token 皆具備型別（`createToken<T>(name)`）
- [ ] 主要服務已標註 `@Injectable()`
- [ ] 在狀態需要時已實作生命週期掛鉤（`onInit`/`onStart`/`onStop`/`onDestroy`）
- [ ] 選項介面已完整撰寫 JSDoc 文件
- [ ] README 遵循官方模組格式
- [ ] 若模組擁有外部相依項目，已匯出健康檢查指標
- [ ] 測試套件涵蓋正常流程、生命週期與錯誤情境

## 發布 {#publishing}

在發布自己的模組前，請先檢查套件內容。選擇一個你擁有 scope 控制權的 registry。[Omnitron 讀取者](../../getting-started/package-registry.md#access)僅擁有下載權限。

```bash
pnpm build
npm pack --dry-run
```

若要納入 Titan 官方文件清單：

1. 在[社群模組](../modules/community.mdx)中新增一筆條目，附上套件 URL 與一行用途說明。
2. 針對 `omnitron-dev/omni` 發起 PR，註明你的儲存庫連結、維護承諾，以及文件與測試的連結。

## 完整實作範例 — 完整的 `titan-foo` {#worked-example--complete-titan-foo}

將所有步驟整合起來：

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

使用端程式碼：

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

使用你模組的開發者應該完全分辨不出它是官方模組還是社群模組。這就是我們的品質標準。

## 延伸閱讀 {#see-also}

- [模組系統 / 定義模組](./defining-modules.md) — 模組基礎概念
- [模組系統 / 動態模組](./dynamic-modules.md) — `forRoot` / `forRootAsync` 模式
- [社群模組](../modules/community.mdx) — 如何將你的模組登錄到模組目錄中
- [測試 / 模組](../testing/modules.md) — 為你的模組撰寫讓使用者安心依賴的測試
