---
sidebar_position: 4
id: "zh/titan/best-practices/performance"
slug: "/zh/docs/titan/best-practices/performance"
title: "性能"
description: "Titan 应用在延迟和吞吐量方面的优势与损耗所在。"
locale: "zh"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "9e8bf9f14f02c829"
---

# 性能 {#performance}

Titan 框架自身的开销很小。大多数性能问题都出在你的代码或依赖项中。本页介绍框架自身的开销构成，以及需要由你负责优化的部分。

## 框架耗时分布 {#where-the-framework-spends-time}

每次 Netron 调用中，框架增加的开销如下：

| 步骤 | 典型耗时 |
| ----------------------------- | ----------------- |
| 传输接收与解码 | 5–15 µs |
| 服务描述符查找 | <1 µs |
| 校验（典型模式） | 1–5 µs |
| 方法分发 | <1 µs |
| 结果编码与传输发送 | 5–15 µs |

每次调用的框架总开销大约为 15–40 µs。

对于只执行单次数据库查询的方法，数据库才是瓶颈——框架开销几乎可以忽略不计。对于什么都不做的方法（例如健康检查），框架开销则占主导地位。不要优化错了层级。

## 需要你优化的部分 {#whats-on-you}

### 数据库查询 {#database-queries}

最常见的单一性能问题。常见模式包括：

- **N+1 查询。** 先加载一个列表，然后为每一项单独发起一次查询。请使用联表查询（join）或批量加载。
- **缺少索引。** 大表上的慢查询。请进行性能分析，并为热点路径添加索引。
- **过度获取。** 在宽表上执行 SELECT *，而你实际只需要其中三列。请显式投影所需字段。

框架在此无能为力。`titan-database` 暴露了 Kysely；请编写高效的查询。

### 校验开销 {#validation-overhead}

预编译校验器速度很快（1–5 µs），但并非零开销。对于极高频的热点路径：

- 保持 schema 精简。
- 避免昂贵的细化校验（`z.string().refine(asyncCheck)`）。
- 对于受信任的内部调用，跳过 `@Validate`（TypeScript 已经在编译期强制约束了类型）。

### 日志记录 {#logging}

每条日志的开销如下：

- 格式化约 1 µs（使用 pino）。
- 写入传输目标约 5–10 µs。
- 如果运行了处理器，开销会更高。

在紧凑循环中，每秒输出 1000 条日志没有问题；但每秒 100 万条则不可接受。请将循环中的日志级别调整为 `trace`（在生产环境中关闭）或进行采样。

### 缓存 {#cache}

对于读多写少的服务，这是最立竿见影的优化手段。搭配 LRU 层级的 `titan-cache`：

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable` 接受以**秒**（而非毫秒）为单位的 `ttl`，以及用于生成缓存键的 `keyGenerator`。95% 的缓存命中率可将数据库负载降低 20 倍。这点额外代码非常值得。

## 性能度量 {#measuring}

无法度量，就无法优化。

### 单方法延迟 {#per-method-latency}

`titan-metrics` 默认会为每个方法输出一个 `rpc_request_duration_seconds` 直方图（带有 `method` 标签）。请重点关注 p99 / p99.9——平均值会掩盖长尾行为。

### 单次调用剖析 {#per-call-profiling}

对于特定的慢方法，可以将子操作包裹在子 Span 中，使追踪上下文传播到每一个操作：

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` 返回一个子 `TraceContext`；`withTrace` 会为被包裹的工作安装该上下文。Titan 的追踪层仅负责上下文传播——Span 计时与导出由叠加在其上的遥测层（relay 模块或 OTel 接收器）提供，正是它们展示了时间的具体消耗去向。

### 进程级剖析 {#process-level-profiling}

Node.js 内置了 CPU 剖析功能：

```bash
node --prof src/main.js
```

可用于查找整个应用中的热点函数。配合 `--prof-process` 使用可生成人类可读的输出。

如需在生产环境中安全地进行性能剖析，请使用 `clinic.js` 或 `0x`。

## 纵向扩展与横向扩展 {#scaling-vertically-vs-horizontally}

单个 Titan 应用在一台配置普通的机器上即可轻松处理每秒数千次调用。当你需要更高吞吐量时：

- **纵向扩展。** 使用更大规格的机器，并通过 `titan-pm` 增加 worker 数量。
- **横向扩展。** 在负载均衡器后方部署更多实例。

两种方式都可以。框架默认是无状态的（单例持有的是基础设施资源，而非请求状态）；横向扩展是最直接的路径。

## 反模式 {#anti-patterns}

- **过早优化。** 不要在没有度量的情况下盲目调优。
- **缓存一切。** 会增加复杂度并引入缓存失效 bug。只缓存热点路径。
- **在 Node 内部手动开启线程。** 对于真正的 CPU 密集型工作，请通过 `titan-pm` 使用 worker 线程。不要在服务代码中直接使用原生 `Worker`。
- **庞大的单例状态。** 单例中存放 1 GB 的缓存意味着 1 GB 的堆内存占用。请使用外部缓存（Redis 层）或有界 LRU。

## 延伸阅读 {#read-also}

- [titan-cache](../modules/cache) — 缓存策略。
- [titan-pm](../modules/pm) — 用于 CPU 密集型工作的 worker 池。
- [弹性 / 超时](../resilience/timeout.md) — 有界的外部调用。

[最佳实践](/zh/docs/titan/best-practices) 汇总了关于服务结构、错误处理、可观测性与性能的指南。
