---
sidebar_position: 4
id: "zh/titan/application/health"
slug: "/zh/docs/titan/application/health"
title: "健康检查"
description: "存活状态、就绪状态与基于指标的健康状态聚合。"
locale: "zh"
canonicalId: "titan/application/health"
canonicalSha256: "9c70ad52ba92683a"
---

# 健康检查 {#health}

Titan 应用会上报三个相互独立的信号：

| 信号 | 它回答的问题 | 失败意味着 |
| --- | --- | --- |
| **存活（Liveness）** | 进程是否存活且能够响应？ | 重启我 |
| **就绪（Readiness）** | 负载均衡器现在是否应该向我发送流量？ | 将我移出轮询池，但保持进程继续运行 |
| **健康（Healthy）** | 我所依赖的每一项外部依赖当前是否都在正常工作？ | 需要排查；服务可能处于降级状态 |

内核直接暴露了聚合汇总接口：`app.health()` 返回一个 `IHealthStatus`，汇总了每个已注册模块的健康状态；`app.checkHealth(moduleName)` 则返回单个模块的状态。更丰富的指标注册与 HTTP 探针能力由 [`titan-health`](../modules/health) 生态模块提供。

## 在应用内部读取健康状态 {#reading-health-from-inside-the-app}

`titan-health` 提供了 `HealthService`，并向应用注册健康指标。在需要读取聚合健康状态的地方注入它：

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

返回值的具体结构与令牌名称定义在 `titan-health` 包中——请查阅其源码以获取规范的 API。

## 指标 {#indicators}

*指标*（indicator）用于回答“这项依赖是否健康？”。聚合器会从已注册的来源收集指标，并按照“最差状态优先”规则进行合并：

| 组合情况 | 结果 |
| --- | --- |
| 全部为 `healthy` | `healthy` |
| 存在任意 `degraded`，且没有 `unhealthy` | `degraded` |
| 存在任意 `unhealthy` | `unhealthy` |

`degraded` 表示警告，`unhealthy` 表示检查失败。就绪状态决定了应用能否承载特定的工作负载。不能因为其他检查通过，就把运行故障降格为警告；同时在就绪状态允许接收流量时，警告也必须保持可见。

## 添加指标 {#adding-an-indicator}

指标接口与注册辅助函数位于 `titan-health` 中。通常做法如下：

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

接着进行注册。共有两种方式，且它们并不等价：

```typescript
// 1. Module options — the module does `new IndicatorClass()` itself.
HealthModule.forRoot({ indicators: [ClockSkewHealth] });

// 2. Through DI, for an indicator that HAS dependencies.
@Inject(HEALTH_SERVICE_TOKEN) private readonly health: IHealthService;
// …then, once your own dependencies are resolved:
this.health.registerIndicator(this.stripeHealth);
```

`indicators` 数组在实例化时**不传入任何参数**（`new IndicatorClass()`），因此以这种方式注册 `StripeHealth` 会导致 `stripe === undefined`，并使其在首次检查时（而非注册时）失败。该方式仅适用于不需要任何依赖的指标；其他指标应从 DI 中解析并传入其实例。

## 存活与就绪的区分 {#liveness-vs-readiness}

内核有意将这两者区分开来。以下两个场景说明了这种区分的重要性：

- **慢启动**——你的应用已经存活（liveness ✓），但仍在预热缓存并连接依赖项（readiness ✗）。编排器应当保持进程继续运行，但暂不向其发送流量。
- **瞬态依赖故障**——你的应用处于存活状态（liveness ✓），且能够提供缓存响应（readiness ✓），但 Stripe 当前不可用（healthy ✗）。编排器应当继续保持流量接入；监控系统则应触发告警。

如果你将这些信号合并为单一信号，一旦某个依赖出现短暂抖动，编排器就会重启你的应用（把原本可控的情况变成更糟的结果）。

## 开发期间的数据来源 {#data-origin-during-development}

工作树执行与已安装的不可变发行版提供不同的来源证据。进程正在运行或健康探针成功，并不能证明数据来自经过验证的构建产物。请将数据来源与数据库、传输层及工作进程的可用性分开报告。

应明确声明应用的就绪策略。要求生产者经过验证的工作负载，在默认情况下应当拒绝缺失来源证据的状态。本地开发栈可以显式允许进入运行就绪状态，同时保留来源警告。但这一选择绝不能篡改已持久化的溯源信息、重新标记旧记录，或将未经验证的观测数据放行给需要已验证数据的消费者。不要仅凭项目名称或缺少某个环境变量就推断适用此例外。

在每个适配器中都应保留检查的严重级别：警告在进程健康状态、CLI 和 Console 中仍应保持为警告；任何实际失效的依赖仍应保持为失败。应明确记录运维人员当前可以使用哪些功能、缺少哪些证据，以及需要满足什么条件才能消除该警告。请通过真实的配置加载器和共享的进程健康适配器对这两种策略进行测试。

## 探针路由 {#probe-routes}

`@omnitron-dev/titan-health` 本身**不会**挂载 HTTP `/healthz` 或 `/readyz` 路由——它只暴露 `Health@1.0.0` Netron RPC 服务（`live()`、`ready()`、`check()` 等）。Netron 的 HTTP 传输层会另外暴露一个内置的 `GET /health` 端点。若要在 `/healthz` 和 `/readyz` 上提供 Kubernetes HTTP 探针，请在宿主层挂载自有 HTTP 路由，将请求委托给 `HealthService`（`healthService.live()` 和 `healthService.ready()`），并将状态映射为 HTTP `200` / `503`。

针对 Kubernetes（宿主暴露这些路由后的示例）：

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

## 不健康时的编程式关闭 {#programmatic-shutdown-on-unhealthy}

```typescript
const status = await app.health();   // aggregate IHealthStatus
if (status.status === 'unhealthy' && status.modules?.['database']?.status === 'unhealthy') {
  void app.stop();   // graceful stop; supervisor restarts the process
}
```

`app.health()` 返回聚合的 `IHealthStatus`（`{ status, message?, modules?, details? }`）；`app.checkHealth(name)` 返回单个模块的状态。注意，`HealthCheck`（`'health:check'`）是一个保留事件，内核不会自行触发它——应通过调用 `app.health()`（例如在就绪探针或定时任务中）来驱动健康检查，而不是通过订阅该事件。这种做法较为少见——通常应交由就绪探针透明地处理——但在需要时可以使用它。

## 反模式 {#anti-patterns}

- **在指标中执行繁重操作。** 指标会被频繁调用（就绪探针通常每隔几秒调用一次）。它们应当是开销极低的轻量级探测，而不是完整的集成测试。
- **将所有依赖都视为关键依赖。** 大多数依赖在不可用时应当触发降级，而不是直接失败。缓存宕机并不意味着无法处理请求，只是处理速度会变慢。
- **忽略存活检查。** 进程如果发生死锁却仍能响应存活检查，就不会被重启。存活检查应当覆盖足够多的请求路径，以便检测出卡死的事件循环。
