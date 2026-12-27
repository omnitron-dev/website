---
id: "zh/titan/modules/storage"
slug: "/zh/docs/titan/modules/storage"
title: "titan-storage 存储模块"
description: "统一流式适配器契约下的本地与 S3 对象存储。"
locale: "zh"
canonicalId: "titan/modules/storage"
canonicalSha256: "ef5a8cc8e212e2c4"
---

# titan-storage 存储模块 {#titan-storage}

`@omnitron-dev/titan-storage` 提供 `StorageAdapter`、`LocalAdapter`、`S3Adapter`、`StorageModule` 以及 `STORAGE_ADAPTER` 注入令牌。它负责管理对象字节数据和适配器生命周期。账户记录、授权、租户、配额、分享链接以及应用元数据仍由应用代码自行负责。

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

该模块会使用 Titan 的配置和日志依赖来注册所选定的适配器。当前包中已包含 S3 SDK 依赖；选择本地后端时不会初始化 S3 客户端，但不会将这些依赖包从安装中移除。两个适配器实现相同的服务端流式接口；该包并非浏览器端上传客户端。

## 配置与生命周期 {#configuration-and-lifecycle}

| 后端 | 配置 |
| --- | --- |
| Local | `storage.local.basePath`；默认为 `./data/storage` |
| S3 | `storage.s3`：`bucket`、`accessKeyId`、`secretAccessKey`；可选字段包括 `endpoint`、`region`、`forcePathStyle`、`maxSockets`、`connectionTimeout`、`socketTimeout` |

如果未配置 `storage.s3`，S3 适配器会从环境变量中读取 `S3_ENDPOINT`、`S3_ACCESS_KEY`、`S3_SECRET_KEY` 和 `S3_BUCKET`。请通过运行时配置提供凭据。本地初始化会相对于应用的工作目录解析所配置的路径，但不会立即创建文件。首次执行存储操作时才会创建并校验根目录；并发操作会共享此次初始化工作。因此，当应用使用其他提供程序时，未使用的本地适配器不会改动文件系统。如果初始化失败，所有等待中的调用方都会收到该错误，并且在存储问题修复后可以重试。

S3 初始化会创建其客户端；销毁（teardown）阶段则会关闭并清理该客户端。当适配器作为模块提供程序注册时，其生命周期由 Titan 管理。直接构造适配器的调用方必须自行调用其生命周期方法。

对于不存在的对象，`exists()` 会返回 `false`。权限错误、不安全路径和损坏的元数据仍会抛出错误。容量统计在遇到不可读目录时会直接失败，而不会返回一个看似完整、实则残缺的统计总量。请将持久化数据保存在密封的应用和执行所有者（execution-owner）运行时之外。

## 操作 {#operations}

执行复制操作时，请向 S3 适配器传入原始对象键。例如 `каталог/a b%20.png` 这样的键会同时保留其中的空格以及字面量 `%20`。适配器会负责对复制请求头进行编码。

| 功能面 | 方法 |
| --- | --- |
| 对象字节与元数据 | `put`、`get`、`head`、`exists` |
| 列举与复制 | `list`、`copy` |
| 删除 | `delete`、按单个键返回失败详情的 `deleteMany` |
| 临时分发 | `getSignedUrl` |
| 分片上传 | `createMultipartUpload`、`uploadPart`、`listParts`、`completeMultipartUpload`、`abortMultipartUpload` |
| 存储用量 | `getStorageInfo` |

`put` 接受 Node `Readable` 或 `Buffer` 以及 `PutOptions`；`get` 返回带有内容元数据的流，并支持字节范围读取和条件读取。`list` 使用续传令牌（continuation token），并支持按前缀分组。复制和上传结果会包含 ETag，并可能包含后端版本 ID。请勿仅根据可选的结果字段推断是否启用了版本控制。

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

对于本地存储，请为服务授予对其根目录的独占写入权限。对象操作会拒绝逃逸出根目录的路径以及根目录下的符号链接。`.uploads` 目录和 `.meta.json` 伴随文件归适配器专有。列表游标绑定于签发该游标的前缀和分隔符。分页计算 `maxKeys` 时会同时计入对象和分组前缀。

分片上传 ID 绑定于其原始对象键。完成上传（finalization）时会校验传入的分片编号和 ETag，并在同一文件系统上组装对象，然后再替换原对象内容。若某个分片回执校验失败，原有内容仍保持可用，且已上传的分片会保留以便重试。

在完成分片上传前，请使用 `listParts` 从后端获取权威的分片编号和 ETag。本地分片上传的状态记录保存在内存中，进程重启后会丢失；如果无法接受这一限制，请使用持久化后端。此外，本地适配器的签名 URL 行为还需要应用提供对应的 HTTP 分发路由。S3 的用量统计数据经过缓存，不能作为原子性的配额检查门控。

## 应用边界 {#application-boundary}

在调用适配器之前，请先解析出被允许访问的对象键。资源归属、访问策略、上传限制以及事务性的元数据变更都应在应用服务层中强制执行。切勿仅凭存储操作成功就推断用户拥有相应权限。部分删除失败的错误必须对清理任务保持可见。

有关完整的导出类型，请参阅[组合边界](../../foundations/composition.md)、[共享访问策略](../../auth/access-policy.md)和[API 索引](../../reference/api-index.mdx)。
