---
sidebar_position: 2
id: "zh/community/security"
slug: "/zh/docs/community/security"
title: "安全策略"
description: "如何报告漏洞、受支持的版本以及漏洞披露 SLA。"
locale: "zh"
canonicalId: "community/security"
canonicalSha256: "7482d9458ba08f34"
---

# 安全策略 {#security-policy}

## 受支持的版本 {#supported-versions}

| 版本 | 是否支持 |
| ---- | :------: |
| `0.x.x`（当前版本） | ✓ |
| `0.1.0` 之前的开发版本 | ✗ |

稳定版本发布后，支持周期将如下：

- **当前主版本** — 提供完整的安全修复与缺陷修复。
- **上一个主版本** — 在下一个主版本发布后的 12 个月内仅提供安全修复。

## 报告漏洞 {#reporting-a-vulnerability}

**请勿通过公开的 GitHub Issues** 提交安全报告。

请将报告发送至邮箱：**security@omnitron.dev**

请在报告中包含以下信息：

1. 受影响的软件包及版本号。
2. 对该漏洞的清晰描述。
3. 复现步骤或概念验证（PoC）代码。
4. 影响评估（数据泄露、远程代码执行 RCE、拒绝服务 DoS 等）。
5. 建议的缓解措施（如已知）。
6. 您的姓名及所属机构（可选——用于公开致谢）。

对于敏感材料，请先通过初始邮件协商私密沟通渠道，并在发送附件前验证接收方的加密密钥。

## 后续处理流程 {#what-happens-next}

| 时间线 | 我们的处理措施 |
| ------ | -------------- |
| **24 小时内** | 确认已收到您的报告。 |
| **72 小时内** | 完成初步分诊与严重程度分级。 |
| **7 天内** | 确认漏洞后开始开发修复方案；如适用，将分配 CVE 编号。 |
| **30 天内** | 发布补丁（对于严重漏洞或已被积极利用的漏洞将更快发布）。 |
| **+30 天** | 公开披露漏洞并向您致谢（如您愿意）。 |

对于特别严重的问题（如已被积极利用或造成大规模影响），上述时间线将会缩短——我们将与您协调并按加急通道处理。

## 严重程度分级 {#severity-classification}

我们采用 CVSS v3.1 基础评分标准：

| 评分 | 严重程度 | 响应时间 |
| ---- | -------- | -------- |
| 9.0 – 10.0 | **严重（Critical）** | 7 天内发布补丁；协同披露 |
| 7.0 – 8.9 | **高危（High）** | 14 天内发布补丁 |
| 4.0 – 6.9 | **中危（Medium）** | 在下一个常规版本中修复（≤ 30 天） |
| 0.1 – 3.9 | **低危（Low）** | 在下一个常规版本中修复（≤ 60 天） |

## 漏洞披露 {#disclosure}

修复发布后：

1. 我们会在 GitHub 上发布**安全公告**。
2. 发行说明中将明确指出该修复、附带 CVE 编号（如已分配），并向报告者致谢。
3. 我们将通过以下渠道通知用户：
   - 文档站点的版本发布动态。
   - GitHub Security Advisories。
   - `@omnitron-dev/titan` npm 软件包安全公告。

## 适用范围 {#scope}

纳入范围：从 [omni](https://github.com/omnitron-dev/omni) 仓库发布的 `@omnitron-dev/*` 命名空间下的所有 npm 软件包。

不在范围内：

- 位于 omnitron.dev 的文档站点（请提交至 GitHub Issues；不涉及安全敏感问题）。
- 第三方插件 / 社区模块 — 请直接向其维护者报告。
- 上游依赖项中的问题 — 请优先向原项目报告；我们将协调下游补丁更新。

## 重点审查领域 {#what-we-look-at-first}

最高风险领域：

1. **身份认证（Auth）** — JWT 校验、会话处理、令牌绑定、刷新轮换。
2. **RPC** — 线缆格式解析（MessagePack）、中间件、路由鉴权。
3. **数据库** — 行级安全（RLS）、查询构建、参数绑定。
4. **进程监管** — Omnitron 守护进程 RBAC、密钥存储、子进程隔离。
5. **基础设施配置** — Docker 容器配置、裸金属 SSH 执行。

## 致谢榜 {#hall-of-fame}

负责任地披露漏洞的研究人员（经其同意公开署名）：

*暂无——平台尚处于早期阶段。欢迎成为第一位贡献者。*

## 安全加固指南 {#hardening-guidance}

各模块的生产环境部署检查清单：
[安全检查清单](../titan/modules/security-checklist.mdx)。

运维侧加固指南：
[Omnitron 认证与 RBAC](../omnitron/auth-rbac.md) 以及
[最佳实践](../omnitron/best-practices.md)。

## 历史安全公告 {#past-advisories}

请查阅[项目安全公告](https://github.com/omnitron-dev/omni/security/advisories)以获取已发布的漏洞报告及受影响版本信息。

## 联系方式 {#contact}

- **漏洞报告**：security@omnitron.dev（PGP 可选）
- **常规安全问题**：请在 GitHub Discussions 中讨论

感谢您为保障平台安全所作的贡献。
