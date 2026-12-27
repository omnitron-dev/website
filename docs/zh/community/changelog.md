---
sidebar_position: 3
id: "zh/community/changelog"
slug: "/zh/docs/community/changelog"
title: "发布说明"
description: "Omnitron 各版本发布内容、对应源码查找方式以及升级规划指南。"
locale: "zh"
canonicalId: "community/changelog"
canonicalSha256: "75ff28cdcdad8bd1"
---

# 发布说明 {#release-notes}

[API 索引](../reference/api-index.mdx)涵盖了 [Omnitron 0.4.39](https://github.com/omnitron-dev/omni/tree/v0.4.39) 中的 35 个包。本页重点介绍会影响环境配置、应用代码和运维操作的变更。如需查看所有版本的详细记录，请参阅[完整更新日志](https://github.com/omnitron-dev/omni/blob/v0.4.39/CHANGELOG.md)。

## 0.4.39 版本发布内容 {#where-to-find-release-notes}

| 任务 | 检查事项 |
| --- | --- |
| 提交 [Titan 事件批次](../titan/modules/events.mdx#transactions) | 现在提交会等待每条确认，并在失败时停止。每个批次仅使用一次，并核对先前的操作影响。 |
| 保留未保存的工作 | [Prism 更新提示](../frontend/prism/components.md#update-notices)将新构建通知与资源加载失败区分开来。[Console](../omnitron/console.md#publishing-console-updates) 支持在保留编辑器的情况下重新加载页面。 |
| 诊断重启问题 | 查看就绪状态时请核对[启动代次](../omnitron/console.md#which-launch)。日志历史记录可跨重启保留。访问被拒绝时会清除受影响的快照。 |
| 优化首次绘制 | [Lumen 布局](../lumen/this-site.md#client-asset-url)支持预加载带指纹的字体并复用相同的 CSS URL。Prism 会在激活前将当前活动页面定位到侧边栏可见区域。 |
| 审查较新的分支 | 为单次更新[固定两个源码修订版本](../omnitron/releases.md#published-source)。已注册的工作副本保持原位不变。 |
| 验证早期基础设施凭据 | [挂载检查](../omnitron/backend-handoff.md#historical-mounts)可以使用相同的 Docker 观测结果验证完整的历史回执。原生交付机制同时为归档校验与解压预留预算。 |

## 0.4.38 版本发布内容 {#release-0-4-38}

| 任务 | 变更说明 |
| --- | --- |
| 安装软件包 | 工作站和 CI 无需登录即可[下载软件包](../getting-started/package-registry.md)。发布仍需使用托管发布器。 |
| 确认本地事件投递 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery) 允许生产者在将发件箱条目标记为已投递前等待即时监听器完成处理。消费者仍需处理重复消息。 |
| 更新网关 | 经过审查的[网关变更](../omnitron/releases.md#prepare-gateway)可在兼容主机上暂存一个现有的 OpenResty Lua 模块。审查范围涵盖运行中的工作进程、新旧目录树以及回退版本。 |
| 评估失败的启动 | 保留的部署路径会检查最新的 HTTP 探测结果。多次出现相同的缓存失败结果不足以触发回滚授权。 |
| 恢复发布 | 如果仅缺失 GitHub 发布，请先[验证原始发布工作区](./contributing.md#browser-approval-for-a-package-batch)，然后再进行修复。 |

## 按任务分类的近期变更 {#recent-changes}

- **0.4.37** 将保留基础设施设为 Xec 技术栈更新的默认行为。现有的直连网关可以在切换前暂存新的静态资源。请先查看[发布准入](../omnitron/releases.md)。
- **0.4.35–0.4.36** 新增了经审查的注册表 SDK 过渡机制，并支持在应用继续运行的同时准备回滚快照。
- **0.4.32** 在 Lumen 中新增了支持键盘访问的源码复制功能。Netron React 为已挂载视图新增了查询移除和缓存清理功能。

## 0.4.17 版本发布内容 {#release-0-4-17}

| 领域 | 对您的影响与变更 |
| --- | --- |
| 访问恢复 | 安装所有者可以注册通行密钥（passkey）并离线保存一次性恢复码。随后，已配对的应用可重置所有者密码并吊销先前的会话。[所有者恢复](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 项目 SDK | 版本发布可要求随应用一同提交 SDK 归档文件。本地开发完成后，可使用 `omnitron sdk vendored` 恢复该分发版本，并使用 `omnitron sdk status` 验证已安装的文件。[SDK 选择](../omnitron/releases.md) |
| 对象存储 | S3 复制操作现可完整保留包含 Unicode 字符、空格及字面百分号转义符的对象键。[存储操作](../titan/modules/storage.md#operations) |

## 0.4.16 版本发布内容 {#release-0-4-16}

| 领域 | 对您的影响与变更 |
| --- | --- |
| 远程部署 | 当连接中断时，控制器可利用接收节点的启动结果和已校验文件进行重试。部分启动时会报告已上线的应用。[部署恢复](../omnitron/releases.md) |
| 文档 | Lumen 在 HTML、Markdown 和 PDF 输出中均能保留表头和列对齐方式。代码注释在明暗两种主题下均保持清晰可读。面包屑导航自首屏渲染起即遵循当前激活的主题。[Lumen](../lumen/architecture.md) |
| React 应用 | 当提供者（provider）列表重建时，Prism 会保留子组件状态。Netron 按客户端隔离默认的内存会话，并在其 React 客户端与认证提供者中遵循显式配置的浏览器存储。[React 版 Netron](../frontend/netron/multi-backend.md) |
| 通知 | 在启动阶段关闭 Rotif 会释放正在等待的发布者。多进程订阅会保留完整的通道模式。[Titan 通知](../titan/modules/notifications.mdx) |

## 0.4.15 版本发布内容 {#release-0-4-15}

| 如果您想要… | 请从这里开始 |
| --- | --- |
| 在同一项目中与多个智能体协作 | 创建一个协作室、指定主导者并连接本地适配器。成员可以共享笔记并认领任务。[Agent Studio](../omnitron/studio.md#team-room) |
| 实现操作自动化 | 绘制流程、预览示例事件，并在激活前审查下一个修订版本。其他已注册的控制器也可接收未激活的草稿以进行独立审查。[事件流](../omnitron/flows.md) |
| 排查节点触发存储告警的原因 | 在 Console 中查看上报告警的 Linux 节点的 RAID 与 NVMe 观测数据。[主机存储健康状况](../omnitron/diagnostics.md#host-storage-health) |
| 构建文档站点 | Lumen 在并行渲染期间会在页面之间让出执行权，并可在不加载渲染器的情况下提供已发布的版本代次服务。[渲染大规模语料库](../lumen/architecture.md#rendering-a-large-corpus) |

该版本还涵盖控制器更新、版本保留策略、Netron React 以及 Prism 的相关改进。如需查看完整列表及更早版本记录，请阅读[仓库更新日志](https://github.com/omnitron-dev/omni/blob/v0.4.15/CHANGELOG.md)。

## 将已安装版本与源码对应 {#versioning-policy}

1. 使用 `npm ls @omnitron-dev/titan` 检查已安装的包，或将其替换为您的应用实际使用的包名。
2. 打开对应的 Git 标签。其清单文件声明了受支持的运行时及对等依赖（peer dependency）范围。
3. 对于标注为 **main** 的变更，请先检查指定的提交，再决定是否依赖它们。**Design proposal**（设计提案）表示该规范仍有待实现的工作。

### 包版本如何对齐 {#per-package-versioning}

在准备发布时，Xec 发布工作流会将已编写的 **Unreleased**（未发布）说明提升至对应的版本章节中。本仓库对整套发布的软件包采用统一的版本号。Xec 和 Kysera 等独立项目则各自拥有独立的发布历史。[发布流程](./contributing.md#release-process)

### 1.0 之前的兼容性说明 {#pre-10-exception}

1.0 之前的次版本发布可能会变更公共契约。升级独立部署的服务时，请同步检查客户端与服务端。

## 规划升级 {#upgrade-guides}

请通读跨越版本期间的所有更新日志条目，固定依赖关系图，并对项目使用的路径进行充分测试。运行时更新还需要兼容的应用构建以及经过验证的恢复路径。[兼容性](../reference/compatibility.md) · [运行时更新](../omnitron/cli.md#local-runtime-updates)

### 识别破坏性变更 {#breaking-change-communication}

针对您的应用所依赖的路径，对比两个版本标签之间的更新日志、公共类型声明及迁移说明。[迁移指南](../titan/migrations/index.md)详细描述了具体的迁移步骤并指明了提案阶段的设计。

### 检查支持周期 {#support-windows}

有关运行时要求，请参阅[兼容性](../reference/compatibility.md)。[安全策略](./security.md#supported-versions)列明了接受漏洞报告的受支持版本线。

## 关注版本发布 {#subscribe-to-releases}

### 发布日期 {#release-cadence}

请以 Git 标签为准确定版本发布日期。[软件包注册表](../getting-started/package-registry.md)记录了迁移归档的导入时间。比较不同版本时，请核对确切的包版本号和完整性校验信息。

GitHub 提供了[版本发布归档](https://github.com/omnitron-dev/omni/releases)和 [Atom 订阅源](https://github.com/omnitron-dev/omni/releases.atom)。如需独立查询软件包版本，请运行 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`。

### 相关参考 {#see-also}

您可以在[包索引](../reference/packages.md)中按职责查找软件包，或在 [API 索引](../reference/api-index.mdx)中查看公共符号。
