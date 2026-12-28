---
id: "zh/reference/protocol"
slug: "/zh/docs/reference/protocol"
title: "协议与 HTTP 原语"
description: "服务端与浏览器客户端共用的传输协议契约与 HTTP 机制。"
locale: "zh"
canonicalId: "reference/protocol"
canonicalSha256: "7cc203fda4d30f8c"
---

# 协议与 HTTP 原语 {#protocol-and-http-primitives}

Titan 与浏览器客户端共用的定义存放在两个包中。大多数应用直接调用更高层的[服务端](../titan/netron.md)和[客户端](../frontend/netron/browser.md) API；只有在构建适配器、排查传输层契约或诊断兼容性问题时，才会直接接触这两个包。

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| 导出组 | 用途 |
| --- | --- |
| `ServiceDescriptor`, `isServiceDescriptor`, `InterfaceOf`, `ServiceMethodName`, `ServiceArguments`, `ServiceResult` | 作为单一事实来源的类型化服务契约，在 `@Service(...)`、`netron-browser` 与 `netron-react` 之间共享 |
| `Uid`, `uuid`, `MAX_UID_VALUE` | 标识符生成及其传输上限 |
| `Definition`, `Reference` | 服务定义与远程引用 |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | 共用的服务描述类型 |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | 数据包构造、操作码与流类型 |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA`, `decodeHttpError` | 两端共用的错误分类体系与 HTTP 错误响应解码 |
| `TitanError`, `AggregateError`, `ErrorPool` | 结构化错误 |
| `createError`, `ensureError`, `isErrorCode` | 错误构造与类型收窄 |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | 供调用方与传输层使用的错误归类 |
| `getErrorName`, `getDefaultMessage` | 稳定的错误名称与默认兜底描述 |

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

该包没有任何运行时依赖。它不仅仅是一组数值常量，还包含共用的服务定义、数据包结构以及错误层级。当前源码树中的完整导出列表请查阅 [API 索引](./api-index.mdx)。

数据包格式兼容并不代表完成了身份认证或业务负载校验，请将这类职责严格保留在文档规定的边界之内。切勿为现有操作码赋予私有语义；任何协议扩展都必须由通信双方事先达成一致。

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| 导出项 | 职责 |
| --- | --- |
| `HttpCacheManager` | 共用的 HTTP 缓存机制 |
| `RetryManager` | 重试与熔断器行为 |
| `QueryBuilder` | 查询参数构建配置 |
| `ConfigurableProxy` | 围绕执行器提供链式请求配置能力 |
| `IHttpRequestExecutor` | 用于执行已配置请求的适配器契约 |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | 适配器之间共用的请求类型 |
| `HttpCoreLogger` | 最小化日志记录契约 |

配套类型包括 `CacheOptions`、`CacheStats`、`RetryOptions`、`RetryStats`、`CircuitBreakerOptions` 与 `QueryOptions`。此入口点不导出 `RequestBatcher`。

除非正在实现自定义执行器，否则请优先使用[浏览器客户端的 HTTP 接口](../frontend/netron/browser.md)。请明确缓存失效、请求取消与资源释放的归属责任；仅当操作的幂等性契约允许时，才对会产生副作用的请求执行重试。

## 有计划地升级服务端与客户端 {#upgrade-server-and-client-deliberately}

请锁定应用依赖版本并妥善保留 lockfile。在基于目标契约完成编译后，务必通过真实调用与错误往返链路进行验证。服务端重新构建并不会让已部署的客户端自动获得新契约。另请参阅[兼容性](./compatibility.md)与[序列化](../titan/netron/serialization.md)。
