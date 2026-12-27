---
id: "ko/titan/modules/storage"
slug: "/ko/docs/titan/modules/storage"
title: "titan-storage 모듈"
description: "단일 스트리밍 어댑터 계약 기반의 로컬 및 S3 오브젝트 스토리지입니다."
locale: "ko"
canonicalId: "titan/modules/storage"
canonicalSha256: "ef5a8cc8e212e2c4"
---

# titan-storage 모듈 {#titan-storage}

`@omnitron-dev/titan-storage`는 `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` 및 `STORAGE_ADAPTER` 주입 토큰을 제공합니다.
이 패키지는 오브젝트 바이트와 어댑터 생명주기를 담당합니다. 계정 레코드, 권한 부여,
테넌트, 할당량, 공유 링크 및 애플리케이션 메타데이터는 애플리케이션 코드의 영역으로 남습니다.

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

이 모듈은 Titan의 구성 및 로거 의존성을 사용하여 선택된 하나의 어댑터를 등록합니다.
현재 패키지에는 S3 SDK 의존성이 포함되어 있으며, 로컬 백엔드를 선택하면 S3 클라이언트
초기화는 건너뛰지만 해당 패키지가 설치에서 제거되지는 않습니다. 두 어댑터 모두 동일한
서버 측 스트리밍 인터페이스를 구현하며, 브라우저용 업로드 클라이언트가 아닙니다.

## 구성 및 생명주기 {#configuration-and-lifecycle}

| 백엔드 | 구성 |
| --- | --- |
| 로컬 (Local) | `storage.local.basePath`; 기본값은 `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; 선택 항목으로 `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

`storage.s3`가 없는 경우 S3는 환경 변수에서 `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` 및 `S3_BUCKET`을 읽습니다. 자격 증명은 런타임 구성을 통해 제공하세요.
로컬 초기화는 파일을 생성하지 않고 애플리케이션의 작업 디렉터리를 기준으로 구성된 경로를
해석합니다. 첫 번째 스토리지 작업이 루트를 생성하고 검증하며, 동시 요청은 이 작업을
공유합니다. 따라서 다른 프로바이더가 애플리케이션을 처리할 때 사용되지 않는 로컬 어댑터는
파일 시스템을 건드리지 않습니다. 초기화에 실패하면 대기 중인 모든 호출자에게 오류가
전달되며, 스토리지 문제를 해결한 후 재시도할 수 있습니다.

S3 초기화는 클라이언트를 생성하고, 종료(teardown) 시 이를 파기합니다. 어댑터가
모듈 프로바이더로 등록된 경우 생명주기 소유권은 Titan에 있습니다. 어댑터를 직접
생성하는 호출자는 생명주기 메서드를 직접 호출해야 합니다.

`exists()`는 존재하지 않는 오브젝트에 대해 `false`를 반환합니다. 권한 오류,
안전하지 않은 경로 및 손상된 메타데이터는 여전히 오류로 처리됩니다. 사용량 계산은
읽을 수 없는 디렉터리에서 마치 전체 합계인 것처럼 부분 합계를 반환하지 않고 실패합니다.
영구 데이터는 봉인된(sealed) 애플리케이션 및 실행 소유자(execution-owner) 런타임 외부에 보관하세요.

## 작업 {#operations}

복사 시에는 원본 오브젝트 키를 S3 어댑터에 전달하세요. 예를 들어 `каталог/a b%20.png` 같은 키는 공백과 리터럴 `%20`을 모두 그대로 유지합니다. 복사 헤더 인코딩은 어댑터가 처리합니다.

| 영역 | 메서드 |
| --- | --- |
| 오브젝트 바이트 및 메타데이터 | `put`, `get`, `head`, `exists` |
| 목록 조회 및 복사 | `list`, `copy` |
| 삭제 | `delete`, 키별 실패를 포함하는 `deleteMany` |
| 임시 전송 | `getSignedUrl` |
| 멀티파트 업로드 | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| 사용량 | `getStorageInfo` |

`put`은 Node의 `Readable` 또는 `Buffer`와 `PutOptions`를 받으며, `get`은
콘텐츠 메타데이터가 포함된 스트림을 반환하고 바이트 범위 및 조건부 읽기를 지원합니다.
`list`는 연속 토큰(continuation token)을 사용하며 접두사(prefix)를 그룹화할 수 있습니다.
복사 및 업로드 결과에는 ETag가 포함되며 백엔드 버전 ID가 포함될 수도 있습니다. 선택적 결과
필드를 근거로 버전 관리 지원 여부를 추론하지 마세요.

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

로컬 스토리지의 경우 서비스에 루트 디렉터리에 대한 단독 쓰기 권한을 부여하세요.
오브젝트 작업은 루트를 벗어나는 경로와 루트 아래의 심볼릭 링크를 거부합니다.
`.uploads` 디렉터리와 `.meta.json` 사이드카 파일은 어댑터가 관리합니다.
목록 커서(cursor)는 해당 커서를 발급한 접두사(prefix)와 구분자(delimiter)에 종속됩니다.
한 페이지는 오브젝트와 그룹화된 접두사를 모두 `maxKeys` 한도에 포함하여 계산합니다.

멀티파트 업로드 ID는 원래의 오브젝트 키에 바인딩됩니다. 완료(finalization) 단계에서는
전달된 파트 번호와 ETag를 검증하고, 기존 내용을 교체하기 전에 동일한 파일 시스템에서
오브젝트를 조립합니다. 잘못된 파트 정보가 전달되면 이전 내용이 그대로 유지되며
업로드된 파트들은 재시도할 수 있는 상태로 남습니다.

멀티파트 업로드를 완료하기 전에 `listParts`를 사용하여 백엔드의 공식 파트 번호와
ETag를 가져오세요. 로컬 멀티파트 관리 상태는 메모리에 저장되므로 프로세스가 재시작되면
손실됩니다. 이러한 제약을 허용할 수 없다면 내구성 있는 백엔드를 사용하세요. 또한 로컬
어댑터의 서명된 URL 동작에는 애플리케이션의 HTTP 전송 라우트가 필요합니다. S3 사용량
보고는 캐시된 값이므로 원자적(atomic) 할당량 제한 게이트로 사용할 수 없습니다.

## 애플리케이션 경계 {#application-boundary}

어댑터를 호출하기 전에 허용된 오브젝트 키를 먼저 결정하세요. 리소스 소유권,
접근 정책, 업로드 제한 및 트랜잭션 메타데이터 변경은 애플리케이션 서비스에서
강제해야 합니다. 스토리지 작업의 성공 여부만으로 권한을 유추해서는 안 됩니다.
부분 삭제 오류는 정리(cleanup) 작업에서 확인할 수 있도록 유지되어야 합니다.

내보내지는 전체 타입은 [구성 경계](../../foundations/composition.md),
[공유 접근 정책](../../auth/access-policy.md) 및
[API 색인](../../reference/api-index.mdx)을 참조하세요.
