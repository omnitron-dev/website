---
id: "zh/titan/modules/storage"
slug: "/zh/docs/titan/modules/storage"
title: "titan-storage 对象存储"
description: "统一流式适配器契约下的本地与 S3 对象存储。"
locale: "zh"
canonicalId: "titan/modules/storage"
canonicalSha256: "dbeb31d880c0a5bc"
---

# titan-storage 对象存储 {#titan-storage}

`@omnitron-dev/titan-storage` 提供了 `StorageAdapter`、`LocalAdapter`、`S3Adapter`、`StorageModule` 以及 `STORAGE_ADAPTER` 注入令牌。它负责管理对象字节数据与适配器生命周期；账户记录、授权、租户、配额、分享链接及应用元数据则仍由应用代码负责维护。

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

该模块会使用 Titan 的配置（config）与日志（logger）依赖来注册所选的适配器。该包目前包含 S3 SDK 依赖；选择本地后端可以避免初始化 S3 客户端，但不会在安装时移除这些依赖包。两个适配器实现的是相同的服务端流式接口，而非浏览器端上传客户端。

## 配置与生命周期 {#configuration-and-lifecycle}

| 后端 | 配置 |
| --- | --- |
| 本地 | `storage.local.basePath`；默认为 `./data/storage` |
| S3 | `storage.s3`：`bucket`、`accessKeyId`、`secretAccessKey`；可选 `endpoint`、`region`、`forcePathStyle`、`maxSockets`、`connectionTimeout`、`socketTimeout` |

如果未配置 `storage.s3`，S3 适配器会从环境变量中读取 `S3_ENDPOINT`、`S3_ACCESS_KEY`、`S3_SECRET_KEY` 和 `S3_BUCKET`。请通过运行时配置提供凭据。本地适配器的初始化会基于应用的工作目录解析所配置的路径，但不会创建文件。首次执行存储操作时才会创建并校验根目录，且并发操作会共享这一初始化过程。因此，当应用使用其他存储提供程序时，未使用的本地适配器不会改动文件系统。初始化失败的错误会传递给所有等待中的调用方，在存储问题修复后即可重试。

S3 适配器在初始化时会创建客户端，在销毁时关闭该客户端。当适配器作为模块提供者（provider）注册时，其生命周期由 Titan 负责管理；如果调用方直接手动构造适配器实例，则必须自行调用其生命周期方法。

当对象不存在时，`exists()` 会返回 `false`。权限错误、不安全路径以及损坏的元数据仍会作为错误抛出。用量统计在遇到不可读的目录时会直接报错失败，而不是返回一个看似完整实则残缺的总计结果。请将持久化数据存放在封装的应用及执行宿主（execution-owner）运行时之外。

## 操作 {#operations}

执行复制操作时，请向 S3 适配器传入原始对象键（object key）。例如 `каталог/a b%20.png` 这样的键会同时保留其中的空格以及字面量 `%20`，适配器会自动对复制请求头进行编码。

| 功能分类 | 方法 |
| --- | --- |
| 对象字节与元数据 | `put`、`get`、`head`、`exists` |
| 列表与复制 | `list`、`copy` |
| 删除 | `delete`、支持按单个键报告失败的 `deleteMany` |
| 临时分发 | `getSignedUrl` |
| 分片上传 | `createMultipartUpload`、`uploadPart`、`listParts`、`completeMultipartUpload`、`abortMultipartUpload` |
| 用量统计 | `getStorageInfo` |

`put` 接收 Node `Readable` 或 `Buffer` 以及 `PutOptions`；`get` 返回带有内容元数据的流，并支持字节范围读取（byte range）与条件读取（conditional read）。`list` 使用续传令牌（continuation token）进行分页，且支持按前缀分组。复制和上传的返回结果中会携带 ETag，并可能包含后端的版本 ID（version ID）；请勿仅凭该可选结果字段来推断是否启用了版本控制。

| 选项契约 | 字段 |
| --- | --- |
| `PutOptions` | `contentType`、`cacheControl`、`contentDisposition`、`contentEncoding`、`contentLength`、`checksumSHA256`、`metadata` |
| `GetOptions` | `range`（`{ start, end? }`）、`ifNoneMatch`、`ifModifiedSince` |
| `CopyOptions` | `metadataDirective`（`'COPY' \| 'REPLACE'`）、`contentType`、`metadata` |
| `ListOptions` | `prefix`、`delimiter`、`maxKeys`、`continuationToken` |

`S3Adapter` 会将 `getStorageInfo()` 的结果缓存 `60_000` 毫秒（`STORAGE_INFO_CACHE_TTL`），并将 `deleteMany` 调用按每批 `1_000` 个键（`S3_DELETE_BATCH`）分批执行。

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

对于本地存储，应授予服务对其根目录的独占写入权限。对象操作会拒绝越出根目录的路径以及根目录下的符号链接。`.uploads` 目录和 `.meta.json` 附属元数据文件由适配器内部管理。列表游标（listing cursor）与生成它的前缀（`prefix`）和分隔符（`delimiter`）绑定。单页返回结果中的对象数量与分组前缀数量都会计入 `maxKeys`。

分片上传 ID 与其原始对象键绑定。完成上传（finalization）时会校验传入的分片编号与 ETag，并在同一文件系统上完成对象组装后再替换原有内容。如果某个分片回执校验失败，原有对象内容仍会保持可用，已上传的分片也会保留以便重试。

在完成分片上传前，请使用 `listParts` 获取后端权威的分片编号与 ETag。本地适配器的分片记录保存在内存中，进程重启后会丢失；如果无法接受该限制，请使用持久化的存储后端。本地适配器的签名 URL 功能还需要应用提供对应的 HTTP 分发路由。S3 的用量统计数据存在缓存，因此不能用作原子性的配额校验门控。

## 应用边界 {#application-boundary}

在调用适配器之前，请先解析并确认经许可的对象键。资源归属、访问策略、上传限制以及事务性的元数据变更均应在应用服务层强制执行。切勿仅根据存储操作成功就推定具备访问授权。部分删除失败的错误必须对清理任务保持可见。

完整的导出类型请参阅[组合边界](../../foundations/composition.md)、[共享访问策略](../../auth/access-policy.md)以及 [API 索引](../../reference/api-index.mdx)。
