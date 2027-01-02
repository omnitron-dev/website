---
sidebar_position: 3
id: "zh/utilities/cuid"
slug: "/zh/docs/utilities/cuid"
title: "cuid 唯一标识符"
description: "适用于分布式系统的抗碰撞、URL 安全唯一 ID。"
locale: "zh"
canonicalId: "utilities/cuid"
canonicalSha256: "0e7fd10cf9773a35"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

快速、抗碰撞的唯一标识符生成器。生成的 ID 具备 URL 安全性、不透明性且无序，非常适合需要无协调 ID 生成的分布式系统。

已针对 `packages/cuid/src/` 验证。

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
- `isCuid(id)` — 低开销的有效性校验（首字符为 `a-z`，其余为 `[a-z0-9]`，长度 2–32）。
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — 返回一个按自定义长度 / 指纹 / 计数器种子生成 ID 的闭包。如果生成的 ID 需要使用 `isCuid()` 进行校验，请将 `length` 保持在 `2..32` 范围内（超过 `32` 的值会超出 `isCuid()` 的最大长度限制）。

## 属性 {#properties}

| 属性 | 值 |
| -------- | ----- |
| 长度 | 16 个字符（默认值；可通过 `createOptimizedCuid` 配置） |
| 字符集 | `[a-z0-9]`（URL 安全，不区分大小写） |
| 基于时间种子 | 是 — 使用 `Date.now()` 和进程内计数器作为哈希输入，但输出为 SHA3-512 摘要，**而非**字面量时间前缀 |
| 抗碰撞性 | 基于时间 + 每次调用盐值 + 单调计数器 + 进程内指纹的哈希 |
| 可预测性 | 否 — 加盐哈希输出 |
| 速度 | 在现代 CPU 上约 300 万个 ID/秒 |

## 格式 {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

首字符为随机的 `a–z` 字母；其余部分为时间戳、每次调用盐值、单调计数器与进程内指纹经过 base36 编码的 SHA3-512 摘要。其中**不包含**可解析还原的字面量时间或计数器子串——ID 完全无序。

## 何时使用 cuid {#when-to-use-cuid}

- **分布式主键** — 在客户端生成并发送至服务端，无需协调往返。
- **面向公众的 ID** — 足够短小适合用于 URL，且足够不透明，不会泄露顺序或规模信息。
- **不透明、无协调标识符** — 无需中心化分配器即可在任意位置生成，且不会泄露行数或插入顺序。

## 何时不应使用 cuid {#when-not-to-use-cuid}

- **密码学随机性** — cuid 具备抗碰撞性，但不具备密码学随机性。对于会话令牌或 API 密钥，请使用 `crypto.randomBytes`。
- **按字典序时间可排序的键** — 输出是加盐哈希，而非可排序的时间前缀。按 cuid 排序**不会**得到时间先后顺序。如需此特性，请使用 snowflake 或 ULID 方案。
- **数值型 ID** — cuid 是字符串。如果需要整型主键，请使用类 snowflake 方案。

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

客户端生成键，并在网络错误时使用相同的键重试——服务端据此进行去重。

### 数据库默认值 {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

大多数仓储层（repository）默认将 ID 列设为 cuid；在插入数据时几乎不需要手动生成。

## 性能 {#performance}

| 场景 | 吞吐量 |
| -------- | ---------- |
| 单线程现代 CPU | 约 300 万个 ID/秒 |
| 热循环内（无 I/O） | 约 500 万+ 个 ID/秒 |
| 跨进程（进程内计数器重置） | 线性扩展，无锁竞争 |

从调用方视角来看，生成器是无状态的——跨调用不存在锁竞争。

## 在技术栈中的应用 {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — 客户端关联与请求标识符（该包在 `v0.4.48` 中的内部使用方）。
- **应用代码** — URL 安全、便于人工分享的 ID（比 36 个字符的 UUID 更短）。服务端的 Titan/Omnitron 包使用 `@omnitron-dev/titan/utils` 中的 `generateUuidV7()` 或 `node:crypto` UUID 作为存储行和内部 ID，而不依赖 `@omnitron-dev/cuid`。

## 另请参阅 {#see-also}

- [common](./common.md) — 同级工具包（谓词、Promise 等）
- [Titan 数据库](../titan/modules/database.mdx) — cuid 的主要使用场景
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) — 当抗碰撞性不足以满足需求时的密码学替代方案
