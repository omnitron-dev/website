---
sidebar_position: 1
id: "zh/titan/netron/services"
slug: "/zh/docs/titan/netron/services"
title: "服务"
description: "@Service、@Public、服务描述符与对等节点。"
locale: "zh"
canonicalId: "titan/netron/services"
canonicalSha256: "1e78784c7ff36bd8"
---

# 服务 {#services}

Netron 服务是一个 TypeScript 类，框架会将其绑定到网络传输层上具名且带版本号的标识符。

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

标识符格式为 `name@semver`。两者共同构成服务的*公共标识（public identity）*——即客户端传递给 `queryInterface` 的内容。

版本号是标识的一部分，而非实现细节。`users@1.0.0` 与 `users@2.0.0` 是**截然不同的服务**，它们可以在同一个应用中并存、暴露不同的方法签名，并由绑定到对应版本的客户端分别调用。

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

这是进行 API 版本控制的规范方式。客户端锁定其编写时所面向的版本；服务端可以同时运行多个版本，直至客户端完成迁移。

## `@Public()` —— 显式选择暴露 {#public--opt-in-exposure}

方法默认仅在进程内部私有。`@Public()` 用于将某个方法标记为可进行 RPC 调用。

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

这是一个*有意为之的*约束点。许多框架会自动暴露所有公共方法，但 Netron 不会这样做。原因在于：在进程内部看似无害的方法，一旦对外暴露可能会带来风险（例如仅限内部使用的操作、绕过校验的辅助方法、已弃用的路由）。`@Public()` 要求对每个方法做出显式决策。

## 服务描述符 {#service-descriptors}

当你注册一个 `@Service` 类时，Netron 会提取*服务元数据（service metadata）*——即基于 `reflect-metadata` 设计类型构建的记录：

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

`queryInterface<T>()` 正是依据这些元数据来进行解析的。泛型 `<T>` 是你的 TypeScript 接口，由客户端提供；而在网络传输层中携带的则是上述元数据。

描述符元数据由 `@Service` 装饰器（通过 `reflect-metadata`）标记在类上，并在服务暴露时被读取出来。本地对等节点可通过正在运行的 `Netron` 实例访问：

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### 共享类型化契约 —— `ServiceDescriptor.of<T>` {#shared-service-descriptor}

与其在服务端和客户端两端重复编写字符串名称和客户端泛型，不如使用 `@omnitron-dev/netron-protocol` 在契约包中定义一个共享的 `ServiceDescriptor`，然后在服务端将其传给 `@Service(...)`，并在浏览器和 React 客户端中传给 `client.service(...)` / `client.invoke(...)`：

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

在任意 `@Public()` 处理函数内部，都可以调用来自 `@omnitron-dev/titan/netron` 的 `getCurrentInvocationContext()` 来检查当前的 `serviceName`、`methodName`、`requestId`、`peerId`、`transport` 以及已验证的 `auth` 上下文，无需自行发明参数装饰器。

Omnitron 控制台通过运维服务（operator service）暴露相同的元数据。

## 选择服务版本 {#selecting-a-service-version}

HTTP 与持久连接 Netron 传输层对名称的解析方式完全一致。当调用方请求 `orders` 时，精确的无版本发布（例如 `orders`）优先于 `orders@2.0.0`。如果不存在无版本发布，未指定版本的请求将选择有效的最高语义化版本。而对 `orders@1.0.0` 的显式请求则要求必须存在该精确发布版本，绝不会回退到其他版本。注册顺序不会影响这一决策。移除某个发布版本后，其他版本仍可正常使用。当应用依赖特定的网络传输契约时，请使用显式版本号。

## 对等节点 {#peers}

Netron 的运行时模型包含两种对等节点类型：

- **`LocalPeer`** —— 代表当前进程，持有已注册服务的集合。每个 `Application` 对应一个。
- **`RemotePeer`** —— 指向另一个进程的代理。对该代理的调用会被编组为 RPC 数据包。

应用的 `LocalPeer` 可通过 `app.netron?.getLocalPeer()` 访问。你很少需要直接与其交互——框架会代为完成服务的连接与绑定。

`RemotePeer` 是客户端视角的视图。`netron.connect(address)` 会返回一个 `RemotePeer`；你可以通过它的 `queryInterface<T>('name@version')` 获取类型化代理。

## 本地调用与远程调用 —— 相同的代码 {#local-vs-remote-calls--the-same-code}

同一进程内的服务可以像普通方法一样被调用——不涉及任何 RPC：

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

框架会检测到 `users` 是本地提供者，并直接路由调用。没有序列化、没有网络传输、没有中间件。而从进程外部发起的完全相同的代码则会经由网络传输层。

这意味着**无论服务从何处被调用，你编写服务的代码方式都是完全一致的**。网络传输与本地调用之间的优化对业务代码透明。

## 单个类可以承载多个服务吗？不可以。 {#multiple-services-per-class-no}

一个类 = 一个服务 = 一个标识符。如果一个类中的方法属于不同的服务，请将其拆分为两个类。

这是有意的设计。将不相关的方法揉杂在同一个服务中会破坏网络传输契约的内聚性，并使版本控制变得复杂。

## 服务级与方法级授权 {#service-level-decorators}

在 `v0.4.43` 中，`@Auth(...)` **仅作为方法级装饰器**——它无法在类声明上通过编译，且 Netron 的方法授权器从不读取类级别的 `@Auth` 元数据（也不支持 `AuthConfig.inherit` / `override`）。请在每个暴露的 `@Public()` 方法上声明 `@Auth(...)`（或 `@Public({ auth: ... })`）：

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

如果需要为所有方法设置服务级默认规则（并可通过 `methodACL.__override` 按方法进行覆盖），请在 `AuthorizationManager` 上注册服务 ACL，并启用 `authDefaultDeny: true`，从而使任何缺少显式策略或 ACL 的方法均按默认拒绝（fail closed）处理。请参阅[身份验证](./authentication.md#class-level-vs-method-level)。

> `@RateLimit`、`@Cache` 以及 `@Public` 的选项同样仅限方法级使用（同时请注意，来自 `@omnitron-dev/titan/decorators` 的 `@RateLimit` / `@Cache` 仅存储元数据——请参阅[RPC 中间件](./middleware.md#per-method-policy-via-decorators)）。

## 反模式 {#anti-patterns}

- **可变的服务状态。** 单例服务在多次调用之间共享。存储在 `this` 上的状态即为共享状态，并会带来相应的并发隐患。请将服务实例状态限制为各类引用（数据库、缓存、配置）；每次调用的状态应当存放在方法局部变量或 `Request` 作用域上下文中。
- **用 `@Public` 装饰私有方法。** 私有方法本就不应从外部被调用。如果你需要一个公共方法，请将其重命名并纳入服务契约中。
- **在同一个类中混合多个服务标识。** 即使 “UsersService” 和 “AdminService” 共享辅助函数，它们也应该是两个独立的类。网络传输契约是以类为单位的。
- **省略版本号。** `@Service('users')` 会使版本号**为空**（其限定名称仅是 `users`，而不是 `users@1.0.0`）。虽然这是一个合法的标识，但客户端随后解析 `'users'` 时将没有任何版本锁定。请始终显式写出版本号。
