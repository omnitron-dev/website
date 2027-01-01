---
id: "ko/titan/modules/storage"
slug: "/ko/docs/titan/modules/storage"
title: "Titan 스토리지"
description: "하나의 스트리밍 어댑터 계약 아래 로컬 및 S3 오브젝트 스토리지를 제공합니다."
locale: "ko"
canonicalId: "titan/modules/storage"
canonicalSha256: "e1a9899d2412659e"
---

# Titan 스토리지 {#titan-storage}

`@omnitron-dev/titan-storage`는 `StorageAdapter`, `LocalAdapter`, `S3Adapter`, `S3Destination`, `S3PutOutcomeUnknownError`, `S3PutAcknowledgementError`, `StorageModule` 및 `STORAGE_ADAPTER` 주입 토큰을 제공합니다. 이 패키지는 오브젝트 바이트와 어댑터 수명 주기를 담당합니다. 계정 레코드, 권한 부여, 테넌트, 할당량, 공유 링크 및 애플리케이션 메타데이터는 애플리케이션 코드의 책임으로 남습니다.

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

이 모듈은 `StorageModule.forRoot({ backend: 's3' | 'local' })`(`forRootAsync` 또는 `isGlobal` 옵션 없음)을 제공하며, Titan의 config 및 logger 의존성을 사용하여 선택된 어댑터 하나를 등록합니다. 현재 이 패키지에는 S3 SDK 의존성이 포함되어 있으며, 로컬 백엔드를 선택하면 S3 클라이언트를 초기화하지는 않지만 설치에서 해당 패키지들이 제거되지는 않습니다. 두 어댑터 모두 동일한 서버 측 스트리밍 인터페이스를 구현하며, 이는 브라우저 업로드 클라이언트가 아닙니다.

## 구성 및 수명 주기 {#configuration-and-lifecycle}

| 백엔드 | 구성 |
| --- | --- |
| Local | `storage.local.basePath`; 기본값은 `./data/storage`입니다 |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; 선택 사항으로 `endpoint`, `region` (`'us-east-1'`), `forcePathStyle` (`true`), `maxSockets` (`200`), `connectionTimeout` (`5000`), `socketTimeout` (`30000`) |

`storage.s3`가 없는 경우 S3는 환경 변수에서 `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` 및 `S3_BUCKET`을 읽습니다. 네 가지 변수가 모두 설정되어 있어야 하며, 그렇지 않으면 초기화 시 예외가 발생합니다. 자격 증명은 런타임 구성을 통해 전달해야 합니다. 로컬 초기화는 파일을 생성하지 않고 애플리케이션의 작업 디렉터리를 기준으로 구성된 경로를 확인합니다. 첫 번째 스토리지 작업이 루트를 생성하고 검증하며, 동시 작업들은 이 초기화 작업을 공유합니다. 따라서 다른 프로바이더가 애플리케이션을 처리할 때 사용되지 않은 로컬 어댑터는 파일 시스템을 건드리지 않습니다. 초기화에 실패하면 대기 중인 모든 호출자에게 오류가 전달되며, 스토리지 문제가 해결된 후 다시 시도할 수 있습니다.

S3 초기화는 하나의 HTTP 소켓 풀을 공유하는 두 개의 SDK 클라이언트(표준 재시도 클라이언트와 `singleAttempt: true` 쓰기용 전용 단일 시도 클라이언트)를 생성하며, 버킷이나 엔드포인트 값은 로깅하지 않습니다. `toJSON()`은 `{ backend: 's3' }`를 반환하므로 어댑터를 직렬화하더라도 구성, 자격 증명 또는 클라이언트가 유출되지 않습니다. `onDestroy()`는 두 클라이언트를 모두 종료하고 활성 대상을 지웁니다. 어댑터가 모듈 프로바이더로 등록된 경우 수명 주기 소유권은 Titan에 있습니다. 어댑터를 직접 생성하는 호출자는 수명 주기를 직접 호출해야 합니다.

### S3 대상 고정 {#pinning-an-s3-destination}

스토리지 작업이 주변 환경의 AWS 엔드포인트나 수정된 런타임 구성을 사용하지 않고 검토된 하나의 버킷과 엔드포인트만을 대상으로 해야 할 때는, 독립적인 신뢰할 수 있는 플랜에서 로드한 `S3Destination`(`endpoint`, `bucket`, `region`, `forcePathStyle`)을 고정하세요:

- `S3Adapter.createVerified(config, logger, expected)`는 네트워크 호출 없이 새 어댑터를 초기화하고 활성 경로를 검증하며, 검증에 실패하면 어댑터를 종료합니다(호출자는 여전히 `onDestroy()` 호출 책임을 집니다).
- DI로 주입된 어댑터에서는 `storage instanceof S3Adapter`로 타입을 좁힌 뒤 초기화 후 `storage.assertDestination(expected)`를 호출하세요.
- `endpoint`는 사용자 정보(userinfo), 경로 접두사, 쿼리 문자열 또는 프래그먼트가 없는 명시적이고 자격 증명이 포함되지 않은 HTTP 또는 HTTPS 오리진이어야 하며, `bucket`, `region`(기본값 `'us-east-1'`) 및 `forcePathStyle`(기본값 `true`)이 정확히 일치해야 합니다.
- 일단 고정되면 미들웨어는 **재시도**, `getSignedUrl()` 및 `getStorageInfo()`(캐시된 사용량을 반환하기 전에도 포함)를 포함한 모든 SDK 디스패치 전에 현재 구성과 확인된 HTTP 요청(`protocol`, `hostname`, `port` 및 버킷 경로 접두사)을 모두 검증합니다.
- 대상 불일치, 잘못된 경로 또는 구성 드리프트가 발생하면 자격 증명, URL 또는 버킷 이름을 노출하지 않고 정제된 오류인 `S3 destination is unavailable or has changed`를 발생시킵니다. 고정된 어댑터는 재초기화를 거부하므로(`onDestroy()` 이후에도 `onInit()`이 예외를 발생시킴), 설정을 변경하거나 자격 증명을 순환한 후에는 새 `S3Adapter`를 생성해야 합니다.

대상 고정은 확인된 요청 경로를 예상 플랜과 대조하여 검증하지만, DNS 이름이나 프록시 뒤에 무엇이 있는지 식별하거나 이미 디스패치된 요청을 취소하거나 호출자 권한을 증명할 수는 없습니다.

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

`LocalAdapter.exists()`와 `S3Adapter.exists()`는 모두 누락된 오브젝트(로컬에서는 `ENOENT`, S3에서는 HTTP 404 `NotFound` 또는 `NoSuchKey`)에 대해서만 `false`를 반환하며, 권한 오류(403), 안전하지 않은 경로, 연결 실패 및 모호한 오류는 그대로 전파합니다. 사용량 계산은 완전한 부분 합계처럼 보이는 값을 반환하는 대신, 읽을 수 없는 디렉터리에서 실패합니다. 영구 데이터는 봉인된(sealed) 애플리케이션 및 실행 소유자(execution-owner) 런타임 외부에 보관하세요.

## 작업 {#operations}

복사 시 S3 어댑터에 원본 오브젝트 키를 그대로 전달하세요. `каталог/a b%20.png`와 같은 키는 공백과 리터럴 `%20`을 모두 유지합니다. 어댑터가 복사 헤더를 인코딩합니다.

| 영역 | 메서드 |
| --- | --- |
| 오브젝트 바이트 및 메타데이터 | `put`, `get`, `head`, `exists` |
| 목록 조회 및 복사 | `list`, `copy` |
| 삭제 | `delete`, 키별 실패 정보를 포함한 `deleteMany` |
| 임시 전송 | `getSignedUrl` |
| 멀티파트 업로드 | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| 사용량 | `getStorageInfo` |

`put`은 Node `Readable` 또는 `Buffer`와 `PutOptions`를 받습니다. `get`은 콘텐츠 메타데이터가 포함된 스트림을 반환하며 바이트 범위 및 조건부 읽기를 지원합니다. `list`는 연속 토큰(continuation token)을 사용하며 접두사를 그룹화할 수 있습니다. 복사 및 업로드 결과는 ETag를 포함하며 백엔드 버전 ID를 포함할 수도 있습니다. 선택적 결과 필드만으로 버전 관리 여부를 추론하지 마세요.

| 옵션 계약 | 필드 |
| --- | --- |
| `PutOptions` | `contentType`, `singleAttempt?: boolean`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start: number; end: number }`), `ifNoneMatch`, `ifModifiedSince`, `signal?: AbortSignal` |
| `HeadOptions` | `signal?: AbortSignal` |
| `CopyOptions` | `sourceKey`, `destinationKey`, `metadata`, `metadataDirective` (`'COPY' \| 'REPLACE'`) |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`get(key, { signal })` 및 `head(key, { signal })`는 `S3Adapter`와 `LocalAdapter` 모두에서 `AbortSignal`을 지원합니다. 중단 시 대기 중인 SDK 또는 파일 시스템 요청을 취소하고, 헤더 수신 중 아직 소비되지 않은 S3 스트림을 파기하며, 반환된 스트림(바이트 범위 읽기 포함)을 중지합니다.

`S3Adapter`는 `getStorageInfo()` 결과를 `60_000` ms(`STORAGE_INFO_CACHE_TTL`) 동안 캐시하고, 호출자 간의 동시 콜드 버킷 스캔을 하나로 병합합니다(전체 순회가 완료된 경우에만 캐시를 채우고, 얕은 복사본을 반환하며, `onDestroy()` 또는 재초기화 시 활성 스캔을 중단합니다). 또한 `list()`, `listParts()` 및 `getStorageInfo()`에서 누락되거나 비어 있거나 순환하거나 진행되지 않는 S3 페이지네이션 토큰을 거부하며, `list()` 항목에서는 `contentType: ''`을 반환합니다(저장된 콘텐츠 타입을 확인하려면 `head()`를 사용하세요). `S3Adapter.getReadMetrics(): S3ReadMetrics`를 통해 S3 읽기 전송 카운터와 HTTP 에이전트 소켓 큐를 검사할 수 있습니다(`GET`/`HEAD`/`LIST`에 대한 숫자형 `S3ReadCounters`와 `pool: { active, idle, queued }`를 노출하며, `ListParts`와 취소된 대기자는 제외되고 키, 버킷, 엔드포인트 또는 헤더는 포함되지 않습니다). `LocalAdapter`에서는 `put()`이 MD5 ETag를 계산하고 `checksumSHA256`, `contentLength` 및 `singleAttempt`를 무시하며, `get()`은 조건부 불일치 시 `new Error('Not Modified')`를 발생시킵니다. `list()`는 `maxKeys`의 기본값으로 `1000`을 사용하고(잘못된 값에 대해서는 `RangeError` 발생), `uploadPart()`는 `1..10000` 범위의 `partNumber`를 검증하며, `getSignedUrl()`은 `?expires=<ms>`를 포함한 플레이스홀더 로컬 `file` URI를 반환합니다.

### 단일 시도 S3 업로드 {#single-attempt-s3-uploads}

업로드가 용량 제어 또는 멱등성 추적 작업에 속하고 S3 SDK가 `PutObject`를 자동으로 재시도해서는 안 될 때 `PutOptions`에 `singleAttempt: true`를 전달하세요. 어댑터는 일반 PUT, 읽기, 복사, 멀티파트 업로드 또는 동시 호출자에게 영향을 주지 않고 격리된 클라이언트(`maxAttempts: 1`, `followRegionRedirects: false`)를 통해 해당 요청을 전송합니다.

- **디스패치 전 오류 또는 명시적 거부**는 변경 없이 전파됩니다: 네트워크 전송 전의 유효성 검사, 서명 또는 고정된 대상 실패, HTTP `3xx`(리디렉션을 따르지 않는 `301`/`307` 포함), `408`을 제외한 명시적 `4xx`, HTTP `507` 및 `XMinioStorageFull`.
- **디스패치 후 모호한 실패**(연결 끊김, `408`, `507`/`XMinioStorageFull` 이외의 `5xx`)는 `S3PutOutcomeUnknownError`(`code: 'S3_PUT_OUTCOME_UNKNOWN'`, `cause` 보존; `error.key`는 오브젝트 키를 반환하지만 `error.message` 및 JSON 직렬화에서는 제외됨)를 발생시킵니다.
- `singleAttempt: true` 성공 응답에서 **ETag가 누락되거나 비어 있는 경우** `S3PutAcknowledgementError`(`code: 'S3_PUT_ACKNOWLEDGEMENT_MISSING'`, `S3PutOutcomeUnknownError`가 아님)를 발생시킵니다. 일반 PUT은 기존의 `{ etag }` 반환 동작을 유지합니다.

디스패치 전에 고유한 오브젝트 키, 작업 ID 및 예상 다이제스트를 기록하고, 동일한 어댑터에서 `head(key)`와 `get(key)`로 불확실한 결과를 조정하며, 업로드 오류나 후속 읽기를 애플리케이션 커밋의 증거로 간주하지 말고 내구성 있는 애플리케이션 증거에 의존하세요. `singleAttempt`는 SDK 재시도만 제한하며 호출자의 재전송이나 프록시 재시도를 방지하지는 않습니다.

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

### 대량 삭제 영수증 {#bulk-deletion-receipts}

`S3Adapter.deleteMany(keys)`는 사전에 `keys`를 스냅샷하고 중복을 제거하며(호출 후 입력 배열을 변경해도 영향을 주지 않으며, 정확한 리터럴 키 철자가 유지됩니다), 배치를 전송하기 전에 모든 항목이 비어 있지 않은 문자열인지 검증합니다(`Invalid S3 deletion key`). 키는 `1_000`개 단위의 배치(`S3_DELETE_BATCH`, `Quiet: false`)로 전송되며, 각 배치에서 요청된 모든 키는 동일한 철자로 `Deleted` 및 `Errors` 전체에 걸쳐 **정확히 한 번** 나타나야 합니다:

- 누락된 키가 있으면 `Incomplete S3 deletion result`로 거부됩니다.
- 비어 있거나, 중복되거나, 모순되거나(`Deleted`와 `Errors` 모두에 존재), 관련 없는 키가 있으면 `Unexpected or repeated S3 deletion result`로 거부됩니다.
- 키별 오류는 `Message || Code || 'Deletion failed'`로 폴백됩니다.

거부가 발생하면 이후 배치가 전송되기 전에 즉시 중지됩니다. 이전 배치에서 이미 오브젝트가 삭제되었을 수 있으므로, 호출자는 거부 시 이전 키들을 조정해야 하며 프로미스가 이행될 때마다 항상 `errors`를 확인해야 합니다.

### 스트리밍 읽기/쓰기 및 서명된 URL {#streaming-and-signed-urls}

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

### 멀티파트 업로드 흐름 {#multipart-upload-flow}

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

로컬 스토리지의 경우 서비스에 루트 디렉터리에 대한 단독 쓰기 권한을 부여하세요. 오브젝트 작업은 루트를 벗어나는 경로와 루트 아래의 심볼릭 링크를 거부합니다. `.uploads` 디렉터리와 `.meta.json` 사이드카 파일은 어댑터에 속합니다. 목록 조회 커서는 해당 커서를 발급한 접두사와 구분 기호에 종속됩니다. 한 페이지는 오브젝트와 그룹화된 접두사를 모두 `maxKeys`에 포함하여 계산합니다.

멀티파트 업로드 ID는 원래 오브젝트 키에 바인딩됩니다. 완료(finalization) 단계에서는 제공된 파트 번호와 ETag를 검증하고 기존 콘텐츠를 교체하기 전에 동일한 파일 시스템에 오브젝트를 조립합니다. 잘못된 파트 영수증이 전달되면 이전 콘텐츠는 계속 사용할 수 있으며 업로드된 파트는 재시도를 위해 유지됩니다.

멀티파트 업로드를 완료하기 전에 `listParts`를 사용하여 백엔드의 신뢰할 수 있는 파트 번호와 ETag를 가져오세요. 로컬 멀티파트 관리 정보(bookkeeping)는 메모리에 저장되므로 프로세스가 재시작되면 손실됩니다. 이러한 제약을 허용할 수 없는 경우 내구성 있는 백엔드를 사용하세요. 로컬 어댑터의 서명된 URL 동작에도 애플리케이션 HTTP 전송 라우트가 필요합니다. S3 사용량 보고는 캐시되므로 원자적 할당량 게이트로 사용할 수 없습니다.

## 애플리케이션 경계 {#application-boundary}

어댑터를 호출하기 전에 허용된 오브젝트 키를 먼저 확인하세요. 리소스 소유권, 액세스 정책, 업로드 제한 및 트랜잭션 메타데이터 변경은 애플리케이션 서비스에서 적용해야 합니다. 스토리지 작업의 성공 여부만으로 권한 부여를 추론해서는 안 됩니다. 부분 삭제 오류는 정리 작업에서 확인할 수 있도록 유지되어야 합니다.

전체 내보낸 타입은 [구성 경계](../../foundations/composition.md), [공유 액세스 정책](../../auth/access-policy.md) 및 [API 인덱스](../../reference/api-index.mdx)를 참조하세요.
