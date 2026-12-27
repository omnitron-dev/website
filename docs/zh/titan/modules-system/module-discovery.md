---
sidebar_position: 3
id: "zh/titan/modules-system/module-discovery"
slug: "/zh/docs/titan/modules-system/module-discovery"
title: "模块发现"
description: "模块是如何被发现、加载和排序的。"
locale: "zh"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "eaa0af1eed0e4d59"
---

# 模块发现 {#module-discovery}

模块发现是**显式**的。Titan 在启动时不会扫描文件系统来查找模块。应用程序加载的每一个模块都必须可从根模块的 `imports` 依赖图中到达。

## 发现遍历过程 {#the-discovery-walk}

当 `Application.create(RootModule)` 运行时：

1. 根模块被添加到注册表中。
2. 遍历根模块的每一个 `import`。
3. 对于每个导入的模块，继续遍历其自身的 `import`。
4. 发现过程按广度优先顺序持续进行，直到不再出现新模块为止。
5. 每个唯一的模块只会注册一次。

最终结果是一个经过拓扑排序的模块列表。提供者会按此顺序注册到容器中，从而确保依赖项位于被依赖项之前。

## 为什么采用显式发现 {#why-this-is-explicit}

另一种方案——自动扫描文件系统——存在三个严重问题：

- **意外行为。** 将文件放入错误目录会静默加载代码。重命名文件会以 `git diff` 无法反映的方式改变运行时行为。
- **测试脆弱性。** 仅加载部分模块集合的测试在启动时会与生产环境产生差异。
- **启动缓慢。** 文件系统遍历的扩展性很差；显式导入的时间复杂度为 O(实际加载的模块数)，而非 O(仓库大小)。

显式图结构只需多写几行 `imports: [...]`，就能换来与代码声明完全一致的运行时行为。

## 已注册的模块集合 {#the-registered-set}

发现完成后，注册表会保存以下信息：

| 属性 | 类型 |
| ------------------------------------- | --------------------- |
| 模块类引用 | `Function` |
| 模块名称（默认为类名） | `string` |
| 模块版本（可选） | `string` |
| 静态或动态标志 | `boolean` |
| 已解析的导入（去重后） | `IModule[]` |
| 已解析的提供者 | `Provider[]` |
| 已解析的导出 | `Token[]` |

可通过 `module:registered` 事件检查，或通过 `app.modules` 以编程方式查看。

## 检测循环依赖 {#detecting-cycles}

发现遍历过程会检测模块之间的循环依赖。若存在循环，将在启动时抛出包含完整循环路径的错误：

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

（模块导入循环会以 `TitanError` 形式暴露；而 DI 容器内部提供者层面的依赖循环则是来自 Nexus 的另一个错误类型 `CircularDependencyError`。）

解决方法是调整结构——将共享部分提取到第三个模块中，或者反转其中一个依赖关系（通常通过回调函数或接口实现）。请参阅[循环依赖](../di/circular-dependencies.md)。

## 延迟加载 {#lazy-loading}

某些应用程序希望按需加载模块（例如随生产环境发布但不应每次启动都运行的管理功能，或由功能开关启用的可选集成）。

Titan 在运行时没有内置的模块延迟加载机制。推荐的模式包括：

- **条件导入。** 在启动时按条件构建根模块的 `imports` 数组：

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **条件提供者。** 在模块内部，使用来自 Nexus 的 `ConditionalProvider` 类型，仅在设置了某个配置标志时才注册提供者：

  ```typescript
  @Module({
    providers: [
      {
        provide:   BillingService,
        useClass:  BillingService,
        condition: (ctx) => ctx.container.resolve(ConfigService).get('billing.enabled'),
        fallback:  { useClass: NoopBillingService },
      },
    ],
  })
  export class BillingModule {}
  ```

  条件字段包括 `condition`（基于 `ResolutionContext` 的谓词函数）和 `fallback`（当条件为 false 时使用的提供者）。来自 `@omnitron-dev/titan/nexus` 的 `createConditionalProvider` 辅助函数会生成相同的结构。

这些都是在 `Application.create` 阶段决定的。真正意义上的运行时动态加载/卸载属于多应用层面的职责；针对此类需求，请使用 Omnitron 编排器。

有关提供者的注册与解析，请参阅[依赖注入](../di/overview.md)。
