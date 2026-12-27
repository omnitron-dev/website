---
sidebar_position: 1
id: "zh/titan/best-practices/structuring-services"
slug: "/zh/docs/titan/best-practices/structuring-services"
title: "组织服务结构"
description: "随着代码库不断增长，如何合理划分、组织和组合服务。"
locale: "zh"
canonicalId: "titan/best-practices/structuring-services"
canonicalSha256: "c179097a238554be"
---

# 组织服务结构 {#structuring-services}

服务是行为的单元，模块是组合的单元。粒度划分得当，代码库就能顺利扩展；划分不当，则难以扩展。

## 按限界上下文划分服务粒度 {#size-a-service-by-its-bounded-context}

服务应当对应一个*限界上下文*（bounded context）——即一个具有内聚业务语义的领域边界。它既不是单张数据库表，也不是单个 HTTP 端点或单个界面，而是一个限界上下文。

| 不合理的粒度                              | 更合理的做法                      |
| ----------------------------------------- | --------------------------------- |
| `UsersTableService`（单张表）             | `UsersService`（用户概念）        |
| `LoginEndpointService`（单个路由）        | `AuthService`（整体认证）         |
| `OrderListPageService`（单个页面）        | `OrdersService`（整体订单）       |

服务过小会让代码库充斥着协调逻辑的样板代码；服务过大则会让测试和重构变得笨重棘手。

经验法则：包含 5–15 个 `@Public` 方法属于健康范围；一旦超过 20 个，就该着手拆分了。

## 跨应用调用 {#calls-across-applications}

在同一进程内，直接注入服务即可。跨 Titan 应用时，应暴露一个带版本号的 Netron 服务，并通过 Netron 客户端调用其类型化接口。只需为服务方法配置一次鉴权策略，服务就会对浏览器、CLI 以及其他服务调用方评估同一套策略，并根据每个调用方经过认证的身份授予访问权限。

根据连接场景选用合适的 Netron 传输方式。例如，浏览器可以基于 HTTP 发起请求，基于 WebSocket 建立订阅。Netron 负责处理这些连接上的握手、方法调用以及事件帧封装。当集成拥有自有线协议的提供方时，应将该客户端保留在提供方适配器中，并通过 Netron 对外暴露应用操作。[Netron 传输层](../netron/transports.md)

## 按业务域而非分层将服务分组到模块中 {#group-services-into-modules-by-domain-not-by-layer}

**错误做法** —— 按分层划分：

```
@Module({ providers: [UsersController, OrdersController, BillingController] })
class ControllersModule {}

@Module({ providers: [UsersRepository, OrdersRepository, BillingRepository] })
class RepositoriesModule {}
```

“controllers 模块”内部没有任何共同的业务关联——它仅仅因为这些功能共享同一个分层名称，就把互不相关的特性硬捆绑在了一起。

**正确做法** —— 按业务域划分：

```
@Module({ providers: [UsersService, UsersRepository] })
class UsersModule {}

@Module({ providers: [OrdersService, OrdersRepository] })
class OrdersModule {}
```

这样一来，`UsersModule` 就是自包含的。重构它时不会波及无关代码。

## 保持 `@Public` 方法精简 {#keep-public-methods-small}

`@Public` 方法代表通信契约。它应当：

- 接收类型化的输入（并在边界处完成校验）。
- 将具体工作委托给私有辅助方法处理。
- 返回类型化的输出。

绝大多数业务逻辑都应放在私有方法或注入的辅助组件（如仓储、校验器、计算器）中。`@Public` 方法本身只是一层外壳。

```typescript
@Public()
@Validate({ input: CreateOrderSchema })
async create(input: CreateOrder): Promise<Order> {
  await this.validateOwnership(input.userId, input.cartId);
  const order = await this.repo.create(input);
  await this.events.emit('order.created', { orderId: order.id });
  return order;
}

private async validateOwnership(userId: string, cartId: string) { /* … */ }
```

阅读 `@Public` 方法即可掌握通信契约与高层流程，具体细节则由辅助组件填充。

## 尽量避免同进程内的服务间直接调用 {#avoid-service-to-service-calls-in-the-same-process-when-you-can}

同一个进程内的两个服务可以通过依赖注入（DI）直接互相调用。这样做虽然可行，但容易掩盖耦合问题。建议优先采用以下两种模式：

- **共享仓储。** 如果 `UsersService` 和 `OrdersService` 都需要查询用户，让两者都注入 `UsersRepository` 即可，而不必依赖 `UsersService` 本身。
- **领域事件。** 如果 `OrdersService` 需要响应用户信息变更，应订阅 `user.updated` 事件，而不是直接调用 `UsersService`。

这两种方式能减少服务间的直接依赖，也让日后将其拆分到独立进程变得更加容易。

## 充分利用模块私有提供者 {#use-module-private-providers-liberally}

列在 `providers` 中但未出现在 `exports` 中的提供者对其他模块是不可见的。这一机制适用于：

- 内部仓储（`UsersRepository`）。
- 校验器（`UsersValidator`）。
- 映射器（`UsersDtoMapper`）。
- 仅供公共 API 使用、其他模块无需关心的辅助组件。

导出面越小，模块间的耦合度就越低。

## 避免“服务继承服务”模式 {#avoid-the-service-sub-classes-service-pattern}

```typescript
class BaseService { /* shared methods */ }

@Service('users@1.0.0')
class UsersService extends BaseService { /* … */ }

@Service('orders@1.0.0')
class OrdersService extends BaseService { /* … */ }
```

这种模式存在两个问题：

- **隐式耦合。** 对 `BaseService` 的任何修改都会影响所有子类。
- **DI 语义混乱。** 究竟向 `BaseService` 注入什么？每个子类注入的是相同的依赖还是不同的依赖？

应优先使用组合：将公共逻辑提取到一个辅助服务中，再将其注入使用。

```typescript
@Injectable()
class CommonHelper { /* shared methods */ }

@Service('users@1.0.0')
class UsersService {
  constructor(private readonly common: CommonHelper) {}
}
```

## 反模式 {#anti-patterns}

- **上帝服务。** 一个包含 30 个方法、横跨所有业务域的 `AppService`。这类服务总是可以拆分的。
- **贫血服务。** 只有一个方法且仅仅转发给单次仓储调用的服务。应当直接内联，这类服务没有存在价值。
- **在 `@Public` 方法中直接访问数据库。** 这会将通信契约与数据库模式（schema）强耦合。应当使用仓储（哪怕是很薄的一层）。
- **在单例服务中保存状态。** 实例状态会在所有调用间共享。要么将其迁移至 `Request` 作用域服务，要么存入数据库。
