---
sidebar_position: 6
id: "zh/titan/identifiers"
slug: "/zh/docs/titan/identifiers"
title: "标识符"
description: "该选用哪种 ID 生成器，以及为什么默认采用按时间排序的方案。"
locale: "zh"
canonicalId: "titan/identifiers"
canonicalSha256: "a6d40fd7ca7ac7f2"
---

# 标识符 {#identifiers}

`@omnitron-dev/titan/utils` 内置了八种 ID 生成器。它们在保证的特性上各不相同，而当 ID 用作数据库键时，这些差异尤为关键。

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — 存储行的默认选择 {#generateuuidv7--the-default-for-stored-rows}

遵循 RFC 9562 标准的 UUIDv7：包含 48 位毫秒级时间戳、12 位计数器以及 74 位随机数。由此带来两个特性，两者都颇具价值。

**作为字符串即可按创建时间排序。** `01a07bd1-66a7-7c7a-…` — 前缀十六进制部分即为时间戳，因此字典序就是时间顺序。以其为键的 B-tree 会向一侧追加写入，而不是随机分散写入各个页面——这正是热点叶子页与零散索引之间的区别。UUIDv4 主键则白白放弃了这种局部性。

**在进程内单调递增。** 同一毫秒内，计数器会递增（每毫秒 4096 个）。计数器溢出时，时间戳会前进 1 毫秒而不是重复——因此即使在超出时钟精度的突发请求下，顺序依然保持不变。

实测而非推测：连续调用 20,000 次的结果天然有序，且无重复。

随机性来自 `node:crypto`，从一个 640 字节的缓冲池中抽取，大约每生成 64 个 ID 重新填充一次，因此在突发调用时只需付出一次系统调用开销，而非六十四次。

`generateUuid()` 是该函数的别名。建议优先使用显式名称——在大多数人看来，单独的 `Uuid` 通常意味着“v4”，而版本号正是这里的关键所在。

## 其余生成器 {#the-rest}

| 函数 | 格式 | 用途 |
| --- | --- | --- |
| `generateResolutionId()` | `res_` + 32 位十六进制字符（基于 v7） | 单次 DI 解析 — 同样按时间排序 |
| `generateConnectionId()` | `conn_` + 16 位十六进制字符 | 传输连接 |
| `generateTraceId()` | 32 位十六进制字符 | W3C Trace Context trace-id |
| `generateSpanId()` | 16 位十六进制字符 | W3C Trace Context span-id |
| `generateLockValue()` | 32 位十六进制字符 | 分布式锁的防护值（fencing value） |
| `generatePrefixedId(prefix)` | `<prefix>_` + 16 位十六进制字符 | 任何其他需要可读标签的场景 |

trace 与 span 的长度并非风格选择：W3C Trace Context 规范将它们固定为 16 字节和 8 字节，因此任何其他长度的值都会被该请求头的接收方拒绝。

`generateLockValue()` 刻意采用随机生成而非按时间排序。释放锁时会比对锁值是否相等——关键在于确保无人能够猜测或重构该值，而有序性反而会诱导他人尝试推测。

## 如何选择 {#choosing}

凡是要写入数据表的数据，一律使用 `generateUuidV7()`。对于仅存在于内存中或日志行里的对象，使用带前缀的十六进制 ID，这样人工排查时能直观看出对象类型。trace 和 span 辅助函数则仅用于其对应协议。

如果需要比 UUID 更短且 URL 安全的 ID（例如分享链接或公开句柄），请参阅 [`@omnitron-dev/cuid`](../utilities/cuid.md)：它仅需 16 个 base36 字符（UUID 为 36 个），且不含连字符，无需转义，也不会在双击选中时被截断。

你放弃的是有序性，其中的原因值得准确说明。cuid **确实**内嵌了 base36 时间戳——但它位于一个随机首字母之后，因此连续生成的 ID 并不会按时间先后排序。实测表明：连续生成 5,000 个 cuid 的结果是无序的，而 20,000 个 UUIDv7 则天然有序。

同时你也会放弃标准*格式*：即 Postgres 中的 `uuid` 列类型，以及所有能识别该格式的工具。

因此：当 ID 需要由人阅读或输入时使用 cuid，当 ID 用作键时使用 `generateUuidV7()`。
