---
id: "zh/reference/protocol"
slug: "/zh/docs/reference/protocol"
title: "协议与 HTTP 原语"
description: "服务端与浏览器客户端共用的传输契约及 HTTP 机制。"
locale: "zh"
canonicalId: "reference/protocol"
canonicalSha256: "1bb7f4f1c3ab49e9"
---

# 协议与 HTTP 原语 {#protocol-and-http-primitives}

有两个包保存了由 Titan 和浏览器客户端共用的定义。大多数应用程序会使用更高层级的[服务端](../titan/netron.md)和[客户端](../frontend/netron/browser.md) API。在构建适配器、检查传输契约或诊断兼容性问题时，这些包尤为重要。

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| 导出分组 | 用途 |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | 在 `@Service(...)`、`netron-browser` 和 `netron-react` 之间共享的单一事实来源类型化服务契约 |
| `Uid`, `uuid`, `MAX_UID_VALUE` | 标识符生成及其传输上限 |
| `Definition`, `Reference` | 服务定义与远程引用 |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | 共享的服务描述类型 |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | 数据包构造、操作码与流类型 |
| `CORE_TASK_*` (`CORE_TASK_EMIT`, `CORE_TASK_SUBSCRIBE`, `CORE_TASK_UNSUBSCRIBE`, `CORE_TASK_EXPOSE_SERVICE`, `CORE_TASK_UNEXPOSE_SERVICE`, `CORE_TASK_UNREF_SERVICE`, `CORE_TASK_AUTHENTICATE`, `CORE_TASK_QUERY_INTERFACE`, `CORE_TASK_INVALIDATE_CACHE`) | Titan 与浏览器对端之间共享的显式传输任务名称，确保代码压缩构建后仍保留路由名称 |
| `RemoteSubscriptions` | 由 Titan `RemotePeer` 和浏览器 `WebSocketPeer` 共用的按连接订阅协调器：将并发监听器合并到单个远程 `subscribe` 上，确认在接收批准前到达的传入 `emit` 数据包并缓存最多 `1000` 条待处理事件（`maxQueued`）以进行有序重放，在被拒绝时丢弃已缓存事件，将重放错误路由至 `onReplayError`，并在断开连接时清除/拒绝待处理操作 |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | 两端共享的错误分类体系、HTTP 错误响应解码及 `Retry-After` 延迟辅助函数 |
| `TitanError`, `AggregateError`, `ErrorPool` | 结构化失败对象（`TitanError.responseStatus` 将原始 HTTP 传输状态与映射后的 `httpStatus` 分开保留，且不包含在 RPC 传输信封中） |
| `createError`, `ensureError`, `isErrorCode` | 错误构造与类型收窄 |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | 供调用方和传输层使用的错误分类函数 |
| `getErrorName`, `getDefaultMessage` | 稳定的错误名称与回退描述信息 |

```typescript
import {
  ServiceDescriptor,
  Packet,
  createPacket,
  TYPE_CALL,
  decodeHttpError,
} from '@omnitron-dev/netron-protocol';

interface Catalog {
  read(id: string): Promise<string>;
}

export const CatalogDesc = ServiceDescriptor.of<Catalog>('Catalog', '1.0.0');
export const callPacket = createPacket(
  Packet.nextId(),
  1, // PacketImpulse: 1 = request, 0 = response
  TYPE_CALL,
  { service: CatalogDesc.qualifiedName },
);
export const decoded = decodeHttpError(404, { code: 404, message: 'Not found' });
```

该包没有任何运行时依赖。它不仅仅包含一组数值常量：服务定义、数据包结构以及错误层级体系也均在其中共享。请查阅 [API 索引](./api-index.mdx)，以获取当前源码树中的精确导出列表。

格式兼容的数据包并不意味着已完成身份验证或通过了业务负载校验。请将这些关注点保留在各自文档所规定的边界内。切勿为现有操作码赋予私有含义；任何协议扩展都必须由通信双方达成一致。

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| 导出项 | 职责 |
| --- | --- |
| `HttpCacheManager` | 共享 HTTP 缓存机制：在 `clear()` 时轮换的代际 `scope`、带有 `canContinue` 存活守卫的 `getShared()` 策略匹配单飞合并（single-flight coalescing）、`captureEntry()`、按写入顺序执行的 `maxEntries` + `maxSizeBytes` 淘汰策略（跳过单个超大条目），以及进行中请求的失效分离（in-flight invalidation detachment） |
| `RetryManager` | 重试与滑动窗口熔断器：针对 HTTP `429` 以及 `408`、`5xx`、连接重置和超时要求 `idempotent: true`（遵循 `retryDelayFloorMs` 直到 `maxDelay` 和 `2_147_483_647` 毫秒上限），使用 `RangeError` 校验定时器边界，隔离观察者异常，并对半开状态的探测请求进行隔离限制 |
| `QueryBuilder` | 链式查询配置：为重试或 `.background(interval)` 刷新拍摄选项快照并克隆 `methodInput`，拒绝同时使用 `.optimistic()` 与 `.background()`，将 `.dedupe(intentId)` 的作用域限定为传输层/缓存作用域/服务/方法/意图/乐观更新标识（绝不仅凭缓存键对乐观写入进行去重），并在成功时应用 `.invalidateOn(tags)` |
| `ConfigurableProxy` | 围绕执行器提供的链式请求配置代理 |
| `IHttpRequestExecutor` | 用于执行已配置请求的适配器契约 |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | 由各个适配器共享的请求类型 |
| `HttpCoreLogger` | 最小化的日志记录契约 |

配套类型包括 `CacheOptions`、`CacheStats`、`RetryOptions`、`RetryStats`、`CircuitBreakerOptions` 和 `QueryOptions`。该入口点不导出 `RequestBatcher`。

除非您正在实现自定义执行器，否则请优先使用[浏览器客户端的 HTTP 接口](../frontend/netron/browser.md)。请明确定义缓存失效、请求取消和资源释放的归属权。仅当操作的幂等性契约允许时，才对产生副作用的请求进行重试。

## 有计划地升级服务端与客户端 {#upgrade-server-and-client-deliberately}

锁定应用程序依赖并保留 lockfile。针对目标契约进行编译，然后执行一次真实调用以及一次错误往返测试。重新构建服务端时，已部署的客户端并不会自动获取新的契约。请参阅[兼容性](./compatibility.md)和[序列化](../titan/netron/serialization.md)。
