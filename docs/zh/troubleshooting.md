---
sidebar_position: 4
id: "zh/troubleshooting"
slug: "/zh/docs/troubleshooting"
title: "常见问题与故障排除"
description: "整个技术栈中的常见问题与障碍。"
locale: "zh"
canonicalId: "troubleshooting"
canonicalSha256: "98c6f2d1c2c82be0"
---

# 常见问题与故障排除 {#faq-troubleshooting}

如果遇到 `E401`、包版本缺失、lockfile 完整性校验失败或最低发布时长错误，请先查看[包仓库诊断](./getting-started/package-registry.md#troubleshooting)。

这里汇总了最常遇到的问题和错误。各模块页面都设有“反模式”章节，而本页专门收集跨模块的常见问题。

## 常见问题 {#faq}

### 为什么使用装饰器？ {#why-decorators}

Titan 从 TypeScript 装饰器中读取服务、模块和注入声明。对于已发布的配置，请启用 `experimentalDecorators` 和 `emitDecoratorMetadata`，并在启动应用之前导入 `reflect-metadata`。显式令牌用于在运行时标识接口。[快速入门](./getting-started/quickstart.md) · [依赖注入](./titan/di/overview.md)

### 为什么使用自定义 DI 容器（Nexus）？ {#why-a-custom-di-container-nexus}

Nexus 负责在 Titan 内部管理提供者。令牌（token）标识要解析的内容，提供者（provider）描述如何构造它，作用域（scope）则控制实例的生命周期长度。数据库连接池可以在整个应用生命周期内存活，而请求上下文则仅属于单次调用。[提供者声明](./titan/di/providers.md) · [作用域](./titan/di/scopes.md)

### 为什么在线路传输中选择 MessagePack 而不是 JSON？ {#why-messagepack-over-json-for-the-wire}

Netron 的二进制协议采用 MessagePack。当值超出普通数字、字符串、对象或数组的范围时，通信双方必须对扩展类型达成一致。Titan 为 `Date`、`Map` 和 `BigInt` 等值注册了编解码器。编码后的体积取决于实际消息内容。[传输类型与扩展编码](./titan/netron/serialization.md)

### 为什么采用单个守护进程，而不是为每个应用配备 sidecar？ {#why-one-daemon-not-per-app-sidecars}

每个节点为已注册的应用暴露一个统一的控制平面。CLI 和 Console 通过 Netron 读取状态并请求生命周期操作。在常驻执行（resident execution）模式下，执行所有者（owner）持有应用进程，而守护者（guardian）监控后端。这使得在替换后端时能够保留正在运行的应用。[节点架构图解](./omnitron/architecture.md) · [后端替换](./omnitron/backend-handoff.md)

### 为什么使用 Monorepo？ {#why-monorepo}

工作区允许维护者同时修改服务契约、客户端及其测试。位于独立仓库中的应用可以将共享类型发布为一个包。当客户端与服务端独立部署时，无论采用哪种仓库结构，都需要制定兼容性方案。[工作区布局](./foundations/monorepo.md)

### Titan 是否已具备生产就绪能力？ {#is-titan-production-ready}

请评估你的应用所依赖的各条路径。在具有代表性的负载下，演练启动、优雅停机、依赖故障、迁移和恢复流程。就绪指南列出了检查项，兼容性页面则说明了受支持的运行时。[生产就绪](./deployment/production-readiness.md) · [兼容性](./reference/compatibility.md)

### 为什么没有某个特定模块？ {#why-isnt-there-x-module}

[模块地图](./titan/modules/module-map.mdx)列出了已发布的集成及其职责。对于特定于应用的功能，可以将其提供者、依赖项和生命周期声明为一个 Titan 模块。[编写模块](./titan/modules-system/authoring-modules.md)

### 可以使用 Bun 或 Deno 吗？ {#can-i-use-bun-or-deno}

Omnitron 守护进程运行在 Node.js 上。部分库包也会在 Bun 和 Deno 上测试指定 API。请核对你的应用所导入的包与运行时的组合支持情况。[跨运行时覆盖率](./testing/cross-runtime.md) · [兼容性](./reference/compatibility.md)

### 定价与许可证机制是怎样的？ {#how-does-pricing--licensing-work}

公开的 Omnitron 仓库采用 MIT 许可证。该许可证规定了使用和分发代码的条款。托管、域名以及你启用的任何外部服务均需另行付费。[许可证](https://github.com/omnitron-dev/omni/blob/v0.4.48/LICENSE)

### 什么时候不应该使用这套技术栈？ {#when-should-i-not-use-this-stack}

请根据项目需求选择合适的包。Lumen 可以将静态站点发布到普通的 Web 托管服务。Xec 可以独立运行单一自动化任务。浏览器无需 React 即可通过 `netron-browser` 调用 Netron。当你需要一个面向进程与基础设施的持久化控制平面时，才需要引入监管进程（supervisor）。[Lumen 使用场景](./lumen/use-cases.md) · [项目启动模板](./omnitron/projects.md#choose-a-project) · [兼容性](./reference/compatibility.md)

## 故障排查 {#troubleshooting}

### "Cannot resolve token X"（无法解析 token X） {#cannot-resolve-token-x}

容器未能找到 token `X` 对应的提供者（provider）。原因如下：

| 原因 | 解决方法 |
| ----- | --- |
| 模块未导入 | 将其添加到父模块的 `imports: [...]` 中 |
| 缺少提供者 | 将 `{provide: TOKEN, useClass: ...}` 添加到 `providers: [...]` 中 |
| 循环依赖 | 检查依赖路径，提取共享提供者或引入显式边界 |
| 安装了两个 `@omnitron-dev/titan` 版本 | 运行 `pnpm why @omnitron-dev/titan` —— 应只报告一个已解析的版本 |
| 模块引用错误（例如服务在 `Bar` 中，却导入了应用 `Foo`） | 使用 `app.resolve(TOKEN)` 进行内省，然后追踪声明位置 |

### "Container class identity mismatch"（容器类标识不匹配） {#container-class-identity-mismatch}

在 Omnitron 的 module-worker 模式下启动应用时，可能会看到以下报错：

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

原因：应用固定了与守护进程不同版本的 `@omnitron-dev/titan`，**或者**工作区中存在多个并行的 `node_modules` 导致解析结果不一致。

解决方法：先运行 `pnpm dedupe`，再运行 `pnpm why @omnitron-dev/titan` —— 必须只返回一个已解析的版本。如果不是，请在各包之间对齐 peer-dependency 版本范围。

### 应用能够启动，但首个请求挂起 {#app-boots-but-first-request-hangs}

很可能是某个重型服务尚未初始化。请在 `afterCreate` 中预加载（eager-load）：

```typescript
hooks: {
  afterCreate: async (app) => {
    await app.container.resolveAsync(HEAVY_SERVICE_TOKEN);
    // ... auth wiring ...
  },
}
```

参阅[最佳实践 / 预加载重型服务](./omnitron/best-practices.md#eager-loading-heavy-services)。

### 开发模式下文件监听器频繁触发 {#watcher-fires-constantly-in-dev}

首先确认所使用的监听器类型。Bootstrap 应用使用 esbuild 的导入图（import graph）；基于命令（command-based）的应用使用文件系统监听器。默认情况下，文件系统监听器会忽略测试文件、依赖项以及生成的输出目录，包括 `node_modules`、`dist`、`.turbo`、`coverage` 和 `.next`。

额外的忽略项是**路径段（path segments）**，而不是 glob 表达式：

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

不要使用 `**/dist/**`：它不是有效的路径段匹配。请检查日志中发生变更的路径，移除多余的监听器，而不要去监听 bootstrap 应用外部包生成的输出目录。参阅[共享工作区开发](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps)。

### 读取 bootstrap 定义时源码工作区包失败 {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

如果导出源码的包导入了仅以 TypeScript 形式存在的同级 `.js` 模块，普通的 Node 加载方式是不够的。定义读取器必须使用与应用打包器（bundler）相同的策略来编译该工作区依赖图。装饰器和参数属性同样需要编译；仅仅修改导入扩展名无法满足这一契约。

请使用 `omnitron backend status` 同时检查当前活跃的 owner 以及 backend。backend 交接（handoff）会保留 owner 已加载的代码。在启动工作负载之前，请对照确切的 owner 运行时验证开发源码路径；任何必要的 owner 替换都应置于具体的暂停和回滚计划保护之下。切勿将 JavaScript 文件复制到源码目录中，也不要在声称已开启 backend 源码监听的情况下替换成固定发行版。

### "Daemon already running"（守护进程已在运行） {#daemon-already-running}

运行 `omnitron backend status` 和 `omnitron status`，以确认正在提供服务的 backend、其 owner 以及运行中的应用。重启之后，仅凭进程标识符（PID）无法确定归属关系。对于中断的运行时更新，请使用 `omnitron runtime update status` 检查已保存的计划；其回执会指出受支持的恢复操作。[守护进程生命周期](./omnitron/daemon.md) · [运行时更新](./omnitron/cli.md#local-runtime-updates)

### 心跳 / 服务发现频繁抖动 {#heartbeat--discovery-flapping}

确认报告丢失连接的层级。`omnitron node check` 用于测试已注册节点的连接。使用 Titan Discovery 的应用会在其注册表中维护自己的心跳与 TTL。在调整阈值之前，请先对比实际心跳间隔、注册表延迟以及配置的 TTL。[Discovery TTL 调优](./titan/modules/discovery.mdx#ttl-tuning-guide)

### 构建失败并提示 "broken anchor" {#build-fails-with-broken-anchor}

Lumen Markdown 链接使用根据标题生成的锚点 ID。如果链接指向 `#someAnchor`，而对应标题为 `## Some long heading`，那么实际锚点应为 `#some-long-heading`。

解决方法：与自动生成的 slug 保持一致。重新运行构建；警告信息会显示解析后的路径。

### React 组件重渲染过于频繁 {#react-component-re-renders-too-often}

首先使用浏览器的 Network 面板区分 React 渲染与网络请求。Netron React 根据服务、方法和序列化后的参数派生缓存键（cache key）。包含相同值的新分配数组仍然可以标识同一个查询。

如果请求重复发送，请检查缓存键、组件重新挂载、`staleTime`、缓存失效（invalidation）以及重新获取（refetch）设置。如果缓存键和请求次数都保持稳定，请使用 React Profiler 查找发生变化的 state 或父组件渲染。[查询缓存与重新获取选项](./frontend/netron/caching.md#cache-key)

### 服务端变更后 TypeScript 报错 "Type X is not assignable to type Y" {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

将调用方的参数和返回类型与新的服务声明进行对比。根据预期的契约更新使用方及其测试。如果客户端和服务端分开部署，请在强制要求新结构之前先引入兼容过渡期。[服务契约](./titan/netron/services.md)

### 中间件中出现 "Maximum call stack exceeded" {#maximum-call-stack-exceeded-in-middleware}

中间件递归调用 —— 通常是因为中间件调用了 `next()` 后再次进入同一个中间件（忘记设置守卫条件，或发生无限重试）。

解决方法：限制重试次数，确保每次调用仅执行一次 `next()`。

### 部署后 Web 应用出现 ChunkLoadError {#webapp-shows-chunkloaderror-after-deploy}

用户浏览器中缓存的旧版 HTML 尝试请求上一次构建中已被删除的 JS chunk。

解决方法（两者结合使用）：
1. **跨发布版本保留先前的带哈希 chunk：** 通过 `omnitron --json fleet publish-assets`（或 `carryPreviousBuildForward` / `publishLocalAssets` —— 参阅[不可变静态资源池](./omnitron/releases.md#immutable-static-asset-pools)）将先前构建的资源结转到宿主机的不可变静态资源池中，并且对缺失的资源返回带有 `Cache-Control: no-store` 的真实 `404`，而不是回退到 SPA HTML。
2. **在浏览器端优雅恢复：** 使用 Prism 的 `useUpdateMonitor` / `isChunkLoadError`（或全局 `error`/`unhandledrejection` 监听器），在当前 bundle 已被新版本取代时，每次会话重新加载页面一次。

### 宿主机入口卡在 `recoveryPending` 或发生 generation 冲突 {#host-ingress-recovery-pending}

中断的 `omnitron infra ingress configure`、`apply`、`restore`、`rollback-takeover` 或 `remove` 会留下持久化的发布日志，或者在你的 apply 运行之前已有其他操作员推进了宿主机入口的 generation。

- 首先检查状态：`omnitron --json infra ingress status`（查看 `generation`、`observedGeneration`、`ownerRevisions`、`recoveryPending`）。
- 如果在崩溃或重载失败后 `recoveryPending` 为 true，请先显式运行 `omnitron --json infra ingress recover` 协调日志，然后再重试任何部署。
- 遇到 generation 冲突时，重新读取状态，使用新的 `expectedGeneration` 重新运行 `infra ingress validate`，并仅应用属于你自己的 `(project, stack, app)` owner 清单。参阅[宿主机托管的公共入口](./omnitron/infrastructure.md#host-owned-public-ingress)。

### 中断后 backend 升级或本地网关重载受阻 {#backend-upgrade-recovery}

- 如果候选 backend 在发布其证书后失败，或在 `unconfirmed` 挂起状态下退出，请使用 `omnitron backend installation --recovery` 和 `omnitron backend recover <checkpoint> --certified-candidate --check`（或 `omnitron backend recover --current-state --check`）检查恢复计划，然后仅应用匹配的审核摘要（`--review <digest>`）。参阅[Backend 交接](./omnitron/backend-handoff.md)。
- 如果本地 Docker 重启在未变更的检出目录上破坏了网关上游连接，请使用 `omnitron stack revalidate <project> <stack> --checkout-restart` 预览恢复方案，并应用匹配的审核摘要（`--review <sha256>`）。如果同时在两个不同的完整 Git SHA 之间应用了 `lua/*.lua` 变更，请使用 `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate` 进行预览，并使用 `--review <sha256>` 应用。

### 开发启动时 Redis 报错 "ECONNREFUSED" {#redis-econnrefused-on-dev-boot}

基础设施容器尚未启动。可以执行以下任一操作：

- `omnitron up`（自动预配基础设施）。
- `omnitron infra up`（仅启动基础设施）。
- 运行 `omnitron infra status`（别名为 `ps`）检查状态。

### 数据库迁移被锁定 {#database-migration-locked}

运行器无法获取其迁移锁。请检查正在进行的部署，并查看同一数据库的迁移状态。在 PostgreSQL 中，`pg_locks` 可用于识别咨询锁（advisory lock）的持有者，`pg_stat_activity` 可用于识别其对应会话。会话级咨询锁会在持有该锁的连接结束时释放。`pg_advisory_unlock_all()` 仅影响调用它的当前会话。

请等待活跃迁移完成，或使用所属部署的恢复流程。锁持有者完成后，在重试之前请核实迁移历史记录与校验和。[Omnitron 迁移](./omnitron/migrations.md) · [PostgreSQL 咨询锁](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out"（健康探针超时） {#health-probe-times-out}

健康检查端点的响应时间超过了 `health.timeout`（默认为 5 秒）。

原因：
- 探针执行了真实的数据库查询 —— 应改用缓存的健康摘要。
- 某个指标挂起 —— 运行 `omnitron health-check <app>` 获取按探针划分的详细报告并找出响应缓慢的指标。

解决方法：预缓存健康检查结果；为各个指标单独设置超时时间。

### 刚登录就报错 "JWT expired" {#jwt-expired-but-i-just-signed-in}

对照签发服务检查验证器的系统时间，并将令牌的过期时间（expiry）和生效时间（start-of-validity）声明与配置的时钟偏移容差进行比对。请将令牌保留在应用受信任的工具范围内。先修正时钟漂移，然后再检查访问令牌的生命周期和刷新处理逻辑。[令牌签发与轮换](./auth/token-issuance.md)

### CLI 命令没有返回任何内容 {#cli-command-returns-nothing}

使用 `--json` 查看原始输出。如果没有可显示的内容，大多数命令都会静默抑制输出。

```bash
omnitron --json status
```

### Pull Request 在无关测试上导致 CI 失败 {#pull-request-fails-ci-on-unrelated-test}

检查测试之间是否存在共享状态。常见原因包括：
- 未恢复 `vi.useFakeTimers()` —— 泄漏到了下一个测试。
- 单例 mock 状态 —— 在 `beforeEach` 中调用 `vi.clearAllMocks()`。
- 未回滚的测试遗留了数据库行。
- 向 `tmp/` 目录之外写入了文件系统文件。

单独运行失败的测试：`vitest run path/to/file.test.ts -t 'test name'`。

## 下一步去哪里查找 {#where-to-look-next}

如果以上问题没有帮到你：

| 现象 | 页面 |
| ------- | ---- |
| 特定模块问题 | 对应模块的页面 → “反模式（Anti-patterns）”小节 |
| RPC / 传输协议问题 | [Netron 传输](./frontend/netron/transports.md) + [错误](./frontend/netron/errors.md) |
| 鉴权问题 | [鉴权与 RBAC](./omnitron/auth-rbac.md) |
| 守护进程无法启动 | [守护进程](./omnitron/daemon.md) |
| 测试问题 | [测试](./testing/index.md) |
| 响应缓慢 / CPU 占用过高 | [可观测性](./omnitron/observability.md) |
| 基础设施（Postgres/Redis） | [基础设施](./omnitron/infrastructure.md) |
| 组件渲染异常 | [Prism 组件](./frontend/prism/components.md) |
| 希望贡献修复代码 | [参与贡献](./community/contributing.md) |

## 另请参阅 {#see-also}

- [方案对比](./comparison.md) —— 了解“为什么选择这套技术栈”的背景信息
- [最佳实践](./omnitron/best-practices.md) —— 能够预防上述大多数问题的实践模式
- [架构](./foundations/architecture.md) —— 各层是如何组合在一起的
