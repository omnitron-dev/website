---
sidebar_position: 1
id: "zh/titan/netron/services"
slug: "/zh/docs/titan/netron/services"
title: "服务"
description: "@Service、@Public、服务描述符与对等节点。"
locale: "zh"
canonicalId: "titan/netron/services"
canonicalSha256: "75099e8b96e03074"
---

# 服务 {#services}

Netron 服务是一个 TypeScript 类，框架会在网络传输层（wire）将其绑定到一个带名称和版本的标识符上。

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

该标识符的格式为 `name@semver`。两者共同构成服务的*公共身份（public identity）*——即客户端传给 `queryInterface` 的参数。

版本是服务身份的一部分，而非实现细节。`users@1.0.0` 和 `users@2.0.0` 是**两个不同的服务**，它们可以在同一个应用中并存、暴露不同的方法签名，并分别由锁定对应版本的客户端调用。

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

> **自动暴露的类令牌要求：** `ServiceExposer` 在将 `@Service` 类绑定到 `LocalPeer`
> 时会检查 `container.has(serviceClass)`。请务必使用类本身作为令牌注册每一个需要自动暴露的
> `@Service` 类（例如 `providers: [UsersServiceV1]`）——如果它**仅**通过 Symbol 令牌注册
> （`{ provide: USERS_TOKEN, useClass: UsersServiceV1 }`），自动暴露将会跳过它。
> 如果你同时需要 Symbol 令牌，请使用 `useExisting: UsersServiceV1` 为其创建别名。

这是进行 API 版本控制的规范方式。客户端固定调用其编写时所针对的版本；服务端可以并行运行多个版本，直到所有客户端完成迁移。

## `@Public()` — 显式选择暴露 {#public--opt-in-exposure}

类中的方法默认仅在进程内部私有。使用 `@Public()` 可将方法标记为可通过 RPC 调用。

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

这是一处*有意为之*的约束。许多框架会自动暴露所有公共方法，但 Netron 不会这样做。原因在于：在进程内部看似无害的方法，一旦对外暴露就可能带来风险（如仅限内部使用的操作、绕过校验的辅助方法、已弃用的路由等）。`@Public()` 要求你对每个方法做出显式决策。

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

（反射仅记录运行时的*类型名称*，而非完整的 Schema，例如 `Promise`、`String`、`Object`。泛型类型参数会被擦除。）

`queryInterface<T>()` 正是依据这份元数据进行解析的。泛型 `<T>` 是你在客户端提供的 TypeScript 接口；而网络传输层携带的则是上述元数据。

描述符元数据由 `@Service` 装饰器（通过 `reflect-metadata`）写入类上，并在服务暴露时被读出。本地对等节点可通过正在运行的 `Netron` 实例获取：

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### 共享类型化契约 — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

不必在两端重复编写字符串名称和客户端泛型，你可以在契约包中使用 `@omnitron-dev/netron-protocol` 定义一个共享的 `ServiceDescriptor`，然后在服务端传给 `@Service(...)`，并在浏览器和 React 客户端传给 `client.service(...)` / `client.invoke(...)`：

```typescript
import { ServiceDescriptor } from '@omnitron-dev/netron-protocol';
import { Service } from '@omnitron-dev/titan';
import { Public } from '@omnitron-dev/titan/decorators';
import { getCurrentInvocationContext } from '@omnitron-dev/titan/netron';

export interface CatalogContract {
  read(id: string): Promise<{ id: string; caller?: string }>;
}

export const CatalogServiceDesc = ServiceDescriptor.of<CatalogContract>('Catalog', '1.0.0');

@Service(CatalogServiceDesc)
export class CatalogService implements CatalogContract {
  @Public()
  async read(id: string) {
    const inv = getCurrentInvocationContext();
    return { id, caller: inv?.auth?.userId };
  }
}
```

在任意 `@Public()` 处理函数中，都可以调用来自 `@omnitron-dev/titan/netron` 的 `getCurrentInvocationContext()`，无需额外发明参数装饰器即可查看当前的 `serviceName`、`methodName`、`requestId`、`peerId`、`transport` 以及已验证的 `auth` 上下文。

Omnitron 控制台也通过 operator 服务暴露了相同的元数据。

## 选择服务版本 {#selecting-a-service-version}

HTTP 传输和持久化 Netron 传输对服务名称的解析行为完全一致。当调用方请求 `orders` 时，诸如 `orders` 这样精确的无版本发布优先于 `orders@2.0.0`。如果不存在无版本发布，未指定版本的请求将选择有效的最高语义化版本。显式请求 `orders@1.0.0` 则要求必须存在该精确版本的发布，绝不会回退到其他版本。注册顺序不会影响这一解析结果。移除其中一个发布后，其余版本仍然可用。当应用依赖特定的网络传输契约时，请始终使用显式版本。

## 对等节点 {#peers}

Netron 的运行时模型包含两种对等节点（Peer）类型：

- **`LocalPeer`** — 表示当前进程。持有已注册服务的集合。每个 `Application` 对应一个实例。
- **`RemotePeer`** — 指向另一个进程的代理。对代理的调用会被序列化为 RPC 数据包。

应用的 `LocalPeer` 可通过 `app.netron?.getLocalPeer()` 访问。你很少需要直接与它交互——框架会代为完成服务的接线。

`RemotePeer` 是客户端视角。`netron.connect(address)` 会返回一个 `RemotePeer` 实例；你可以通过它的 `queryInterface<T>('name@version')` 获取带类型的代理。

## 本地调用与远程调用 — 同一套代码 {#local-vs-remote-calls--the-same-code}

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

框架会检测到 `users` 是本地提供者（provider），并将调用直接路由过去。没有序列化，没有网络传输，也没有中间件开销。而来自进程外部的相同调用则会经过网络传输。

这意味着**无论服务从何处被调用，你的编写方式都是完全相同的**。远程传输与本地调用之间的优化对业务代码完全透明。

## 一个类包含多个服务？不行。 {#multiple-services-per-class-no}

一个类 = 一个服务 = 一个标识符。如果一个类中有属于不同服务的方法，请将其拆分为两个类。

这是刻意的设计。把不相关的方法塞进同一个服务会削弱网络传输契约的内聚性，并使版本管理变得复杂。

## 服务级鉴权与方法级鉴权 {#service-level-decorators}

`@Service` 会从原型元数据（`netron:public-fields`）中发现 `@Public()` 实例字段，而不会在导入阶段实例化该类；子类会继承字段元数据，并且可以在不修改父类的前提下覆盖这些元数据。Netron 核心网络任务（`CORE_TASK_*`）使用显式传输名称注册（`TaskManager.addTask(fn, wireName)`），因此代码压缩（minification）绝不会破坏路由。

在 `v0.4.49` 中，`@Auth(...)` **仅作为方法级装饰器**存在——它无法在类声明上通过编译，且 Netron 的方法鉴权器也从不读取类级 `@Auth` 元数据（或 `AuthConfig.inherit` / `override`）。请在每个暴露的 `@Public()` 方法上声明 `@Auth(...)`（或 `@Public({ auth: ... })`）：

```typescript
import { Service, Public, Auth } from '@omnitron-dev/titan/decorators';

@Service('orders@1.0.0')
class OrdersService {
  @Public()
  @Auth({ scopes: ['orders:read'] })
  async list() { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:read'] })
  async get(id: string) { /* … */ }

  @Public()
  @Auth({ scopes: ['orders:write'] })
  async create(input: CreateInput) { /* … */ }
}
```

若需为服务下的所有方法设置全局默认规则（并可通过 `methodACL.__override` 按方法覆盖），请在 `AuthorizationManager` 上注册服务 ACL 并启用 `authDefaultDeny: true`，这样任何缺少显式策略或 ACL 的方法都会默认拒绝（fail closed）。参见[身份认证](./authentication.md#class-level-vs-method-level)。

> `@RateLimit`、`@Cache` 以及 `@Public` 的配置选项同样仅限方法级使用（另请注意，来自 `@omnitron-dev/titan/decorators` 的 `@RateLimit` / `@Cache` 仅存储元数据——参见 [RPC 中间件](./middleware.md#per-method-policy-via-decorators)）。

## 反模式 {#anti-patterns}

- **可变的服务状态。** 单例服务会在多次调用之间共享。存储在 `this` 上的状态属于共享状态，并会带来由此引发的一切并发隐患。请将服务实例状态限制为引用型资源（如数据库、缓存、配置）；单次调用的状态应放在方法局部变量或 `Request` 作用域上下文中。
- **用 `@Public` 装饰私有方法。** 私有方法本就不应被外部调用。如果你需要公开一个方法，请重命名它，使其正式成为契约的一部分。
- **在同一个类中混用多个服务身份。** 即使 `UsersService` 和 `AdminService` 共用辅助方法，也应拆分成两个类。网络传输契约是以类为单位的。
- **省略版本号。** `@Service('users')` 会使版本**为空**（限定名称仅为 `users`，而非 `users@1.0.0`）。虽然这是一个有效的身份标识，但客户端在解析 `'users'` 时将无法绑定版本。请始终显式写出版本号。
