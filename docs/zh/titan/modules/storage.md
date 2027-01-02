---
id: "zh/titan/modules/storage"
slug: "/zh/docs/titan/modules/storage"
title: "titan-storage 存储模块"
description: "基于统一流式适配器契约的本地与 S3 对象存储。"
locale: "zh"
canonicalId: "titan/modules/storage"
canonicalSha256: "080af754aee4f108"
---

# titan-storage 存储模块 {#titan-storage}

`@omnitron-dev/titan-storage` 提供了 `StorageAdapter`、`LocalAdapter`、`S3Adapter`、`S3Destination`、`S3PutOutcomeUnknownError`、`S3PutAcknowledgementError`、`S3DeleteVersionOutcomeUnknownError`、`StorageModule` 以及 `STORAGE_ADAPTER` 注入令牌。它负责管理对象字节数据与适配器生命周期；而账户记录、授权、租户、配额、共享链接以及应用元数据仍由应用代码自行负责。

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

该模块提供了 `StorageModule.forRoot({ backend: 's3' | 'local' })`（不提供 `forRootAsync` 或 `isGlobal` 选项），并使用 Titan 的配置和日志依赖注册一个所选适配器。该软件包目前包含 S3 SDK 依赖；选择本地后端可以避免初始化 S3 客户端，但不会在安装时移除这些依赖包。两个适配器实现的是相同的服务端流式接口，本模块并非浏览器端上传客户端。

## 配置与生命周期 {#configuration-and-lifecycle}

| 后端 | 配置项 |
| --- | --- |
| Local | `storage.local.basePath`；默认值为 `./data/storage` |
| S3 | `storage.s3`：`bucket`、`accessKeyId`、`secretAccessKey`；可选项包括 `endpoint`、`region`（`'us-east-1'`）、`forcePathStyle`（`true`）、`maxSockets`（`200`）、`connectionTimeout`（`5000`）、`socketTimeout`（`30000`） |

如果缺少 `storage.s3`，S3 后端会从环境变量中读取 `S3_ENDPOINT`、`S3_ACCESS_KEY`、`S3_SECRET_KEY` 和 `S3_BUCKET`——这四个变量必须全部设置，否则初始化将抛出异常。请通过运行时配置提供凭据。本地后端初始化会根据应用的工作目录解析配置路径，但不会立即创建文件。首次执行存储操作时会创建并校验根目录，并发操作会共享这一初始化过程。因此，当由其他提供程序为应用服务时，未使用的本地适配器不会改动文件系统。若初始化失败，所有等待中的调用方都会收到失败结果，且在存储问题修复后可以重试。

S3 初始化会创建两个共享同一个 HTTP 套接字池的 SDK 客户端——标准的重试客户端，以及专用于 `singleAttempt: true` 写入的单次尝试客户端——并且不会记录任何存储桶或端点值。`toJSON()` 返回 `{ backend: 's3' }`，从而确保序列化适配器时不会泄露配置、凭据或客户端实例。`onDestroy()` 会销毁这两个客户端并清除当前活动的目标地址。当适配器作为模块提供程序注册时，其生命周期由 Titan 负责管理；直接构造适配器的调用方则必须自行调用其生命周期方法。

### 固定 S3 目标地址 {#pinning-an-s3-destination}

当存储操作必须定向到唯一经过审查的存储桶和端点——绝不允许使用环境默认的 AWS 端点或被修改过的运行时配置——请固定一个从独立可信计划中加载的 `S3Destination`（包含 `endpoint`、`bucket`、`region`、`forcePathStyle`）：

- `S3Adapter.createVerified(config, logger, expected)` 会初始化一个全新的适配器并在不发起网络调用的情况下验证其活动路由；若验证失败则销毁该适配器（调用方仍负责管理 `onDestroy()`）。
- 对于通过依赖注入获得的适配器，可在初始化后通过 `storage instanceof S3Adapter` 收窄类型，并调用 `storage.assertDestination(expected)`。
- `endpoint` 必须是一个显式且不含凭据的 HTTP 或 HTTPS 源（不得包含用户信息、路径前缀、查询字符串或片段）；`bucket`、`region`（默认为 `'us-east-1'`）以及 `forcePathStyle`（默认为 `true`）必须完全匹配。
- 一旦固定，中间件会在每次 SDK 调度之前校验当前配置以及解析后的 HTTP 请求（`protocol`、`hostname`、`port` 和存储桶路径前缀）——**包括重试**、`getSignedUrl()` 以及 `getStorageInfo()`（甚至在返回缓存的使用量之前也会校验）。在单次尝试的 `put(..., { singleAttempt: true })`、`head()`、`get()`、`deleteVersionOnce()` 和 `scanPrefix()` 中，已固定的适配器还会强制要求无歧义的对象键（不得包含点路径段、反斜杠或控制字符），在传输前夕校验精确序列化后的 HTTP 方法、转义路径、`host`、查询参数以及确认不存在 `x-amz-copy-source`，并在返回时重新检查当前固定状态（防止 `putOnce` 重复调度，并在发生目标漂移时销毁延迟到达的 `GET`/`HEAD` 响应）。
- 任何目标不匹配、无效路由或配置漂移都会抛出经脱敏处理的错误 `S3 destination is unavailable or has changed`，不会泄露凭据、URL 或存储桶名称。已固定的适配器会拒绝重新初始化（即使在调用 `onDestroy()` 之后调用 `onInit()` 仍会抛出异常）；更改设置或轮换凭据后，请构造新的 `S3Adapter` 实例。

固定机制用于对照预期计划校验解析后的请求路由；它无法识别 DNS 名称或代理背后的真实实体，无法取消已发出的请求，也不能证明调用方的授权。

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

`LocalAdapter.exists()` 和 `S3Adapter.exists()` **仅**在对象缺失时返回 `false`（本地为 `ENOENT`；S3 为 HTTP 404 `NotFound` 或 `NoSuchKey`），而权限错误（403）、不安全路径、连接失败以及歧义错误则会直接向上传播。遇到不可读目录时，用量计算会直接失败，而不是返回一个看似完整的部分统计总额。请将持久化数据存放在受密封的应用和执行所有者运行时之外。

## 操作 {#operations}

在复制时，请将原始对象键传给 S3 适配器。诸如 `каталог/a b%20.png` 这样的键会同时保留其中的空格以及字面量 `%20`。适配器会负责对复制请求头进行编码。

| 功能面 | 方法 |
| --- | --- |
| 对象字节与元数据 | `put`, `get`, `head`, `exists` |
| 列表与复制 | `list`, `copy` |
| 删除 | `delete`、带逐键失败明细的 `deleteMany`、`deleteVersionOnce`（开启版本控制的 S3） |
| 临时分发 | `getSignedUrl` |
| 分片上传 | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| 用量统计 | `getStorageInfo`、`scanPrefix`（无缓存的有界 S3 前缀清单扫描） |

`put` 接收 Node `Readable` 或 `Buffer` 以及 `PutOptions`；`get` 返回带有内容元数据的流，并支持字节范围读取和条件读取。`list` 使用延续令牌（continuation token），并支持对前缀进行分组。复制与上传结果会返回 ETag，也可能包含后端版本 ID。请勿仅凭可选结果字段来推断是否启用了版本控制。

| 选项契约 | 字段 |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

在 `S3Adapter` 和 `LocalAdapter` 上，`get(key, { signal })` 与 `head(key, { signal })` 均接收 `AbortSignal`：触发中止时会取消挂起的 SDK 或文件系统请求，在响应头传输途中销毁尚未被消费的 S3 流，并停止已返回的流（包括字节范围读取）。

`S3Adapter` 会将 `getStorageInfo()` 的结果缓存 `60_000` 毫秒（`STORAGE_INFO_CACHE_TTL`），并将多个调用方并发触发的冷桶扫描合并为一次请求（仅在完整遍历结束后填充缓存、返回浅拷贝，并在 `onDestroy()` 或重新初始化时中止正在进行的扫描）；在 `list()`、`listParts()` 和 `getStorageInfo()` 中拒绝缺失、空白、循环或未向前推进的 S3 分页令牌；且 `list()` 条目返回的 `contentType: ''`（如需获取已存储的内容类型，请使用 `head()`）。在已初始化的 `S3Adapter` 上，可通过实例方法 `storage.getReadMetrics(): S3ReadMetrics` 查看 S3 读取传输计数器与 HTTP Agent 套接字队列（暴露针对 `GET`/`HEAD`/`LIST` 的数值型 `S3ReadCounters` 以及 `pool: { active, idle, queued }`，不包含 `ListParts` 和已取消的等待者，且不包含任何键、存储桶、端点或请求头信息；若在 `onInit()` 之前调用则会抛出异常）。在 `LocalAdapter` 上，`put()` 会计算 MD5 ETag 并忽略 `checksumSHA256`、`contentLength` 和 `singleAttempt`；`get()` 在条件不匹配时会抛出 `new Error('Not Modified')`；`list()` 默认将 `maxKeys` 设为 `1000`（无效值会抛出 `RangeError`）；`uploadPart()` 会校验 `partNumber` 是否在 `1..10000` 范围内；而 `getSignedUrl()` 则返回带有 `?expires=<ms>` 的本地占位 `file` URI。

### 单次尝试 S3 上传 {#single-attempt-s3-uploads}

当上传属于受容量控制或需要幂等性追踪的任务，且绝不允许 S3 SDK 自动重试 `PutObject` 时，请在 `PutOptions` 中传入 `singleAttempt: true`。适配器会通过其隔离的客户端（`maxAttempts: 1`、`followRegionRedirects: false`）发送该请求，而不会影响普通的 PUT、读取、复制、分片上传或并发调用方。

- **发送前拒绝或明确拒绝**将原样传播：包括请求发送到网络前的校验、签名或固定目标校验失败、HTTP `3xx`（包括不跟随重定向的 `301`/`307`）、除 `408` 之外的明确 `4xx` 响应、HTTP `507` 以及 `XMinioStorageFull`。
- **发送后结果不明确的失败**（连接断开、`408`、除 `507`/`XMinioStorageFull` 之外的 `5xx`）会抛出 `S3PutOutcomeUnknownError`（`code: 'S3_PUT_OUTCOME_UNKNOWN'`，保留 `cause`；`error.key` 返回对象键，但不会将其暴露在 `error.message` 和 JSON 序列化结果中）。
- **`singleAttempt: true` 成功响应但缺失或为空的 ETag** 会抛出 `S3PutAcknowledgementError`（`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`，而非 `S3PutOutcomeUnknownError`）。普通 PUT 仍保持原有的 `{ etag }` 返回行为。

请在发送前记录唯一的对象键、操作 ID 和预期摘要，通过同一适配器上的 `head(key)` 和 `get(key)` 对不确定结果进行核对，并以持久化的应用层证据为准，而不要将上传错误或后续读取结果直接视为应用已提交的证明。`singleAttempt` 仅限制 SDK 层的重试，无法阻止调用方重放或代理层的重试。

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

在已固定目标且开启版本控制的 S3 存储桶上，可调用 `storage.deleteVersionOnce(expected, key, versionId)`，通过隔离的单次尝试客户端（`maxAttempts: 1`、`followRegionRedirects: false`）删除单个经过审查的不可变对象版本：

- 若 `versionId` 为空、空白字符、不可打印字符、过长（`> 1024`）、字面量 `'null'`/`'undefined'`/`'*'`（不区分大小写），或 `key` 存在歧义（包含点路径段、反斜杠、控制字符、超过 `1024` 个 UTF-8 字节或无效 Unicode），则**在发送前**直接拒绝（`Invalid S3 version deletion target`）。
- 在传输前核对 `expected` 与当前激活的固定目标是否一致，检查精确序列化后的 `DELETE` 方法、主机、转义路径和 `versionId` 查询参数（拒绝除 `x-id=DeleteObject` 之外的额外查询参数），并在返回时再次校验当前激活的固定目标。
- **仅当**返回 HTTP `204` 且满足 `VersionId === versionId` 和 `!DeleteMarker` 时，才会兑现为 `{ versionId }`。任何其他发送后状态码、缺失或不匹配的回执、目标漂移或传输失败，都会抛出 `S3DeleteVersionOutcomeUnknownError`（`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`）。切勿盲目重试或回退到仅按对象键删除的 `delete()`；请在释放配额前先精确核对 `(key, versionId)`。

### 有界前缀清单扫描（`scanPrefix`） {#bounded-prefix-inventory}

如需针对实时 S3 状态进行配额核对，可在已固定目标的 `S3Adapter` 上调用 `storage.scanPrefix(expected, prefix, { signal, maxPages })`。与 `getStorageInfo()` 不同，`scanPrefix` 绝不会接入 60 秒用量缓存：

- 校验非空且格式正确的 `prefix`（`<= 1024` UTF-8 字节）以及安全整数 `maxPages >= 1`（`Invalid S3 prefix scan bounds`），并在每一页校验精确序列化后的 `ListObjectsV2` `GET` 请求（包含 `list-type=2`、`max-keys=1000`、`prefix`、`continuation-token`，且不含 `delimiter` 或其他额外参数）。
- 强制要求返回 HTTP `200`（`$metadata.httpStatusCode === 200`，拒绝 `206` 等部分响应），拒绝包含非空 `StartAfter` 或 `Delimiter` 的响应（以免在结算存储配额前将部分列举或带下界列举误判为空前缀），强制执行严格的 UTF-8 字节序键排序，并在出现缺失、负数或不安全大小、`CommonPrefixes`、重复键以及分页不完整或超限情况时明确失败（`Incomplete or inconsistent S3 prefix page`、`Invalid S3 prefix object`、`Unordered S3 prefix objects`、`S3 prefix scan exceeded its page limit`）；仅当最后一页全部验证通过后，才返回 `{ usedBytes, objectCount }`。

### 批量删除回执 {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` 会预先对 `keys` 进行快照和去重（调用后修改输入数组不会产生影响；且保留精确的字面量键拼写），并在发送任何批次之前校验每一项均为非空字符串（`Invalid S3 deletion key`）。对象键会按每批 `1_000` 个（`S3_DELETE_BATCH`、`Quiet: false`）发送，且每批中请求的每个键都必须在 `Deleted` 和 `Errors` 中**恰好出现一次**，并且拼写完全一致：

- 若有键缺失，则以 `Incomplete S3 deletion result` 拒绝。
- 若出现空白、重复、矛盾（同时存在于 `Deleted` 和 `Errors` 中）或无关的键，则以 `Unexpected or repeated S3 deletion result` 拒绝。
- 逐键错误消息会回退使用 `Message || Code || 'Deletion failed'`。

一旦发生拒绝，系统会在发送后续批次之前立即停止。由于先前的批次可能已经删除了部分对象，因此调用方在被拒绝时必须核对先前批次中的键，且在 Promise 兑现时也仍需检查 `errors`。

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

对于本地存储，请赋予服务对其根目录的独占写入权限。对象操作会拒绝越出根目录的路径以及根目录下的符号链接。`.uploads` 目录和 `.meta.json` 伴随文件归适配器所有。列表游标仅属于生成它的前缀和分隔符。分页大小统计会同时将对象和分组前缀计入 `maxKeys`。

分片上传 ID 与其原始对象键绑定。完成上传时会校验提供的分片编号与 ETag，并在同一文件系统上完成对象组装后再替换原有内容。若分片回执有误，原有内容仍可正常访问，已上传的分片也会保留以便重试。

在完成分片上传之前，请先通过 `listParts` 从后端获取权威的分片编号与 ETag。本地分片上传的状态记录存储在内存中，进程重启后会丢失；若无法接受该限制，请使用持久化后端。本地适配器的签名 URL 行为同样需要应用层提供 HTTP 分发路由。S3 用量报告存在缓存，不能作为原子级配额闸门使用。

## 应用边界 {#application-boundary}

在调用适配器之前，请先解析出允许访问的对象键。请在应用服务中强制执行资源归属校验、访问策略、上传限制以及事务性元数据变更。切勿仅凭存储操作成功就推定已获得授权。部分删除错误必须对清理任务保持可见。

完整的导出类型请参阅[组合边界](../../foundations/composition.md)、[共享访问策略](../../auth/access-policy.md)以及 [API 索引](../../reference/api-index.mdx)。
