---
id: "zh/titan/modules/storage"
slug: "/zh/docs/titan/modules/storage"
title: "titan-storage 存储模块"
description: "基于统一流式适配器契约的本地与 S3 对象存储。"
locale: "zh"
canonicalId: "titan/modules/storage"
canonicalSha256: "e1a9899d2412659e"
---

# titan-storage 存储模块 {#titan-storage}

`@omnitron-dev/titan-storage` 提供了 `StorageAdapter`、`LocalAdapter`、`S3Adapter`、`S3Destination`、`S3PutOutcomeUnknownError`、`S3PutAcknowledgementError`、`StorageModule` 以及 `STORAGE_ADAPTER` 注入令牌。它负责管理对象字节数据与适配器生命周期。账户记录、授权、租户、配额、分享链接以及应用元数据仍由应用层代码负责。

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

该模块提供 `StorageModule.forRoot({ backend: 's3' | 'local' })`（不提供 `forRootAsync` 或 `isGlobal` 选项），并使用 Titan 的配置与日志依赖注册所选的单个适配器。该包当前包含 S3 SDK 依赖；选择本地后端可以避免初始化 S3 客户端，但不会在安装时移除这些依赖包。两个适配器均实现相同的服务端流式接口；它并非浏览器上传客户端。

## 配置与生命周期 {#configuration-and-lifecycle}

| 后端 | 配置 |
| --- | --- |
| Local | `storage.local.basePath`；默认为 `./data/storage` |
| S3 | `storage.s3`：`bucket`、`accessKeyId`、`secretAccessKey`；可选 `endpoint`、`region`（`'us-east-1'`）、`forcePathStyle`（`true`）、`maxSockets`（`200`）、`connectionTimeout`（`5000`）、`socketTimeout`（`30000`） |

如果未配置 `storage.s3`，S3 适配器会从环境变量读取 `S3_ENDPOINT`、`S3_ACCESS_KEY`、`S3_SECRET_KEY` 和 `S3_BUCKET`——这四个变量必须全部设置，否则初始化会抛出异常。请通过运行时配置提供凭据。本地后端初始化时会相对于应用的工作目录解析所配置的路径，而不会创建文件。首次执行存储操作时才会创建并校验根目录；并发操作会共享此次初始化工作。因此，当应用由其他提供方服务时，未使用的本地适配器不会改动文件系统。初始化失败的结果会传递给所有正在等待的调用方，且在存储问题修复后可以重试。

S3 初始化会创建两个共享同一个 HTTP 套接字池的 SDK 客户端——标准的自动重试客户端和专用于 `singleAttempt: true` 写入的单次尝试客户端——并且不会记录任何存储桶或端点值。`toJSON()` 返回 `{ backend: 's3' }`，从而确保序列化适配器时不会泄露配置、凭据或客户端实例。`onDestroy()` 会销毁两个客户端并清除当前活动目标。当适配器作为模块提供者注册时，其生命周期归 Titan 管理。直接构造适配器的调用方必须自行调用其生命周期方法。

### 固定 S3 目标 {#pinning-an-s3-destination}

当存储操作必须定向到经过审核的唯一存储桶和端点——绝不允许使用环境默认的 AWS 端点或被修改的运行时配置——请固定一个从独立可信方案加载的 `S3Destination`（`endpoint`、`bucket`、`region`、`forcePathStyle`）：

- `S3Adapter.createVerified(config, logger, expected)` 会初始化一个全新的适配器并在不发起网络请求的情况下校验其活动路由，若校验失败则销毁该适配器（调用方仍需负责 `onDestroy()`）。
- 对于通过依赖注入获得的适配器，可在初始化后通过 `storage instanceof S3Adapter` 收窄类型并调用 `storage.assertDestination(expected)`。
- `endpoint` 必须是显式且不含凭据的 HTTP 或 HTTPS 源（不能包含用户信息、路径前缀、查询字符串或片段）；`bucket`、`region`（默认为 `'us-east-1'`）和 `forcePathStyle`（默认为 `true`）必须完全匹配。
- 一旦固定，中间件会在每次 SDK 调度之前同时校验当前配置和解析后的 HTTP 请求（`protocol`、`hostname`、`port` 以及存储桶路径前缀）——**包括重试**、`getSignedUrl()` 以及 `getStorageInfo()`（甚至在返回缓存的用量前也会校验）。
- 任何目标不匹配、无效路由或配置漂移都会抛出脱敏错误 `S3 destination is unavailable or has changed`，不会泄露凭据、URL 或存储桶名称。已固定的适配器拒绝重新初始化（即使在 `onDestroy()` 之后调用 `onInit()` 也会抛出异常）；更改设置或轮换凭据后请构造新的 `S3Adapter`。

固定目标功能会将解析后的请求路由与预期方案进行比对；它无法识别 DNS 名称或代理背后的真实实体，无法取消已发出的请求，也无法证明调用方已获得授权。

```ts
import {
  S3Adapter,
  type S3Destination,
} from '@omnitron-dev/titan-storage';
import type { ConfigService } from '@omnitron-dev/titan/module/config';
import type { ILoggerModule } from '@omnitron-dev/titan/module/logger';

const expected: S3Destination = {
  endpoint: 'https://s3.internal.example:9000',
  bucket: 'approved-artifacts',
  region: 'us-east-1',
  forcePathStyle: true,
};

export async function withPinnedStorage<T>(
  config: ConfigService,
  logger: ILoggerModule,
  work: (storage: S3Adapter) => Promise<T>,
): Promise<T> {
  const storage = await S3Adapter.createVerified(config, logger, expected);
  try {
    return await work(storage);
  } finally {
    storage.onDestroy();
  }
}
```

`LocalAdapter.exists()` 和 `S3Adapter.exists()` **仅**在对象不存在时返回 `false`（本地为 `ENOENT`；S3 上为 HTTP 404 `NotFound` 或 `NoSuchKey`），而权限错误（403）、不安全路径、连接失败以及不明确的错误则会继续向上传播。用量统计在遇到不可读目录时会直接失败，而不是返回一个看似完整的部分总计。请将持久化数据存放在封装的应用与执行所有者运行时之外。

## 操作接口 {#operations}

执行复制时，请将原始对象键传给 S3 适配器。诸如 `каталог/a b%20.png` 的键会同时保留其中的空格与字面量 `%20`。适配器会自行对复制请求头进行编码。

| 能力面 | 方法 |
| --- | --- |
| 对象字节与元数据 | `put`、`get`、`head`、`exists` |
| 列举与复制 | `list`、`copy` |
| 删除 | `delete`、带逐键失败明细的 `deleteMany` |
| 临时分发 | `getSignedUrl` |
| 分片上传 | `createMultipartUpload`、`uploadPart`、`listParts`、`completeMultipartUpload`、`abortMultipartUpload` |
| 存储用量 | `getStorageInfo` |

`put` 接受 Node 的 `Readable` 或 `Buffer` 以及 `PutOptions`；`get` 返回带有内容元数据的流，并支持字节范围读取和条件读取。`list` 使用续传令牌并可对前缀进行分组。复制和上传结果带有 ETag，且可能带有后端版本 ID。请勿根据可选结果字段推断是否启用了版本控制。

| 选项契约 | 字段 |
| --- | --- |
| `PutOptions` | `contentType`、`singleAttempt?: boolean`、`cacheControl`、`contentDisposition`、`contentEncoding`、`contentLength`、`checksumSHA256`、`metadata` |
| `GetOptions` | `range`（`{ start: number; end: number }`）、`ifNoneMatch`、`ifModifiedSince`、`signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`、`destinationKey`、`metadata`、`metadataDirective`（`'COPY' \| 'REPLACE'`） |
| `ListOptions` | `prefix`、`delimiter`、`maxKeys`、`continuationToken` |

在 `S3Adapter` 和 `LocalAdapter` 上，`get(key, { signal })` 和 `head(key, { signal })` 均接受 `AbortSignal`：触发中止会取消待处理的 SDK 或文件系统请求，在响应头传输途中销毁未认领的 S3 流，并停止已返回的流（包括字节范围读取）。

`S3Adapter` 会将 `getStorageInfo()` 的结果缓存 `60_000` ms（`STORAGE_INFO_CACHE_TTL`），并在多个调用方之间合并并发的冷存储桶扫描（仅在完整遍历完成后填充缓存、返回浅拷贝，并在 `onDestroy()` 或重新初始化时中止正在进行的扫描）；会在 `list()`、`listParts()` 和 `getStorageInfo()` 中拒绝缺失、空白、循环或未向前推进的 S3 分页令牌；并在 `list()` 条目中返回 `contentType: ''`（如需获取已存储的内容类型，请使用 `head()`）。可通过 `S3Adapter.getReadMetrics(): S3ReadMetrics` 查看 S3 读取传输计数器与 HTTP Agent 套接字队列（暴露用于 `GET`/`HEAD`/`LIST` 的数值型 `S3ReadCounters` 以及 `pool: { active, idle, queued }`，不包含 `ListParts` 和已取消的等待方，且不含任何键、存储桶、端点或请求头信息）。在 `LocalAdapter` 上，`put()` 会计算 MD5 ETag 并忽略 `checksumSHA256`、`contentLength` 和 `singleAttempt`；`get()` 在条件不匹配时会抛出 `new Error('Not Modified')`；`list()` 默认将 `maxKeys` 设为 `1000`（遇到无效值时抛出 `RangeError`）；`uploadPart()` 会校验 `partNumber` 是否在 `1..10000` 范围内；而 `getSignedUrl()` 会返回一个带有 `?expires=<ms>` 的占位本地 `file` URI。

### 单次尝试 S3 上传 {#single-attempt-s3-uploads}

当上传属于受容量控制或按幂等性跟踪的任务，且绝不允许 S3 SDK 自动重试 `PutObject` 时，请在 `PutOptions` 中传入 `singleAttempt: true`。适配器会通过其隔离的客户端（`maxAttempts: 1`、`followRegionRedirects: false`）发送该请求，且不会影响普通的 PUT、读取、复制、分片上传或并发调用方。

- **调度前或显式拒绝**会按原样传播：线上发送前的校验、签名或固定目标失败、HTTP `3xx`（包括不跟随重定向的 `301`/`307`）、除 `408` 之外的显式 `4xx`、HTTP `507` 以及 `XMinioStorageFull`。
- **调度后的不明确失败**（连接中断、`408`、除 `507`/`XMinioStorageFull` 之外的 `5xx`）会抛出 `S3PutOutcomeUnknownError`（`code: 'S3_PUT_OUTCOME_UNKNOWN'`，保留 `cause`；`error.key` 返回对象键，同时将其排除在 `error.message` 和 JSON 序列化之外）。
- **`singleAttempt: true` 成功时若缺少 ETag 或 ETag 为空白**，会抛出 `S3PutAcknowledgementError`（`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`，它不是 `S3PutOutcomeUnknownError`）。普通 PUT 保持原有的 `{ etag }` 返回行为。

请在调度前记录唯一对象键、操作 ID 和预期摘要，在同一个适配器上使用 `head(key)` 和 `get(key)` 对账不确定的结果，并依赖持久化的应用层证据，而不是将上传错误或后续读取当作应用提交的证明。`singleAttempt` 仅限制 SDK 重试——它无法阻止调用方重放或代理重试。

```ts
import {
  S3PutAcknowledgementError,
  S3PutOutcomeUnknownError,
  type StorageAdapter,
} from '@omnitron-dev/titan-storage';

export async function uploadOnce(
  storage: StorageAdapter,
  key: string,
  bytes: Buffer,
  operationId: string,
) {
  try {
    const receipt = await storage.put(key, bytes, {
      contentType: 'application/octet-stream',
      metadata: { operation: operationId },
      singleAttempt: true,
    });
    return { outcome: 'acknowledged', receipt } as const;
  } catch (error) {
    if (error instanceof S3PutAcknowledgementError) {
      return { outcome: 'missing-receipt', key, operationId } as const;
    }
    if (error instanceof S3PutOutcomeUnknownError) {
      return { outcome: 'unknown', key: error.key, operationId } as const;
    }
    throw error;
  }
}
```

### 批量删除回执 {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` 会在预先对 `keys` 进行快照和去重（调用后修改输入数组不会产生影响；保留键的精确字面拼写），并在发送任何批次之前校验每个条目是否为非空字符串（`Invalid S3 deletion key`）。键会按每批 `1_000` 个（`S3_DELETE_BATCH`、`Quiet: false`）发送，且每个批次中请求的每个键必须在 `Deleted` 和 `Errors` 中**恰好出现一次**且拼写完全一致：

- 若存在缺失的键，会以 `Incomplete S3 deletion result` 拒绝。
- 若存在空白、重复、矛盾（同时出现在 `Deleted` 和 `Errors` 中）或无关的键，会以 `Unexpected or repeated S3 deletion result` 拒绝。
- 逐键错误会回退为 `Message || Code || 'Deletion failed'`。

一旦发生拒绝，会在发送任何后续批次之前立即停止。先前的批次可能已经删除了对象，因此调用方在遇到拒绝时必须对先前的键进行核对，并且在 Promise 兑现时仍需检查 `errors`。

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

对于本地存储，请赋予服务对其根目录的独占写入权限。对象操作会拒绝逃逸根目录的路径以及根目录下的符号链接。`.uploads` 目录和 `.meta.json` 伴随文件归适配器所有。列举游标归属于签发它的前缀与分隔符。单个分页会将对象与分组前缀同时计入 `maxKeys`。

分片上传 ID 绑定到其原始对象键。最终完成阶段会校验传入的分片编号与 ETag，并在同一文件系统上组装对象，然后再替换其内容。若分片回执有误，原有内容仍保持可用，且已上传的分片会保留以供重试。

在完成分片上传之前，请使用 `listParts` 获取后端权威的分片编号和 ETag。本地分片记录保存在内存中，进程重启后会丢失；如果无法接受该限制，请使用持久化后端。本地适配器的签名 URL 行为同样需要应用层提供 HTTP 分发路由。S3 用量报告经过了缓存；它并非原子性的配额闸门。

## 应用边界 {#application-boundary}

请在调用适配器之前先解析出允许访问的对象键。在应用服务中强制执行资源所有权、访问策略、上传限制以及事务性元数据变更。切勿仅凭存储操作成功就推定已获得授权。部分删除错误必须对清理任务保持可见。

完整的导出类型请参阅[组合边界](../../foundations/composition.md)、[共享访问策略](../../auth/access-policy.md)以及 [API 索引](../../reference/api-index.mdx)。
