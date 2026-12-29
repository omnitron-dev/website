---
id: "zh/titan/modules/storage"
slug: "/zh/docs/titan/modules/storage"
title: "titan-storage 存储模块"
description: "在统一流式适配器契约背后提供本地与 S3 对象存储。"
locale: "zh"
canonicalId: "titan/modules/storage"
canonicalSha256: "47f8104d7ea852eb"
---

# titan-storage 存储模块 {#titan-storage}

`@omnitron-dev/titan-storage` 提供了 `StorageAdapter`、`LocalAdapter`、
`S3Adapter`、`StorageModule` 以及 `STORAGE_ADAPTER` 注入令牌。
它负责管理对象字节数据与适配器生命周期。账户记录、授权、
租户、配额、共享链接以及应用元数据仍属于应用代码职责范围。

```ts
import { Module, Inject, Injectable } from '@omnitron-dev/titan';
import {
  StorageModule,
  STORAGE_ADAPTER,
  type StorageAdapter,
} from '@omnitron-dev/titan-storage';

@Injectable()
class ReportsStore {
  constructor(@Inject(STORAGE_ADAPTER) private readonly storage: StorageAdapter) {}

  async save(key: string, body: Buffer) {
    return this.storage.put(key, body, { contentType: 'application/pdf' });
  }
}

@Module({
  imports: [StorageModule.forRoot({ backend: 'local' })],
  providers: [ReportsStore],
  exports: [ReportsStore],
})
export class ReportsModule {}
```

该模块提供 `StorageModule.forRoot({ backend: 's3' | 'local' })`（不提供
`forRootAsync` 或 `isGlobal` 选项），并使用 Titan 的配置与日志依赖项注册
一个选定的适配器。该包目前包含 S3 SDK 依赖；选择本地后端会避免初始化 S3 客户端，
但不会从安装依赖中移除这些包。两个适配器均实现相同的服务端流式接口；
它并非浏览器端上传客户端。

## 配置与生命周期 {#configuration-and-lifecycle}

| 后端 | 配置 |
| --- | --- |
| 本地（Local） | `storage.local.basePath`；默认为 `./data/storage` |
| S3 | `storage.s3`：`bucket`、`accessKeyId`、`secretAccessKey`；可选字段包括 `endpoint`、`region`（`'us-east-1'`）、`forcePathStyle`（`true`）、`maxSockets`（`200`）、`connectionTimeout`（`5000`）、`socketTimeout`（`30000`） |

若未配置 `storage.s3`，S3 将从环境变量中读取 `S3_ENDPOINT`、`S3_ACCESS_KEY`、
`S3_SECRET_KEY` 和 `S3_BUCKET` —— 这四个变量必须全部设置，否则初始化将抛出异常。
请通过运行时配置提供凭证。本地初始化会基于应用的工作目录解析配置路径，而不会立即创建文件。
首次存储操作会创建并校验根目录；并发操作会共享此次初始化工作。
因此，当应用使用其他提供程序提供服务时，未使用的本地适配器不会改动文件系统。
失败的初始化结果会传递给所有正在等待的调用方，并在存储问题修复后支持重试。

S3 初始化会创建其客户端；销毁阶段会将其销毁。当适配器作为模块提供者注册时，
生命周期归属 Titan 管理。直接构造适配器的调用方必须自行调用其生命周期方法。

对于缺失的对象，`LocalAdapter.exists()` 会返回 `false`，同时允许权限错误、
不安全路径以及损坏的元数据作为异常向上传播。`S3Adapter.exists()` 在发生任何
`HeadObject` 错误（包括认证、权限或网络故障）时均返回 `false`，因此当需要区分
对象缺失与传输或凭证错误时，请直接调用 `head()`。用量计算在遇到不可读目录时会直接失败，
而不会返回一个看似完整实则残缺的部分总计。请将持久化数据存放在已封装的应用和执行所有者运行时之外。

## 操作 {#operations}

在 S3 适配器上执行复制操作时，请传入原始对象键。例如 `каталог/a b%20.png` 这样的键
会同时保留其中的空格和字面量 `%20`。适配器会负责对复制请求头进行编码。

| 功能域 | 方法 |
| --- | --- |
| 对象字节与元数据 | `put`、`get`、`head`、`exists` |
| 列表与复制 | `list`、`copy` |
| 删除 | `delete`、支持按单个键报告失败的 `deleteMany` |
| 临时访问分发 | `getSignedUrl` |
| 分片上传 | `createMultipartUpload`、`uploadPart`、`listParts`、`completeMultipartUpload`、`abortMultipartUpload` |
| 用量 | `getStorageInfo` |

`put` 接受 Node `Readable` 或 `Buffer` 以及 `PutOptions`；`get` 返回带有内容元数据的流，
并支持字节范围读取与条件读取。`list` 使用续传令牌（continuation token），并支持按前缀分组。
复制和上传结果会携带 ETag，且可能携带后端版本 ID。请勿根据可选的结果字段推断是否启用了版本控制。

| 选项契约 | 字段 |
| --- | --- |
| `PutOptions` | `contentType`、`cacheControl`、`contentDisposition`、`contentEncoding`、`contentLength`、`checksumSHA256`、`metadata` |
| `GetOptions` | `range`（`{ start: number; end: number }`）、`ifNoneMatch`、`ifModifiedSince` |
| `CopyOptions` | `sourceKey`、`destinationKey`、`metadata`、`metadataDirective`（`'COPY' \| 'REPLACE'`） |
| `ListOptions` | `prefix`、`delimiter`、`maxKeys`、`continuationToken` |

`S3Adapter` 会将 `getStorageInfo()` 结果缓存 `60_000` 毫秒（`STORAGE_INFO_CACHE_TTL`），
以每次 `1_000` 个键的批次大小分批调用 `deleteMany`（`S3_DELETE_BATCH`），并在 `list()`
条目中返回 `contentType: ''`（如需获取已存储的内容类型，请使用 `head()`）。在 `LocalAdapter` 上，
`put()` 会计算 MD5 ETag 并忽略 `checksumSHA256` / `contentLength`；`get()` 在条件不匹配时
会抛出 `new Error('Not Modified')`；`list()` 默认将 `maxKeys` 设为 `1000`（若传入无效值则抛出
`RangeError`）；`uploadPart()` 会校验 `partNumber` 是否位于 `1..10000` 范围内；而 `getSignedUrl()`
则返回一个带有 `?expires=<ms>` 的占位本地 `file` URI。

### 流式读写与签名 URL {#streaming-and-signed-urls}

```typescript
import { Readable } from 'node:stream';
import type { StorageAdapter } from '@omnitron-dev/titan-storage';

export async function storeAndDownload(storage: StorageAdapter, key: string) {
  const { etag } = await storage.put(key, Readable.from([Buffer.from('report')]), {
    contentType: 'text/plain; charset=utf-8',
    cacheControl: 'private, max-age=60',
    metadata: { source: 'worker' },
  });

  const result = await storage.get(key, { range: { start: 0, end: 5 } });
  const downloadUrl = await storage.getSignedUrl(key, 300); // 5-minute TTL
  return { etag, contentLength: result.contentLength, downloadUrl, stream: result.body };
}
```

### 分片上传流程 {#multipart-upload-flow}

```typescript
import type { StorageAdapter } from '@omnitron-dev/titan-storage';

export async function uploadLargeObject(
  storage: StorageAdapter,
  key: string,
  chunks: Buffer[],
) {
  const { uploadId } = await storage.createMultipartUpload({
    key,
    contentType: 'application/octet-stream',
  });

  try {
    for (let i = 0; i < chunks.length; i++) {
      const body = chunks[i]!;
      await storage.uploadPart({
        uploadId,
        key,
        partNumber: i + 1,
        body,
        contentLength: body.length,
      });
    }

    // Read authoritative part numbers and ETags back from the backend before finalizing.
    const uploaded = await storage.listParts(uploadId, key);
    return await storage.completeMultipartUpload(
      uploadId,
      key,
      uploaded.map(({ partNumber, etag }) => ({ partNumber, etag })),
    );
  } catch (error) {
    await storage.abortMultipartUpload(uploadId, key);
    throw error;
  }
}
```

对于本地存储，请授予服务对其根目录的独占写入权限。对象操作会拒绝越出根目录的路径
以及根目录下的符号链接。`.uploads` 目录和 `.meta.json` 附属文件归适配器所有。
列表游标归属于签发该游标的前缀和分隔符。单页结果会将对象和分组前缀同时计入 `maxKeys`。

分片上传 ID 与其原始对象键绑定。完成分片上传时会校验传入的分片编号与 ETag，
并在替换原有内容之前于同一文件系统上完成对象组装。如果某个分片回执校验失败，
原有内容仍保持可用，且已上传的分片会保留以供重试。

在完成分片上传前，请使用 `listParts` 获取后端权威的分片编号与 ETag。
本地分片上传的账本记录保存在内存中，进程重启后会丢失；若无法接受该限制，请使用持久化后端。
本地适配器的签名 URL 行为同样需要应用层提供 HTTP 分发路由。S3 用量报告经过了缓存，
不能作为原子性的配额检查门控。

## 应用边界 {#application-boundary}

在调用适配器之前，先解析并确定允许访问的对象键。应在应用服务中强制执行资源所有权、
访问策略、上传限制和事务性元数据变更。切勿仅凭存储操作成功就推断已获得授权。
部分删除错误必须对清理任务保持可见。

完整导出类型请参阅[组合边界](../../foundations/composition.md)、
[共享访问策略](../../auth/access-policy.md)以及
[API 索引](../../reference/api-index.mdx)。
