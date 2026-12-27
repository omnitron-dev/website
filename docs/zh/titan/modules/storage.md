---
id: "zh/titan/modules/storage"
slug: "/zh/docs/titan/modules/storage"
title: "titan-storage 存储模块"
description: "在统一的流式适配器契约背后提供本地与 S3 对象存储。"
locale: "zh"
canonicalId: "titan/modules/storage"
canonicalSha256: "3106ef0e10469399"
---

# titan-storage 存储模块 {#titan-storage}

`@omnitron-dev/titan-storage` 提供了 `StorageAdapter`、`LocalAdapter`、`S3Adapter`、`StorageModule` 以及 `STORAGE_ADAPTER` 注入令牌。它负责对象字节数据和适配器生命周期。账号记录、授权、租户、配额、分享链接以及应用元数据仍由应用代码负责。

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

该模块使用 Titan 的配置和日志依赖注册一个所选的适配器。该包目前包含 S3 SDK 依赖；选择本地后端可避免初始化 S3 客户端，但不会将这些包从安装中移除。两个适配器实现相同的服务端流式接口；它不是浏览器上传客户端。

## 配置与生命周期 {#configuration-and-lifecycle}

| 后端 | 配置 |
| --- | --- |
| 本地 | `storage.local.basePath`；默认为 `./data/storage` |
| S3 | `storage.s3`：`bucket`、`accessKeyId`、`secretAccessKey`；可选 `endpoint`、`region`、`forcePathStyle`、`maxSockets`、`connectionTimeout`、`socketTimeout` |

如果未配置 `storage.s3`，S3 会从环境变量中读取 `S3_ENDPOINT`、`S3_ACCESS_KEY`、`S3_SECRET_KEY` 和 `S3_BUCKET`。请通过运行时配置提供凭证。本地初始化会根据应用的工作目录解析所配置的路径，而不会创建文件。首次存储操作会创建并校验根目录；并发操作会共享这项初始化工作。因此，当应用由另一个提供程序提供服务时，未使用的本地适配器不会改动文件系统。失败的初始化会传递给每个等待中的调用方，并在存储问题修复后可以重试。

S3 初始化会创建其客户端；销毁时会将其关闭。当适配器作为模块提供程序注册时，生命周期归属由 Titan 管理。直接构造适配器的调用方必须自行调用其生命周期方法。

对于不存在的对象，`exists()` 会返回 `false`。权限错误、不安全路径以及损坏的元数据仍会作为错误抛出。用量计算在遇到不可读目录时会直接失败，而不是返回一个看似完整的部分统计总额。请将持久化数据保存在密封的应用和执行所有者运行时之外。

## 操作 {#operations}

复制对象时，请将原始对象键传给 S3 适配器。像 `каталог/a b%20.png` 这样的键会同时保留其中的空格和字面量 `%20`。适配器会对复制请求头进行编码。

| 接口面 | 方法 |
| --- | --- |
| 对象字节与元数据 | `put`、`get`、`head`、`exists` |
| 列表与复制 | `list`、`copy` |
| 删除 | `delete`、按单个键报告失败的 `deleteMany` |
| 临时分发 | `getSignedUrl` |
| 分片上传 | `createMultipartUpload`、`uploadPart`、`listParts`、`completeMultipartUpload`、`abortMultipartUpload` |
| 用量统计 | `getStorageInfo` |

`put` 接受 Node `Readable` 或 `Buffer` 以及 `PutOptions`；`get` 返回带有内容元数据的流，并支持字节范围读取和条件读取。`list` 使用续传令牌，并可以对前缀进行分组。复制和上传结果带有 ETag，且可能带有后端版本 ID。不要根据可选结果字段推断是否启用了版本控制。

对于本地存储，请授予服务对其根目录的独占写入权限。对象操作会拒绝越出根目录的路径以及根目录下的符号链接。`.uploads` 目录和 `.meta.json` 附属文件归适配器专用。列表游标属于签发该游标的前缀和分隔符。单页会将对象和分组前缀一并计入 `maxKeys`。

分片上传 ID 绑定到其原始对象键。完成阶段会校验传入的分片编号和 ETag，并在替换原有内容之前在同一文件系统上组装对象。错误的分片回执会保留原有可用内容，同时已上传的分片仍保留以供重试。

在完成分片上传之前，请使用 `listParts` 获取后端权威的分片编号和 ETag。本地分片上传的状态记录保存在内存中，进程重启后会丢失；如果无法接受该限制，请使用持久化后端。本地适配器的签名 URL 行为还需要应用提供 HTTP 分发路由。S3 用量报告存在缓存，不能用作原子性的配额闸门。

## 应用边界 {#application-boundary}

在调用适配器之前，先解析出一个被允许访问的对象键。在应用服务中强制执行资源所有权、访问策略、上传限制以及事务性的元数据变更。切勿仅凭存储操作成功就推断已获得授权。部分删除产生的错误必须保持对清理任务可见。

完整的导出类型请参见[组合边界](../../foundations/composition.md)、[共享访问策略](../../auth/access-policy.md)以及[API 索引](../../reference/api-index.mdx)。
