---
sidebar_position: 3
id: "zh/titan/modules-system/module-discovery"
slug: "/zh/docs/titan/modules-system/module-discovery"
title: "模块发现"
description: "如何查找、加载和排序模块。"
locale: "zh"
canonicalId: "titan/modules-system/module-discovery"
canonicalSha256: "e7e1f87b73607e59"
---

# 模块发现 {#module-discovery}

在 `Application.create(...)` 中，模块发现**默认是显式的**。
除非你通过 `autoDiscovery: true` / `scanPaths` 或 `app.discoverModules()` 选择启用文件系统发现，否则应用加载的每个模块都必须能从根模块的 `imports` 依赖图中找到（注意，`titan()` 简化 API 默认启用 `autoDiscovery: true`）。

## 发现遍历过程 {#the-discovery-walk}

当 `Application.create(RootModule)` 运行时：

1. 根模块被添加到注册表中。
2. 遍历根模块的每一个 `import`。
3. 对于每个导入的模块，继续遍历其自身的 `import`。
4. 发现过程按广度优先顺序持续进行，直到不再出现新模块为止。
5. 每个唯一模块仅注册一次。

最终得到一个按拓扑排序排列的模块列表。提供者按此顺序注册到容器中，从而确保依赖项先于依赖方注册。

## 为什么采用显式发现 {#why-this-is-explicit}

另一种方案——自动文件系统扫描——存在三个严重问题：

- **意外加载。** 将文件放入错误目录会静默加载代码。重命名文件会以 `git diff` 无法体现的方式改变运行时行为。
- **测试脆弱。** 仅加载部分模块集的测试在启动时会与生产环境产生偏差。
- **启动缓慢。** 文件系统遍历的可扩展性较差；显式导入的时间复杂度是 O(实际加载模块数)，而非 O(仓库规模)。

显式依赖图只需多写几行 `imports: [...]`，就能换来与代码完全一致的运行时行为。

## 已注册的集合 {#the-registered-set}

发现过程完成后，注册表中保存以下内容：

| 属性                                  | 类型                  |
| ------------------------------------- | --------------------- |
| 模块类引用                            | `Function`            |
| 模块名称（默认为类名）                | `string`              |
| 模块版本（可选）                      | `string`              |
| 静态或动态标志                        | `boolean`             |
| 已解析的导入（去重后）                | `IModule[]`           |
| 已解析的提供者                        | `Provider[]`          |
| 已解析的导出                          | `Token[]`             |

可通过 `module:registered` 事件检查，或通过 `app.modules` 以编程方式访问。

## 检测循环依赖 {#detecting-cycles}

发现遍历过程会检测模块之间的循环依赖。一旦存在循环依赖，应用会在启动时抛出包含完整循环路径的异常：

```
Circular module dependency detected: AuthModule -> SessionModule -> UsersModule -> AuthModule
```

（模块导入循环会抛出 `TitanError`。DI 容器内的提供者级依赖循环则是 Nexus 抛出的另一种 `CircularDependencyError`。）

解决方法是调整结构——将共享部分提取到第三个模块中，或反转其中一个依赖方向（通常通过回调或接口实现）。参见[循环依赖](../di/circular-dependencies.md)。

## 懒加载 {#lazy-loading}

某些应用希望按需加载模块（例如随生产环境发布但不应在每次启动时都运行的管理功能，或由功能开关启用的可选集成）。

对于启动后的动态模块注册，`Application` 提供了 `app.registerDynamic(module)`。对于启动时的条件选择，推荐采用以下模式：

- **条件导入。** 在启动时按条件构建根模块的 `imports` 数组：

  ```typescript
  const imports = [CoreModule, UsersModule];
  if (env.ENABLE_BILLING) imports.push(BillingModule);

  @Module({ imports })
  export class AppModule {}
  ```

- **条件提供者。** 在模块内部，使用 Nexus 提供的 `ConditionalProvider` 类型，仅在设置了某个配置标志时才注册提供者：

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

  其中条件字段包括 `condition`（作用于 `ResolutionContext` 的谓词函数）和 `fallback`（当条件为 false 时使用的提供者）。来自 `@omnitron-dev/titan/nexus` 的 `createConditionalProvider` 辅助函数会生成相同的结构。

这些都在 `Application.create` 时决定。真正意义上的运行时动态加载与卸载属于多应用编排范畴；请为此使用 Omnitron 编排器。

有关提供者的注册与解析，请参见[依赖注入](../di/overview.md)。
