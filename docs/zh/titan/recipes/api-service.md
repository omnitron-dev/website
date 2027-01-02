---
sidebar_position: 2
id: "zh/titan/recipes/api-service"
slug: "/zh/docs/titan/recipes/api-service"
title: "API 服务栈"
description: "使用显式的身份认证、缓存、健康检查与监控埋点边界编排 API 基础设施。"
locale: "zh"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "b357f04172e32e06"
---

# API 服务栈 {#api-service-stack}

本方案为 API 应用编排所需的服务提供者。仅导入这些模块并不会暴露 HTTP 服务器、对请求进行授权或为每个方法注入监控埋点。应用必须将这些提供者连接到自身的服务与传输路径中。

## 结构概览 {#shape}

| 需求 | 实现边界 |
| --- | --- |
| 身份认证 | 配置 Netron 认证与应用授权；`titan-auth` 提供验证原语 |
| 数据库 | 提供连接、schema 与仓储策略 |
| 缓存 | 从本地缓存起步；共享 L2 缓存需要实现 `IL2CacheAdapter` |
| 速率限制 | 基于经过验证的调用方身份派生键值进行校验；共享存储必须实际处于连接状态 |
| 健康检查 | 注册依赖指示器，并显式暴露所需的 HTTP 探针路由 |
| 指标 | 记录应用观测数据并选择历史存储；可选的文本格式输出需单独配置 |

## 架构 {#architecture}

```mermaid
flowchart LR
  Client[Client] --> Boundary[Configured Netron authentication]
  Boundary --> API[Application authorization and service methods]
  API --> Limit[RateLimitService]
  API --> Cache[Local cache]
  API --> DB[DatabaseManager and repositories]
  API --> Metrics[MetricsService]
  Limit --> Redis[(Configured Redis client)]
  DB --> PG[(PostgreSQL)]
  Metrics --> History[(Selected metric history store)]
  Probe[Application HTTP probe route] --> Health[HealthService indicators]
```

应用负责实现从请求处理到速率限制、缓存与指标之间的调用链路。请为就绪策略所需的依赖配置健康检查指示器；导入模块并不会自动注册所有依赖。

## `AppModule` {#appmodule}

此提供者配置假设 PostgreSQL 与 Redis 均已可用。配置中使用了内存缓存和内存指标历史存储，以便显式控制它们的生命周期。

```typescript
import { Module } from '@omnitron-dev/titan';
import { LoggerModule } from '@omnitron-dev/titan/module/logger';
import { TitanRedisModule } from '@omnitron-dev/titan-redis';
import { TitanDatabaseModule } from '@omnitron-dev/titan-database';
import { TitanCacheModule } from '@omnitron-dev/titan-cache';
import { TitanRateLimitModule } from '@omnitron-dev/titan-ratelimit';
import { TitanHealthModule } from '@omnitron-dev/titan-health';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    LoggerModule.forRoot({ level: 'info', redact: ['password', 'token'] }),
    TitanRedisModule.forRoot({
      config: { host: 'localhost', port: 6379, db: 0 },
    }),
    TitanDatabaseModule.forRoot({
      connection: {
        dialect: 'postgres',
        connection: process.env.DATABASE_URL!,
      },
    }),
    TitanCacheModule.forRoot({ maxSize: 5_000, defaultTtl: 60, evictionPolicy: 'lru' }),
    TitanRateLimitModule.forRoot({
      storageType: 'redis',
      strategy: 'sliding-window',
      defaultLimit: 100,
      defaultWindowMs: 60_000,
    }),
    TitanHealthModule.forRoot({
      enableMemoryIndicator: true,
      enableEventLoopIndicator: true,
      timeout: 3_000,
    }),
    TitanMetricsModule.forRoot({
      appName: 'my-api',
      collection: { process: true, system: false, interval: 10_000 },
      storage: { type: 'memory', batchSize: 500, flushInterval: 10_000 },
    }),
  ],
})
export class AppModule {}
```

请在启动前校验必需的配置。在暴露监听器之前，先注册应用的服务提供者并配置其 [Netron 身份认证](../netron/authentication.md)。有关验证配置请参阅 [auth](../modules/auth.mdx)；仅导入该模块并不会对 Netron 调用进行身份认证。

当配置了 `storageType: 'redis'` 时，速率限制工厂会使用默认的 Redis 服务。如果未注册默认的 Titan Redis 客户端，该工厂会直接抛出异常（它**不会**回退到内存模式），因此在使用基于 Redis 的速率限制之前，请先注册 `TitanRedisModule`。Redis 客户端名称不会隐式分配给其他模块。如需添加 SQL 指标持久化，请遵循 [存储适配器契约](../modules/metrics.mdx#storage-and-commit-boundaries)。

## 典型的 `@Service` {#a-typical-service}

服务可以一次性创建此读取器，并在完成授权和速率限制检查后调用它。调用方负责提供缓存、指标提供者和仓储查询方法；该辅助函数属于应用层代码，而非 Titan 导出的 API。

```typescript
import { createCacheGetOrSet, type ICache } from '@omnitron-dev/titan-cache';
import type { IMetricsService } from '@omnitron-dev/titan-metrics';

export function createCachedReader<T>(
  cache: ICache<T>,
  metrics: IMetricsService,
  load: (id: string) => Promise<T>,
) {
  const getOrSet = createCacheGetOrSet(cache);
  return async (id: string): Promise<T> => {
    const started = performance.now();
    const labels = { app: 'my-api', operation: 'read' };
    try {
      return await getOrSet(`record:${id}`, () => load(id), { ttl: 60 });
    } finally {
      metrics.recordTyped('histogram', 'api_read_duration_seconds', labels,
        (performance.now() - started) / 1000);
    }
  };
}
```

对于依赖租户的结果，请将经过验证的租户信息包含在缓存键中，并在返回数据前强制执行仓储的访问策略。切勿将结果缓存在不同可见性权限的调用方所共享的键下。写入成功后，应使受影响的缓存键失效。该辅助函数仅在自身实例范围内合并并发加载请求；它既不是分布式事务，也不是幂等性账本。

`recordTyped` 会更新指标注册表并将历史采样加入队列。而 `@Metrics` 则需要调用 `attachMetricsService(instance, service)`，且仅更新指标注册表。`collection.rpc` 并不会自动安装上述任何一种路径。

## 跨模块集成注意事项 {#cross-module-wiring-notes}

| 关注点 | 所需集成配置 |
| --- | --- |
| 共享缓存 | 实现/提供 `IL2CacheAdapter`；原生的 `ioredis` 客户端无法满足缓存适配器契约 |
| 数据库健康检查 | 通过适配器提供 `execute`、`raw` 或 `query` 方法；不能直接传入 Kysely 对象 |
| Redis 健康检查 | 显式将选定的客户端传入健康检查指示器 |
| JWT 吊销 | 验证缓存过期并不等同于令牌吊销；需单独实现所需的吊销/会话策略 |
| 方法认证装饰器 | `@RequireAuth` 需要 `__authMiddleware__` 以及带有请求头的类请求参数；任意 RPC 参数无法提供该上下文 |
| 速率限制装饰器 | 解析 `__rateLimitService__` 或环境中配置的服务；如果服务缺失，则会直接放行调用。请使用经过验证的身份生成限流键 |
| 健康检查端点 | `HealthService` 负责提供检查结果；具体 HTTP 状态码、访问控制以及存活/就绪策略由应用路由自行决定 |
| 清理流程 | 停止生产者并等待持久化完成；显式调用 [生命周期契约](../modules/lifecycle-reference.mdx) 要求的清理方法 |

## 生产环境检查清单 {#production-checklist}

- 验证已认证客户端的请求路径以及对未授权操作的拒绝行为。
- 通过服务完整验证缓存未命中、写入、失效以及租户隔离逻辑。
- 使用真实的共享后端跨多个应用实例验证速率限制效果。
- 注册并测试依赖项的健康检查指示器；切勿仅凭内存检查结果来判定服务就绪状态。
- 记录、刷写并查询一个已知指标；基于内存的历史记录会在重启后丢失。
- 使用选定的存储和连接所有者测试优雅停机与恢复流程。

这些模块中没有内置的 `/metrics`、`/healthz` 或 `/readyz` HTTP 监听器。请根据部署实际需要自行暴露并保护这些路由。

## 另请参阅 {#see-also}

- [Worker 集群](./worker-fleet.md) — 适用于异步任务而非请求处理器的工作负载
- [可观测性技术栈](./observability-stack.md) — 指标之外的能力：链路追踪与用于跨 Pod 传输的 telemetry-relay
- [多租户 SaaS](./multi-tenant-saas.md) — 在此技术栈基础上扩展基于 RLS 的租户隔离
