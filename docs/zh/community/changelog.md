---
sidebar_position: 3
id: "zh/community/changelog"
slug: "/zh/docs/community/changelog"
title: "发布说明"
description: "Omnitron 的版本发布内容、对应源码查找方式以及升级规划指南。"
locale: "zh"
canonicalId: "community/changelog"
canonicalSha256: "8b146a36bbecab0d"
---

# 发布说明 {#release-notes}

[API 索引](../reference/api-index.mdx)涵盖了 [Omnitron 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40) 中的 35 个软件包。本页重点介绍影响环境配置、应用代码及运维操作的变更。如需查看所有版本的完整记录，请参阅[完整变更日志](https://github.com/omnitron-dev/omni/blob/v0.4.40/CHANGELOG.md)。

## 0.4.40 版本发布内容 {#where-to-find-release-notes}

| 任务 | 检查事项 |
| --- | --- |
| 在 [Console](../omnitron/console.md#backups) 中查看备份与工作区作用域 | 侧边栏和命令面板将控制器与项目任务归类为五个部分。新增的**备份（Backups）**页面（`/backups`）展示备份覆盖范围、可搜索的归档记录以及操作回执。编辑节点的 SSH 目标地址会清除之前的凭据，并要求重新显式选择。 |
| 重载本地网关 Lua 模块 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway) 会将两个 Git 提交之间的一项 `lua/*.lua` 变更与实时挂载的文件进行核对，并在保留容器的同时验证替换后的 OpenResty worker 进程。 |
| 恢复被拒绝的网关直传任务 | 接收方会以已注册的服务账户身份写入传入归档（`0600` 权限），并在发布前校验文件身份。[网关暂存](../omnitron/releases.md#prepare-gateway)支持在被拒绝后执行一次经审核的纯静态资源重试。 |
| 恢复中断的后端交接 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) 以只读方式检查中断的激活操作。托管的 macOS 用户安装环境会验证已卸载的进程监管状态，并在恢复后的源进程退出后支持执行 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)。 |
| 限制 [Titan](../titan/application/shutdown.md#appstop-options) 中的优雅停机耗时 | 直接调用 `app.stop({ timeout })` 会在流量排空、钩子函数、停机任务、资源销毁、Netron 停止及清理处理器之间共享同一个单调递增截止时间。 |
| 保持 UI 中的焦点与滚动行为可预期 | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) 会在切换至桌面端视图时关闭抽屉并释放焦点捕获和滚动锁定。[知识图谱](../frontend/prism/components.md#knowledgegraph)会使用自身标题为展开后的对话框添加标签，并在关闭后将焦点返回至“展开”按钮。[Lumen 标签页](../lumen/architecture.md#static-html-and-selective-react-activation)会在水合期间保持已聚焦面板处于激活状态，并在指针按压期间推迟面板折叠。 |

## 0.4.39 版本发布内容 {#release-0-4-39}

| 任务 | 检查事项 |
| --- | --- |
| 提交 [Titan 事件批次](../titan/modules/events.mdx#transactions) | 现在提交操作会等待每条确认回执，并在发生失败时中止。每个批次仅限使用一次，请对先前的副作用进行对账处理。 |
| 保留未保存的编辑内容 | [Prism 更新提示](../frontend/prism/components.md#update-notices)将新版本构建与资源加载失败区分开来。[Console](../omnitron/console.md#publishing-console-updates) 提供页面重载选项，同时保留编辑器中的内容。 |
| 诊断重启问题 | 读取就绪状态时请使用[启动代次](../omnitron/console.md#which-launch)。日志历史可以跨重启周期保留。访问被拒绝时会清除受影响的快照。 |
| 优化首次绘制 | [Lumen 布局](../lumen/this-site.md#client-asset-url)支持预加载带指纹的字体，并共享相同的 CSS URL。Prism 会在激活前将当前页面定位到侧边栏中的对应位置。 |
| 审核较新的分支 | 针对单次更新[同时固定两个源码修订版本](../omnitron/releases.md#published-source)。已注册的检出目录保持原位不变。 |
| 验证早期基础设施凭据 | [挂载检查](../omnitron/backend-handoff.md#historical-mounts)可以使用相同的 Docker 观测数据验证完整的历史回执。原生分发方式同时预算归档校验与解压开销。 |

## 0.4.38 版本发布内容 {#release-0-4-38}

| 任务 | 变更内容 |
| --- | --- |
| 安装软件包 | 工作站和 CI 无需登录即可[下载软件包](../getting-started/package-registry.md)。发布操作仍需通过托管发布器执行。 |
| 确认本地事件投递 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) 允许生产者在将发件箱条目标记为已投递之前，先等待即时监听器完成处理。消费者仍需处理重复事件。 |
| 更新网关 | 经审核的[网关变更](../omnitron/releases.md#prepare-gateway)可以在兼容主机上暂存一个现有的 OpenResty Lua 模块。审核范围涵盖正在运行的 worker 进程、两套目录树以及回退版本。 |
| 评估失败的启动 | 保留的部署路径会检查最新的 HTTP 探测结果。多次看到相同的缓存失败结果不足以授权执行回滚。 |
| 恢复发布流程 | 如果仅缺失 GitHub Release，请在修复前先[验证原始发布工作区](./contributing.md#browser-approval-for-a-package-batch)。 |

## 按任务分类的近期变更 {#recent-changes}

- **0.4.37** 将基础设施保留设为 Xec 技术栈更新的默认行为。现有的直连网关可在切换前先暂存新的静态资源。请先查看[版本准入](../omnitron/releases.md)。
- **0.4.35–0.4.36** 新增了经审核的仓库注册表 SDK 过渡流程，并支持在应用持续运行期间准备回滚快照。
- **0.4.32** 在 Lumen 中新增了支持键盘访问的源码复制功能。Netron React 为已挂载视图新增了查询移除和缓存清除功能。

## 0.4.17 版本发布内容 {#release-0-4-17}

| 领域 | 具体变更 |
| --- | --- |
| 访问恢复 | 安装环境所有者可注册通行密钥（passkey）并将一次性恢复码离线保存。配对的应用随后可替换所有者密码并吊销先前的会话。[安装环境所有者恢复](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 项目 SDK | 版本发布可要求使用随应用一同提交的 SDK 归档文件。本地开发完成后，可使用 `omnitron sdk vendored` 恢复该分发版本，并通过 `omnitron sdk status` 验证已安装的文件。[SDK 选择](../omnitron/releases.md) |
| 对象存储 | S3 复制操作会保留包含 Unicode 字符、空格及字面百分号转义符的对象键。[存储操作](../titan/modules/storage.md#operations) |

## 0.4.16 版本发布内容 {#release-0-4-16}

| 领域 | 具体变更 |
| --- | --- |
| 远程部署 | 当连接中断时，控制器可利用接收节点的启动结果及已校验文件进行重试。部分启动时会报告已上线的应用。[部署恢复](../omnitron/releases.md) |
| 文档系统 | Lumen 在 HTML、Markdown 和 PDF 输出中均会保留表格表头和列对齐方式。代码注释在明暗两种主题下均保持清晰可读。面包屑导航从首个渲染页面起即遵循当前激活主题。[Lumen](../lumen/architecture.md) |
| React 应用 | 当 Provider 列表重建时，Prism 会保留子组件状态。Netron 会按客户端隔离默认内存会话，并在其 React 客户端与认证 Provider 中遵循显式指定的浏览器存储方式。[Netron for React](../frontend/netron/multi-backend.md) |
| 通知系统 | 在启动过程中关闭 Rotif 会释放正在等待的发布者。多进程订阅会保留完整的频道匹配模式。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 版本发布内容 {#release-0-4-15}

| 如果您希望… | 请从这里开始 |
| --- | --- |
| 在单个项目中协同使用多个智能体 | 创建协作房间、指定负责人并连接本地适配器。成员可共享笔记并认领任务。[Agent Studio](../omnitron/studio.md#team-room) |
| 实现运维操作自动化 | 绘制流程图、预览示例事件，并在激活前审核下一个修订版本。另一个已注册的控制器可接收未激活的草稿以进行独立审核。[事件流](../omnitron/flows.md) |
| 排查节点发出存储告警的原因 | 在 Console 中检查上报问题的 Linux 节点的 RAID 与 NVMe 观测数据。[主机存储健康状态](../omnitron/diagnostics.md#host-storage-health) |
| 构建文档站点 | Lumen 在并行渲染期间会在页面之间主动让出调度权，并且无需加载渲染器即可直接提供已发布的版本内容。[大规模语料渲染](../lumen/architecture.md#rendering-a-large-corpus) |

该版本还涵盖控制器更新、版本保留策略、Netron React 以及 Prism。如需查看完整列表及更早版本，请阅读[仓库变更日志](https://github.com/omnitron-dev/omni/blob/v0.4.40/CHANGELOG.md)。

## 将安装环境与源码版本对应 {#versioning-policy}

1. 使用 `npm ls @omnitron-dev/titan` 检查已安装的软件包，或替换为您的应用所使用的对应软件包。
2. 打开对应的 Git 标签。其中的清单文件声明了受支持的运行时及对等依赖（peer dependency）范围。
3. 对于标注为 **main** 的变更，请在依赖它们之前先核对指定的提交记录。**设计提案（Design proposal）**表示该规范仍有待实现的后续工作。

### 软件包版本如何对齐 {#per-package-versioning}

Xec 发布工作流会在准备发布时将已编写的 **Unreleased** 说明升格至对应版本章节中。整个仓库对这组已发布软件包使用统一的版本号。Xec 和 Kysera 等独立项目则各自拥有独立的发布历史。[发布流程](./contributing.md#release-process)

### 1.0 之前版本的兼容性 {#pre-10-exception}

1.0 之前的次要版本（minor release）可能会变更公共契约。在升级独立部署的服务时，请同时检查客户端与服务端。

## 规划升级 {#upgrade-guides}

请阅读中间跨度的变更日志条目，锁定您的依赖图，并对项目所使用的路径进行充分验证。运行时更新同样需要兼容的应用构建产物以及经过测试的恢复路径。[兼容性](../reference/compatibility.md) · [运行时更新](../omnitron/cli.md#local-runtime-updates)

### 识别破坏性变更 {#breaking-change-communication}

针对您的应用所使用的路径，对比两个带标签版本的变更日志、公共声明文件及迁移说明。[迁移指南](../titan/migrations/index.md)详细描述了具体的迁移过渡步骤，并标明了尚处于提案阶段的设计。

### 检查支持周期 {#support-windows}

有关运行时要求，请参阅[兼容性](../reference/compatibility.md)。[安全策略](./security.md#supported-versions)列出了当前支持接收漏洞报告的发布分支。

## 跟踪版本发布 {#subscribe-to-releases}

### 发布日期 {#release-cadence}

请以 Git 标签为准确定版本的发布时间。[软件包仓库](../getting-started/package-registry.md)记录了已迁移归档的导入时间。对比不同版本时，请核对精确的软件包版本号及完整性校验信息。

GitHub 提供了[版本归档](https://github.com/omnitron-dev/omni/releases)与 [Atom 订阅源](https://github.com/omnitron-dev/omni/releases.atom)。如需单独查询软件包信息，请运行 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`。

### 相关参考 {#see-also}

您可以在[软件包索引](../reference/packages.md)中按职责查找软件包，或在 [API 索引](../reference/api-index.mdx)中查看公共符号。
