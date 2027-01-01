---
sidebar_position: 2
id: "zh/titan/decorators/lifecycle"
slug: "/zh/docs/titan/decorators/lifecycle"
title: "生命周期装饰器"
description: "PostConstruct、PreDestroy——以及何时优先使用接口。"
locale: "zh"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "4af71983f1b328a7"
---

# 生命周期装饰器 {#lifecycle-decorators}

生命周期逻辑可以通过两种方式声明：实现 `OnInit` / `OnDestroy`（由 `@omnitron-dev/titan` 和 `@omnitron-dev/titan/application` 导出）以及 `OnStart` / `OnStop`（由 `@omnitron-dev/titan/application` 导出，而非根入口）接口，或者使用 `@PostConstruct` / `@PreDestroy` 装饰方法。

框架对这两种方式的处理完全一致，请根据使用意图进行选择。

## `@PostConstruct()` {#postconstruct}

在容器构造实例之后，于按依赖顺序执行的 `onInit` 阶段运行。等价于实现 `OnInit.onInit()`。

```typescript
import { Service, PostConstruct } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PostConstruct()
  async warm() {
    await this.cache.warm();
  }
}
```

同一个类中的多个 `@PostConstruct` 方法会按声明顺序运行。

## `@PreDestroy()` {#predestroy}

在关闭期间的 `onDestroy` 阶段运行。等价于实现 `OnDestroy.onDestroy()`。

```typescript
import { Service, PreDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService {
  @PreDestroy()
  async drain() {
    await this.queue.drain();
  }
}
```

同一个类中的多个 `@PreDestroy` 方法会按声明顺序运行。（反转的是*跨实例/模块*的销毁顺序——依赖方会在其所依赖的项之前被销毁——而不是单个类内部多个 `@PreDestroy` 方法的执行顺序。）

## 何时优先使用接口形式 {#when-to-prefer-the-interface-form}

接口形式（`implements OnInit`）推荐用于以下场景：

- **单一职责的生命周期逻辑** —— 每个阶段只对应一个方法，且方法签名由类型系统强制约束。
- **公共 API** —— 类在其类型签名中声明了对生命周期的参与，使阅读代码的人一目了然。
- **工具链支持** —— IDE 和框架能够识别接口，从而提供更好的自动补全和快速修复建议。

```typescript
import { Module, Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { IApplication } from '@omnitron-dev/titan/application';
import type { IModule } from '@omnitron-dev/titan/nexus';

// Providers run OnInit / OnDestroy (or @PostConstruct / @PreDestroy):
@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}

// Modules (and app.onStart / app.onStop) run onStart / onStop:
@Module({ providers: [UsersService] })
class UsersModule implements IModule {
  readonly name = 'UsersModule';
  async onStart(_app: IApplication) { /* open listeners or background loops */ }
  async onStop(_app: IApplication)  { /* stop accepting work */ }
}
```

> **提供者不会运行 `onStart` / `onStop`：** Nexus DI 仅在 `@Service` 和 `@Injectable` 提供者上调用 `onInit()` / `initialize()` / `@PostConstruct` 以及 `dispose()` / `onDestroy()` / `@PreDestroy`。请将 `onStart` / `onStop` 放在 `@Module` 类（`IModule`）上，或通过 `app.onStart()` / `app.onStop()` 注册它们。

## 何时优先使用装饰器 {#when-to-prefer-decorators}

装饰器形式在以下场景中非常有用：

- **多个同类型的生命周期方法** —— 你希望在 `onInit` 阶段执行两项操作，并将其拆分为独立方法以提升可读性：

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **混入（Mixin）模式** —— 基类希望具备生命周期行为，但不强制子类显式实现某个接口。

## 与生命周期阶段的映射 {#mapping-to-lifecycle-phases}

| 装饰器            | 等价接口                                 | 所属对象                              | 阶段        |
| ----------------- | ---------------------------------------- | ------------------------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`                        | 提供者（`@Injectable` / `@Service`） | `onInit`    |
| —                 | `IModule.onStart(app)` / `app.onStart()` | `@Module` 类与 `Application`          | `onStart`   |
| —                 | `IModule.onStop(app)` / `app.onStop()`   | `@Module` 类与 `Application`          | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` / `dispose()`    | 提供者（`@Injectable` / `@Service`） | `onDestroy` |

`onStart` / `onStop` 没有对应的装饰器，因为这些钩子属于 `@Module` 类（`IModule`）和 `Application`（`app.onStart` / `app.onStop`），而不属于单个 DI 提供者。请在模块类上实现 `IModule`，或注册 `app.onStart()` / `app.onStop()` 钩子。

## 反模式 {#anti-patterns}

- **在同一个类中混用装饰器和接口。** 对于初始化阶段，两者并*不会*叠加执行：如果一个类包含任意 `@PostConstruct` 方法，容器会运行这些方法并**跳过** `onInit()`。不要指望两者都会触发——每个类请只选用一种风格。
- **将生命周期装饰器用于私有方法。** 这样做虽然可以生效，但意图不够清晰。即使方法是私有的，生命周期逻辑也属于类对外契约的一部分。
- **在普通方法中执行生命周期逻辑。** 在构造函数或延迟的 `setImmediate` 中调用 `await this.warmCache()` 会绕过框架的执行顺序保证。请使用正确的生命周期钩子。
