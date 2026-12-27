---
sidebar_position: 4
id: "zh/troubleshooting"
slug: "/zh/docs/troubleshooting"
title: "常见问题与故障排查"
description: "整个技术栈中的常见问题与典型障碍。"
locale: "zh"
canonicalId: "troubleshooting"
canonicalSha256: "fcb1599f71089c66"
---

# 常见问题与故障排查 {#faq-troubleshooting}

对于 `E401`、包版本缺失、锁文件完整性错误或最小发布间隔（minimum release age）错误，请先查看[包仓库诊断](./getting-started/package-registry.md#troubleshooting)。

最常遇到的问题与错误。各模块页面均设有“反模式”章节——本页则汇总跨模块的共性问题。

## 常见问题 {#faq}

### 为什么使用装饰器？ {#why-decorators}

Titan 通过 TypeScript 装饰器读取服务、模块和注入声明。对于已发布的配置，请启用 `experimentalDecorators` 和 `emitDecoratorMetadata`，并在引导启动前导入 `reflect-metadata`。显式令牌（token）用于在运行时标识接口。[快速开始](./getting-started/quickstart.md) · [依赖注入](./titan/di/overview.md)

### 为什么要自定义 DI 容器（Nexus）？ {#why-a-custom-di-container-nexus}

Nexus 负责在 Titan 内部管理提供者（provider）。令牌用于标识要解析的目标，提供者描述如何构造该目标，而作用域则控制实例的生命周期。数据库连接池可以在整个应用生命周期内存活，而请求上下文仅归属于单次调用。[提供者声明](./titan/di/providers.md) · [作用域](./titan/di/scopes.md)

### 为什么传输协议选择 MessagePack 而不是 JSON？ {#why-messagepack-over-json-for-the-wire}

Netron 的二进制协议采用 MessagePack。当某个值超出了普通数字、字符串、对象或数组的范围时，通信双方必须就扩展类型达成一致。Titan 为 `Date`、`Map` 和 `BigInt` 等值注册了编解码器。编码后的体积取决于实际传递的消息内容。[传输类型与扩展编码](./titan/netron/serialization.md)

### 为什么使用单个守护进程，而不是为每个应用部署边车（sidecar）？ {#why-one-daemon-not-per-app-sidecars}

每个节点为已注册的应用提供统一的控制平面。CLI 和 Console 通过 Netron 读取状态并请求生命周期操作。在常驻执行模式下，owner 持有应用进程，而 guardian 负责监控后端进程。这使得在替换后端时能够保留正在运行的应用。[节点架构图解](./omnitron/architecture.md) · [后端替换](./omnitron/backend-handoff.md)

### 为什么采用 Monorepo？ {#why-monorepo}

工作区允许维护者同时修改服务契约、对应的客户端以及测试。位于独立仓库中的应用也可以将共享类型发布为单独的包。无论采用哪种目录布局，当客户端和服务端独立部署时，仍需要制定兼容性方案。[工作区布局](./foundations/monorepo.md)

### Titan 是否已经可用于生产环境？ {#is-titan-production-ready}

请评估您的应用所依赖的执行路径。在具有代表性的负载下，充分测试启动、优雅停机、依赖故障、迁移与恢复流程。就绪指南列出了检查项，兼容性页面则说明了受支持的运行时环境。[生产就绪](./deployment/production-readiness.md) · [兼容性](./reference/compatibility.md)

### 为什么没有提供某个 X 模块？ {#why-isnt-there-x-module}

[模块图谱](./titan/modules/module-map.mdx)列出了已发布的集成模块及其职责。对于特定于应用的能力，可以将其提供者、依赖项和生命周期声明为一个 Titan 模块。[编写模块](./titan/modules-system/authoring-modules.md)

### 可以使用 Bun 或 Deno 吗？ {#can-i-use-bun-or-deno}

Omnitron 守护进程运行在 Node.js 上。部分库包也会在 Bun 和 Deno 上测试特定的 API。请核对您的应用所导入的包与对应运行时的兼容性组合。[跨运行时覆盖率](./testing/cross-runtime.md) · [兼容性](./reference/compatibility.md)

### 定价与授权许可是如何运作的？ {#how-does-pricing--licensing-work}

公开的 Omnitron 仓库采用 MIT 许可证。该许可证授予了使用和分发代码的条款。托管、域名以及您启用的任何外部服务均需另行付费。[许可证](https://github.com/omnitron-dev/omni/blob/v0.4.39/LICENSE)

### 什么时候不应该使用这套技术栈？ {#when-should-i-not-use-this-stack}

请按项目实际需要选择合适的包。Lumen 可以将静态站点发布到普通的 Web 主机；Xec 可以独立运行单一的自动化任务；浏览器无需 React 即可通过 `netron-browser` 调用 Netron。仅当您需要为进程和基础设施提供持久化的控制平面时，才有必要使用监控器（supervisor）。[Lumen 使用场景](./lumen/use-cases.md) · [项目启动模板](./omnitron/projects.md#choose-a-project) · [兼容性](./reference/compatibility.md)

## 故障排查 {#troubleshooting}

### 报错 "Cannot resolve token X" {#cannot-resolve-token-x}

容器无法找到令牌 `X` 的提供者（provider）。常见原因：

| 原因 | 解决方法 |
| ---- | -------- |
| 模块未导入 | 将其添加到父模块的 `imports: [...]` 中 |
| 缺少提供者 | 将 `{provide: TOKEN, useClass: ...}` 添加到 `providers: [...]` 中 |
| 循环依赖 | 检查依赖路径，提取共享提供者或引入显式边界 |
| 安装了两个版本的 `@omnitron-dev/titan` | 运行 `pnpm why @omnitron-dev/titan` —— 应只报告一个已解析的版本 |
| 模块引用错误（例如服务位于 `Bar`，却导入了应用 `Foo`） | 使用 `app.resolve(TOKEN)` 进行内省，然后追踪声明位置 |

### 报错 "Container class identity mismatch" {#container-class-identity-mismatch}

在 Omnitron 的 module-worker 模式下启动应用时，可能会看到此错误：

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

原因：应用固定了与守护进程不同版本的 `@omnitron-dev/titan`，**或者**工作区中存在并行的 `node_modules` 导致解析到了不同版本。

解决方法：运行 `pnpm dedupe`，再运行 `pnpm why @omnitron-dev/titan` —— 必须只返回一个已解析的版本。如果不是，请对齐各包之间的 peer-dependency 版本范围。

### 应用启动成功，但首次请求挂起 {#app-boots-but-first-request-hangs}

很可能是某个较重的服务尚未完成初始化。可以在 `afterCreate` 中进行预加载（eager-load）：

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

参见[最佳实践 / 预加载重型服务](./omnitron/best-practices.md#eager-loading-heavy-services)。

### 开发模式下文件监听器频繁触发 {#watcher-fires-constantly-in-dev}

首先确认触发的是哪种监听器。Bootstrap 应用使用 esbuild 的导入图；基于命令的应用使用文件系统监听器。默认情况下，文件系统监听器会忽略测试文件、依赖项和生成的输出目录，包括 `node_modules`、`dist`、`.turbo`、`coverage` 和 `.next`。

额外忽略项匹配的是**路径段（path segments）**，而不是 glob 表达式：

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

不要使用 `**/dist/**`：它不是有效的匹配段。请检查日志中的变更路径，移除多余的监听器，而不要去监听 bootstrap 应用外部包生成的构建产物。参见[共享工作区开发](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps)。

### 读取 bootstrap 定义时源码工作区包失败 {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

如果以源码导出的包导入了仅以 TypeScript 存在的同级 `.js` 模块，仅靠普通 Node 加载是不够的。定义读取器必须使用与应用打包器相同的策略来编译该工作区依赖图。装饰器（decorators）和参数属性（parameter properties）同样需要编译；仅修改导入扩展名并不能满足这一契约。

请使用 `omnitron backend status` 同时检查当前活跃的所有者（owner）以及后端状态。后端交接（handoff）会保留所有者已加载的代码。在启动工作负载之前，请对照精确的所有者运行时验证开发源码路径；任何必要的所有者替换都应置于具体的暂停与回滚方案之下。切勿在声称已启用后端源码监听的同时，将 JavaScript 文件复制到源码目录或替换为固定发行版。

### 提示 "Daemon already running" {#daemon-already-running}

运行 `omnitron backend status` 和 `omnitron status`，以确认正在提供服务的后端、其所有者以及正在运行的应用。仅凭进程标识符无法在重启后确定所有权。对于中断的运行时更新，请使用 `omnitron runtime update status` 检查已保存的计划；其回执（receipt）会指明受支持的恢复操作。[守护进程生命周期](./omnitron/daemon.md) · [运行时更新](./omnitron/cli.md#local-runtime-updates)

### 心跳 / 服务发现状态抖动 {#heartbeat--discovery-flapping}

确认是哪一层报告了连接丢失。`omnitron node check` 用于测试已注册节点的连接。使用 Titan Discovery 的应用会在其注册表中维护自身的心跳和 TTL。在修改阈值之前，请先对比实际心跳间隔、注册表延迟以及配置的 TTL。[Discovery TTL 调优](./titan/modules/discovery.mdx#ttl-tuning-guide)

### 构建失败并提示 "broken anchor" {#build-fails-with-broken-anchor}

Lumen Markdown 链接使用根据标题自动派生的标题锚点 ID。如果你链接到 `#someAnchor`，而实际标题是 `## Some long heading`，那么对应的锚点应为 `#some-long-heading`。

解决方法：与自动生成的 slug 保持一致。重新运行构建；警告信息会显示解析后的路径。

### React 组件重渲染过于频繁 {#react-component-re-renders-too-often}

首先使用浏览器的 Network 面板区分 React 渲染与网络请求。Netron React 会根据服务、方法和序列化后的参数推导缓存键。只要包含相同的值，新分配的数组仍然可以标识同一个查询。

如果请求重复发送，请检查缓存键、组件重新挂载、`staleTime`、失效（invalidation）以及重新获取（refetch）设置。如果缓存键和请求次数都保持稳定，请使用 React Profiler 查找发生变化的 state 或父组件渲染。[查询缓存与重新获取选项](./frontend/netron/caching.md#cache-key)

### 服务端变更后 TypeScript 报错 "Type X is not assignable to type Y" {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

将调用方的参数和返回类型与新的服务声明进行对比，并对照预期契约更新消费方及其测试。如果客户端和服务端分开部署，请先引入兼容过渡期，再要求使用新结构。[服务契约](./titan/netron/services.md)

### 中间件中出现 "Maximum call stack exceeded" {#maximum-call-stack-exceeded-in-middleware}

出现递归中间件调用 —— 通常是中间件调用 `next()` 后再次进入了同一个中间件（忘记设置守卫条件，或出现无限重试）。

解决方法：限制重试次数，并确保每次调用中 `next()` 只被调用一次。

### 部署后 Web 应用出现 ChunkLoadError {#webapp-shows-chunkloaderror-after-deploy}

用户浏览器中缓存的旧 HTML 尝试拉取已被删除的 JS chunk 文件。

解决方法：在应用外壳（app shell）中捕获 `ChunkLoadError`（例如通过全局 `error`/`unhandledrejection` 监听器或 React 错误边界），并在每个会话中重新加载页面一次，使浏览器获取新的 HTML 和 chunk 清单。

### 开发环境启动时 Redis 报错 "ECONNREFUSED" {#redis-econnrefused-on-dev-boot}

基础设施容器尚未启动。可以执行以下任一操作：

- `omnitron up`（自动配置并启动基础设施）。
- `omnitron infra up`（仅启动基础设施）。
- 检查 `omnitron infra status`（别名为 `ps`）。

### 数据库迁移被锁定 {#database-migration-locked}

迁移执行器无法获取迁移锁。请检查正在进行的部署，并查看同一数据库的迁移状态。在 PostgreSQL 中，`pg_locks` 可标识咨询锁（advisory lock）的持有者，`pg_stat_activity` 可标识对应的会话。会话级咨询锁会在持有连接结束时释放。`pg_advisory_unlock_all()` 仅影响调用它的当前会话。

请等待当前活跃的迁移完成，或采用所属部署的恢复流程。待锁持有者完成后，先校验迁移历史记录和校验和（checksums），再行重试。[Omnitron 迁移](./omnitron/migrations.md) · [PostgreSQL 咨询锁](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### 报错 "Health probe times out" {#health-probe-times-out}

健康检查端点的响应时间超过了 `health.timeout`（默认 5 秒）。

原因：
- 探针执行了真实的数据库查询 —— 应使用缓存的健康状态摘要。
- 某个健康指标（indicator）挂起 —— 运行 `omnitron health-check <app>` 查看每个探针的详细报告，找出耗时过长的指标。

解决方法：预先缓存健康检查结果；为各个指标分别设置超时时间。

### 刚登录就提示 "JWT expired" {#jwt-expired-but-i-just-signed-in}

将验证方的系统时间与签发服务进行对比，并将令牌的过期时间（expiry）和生效起始时间（start-of-validity）声明与配置的时钟偏差容忍度（skew tolerance）进行比较。请将令牌保留在应用受信任的工具中。先修正时钟漂移，然后再检查访问令牌的生命周期与刷新处理。[令牌签发与轮换](./auth/token-issuance.md)

### CLI 命令无任何输出 {#cli-command-returns-nothing}

使用 `--json` 查看原始输出。当没有内容可显示时，大多数命令会抑制输出。

```bash
omnitron --json status
```

### Pull Request 在 CI 中因无关测试失败 {#pull-request-fails-ci-on-unrelated-test}

检查测试之间是否存在共享状态。常见元凶包括：
- `vi.useFakeTimers()` 未恢复 —— 泄漏到下一个测试中。
- 单例 mock 状态 —— 在 `beforeEach` 中调用 `vi.clearAllMocks()`。
- 未回滚测试遗留的数据库行记录。
- 向 `tmp/` 之外的文件系统路径写入了数据。

单独运行失败的测试：`vitest run path/to/file.test.ts -t 'test name'`。

## 接下来查看哪里 {#where-to-look-next}

如果以上问题未能解决你的疑问：

| 症状 | 参考页面 |
| ---- | -------- |
| 模块特定问题 | 对应模块的文档页面 → “Anti-patterns” 章节 |
| RPC / 传输层问题 | [Netron 传输](./frontend/netron/transports.md) + [错误处理](./frontend/netron/errors.md) |
| 认证与授权问题 | [认证与 RBAC](./omnitron/auth-rbac.md) |
| 守护进程无法启动 | [守护进程](./omnitron/daemon.md) |
| 测试问题 | [测试](./testing/index.md) |
| 运行缓慢 / CPU 占用过高 | [可观测性](./omnitron/observability.md) |
| 基础设施（Postgres/Redis） | [基础设施](./omnitron/infrastructure.md) |
| 组件渲染异常 | [Prism 组件](./frontend/prism/components.md) |
| 希望贡献修复代码 | [参与贡献](./community/contributing.md) |

## 另请参阅 {#see-also}

- [方案对比](./comparison.md) —— 了解“为什么选择这套技术栈”的背景
- [最佳实践](./omnitron/best-practices.md) —— 能够预防上述大多数问题的开发模式
- [架构设计](./foundations/architecture.md) —— 各层级如何组合协作
