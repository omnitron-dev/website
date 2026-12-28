---
id: "ko/titan/modules/storage"
slug: "/ko/docs/titan/modules/storage"
title: "titan-storage 모듈"
description: "단일 스트리밍 어댑터 계약을 기반으로 하는 로컬 및 S3 오브젝트 스토리지입니다."
locale: "ko"
canonicalId: "titan/modules/storage"
canonicalSha256: "dbeb31d880c0a5bc"
---

# titan-storage 모듈 {#titan-storage}

`@omnitron-dev/titan-storage`는 `StorageAdapter`, `LocalAdapter`, `S3Adapter`, `StorageModule` 및 `STORAGE_ADAPTER` 주입 토큰을 제공합니다. 이 패키지는 오브젝트 바이트와 어댑터 수명 주기를 담당합니다. 계정 레코드, 권한 부여, 테넌트, 할당량, 공유 링크 및 애플리케이션 메타데이터는 애플리케이션 코드의 영역으로 남습니다.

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

이 모듈은 Titan의 구성 및 로거 의존성을 사용하여 선택된 하나의 어댑터를 등록합니다. 현재 패키지에는 S3 SDK 의존성이 포함되어 있으며, 로컬 백엔드를 선택하면 S3 클라이언트 초기화는 건너뛰지만 설치에서 해당 패키지들이 제거되지는 않습니다. 두 어댑터 모두 동일한 서버 측 스트리밍 인터페이스를 구현하며, 이는 브라우저 업로드 클라이언트가 아닙니다.

## 구성 및 수명 주기 {#configuration-and-lifecycle}

| 백엔드 | 구성 |
| --- | --- |
| 로컬 | `storage.local.basePath`; 기본값은 `./data/storage`입니다 |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; 선택적 `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

`storage.s3`가 없는 경우 S3는 환경 변수에서 `S3_ENDPOINT`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` 및 `S3_BUCKET`을 읽습니다. 자격 증명은 런타임 구성을 통해 제공하세요. 로컬 초기화는 파일을 생성하지 않고 애플리케이션의 작업 디렉터리를 기준으로 구성된 경로를 확인합니다. 첫 번째 스토리지 작업이 루트를 생성하고 검증하며, 동시 작업들은 이 작업을 공유합니다. 따라서 다른 프로바이더가 애플리케이션을 지원하는 경우 사용되지 않은 로컬 어댑터는 파일 시스템을 건드리지 않습니다. 초기화에 실패하면 대기 중인 모든 호출자에게 오류가 전달되며, 스토리지 문제를 해결한 후 다시 시도할 수 있습니다.

S3 초기화는 클라이언트를 생성하고, 종료 시 이를 파기합니다. 어댑터가 모듈 프로바이더로 등록된 경우 수명 주기 소유권은 Titan에 있습니다. 어댑터를 직접 생성하는 호출자는 수명 주기를 직접 호출해야 합니다.

`exists()`는 존재하지 않는 오브젝트에 대해 `false`를 반환합니다. 권한 오류, 안전하지 않은 경로 및 손상된 메타데이터는 그대로 오류로 처리됩니다. 사용량 계산은 읽을 수 없는 디렉터리가 있을 때 완전한 것처럼 보이는 부분 합계를 반환하지 않고 실패합니다. 영구 데이터는 봉인된(sealed) 애플리케이션 및 실행 소유자(execution-owner) 런타임 외부에 보관하세요.

## 작업 {#operations}

복사할 때는 원본 오브젝트 키를 S3 어댑터에 전달하세요. `каталог/a b%20.png`와 같은 키는 공백과 리터럴 `%20`을 모두 유지합니다. 어댑터가 복사 헤더를 인코딩합니다.

| 영역 | 메서드 |
| --- | --- |
| 오브젝트 바이트 및 메타데이터 | `put`, `get`, `head`, `exists` |
| 목록 조회 및 복사 | `list`, `copy` |
| 삭제 | `delete`, 키별 실패를 반환하는 `deleteMany` |
| 임시 전송 | `getSignedUrl` |
| 멀티파트 업로드 | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| 사용량 | `getStorageInfo` |

`put`은 Node `Readable` 또는 `Buffer`와 `PutOptions`를 받습니다. `get`은 콘텐츠 메타데이터가 포함된 스트림을 반환하며 바이트 범위와 조건부 읽기를 지원합니다. `list`는 연속 토큰(continuation token)을 사용하며 접두사(prefix)를 그룹화할 수 있습니다. 복사 및 업로드 결과에는 ETag가 포함되며 백엔드 버전 ID가 포함될 수도 있습니다. 선택적 결과 필드를 통해 버전 관리를 유추하지 마세요.

| 옵션 계약 | 필드 |
| --- | --- |
| `PutOptions` | `contentType`, `cacheControl`, `contentDisposition`, `contentEncoding`, `contentLength`, `checksumSHA256`, `metadata` |
| `GetOptions` | `range` (`{ start, end? }`), `ifNoneMatch`, `ifModifiedSince` |
| `CopyOptions` | `metadataDirective` (`'COPY' \| 'REPLACE'`), `contentType`, `metadata` |
| `ListOptions` | `prefix`, `delimiter`, `maxKeys`, `continuationToken` |

`S3Adapter`는 `getStorageInfo()` 결과를 `60_000`ms(`STORAGE_INFO_CACHE_TTL`) 동안 캐시하고, `deleteMany` 호출을 `1_000`개 키 단위의 청크(`S3_DELETE_BATCH`)로 일괄 처리합니다.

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

로컬 스토리지의 경우 서비스에 루트 디렉터리에 대한 독점 쓰기 권한을 부여하세요. 오브젝트 작업은 루트를 벗어나는 경로와 루트 하위의 심볼릭 링크를 거부합니다. `.uploads` 디렉터리와 `.meta.json` 사이드카 파일은 어댑터의 관리 대상입니다. 목록 커서는 이를 발급한 접두사(prefix)와 구분자(delimiter)에 종속됩니다. 한 페이지의 `maxKeys`에는 오브젝트와 그룹화된 접두사가 모두 포함됩니다.

멀티파트 업로드 ID는 원래의 오브젝트 키에 바인딩됩니다. 완료 단계에서는 제공된 파트 번호와 ETag를 검증하고 동일한 파일 시스템에서 오브젝트를 조립한 후 기존 콘텐츠를 교체합니다. 잘못된 파트 수신 정보(receipt)가 전달되면 이전 콘텐츠는 그대로 유지되고 업로드된 파트들은 재시도할 수 있는 상태로 남습니다.

멀티파트 업로드를 완료하기 전에 `listParts`를 사용하여 백엔드의 신뢰할 수 있는(authoritative) 파트 번호와 ETag를 가져오세요. 로컬 멀티파트 장부는 메모리에 저장되므로 프로세스가 재시작되면 손실됩니다. 이러한 제약을 허용할 수 없는 경우 내구성 있는 백엔드를 사용하세요. 또한 로컬 어댑터의 서명된 URL 동작에는 애플리케이션의 HTTP 전송 라우트가 필요합니다. S3 사용량 보고는 캐시된 값이므로 원자적 할당량 게이트로 사용할 수 없습니다.

## 애플리케이션 경계 {#application-boundary}

어댑터를 호출하기 전에 허용된 오브젝트 키를 먼저 확인하세요. 리소스 소유권, 액세스 정책, 업로드 제한 및 트랜잭션 메타데이터 변경은 애플리케이션 서비스에서 적용하세요. 단순히 스토리지 작업이 성공했다는 이유만으로 권한이 있다고 판단해서는 안 됩니다. 부분 삭제 오류는 정리(cleanup) 작업에서 확인할 수 있도록 유지되어야 합니다.

내보낸 전체 타입은 [구성 경계](../../foundations/composition.md), [공유 액세스 정책](../../auth/access-policy.md) 및 [API 색인](../../reference/api-index.mdx)을 참조하세요.
