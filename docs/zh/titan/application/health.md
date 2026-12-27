---
sidebar_position: 4
id: "zh/titan/application/health"
slug: "/zh/docs/titan/application/health"
title: "健康检查"
description: "存活状态、就绪状态与基于指示器的健康状态聚合。"
locale: "zh"
canonicalId: "titan/application/health"
canonicalSha256: "c5d16fd9d6df0f12"
---

# 健康检查 {#health}

Titan 应用会上报三个相互独立的信号：

| 信号 | 它回答的问题 | 失败意味着 |
| ------------ | ----------------------------------------------------------- | ------------------------------------------ |
| **Liveness（存活）** | 进程是否存活且能够正常响应？ | 重启我 |
| **Readiness（就绪）** | 负载均衡器现在是否应该向我分发流量？ | 将我移出负载均衡池，但保持进程继续运行 |
| **Healthy（健康）** | 我所依赖的每一项外部依赖当前是否都正常工作？ | 进行排查；服务可能处于降级状态 |

内核会直接暴露一个聚合汇总结果：`app.health()` 返回一个汇总所有已注册模块健康状态的 `IHealthStatus`，`app.checkHealth(moduleName)` 返回单个模块的状态。更丰富的指示器注册机制和 HTTP 探针由生态模块 [`titan-health`](../modules/health) 提供。

## 在应用内部读取健康状态 {#reading-health-from-inside-the-app}

`titan-health` 提供了一个 `HealthService`，并会向应用注册指示器。在需要读取聚合健康状态的位置注入该服务即可：

```typescript
import { Inject, Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { HEALTH_SERVICE_TOKEN, type HealthService }
  from '@omnitron-dev/titan-health';

@Service({ name: 'Admin' })
class AdminService {
  constructor(@Inject(HEALTH_SERVICE_TOKEN) private readonly health: HealthService) {}

  @Public()
  async status() {
    return this.health.check();
  }
}
```

返回值的精确结构与令牌（token）名称定义在 `titan-health` 包中——请查阅其源码以获取权威 API。

## 指示器 {#indicators}

*指示器*（indicator）用于回答“这项依赖是否健康？”。聚合器会从已注册的来源收集指示器，并按照“最差状态优先”的规则进行合并：

| 组合情况 | 结果 |
| ------------------------------ | ------------- |
| 全部为 `healthy` | `healthy` |
| 存在任意 `degraded`，且无 `unhealthy` | `degraded` |
| 存在任意 `unhealthy` | `unhealthy` |

`degraded` 表示发出警告；`unhealthy` 表示检查失败。就绪状态决定应用当前能否承载特定工作负载。运维层面的故障绝不能因为其他检查通过就降格为警告；而当就绪状态允许接收流量时，警告也必须保持可见。

## 添加指示器 {#adding-an-indicator}

指示器接口和注册辅助工具位于 `titan-health` 中。通常写法如下：

```typescript
import { Injectable } from '@omnitron-dev/titan';
import type { IHealthIndicator } from '@omnitron-dev/titan-health';

@Injectable()
export class StripeHealth implements IHealthIndicator {
  // Required. `registerIndicator` throws BadRequest without it —
  // it is also the key the indicator is reported under.
  readonly name = 'stripe';

  constructor(private readonly stripe: Stripe) {}

  async check() {
    try {
      await this.stripe.balance.retrieve();
      return { status: 'healthy' as const };
    } catch (e) {
      return {
        status:  'degraded' as const,
        details: { error: String(e) },
      };
    }
  }
}
```

然后进行注册。注册有两条路径，且二者并不等价：

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

`indicators` 数组会以**无参数**方式实例化（`new IndicatorClass()`），因此如果以这种方式注册 `StripeHealth`，会导致其内部拿到 `stripe === undefined`，从而在首次健康检查时才报错，而不是在注册阶段就暴露问题。无任何外部依赖的指示器可以使用该数组；其余指示器则应从 DI 中解析依赖后，直接传入实例。

## 存活状态与就绪状态 {#liveness-vs-readiness}

内核有意将这两个信号区分开来。以下两个场景说明了这种区分的重要性：

- **启动缓慢**——你的应用进程已经存活（存活状态 ✓），但仍在预热缓存并与依赖服务建立连接（就绪状态 ✗）。此时编排器应当保持进程运行，但暂不向其发送流量。
- **瞬时依赖故障**——你的应用进程存活（存活状态 ✓），且仍可提供缓存响应（就绪状态 ✓），但 Stripe 当前不可用（健康状态 ✗）。此时编排器应当继续保留流量；而监控系统则应当触发告警。

如果你把这两个信号合并成一个，每当依赖出现短暂抖动时，编排器就会重启你的应用（本是可降级处理的好事，结果却变成了雪上加霜的坏事）。

## 开发期间的数据来源 {#data-origin-during-development}

基于工作树（working-tree）运行与运行已安装的不可变发布版本，所能提供的来源证据各不相同。进程正在运行或健康探针成功，并不代表数据一定来自经过验证的构建产物。请将来源信息与数据库、传输层及工作进程（worker）的可用性分开报告。

应当明确定义应用的就绪策略。要求生产者经过验证的工作负载，默认情况下应拒绝缺少来源证据的情况。本地开发栈可以显式允许在保留来源警告的同时维持运行就绪状态。但这一选择绝不能修改持久化的溯源信息、重新标记旧记录，也不能让未经验证的观测数据流入要求已验证数据的消费者。不要仅凭项目名称或缺少环境变量就擅自推断这种例外情况。

在每一个适配器中都要保留检查的严重级别：警告在进程健康状态、CLI 和 Console 中依然是警告；任何实际失败的依赖依然是失败。应明确记录操作人员当前可以使用哪些功能、缺失了什么证据，以及满足什么条件可以消除该警告。请通过实际的配置加载器和共享的进程健康适配器对这两种策略进行测试。

## 探针路由 {#probe-routes}

当以启用 HTTP 探针支持的方式加载 `titan-health` 时，它会暴露映射到上述三个信号的路由（通常为 `/healthz`、`/readyz`，以及一个返回详细 JSON 的变体路由）。具体的路径名称和状态码按项目进行配置——请查阅 `titan-health` 的说明。

以 Kubernetes 为例：

```yaml
livenessProbe:
  httpGet: { path: /healthz, port: 3000 }
  initialDelaySeconds: 5
  periodSeconds: 10

readinessProbe:
  httpGet: { path: /readyz, port: 3000 }
  initialDelaySeconds: 0
  periodSeconds: 3
```

## 在不健康时以编程方式关闭 {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

`app.health()` 会返回聚合后的 `IHealthStatus`（`{ status, message?, modules?, details? }`）；`app.checkHealth(name)` 则返回单个模块的状态。请注意，`HealthCheck`（`'health:check'`）是一个保留事件，内核不会自行触发它——请通过调用 `app.health()`（例如在就绪探针或定时器中）来驱动健康检查，而不是通过订阅该事件来触发。这种用法比较少见——通常由就绪探针透明地处理即可——但在有需要时可以使用。

## 反模式 {#anti-patterns}

- **在指示器中执行繁重操作。** 指示器会被高频调用（就绪探针每隔几秒就会检查一次）。它们应当是轻量级的探测，而不是完整的集成测试。
- **把所有依赖都当成关键依赖。** 大多数依赖在异常时应当触发降级，而不是直接判定为失败。缓存不可用并不意味着你无法处理请求，只是处理速度会变慢。
- **忽视存活检查。** 如果进程已经发生死锁，但仍然对存活探针返回正常响应，它就不会被重启。存活检查应当覆盖足够多的请求处理路径，以便检测出事件循环卡死等问题。
