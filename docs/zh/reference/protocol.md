---
id: "zh/reference/protocol"
slug: "/zh/docs/reference/protocol"
title: "协议与 HTTP 原语"
description: "服务端与浏览器客户端共用的传输契约及 HTTP 核心机制。"
locale: "zh"
canonicalId: "reference/protocol"
canonicalSha256: "037e958a378e5b0c"
---

# 协议与 HTTP 原语 {#protocol-and-http-primitives}

Titan 与浏览器客户端共用来自两个软件包的定义。大多数应用使用更高层级的[服务端](../titan/netron.md)和[客户端](../frontend/netron/browser.md) API。当需要构建适配器、检查传输契约或诊断兼容性问题时，这两个软件包尤为重要。

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| 导出族 | 用途 |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | 跨 `@Service(...)`、`netron-browser` 和 `netron-react` 共享的单一事实来源类型化服务契约 |
| `Uid`, `uuid`, `MAX_UID_VALUE` | 标识符生成及其传输上限 |
| `Definition`, `Reference` | 服务定义与远程引用 |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | 共享的服务描述类型 |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | 数据包构造、操作码与流类型 |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError`, `parseRetryAfterMs`, `retryDelayFloorMs` | 两端共享的错误分类体系、HTTP 错误响应解码以及 `Retry-After` 延迟辅助工具 |
| `TitanError`, `AggregateError`, `ErrorPool` | 结构化故障（`TitanError.responseStatus` 独立于映射后的 `httpStatus` 保留原始 HTTP 传输状态码，且不包含在 RPC 传输信封中） |
| `createError`, `ensureError`, `isErrorCode` | 错误构造与类型收窄 |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | 面向调用方与传输层的错误分类 |
| `getErrorName`, `getDefaultMessage` | 稳定名称与兜底描述 |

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

该软件包没有任何运行时依赖。它不仅仅是一组数值常量：服务定义、数据包结构以及错误层级体系同样在此共享。请查阅 [API 索引](./api-index.mdx)，了解当前源码树中的精确导出项。

兼容的数据包既不代表已完成身份验证，也不意味着业务负载已通过校验。请将这些关注点保留在各自文档所定义的边界内。切勿为现有操作码赋予私有含义；任何协议扩展都必须由通信双方达成一致。

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| 导出项 | 职责 |
| --- | --- |
| `HttpCacheManager` | 共享的 HTTP 缓存机制：在调用 `clear()` 时轮换生成世代 `scope`、带 `canContinue` 存活守卫的 `getShared()` 策略匹配单飞合并（single-flight coalescing）、`captureEntry()`、按写入顺序执行的 `maxEntries` + `maxSizeBytes` 淘汰策略（跳过单个超大条目），以及飞行中失效分离（in-flight invalidation detachment） |
| `RetryManager` | 重试与滑动窗口熔断器：针对 HTTP `429` 以及 `408`、`5xx`、连接重置和超时均要求 `idempotent: true`（遵循 `retryDelayFloorMs`，上限为 `maxDelay` 和 `2_147_483_647` ms），使用 `RangeError` 校验定时器边界，隔离观察者异常，并对半开状态探测进行隔离保护 |
| `QueryBuilder` | 流式查询配置：为重试或 `.background(interval)` 刷新保存选项快照并克隆 `methodInput`，拒绝同时使用 `.optimistic()` 与 `.background()`，将 `.dedupe(intentId)` 的作用域限定于传输层/缓存作用域/服务/方法/意图/乐观状态（绝不仅凭缓存键对乐观写入进行去重），并在成功时应用 `.invalidateOn(tags)` |
| `ConfigurableProxy` | 围绕执行器的流式请求配置 |
| `IHttpRequestExecutor` | 用于执行已配置请求的适配器契约 |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | 适配器共享的请求类型 |
| `HttpCoreLogger` | 最小化日志记录契约 |

配套类型包括 `CacheOptions`、`CacheStats`、`RetryOptions`、`RetryStats`、`CircuitBreakerOptions` 和 `QueryOptions`。该入口点不导出 `RequestBatcher`。

除非正在实现自定义执行器，否则请优先使用[浏览器客户端的 HTTP 接口](../frontend/netron/browser.md)。请明确缓存失效、请求取消及资源销毁的归属权。仅在操作的幂等性契约允许时，才对产生副作用的请求进行重试。

## 有计划地升级服务端与客户端 {#upgrade-server-and-client-deliberately}

请固定应用依赖版本并保留锁文件。针对目标契约完成编译后，再实际执行一次真实调用和一次错误往返测试。重新构建服务端并不会让已部署的客户端自动获得新契约。请参阅[兼容性](./compatibility.md)与[序列化](../titan/netron/serialization.md)。
