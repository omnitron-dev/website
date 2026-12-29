---
sidebar_position: 3
id: "zh/community/changelog"
slug: "/zh/docs/community/changelog"
title: "发行说明"
description: "Omnitron 各版本的发布内容、对应源码位置以及升级规划指南。"
locale: "zh"
canonicalId: "community/changelog"
canonicalSha256: "43248f587d4349f1"
---

# 发行说明 {#release-notes}

[API 索引](../reference/api-index.mdx) 涵盖了 [Omnitron 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43) 中的 35 个包。
本页面重点介绍影响环境配置、应用代码和运维操作的变更。
如需查看所有版本的完整记录，请参阅[完整变更日志](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md)。

## 0.4.43 发布内容 {#where-to-find-release-notes}

| 领域 | 关注要点 |
| --- | --- |
| 加固 Docker JSON-RPC 健康检查与探测凭据 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) 新增可选的 `boundedProbe`、`requireResult`、`probeNetrcFile` 和 `probeNetrcAuth`（`'basic' \| 'digest'`）配置，并配套提供 [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest)。[`IStackInfraStatus`](../omnitron/infrastructure.md#container-state) 会报告筛选至当前容器实例周期的 `startedAt` 和 `healthCheck`（`{ completedAt, exitCode }`）。 |
| 限定发布门禁超时、并行化 SDK 保留与追踪注册表基线 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy) 为每个门禁设置截止时间（`1..1440` 分钟，默认 `120` 分钟），绑定至 Git 提交并在每次门禁执行前重新校验。SDK 保留机制支持并行复制与哈希校验，并每 2 秒输出一次进度；[`sdk status --stack`](../omnitron/cli.md#development-sdk) 用于校验已接收的 `local-sync` 更新链（`registrySdk`）；[后端交接](../omnitron/backend-handoff.md#replace-the-backend)则会同时校验候选制品、回滚制品以及 guardian 的 `prepareBinding` 检查点。 |
| 组合 Lumen MCP 工具并取消过时的高亮与扫描 | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access) 将 Lumen 的工具和资源挂载到应用自有的 `McpServer` 上，支持单个工具 128 个元素的上限以及冲突时的原子回滚。[`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) 接受 `{ signal }` 参数，`CodeBlock` 会中止被取代的高亮任务并折叠未应用样式的尾部，`DocumentCode` 支持增量刷新，[`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) 会在分页边界中止已取消的 SQL 扫描。 |
| 强化 Titan 缓存、健康检查、数据库、调度器与事件保障 | [`HealthService`](../titan/modules/health.mdx#ttl-caching) 按代次合并并发缓存检查，并隔离已放弃的 DB/Redis 驱动探测。[`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) 对嵌套及外部事务进行隔离防护，并将 PostgreSQL 提交阶段重试限定为直接的 `40001`/`40P01` 错误。[`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) 新增 `context.preventRetry()`、`observerTimeout` 和 `maxPendingObservers`。[`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) 新增 `getL2TagStats()`、达到 50,000 个标签对时的仅 L1 溢出写入、`IL2CacheAdapter.expiresAt`、带绝对截止时间的串行回写以及装饰器隔离防护。[`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) 会在 `before` 拦截器执行后对已确认监听器进行快照，并校验 `@omnitron-dev/eventemitter` 版本是否匹配。 |
| 隔离浏览器敏感读取并加固 Netron 传输层 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)（以及 `@omnitron-dev/prism/netron` 中的 `useNetronSensitiveQuery`）会在 `pagehide`、标签页隐藏或可选的窗口失焦时同步清除私密数据，且不参与 SSR 注水（dehydration）。默认 [`RetryManager`](../frontend/netron/errors.md#retry-classification) 现在要求 HTTP `429` 重试必须声明 `idempotent: true`，HTTP 鉴权重试要求具备 `preRpc401` 或 `idempotent: true`，[`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) 会强制执行 `Retry-After` 下限，且 [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) 仅按需懒加载已配置的传输实现。 |
| 精简 Prism 路由打包体积并改进无障碍访问 | Prism 新增九个定向子路径导出，包括固定从左到右（LTR）的 [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider)、服务端中立的 [`/update-monitor`](../frontend/prism/components.md#update-notices) 与 [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components)、[`/components/markdown-view`](../frontend/prism/components.md#contentrenderer)、[`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer)、[`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) 以及 [`/components/emoji`](../frontend/prism/components.md#content)；新增 [`ComparisonScale`](../frontend/prism/components.md#table) 和 [`iconFocusRingProps`](../frontend/prism/theme.md#mixins)；并按需懒加载 MapLibre、PMTiles 及 `DateRangePicker` 字段。 |

## 0.4.42 发布内容 {#release-0-4-42}

- Lumen 会在共享组件初始化其缓存之前应用服务端渲染的样式。交互式示例仍按需加载。
- Netron React 与 Prism 可在显式的访问作用域内共享并发读取。Titan 会上报准入计数器并观测重试窗口。
- 管理员可在 CLI 或 Console 中分别重置指标与运维日志。[`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- 冷启动后无需启动应用即可审查本地网关变更。[`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 发布内容 {#release-0-4-41}

| 任务 | 关注要点 |
| --- | --- |
| 使用独立数据所有者演练增量式 PostgreSQL 迁移 | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 和 `OmnitronProject`（`planPreservedMigration`、`preservedMigrationEnrollment`、`reviewPreservedMigration`、`applyPreservedMigration`、`preservedMigrationStatus`、`receivePreservedMigration`）基于专用的 PostgreSQL 数据所有者（`OmnitronPreservedDataOwner`）对现行版本、候选版本和兼容回退版本进行校验，具备写入隔离防护、按月分区检查以及持久化恢复回执。[`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 用于暂存同 SDK 处理程序的回退，`reviewRegistryCliRelease` 用于校验历史注册表迁移程序。 |
| 在已提交的迁移之间执行在线 PostgreSQL 任务 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) 新增 `afterMigration` 和 `afterMigrationPrefix` 回调，共享同一个会话咨询锁（session advisory lock）、借用的 `MigrationSqlClient`、借用的 Kysely `db` 及 `advisoryLockKey`；`HardenedMigrationRunner.upTo(target)` 用于应用包含目标在内的迁移前缀。 |
| 实时文档协作与结构化审阅工作流 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) 通过 14 个迁移（`lumen_001`–`lumen_014`）将 `LumenService` 扩展至 38 个 RPC 方法：支持带可恢复游标的范围编辑、修订历史与还原、锚定讨论与提及、修订建议、条件审阅路由/阶段/法定人数/提醒/升级/重新均衡、审阅概览与分析流、个人收件箱已读回执以及多实例 Redis 选区同步（`createRedisLiveEditBus`）。[Prism 研究工作区](../frontend/prism/research.md)新增 `CollaborativeResearchEditor`、`ResearchArticle`、`ResearchComparison`、`ResearchRouteBuilder`、`ResearchReviewDashboard`、`ResearchReviewInsights`、`ResearchNotificationCenter`、`ResearchInbox`、可视化 TipTap 公式/表格以及 `useKnowledgeNavigation`。 |
| 将 DOM 选区映射至 Markdown 源码并追踪数学证明替代方案 | `@omnitron-dev/lumen-ast` 新增 `projectTextRange`，用于精确的 UTF-16 源码到文本映射（[内容编写](../lumen/authoring.md#programmatic-ast-and-ui)）；`@omnitron-dev/lumen` 新增 `CorpusGraph` 数学出版物及多证明支持重算（[Lumen 概览](../lumen/overview.md#mathematical-publications)）。 |
| 在访问权限撤销时清除过期缓存 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) 会在最终收到 401/403 响应时清除常规查询和无限查询条目以及 `keepPreviousData`，并在调用 `setError` 时取消待处理的读取；`@omnitron-dev/netron-browser/middleware`（及 `@omnitron-dev/prism/netron`）随 `isAuthError` 一并导出 `errorStatus`。 |
| 在 [Console](../omnitron/console.md) 中分诊告警、流程、容器、链路追踪与仪表盘 | 统一的告警与流程通知收件箱（`OmnitronAlerts.markNotificationsRead`、`OmnitronFlows.markNotificationsRead`、`daemon.inbox_changed`、Prism `NotificationCenter` 与 `ReviewDialog`）、告警规则上的乐观修订版本守卫（`expectedRevision`）、容器操作的 `expectedContainerId` 绑定、日志到链路追踪的跳转导航、项目与流水线搜索、过期就绪状态失效处理以及键盘仪表盘编辑。 |

## 0.4.40 发布内容 {#release-0-4-40}

| 任务 | 关注要点 |
| --- | --- |
| 在 [Console](../omnitron/console.md#backups) 中查看备份与工作区作用域 | 侧边栏与命令面板将控制器和项目任务分组为五个部分。新增的**备份（Backups）**页面（`/backups`）展示备份覆盖情况、可搜索的归档记录以及操作回执。编辑节点的 SSH 目标会清除先前的凭据并要求显式重新选择。 |
| 重载本地网关 Lua 模块 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) 会对照线上挂载文件审查两个 Git 提交之间单个 `lua/*.lua` 文件的变更，并在保留容器的同时校验替换后的 OpenResty 工作进程。 |
| 恢复被拒绝的直传网关上传 | 接收方以已注册服务账号的身份写入传入的归档文件（权限 `0600`），并在发布前校验文件身份。[网关暂存](../omnitron/releases.md#prepare-gateway)支持在被拒绝后进行一次经审查的仅静态资源重试。 |
| 恢复中断的后端交接 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) 以只读方式检查中断的激活流程。托管的 macOS 用户安装会校验已卸载的托管服务（unloaded supervision），并在还原的源进程退出后支持 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)。 |
| 限定 [Titan](../titan/application/shutdown.md#appstop-options) 中的优雅关闭超时 | 直接调用 `app.stop({ timeout })` 时，排空（drain）、生命周期钩子、关闭任务、资源释放、Netron 停止以及清理处理程序将共享同一个单调递增截止时间。 |
| 保持 UI 中的焦点与滚动行为可预期 | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) 在桌面端接管布局时会关闭抽屉并释放焦点陷阱和滚动锁定。[知识图谱（Knowledge graph）](../frontend/prism/components.md#knowledgegraph)使用其标题为展开后的对话框添加标签，并在关闭时将焦点返回到“展开”按钮。[Lumen 标签页](../lumen/architecture.md#static-html-and-selective-react-activation)在水合期间保持聚焦面板处于激活状态，并在指针按压期间推迟面板折叠。 |

## 0.4.39 版本新增内容 {#release-0-4-39}

| 任务 | 检查事项 |
| --- | --- |
| 提交 [Titan 事件批次](../titan/modules/events.mdx#transactions) | 提交操作现在会等待每条确认回执，并在失败时停止。每个批次仅限使用一次，并需对先前的副作用进行核对补偿。 |
| 保留未保存的工作内容 | [Prism 更新通知](../frontend/prism/components.md#update-notices)将新构建与资源加载失败区分开来。[Console](../omnitron/console.md#publishing-console-updates) 提供在保留编辑器的同时重新加载页面的选项。 |
| 诊断重启问题 | 查看就绪状态时请使用[启动代次](../omnitron/console.md#which-launch)。日志历史可以跨重启保留。访问被拒绝时会清除受影响的快照。 |
| 优化首次绘制 | [Lumen 布局](../lumen/this-site.md#client-asset-url)可以预加载带指纹的字体并共享相同的 CSS URL。Prism 会在激活前将当前活动页面定位到侧边栏中。 |
| 审核较新的分支 | 为单次更新[固定两个源码修订版本](../omnitron/releases.md#published-source)。已注册的检出目录保持不变。 |
| 验证早期基础设施凭据 | [挂载检查](../omnitron/backend-handoff.md#historical-mounts)可以使用相同的 Docker 观测数据验证完整的历史回执。原生交付同时为归档校验和解压分配预算。 |

## 0.4.38 版本新增内容 {#release-0-4-38}

| 任务 | 变更内容 |
| --- | --- |
| 安装包 | 工作站和 CI 可以[无需登录直接下载包](../getting-started/package-registry.md)。发布仍需通过托管发布器进行。 |
| 确认本地事件投递 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) 允许生产者在将发件箱条目标记为已投递之前等待直接监听器完成处理。消费者仍需处理重复消息。 |
| 更新网关 | 经过审核的[网关变更](../omnitron/releases.md#prepare-gateway)可以在兼容主机上暂存一个现有的 OpenResty Lua 模块。审核范围涵盖运行中的工作进程、两棵目录树以及回退发布版本。 |
| 评估失败的启动 | 保留的部署路径会检查最新的 HTTP 探测结果。多次看到相同的缓存失败结果不足以授权回滚。 |
| 恢复发布 | 如果仅缺失 GitHub Release，请在修复前先[验证原始发布工作区](./contributing.md#browser-approval-for-a-package-batch)。 |

## 按任务分类的近期变更 {#recent-changes}

- **0.4.37** 将基础设施保留设为 Xec 技术栈更新的默认行为。现有的直连网关可以在切换前暂存新的静态资源。请先查看[发布准入](../omnitron/releases.md)。
- **0.4.35–0.4.36** 新增了经过审核的注册表 SDK 过渡机制，以及在应用程序持续运行期间准备回滚快照的能力。
- **0.4.32** 在 Lumen 中新增了支持键盘访问的源码复制功能。Netron React 为已挂载的视图新增了查询移除和缓存清理功能。

## 0.4.17 版本新增内容 {#release-0-4-17}

| 领域 | 对您的影响 |
| --- | --- |
| 访问恢复 | 安装所有者可以注册通行密钥（passkey）并离线保存一次性恢复码。随后，已配对的应用程序可以替换所有者密码并吊销先前的会话。[所有者恢复](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 项目 SDK | 发布版本可以要求使用随应用程序一起提交的 SDK 归档。本地开发完成后，可使用 `omnitron sdk vendored` 恢复该分发包，并使用 `omnitron sdk status` 验证已安装的文件。[SDK 选择](../omnitron/releases.md) |
| 对象存储 | S3 复制操作会保留包含 Unicode 字符、空格和字面百分号转义符的对象键。[存储操作](../titan/modules/storage.md#operations) |

## 0.4.16 版本新增内容 {#release-0-4-16}

| 领域 | 对您的影响 |
| --- | --- |
| 远程部署 | 当连接中断时，控制器可以利用接收节点的启动结果和已校验文件进行重试。部分启动时会报告已经上线的应用程序。[部署恢复](../omnitron/releases.md) |
| 文档 | Lumen 在 HTML、Markdown 和 PDF 输出中均能保留表头和列对齐方式。代码注释在明暗两种主题下都保持清晰可读。面包屑导航从首个渲染页面起即遵循当前活动主题。[Lumen](../lumen/architecture.md) |
| React 应用 | 当 Provider 列表重建时，Prism 会保留子组件状态。Netron 按客户端隔离默认内存会话，并在其 React 客户端和身份验证提供程序中遵循显式指定的浏览器存储。[面向 React 的 Netron](../frontend/netron/multi-backend.md) |
| 通知 | 在启动期间关闭 Rotif 会释放正在等待的发布者。多进程订阅会保留完整的频道匹配模式。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 版本新增内容 {#release-0-4-15}

| 如果您想要… | 从这里开始 |
| --- | --- |
| 在一个项目中与多个智能体协作 | 创建一个协作室，选择负责人并连接本地适配器。成员可以共享笔记并认领任务。[Agent Studio](../omnitron/studio.md#team-room) |
| 自动化某项操作 | 绘制工作流，预览示例事件，并在激活前审核其下一修订版本。另一个已注册的控制器可以接收未激活的草稿以进行独立审核。[事件流](../omnitron/flows.md) |
| 查找节点触发存储告警的原因 | 在 Console 中检查上报该告警的 Linux 节点的 RAID 和 NVMe 观测数据。[主机存储健康状态](../omnitron/diagnostics.md#host-storage-health) |
| 构建文档站点 | Lumen 在并行渲染期间会在页面之间让出执行权，并且无需加载渲染器即可提供已发布的代次内容。[渲染大型语料库](../lumen/architecture.md#rendering-a-large-corpus) |

该版本还涵盖了控制器更新、发布保留、Netron React 和 Prism 等内容。如需查看完整列表及更早版本的发布说明，请阅读[仓库变更日志](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md)。

## 将已安装版本与源码对应 {#versioning-policy}

1. 使用 `npm ls @omnitron-dev/titan` 检查已安装的包，或将其替换为您的应用程序所使用的包。
2. 打开对应的 Git 标签。其清单文件声明了受支持的运行时环境及对等依赖（peer dependency）版本范围。
3. 对于标记为 **main** 的变更，请在依赖它们之前先检查指定的提交。**设计提案**表示包含尚待实现工作的规范。

### 包版本如何对齐 {#per-package-versioning}

Xec 发布工作流在准备发布时，会将已编写的 **Unreleased**（未发布）说明提升至对应的版本号章节中。该仓库为整套发布集合使用统一的发布版本号。Xec 和 Kysera 等独立项目拥有各自的发布历史。[发布流程](./contributing.md#release-process)

### 1.0 之前的版本兼容性 {#pre-10-exception}

1.0 之前的次版本发布可能会更改公共契约。在升级独立部署的服务时，请一并检查您的客户端和服务端。

## 规划升级 {#upgrade-guides}

请阅读跨版本期间的所有变更日志条目，固定您的依赖图，并测试您的项目所涉及的执行路径。运行时更新同样需要兼容的应用程序构建版本以及经过测试的恢复路径。[兼容性](../reference/compatibility.md) · [运行时更新](../omnitron/cli.md#local-runtime-updates)

### 识别破坏性变更 {#breaking-change-communication}

针对您的应用程序所使用的路径，对比两个标签对应的变更日志、公共类型声明和迁移说明。[迁移指南](../titan/migrations/index.md)详细描述了具体的过渡方式，并标明了尚处于提案阶段的设计。

### 查看支持周期 {#support-windows}

有关运行时要求，请参阅[兼容性](../reference/compatibility.md)。[安全策略](./security.md#supported-versions)列出了接受漏洞报告的受支持发布分支。

## 关注版本发布 {#subscribe-to-releases}

### 发布日期 {#release-cadence}

请以 Git 标签来确定版本的发布日期。[包注册表](../getting-started/package-registry.md)记录了已迁移归档包的导入时间。在比较不同版本时，请核对确切的包版本号和完整性校验信息。

GitHub 提供了[版本归档](https://github.com/omnitron-dev/omni/releases)和 [Atom 订阅源](https://github.com/omnitron-dev/omni/releases.atom)。如需独立查询某个包，请运行 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`。

### 相关参考 {#see-also}

在[包索引](../reference/packages.md)中按职责查找包，或在 [API 索引](../reference/api-index.mdx)中查看公共符号。
