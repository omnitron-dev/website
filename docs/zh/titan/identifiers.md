---
sidebar_position: 6
id: "zh/titan/identifiers"
slug: "/zh/docs/titan/identifiers"
title: "标识符"
description: "在不同场景下该选用哪种 ID 生成器，以及为什么默认采用按时间排序的格式。"
locale: "zh"
canonicalId: "titan/identifiers"
canonicalSha256: "6bdf5d9e12963497"
---

# 标识符 {#identifiers}

`@omnitron-dev/titan/utils` 提供了八个 ID 生成器。它们各自提供不同的保证，而这些差异在 ID 用作数据库键时最为关键。

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` —— 存储行的默认选择 {#generateuuidv7--the-default-for-stored-rows}

符合 RFC 9562 标准的 UUIDv7：包含 48 位毫秒级时间戳、4 位版本号、12 位计数器、2 位变体标识和 62 位随机数（总计 128 位）。由此带来了两个非常实用的特性。

**作为字符串即可按创建时间排序。** `01a07bd1-66a7-7c7a-…` —— 前导十六进制位即为时间戳，因此字典序就是时间顺序。以它为键的 B 树只会向一侧追加写入，而不是随机写入各个页；这正是热点叶子页与分散索引之间的差别。使用 UUIDv4 作为主键会白白放弃这种局部性。

**在进程内单调递增。** 同一毫秒内，计数器会递增（每毫秒支持 4096 个）。计数器溢出时，时间戳会向前推进一毫秒而非重复 —— 因此即使在超出时钟精度的突发调用下，有序性依然成立。

实测结果（而非推断）：连续调用 20,000 次，输出天然有序且无重复。

随机位来自 `node:crypto`，从一个 640 字节的缓冲池中提取，每生成约 64 个 ID 才重新填充一次；因此突发生成一批 ID 只需一次系统调用，而不是六十四次。

`generateUuid()` 是它的别名。建议优先使用显式名称 —— 单独的 `Uuid` 在大多数人看来意味着“v4”，而版本号恰恰是这里的重点。

## 其余生成器 {#the-rest}

| 函数 | 格式 | 用途 |
| --- | --- | --- |
| `generateResolutionId()` | `res_` + 32 位十六进制字符（基于 v7） | 单次 DI 解析 —— 同样按时间排序 |
| `generateConnectionId()` | `conn_` + 16 位十六进制字符 | 传输连接 |
| `generateTraceId()` | 32 位十六进制字符 | W3C Trace Context trace-id |
| `generateSpanId()` | 16 位十六进制字符 | W3C Trace Context span-id |
| `generateLockValue()` | 32 位十六进制字符 | 分布式锁的隔离值（fencing value） |
| `generatePrefixedId(prefix)` | `<prefix>_` + 16 位十六进制字符 | 其他需要可读标签的场景 |

trace 和 span 的长度并非风格偏好：W3C Trace Context 规范将其严格固定为 16 字节和 8 字节，任何其他长度的值都会被该请求头的所有消费端拒绝。

`generateLockValue()` 刻意采用随机生成而非按时间排序。释放锁时会对锁值进行等值比较 —— 关键在于无人能够猜测或推算出该值，而有序性反而会给攻击者提供可乘之机。

## 如何选择 {#choosing}

任何需要写入数据库表的数据都应使用 `generateUuidV7()`。对于仅存在于内存中或日志行里的对象，使用带前缀的十六进制 ID，方便阅读日志的人直观辨别对象类型。trace 和 span 辅助函数则仅用于对应的追踪协议。

如果需要比 UUID 更短且 URL 安全的 ID（例如分享链接、公开标识符），请参阅 [`@omnitron-dev/cuid`](../utilities/cuid.md)：它仅占 16 个 base36 字符（UUID 为 36 个字符），且不含连字符，无需转义，双击选中时也不会截断。

为此放弃的是有序性，具体原因值得说明清楚。cuid 确实嵌入了 base36 编码的时间戳 —— 但它位于一个随机前导字母之后，因此连续生成的 ID 无法按时间先后排序。实测：连续生成的 5,000 个 cuid 并非有序，而 20,000 个 UUIDv7 则天然有序。

同时放弃的还有*格式*兼容性：例如 Postgres 中的 `uuid` 列类型，以及所有能够识别 UUID 格式的工具。

简言之：需要给人阅读或手动输入的 ID 选用 cuid，用作键的 ID 选用 `generateUuidV7()`。
