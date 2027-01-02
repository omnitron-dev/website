---
sidebar_position: 4
id: "zh-tw/titan/modules-system/authoring-modules"
slug: "/zh-tw/docs/titan/modules-system/authoring-modules"
title: "撰寫模組"
description: "如何建置、打包並發佈 Titan 模組，以與社群分享。"
locale: "zh-tw"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "3680136bef8e7c38"
---

# 撰寫模組 {#authoring-a-module}

這是建置 Titan 模組的標準範本。每個官方 `titan-*` 套件都是以此範本建置，而任何值得採用的社群模組也遵循相同的結構。

目標是打造出**外觀與行為皆如同官方模組的模組**：具備型別化的 `forRoot` 選項、感知生命週期的服務、匯出的權杖（token）、相同形式的文件，並且能毫無意外地直接導入現有應用程式中使用。

## 在 Titan 中「模組」代表什麼 {#what-a-module-means-in-titan}

模組是帶有 `@Module` 裝飾器的類別，其職責為：

1. **宣告提供者（providers）** — 貢獻給容器的服務。
2. **宣告匯出（exports）** — 對匯入者可見的提供者。
3. **選擇性提供 `forRoot`（及 `forRootAsync`）**靜態工廠方法，回傳 `DynamicModule`，並依據呼叫端提供的選項設定其提供者。

此模式讓每個 Titan 應用程式都能以所需的設定組合出自己的模組集合 — 相同的程式碼，不同的繫結。

## 套件骨架 {#package-skeleton}

請從以下目錄結構開始：

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — @Module 類別 + forRoot
  - `foo.service.ts` — 公開給使用端的主要服務
  - `foo.types.ts` — 公開型別（選項、介面）
  - `foo.tokens.ts` — 每個匯出項目的 DI 權杖
  - `foo.decorators.ts` — 選用：如有需要可放置裝飾器
  - `index.ts` — 公開匯出檔（barrel）
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### `package.json` 重點設定 {#packagejson-essentials}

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

**務必**將 `@omnitron-dev/titan` 宣告為 `peerDependency` — 切勿列為一般相依套件。否則使用端最終會擁有兩份框架複本，進而導致 DI 靜默失效。

## 步驟 1 — 定義選項介面 {#step-1--define-the-options-interface}

每個模組的 `forRoot` 都會接收單一選項物件。請將該介面置於 `*.types.ts` 中：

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

慣例命名方式：

- 介面名稱 = `I` + 模組名稱 + `ModuleOptions`
- 非同步變體 = 相同名稱 + `Async`
- 每個欄位皆以 JSDoc 撰寫文件
- 選用欄位以 `?` 結尾；必填欄位則否

## 步驟 2 — 定義 DI 權杖 {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

權杖會放在獨立檔案中，讓使用端在匯入權杖時不必一併引入實作程式碼。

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

**關鍵慣例：**

- 加上 `@Injectable()`，讓容器能夠解析此服務。
- 透過專用權杖注入選項組合；**切勿**直接注入 `IFooModuleOptions`。
- 注入記錄器（logger），讓使用端能看見模組的執行狀況。
- 若服務持有資源，請在服務上實作提供者生命週期勾點（`OnInit`、`OnDestroy` / `dispose`）；當模組管理外部生命週期時，則在 `@Module` 類別（`IModule`）上實作模組勾點（`onStart`、`onStop`）。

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

類別上的 **`@Module({})` 是刻意留空的** — `forRoot` / `forRootAsync` 方法會在呼叫時產生包含實際提供者清單的 `DynamicModule`。

## 步驟 5 — 撰寫公開匯出檔 {#step-5--write-the-public-barrel}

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

只匯出真正對外公開的項目。內部輔助程式請保持不匯出。

## 步驟 6 — 撰寫面向使用端的 README {#step-6--write-the-consumer-facing-readme}

README 即是公開契約。請使用此骨架（每個官方模組皆採用相同結構）：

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

對於需要從 `ConfigModule` 或其他非同步來源載入選項的模組，`forRootAsync` 支援數種工廠模式：

### `useFactory`（最常見） {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [CONFIG_SERVICE_TOKEN],
})
```

### `useClass` — 適用於具備自身相依項目的工廠 {#useclass--for-factories-with-their-own-dependencies}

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

### `useExisting` — 當工廠類別已被提供時 {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## 選用 — 裝飾器 {#optional--decorators}

如果您的模組適合搭配裝飾器使用（例如 `@FooCache`、`@FooLog`），請將其置於 `src/foo.decorators.ts`：

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

或者對於方法層級的裝飾器，請遵循 `@omnitron-dev/titan/decorators` 中的 `createMethodInterceptor` 模式。

## 選用 — 健康狀態指標 {#optional--health-indicator}

如果您的模組會與外部相依服務通訊，請隨附一個健康狀態指標，讓使用端能將其註冊至 [`titan-health`](../modules/health.mdx)：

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

當您的模組準備好分享時，請確認以下項目：

- [ ] `@omnitron-dev/titan` 列為 `peerDependency`（而非 `dependency`）
- [ ] 模組類別命名為 `TitanFooModule`（符合官方命名規範）
- [ ] `forRoot(options)` 回傳具備明確 `providers` / `exports` 的 `DynamicModule`
- [ ] 若選項可能來自其他模組，則具備 `forRootAsync(options)`
- [ ] 所有公開匯出項目皆位於 `index.ts`；無任何項目透過深層匯入外洩
- [ ] 所有 DI 權杖皆具型別定義（`createToken<T>(name)`）
- [ ] 主要服務已標記 `@Injectable()`
- [ ] 在狀態所需處實作生命週期勾點（提供者上的 `onInit` / `onDestroy`；`@Module` 類別上的 `onStart` / `onStop`）
- [ ] 選項介面皆以 JSDoc 完整撰寫文件
- [ ] README 遵循官方模組的文件結構
- [ ] 若模組擁有外部相依服務，則已匯出健康狀態指標
- [ ] 測試套件涵蓋正常流程 + 生命週期 + 錯誤情境

## 發佈 {#publishing}

發佈您自己的模組前，請先檢查套件內容。請選擇您擁有範圍控制權的套件登錄庫（registry）。[Omnitron 讀取者](../../getting-started/package-registry.md#access)僅擁有下載權限。

```bash
pnpm build
npm pack --dry-run
```

若希望收錄至 Titan 官方文件中：

1. 在[社群模組](../modules/community.mdx)下新增一筆條目，附上套件 URL 與單行用途說明。
2. 向 `omnitron-dev/omni` 開啟 Pull Request，並附上您的儲存庫參考、維護承諾，以及文件與測試連結。

## 完整範例 — `titan-foo` {#worked-example--complete-titan-foo}

將上述內容整合在一起：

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

使用您模組的開發者應該無法分辨它是官方模組還是社群模組。這就是我們設定的標準。

## 延伸閱讀 {#see-also}

- [模組系統 / 定義模組](./defining-modules.md) — 模組基礎概念
- [模組系統 / 動態模組](./dynamic-modules.md) — forRoot / forRootAsync 模式
- [社群模組](../modules/community.mdx) — 如何在目錄中登錄您的模組
- [測試 / 模組](../testing/modules.md) — 為您的模組撰寫讓使用端信賴的測試
