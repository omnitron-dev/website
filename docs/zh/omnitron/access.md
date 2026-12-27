---
id: "zh/omnitron/access"
slug: "/zh/docs/omnitron/access"
title: "Console 访问权限"
description: "由 Console 与 CLI 共享的人员角色、有效 RPC 权限、账户管理与会话吊销。"
locale: "zh"
canonicalId: "omnitron/access"
canonicalSha256: "aecd45a07803fa46"
---

# Console 访问权限 {#console-access}

**Access** 页面（`/access`）展示当前账户的权限。管理员可以创建账户、更改角色以及吊销会话。`omnitron access` 调用的是同一个 `OmnitronAccess` 服务。该服务运行在配备 PostgreSQL 和审计服务的 master 节点上。

## 跨接口的统一策略 {#one-policy-across-interfaces}

守护进程会发布带有 Titan `@Public({ auth: … })` 元数据的方法。`OmnitronAccess.describe()` 会从 Netron 中实际注册的服务读取这些元数据，并通过 Titan 的访问验证器和授权管理器进行评估。浏览器端接收的是一份 `service.method` 能力目录，而不会另外维护一套角色到操作的映射矩阵。

| 角色 | 预期用途 | 示例 |
| --- | --- | --- |
| `viewer` | 观测基础设施 | 状态、日志、指标、健康状况和部署历史 |
| `operator` | 运维应用 | 包含 viewer 的只读权限，外加生命周期管理、部署及允许的节点操作 |
| `admin` | 管理控制平面 | 包含 operator 的操作，外加账户、配置、密钥、SSH 终端以及任意代码自动化 |

链路追踪读取方法（`getTrace`、`queryTraces`、`getServiceMap`）允许 viewer 调用。
链路追踪写入方法（`ingestSpan`、`ingestBatch`）用于写入监控数据，需要
`operator` 或 `admin` 角色；viewer 权限不包含提交遥测数据。
这些 RPC 方法不会隐式授予机器身份访问权限。

以上是现有的守护进程角色，通过 `@omnitron-dev/access/roles` 定义。精确的授权规则来自各个 RPC 方法本身，而非此摘要。`service_role` 是一种独立的机器身份，无法分配给人员账户。

Prism 精简的 `@omnitron-dev/prism/auth` 入口提供权限守卫，而不会引入认证表单或布局组件。Console 利用该能力目录来控制导航、页面进入、变更控件和对话框的访问。当页面处于可见状态时，Console 每 15 秒刷新一次目录；如果刷新失败，则会清空有效授权，直到验证重新成功为止。角色变更由服务端独立强制生效，不受此刷新间隔的限制。

目录中的授权描述的是方法级别的规则。在实际调用过程中，资源所有权、实时会话以及其他校验仍然适用。需要依赖调用参数的动态策略会标记为 **Conditional**（条件授权），UI 不会对其做出推测性放行。隐藏界面控件永远不能替代服务端授权。

## 管理账户 {#manage-accounts}

在 **Access → Console accounts** 中，请使用满足需求的最小权限角色来创建具名账户。新建账户默认角色为 viewer。用户名允许使用 1–128 个字母、数字及 `. _ @ + -` 字符，且必须以字母或数字开头。初始密码和后续修改密码采用相同的校验规则：至少 15 个 Unicode 字符，且不超过 256 个 UTF-8 字节。账户列表和审计详情中绝不会包含任何凭据秘密。

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

在终端中，`--password-stdin` 会打开一个隐藏输入提示；如果是管道输入，则会一直读取到 EOF。切勿将密码直接写在 Shell 参数或提交到代码库的脚本中。在浏览器中创建账户需要 HTTPS 连接，本地开发的回环地址除外。

账户列表每次最多返回 100 条记录及一个续传游标。使用 `omnitron access users --after <id>` 可获取下一页。支持全局 `--json` 参数。

### 并发登录 {#concurrent-sign-ins}

即使多个请求同时到达，同一账户的密码校验失败次数也会在 PostgreSQL 中累积统计。一旦触发锁定，该账户在记录的解锁期限之前将拒绝新的登录请求。登录成功时，系统会再次核查当前密码记录、锁定状态与角色，随后在单个事务中创建会话并重置失败计数器。若数据库发生故障，这两项写入都会回滚。当 Console 请求通过 HTTP 或 WebSocket 到达该服务时，同样适用此策略。

## 更改角色与吊销会话 {#change-roles-and-revoke-sessions}

请先查看当前角色，然后将其作为预期的原角色值提交：

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

角色变更在 PostgreSQL 中串行执行，并在事务内部重新验证操作者身份。如果传入的预期原角色已过期，变更将会失败，而不会覆盖其他管理员所做的修改。系统不允许降级最后一名管理员。人员管理员不能更改自己的角色，需由另一位管理员操作。仅限所有者使用的本地 CLI 保留了基于操作系统授权的恢复路径。

更改角色会在同一事务中删除该账户的所有会话，并记录 `account.role.change` 审计事件。创建账户会记录 `account.create`；显式吊销会话会记录 `account.sessions.revoke`。如果审计记录插入失败，整个事务都会回滚。可在 **Audit** 页面或使用 `omnitron audit --resource account` 查看这些事件。

审计日志会区分人员或本地 CLI 调用方（`user`）、控制平面节点（`service`）以及守护进程自主任务（`system`）。服务会保留其已认证的主体 ID；拥有 ID 并不意味着它会被视为人员账户。Console 和 CLI 会在该 ID 旁显示服务类型。已有的审计记录行会保留其原始证据，不会在事后被重新标记。

事务提交后，守护进程会使缓存的令牌失效，并移除已接入持久对端的权限。在吊销后，任何正在进行中的校验都无法恢复已缓存的授权。SSH 会在每次操作时以及每隔两秒的生命周期巡检期间检查实时会话状态。该账户需重新登录以获取新角色。

每次经过认证的 HTTP、WebSocket 和 TCP 调用也都会检查其已接入的身份。人员账户的 JWT 必须对应一个有效的 master 会话（`sid`）；仅包含签名角色而无有效会话是无效的。发生角色变更时，系统会拒绝现有的连接对端，而不会在方法校验门控之后动态更改其权限。即使套接字仍处于连接状态，过期的 JWT 也必须续期。如果会话存储不可用，系统会返回 `503 SESSION_STORE_UNAVAILABLE`，而不会误判为会话已被吊销。

事件订阅会在每次投递前重新检查权限。每个对端允许 1 个正在发送中的消息、最多 256 个排队事件以及 1 MiB 的排队负载；单个事件大小上限为 256 KiB。发生授权失败、投递超时或队列溢出时，事件流会关闭，从而使 Console 恢复轮询。这是一个实时通知流，而非可重放的事件日志；重新连接后会刷新权威状态。

吊销操作仅终止会话，不会禁用账户或更改密码；账户所有者可以重新登录。用户修改自己的密码时，会保留当前调用方的会话并吊销其余所有会话。登出操作同样会使受影响会话的缓存权限失效。

## 作用域与扩展点 {#scope-and-extension-points}

Console 角色用于管理基础设施控制权。应用用户、组织成员身份和租户特定策略属于应用的访问控制层；参见[认证与授权](../auth/index.md)。在 Console 中选择项目仅用于过滤工作区视图，**并非**租户安全边界。

当前版本仅管理上述三个固定的守护进程角色，尚未提供自定义角色编辑、按项目授权、邀请、账户停用、SSO、通行密钥或 MFA 注册功能。仅凭数据库中的双因素字段并不能启用这些流程。在 Console 中开放相关控件之前，必须先通过共享访问策略和服务端授权实现这些功能。

## 启用与上线 {#activation}

请将 master 后端与 Console 作为同一发布版本一并更新。在切换对外提供服务的前端之前，请先针对已重启的 master 验证 `omnitron access show`。不包含 `OmnitronAccess` 的旧版守护进程无法提供权限目录；此时新版 UI 会拒绝访问，而不会自行臆造授权。请参阅[Console 构建工作流](./console.md#production-build)，了解如何在不替换正在运行的前端的情况下暂存验证构建产物。

## 实现与验证 {#implementation-and-validation}

具体实现位于 `apps/omnitron/src/services/access.rpc-service.ts`、`shared/roles.ts`、`shared/dto/access.ts` 和 `webapp/src/auth/access.tsx`。新增的公开方法会自动出现在权限目录中；新增的 UI 操作必须使用其带类型的 RPC 权限。

集成测试验证真实的 PostgreSQL 事务和 HTTP 授权逻辑，包括角色边界、过期编辑冲突、最后管理员保护、审计失败回滚以及缓存令牌吊销。另一项独立的 HTTP 回归测试验证了 viewer 可以读取链路追踪但无法写入 span 或批次数据，且被拒绝的调用绝不会到达采集器。浏览器测试覆盖了待定授权状态、刷新失败、账户变更以及 viewer 权限隔离。有关终端特定的所有权与限制，请参阅[SSH 工作区](./terminal.md)。

## 自动化与未来智能体 {#automation-and-future-agents}

Xec 流水线方法需要 `admin` 角色，包括读取流水线定义和运行历史。每次运行都会重新验证人员会话，并且需要持久化的审计意图记录以及经过审查的定义修订版本。operator 的应用生命周期管理权限并不授予任意 Shell 执行权限。请参阅 [Xec 自动化](./automation.md)。

发布构建遵循同样的安全边界：operator 只能使用已声明的设置来构建已注册的项目代码。显式指定 SDK 来源或非空环境变量覆盖时，必须在执行前经过重新验证的管理员授权并记录持久化的审计意图，因为这两者都可能改变工具所执行的代码。审计记录仅包含环境变量名称，不包含其值；如果在写入审计记录期间发生会话吊销，构建将被阻止启动。

本地 MCP 服务器使用的是守护进程所有者的管理级 Unix 套接字。智能体客户端中的工具选择并不会缩减该底层权限，它并非委托身份。嵌入式智能体需要代理器、隔离的工作进程以及由同一访问控制层评估的资源级授权；[智能体设计](./agents.md)描述了该边界及验收测试。目前该委托路径尚未启用。
