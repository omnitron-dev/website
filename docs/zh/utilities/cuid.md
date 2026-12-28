---
sidebar_position: 3
id: "zh/utilities/cuid"
slug: "/zh/docs/utilities/cuid"
title: "cuid 唯一 ID 生成器"
description: "面向分布式系统的抗碰撞、URL 安全唯一 ID 生成器。"
locale: "zh"
canonicalId: "utilities/cuid"
canonicalSha256: "25cf93fce29bdeb8"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

快速、抗碰撞的唯一标识符生成器。URL 安全、不透明且无序，适用于需要无协调生成 ID 的分布式系统。

已基于 `packages/cuid/src/` 验证。

## API {#api}

```typescript
import { cuid, isCuid, createOptimizedCuid } from '@omnitron-dev/cuid';

const id = cuid();             // e.g. 'k3j7v0a8z4m1qp9x'
isCuid(id);                    // true

// Custom-length / pre-seeded factory:
const makeId = createOptimizedCuid({ length: 24 });
const longId = makeId();
```

- `cuid()` — 生成一个 ID（默认 16 个字符）。
- `isCuid(id)` — 轻量级有效性校验（首字符为 `a-z`，其余为 `[a-z0-9]`，长度 2–32）。
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — 返回一个闭包，用于生成自定义长度、指纹或计数器种子的 ID。

## 属性 {#properties}

| 属性 | 值 |
| ---- | -- |
| 长度 | 16 个字符（默认；可通过 `createOptimizedCuid` 配置） |
| 字符集 | `[a-z0-9]`（URL 安全，不区分大小写） |
| 时间种子 | 是 — `Date.now()` 与进程级计数器共同输入哈希，但输出为 SHA3-512 摘要，**并非**字面时间前缀 |
| 抗碰撞性 | 对时间 + 每次调用盐值 + 单调计数器 + 进程级指纹进行哈希 |
| 可预测性 | 否 — 加盐哈希输出 |
| 速度 | 在现代 CPU 上约 300 万个 ID/秒 |

## 格式 {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

首字符为随机 `a–z` 字母；其余部分是对时间戳、每次调用盐值、单调计数器和进程级指纹计算 SHA3-512 摘要后的 base36 编码。其中**没有**可以反向解析的字面时间或计数器子串——生成的 ID 完全无序。

## 何时使用 cuid {#when-to-use-cuid}

- **分布式主键** — 在客户端生成并发送至服务端，无需协调往返。
- **公开可见的 ID** — 足够短以便用于 URL，足够不透明以避免泄露排序或规模信息。
- **不透明、无协调的标识符** — 可在任意位置生成，无需中心化分配器，也不会泄露行数或插入顺序。

## 何时不使用 cuid {#when-not-to-use-cuid}

- **密码学随机性** — cuid 具有抗碰撞性，但不具备密码学随机性。对于会话令牌或 API 密钥，请使用 `crypto.randomBytes`。
- **按字典序时间可排序的键** — 输出为加盐哈希，而非可排序的时间前缀。按 cuid 排序**不会**得到时间先后顺序。如有此需求，请使用 snowflake 或 ULID 方案。
- **数值型 ID** — cuid 是字符串。如果需要整型主键，请使用 snowflake 风格的方案。

## 示例 {#examples}

### 为实体生成 ID {#generate-ids-for-entities}

```typescript
import { cuid } from '@omnitron-dev/cuid';

interface User {
  id:    string;
  email: string;
  // ...
}

const user: User = {
  id:    cuid(),
  email: 'a@b.c',
};
```

### 请求 ID {#request-ids}

```typescript
const requestId = cuid();
logger.info({ requestId }, 'incoming request');
```

### 幂等键 {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

客户端生成一个键，在发生网络错误时使用相同的键重试——服务端据此进行去重。

### 数据库默认值 {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

大多数仓储（Repository）默认将 ID 列设为 cuid；在执行插入操作时几乎不需要手动生成。

## 性能 {#performance}

| 场景 | 吞吐量 |
| ---- | ------ |
| 单线程现代 CPU | 约 300 万个 ID/秒 |
| 热循环内（无 I/O） | 约 500 万+ 个 ID/秒 |
| 跨进程（进程级计数器重置） | 线性扩展，无锁竞争 |

从调用方视角来看，生成器是无状态的——跨调用不存在锁竞争。

## 在技术栈中的使用位置 {#where-its-used-in-the-stack}

- **`titan-database`** — 仓储主键的默认值。
- **Omnitron** — 内部请求 ID、进程 ID、运行 ID。
- **`titan-pm`** — 工作进程池 ID。
- **`titan-events`** — 消息 ID。

## 另请参阅 {#see-also}

- [common](./common.md) — 同级工具库（谓词、Promise 等）
- [titan-database](../titan/modules/database.mdx) — cuid 的主要使用场景
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) — 当仅靠抗碰撞性不够时的密码学替代方案
