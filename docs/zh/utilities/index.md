---
sidebar_position: 1
id: "zh/utilities/index"
slug: "/zh/docs/utilities"
title: "概览"
description: "选择用于 Promise、ID、事件、二进制数据或可搜索知识库的工具包。"
locale: "zh"
canonicalId: "utilities/index"
canonicalSha256: "ddee5bebb7502fc8"
---

# 工具包 {#utilities}

这些包可以单独安装，并共享相同的 Omnitron 发行版本号。请根据你的应用需求选择相应的包。

| 任务 | 包 | 提供的能力 |
| --- | --- | --- |
| 协调异步任务 | [Common](./common.md) | Promise 辅助函数、有界并发控制、类型谓词和数据结构 |
| 生成 URL 安全的标识符 | [Cuid](./cuid.md) | 抗碰撞的字符串 ID |
| 在进程内投递事件 | [EventEmitter](./eventemitter.md) | 支持并行、串行和归约模式的监听器 |
| 为存储或传输编码值 | [MessagePack](./msgpack.md) | 支持为额外类型注册扩展的二进制序列化 |
| 为代码库建立搜索索引 | [KB](./kb.md) | 源码提取、索引构建与查询 |

## 使用场景 {#where-theyre-used}

Titan Events 使用 EventEmitter 作为其事件总线。Netron 的数据包序列化器使用 MessagePack 进行二进制 RPC 传输。Omnitron CLI 通过 `omnitron kb mcp` 向智能体开放 KB 搜索与索引能力。

## 独立使用 {#standalone-use}

要在 Node.js 项目中对数据进行往返编解码，请安装编解码器包并导入它的两个核心操作。

```bash
pnpm add @omnitron-dev/msgpack
```

```typescript
import { encode, decode } from '@omnitron-dev/msgpack';

const bytes = encode({ status: 'ready' });
const record = decode(bytes);
```

包管理器会自动安装该编解码器的运行时依赖，包括 Common。[包索引](../reference/packages.md)列出了其他平台包及其各自职责。
