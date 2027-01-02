---
sidebar_position: 4
id: "zh/troubleshooting"
slug: "/zh/docs/troubleshooting"
title: "常见问题与故障排查"
description: "整个技术栈中的常见问题与障碍。"
locale: "zh"
canonicalId: "troubleshooting"
canonicalSha256: "ac0d472ed150c198"
---

# 常见问题与故障排查 {#faq-troubleshooting}

如果遇到 `E401`、包版本缺失、锁文件完整性错误或最短发布时长错误，请先查看[包源诊断](./getting-started/package-registry.md#troubleshooting)。

这里汇总了最常出现的问题和错误。每个模块各自的文档页面都设有“反模式”章节，而本页则收集了跨模块的共性问题。

## 常见问题 {#faq}

### 为什么使用装饰器？ {#why-decorators}

Titan 从 TypeScript 装饰器中读取服务、模块和注入声明。对于已发布的配置，请启用 `experimentalDecorators` 和 `emitDecoratorMetadata`，并在启动引导前导入 `reflect-metadata`。显式令牌（token）用于在运行时标识接口。[快速入门](./getting-started/quickstart.md) · [依赖注入](./titan/di/overview.md)

### 为什么使用自定义 DI 容器（Nexus）？ {#why-a-custom-di-container-nexus}

Nexus 负责在 Titan 内部管理提供者（provider）。令牌用于标识要解析的对象，提供者描述如何构造它，而作用域则控制实例的生命周期。数据库连接池可以在整个应用生命周期内存在，而请求上下文则仅属于单次调用。[提供者声明](./titan/di/providers.md) · [作用域](./titan/di/scopes.md)

### 为什么在线路传输中选择 MessagePack 而不是 JSON？ {#why-messagepack-over-json-for-the-wire}

Netron 的二进制协议使用 MessagePack。当值需要超出普通数字、字符串、对象或数组的表达能力时，通信双方必须就扩展类型达成一致。Titan 为 `Date`、`Map` 和 `BigInt` 等值注册了编解码器。编码后的体积取决于实际传递的消息内容。[传输类型与扩展编码](./titan/netron/serialization.md)

### 为什么采用单个守护进程，而不是为每个应用配备边车（sidecar）？ {#why-one-daemon-not-per-app-sidecars}

每个节点为已注册的应用暴露统一的控制平面。CLI 和 Console 通过 Netron 读取状态并请求生命周期操作。在常驻执行模式下，owner 持有应用进程，guardian 则监管后端。这样在替换后端时可以保留正在运行的应用。[节点架构图解](./omnitron/architecture.md) · [后端替换](./omnitron/backend-handoff.md)

### 为什么采用 Monorepo？ {#why-monorepo}

工作区结构使维护者能够同步修改服务契约、客户端代码及其测试。位于独立仓库中的应用也可以将共享类型发布为单独的包。不过，当客户端和服务端独立部署时，无论采用哪种结构，仍需制定兼容性方案。[工作区布局](./foundations/monorepo.md)

### Titan 是否已可用于生产环境？ {#is-titan-production-ready}

请评估您的应用所依赖的关键路径，并在具有代表性的负载下演练启动、优雅停机、依赖故障、数据迁移以及故障恢复流程。就绪指南列出了各项检查清单，兼容性页面则说明了受支持的运行时。[生产就绪检查](./deployment/production-readiness.md) · [兼容性](./reference/compatibility.md)

### 为什么没有某个（X）模块？ {#why-isnt-there-x-module}

[模块地图](./titan/modules/module-map.mdx)列出了已发布的集成模块及其职责。对于特定于应用的功能，可以将其提供者、依赖项和生命周期声明为一个 Titan 模块。[编写模块](./titan/modules-system/authoring-modules.md)

### 可以使用 Bun 或 Deno 吗？ {#can-i-use-bun-or-deno}

Omnitron 守护进程运行在 Node.js 上。部分库包也会在 Bun 和 Deno 上测试特定的 API。请核对您的应用所导入的包与运行时的兼容组合。[跨运行时覆盖情况](./testing/cross-runtime.md) · [兼容性](./reference/compatibility.md)

### 定价与授权许可是怎样的？ {#how-does-pricing--licensing-work}

公开的 Omnitron 仓库采用 MIT 许可证。该许可证赋予了使用和分发代码的条款授权。托管、域名以及您启用的任何外部服务均需另行付费。[许可证](https://github.com/omnitron-dev/omni/blob/v0.4.47/LICENSE)

### 什么情况下不应该使用这套技术栈？ {#when-should-i-not-use-this-stack}

请按项目实际需求选用相应的包。Lumen 可以将静态站点发布到普通的 Web 托管环境。Xec 可以独立运行单条自动化任务。浏览器可以通过 `netron-browser` 直接调用 Netron，而无需使用 React。只有当您需要为进程和基础设施提供持久化控制平面时，才需要用到进程监管器（supervisor）。[Lumen 使用场景](./lumen/use-cases.md) · [项目启动模板](./omnitron/projects.md#choose-a-project) · [兼容性](./reference/compatibility.md)

## 故障排查 {#troubleshooting}

### "Cannot resolve token X"（无法解析令牌 X） {#cannot-resolve-token-x}

容器无法找到令牌 `X` 的提供者（provider）。可能的原因如下：

| 原因 | 修复方法 |
| ----- | --- |
| 模块未导入 | 将其添加到父模块的 `imports: [...]` 中 |
| 缺少提供者 | 将 `{provide: TOKEN, useClass: ...}` 添加到 `providers: [...]` 中 |
| 循环依赖 | 检查依赖路径，提取共享提供者或引入显式边界 |
| 安装了两个 `@omnitron-dev/titan` 版本 | 运行 `pnpm why @omnitron-dev/titan` —— 应只报告一个已解析的版本 |
| 模块引用错误（例如服务在 `Bar` 中却导入了应用 `Foo`） | 使用 `app.resolve(TOKEN)` 进行内省检查，然后追踪声明位置 |

### "Container class identity mismatch"（容器类身份不匹配） {#container-class-identity-mismatch}

在 Omnitron 的 module-worker 模式下启动应用时，可能会看到此报错：

```
The 'Container' class imported by the app's Titan modules is
not the same physical class as the daemon's 'Container'.
```

原因：应用固定了与守护进程不同版本的 `@omnitron-dev/titan`，**或者**工作区中存在并行的 `node_modules` 导致解析出了不同的版本。

修复方法：先运行 `pnpm dedupe`，再运行 `pnpm why @omnitron-dev/titan` —— 必须只返回一个已解析的版本。如果仍然存在多个版本，请在各个包之间对齐 peer-dependency 版本范围。

### 应用已启动，但首个请求挂起 {#app-boots-but-first-request-hangs}

很可能是某个较重的服务尚未完成初始化。请在 `afterCreate` 中进行预加载（eager-load）：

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

首先确认所使用的监听器类型。Bootstrap 应用使用 esbuild 的导入图（import graph）；基于命令的应用使用文件系统监听器。默认情况下，文件系统监听器会忽略测试文件、依赖项和生成的输出目录，包括 `node_modules`、`dist`、`.turbo`、`coverage` 和 `.next`。

额外的忽略项是**路径段（path segments）**，而不是 glob 表达式：

```typescript
watch: {
  directory: './apps/api',
  ignore: ['generated-assets'],
}
```

不要使用 `**/dist/**`：它不是有效的路径段匹配。请检查日志中的变更路径，移除冗余的监听器，而不是监听 bootstrap 应用外部包生成的输出目录。参见[共享工作区开发](./omnitron/recipes.md#12-dev-hot-reload-with-shared-workspace-deps)。

### 读取 bootstrap 定义时源码工作区包失败 {#source-workspace-package-fails-while-reading-a-bootstrap-definition}

如果导出源码的包导入了仅以 TypeScript 形式存在的同级 `.js` 模块，仅靠普通的 Node 加载是不够的。定义读取器必须使用与应用打包器相同的策略来编译该工作区图。装饰器和参数属性同样需要编译；仅仅更改导入扩展名并不能满足这一契约要求。

使用 `omnitron backend status` 同时检查当前活跃的 owner 和后端状态。后端交接（backend handoff）会保留 owner 已加载的代码。在启动工作负载之前，请对照确切的 owner 运行时验证开发源码路径；任何必需的 owner 替换都必须有具体的暂停与回滚方案作为保障。切勿将 JavaScript 文件复制到源码目录中，也不要在声称已启用后端源码监听的情况下替换固定发行版。

### "Daemon already running"（守护进程已在运行） {#daemon-already-running}

运行 `omnitron backend status` 和 `omnitron status` 以确定正在提供服务的后端、其 owner 以及正在运行的应用。重启后仅凭进程标识符（PID）无法确定所有权。对于中断的运行时更新，请使用 `omnitron runtime update status` 检查已保存的计划；其回执会指明受支持的恢复操作。[守护进程生命周期](./omnitron/daemon.md) · [运行时更新](./omnitron/cli.md#local-runtime-updates)

### 心跳 / 服务发现频繁抖动 {#heartbeat--discovery-flapping}

先定位报告丢失的层级。`omnitron node check` 用于测试已注册节点的连接。使用 Titan Discovery 的应用会在其注册表中维护自己的心跳与 TTL。在修改阈值之前，请先比对实际的心跳间隔、注册表延迟以及配置的 TTL。[Discovery TTL 调优](./titan/modules/discovery.mdx#ttl-tuning-guide)

### 构建失败并提示 "broken anchor" {#build-fails-with-broken-anchor}

Lumen Markdown 链接使用由标题派生的标题锚点 ID。如果你链接到 `#someAnchor`，而标题是 `## Some long heading`，那么实际锚点是 `#some-long-heading`。

修复方法：使链接与自动生成的 slug 保持一致。运行构建时，警告信息会显示解析后的路径。

### React 组件过于频繁地重渲染 {#react-component-re-renders-too-often}

首先使用浏览器的 Network 面板区分 React 渲染和网络请求。Netron React 根据服务、方法和序列化后的参数来派生缓存键。即使是一个包含相同值的新分配数组，仍然可以标识同一个查询。

如果请求重复发出，请检查缓存键、组件重新挂载、`staleTime`、缓存失效和重新拉取（refetch）设置。如果缓存键和请求次数均稳定，请使用 React Profiler 查找发生变化的 state 或父组件渲染。[查询缓存与重新拉取选项](./frontend/netron/caching.md#cache-key)

### 服务端变更后 TypeScript 报错 "Type X is not assignable to type Y" {#typescript-type-x-is-not-assignable-to-type-y-after-server-change}

将调用方的参数和返回类型与新的服务声明进行对比，并根据预期的契约更新使用方及其测试。如果客户端与服务端分开部署，请在强制要求新数据结构之前引入兼容的过渡期。[服务契约](./titan/netron/services.md)

### 中间件中出现 "Maximum call stack exceeded" {#maximum-call-stack-exceeded-in-middleware}

中间件发生了递归调用 —— 通常是中间件调用 `next()` 后再次重入了同一个中间件（忘记设置守卫条件，或无限重试）。

修复方法：限制重试次数，并确保每次调用只执行一次 `next()`。

### 部署后 Web 应用出现 ChunkLoadError {#webapp-shows-chunkloaderror-after-deploy}

用户浏览器中缓存的旧版 HTML 尝试获取上一次构建中已被删除的 JS 分块（chunk）。

修复方法（建议同时采用）：
1. **跨版本保留历史带哈希的分块：** 通过 `omnitron --json fleet publish-assets`（或 `carryPreviousBuildForward` / `publishLocalAssets` —— 参见[不可变静态资源池](./omnitron/releases.md#immutable-static-asset-pools)）将先前构建的资源结转到宿主机的不可变静态资源池中，并对缺失的资源返回带有 `Cache-Control: no-store` 的真实 `404`，而不是回退返回 SPA HTML。
2. **在浏览器端优雅恢复：** 使用 Prism 的 `useUpdateMonitor` / `isChunkLoadError`（或全局 `error` / `unhandledrejection` 监听器），当当前激活的构建包已被新版本取代时，每个会话自动重新加载页面一次。

### 宿主机入口（ingress）卡在 `recoveryPending` 或代际冲突 {#host-ingress-recovery-pending}

中断的 `omnitron infra ingress configure`、`apply`、`restore`、`rollback-takeover` 或 `remove` 操作会留下持久化发布日志，或者其他操作者在你的 apply 运行之前推进了宿主机入口的代际（generation）。

- 首先检查状态：`omnitron --json infra ingress status`（查看 `generation`、`observedGeneration`、`ownerRevisions`、`recoveryPending`）。
- 如果在崩溃或重载失败后 `recoveryPending` 为 true，请在重试任何部署之前，先显式使用 `omnitron --json infra ingress recover` 协调日志状态。
- 遇到代际冲突时，重新读取状态，使用新的 `expectedGeneration` 重新运行 `infra ingress validate`，并仅应用属于你自己的 `(project, stack, app)` owner 清单。参见[宿主机托管的公共入口](./omnitron/infrastructure.md#host-owned-public-ingress)。

### 中断后后端升级或本地网关重载受阻 {#backend-upgrade-recovery}

- 如果候选后端在发布其证书后失败，或在 `unconfirmed` 保持状态下退出，请使用 `omnitron backend installation --recovery` 和 `omnitron backend recover <checkpoint> --certified-candidate --check`（或 `omnitron backend recover --current-state --check`）检查恢复计划，然后仅应用匹配的审核摘要（`--review <digest>`）。参见[后端交接](./omnitron/backend-handoff.md)。
- 如果本地 Docker 重启破坏了网关上游连接，请使用 `omnitron stack reload-gateway <project> <stack> --from <A> --to <B> --revalidate` 进行验证并重载。

### 开发环境启动时 Redis 报错 "ECONNREFUSED" {#redis-econnrefused-on-dev-boot}

基础设施容器尚未启动。可以执行以下任一操作：

- `omnitron up`（自动预配基础设施）。
- `omnitron infra up`（仅启动基础设施）。
- 检查 `omnitron infra status`（别名 `ps`）。

### 数据库迁移被锁定 {#database-migration-locked}

迁移运行器无法获取其迁移锁。请检查正在进行中的部署，并查看同一数据库的迁移状态。在 PostgreSQL 中，`pg_locks` 可用于识别咨询锁（advisory lock）的持有者，而 `pg_stat_activity` 可用于识别其对应的会话。会话级咨询锁会在持有连接结束时释放。`pg_advisory_unlock_all()` 仅作用于调用它的会话。

请等待当前活跃的迁移完成，或使用所属部署的恢复流程。待锁持有者结束后，请先验证迁移历史记录和校验和，再行重试。[Omnitron 迁移](./omnitron/migrations.md) · [PostgreSQL 咨询锁](https://www.postgresql.org/docs/current/explicit-locking.html#ADVISORY-LOCKS)

### "Health probe times out"（健康探针超时） {#health-probe-times-out}

健康检查端点的响应时间超过了 `health.timeout`（默认 5 秒）。

原因：
- 探针执行了真实的数据库查询 —— 应该使用缓存的健康摘要。
- 某个检查指示器（indicator）挂起 —— 运行 `omnitron health-check <app>` 查看每个探针的详细报告并找出耗时过长的指示器。

修复方法：预缓存健康检查结果；为每个指示器设置独立的超时时间。

### 刚登录却提示 "JWT expired" {#jwt-expired-but-i-just-signed-in}

对照签发服务检查验证器的系统时间，并将令牌的过期时间（expiry）和生效时间（start-of-validity）声明与配置的时钟偏差容忍度进行比较。将令牌保留在应用受信任的工具中处理。请先修正时钟漂移，然后检查访问令牌的有效期与刷新处理逻辑。[令牌签发与轮换](./auth/token-issuance.md)

### CLI 命令没有任何输出 {#cli-command-returns-nothing}

使用 `--json` 查看原始输出。当没有内容可显示时，大多数命令会抑制输出。

```bash
omnitron --json status
```

### Pull Request 在无关测试上导致 CI 失败 {#pull-request-fails-ci-on-unrelated-test}

检查测试之间是否存在共享状态。常见原因包括：
- 未恢复 `vi.useFakeTimers()` —— 泄漏到了下一个测试中。
- 单例 mock 状态未清理 —— 在 `beforeEach` 中调用 `vi.clearAllMocks()`。
- 非回滚测试遗留的数据库行。
- 向 `tmp/` 目录之外写入了文件系统文件。

单独运行失败的测试：`vitest run path/to/file.test.ts -t 'test name'`。

## 延伸阅读 {#where-to-look-next}

如果以上问题未能帮到你：

| 现象 | 页面 |
| ------- | ---- |
| 模块特定问题 | 对应模块页面的 → “反模式（Anti-patterns）” 章节 |
| RPC / 传输协议问题 | [Netron 传输](./frontend/netron/transports.md) + [错误处理](./frontend/netron/errors.md) |
| 鉴权与权限问题 | [Auth 与 RBAC](./omnitron/auth-rbac.md) |
| 守护进程无法启动 | [守护进程](./omnitron/daemon.md) |
| 测试问题 | [测试](./testing/index.md) |
| 性能缓慢 / CPU 占用过高 | [可观测性](./omnitron/observability.md) |
| 基础设施（Postgres/Redis） | [基础设施](./omnitron/infrastructure.md) |
| 组件渲染异常 | [Prism 组件](./frontend/prism/components.md) |
| 希望贡献修复代码 | [贡献指南](./community/contributing.md) |

## 另请参阅 {#see-also}

- [方案对比](./comparison.md) —— 了解“为什么选择这一技术栈”的背景
- [最佳实践](./omnitron/best-practices.md) —— 可预防上述大多数问题的模式
- [架构](./foundations/architecture.md) —— 各层级如何组合协作
