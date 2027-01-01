---
sidebar_position: 4
id: "zh-tw/titan/modules-system/authoring-modules"
slug: "/zh-tw/docs/titan/modules-system/authoring-modules"
title: "撰寫模組"
description: "如何建置、打包並發佈 Titan 模組以分享給社群。"
locale: "zh-tw"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "55a4b1dbad4d9ab9"
---

# 撰寫模組 {#authoring-a-module}

這是建置 Titan 模組的標準指南。每個官方的 `titan-*` 套件都是依照這份範本建置，任何值得採用的社群模組也應遵循相同的結構。

目標是打造出**外觀與行為都與官方模組一致的模組**：具備型別化的 `forRoot` 選項、感知生命週期的服務、匯出的 Token，並以相同形式撰寫文件，讓使用者能毫無意外地直接導入現有應用程式。

## 「模組」在 Titan 中的意義 {#what-a-module-means-in-titan}

模組是帶有 `@Module` 裝飾器的類別，負責以下事項：

1. **宣告提供者（providers）** — 向容器提供的服務。
2. **宣告匯出項目（exports）** — 對匯入者可見的提供者。
3. **選擇性提供 `forRoot`（以及 `forRootAsync`）**靜態工廠方法，回傳 `DynamicModule`，根據呼叫端傳入的選項設定其提供者。

此模式讓每個 Titan 應用程式能依需求組合所需的模組集合 —— 相同的程式碼，不同的繫結設定。

## 套件骨架 {#package-skeleton}

從以下目錄結構開始：

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — @Module 類別與 forRoot
  - `foo.service.ts` — 對外提供給使用者的主要服務
  - `foo.types.ts` — 公開型別（選項、介面）
  - `foo.tokens.ts` — 每個匯出項目的 DI Token
  - `foo.decorators.ts` — 選用：如有需要可定義裝飾器
  - `index.ts` — 公開的 barrel 匯出檔案
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### `package.json` 關鍵設定 {#packagejson-essentials}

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

**務必**將 `@omnitron-dev/titan` 宣告為 `peerDependency` —— 絕對不要設為一般 `dependency`。否則使用者端會出現兩份框架副本，導致 DI 在無聲無息中失效。

## 步驟 1 — 定義選項介面 {#step-1--define-the-options-interface}

每個模組的 `forRoot` 都接受單一選項物件。請將介面放在 `*.types.ts` 中：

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
- 每個欄位都以 JSDoc 撰寫文件說明
- 選填欄位結尾加上 `?`；必填欄位則不加

## 步驟 2 — 定義 DI Token {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

將 Token 放在獨立檔案中，讓使用者能夠直接匯入它們，而不會連帶引入實作程式碼。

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

- 加上 `@Injectable()`，讓容器能解析此服務。
- 透過專用的 Token 注入選項套件；**絕對不要**直接注入 `IFooModuleOptions`。
- 注入記錄器（logger），讓使用者能觀察模組的運作狀態。
- 若服務持有資源，請在服務上實作提供者生命週期勾點（`OnInit`、`OnDestroy` / `dispose`）；當模組管理外部生命週期時，請在 `@Module` 類別（`IModule`）上實作模組勾點（`onStart`、`onStop`）。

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

類別上的 **`@Module({})` 是刻意留空的** —— `forRoot` / `forRootAsync` 方法會在呼叫時產生包含實際提供者清單的 `DynamicModule`。

## 步驟 5 — 撰寫公開 Barrel 檔案 {#step-5--write-the-public-barrel}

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

僅匯出真正公開的項目。內部輔助函式與類別應維持不匯出。

## 步驟 6 — 撰寫面向使用者的 README {#step-6--write-the-consumer-facing-readme}

README 即是公開契約。請使用以下骨架（每個官方模組都採用相同的結構）：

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

對於需要從 `ConfigModule` 或其他非同步來源載入選項的模組，`forRootAsync` 支援多種工廠方式：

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

### `useClass` — 適用於本身有相依項目的工廠 {#useclass--for-factories-with-their-own-dependencies}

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

### `useExisting` — 當工廠類別已經被提供時 {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## 選用 — 裝飾器 {#optional--decorators}

若您的模組適合搭配裝飾器（例如 `@FooCache`、`@FooLog`），請將其放在 `src/foo.decorators.ts`：

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

或者針對方法層級的裝飾器，可遵循 `@omnitron-dev/titan/decorators` 中的 `createMethodInterceptor` 模式。

## 選用 — 健康檢查指標 {#optional--health-indicator}

若您的模組會與外部相依服務通訊，請一併提供健康檢查指標，讓使用者能將其註冊到 [`titan-health`](../modules/health.mdx)：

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

將其匯出為 `FooHealthIndicator` + `FOO_HEALTH_INDICATOR_TOKEN`。

## 模組慣例檢查清單 {#module-conventions-checklist}

當您的模組準備好分享時，請確認以下項目：

- [ ] `@omnitron-dev/titan` 設為 `peerDependency`（而非 `dependency`）
- [ ] 模組類別命名為 `TitanFooModule`（符合官方命名規範）
- [ ] `forRoot(options)` 回傳帶有明確 `providers` / `exports` 的 `DynamicModule`
- [ ] 若選項可能來自其他模組，則有提供 `forRootAsync(options)`
- [ ] 所有公開匯出項目皆列於 `index.ts`；沒有透過深層匯入（deep imports）洩漏內部細節
- [ ] 每個 DI Token 皆已型別化（`createToken<T>(name)`）
- [ ] 主要服務皆已標記 `@Injectable()`
- [ ] 凡有狀態需求之處，皆已實作生命週期勾點（提供者上的 `onInit` / `onDestroy`；`@Module` 類別上的 `onStart` / `onStop`）
- [ ] 選項介面已完整撰寫 JSDoc 文件
- [ ] README 遵循官方模組格式
- [ ] 若模組擁有外部相依服務，已匯出健康檢查指標
- [ ] 測試套件涵蓋正常路徑、生命週期與錯誤情境

## 發佈 {#publishing}

發佈您自己的模組前，請先檢查套件內容。選擇一個您擁有範圍控制權的套件登錄庫。[Omnitron 唯讀使用者](../../getting-started/package-registry.md#access)僅具有下載權限。

```bash
pnpm build
npm pack --dry-run
```

若要收錄於 Titan 文件中：

1. 在[社群模組](../modules/community.mdx)新增一個項目，附上套件 URL 與單行用途說明。
2. 針對 `omnitron-dev/omni` 開立 PR，註明您的程式碼儲存庫、維護承諾，以及文件與測試的連結。

## 完整實作範例 — `titan-foo` {#worked-example--complete-titan-foo}

將以上內容整合在一起：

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

使用者端：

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

使用者在使用您的模組時，應該完全分辨不出它是官方模組還是社群模組。這就是我們的標準。

## 延伸閱讀 {#see-also}

- [模組系統 / 定義模組](./defining-modules.md) — 模組基礎概念
- [模組系統 / 動態模組](./dynamic-modules.md) — forRoot / forRootAsync 模式
- [社群模組](../modules/community.mdx) — 如何將您的模組登錄至目錄
- [測試 / 模組](../testing/modules.md) — 為您的模組撰寫使用者可信賴的測試
