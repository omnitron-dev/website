---
sidebar_position: 4
id: "zh/titan/modules-system/authoring-modules"
slug: "/zh/docs/titan/modules-system/authoring-modules"
title: "编写模块"
description: "如何构建、打包和发布 Titan 模块以与社区共享。"
locale: "zh"
canonicalId: "titan/modules-system/authoring-modules"
canonicalSha256: "48270133ead9aeb2"
---

# 编写模块 {#authoring-a-module}

这是构建 Titan 模块的标准指南。每个官方 `titan-*` 包都是基于此模板构建的，任何值得采用的社区模块也都遵循相同的结构。

我们的目标是打造**在外观和行为上都与官方模块一致的模块**：带有类型化的 `forRoot` 选项、具备生命周期感知的服务、导出的令牌，以及结构统一的文档，使其能够即插即用地集成到现有应用中而不会产生任何意外。

## 模块在 Titan 中的含义 {#what-a-module-means-in-titan}

模块是一个带有 `@Module` 装饰器的类，它负责：

1. **声明提供者（providers）** — 向容器贡献的服务。
2. **声明导出（exports）** — 对导入方可见的提供者。
3. **可选地提供 `forRoot`（以及 `forRootAsync`）**静态工厂方法，用于返回 `DynamicModule`，并根据调用方传入的选项配置其提供者。

这种模式让每个 Titan 应用都能按需使用各自的配置来组合模块集——相同的代码，不同的绑定。

## 包结构骨架 {#package-skeleton}

从以下目录布局开始：

:::filetree{title="my-titan-foo/"}
- `src/`
  - `foo.module.ts` — @Module 类与 forRoot
  - `foo.service.ts` — 暴露给使用方的主服务
  - `foo.types.ts` — 公共类型（选项、接口）
  - `foo.tokens.ts` — 每个导出项对应的 DI 令牌
  - `foo.decorators.ts` — 可选：按需提供的装饰器
  - `index.ts` — 公共桶文件（barrel）
- `package.json`
- `tsconfig.json`
- `README.md`
:::

### `package.json` 核心配置 {#packagejson-essentials}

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

**务必**将 `@omnitron-dev/titan` 声明为 `peerDependency`——切勿将其声明为常规依赖。否则使用方最终会引入两份框架副本，导致 DI 静默失效。

## 第 1 步 — 定义选项接口 {#step-1--define-the-options-interface}

每个模块的 `forRoot` 都接收一个单独的选项对象。将该接口放在 `*.types.ts` 中：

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

命名约定：

- 接口名称 = `I` + 模块名称 + `ModuleOptions`
- 异步变体 = 同上 + `Async`
- 每个字段都应使用 JSDoc 编写文档注释
- 可选字段以 `?` 结尾；必填字段则不带

## 第 2 步 — 定义 DI 令牌 {#step-2--define-the-di-tokens}

```typescript
// src/foo.tokens.ts

import { createToken } from '@omnitron-dev/titan/nexus';
import type { FooService } from './foo.service.js';
import type { IFooModuleOptions } from './foo.types.js';

export const FOO_SERVICE_TOKEN = createToken<FooService>('FooService');
export const FOO_OPTIONS_TOKEN = createToken<IFooModuleOptions>('FooOptions');
```

将令牌放在独立文件中，这样使用方无需引入实现代码即可导入它们。

## 第 3 步 — 编写服务 {#step-3--write-the-service}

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

**核心约定：**

- 使用 `@Injectable()` 以便容器能够解析该服务。
- 通过专用令牌注入选项包；**切勿**直接注入 `IFooModuleOptions`。
- 注入日志记录器，以便使用方了解模块内部的运行状态。
- 如果服务持有资源，请在其上实现提供者生命周期钩子（`OnInit`、`OnDestroy` / `dispose`）；当模块管理外部生命周期时，请在 `@Module` 类（`IModule`）上实现模块钩子（`onStart`、`onStop`）。

## 第 4 步 — 编写模块类 {#step-4--write-the-module-class}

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

类上的 **`@Module({})` 是有意留空的**——`forRoot`/`forRootAsync` 方法会在调用时生成包含实际提供者列表的 `DynamicModule`。

## 第 5 步 — 编写公共桶文件 {#step-5--write-the-public-barrel}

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

只导出真正属于公共 API 的内容。内部辅助代码保持未导出状态。

## 第 6 步 — 编写面向使用方的 README {#step-6--write-the-consumer-facing-readme}

README 即是公共契约。请使用此骨架（与每个官方模块采用的结构一致）：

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

## 可选 — 异步选项模式 {#optional--async-options-patterns}

对于需要从 `ConfigModule` 或其他异步源加载选项的模块，`forRootAsync` 支持多种工厂方式：

### `useFactory`（最常用） {#usefactory-most-common}

```typescript
TitanFooModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    apiKey: config.get('foo.apiKey'),
  }),
  inject: [ConfigService],
})
```

### `useClass` — 适用于具有自身依赖的工厂类 {#useclass--for-factories-with-their-own-dependencies}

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

### `useExisting` — 当工厂类已被提供时 {#useexisting--when-the-factory-class-is-already-provided}

```typescript
TitanFooModule.forRootAsync({
  useExisting: SomeExistingFactory,
})
```

## 可选 — 装饰器 {#optional--decorators}

如果使用装饰器（例如 `@FooCache`、`@FooLog`）能让你的模块更易用，请将其放在 `src/foo.decorators.ts` 中：

```typescript
// src/foo.decorators.ts

import { Inject } from '@omnitron-dev/titan';
import { FOO_SERVICE_TOKEN } from './foo.tokens.js';

export const InjectFoo = () => Inject(FOO_SERVICE_TOKEN);
```

或者对于方法级装饰器，遵循 `@omnitron-dev/titan/decorators` 中的 `createMethodInterceptor` 模式。

## 可选 — 健康指示器 {#optional--health-indicator}

如果你的模块需要与外部依赖通信，请附带一个健康指示器，以便使用方将其注册到 [`titan-health`](../modules/health.mdx)：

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

将其作为 `FooHealthIndicator` + `FOO_HEALTH_INDICATOR_TOKEN` 导出。

## 模块约定检查清单 {#module-conventions-checklist}

当你的模块准备好分享时，请核对以下各项：

- [ ] `@omnitron-dev/titan` 声明为 `peerDependency`（而非 `dependency`）
- [ ] 模块类命名为 `TitanFooModule`（符合官方命名规范）
- [ ] `forRoot(options)` 返回带有显式 `providers` / `exports` 的 `DynamicModule`
- [ ] 如果选项可能来自其他模块，则提供 `forRootAsync(options)`
- [ ] 所有公共导出均位于 `index.ts`；没有通过深层路径导入泄漏内部实现
- [ ] 每个 DI 令牌均带有类型（`createToken<T>(name)`）
- [ ] 主服务已标记 `@Injectable()`
- [ ] 在状态需要时实现了生命周期钩子（提供者上的 `onInit` / `onDestroy`；`@Module` 类上的 `onStart` / `onStop`）
- [ ] 选项接口已使用 JSDoc 完整编写文档注释
- [ ] README 遵循官方模块的结构
- [ ] 如果模块持有外部依赖，则导出了健康指示器
- [ ] 测试套件覆盖了正常路径、生命周期以及错误场景

## 发布 {#publishing}

在发布你自己的模块之前，请检查包内容。选择一个你拥有作用域控制权的注册表。[Omnitron 只读用户](../../getting-started/package-registry.md#access)仅具有下载权限。

```bash
pnpm build
npm pack --dry-run
```

若要收录到 Titan 文档中：

1. 在[社区模块](../modules/community.mdx)下添加一条记录，包含包 URL 和一句话用途说明。
2. 向 `omnitron-dev/omni` 提交一个 PR，说明你的仓库地址、维护承诺以及文档/测试链接。

## 完整示例 — `titan-foo` 模块实现 {#worked-example--complete-titan-foo}

将以上内容组合在一起：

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

使用方：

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

使用你模块的人应当无法分辨它是官方模块还是社区模块——这就是我们设定的标准。

## 另请参阅 {#see-also}

- [模块系统 / 定义模块](./defining-modules.md) — 模块基础知识
- [模块系统 / 动态模块](./dynamic-modules.md) — forRoot / forRootAsync 模式
- [社区模块](../modules/community.mdx) — 如何将你的模块注册到目录中
- [测试 / 模块](../testing/modules.md) — 为你的模块编写使用方可以信赖的测试
