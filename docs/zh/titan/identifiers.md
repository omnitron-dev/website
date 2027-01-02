---
sidebar_position: 6
id: "zh/titan/identifiers"
slug: "/zh/docs/titan/identifiers"
title: "标识符"
description: "如何选择适合的 ID 生成器，以及为什么默认采用按时间排序的方案。"
locale: "zh"
canonicalId: "titan/identifiers"
canonicalSha256: "37700843c917e017"
---

# 标识符 {#identifiers}

`@omnitron-dev/titan/utils` 内置了八个 ID 生成器。它们各自提供的保证不同，而当 ID 用作数据库主键时，这些差异尤为关键。

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — 存储行的默认选择 {#generateuuidv7--the-default-for-stored-rows}

这是符合 RFC 9562 规范的 UUIDv7：由 48 位毫秒级时间戳、4 位版本号、12 位计数器、2 位变体标识和 62 位随机数构成（共 128 位）。由此带来了两个非常有价值的性质。

**作为字符串即可按创建时间排序。** `01a07bd1-66a7-7c7a-…` —— 开头的十六进制字符就是时间戳，因此字典序即时间顺序。以它作为键的 B-tree 会向单侧追加写入，而不是随机写入各个页面；这正是热叶子页与分散索引之间的区别。而 UUIDv4 主键则白白放弃了这种局部性。

**在进程内单调递增。** 在同一毫秒内，计数器会递增（每毫秒最多 4096 个）。若计数器溢出，时间戳会加 1 而非重复——因此即使突发请求速度超过时钟精度，顺序依然能够保持。

实测而非推测：连续调用 20,000 次生成的结果天然有序，且无任何重复。

随机性来自 `node:crypto`，从一个 640 字节的缓冲池中抽取，大约每生成 64 个 ID 重新填充一次，因此在突发调用时只需一次系统调用，而非 64 次。

`generateUuid()` 是它的别名。建议优先使用显式名称——对大多数人来说，单独的 `Uuid` 通常会被理解为“v4”，而这里的重点恰恰在于版本号。

## 其余生成器 {#the-rest}

| 函数                         | 格式                           | 用途                                  |
| ---------------------------- | ------------------------------ | ------------------------------------- |
| `generateResolutionId()`     | `res_` + 32 位十六进制（源自 v7） | 单次 DI 解析——同样按时间排序          |
| `generateConnectionId()`     | `conn_` + 16 位十六进制        | 传输连接                              |
| `generateTraceId()`          | 32 位十六进制                  | W3C Trace Context trace-id            |
| `generateSpanId()`           | 16 位十六进制                  | W3C Trace Context span-id             |
| `generateLockValue()`        | 32 位十六进制                  | 分布式锁的防护值（fencing value）     |
| `generatePrefixedId(prefix)` | `<prefix>_` + 16 位十六进制    | 其他需要可读标签的场景                |

trace 和 span 的长度并非出于风格偏好：W3C Trace Context 将它们固定为 16 字节和 8 字节，因此任何其他长度的值都会被该请求头的各个解析方拒绝。

`generateLockValue()` 特意设计为随机而非按时间排序。释放锁时需要比对锁值是否相等——关键在于确保无人能够猜测或重构该值，而有序性反而会给人提供可乘之机。

## 如何选择 {#choosing}

任何需要存入数据库表的数据都应使用 `generateUuidV7()`。对于存在于内存中或日志行里的对象，使用带前缀的十六进制 ID，这样人工阅读时能直观看出它的类型。trace 和 span 辅助函数仅用于其对应的协议。

如果需要比 UUID 更短且 URL 安全的 ID——例如分享链接或公开句柄——请参阅 [`@omnitron-dev/cuid`](../utilities/cuid.md)：它仅包含 16 个 base36 字符（而 UUID 有 36 个字符），且没有在双击选中时容易漏掉或需要转义的连字符。

你放弃的是有序性，其中的原因值得明确说明。`cuid()` 会将 `Date.now()`（连同盐值、计数器和主机指纹）输入 SHA3-512，然后输出一个随机首字母及该哈希摘要的 base36 片段——ID 中并未嵌入时间戳子串，因此连续生成的 ID 无法按时间先后排序。实测结果：连续生成的 5,000 个 ID 是无序的，而 20,000 个 UUIDv7 则天然有序。

同时你也会放弃原有的*格式*：例如 Postgres 中的 `uuid` 列类型，以及所有能够识别该格式的工具。

因此：当 ID 需要由人阅读或输入时使用 cuid；当它作为主键使用时选择 `generateUuidV7()`。
