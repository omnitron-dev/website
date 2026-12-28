---
sidebar_position: 2
id: "zh/titan/decorators/lifecycle"
slug: "/zh/docs/titan/decorators/lifecycle"
title: "生命周期装饰器"
description: "PostConstruct、PreDestroy —— 以及何时优先选择接口。"
locale: "zh"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "2d3d86a0072e66b8"
---

# 生命周期装饰器 {#lifecycle-decorators}

生命周期逻辑可以通过两种方式声明：实现
`OnInit` / `OnDestroy`（由 `@omnitron-dev/titan` 和
`@omnitron-dev/titan/application` 导出）以及 `OnStart` / `OnStop`（由
`@omnitron-dev/titan/application` 导出，而非根入口）接口，或者
使用 `@PostConstruct` / `@PreDestroy` 装饰方法。

框架对这两种方式的处理完全一致，请根据意图选择。

## `@PostConstruct()` {#postconstruct}

在容器构造实例之后，于按依赖顺序执行的 `onInit` 阶段运行。
等价于实现 `OnInit.onInit()`。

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

同一个类中的多个 `@PostConstruct` 方法按声明顺序执行。

## `@PreDestroy()` {#predestroy}

在关闭期间的 `onDestroy` 阶段运行。等价于实现
`OnDestroy.onDestroy()`。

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

同一个类中的多个 `@PreDestroy` 方法按声明顺序执行。
（被反转的是*跨实例/跨模块*的销毁顺序——依赖方会先于其所依赖的对象被销毁——而非单个类内部的多个 `@PreDestroy` 方法的执行顺序。）

## 何时优先使用接口形式 {#when-to-prefer-the-interface-form}

在以下场景中，建议使用接口形式（`implements OnInit`）：

- **单一职责的生命周期逻辑** —— 每个阶段只对应一个方法，且方法签名由类型系统强制约束。
- **公共 API** —— 类在类型签名中显式声明了自身参与生命周期，便于阅读者一目了然。
- **工具支持** —— IDE 和框架能够识别接口，从而提供更好的自动补全与快速修复。

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';
import type { OnStart, OnStop } from '@omnitron-dev/titan/application';

@Service('users@1.0.0')
class UsersService implements OnInit, OnStart, OnStop, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onStart()   { /* open listeners or background loops */ }
  async onStop()    { /* stop accepting work */ }
  async onDestroy() { await this.queue.drain(); }
}
```

## 何时优先使用装饰器 {#when-to-prefer-decorators}

装饰器形式适用于以下场景：

- **同类型的多个生命周期方法** —— 你希望在 `onInit` 阶段执行两项逻辑，并为了可读性将它们拆分开来：

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **混入（Mixin）模式** —— 基类需要拥有生命周期行为，但不希望强制子类去实现特定接口。

## 与生命周期阶段的映射关系 {#mapping-to-lifecycle-phases}

| 装饰器            | 等价接口                | 阶段        |
| ----------------- | ----------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`       | `onInit`    |
| —                 | `OnStart.onStart()`     | `onStart`   |
| —                 | `OnStop.onStop()`       | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` | `onDestroy` |

`onStart` / `onStop` 没有对应的装饰器，因为 `onInit`/`onStart` 与
`onStop`/`onDestroy` 之间的区分在语义上非常重要——框架希望你按阶段作出明确选择，而接口能够强制体现这一选择。

对于 `onStart` / `onStop` 阶段的逻辑，请直接实现对应接口。

## 反模式 {#anti-patterns}

- **在同一个类中混用装饰器和接口。** 在初始化阶段，两者并*不会*叠加执行：如果一个类包含任何 `@PostConstruct` 方法，容器会运行这些方法并**跳过** `onInit()`。切勿指望两者同时触发——每个类应只选用一种风格。
- **将生命周期装饰器用于私有方法。** 这样做虽然可以生效，但意图不够清晰。即使方法本身是私有的，生命周期逻辑也属于类公共契约的一部分。
- **在普通方法中执行生命周期逻辑。** 在构造函数中或通过延迟的 `setImmediate` 调用 `await this.warmCache()` 会绕过框架的执行顺序保证。请使用正确的生命周期钩子。
