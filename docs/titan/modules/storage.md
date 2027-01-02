---
id: "titan/modules/storage"
slug: "/docs/titan/modules/storage"
title: titan-storage
description: Local and S3 object storage behind one streaming adapter contract.
---

# titan-storage

`@omnitron-dev/titan-storage` provides `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`,
`S3PutAcknowledgementError`, `S3DeleteVersionOutcomeUnknownError`,
`StorageModule` and the `STORAGE_ADAPTER` injection token. It owns object bytes
and adapter lifecycle. Account records, authorization, tenants, quotas, sharing
links and application metadata remain application code.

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

S3 initialization creates two SDK clients sharing one HTTP socket pool — the
standard retrying client and a dedicated single-attempt client for
`singleAttempt: true` writes — and logs no bucket or endpoint values.
`toJSON()` returns `{ backend: 's3' }` so serializing the adapter cannot leak
configuration, credentials or clients. `onDestroy()` destroys both clients and
clears the active destination. Lifecycle ownership belongs to Titan when the
adapter is registered as a module provider. A caller constructing an adapter
directly must invoke its lifecycle itself.

### Pinning an S3 destination {#pinning-an-s3-destination}

When storage operations must target one reviewed bucket and endpoint — never an
ambient AWS endpoint or a modified runtime configuration — pin an `S3Destination`
(`endpoint`, `bucket`, `region`, `forcePathStyle`) loaded from an independent
trusted plan:

- `S3Adapter.createVerified(config, logger, expected)` initializes a fresh
  adapter and verifies its active route without making network calls, destroying
  the adapter if verification fails (the caller still owns `onDestroy()`).
- On a DI-injected adapter, narrow `storage instanceof S3Adapter` and call
  `storage.assertDestination(expected)` after initialization.
- `endpoint` must be an explicit, credential-free HTTP or HTTPS origin (no
  userinfo, path prefix, query string or fragment); `bucket`, `region` (default
  `'us-east-1'`) and `forcePathStyle` (default `true`) must match exactly.
- Once pinned, middleware verifies both current configuration and the resolved
  HTTP request (`protocol`, `hostname`, `port` and bucket path prefix) before
  every SDK dispatch — **including retries**, `getSignedUrl()` and
  `getStorageInfo()` (even before returning cached usage). On single-attempt
  `put(..., { singleAttempt: true })`, `head()`, `get()`, `deleteVersionOnce()`,
  and `scanPrefix()`, the pinned adapter additionally enforces unambiguous object
  keys (no dot segments, backslashes, or control characters), verifies the exact
  serialized HTTP method, escaped path, `host`, query parameters, and absence of
  `x-amz-copy-source` right before transport, and rechecks the active pin on
  return (preventing duplicate dispatch on `putOnce` and destroying late
  `GET`/`HEAD` responses if destination drift occurs).
- Any destination mismatch, invalid route or configuration drift throws the
  sanitized error `S3 destination is unavailable or has changed` without leaking
  credentials, URLs or bucket names. A pinned adapter rejects re-initialization
  (`onInit()` throws even after `onDestroy()`); construct a new `S3Adapter`
  after changing settings or rotating credentials.

Pinning verifies the resolved request route against your expected plan; it
cannot identify what sits behind a DNS name or proxy, cancel an already
dispatched request or prove caller authorization.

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
| Removal | `delete`, `deleteMany` with per-key failures, `deleteVersionOnce` (versioned S3) |
| Temporary delivery | `getSignedUrl` |
| Multipart uploads | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| Usage | `getStorageInfo`, `scanPrefix` (uncached bounded S3 inventory) |

`put` accepts a Node `Readable` or `Buffer` and `PutOptions`; `get` returns a
stream with content metadata and supports byte ranges and conditional reads.
`list` uses continuation tokens and can group prefixes. Copy and upload results
carry an ETag and may carry a backend version ID. Do not infer versioning from
an optional result field.

| Option contract | Fields |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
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
`onDestroy()` or re-init), rejects missing, blank, cyclic or non-advancing S3
pagination tokens on `list()`, `listParts()` and `getStorageInfo()`, and
returns `contentType: ''` on `list()` entries (use `head()` for stored content
type). Inspect S3 read transport counters and HTTP agent socket queues via the
instance method `storage.getReadMetrics(): S3ReadMetrics` on an initialized
`S3Adapter` (exposing numeric `S3ReadCounters` for `GET`/`HEAD`/`LIST` plus
`pool: { active, idle, queued }`, excluding `ListParts` and cancelled waiters,
with no keys, buckets, endpoints or headers; throws if called before `onInit()`). On `LocalAdapter`, `put()` computes an MD5 ETag and ignores
`checksumSHA256`, `contentLength` and `singleAttempt`; `get()` throws `new Error('Not Modified')`
on conditional mismatch; `list()` defaults `maxKeys` to `1000` (throwing
`RangeError` on invalid values); `uploadPart()` validates `partNumber` in `1..10000`; and `getSignedUrl()`
returns a placeholder local `file` URI carrying `?expires=<ms>`.

### Single-attempt S3 uploads {#single-attempt-s3-uploads}

Pass `singleAttempt: true` in `PutOptions` when an upload belongs to a
capacity-controlled or idempotency-tracked job and the S3 SDK must not retry
`PutObject` automatically. The adapter sends that request through its isolated
client (`maxAttempts: 1`, `followRegionRedirects: false`) without affecting
ordinary PUTs, reads, copies, multipart uploads or concurrent callers.

- **Pre-dispatch or explicit rejections** propagate unchanged: validation,
  signing or pinned-destination failures before wire dispatch, HTTP `3xx`
  (including `301`/`307` without following redirects), explicit `4xx` except
  `408`, HTTP `507` and `XMinioStorageFull`.
- **Ambiguous post-dispatch failures** (dropped connections, `408`, `5xx` other
  than `507`/`XMinioStorageFull`) throw `S3PutOutcomeUnknownError`
  (`code: 'S3_PUT_OUTCOME_UNKNOWN'`, `cause` preserved; `error.key` returns the
  object key while keeping it out of `error.message` and JSON serialization).
- **Missing or blank ETag** on a `singleAttempt: true` success throws
  `S3PutAcknowledgementError` (`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, not an
  `S3PutOutcomeUnknownError`). Ordinary PUTs keep their existing `{ etag }`
  return behavior.

Record the unique object key, operation ID and expected digest before dispatch,
reconcile uncertain outcomes with `head(key)` and `get(key)` on the same
adapter, and rely on durable application evidence rather than treating an upload
error or subsequent read as proof of application commit. `singleAttempt` bounds
SDK retries only — it does not prevent caller replays or proxy retries.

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

### Single-attempt version deletion (`deleteVersionOnce`) {#single-attempt-version-deletion}

On a pinned, versioned S3 bucket, call
`storage.deleteVersionOnce(expected, key, versionId)` to delete one reviewed
immutable object version through the isolated single-attempt client
(`maxAttempts: 1`, `followRegionRedirects: false`):

- Rejects **before dispatch** (`Invalid S3 version deletion target`) on
  empty/whitespace/non-printable/overlong (`> 1024`) `versionId`, literal
  `'null'`/`'undefined'`/`'*'` (case-insensitive), or ambiguous `key` (dot
  segments, backslashes, control characters, `> 1024` UTF-8 bytes, invalid
  Unicode).
- Verifies `expected` against the active pin, checks the exact serialized
  `DELETE` method, host, escaped path, and `versionId` query (rejecting extra
  query parameters other than `x-id=DeleteObject`) right before transport, and
  rechecks the active pin on return.
- Resolves `{ versionId }` **only** on HTTP `204` with matching
  `VersionId === versionId` and `!DeleteMarker`. Any other post-dispatch
  status, missing/mismatched receipt, destination drift, or transport failure
  throws `S3DeleteVersionOutcomeUnknownError`
  (`code: 'S3_DELETE_VERSION_OUTCOME_UNKNOWN'`). Never retry blindly or fall
  back to key-only `delete()`; reconcile the exact `(key, versionId)` before
  releasing quota.

### Bounded prefix inventory (`scanPrefix`) {#bounded-prefix-inventory}

For quota reconciliation against live S3 state, call
`storage.scanPrefix(expected, prefix, { signal, maxPages })` on a pinned
`S3Adapter`. Unlike `getStorageInfo()`, `scanPrefix` never joins the 60-second
usage cache:

- Validates a non-empty, well-formed `prefix` (`<= 1024` UTF-8 bytes) and a safe
  integer `maxPages >= 1` (`Invalid S3 prefix scan bounds`), and verifies the
  exact serialized `ListObjectsV2` `GET` request (`list-type=2`, `max-keys=1000`,
  `prefix`, `continuation-token`, no `delimiter` or extra params) on every page.
- Enforces HTTP `200` (`$metadata.httpStatusCode === 200`, rejecting partial
  replies such as `206`), rejects responses with non-empty `StartAfter` or
  `Delimiter` so partial or lower-bounded listings cannot prove an empty prefix
  before settling storage quota, enforces strict UTF-8 byte key ordering, and
  fails explicitly on missing, negative, or unsafe sizes, `CommonPrefixes`,
  repeated keys, or incomplete / exceeded pagination (`Incomplete or
  inconsistent S3 prefix page`, `Invalid S3 prefix object`,
  `Unordered S3 prefix objects`, `S3 prefix scan exceeded its page limit`),
  returning `{ usedBytes, objectCount }` only after the final page is verified.

### Bulk deletion receipts {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)` snapshots and deduplicates `keys` upfront (mutating
the input array after calling has no effect; exact literal key spelling is
preserved) and validates that every entry is a non-empty string before sending
any batch (`Invalid S3 deletion key`). Keys are sent in `1_000`-key batches
(`S3_DELETE_BATCH`, `Quiet: false`) and every requested key in each batch must
appear **exactly once** across `Deleted` and `Errors` with matching spelling:

- Missing keys reject with `Incomplete S3 deletion result`.
- Blank, duplicated, contradictory (in both `Deleted` and `Errors`) or unrelated
  keys reject with `Unexpected or repeated S3 deletion result`.
- Per-key errors fall back to `Message || Code || 'Deletion failed'`.

A rejection stops immediately before any later batch is sent. Earlier batches
may already have removed objects, so callers must reconcile earlier keys on
rejection and still inspect `errors` whenever the promise resolves.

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
