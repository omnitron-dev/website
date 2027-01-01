---
id: "titan/modules/storage"
slug: "/docs/titan/modules/storage"
title: titan-storage
description: Local and S3 object storage behind one streaming adapter contract.
---

# titan-storage

`@omnitron-dev/titan-storage` provides `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` and the `STORAGE_ADAPTER` injection token.
It owns object bytes and adapter lifecycle. Account records, authorization,
tenants, quotas, sharing links and application metadata remain application code.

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

The module provides `StorageModule.forRoot({ backend: 's3' | 'local' })` (no
`forRootAsync` or `isGlobal` option) and registers one selected adapter using
Titan's config and logger dependencies. The package currently includes the S3
SDK dependencies; choosing the local backend avoids initializing an S3 client,
but does not remove those packages from installation. Both adapters implement
the same server-side streaming interface; this is not a browser upload client.

## Configuration and lifecycle {#configuration-and-lifecycle}

| Backend | Configuration |
| --- | --- |
| Local | `storage.local.basePath`; defaults to `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; optional `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

If `storage.s3` is absent, S3 reads `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` and `S3_BUCKET` from the environment — all four variables must
be set or initialization throws. Supply credentials through
runtime configuration. Local initialization resolves the configured path against
the application's working directory without creating files. The first storage
operation creates and validates the root; concurrent operations share this work.
An unused local adapter therefore leaves the filesystem untouched when another
provider serves the application. Failed initialization reaches every waiting
caller and can be retried after the storage problem is repaired.

S3 initialization creates its client; teardown destroys it. Lifecycle ownership
belongs to Titan when the adapter is registered as a module provider. A caller
constructing an adapter directly must invoke its lifecycle itself.

Both `LocalAdapter.exists()` and `S3Adapter.exists()` return `false` **only**
for a missing object (`ENOENT` locally; HTTP 404 `NotFound` or `NoSuchKey` on
S3) while letting permission errors (403), unsafe paths, connection failures
and ambiguous errors propagate. Usage
calculation fails on unreadable directories rather than returning an apparently
complete partial total. Keep persistent data outside sealed application and
execution-owner runtimes.

## Operations {#operations}

Pass the original object key to the S3 adapter when copying. A key such as `каталог/a b%20.png` retains both its space and its literal `%20`. The adapter encodes the copy header.

| Surface | Methods |
| --- | --- |
| Object bytes and metadata | `put`, `get`, `head`, `exists` |
| Listing and copying | `list`, `copy` |
| Removal | `delete`, `deleteMany` with per-key failures |
| Temporary delivery | `getSignedUrl` |
| Multipart uploads | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Usage | `getStorageInfo` |

`put` accepts a Node `Readable` or `Buffer` and `PutOptions`; `get` returns a
stream with content metadata and supports byte ranges and conditional reads.
`list` uses continuation tokens and can group prefixes. Copy and upload results
carry an ETag and may carry a backend version ID. Do not infer versioning from
an optional result field.

| Option contract | Fields |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` and `head(key, { signal })` accept an `AbortSignal` on
both `S3Adapter` and `LocalAdapter`: aborting cancels pending SDK or filesystem
requests, destroys an unclaimed S3 stream mid-headers, and stops the returned
stream (including byte-range reads).

`S3Adapter` caches `getStorageInfo()` results for `60_000` ms (`STORAGE_INFO_CACHE_TTL`),
coalesces concurrent cold bucket scans across callers (populating the cache only
on complete traversal, returning shallow copies, and aborting active scans on
`onDestroy()` or re-init), batches `deleteMany` calls in chunks of `1_000` keys
(`S3_DELETE_BATCH`), rejects missing, blank, cyclic or non-advancing S3
pagination tokens on `list()`, `listParts()` and `getStorageInfo()`, and
returns `contentType: ''` on `list()` entries (use `head()` for stored content
type). Inspect S3 read transport counters and HTTP agent socket queues via
`S3Adapter.getReadMetrics(): S3ReadMetrics` (exposing numeric `S3ReadCounters`
for `GET`/`HEAD`/`LIST` plus `pool: { active, idle, queued }`, excluding
`ListParts` and cancelled waiters, with no keys, buckets, endpoints or headers). On `LocalAdapter`, `put()` computes an MD5 ETag and ignores
`checksumSHA256` / `contentLength`; `get()` throws `new Error('Not Modified')`
on conditional mismatch; `list()` defaults `maxKeys` to `1000` (throwing
`RangeError` on invalid values); `uploadPart()` validates `partNumber` in `1..10000`; and `getSignedUrl()`
returns a placeholder local `file` URI carrying `?expires=<ms>`.

### Streaming read/write and signed URLs {#streaming-and-signed-urls}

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

### Multipart upload flow {#multipart-upload-flow}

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

For local storage, give the service exclusive write access to its root.
Object operations reject paths that escape the root and symbolic links below
it. The `.uploads` directory and `.meta.json` sidecars belong to the adapter.
A listing cursor belongs to the prefix and delimiter that issued it.
A page counts both objects and grouped prefixes towards `maxKeys`.

A multipart upload ID is bound to its original object key. Finalization
validates the supplied part numbers and ETags and assembles the object on
the same filesystem before replacing its contents. A bad part receipt leaves
the previous contents available and the uploaded parts ready for retry.

Use `listParts` to obtain the backend's authoritative part numbers and ETags
before completing a multipart upload. Local multipart bookkeeping is in memory
and is lost on process restart; use a durable backend when that constraint is
unacceptable. The local adapter's signed URL behavior also needs an application
HTTP delivery route. S3 usage reporting is cached; it is not an atomic quota gate.

## Application boundary {#application-boundary}

Resolve a permitted object key before calling the adapter. Enforce resource
ownership, access policy, upload limits and transactional metadata changes in
application services. Never derive authorization merely from a successful
storage operation. Partial deletion errors must remain visible to cleanup jobs.

See [composition boundaries](../../foundations/composition.md),
[shared access policy](../../auth/access-policy.md) and the
[API index](../../reference/api-index.mdx) for the full exported types.
