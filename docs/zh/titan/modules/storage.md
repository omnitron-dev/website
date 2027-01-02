---
id: "zh/titan/modules/storage"
slug: "/zh/docs/titan/modules/storage"
title: "titan-storage 存储模块"
description: "基于统一流式适配器契约的本地与 S3 对象存储。"
locale: "zh"
canonicalId: "titan/modules/storage"
canonicalSha256: "ea6e54161bc7641f"
---

# titan-storage 存储模块 {#titan-storage}

`@omnitron-dev/titan-storage` 提供了 `StorageAdapter`、`LocalAdapter`、`S3Adapter`、`S3Destination`、`S3PutOutcomeUnknownError`、`S3PutAcknowledgementError`、`S3DeleteVersionOutcomeUnknownError`、`StorageModule` 以及 `STORAGE_ADAPTER` 注入令牌。它负责管理对象字节数据与适配器生命周期。账户记录、权限认证、租户、配额、分享链接以及应用元数据仍由应用代码自行负责。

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

该模块提供 `StorageModule.forRoot({ backend: 's3' | 'local' })`（不提供 `forRootAsync` 或 `isGlobal` 选项），并使用 Titan 的配置与日志依赖项注册所选适配器。该包目前包含 S3 SDK 依赖；选择本地后端可以避免初始化 S3 客户端，但不会在安装时移除这些依赖包。两种适配器实现了相同的服务端流式接口；它并非浏览器上传客户端。

## 配置与生命周期 {#configuration-and-lifecycle}

| 后端 | 配置项 |
| --- | --- |
| Local（本地） | `storage.local.basePath`；默认值为 `./data/storage` |
| S3 | `storage.s3`：`bucket`、`accessKeyId`、`secretAccessKey`；可选项包括 `endpoint`、`region`（`'us-east-1'`）、`forcePathStyle`（`true`）、`maxSockets`（`200`）、`connectionTimeout`（`5000`）、`socketTimeout`（`30000`） |

如果缺少 `storage.s3` 配置，S3 会从环境变量中读取 `S3_ENDPOINT`、`S3_ACCESS_KEY`、`S3_SECRET_KEY` 和 `S3_BUCKET`——这四个变量必须全部设置，否则初始化会抛出异常。请通过运行时配置提供凭据。本地初始化会基于应用的工作目录解析配置路径，但不会创建文件。首次存储操作才会创建并校验根目录；并发操作会共享此初始化过程。因此，当应用使用其他提供程序时，未使用的本地适配器不会改动文件系统。初始化失败会通知所有等待中的调用方，且在修复存储问题后可以重试。

S3 初始化会创建两个共享同一 HTTP 套接字池的 SDK 客户端——即标准重试客户端以及专用于 `singleAttempt: true` 写入的单次尝试客户端——并且不会记录任何存储桶或端点信息。`toJSON()` 返回 `{ backend: 's3' }`，从而确保序列化适配器时不会泄露配置、凭据或客户端实例。`onDestroy()` 会销毁这两个客户端并清除当前活动目标。当适配器作为模块提供者注册时，其生命周期由 Titan 负责管理；直接构造适配器的调用方则必须自行调用其生命周期方法。

### 固定 S3 目标地址 {#pinning-an-s3-destination}

当存储操作必须指向经过审查的特定存储桶与端点——而绝不能使用环境默认的 AWS 端点或被篡改的运行时配置——时，请固定一个从独立可信计划加载的 `S3Destination`（包含 `endpoint`、`bucket`、`region`、`forcePathStyle`）：

- `S3Adapter.createVerified(config, logger, expected)` 会初始化一个全新的适配器，并在不发起网络请求的情况下校验其活动路由；如果校验失败，则销毁该适配器（成功时仍由调用方负责调用 `onDestroy()`）。
- 对于通过依赖注入获得的适配器，请在初始化后通过 `storage instanceof S3Adapter` 收窄类型并调用 `storage.assertDestination(expected)`。
- `endpoint` 必须是明确且不含凭据的 HTTP 或 HTTPS 源（不得包含用户信息、路径前缀、查询字符串或片段）；`bucket`、`region`（默认为 `'us-east-1'`）以及 `forcePathStyle`（默认为 `true`）必须完全匹配。
- 一旦固定，中间件会在每次 SDK 请求分派之前——**包括重试**、`getSignedUrl()` 和 `getStorageInfo()`（甚至在返回缓存的用量信息之前）——同时校验当前配置与解析后的 HTTP 请求（`protocol`、`hostname`、`port` 以及存储桶路径前缀）。在单次尝试的 `put(..., { singleAttempt: true })`、`head()`、`get()`、`deleteVersionOnce()` 和 `scanPrefix()` 操作中，已固定的适配器还会额外强制校验无歧义的对象键（不得包含点路径段、反斜杠或控制字符），在传输前夕精确校验序列化后的 HTTP 方法、转义路径、`host`、查询参数以及确保不存在 `x-amz-copy-source`，并在返回时重新检查当前固定状态（在发生目标漂移时防止 `putOnce` 重复分派，并销毁滞后的 `GET`/`HEAD` 响应）。
- 任何目标不匹配、无效路由或配置漂移都会抛出经脱敏处理的错误 `S3 destination is unavailable or has changed`，不会泄露凭据、URL 或存储桶名称。已固定的适配器拒绝重新初始化（即使在调用 `onDestroy()` 之后，调用 `onInit()` 仍会抛出异常）；在更改设置或轮换凭据后，请构造新的 `S3Adapter` 实例。

固定机制会根据你的预期计划校验解析后的请求路由；它无法识别 DNS 名称或代理背后的真实目标，无法取消已经发出的请求，也无法证明调用方的权限认证。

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

`LocalAdapter.exists()` 和 `S3Adapter.exists()` **仅**在对象不存在时（本地为 `ENOENT`；S3 为 HTTP 404 `NotFound` 或 `NoSuchKey`）返回 `false`，而对于权限错误（403）、不安全路径、连接失败以及不明确错误则会直接向上抛出。容量计算在遇到不可读目录时会直接失败，而不会返回一个看似完整的不全总计。请将持久化数据存放在封装的应用与执行所有者运行时之外。

## 操作 {#operations}

复制时请向 S3 适配器传入原始对象键。诸如 `каталог/a b%20.png` 的键会同时保留其中的空格以及字面量 `%20`。适配器会负责对复制请求头进行编码。

| 操作面 | 方法 |
| --- | --- |
| 对象字节与元数据 | `put`、`get`、`head`、`exists` |
| 列表与复制 | `list`、`copy` |
| 删除 | `delete`、带逐键失败信息的 `deleteMany`、`deleteVersionOnce`（启用版本控制的 S3） |
| 临时分发 | `getSignedUrl` |
| 分片上传 | `createMultipartUpload`、`uploadPart`、`listParts`、`completeMultipartUpload`、`abortMultipartUpload` |
| 用量统计 | `getStorageInfo`、`scanPrefix`（无缓存的有界 S3 清点） |

`put` 接受 Node `Readable` 或 `Buffer` 以及 `PutOptions`；`get` 返回包含内容元数据的流，并支持字节范围读取和条件读取。`list` 使用延续令牌，并支持按前缀分组。复制与上传结果会携带 ETag，且可能携带后端版本 ID。请勿仅凭可选结果字段来推断是否启用了版本控制。

| 选项契约 | 字段 |
| --- | --- |
| `PutOptions` | `contentType`、`singleAttempt?: boolean`、`cacheControl`、`contentDisposition`、`contentEncoding`、`contentLength`、`checksumSHA256`、`metadata` |
| `GetOptions` | `range`（`{ start: number; end: number }`）、`ifNoneMatch`、`ifModifiedSince`、`signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`、`destinationKey`、`metadata`、`metadataDirective`（`'COPY' \| 'REPLACE'`） |
| `ListOptions` | `prefix`、`delimiter`、`maxKeys`、`continuationToken` |

在 `S3Adapter` 和 `LocalAdapter` 上，`get(key, { signal })` 与 `head(key, { signal })` 均接受 `AbortSignal`：中止信号会取消挂起的 SDK 或文件系统请求，在响应头传输途中销毁尚未被认领的 S3 流，并停止已返回的流（包括字节范围读取）。

`S3Adapter` 会将 `getStorageInfo()` 的结果缓存 `60_000` ms（`STORAGE_INFO_CACHE_TTL`），跨调用方合并并发的冷存储桶扫描（仅在完整遍历完成后填充缓存，返回浅拷贝，并在 `onDestroy()` 或重新初始化时中止正在进行的扫描），在 `list()`、`listParts()` 和 `getStorageInfo()` 中拒绝缺失、空白、循环或未向前推进的 S3 分页令牌，并在 `list()` 条目中返回 `contentType: ''`（请使用 `head()` 获取已存储的内容类型）。可通过已初始化 `S3Adapter` 上的实例方法 `storage.getReadMetrics(): S3ReadMetrics` 检查 S3 读取传输计数器与 HTTP 代理套接字队列（暴露针对 `GET`/`HEAD`/`LIST` 的数值型 `S3ReadCounters` 以及 `pool: { active, idle, queued }`，不包含 `ListParts` 和已取消的等待者，且不暴露任何键、存储桶、端点或请求头；若在 `onInit()` 之前调用则会抛出异常）。在 `LocalAdapter` 上，`put()` 会计算 MD5 ETag 并忽略 `checksumSHA256`、`contentLength` 和 `singleAttempt`；`get()` 在条件不匹配时会抛出 `new Error('Not Modified')`；`list()` 默认将 `maxKeys` 设为 `1000`（传入无效值时抛出 `RangeError`）；`uploadPart()` 会校验 `partNumber` 是否在 `1..10000` 范围内；而 `getSignedUrl()` 会返回携带 `?expires=<ms>` 的占位本地 `file` URI。

### 单次尝试 S3 上传 {#single-attempt-s3-uploads}

当上传属于受容量控制或幂等性追踪的任务，且 S3 SDK 不得自动重试 `PutObject` 时，请在 `PutOptions` 中传入 `singleAttempt: true`。适配器会通过其隔离的客户端（`maxAttempts: 1`，`followRegionRedirects: false`）发送该请求，而不会影响普通的 PUT、读取、复制、分片上传或并发调用方。

- **发送前或显式拒绝**会原样向上传播：在网络发送前的校验、签名或固定目标失败、HTTP `3xx`（包括不跟随重定向的 `301`/`307`）、除 `408` 外的显式 `4xx`、HTTP `507` 以及 `XMinioStorageFull`。
- **发送后的不确定失败**（连接中断、`408`、除 `507`/`XMinioStorageFull` 之外的 `5xx`）会抛出 `S3PutOutcomeUnknownError`（`code: 'S3_PUT_OUTCOME_UNKNOWN'`，保留 `cause`；`error.key` 返回对象键，同时不将其包含在 `error.message` 和 JSON 序列化结果中）。
- 在 `singleAttempt: true` 成功响应中**缺失或为空的 ETag** 会抛出 `S3PutAcknowledgementError`（`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`，它不是 `S3PutOutcomeUnknownError`）。普通 PUT 仍保留现有的 `{ etag }` 返回行为。

请在发送前记录唯一的对象键、操作 ID 和预期摘要，使用同一适配器上的 `head(key)` 与 `get(key)` 对账不确定结果，并依赖持久化的应用层凭证，而非将上传错误或后续读取视为应用提交成功的证明。`singleAttempt` 仅限制 SDK 重试，并不能防止调用方重放或代理重试。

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

### 单次尝试版本删除（`deleteVersionOnce`） {#single-attempt-version-deletion}

在已固定目标且启用版本控制的 S3 存储桶上，调用 `storage.deleteVersionOnce(expected, key, versionId)` 通过隔离的单次尝试客户端（`maxAttempts: 1`，`followRegionRedirects: false`）删除一个经过核查的不可变对象版本：

- 若遇到空/空白/不可打印/超长（`> 1024`）的 `versionId`、字面量 `'null'`/`'undefined'`/`'*'`（不区分大小写），或存在歧义的 `key`（点号路径段、反斜杠、控制字符、`> 1024` UTF-8 字节、无效 Unicode），则在**发送前**拒绝（`Invalid S3 version deletion target`）。
- 针对当前生效的固定目标校验 `expected`，在传输前紧邻发送时检查精确序列化后的 `DELETE` 方法、主机、转义路径以及 `versionId` 查询参数（拒绝除 `x-id=DeleteObject` 之外的额外查询参数），并在返回时再次校验当前生效的固定目标。
- **仅当**收到 HTTP `204` 且满足 `VersionId === versionId` 与 `!DeleteMarker` 时，才会兑现为 `{ versionId }`。任何其他发送后状态、回执缺失或不匹配、目标漂移或传输失败都会抛出 `S3DeleteVersionOutcomeUnknownError`（`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`）。切勿盲目重试或回退到仅按键删除的 `delete()`；在释放配额前，请先对账精确的 `(key, versionId)`。

### 有界前缀清点（`scanPrefix`） {#bounded-prefix-inventory}

如需对照实时 S3 状态进行配额对账，请在已固定目标的 `S3Adapter` 上调用 `storage.scanPrefix(expected, prefix, { signal, maxPages })`。与 `getStorageInfo()` 不同，`scanPrefix` 绝不会加入 60 秒用量缓存：

- 校验非空且格式良好的 `prefix`（`<= 1024` UTF-8 字节）以及安全整数 `maxPages >= 1`（`Invalid S3 prefix scan bounds`），并在每一页上校验精确序列化后的 `ListObjectsV2` `GET` 请求（`list-type=2`、`max-keys=1000`、`prefix`、`continuation-token`，且不含 `delimiter` 或额外参数）。
- 强制要求严格按 UTF-8 字节序排列键，并在遇到缺失、负数或非安全整数的大小、`CommonPrefixes`、重复键，或者不完整/超出上限的分页时显式失败（`Incomplete or inconsistent S3 prefix page`、`Invalid S3 prefix object`、`Unordered S3 prefix objects`、`S3 prefix scan exceeded its page limit`），仅在最后一页验证通过后才返回 `{ usedBytes, objectCount }`。

### 批量删除回执 {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` 会预先对 `keys` 进行快照并去重（调用后修改输入数组不会产生任何影响；同时保留精确的字面键拼写），并在发送任何批次前校验每个条目均为非空字符串（`Invalid S3 deletion key`）。键会按每批 `1_000` 个分批发送（`S3_DELETE_BATCH`，`Quiet: false`），且每批中请求的每一个键都必须在 `Deleted` 和 `Errors` 中以匹配的拼写**恰好出现一次**：

- 缺失的键会以 `Incomplete S3 deletion result` 拒绝。
- 空白、重复、矛盾（同时出现在 `Deleted` 和 `Errors` 中）或无关的键会以 `Unexpected or repeated S3 deletion result` 拒绝。
- 逐键错误会回退为 `Message || Code || 'Deletion failed'`。

一旦发生拒绝，系统会在发送任何后续批次前立即停止。之前的批次可能已经删除了部分对象，因此调用方在遇到拒绝时必须对先前的键进行对账，并且在 Promise 兑现时也仍需检查 `errors`。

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

对于本地存储，请授予该服务对其根目录的独占写入权限。对象操作会拒绝逃逸出根目录的路径以及根目录下的符号链接。`.uploads` 目录和 `.meta.json` 伴随文件归适配器所有。列表游标仅归属于签发它的前缀与分隔符。单页会将对象和分组前缀一并计入 `maxKeys`。

分片上传 ID 与其原始对象键绑定。完成上传阶段会校验所提供的分片编号和 ETag，并在替换原文件内容之前在同一文件系统上完成对象组装。如果某个分片回执有误，原有内容仍保持可用，且已上传的分片也会保留以便重试。

在完成分片上传前，请使用 `listParts` 从后端获取权威的分片编号与 ETag。本地分片上传的账本信息保存在内存中，进程重启后会丢失；如果无法接受这一限制，请使用持久化的后端。本地适配器的签名 URL 行为还需要配合应用层的 HTTP 分发路由使用。S3 用量报告存在缓存，不能作为原子性的配额闸门。

## 应用边界 {#application-boundary}

在调用适配器前，请先解析出允许访问的对象键。在应用服务中强制执行资源所有权、访问策略、上传限制以及事务性的元数据变更。切勿仅凭存储操作成功就推定已获得授权。部分删除产生的错误必须对清理任务保持可见。

有关完整的导出类型，请参阅[组合边界](../../foundations/composition.md)、[共享访问策略](../../auth/access-policy.md)以及[API 索引](../../reference/api-index.mdx)。
