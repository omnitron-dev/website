---
id: "zh/omnitron/access"
slug: "/zh/docs/omnitron/access"
title: "Console 访问权限"
description: "Console 与 CLI 共享的人类角色、有效 RPC 权限、账户管理及会话撤销机制。"
locale: "zh"
canonicalId: "omnitron/access"
canonicalSha256: "16b40722e8bba52c"
---

# Console 访问权限 {#console-access}

**访问权限**页面（`/access`）显示当前账户的权限。管理员可以创建账户、更改角色以及撤销会话。`omnitron access` 调用相同的 `OmnitronAccess` 服务。该服务运行在配备 PostgreSQL 和审计服务的主节点上。

## 跨接口的统一策略 {#one-policy-across-interfaces}

守护进程通过 Titan 的 `@Public({ auth: … })` 元数据发布方法。`OmnitronAccess.describe()` 从实际注册在 Netron 中的服务读取该元数据，并使用 Titan 的访问验证器和授权管理器对其进行评估。浏览器会收到一份 `service.method` 能力目录，而不会另行维护第二套角色到操作的映射矩阵。

| 角色 | 适用场景 | 示例 |
| --- | --- | --- |
| `viewer` | 观测基础设施 | 状态、日志、指标、健康状况及部署历史 |
| `operator` | 运维应用程序 | 查看器只读权限加上生命周期管理、部署及允许的节点操作 |
| `admin` | 管理控制平面 | 操作员操作加上账户、配置、密钥、SSH 终端及任意代码自动化执行 |

链路追踪读取（`getTrace`、`queryTraces`、`getServiceMap`）允许查看器调用。
链路追踪写入（`ingestSpan`、`ingestBatch`）会写入监控数据，需要 `operator` 或 `admin` 角色；查看器权限不包含提交遥测数据。
这些 RPC 方法不会隐式授予机器身份访问权限。

以上是现有的守护进程角色，通过 `@omnitron-dev/access/roles` 定义。确切的授权来自各个 RPC 方法本身，而非此摘要表。`service_role` 是独立的机器身份，无法分配给人类账户。

Prism 的精简入口 `@omnitron-dev/prism/auth` 提供权限守卫，而无需引入身份验证表单或布局。Console 使用该权限目录来控制导航、页面入口、变更控件和对话框的访问。当页面处于可见状态时，目录每 15 秒刷新一次；若刷新失败，则会清除当前有效授权，直到重新验证成功。角色变更由服务端独立于该刷新间隔强制执行。

目录中的授权描述的是方法级规则。在调用期间，资源所有权、活跃会话及其他检查仍然适用。需要调用参数的动态策略会标记为 **Conditional**（条件授权），UI 不会对其进行推测性授权。隐藏界面控件永远不能替代服务端授权。

## 管理账户 {#manage-accounts}

在 **访问权限 → Console 账户**（Access → Console accounts）中，使用满足需求的最小权限角色创建具名账户。创建时默认为 viewer。用户名允许 1–128 个字母、数字以及 `. _ @ + -`，且必须以字母或数字开头。初始密码与后续密码修改采用相同的校验规则：至少 15 个 Unicode 字符，且不超过 256 个 UTF-8 字节。账户列表或审计详情中绝不会包含密码等机密信息。

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access create deployer --role operator --display-name 'Deployment operator' --password-stdin
```

在终端中，`--password-stdin` 会打开一个隐藏输入的提示符；通过管道输入时则会一直读取到 EOF。切勿将密码放入 shell 参数或提交到代码库的脚本中。在浏览器中创建账户需要 HTTPS，本地开发环境的回环地址（loopback）除外。

账户列表每次最多包含 100 条记录及一个续传游标。使用 `omnitron access users --after <id>` 获取下一页。支持全局 `--json` 参数。

### 并发登录 {#concurrent-sign-ins}

针对同一账户的密码校验失败次数会在 PostgreSQL 中累计，即使多个请求同时到达也是如此。一旦被锁定，该账户在记录的截止时间之前将拒绝新的登录尝试。成功登录会重新检查当前的密码记录、锁定状态和角色，随后在单个事务中创建会话并重置失败计数器。若数据库操作失败，两次写入都会回滚。当 Console 请求通过 HTTP 或 WebSocket 到达服务时，适用相同的策略。

## 更改角色与撤销会话 {#change-roles-and-revoke-sessions}

请先核对当前角色，再将其作为预期的原角色值提交：

```bash
omnitron access role <account-id> operator --expect viewer
omnitron access revoke <account-id>
```

角色变更在 PostgreSQL 中串行化执行，并在事务内重新验证操作者。若预期的原角色已过期，变更会失败，而不会覆盖其他管理员的修改。最后一个管理员无法被降级。人类管理员不能更改自己的角色；请由另一位管理员执行操作。仅限所有者的本地 CLI 保留其基于操作系统授权的恢复路径。

更改角色会在同一事务中删除该账户的所有会话并记录 `account.role.change`。创建账户会记录 `account.create`；显式撤销会话会记录 `account.sessions.revoke`。如果审计记录写入失败，事务将回滚。可在 **审计**（Audit）页面中或使用 `omnitron audit --resource account` 查看这些事件。

审计日志区分人类或本地 CLI 调用方（`user`）、控制平面节点（`service`）以及守护进程自主任务（`system`）。服务会保留其经过身份验证的主体 ID；拥有 ID 并不会使其成为人类账户。Console 和 CLI 会在该 ID 旁边显示服务类型。已有的审计记录保留其原始证据，不会被追溯重新标记。

事务提交后，守护进程会使缓存的令牌失效，并移除已接入持久连接节点的权限。正在进行中的验证无法在撤销后恢复缓存的授权。SSH 在每次操作以及每两秒一次的生命周期巡检期间都会检查活跃会话。该账户需重新登录以获取其新角色。

每次经过身份验证的 HTTP、WebSocket 和 TCP 调用也会检查其已接入的身份。人类账户的 JWT 需要主节点上存在活跃会话（`sid`）；仅有已签名的角色而无活跃会话是不够的。角色变更会拒绝现有的连接节点，而不是在方法权限检查之后再修改其权限。即使套接字仍保持连接，过期的 JWT 也必须续期。会话存储不可用时会返回 `503 SESSION_STORE_UNAVAILABLE`，而不会误判为会话已撤销。

事件订阅在每次投递前都会重新检查权限。每个连接节点最多允许 1 个正在发送的请求、最多 256 个排队事件以及 1 MiB 的排队载荷；单个事件的大小限制为 256 KiB。授权失败、投递超时或队列溢出都会关闭事件流，使 Console 恢复轮询模式。这是一个实时通知流，而非可重放的事件日志；重新连接会刷新权威状态。

撤销操作仅终止会话，不会禁用账户或更改密码，账户所有者可以重新登录。修改个人密码会保留当前调用方的会话，并撤销该账户的其他会话。退出登录同样会使受影响会话的缓存权限失效。

## 适用范围与扩展点 {#scope-and-extension-points}

Console 角色用于管理基础设施运维。应用用户、组织成员关系及特定租户策略属于应用的访问控制层；请参阅[身份验证与授权](../auth/index.md)。在 Console 中选择项目仅用于筛选工作区，**并非**租户安全边界。

当前版本仅管理上述三个固定的守护进程角色。暂不支持自定义角色编辑、按项目授权、邀请、账户停用、单点登录（SSO）、常规 Console 用户登录通行密钥（passkey）或 MFA 注册（安装所有者恢复使用 `/auth/owner-recovery/enroll` 下单独配置的通行密钥流程；请参阅[安装所有者恢复](./auth-rbac.md#installation-owner-recovery)）。仅在数据库中存在双因素字段并不会启用这些流程。在 Console 中暴露相关控件之前，必须先通过共享访问策略和服务端授权添加相应功能。

## 启用激活 {#activation}

请将主节点后端与 Console 作为同一发布版本同步更新。在切换所提供的前端服务之前，先针对重启后的主节点运行 `omnitron access show` 进行验证。不包含 `OmnitronAccess` 的旧版守护进程无法提供权限目录；此时新版 UI 会拒绝访问，而不会自行臆造授权。有关如何在不替换正在运行的前端的情况下暂存验证资源，请参阅 [Console 构建工作流](./console.md#production-build)。

## 实现与验证 {#implementation-and-validation}

该功能实现在 `apps/omnitron/src/services/access.rpc-service.ts`、`shared/roles.ts`、`shared/dto/access.ts` 和 `webapp/src/auth/access.tsx` 中。新的公开方法会自动出现在权限目录中；新的 UI 操作必须使用其带类型的 RPC 权限。

集成测试针对真实的 PostgreSQL 事务和 HTTP 授权进行验证：包括角色边界、过期编辑冲突、最后一个管理员保护、审计写入失败回滚以及缓存令牌撤销。另有独立的 HTTP 回归测试验证查看器可以读取链路追踪但无法写入 span 或 batch，且被拒绝的调用绝不会到达收集器。浏览器测试覆盖了待定授权、刷新失败、账户变更和查看器隔离。有关终端特定的所有权与限制，请参阅 [SSH 工作区](./terminal.md)。

## 自动化与未来智能体 {#automation-and-future-agents}

Xec 流水线方法需要 `admin` 角色，包括读取流水线定义和运行历史。每次运行都会重新验证人类会话，并需要持久化审计意图以及经审查的定义修订版本。操作员的应用生命周期权限并不授予任意 shell 执行权限。请参阅 [Xec 自动化](./automation.md)。

发布构建遵循相同的边界：操作员只能使用已声明的设置来构建已注册的项目代码。显式指定 SDK 来源或提供非空环境变量覆盖时，必须在执行前经过重新验证的管理员授权以及持久化审计意图，因为这两者都可能改变工具所执行的代码。审计记录仅包含环境变量名称，而不包含其值；在写入审计记录期间发生会话撤销将阻止构建启动。

本地 MCP 服务器使用守护进程所有者的管理用 Unix 套接字。在智能体客户端中选择工具并不会降低该底层权限，它不是委托身份。嵌入式智能体需要代理（broker）、隔离的工作进程以及由同一访问控制层评估的资源作用域授权；[智能体设计](./agents.md)描述了该边界及验收测试。该委托路径尚未启用。
