---
id: "zh/reference/protocol"
slug: "/zh/docs/reference/protocol"
title: "协议与 HTTP 原语"
description: "服务端与浏览器客户端共用的传输契约和 HTTP 机制。"
locale: "zh"
canonicalId: "reference/protocol"
canonicalSha256: "f1cf1144d9b74335"
---

# 协议与 HTTP 原语 {#protocol-and-http-primitives}

有两个包保存了 Titan 与浏览器客户端共用的定义。大多数应用会使用更高层的[服务端](../titan/netron.md)和[客户端](../frontend/netron/browser.md) API。当你需要构建适配器、检查传输契约或诊断兼容性时，这些包就会派上用场。

## `@omnitron-dev/netron-protocol` {#omnitron-devnetron-protocol}

| 导出组 | 用途 |
| --- | --- |
| `Uid`, `uuid`, `MAX_UID_VALUE` | 标识符生成及其传输上限 |
| `Definition`, `Reference` | 服务定义与远程引用 |
| `ServiceContract`, `ServiceMetadata`, `ArgumentInfo`, `MethodInfo`, `PropertyInfo` | 共用的服务描述类型 |
| `Packet`, `createPacket`, `TYPE_*`, `StreamType` | 数据包构建、操作码与流类型 |
| `ErrorCode`, `ErrorCategory`, `ERROR_METADATA` | 通信两端共用的错误分类体系 |
| `TitanError`, `AggregateError`, `ErrorPool` | 结构化错误 |
| `createError`, `ensureError`, `isErrorCode` | 错误构造与类型收窄 |
| `isClientError`, `isServerError`, `isRetryableError`, `getErrorCategory`, `toHttpStatus` | 供调用方和传输层使用的错误分类判断 |
| `getErrorName`, `getDefaultMessage` | 稳定的错误名称与默认兜底描述 |

该包没有任何运行时依赖。它不仅仅包含一组数字常量：服务定义、数据包结构以及错误层级也同样在两端共用。请查阅 [API 索引](./api-index.mdx)，了解当前源码树中的确切导出内容。

兼容的数据包并不意味着已完成身份认证或验证过业务载荷。请将这些关注点保留在各自文档所规定的边界内。不要为现有操作码赋予私有含义；任何协议扩展都必须由通信双方达成一致。

## `@omnitron-dev/netron-http-core` {#omnitron-devnetron-http-core}

| 导出项 | 职责 |
| --- | --- |
| `HttpCacheManager` | 共用的 HTTP 缓存机制 |
| `RetryManager` | 重试与熔断器行为 |
| `QueryBuilder` | 查询配置 |
| `ConfigurableProxy` | 围绕执行器的链式请求配置 |
| `IHttpRequestExecutor` | 用于执行已配置请求的适配器契约 |
| `HttpRequestContext`, `HttpRequestHints`, `HttpRequestMessage` | 各适配器共用的请求类型 |
| `HttpCoreLogger` | 最小化日志记录契约 |

配套类型包括 `CacheOptions`、`CacheStats`、`RetryOptions`、`RetryStats`、`CircuitBreakerOptions` 和 `QueryOptions`。该入口点不导出 `RequestBatcher`。

除非你正在实现执行器，否则请优先使用[浏览器客户端的 HTTP 接口](../frontend/netron/browser.md)。请明确缓存失效、请求取消和资源释放的归属权。仅当操作的幂等性契约允许时，才对产生副作用的请求进行重试。

## 有意地升级服务端与客户端 {#upgrade-server-and-client-deliberately}

请锁定应用依赖并保留锁文件。针对目标契约进行编译，然后通过真实的调用与错误往返测试来验证。服务端重新构建时，已部署的客户端并不会自动获得新的契约。另请参阅[兼容性](./compatibility.md)与[序列化](../titan/netron/serialization.md)。
