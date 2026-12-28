---
sidebar_position: 1
id: "zh/titan/netron/services"
slug: "/zh/docs/titan/netron/services"
title: "服务"
description: "@Service、@Public、服务描述符与对等节点。"
locale: "zh"
canonicalId: "titan/netron/services"
canonicalSha256: "f52fadc8dd30394e"
---

# 服务 {#services}

Netron 服务是一个 TypeScript 类，框架会在网络传输层将其绑定到一个带名称和版本号的标识符上。

## `@Service('name@version')` {#servicenameversion}

```typescript
@Service('users@1.0.0')
class UsersService {
  // …
}
```

该标识符的格式为 `name@semver`。两者共同构成服务的*公共身份*——即客户端传递给 `queryInterface` 的内容。

版本号是服务身份的一部分，而非实现细节。`users@1.0.0` 和 `users@2.0.0` 是**彼此独立的服务**，它们可以共存于同一个应用中，暴露不同的方法签名，并由锁定到对应版本的客户端分别调用。

```typescript
@Service('users@1.0.0')
class UsersServiceV1 { /* legacy */ }

@Service('users@2.0.0')
class UsersServiceV2 { /* new */ }

// Both classes registered; both reachable.
@Module({ providers: [UsersServiceV1, UsersServiceV2] })
class AppModule {}
```

这是进行 API 版本控制的标准方式。客户端锁定到其开发时所针对的版本；服务端可以同时并存运行多个版本，直至客户端完成迁移。

## `@Public()` — 显式选择暴露 {#public--opt-in-exposure}

方法默认仅在进程内部可见。`@Public()` 用于将方法标记为可通过 RPC 调用。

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

这是一处*刻意设计*的约束点。许多框架会自动暴露所有公共方法，而 Netron 不会这样做。原因在于：在进程内部看似正常的方法一旦对外暴露就可能带来风险（例如仅限内部使用的操作、绕过校验的辅助方法、已弃用的路由）。`@Public()` 要求对每个方法都做出显式决定。

## 服务描述符 {#service-descriptors}

当你注册一个 `@Service` 类时，Netron 会提取*服务元数据*——即基于 `reflect-metadata` 设计时类型构建的记录：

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

（反射记录的是运行时*类型名称*，而非完整模式——例如 `Promise`、`String`、`Object`。泛型类型参数会被擦除。）

这正是 `queryInterface<T>()` 解析所依据的元数据。泛型 `<T>` 是你在客户端提供的 TypeScript 接口；而网络传输中携带的是上述元数据。

描述符元数据由 `@Service` 装饰器（通过 `reflect-metadata`）写入类上，并在暴露服务时被读取。本地对等节点可通过正在运行的 `Netron` 实例访问：

```typescript
const peer = app.netron?.getLocalPeer();   // app.netron may be undefined before start()
const names = peer?.getServiceNames();      // qualified names of exposed services
```

### 共享类型契约 — `ServiceDescriptor.of<T>` {#shared-service-descriptor}

不必在服务端和客户端两处重复编写字符串名称与客户端泛型，只需在契约包中使用 `@omnitron-dev/netron-protocol` 定义一个共享的 `ServiceDescriptor`，然后将其传递给服务端的 `@Service(...)` 以及浏览器和 React 客户端上的 `client.service(...)` / `client.invoke(...)`：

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

在任意 `@Public()` 处理方法内部，你可以调用来自 `@omnitron-dev/titan/netron` 的 `getCurrentInvocationContext()`，无需自行设计参数装饰器即可查看当前的 `serviceName`、`methodName`、`requestId`、`peerId`、`transport` 以及已验证的 `auth` 上下文。

Omnitron 控制台通过运维服务暴露相同的元数据。

## 选择服务版本 {#selecting-a-service-version}

HTTP 传输与持久化的 Netron 传输在解析名称时遵循完全相同的规则。当调用方请求 `orders` 时，像 `orders` 这样精确的无版本发布项优先于 `orders@2.0.0`。如果不存在无版本发布项，则未限定版本的请求会选择最高的有效语义化版本。明确请求 `orders@1.0.0` 时必须匹配该精确发布项，绝不会回退到其他版本。注册顺序不会改变这一决策。移除某个发布项后，其他版本依然保持可用。当应用依赖于特定的网络传输契约时，请使用显式版本。

## 对等节点 {#peers}

Netron 的运行时模型包含两种对等节点类型：

- **`LocalPeer`** — 表示当前进程，持有已注册服务的集合。每个 `Application` 对应一个实例。
- **`RemotePeer`** — 指向另一个进程的代理。对该代理的调用会被序列化为 RPC 数据包。

应用的 `LocalPeer` 可通过 `app.netron?.getLocalPeer()` 访问。你很少需要直接与其交互——框架会代为完成服务的连接与绑定。

`RemotePeer` 是客户端视角的视图。`netron.connect(address)` 会返回一个 `RemotePeer` 实例；你可以通过其 `queryInterface<T>('name@version')` 方法获取带类型的代理。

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

框架会检测到 `users` 是本地提供者，并直接路由调用。没有序列化、没有网络传输，也没有中间件开销。而从进程外部发起的相同代码调用则会经过网络传输。

这意味着**无论服务从何处被调用，你都以相同的方式编写服务代码**。网络传输与本地调用之间的优化对开发者是完全透明的。

## 一个类可以定义多个服务吗？不行。 {#multiple-services-per-class-no}

一个类 = 一个服务 = 一个标识符。如果一个类中的方法分属于不同的服务，请将其拆分为两个类。

这是有意为之的设计。将不相关的方法混杂在同一个服务中会破坏网络传输契约的内聚性，并使版本管理变得复杂。

## 服务级装饰器 {#service-level-decorators}

除了方法级装饰器之外，你还可以在**类**级别应用 `@Auth`——这样它将覆盖该类上的每一个 `@Public` 方法：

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

方法级的 `@Auth` 会**覆盖**该方法上的类级别配置（如需更精细的控制，可使用 `AuthConfig` 上的 `inherit` / `override` 标志）。若要允许某个方法匿名访问，请声明 `@Auth({ allowAnonymous: true })`。

> `@Auth` 是唯一能以这种方式在类级别组合生效的装饰器。`@RateLimit`、`@Cache` 以及 `@Public` 的其他选项均仅支持方法级别。

## 反模式 {#anti-patterns}

- **可变的服务状态。** 单例服务会在多次调用之间共享。存储在 `this` 上的状态即为共享状态，并会带来所有相应的并发隐患。请将服务实例状态限制为引用（数据库、缓存、配置）；每次调用独有的状态应存放在方法局部变量或 `Request` 作用域的上下文中。
- **使用 `@Public` 装饰私有方法。** 私有方法本就不应被外部调用。如果你需要一个公开方法，请重命名该方法并将其正式纳入服务契约中。
- **在一个类中混合多个服务身份。** 即使“UsersService”和“AdminService”共享辅助函数，它们也应当是两个独立的类。网络传输契约是按类划分的。
- **省略版本号。** `@Service('users')` 会使版本号**为空**（限定名称仅为 `users`，而非 `users@1.0.0`）。虽然这是一个合法的身份标识，但客户端随后解析 `'users'` 时将没有任何版本锁定。请始终显式标明版本号。
