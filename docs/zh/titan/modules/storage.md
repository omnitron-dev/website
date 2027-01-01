---
id: "zh/titan/modules/storage"
slug: "/zh/docs/titan/modules/storage"
title: "titan-storage 存储模块"
description: "基于统一流式适配器契约的本地与 S3 对象存储。"
locale: "zh"
canonicalId: "titan/modules/storage"
canonicalSha256: "882ffdfa6da728d1"
---

# titan-storage 存储模块 {#titan-storage}

`@omnitron-dev/titan-storage` 提供 `StorageAdapter`、`LocalAdapter`、`S3Adapter`、`StorageModule` 以及 `STORAGE_ADAPTER` 注入令牌。它负责管理对象字节数据与适配器生命周期；账户记录、权限控制、租户、配额、分享链接以及应用元数据仍由应用代码自行维护。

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

该模块提供 `StorageModule.forRoot({ backend: 's3' | 'local' })`（不提供 `forRootAsync` 或 `isGlobal` 选项），并使用 Titan 的配置与日志依赖注册所选适配器。当前包内已包含 S3 SDK 依赖；选择本地后端时不会初始化 S3 客户端，但不会在安装时移除这些依赖包。两个适配器均实现同一套服务端流式接口；它并非浏览器端上传客户端。

## 配置与生命周期 {#configuration-and-lifecycle}

| 后端 | 配置 |
| --- | --- |
| 本地 | `storage.local.basePath`；默认为 `./data/storage` |
| S3 | `storage.s3`：`bucket`、`accessKeyId`、`secretAccessKey`；可选项 `endpoint`、`region`（`'us-east-1'`）、`forcePathStyle`（`true`）、`maxSockets`（`200`）、`connectionTimeout`（`5000`）、`socketTimeout`（`30000`） |

如果未配置 `storage.s3`，S3 适配器会从环境变量中读取 `S3_ENDPOINT`、`S3_ACCESS_KEY`、`S3_SECRET_KEY` 和 `S3_BUCKET`——这四个环境变量必须全部设置，否则初始化时将抛出异常。请通过运行时配置提供凭据。本地适配器初始化时仅基于应用的工作目录解析配置路径，不会创建文件。首次执行存储操作时才会创建并校验根目录；并发操作会共享该初始化过程。因此，当应用由其他存储提供程序提供服务时，未使用的本地适配器不会改动文件系统。初始化失败会通知所有等待中的调用方，且在存储问题修复后可重新尝试。

S3 初始化会创建客户端，销毁时则会关闭并释放客户端。当适配器作为模块提供程序注册时，其生命周期由 Titan 负责管理；如果调用方直接实例化适配器，则必须自行调用其生命周期方法。

`LocalAdapter.exists()` 和 `S3Adapter.exists()` **仅**在对象不存在时返回 `false`（本地为 `ENOENT`；S3 为 HTTP 404 `NotFound` 或 `NoSuchKey`），而权限错误（403）、不安全路径、连接失败以及其他不明确错误则会继续向上抛出。遇到不可读目录时，用量统计会直接失败，而不会返回看似完整实则残缺的部分统计值。请将持久化数据存放在封装的应用与执行所有者运行时之外。

## 操作接口 {#operations}

执行复制操作时，请向 S3 适配器传入原始对象键。例如 `каталог/a b%20.png` 这样的键会同时保留其中的空格与字面量 `%20`，适配器会自动对复制请求头进行编码。

| 功能域 | 方法 |
| --- | --- |
| 对象字节与元数据 | `put`、`get`、`head`、`exists` |
| 列举与复制 | `list`、`copy` |
| 删除 | `delete`、支持单键失败明细的 `deleteMany` |
| 临时访问分发 | `getSignedUrl` |
| 分片上传 | `createMultipartUpload`、`uploadPart`、`listParts`、`completeMultipartUpload`、`abortMultipartUpload` |
| 存储用量 | `getStorageInfo` |

`put` 接受 Node `Readable` 流或 `Buffer` 以及 `PutOptions`；`get` 返回包含内容元数据的流，并支持字节范围读取和条件读取。`list` 使用续传令牌分页，并支持按前缀分组。复制与上传结果均会返回 ETag，并可能附带后端版本 ID；请勿仅凭该可选返回字段推断版本控制已启用。

| 选项契约 | 字段 |
| --- | --- |
| `PutOptions` | `contentType`、`cacheControl`、`contentDisposition`、`contentEncoding`、`contentLength`、`checksumSHA256`、`metadata` |
| `GetOptions` | `range`（`{ start: number; end: number }`）、`ifNoneMatch`、`ifModifiedSince`、`signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`、`destinationKey`、`metadata`、`metadataDirective`（`'COPY' \| 'REPLACE'`） |
| `ListOptions` | `prefix`、`delimiter`、`maxKeys`、`continuationToken` |

在 `S3Adapter` 和 `LocalAdapter` 中，`get(key, { signal })` 与 `head(key, { signal })` 均接受 `AbortSignal`：触发中止后会取消待处理的 SDK 或文件系统请求，在响应头尚未完成接收时销毁未认领的 S3 流，并停止已返回的读取流（包括字节范围读取）。

`S3Adapter` 会将 `getStorageInfo()` 的结果缓存 `60_000` ms（`STORAGE_INFO_CACHE_TTL`），并将多个调用方的并发冷桶扫描合并为一次扫描（仅在完整遍历后写入缓存、返回浅拷贝，并在 `onDestroy()` 或重新初始化时中止正在进行的扫描）；以每批 `1_000` 个键（`S3_DELETE_BATCH`）分批执行 `deleteMany` 调用；在 `list()`、`listParts()` 和 `getStorageInfo()` 中拒绝缺失、空白、循环或未向前推进的 S3 分页令牌；且 `list()` 条目返回的 `contentType: ''` 为空字符串（如需获取已存储的内容类型，请调用 `head()`）。可通过 `S3Adapter.getReadMetrics(): S3ReadMetrics` 检查 S3 读取传输计数器及 HTTP 代理套接字队列（暴露 `GET`/`HEAD`/`LIST` 的数值型 `S3ReadCounters` 以及 `pool: { active, idle, queued }`，不包含 `ListParts` 与已取消的等待方，且不含任何键名、存储桶名、端点或请求头信息）。在 `LocalAdapter` 中，`put()` 会计算 MD5 ETag 并忽略 `checksumSHA256` / `contentLength`；`get()` 在条件不匹配时抛出 `new Error('Not Modified')`；`list()` 默认将 `maxKeys` 设为 `1000`（传入无效值时抛出 `RangeError`）；`uploadPart()` 校验 `partNumber` 位于 `1..10000` 范围内；而 `getSignedUrl()` 会返回一个附带 `?expires=<ms>` 的占位本地 `file` URI。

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

对于本地存储，请授予服务对其根目录的独占写入权限。对象操作会拒绝越出根目录的路径以及根目录下的符号链接。`.uploads` 目录和 `.meta.json` 附属文件归适配器内部管理。列表游标仅适用于签发该游标时的前缀和分隔符。单页返回结果中的对象与分组前缀均计入 `maxKeys` 计数。

分片上传 ID 与其原始对象键绑定。完成上传时会校验传入的分片编号和 ETag，并在同一文件系统上完成对象组装后再替换原有内容。如果某个分片回执校验失败，原有对象内容仍保持可用，且已上传的分片会保留以便重试。

在完成分片上传前，请使用 `listParts` 从后端获取权威的分片编号和 ETag。本地分片上传的记录信息保存在内存中，进程重启后会丢失；如果无法接受该限制，请使用持久化存储后端。此外，本地适配器的签名 URL 行为还需要应用层提供对应的 HTTP 分发路由。S3 用量统计结果经过缓存，不能用作原子性的配额校验闸门。

## 应用边界 {#application-boundary}

在调用适配器之前，请先解析出允许访问的对象键。资源所有权、访问策略、上传限制以及事务性的元数据变更应在应用服务层中强制执行。切勿仅根据存储操作成功就推断调用方拥有权限。部分删除错误必须保持对清理任务可见。

完整导出类型请参阅[组合边界](../../foundations/composition.md)、[共享访问策略](../../auth/access-policy.md)以及 [API 索引](../../reference/api-index.mdx)。
