---
sidebar_position: 1
id: "zh/foundations/principles"
slug: "/zh/docs/foundations/principles"
title: "设计原则"
description: "覆盖全栈的隐私保护、所有权归属、共享契约与可追溯运维。"
locale: "zh"
canonicalId: "foundations/principles"
canonicalSha256: "c70e19e0e5eac7e5"
---

# 设计原则 {#principles}

Omnitron 将应用代码与运维管理整合为一个可自行托管与审查的系统。隐私、安全与可靠运行共同塑造了它的系统边界。

## 明确所有权归属 {#keep-ownership-explicit}

系统的运行位置、数据存储位置以及控制权限完全由运维方自行决定，不依赖任何强制性的厂商控制平面。运维遥测数据通过已配置的存储与集群连接服务于运维方。

清晰记录外部连接、区分应用权限与运维权限，并让发布和恢复结果保持可见。这些都是明确的工程契约，而非“仅靠自托管就能保证系统安全”的空头承诺。有关边界的详细说明，请参阅[隐私与所有权指南](./privacy.md)。

## 共享契约 {#share-contracts}

Netron 客户端无需生成客户端 SDK 即可直接针对服务接口进行编译。请将这些类型保存在共享包中，或使用仅类型导入（type-only imports）。当独立部署的调用方需要不同行为时，应对契约进行版本管理。

TypeScript 类型签名只是编译期约束。在运行时，仍必须校验输入参数、对调用方进行身份认证，并对每项受保护的操作执行权限校验。序列化不能替代这些安全检查。

## 显式组合 {#compose-explicitly}

在模块中显式声明提供者（providers）、导入项与导出项。当具体实现可能发生变化时，请使用注入令牌（injection tokens）。配置与日志功能默认作为核心模块注册，其余能力则按需启用。

模块间的依赖关系依然至关重要。分布式锁需要依赖 Redis；数据库模块需要驱动与可用的连接。在组合系统之前，请先阅读[模块图谱](../titan/modules/module-map.mdx)。

Titan 支持可选的文件系统自动发现机制，但显式注册模块会让启动依赖关系更易于审查。

## 让生命周期可观测 {#make-lifecycle-observable}

服务在初始化和启动阶段获取资源，并在关闭阶段释放资源。请设置合理的超时时间，确保关闭过程不会破坏正在处理中的请求与任务。除了正常路径外，还应测试启动失败和关闭中断的场景。

[生命周期参考](../titan/application/lifecycle.md)详细说明了执行顺序。请避免依赖互不相关的提供者之间具体的交错执行顺序。

## 将运行时与进程监管分离 {#separate-runtime-from-supervision}

Titan 应用本质上就是一个普通进程，请根据您的部署环境选择合适的进程监管工具。当您需要项目管理模型、基础设施管理、发布工作流或远程运维能力时，再引入 Omnitron。

CLI 和 Web 控制台都使用守护进程的 RPC 服务。运维访问拥有独立的身份与权限体系；共用同一传输通道并不意味着所有调用方都享有相同的权限。

## 如实反馈执行结果 {#report-what-happened}

返回带类型的错误，记录足以排查故障的上下文日志，同时避免在对外响应中暴露敏感信息。服务就绪（readiness）、进程成功启动与部署成功是完全不同的状态声明，应在各自所属的层级分别进行验证。

关于部署实践，请继续阅读[生产环境就绪指南](../deployment/production-readiness.md)。
