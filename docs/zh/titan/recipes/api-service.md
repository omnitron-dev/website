---
sidebar_position: 2
id: "zh/titan/recipes/api-service"
slug: "/zh/docs/titan/recipes/api-service"
title: "API 服务栈"
description: "通过显式的认证、缓存、健康检查与监控埋点边界组合 API 基础设施。"
locale: "zh"
canonicalId: "titan/recipes/api-service"
canonicalSha256: "c99eacfb70c5a8b5"
---

# API 服务栈 {#api-service-stack}

本指南为 API 应用组合所需的提供者。仅仅导入模块并不会自动暴露 HTTP 服务器、对请求进行鉴权或为每个方法注入监控埋点。应用必须将这些提供者连接到自身的服务路径和传输路径中。

## 结构形态 {#shape}

| 需求 | 实现边界 |
| --- | --- |
| 认证 | 配置 Netron 认证与应用授权；`titan-auth` 提供校验原语 |
| 数据库 | 提供连接、schema 与仓储策略 |
| 缓存 | 从本地缓存起步；共享 L2 缓存需要提供 `IL2CacheAdapter` |
| 限流 | 检查基于已验证调用方身份派生的键；共享存储必须实际完成连接 |
| 健康检查 | 注册依赖项指示器，并显式暴露所需的 HTTP 探针路由 |
| 指标 | 记录应用观测数据并选择历史存储；可选的文本输出单独处理 |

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

应用负责实现从请求处理指向限流、缓存和指标的调用链路。请为就绪策略所需的依赖项配置健康检查指示器；导入模块不会自动注册所有依赖。

## `AppModule` {#appmodule}

此提供者配置假设 PostgreSQL 和 Redis 已就绪。它使用内存缓存和内存指标历史，因此其生命周期是显式的。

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

在启动前校验必需的配置。在暴露监听器之前，先注册应用的服务提供者并配置其 [Netron 认证](../netron/authentication.md)。关于校验配置，请参阅 [auth](../modules/auth.mdx)；仅导入该模块并不会对 Netron 调用进行认证。

限流工厂使用默认的 Redis 服务。如果无法获取客户端，该工厂可能会回退到内存存储，因此请在运行中的应用中核实实际选用的存储后端。Redis 实例名称不会隐式地将客户端分配给其他模块。请使用[存储适配器契约](../modules/metrics.mdx#storage-and-commit-boundaries)添加 SQL 指标持久化。

## 典型的 `@Service` {#a-typical-service}

服务可以创建一次该读取器，并在授权和限流之后调用它。调用方负责提供缓存、指标提供者和仓储查询；该辅助函数属于应用代码，而非 Titan 导出的 API。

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

对于与租户相关的结果，请在缓存键中包含已验证的租户标识，并在返回数据前强制执行仓储的访问策略。切勿将结果缓存在不同可见性的调用方共享的键下。写入成功后，应使受影响的键失效。该辅助函数仅在当前实例内部合并并发加载请求；它既不是分布式事务，也不是幂等性账本。

`recordTyped` 会更新注册表并将历史采样写入队列。相比之下，`@Metrics` 需要调用 `attachMetricsService(instance, service)`，且仅更新注册表。`collection.rpc` 不会自动安装这两种路径中的任何一种。

## 跨模块装配说明 {#cross-module-wiring-notes}

| 关注点 | 所需装配 |
| --- | --- |
| 共享缓存 | 实现/提供 `IL2CacheAdapter`；原生的 `ioredis` 客户端不满足缓存适配器契约 |
| 数据库健康检查 | 通过适配器提供 `execute`、`raw` 或 `query`；不能直接传入 Kysely 对象 |
| Redis 健康检查 | 将所选客户端显式传递给健康检查指示器 |
| JWT 吊销 | 校验缓存过期并不等于令牌吊销；请单独实现所需的吊销/会话策略 |
| 方法认证装饰器 | `@RequireAuth` 需要 `__authMiddleware__` 以及包含请求头的类请求参数；任意 RPC 参数无法提供该上下文 |
| 限流装饰器 | 解析 `__rateLimitService__` 或环境中配置的服务；当服务缺失时将放行调用。请使用已验证的身份作为限流键 |
| 健康检查端点 | `HealthService` 负责提供检查结果；应用路由负责决定 HTTP 状态码、访问权限以及存活/就绪策略 |
| 清理收尾 | 停止生产者并等待持久化完成；显式调用[生命周期契约](../modules/lifecycle-reference.mdx)要求的清理逻辑 |

## 生产检查清单 {#production-checklist}

- 验证已认证客户端的调用路径，以及对未授权操作的拒绝行为。
- 通过服务层演练缓存未命中、写入、失效及租户隔离。
- 使用实际的共享后端验证跨应用实例的限流效果。
- 注册并测试依赖项的健康检查指示器；切勿仅凭内存检查就标记为就绪。
- 记录、刷新并查询已知指标；内存中的历史数据会在重启后丢失。
- 使用所选的存储与连接所有者测试停机和恢复流程。

这些模块不包含内置的 `/metrics`、`/healthz` 或 `/readyz` HTTP 监听器。请根据部署实际需求暴露并保护相应路由。

## 另请参阅 {#see-also}

- [工作节点集群](./worker-fleet.md) — 当工作负载是异步任务而非请求处理器时
- [可观测性栈](./observability-stack.md) — 超越指标：结合链路追踪与 telemetry-relay 实现跨 Pod 上报
- [多租户 SaaS](./multi-tenant-saas.md) — 通过基于 RLS 的租户隔离扩展此技术栈
