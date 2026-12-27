---
sidebar_position: 2
id: "zh/titan/decorators/lifecycle"
slug: "/zh/docs/titan/decorators/lifecycle"
title: "生命周期装饰器"
description: "PostConstruct、PreDestroy 装饰器，以及何时优先使用接口形式。"
locale: "zh"
canonicalId: "titan/decorators/lifecycle"
canonicalSha256: "0e22b7c69adee179"
---

# 生命周期装饰器 {#lifecycle-decorators}

可以通过两种方式声明生命周期逻辑：实现 `OnInit` / `OnStart` / `OnStop` / `OnDestroy` 接口，或者使用 `@PostConstruct` / `@PreDestroy` 装饰器来装饰方法。

框架对这两种方式的处理完全一致，请根据设计意图进行选择。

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

同一个类中的多个 `@PostConstruct` 方法会按照声明顺序依次执行。

## `@PreDestroy()` {#predestroy}

在关闭流程中的 `onDestroy` 阶段运行。等价于实现 `OnDestroy.onDestroy()`。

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

同一个类中的多个 `@PreDestroy` 方法会按照声明顺序依次执行。（反转的是*跨实例/模块*的销毁顺序——依赖方会先于其所依赖的对象被销毁——而不是单个类内部的多个 `@PreDestroy` 方法。）

## 何时优先使用接口形式 {#when-to-prefer-the-interface-form}

在以下场景下推荐使用接口形式（`implements OnInit`）：

- **单一职责的生命周期逻辑** —— 每个阶段只对应一个方法，且类型系统会强制约束方法签名。
- **公共 API** —— 类在其类型签名中明确声明参与生命周期管理，对代码阅读者更加直观。
- **工具链支持** —— IDE 和框架能够识别该接口，从而提供更好的自动补全与快速修复建议。

```typescript
import { Service, type OnInit, type OnDestroy } from '@omnitron-dev/titan';

@Service('users@1.0.0')
class UsersService implements OnInit, OnDestroy {
  async onInit()    { await this.cache.warm(); }
  async onDestroy() { await this.queue.drain(); }
}
```

## 何时优先使用装饰器 {#when-to-prefer-decorators}

装饰器形式适用于以下场景：

- **同一阶段存在多个生命周期方法** —— 你希望在 `onInit` 阶段执行两项逻辑，并拆分为多个方法以提升可读性：

  ```typescript
  @PostConstruct()
  async warmCache() { await this.cache.warm(); }

  @PostConstruct()
  async loadDictionary() { await this.dict.load(); }
  ```

- **混入（Mixin）模式** —— 基类希望具备生命周期行为，同时不强制子类实现特定接口。

## 与生命周期阶段的映射 {#mapping-to-lifecycle-phases}

| 装饰器            | 等价接口                | 阶段        |
| ----------------- | ----------------------- | ----------- |
| `@PostConstruct`  | `OnInit.onInit()`       | `onInit`    |
| —                 | `OnStart.onStart()`     | `onStart`   |
| —                 | `OnStop.onStop()`       | `onStop`    |
| `@PreDestroy`     | `OnDestroy.onDestroy()` | `onDestroy` |

`onStart` / `onStop` 没有对应的装饰器，因为 `onInit`/`onStart` 与 `onStop`/`onDestroy` 之间的语义区分非常重要——框架希望你按阶段做出明确选择，而接口形式能够强制体现这一选择。

对于 `onStart` / `onStop` 逻辑，请通过实现接口来完成。

## 反模式 {#anti-patterns}

- **在同一个类中混用装饰器和接口。** 对于初始化阶段，两者*不会*叠加执行：如果一个类包含任何 `@PostConstruct` 方法，容器只会运行这些装饰器方法，并**跳过** `onInit()`。切勿指望两者同时触发——每个类请只选用一种风格。
- **在私有方法上使用生命周期装饰器。** 尽管这样也能运行，但意图不够清晰。即便方法本身是私有的，生命周期逻辑也属于类的公共契约的一部分。
- **在普通方法中执行生命周期逻辑。** 在构造函数中或通过延迟的 `setImmediate` 调用 `await this.warmCache()`，会绕过框架的顺序保证。请务必使用正确的生命周期钩子。
