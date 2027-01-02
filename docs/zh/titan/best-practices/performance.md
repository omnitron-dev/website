---
sidebar_position: 4
id: "zh/titan/best-practices/performance"
slug: "/zh/docs/titan/best-practices/performance"
title: "性能"
description: "Titan 应用在哪些地方获得或损耗延迟与吞吐量。"
locale: "zh"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "aa17cdc578ce6dee"
---

# 性能 {#performance}

Titan 的框架开销很小。绝大多数性能问题出在你的业务代码或外部依赖中。本页介绍框架自身占用的开销——以及需要由你把控的部分。

## 框架的耗时分布 {#where-the-framework-spends-time}

每次 Netron 调用，框架额外增加的开销如下：

| 步骤 | 典型耗时 |
| ---- | -------- |
| 传输接收 + 解码 | 5–15 µs |
| 服务描述符查找 | <1 µs |
| 校验（典型 schema） | 1–5 µs |
| 方法分发 | <1 µs |
| 结果编码 + 传输发送 | 5–15 µs |

每次调用的框架总开销大约为 15–40 µs。

对于只执行单次数据库查询的方法，瓶颈在数据库——框架开销几乎可以忽略不计。对于什么都不做的方法（例如健康检查），框架开销则占主导地位。切忌优化错层级。

## 需要由你把控的部分 {#whats-on-you}

### 数据库查询 {#database-queries}

最常见的单一性能问题。常见模式包括：

- **N+1 查询。** 先加载列表，再为每一项单独执行一次查询。应改用联表查询（join）或批量加载。
- **缺少索引。** 大表上的查询缓慢。请进行性能分析并为热点路径添加索引。
- **过度查询（Over-fetching）。** 只需要三个字段却对宽表执行 SELECT *。应显式指定投影字段。

框架在这方面帮不上忙。`titan-database` 暴露了 Kysely，请编写高效的查询。

### 校验开销 {#validation-overhead}

预编译校验器速度很快（1–5 µs），但并非零开销。对于极高频的热点路径：

- 保持 schema 精简。
- 避免昂贵的校验精炼（例如 `z.string().refine(asyncCheck)`）。
- 对于受信任的内部调用，可跳过 `@Validate`（TypeScript 已经在编译期强制约束了类型）。

### 日志记录 {#logging}

每条日志的开销包括：

- 格式化耗时约 1 µs（使用 pino）。
- 写入传输目标（transport）耗时约 5–10 µs。
- 如果还运行了处理器（processor），耗时会更高。

在紧凑循环中，每秒 1000 行日志尚可接受；每秒 100 万行则不可接受。应将循环内的日志级别提升为 `trace`（生产环境中默认关闭）或采用采样记录。

### 缓存 {#cache}

对于读多写少的服务，这是收益最大的一项优化。使用带 LRU 层级的 `titan-cache`：

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable` 接受以**秒**（而非毫秒）为单位的 `ttl`，以及用于生成缓存键的 `keyGenerator`。95% 的缓存命中率可以将数据库负载降低 20 倍，这点配置代价完全值得。

## 性能度量 {#measuring}

无法度量，就无法优化。

### 单方法延迟 {#per-method-latency}

当服务方法使用来自 `@omnitron-dev/titan-metrics` 的 `@TrackMetrics` 注解时，`titan-metrics` 会输出按 `method` 打标的 `rpc_request_duration_seconds` 直方图，以及 `rpc_requests_total` 计数器。请重点关注 p99 / p99.9——平均值会掩盖长尾行为。

### 单次调用性能剖析 {#per-call-profiling}

对于特定的慢方法，可以将子操作包裹在子 Span 中，使追踪上下文能够透传到每个子操作：

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)` 返回一个子 `TraceContext`；`withTrace` 则为被包裹的任务安装该上下文。Titan 的追踪层仅负责上下文透传——Span 的计时与导出由叠加在其上的遥测层（中继模块或 OTel 接收端）负责，从而展示时间究竟消耗在哪里。

### 进程级性能剖析 {#process-level-profiling}

Node.js 内置了 CPU 性能剖析功能：

```bash
node --prof src/main.js
```

用于查找整个应用中的热点函数。结合 `--prof-process` 可生成人类可读的输出。

若需在生产环境中安全地进行性能剖析，请使用 `clinic.js` 或 `0x`。

## 纵向扩展与横向扩展 {#scaling-vertically-vs-horizontally}

单个 Titan 应用在配置适中的机器上即可轻松应对每秒数千次调用。当需要更高吞吐时：

- **纵向扩展。** 升级更高配置的机器，并通过 `titan-pm` 增加工作进程数。
- **横向扩展。** 在负载均衡器后部署更多实例。

两种方式均可。框架默认是无状态的（单例只持有基础设施组件，而非请求状态），因此横向扩展是一条非常顺畅的路径。

## 反模式 {#anti-patterns}

- **过早优化。** 不要对尚未度量的部分进行调优。
- **缓存一切。** 这会增加系统复杂度并引入缓存失效相关的缺陷。仅缓存热点路径。
- **在 Node 内部自行创建线程。** 对于真正的 CPU 密集型任务，请通过 `titan-pm` 使用工作线程，不要在服务代码中直接使用原生的 `Worker`。
- **庞大的单例状态。** 单例中存放 1 GB 的缓存就意味着 1 GB 的堆内存占用。请改用外部缓存（Redis 层）或有界 LRU 缓存。

## 延伸阅读 {#read-also}

- [titan-cache](../modules/cache) — 缓存策略。
- [titan-pm](../modules/pm) — 用于 CPU 密集型任务的工作线程池。
- [弹性 / 超时控制](../resilience/timeout.md) — 为外部调用设置边界。

[最佳实践](/zh/docs/titan/best-practices)汇总了关于服务结构、错误处理、可观测性与性能的指南。
