---
sidebar_position: 1
id: "zh/titan/netron/services"
slug: "/zh/docs/titan/netron/services"
title: "服务"
description: "@Service、@Public、服务描述符与对等节点。"
locale: "zh"
canonicalId: "titan/netron/services"
canonicalSha256: "28f576d92a033162"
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

标识符的格式为 `name@semver`。两者共同构成了服务的*公开身份*——即客户端传给 `queryInterface` 的参数。

版本号是服务身份的一部分，而非实现细节。`users@1.0.0` 和 `users@2.0.0` 是**两个不同的服务**，它们可以共存于同一个应用中，暴露不同的方法签名，并分别由固定绑定到各自版本的客户端调用。

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

这是进行 API 版本控制的规范方式。客户端固定绑定到其编写时所针对的版本；服务端可以并行运行多个版本，直到客户端完成迁移。

## `@Public()` — 显式选择暴露 {#public--opt-in-exposure}

方法默认仅在进程内部可见。`@Public()` 会将方法标记为可通过 RPC 调用。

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

这是一个*有意为之*的设计约束。许多框架会自动暴露每一个公开方法，但 Netron 不会这样做。原因在于：在进程内部看似没有问题的方法，一旦对外暴露就可能带来风险（例如仅限内部使用的操作、绕过校验的辅助方法或已弃用的路由）。`@Public()` 要求你对每个方法做出明确决定。

## 服务描述符 {#service-descriptors}

当你注册一个 `@Service` 类时，Netron 会提取*服务元数据*——即根据 `reflect-metadata` 设计类型构建的记录：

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

（反射记录的是运行时*类型名称*，而非完整的模式定义——例如 `Promise`、`String`、`Object`。泛型类型参数会被擦除。）

这些元数据正是 `queryInterface<T>()` 解析时所依据的内容。泛型 `<T>` 是你在客户端提供的 TypeScript 接口，而网络传输层携带的则是上述元数据。

描述符元数据由 `@Service` 装饰器（通过 `reflect-metadata`）标记在类上，并在服务暴露时被读取出来。本地对等节点可通过正在运行的 `Netron` 实例访问：

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### 共享类型化契约 —— `ServiceDescriptor.of<T>` {#shared-service-descriptor}

无需在服务端和客户端重复书写字符串名称和客户端泛型，你可以使用 `@omnitron-dev/netron-protocol` 在契约包中定义一个共享的 `ServiceDescriptor`，并将其传给服务端的 `@Service(...)` 以及浏览器和 React 客户端中的 `client.service(...)` / `client.invoke(...)`：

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

在任意 `@Public()` 处理函数中，调用来自 `@omnitron-dev/titan/netron` 的 `getCurrentInvocationContext()`，即可检查当前活动的 `serviceName`、`methodName`、`requestId`、`peerId`、`transport` 以及已验证的 `auth` 上下文，而无需自行设计参数装饰器。

Omnitron 控制台通过 operator 服务暴露相同的元数据。

## 选择服务版本 {#selecting-a-service-version}

HTTP 和持久连接 Netron 传输层的名称解析行为完全一致。当调用方请求 `orders` 时，诸如 `orders` 这样的精确无版本发布优先于 `orders@2.0.0`。如果不存在无版本发布，则不带版本号的请求会选择最高版本的有效语义化版本。明确请求 `orders@1.0.0` 时必须匹配该精确发布；它绝不会回退到其他版本。注册顺序不会影响这一决策。移除某个发布后，其他版本依然可用。当应用依赖于特定的网络契约时，请使用显式版本号。

## 对等节点 {#peers}

Netron 的运行时模型包含两种对等节点类型：

- **`LocalPeer`** —— 表示当前进程。拥有已注册服务的集合。每个 `Application` 对应一个实例。
- **`RemotePeer`** —— 指向另一个进程的代理。对该代理上的调用会被编组为 RPC 数据包。

应用的 `LocalPeer` 可通过 `app.netron?.getLocalPeer()` 访问。你很少需要直接与它交互——框架会代为完成服务的连接与绑定。

`RemotePeer` 是客户端视角的视图。`netron.connect(address)` 会返回一个 `RemotePeer`；你可以通过它的 `queryInterface<T>('name@version')` 获取带类型的代理。

## 本地调用与远程调用——相同的代码 {#local-vs-remote-calls--the-same-code}

同一进程中的服务可以像普通方法一样调用——完全不涉及 RPC：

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

框架会检测到 `users` 是本地提供者，并直接路由调用。没有序列化、没有网络传输、也没有中间件开销。而在进程外部运行相同的代码时，则会通过网络传输。

这意味着**无论服务从何处被调用，你编写服务的方式都是完全一致的**。网络传输与本地调用之间的优化对业务代码透明。

## 一个类包含多个服务？不行。 {#multiple-services-per-class-no}

一个类 = 一个服务 = 一个标识符。如果一个类中有属于不同服务的方法，请将其拆分为两个类。

这是有意的设计。将不相关的方法塞进同一个服务会破坏网络契约的内聚性，并使版本控制变得复杂。

## 服务级与方法级授权 {#service-level-decorators}

`@Service` 会从原型元数据（`netron:public-fields`）中发现 `@Public()` 实例字段，而无需在模块导入时实例化该类；同时子类可以继承并覆写字段元数据，且不会修改父类。核心 Netron 传输任务（`CORE_TASK_*`）使用显式传输名称注册（`TaskManager.addTask(fn, wireName)`），因此代码压缩（minification）绝不会破坏路由。

在 `v0.4.46` 中，`@Auth(...)` **仅作为方法级装饰器**——将其用于类声明上无法通过编译，且 Netron 的方法授权器也不会读取类级别的 `@Auth` 元数据（或 `AuthConfig.inherit` / `override`）。请在每个暴露的 `@Public()` 方法上声明 `@Auth(...)`（或 `@Public({ auth: ... })`）：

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

如需为每个方法配置服务级的默认规则（并可通过 `methodACL.__override` 进行按方法覆写），请在 `AuthorizationManager` 上注册服务 ACL 并启用 `authDefaultDeny: true`，从而使任何缺少显式策略或 ACL 的方法默认按失败关闭（fail-closed）处理。参见[身份认证](./authentication.md#class-level-vs-method-level)。

> `@RateLimit`、`@Cache` 以及 `@Public` 的选项同样仅限于方法级使用
> （另外请注意，来自 `@omnitron-dev/titan/decorators` 的 `@RateLimit` / `@Cache`
> 仅存储元数据——参见 [RPC 中间件](./middleware.md#per-method-policy-via-decorators)）。

## 反模式 {#anti-patterns}

- **可变的服务状态。** 单例服务会在多次调用之间共享。存储在 `this` 上的状态属于共享状态，并会带来并发相关的各种隐患。请仅在服务实例状态中保存引用（如数据库、缓存、配置）；单次调用的状态应放在方法局部变量或 `Request` 作用域上下文中。
- **使用 `@Public` 装饰私有方法。** 私有方法本就不应被外部调用。如果你需要将其公开，请重命名该方法，使其成为契约的一部分。
- **在一个类中混用多个服务身份。** 即使 `"UsersService"` 和 `"AdminService"` 共享辅助方法，也应当拆分为两个类。网络契约是按类划分的。
- **省略版本号。** `@Service('users')` 会使版本号**留空**（限定名称仅为 `users`，而非 `users@1.0.0`）。虽然这是一个合法的身份标识，但客户端在解析 `'users'` 时将无法固定版本。请始终显式写出版本号。
