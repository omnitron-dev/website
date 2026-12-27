---
sidebar_position: 1
id: "zh/titan/netron/services"
slug: "/zh/docs/titan/netron/services"
title: "服务"
description: "@Service、@Public、服务描述符以及对等节点。"
locale: "zh"
canonicalId: "titan/netron/services"
canonicalSha256: "7f4d298b51d69b57"
---

# 服务 {#services}

Netron 服务是一个 TypeScript 类，框架会将其绑定到网络传输层上具名且带版本的标识符。

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

该标识符的格式为 `name@semver`。两者共同构成服务的*公共身份（public identity）*——即客户端传递给 `queryInterface` 的标识。

版本号是服务身份的一部分，而非实现细节。`users@1.0.0` 和 `users@2.0.0` 是**两个截然不同的服务**，它们可以在同一个应用中共存、暴露不同的方法签名，并由固定依赖其中一个版本的客户端分别调用。

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

这是进行 API 版本控制的规范方式。客户端固定绑定其开发时所针对的版本；在客户端完成迁移之前，服务端可以并行运行多个版本。

## `@Public()` —— 显式选择暴露 {#public--opt-in-exposure}

方法默认仅在进程内部私有。使用 `@Public()` 可将方法标记为可通过 RPC 调用。

```typescript
@Service('users@1.0.0')
class UsersService {
  @Public()
  async findById(id: string): Promise<User | null> { /* exposed */ }

  @Public()
  async create(input: CreateInput): Promise<User> { /* exposed */ }

  private async hash(password: string) { /* internal — not callable */ }
}
```

这是一个*有意为之*的约束。许多框架会自动暴露所有公共方法，而 Netron 不会这样做。原因在于：在进程内部看起来毫无问题的方法，一旦对外暴露可能会带来安全隐患（例如仅限内部使用的操作、绕过校验的辅助方法、已弃用的路由）。`@Public()` 要求对每个方法做出显式决定。

## 服务描述符 {#service-descriptors}

当你注册一个 `@Service` 类时，Netron 会提取*服务元数据（service metadata）*——一条基于 `reflect-metadata` 设计类型构建的记录：

```typescript
{
  name:    'users',
  version: '1.0.0',
  methods: {
    findById: {
      type:      'Promise',                 // design:returntype name
      arguments: [{ index: 0, type: 'String' }],
    },
    create: { /* … */ },
  },
  properties: { /* @Public properties, if any */ },
}
```

（反射记录的是运行时的*类型名称*，而非完整的模式定义，例如 `Promise`、`String`、`Object`。泛型类型参数会被擦除。）

`queryInterface<T>()` 正是根据这些元数据来进行解析的。泛型 `<T>` 是客户端提供的 TypeScript 接口；而网络传输层承载的则是上述元数据。

描述符元数据由 `@Service` 装饰器（通过 `reflect-metadata`）标记在类上，并在服务暴露时被读取。本地对等节点可通过正在运行的 `Netron` 实例访问：

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

Omnitron 控制台也通过操作员服务（operator service）暴露了相同的元数据。

## 选择服务版本 {#selecting-a-service-version}

HTTP 和持久化的 Netron 传输层解析服务名称的规则完全一致。当调用方请求 `orders` 时，诸如 `orders` 这样精确的无版本发布优先于 `orders@2.0.0`。如果不存在无版本发布，则不带版本号的请求会选择最高版本的有效语义化版本（semantic version）。对 `orders@1.0.0` 的显式请求必须匹配该精确版本；它绝不会回退到其他版本。注册顺序不会影响这一决策。移除其中一个发布版本后，其他版本仍可正常使用。当应用程序依赖特定网络契约时，请使用显式版本号。

## 对等节点 {#peers}

Netron 的运行时模型包含两种对等节点（peer）类型：

- **`LocalPeer`** —— 表示当前进程。持有已注册服务的集合。每个 `Application` 对应一个实例。
- **`RemotePeer`** —— 指向另一个进程的代理。对该代理上的调用会被编组（marshal）为 RPC 数据包。

应用程序的 `LocalPeer` 可通过 `app.netron?.getLocalPeer()` 访问。你很少需要直接与它交互——框架会代为完成服务的装配与连线。

`RemotePeer` 是客户端视角的视图。`netron.connect(address)` 会返回一个 `RemotePeer`；你可以通过它的 `queryInterface<T>('name@version')` 获取强类型的代理对象。

## 本地调用与远程调用 —— 相同的代码 {#local-vs-remote-calls--the-same-code}

同一进程内的服务可以像普通方法一样直接调用——无需经过 RPC：

```typescript
@Service('orders@1.0.0')
class OrdersService {
  constructor(private readonly users: UsersService) {}

  @Public()
  async create(userId: string, items: Item[]) {
    const user = await this.users.findById(userId);   // direct method call
    if (!user) throw Errors.notFound('user', userId);
    // …
  }
}
```

框架会检测到 `users` 是本地提供者，并直接路由调用。没有序列化、没有传输层开销、也没有中间件介入。而来自进程外部的相同代码则会通过网络传输。

这意味着**无论服务从何处被调用，你编写服务的方式都完全相同**。网络传输与本地调用之间的优化对代码完全透明。

## 一个类可以定义多个服务吗？不可以。 {#multiple-services-per-class-no}

一个类 = 一个服务 = 一个标识符。如果某个类中的方法分属于不同的服务，请将其拆分为两个类。

这是有意的设计。将不相关的方法混杂在同一个服务中会破坏网络契约的内聚性，并使版本控制变得复杂。

## 服务级装饰器 {#service-level-decorators}

除了方法级装饰器外，你还可以将 `@Auth` 应用于**类**级别——此时它将覆盖该类上的每一个 `@Public` 方法：

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
@Auth({ scopes: ['orders:read'] })                    // class-level auth
class OrdersService {
  @Public() async list() { /* … */ }
  @Public() async get(id: string) { /* … */ }
  @Public()
  @Auth({ scopes: ['orders:write'] })                 // override for this method
  async create(input: CreateInput) { /* … */ }
}
```

方法级的 `@Auth` 会**覆盖**该方法对应的类级配置（可使用 `AuthConfig` 上的 `inherit` / `override` 标志进行更精细的控制）。若要允许单个方法匿名访问，请声明 `@Auth({ allowAnonymous: true })`。

> `@Auth` 是唯一支持在类级别以这种方式组合的装饰器。`@RateLimit`、`@Cache` 以及 `@Public` 的其他选项仅限在方法级别使用。

## 反模式 {#anti-patterns}

- **可变的服务状态。** 单例服务在多次调用之间是共享的。存储在 `this` 上的状态即为共享状态，并伴随着由此引发的所有并发隐患。请仅在服务实例中保存引用类型（数据库、缓存、配置）；每次调用的状态应存放在方法局部变量或 `Request` 作用域的上下文中。
- **使用 `@Public` 装饰私有方法。** 私有方法本就不应该被外部调用。如果你需要一个公共方法，请重命名它并使其成为服务契约的一部分。
- **在一个类中混合多个服务身份。** 即使 "UsersService" 和 "AdminService" 共享辅助逻辑，它们也应当是两个独立的类。网络契约是按类划分的。
- **省略版本号。** `@Service('users')` 会使版本号**为空**（限定名称仅为 `users`，而不是 `users@1.0.0`）。虽然这是一个合法的身份标识，但客户端在解析 `'users'` 时将没有版本固定。请始终显式填写版本号。
