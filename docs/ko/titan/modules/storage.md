---
id: "ko/titan/modules/storage"
slug: "/ko/docs/titan/modules/storage"
title: "titan-storage 모듈"
description: "단일 스트리밍 어댑터 계약으로 로컬 및 S3 오브젝트 스토리지를 제공합니다."
locale: "ko"
canonicalId: "titan/modules/storage"
canonicalSha256: "3106ef0e10469399"
---

# titan-storage 모듈 {#titan-storage}

`@omnitron-dev/titan-storage`는 `StorageAdapter`, `LocalAdapter`,
`S3Adapter`, `StorageModule` 및 `STORAGE_ADAPTER` 주입 토큰을 제공합니다.
이 패키지는 오브젝트 바이트와 어댑터 라이프사이클을 담당합니다. 계정 레코드, 권한 부여,
테넌트, 할당량, 공유 링크 및 애플리케이션 메타데이터는 애플리케이션 코드의 영역으로 남습니다.

```ts
import { StorageModule } from '@omnitron-dev/titan-storage';

const storage = StorageModule.forRoot({ backend: 'local' });
// Include `storage` in the application's module imports.
```

이 모듈은 Titan의 설정(config) 및 로거(logger) 의존성을 사용하여 선택된 하나의
어댑터를 등록합니다. 현재 패키지에는 S3 SDK 의존성이 포함되어 있으며,
로컬 백엔드를 선택하면 S3 클라이언트 초기화는 건너뛰지만 설치된 패키지 자체에서
해당 의존성이 제거되지는 않습니다. 두 어댑터 모두 동일한 서버 측 스트리밍
인터페이스를 구현하며, 이는 브라우저 업로드 클라이언트가 아닙니다.

## 설정 및 라이프사이클 {#configuration-and-lifecycle}

| 백엔드 | 설정 |
| --- | --- |
| 로컬(Local) | `storage.local.basePath`; 기본값은 `./data/storage` |
| S3 | `storage.s3`: `bucket`, `accessKeyId`, `secretAccessKey`; 선택 항목 `endpoint`, `region`, `forcePathStyle`, `maxSockets`, `connectionTimeout`, `socketTimeout` |

`storage.s3`가 설정되어 있지 않으면 S3는 환경 변수에서 `S3_ENDPOINT`, `S3_ACCESS_KEY`,
`S3_SECRET_KEY` 및 `S3_BUCKET`을 읽어옵니다. 자격 증명은 런타임 설정을 통해
제공하십시오. 로컬 초기화는 파일을 생성하지 않고 애플리케이션의 작업 디렉터리를
기준으로 설정된 경로를 해석합니다. 첫 번째 스토리지 작업 시 루트를 생성하고
검증하며, 동시 실행되는 작업들은 이 과정을 공유합니다. 따라서 다른 프로바이더가
애플리케이션을 서비스할 때 사용되지 않는 로컬 어댑터는 파일 시스템을 건드리지
않습니다. 초기화에 실패하면 대기 중인 모든 호출자에게 오류가 전달되며, 스토리지
문제를 해결한 후 다시 시도할 수 있습니다.

S3 초기화 시 클라이언트가 생성되며, 종료(teardown) 시 클라이언트가 파기됩니다.
어댑터가 모듈 프로바이더로 등록된 경우 라이프사이클 소유권은 Titan에 있습니다.
어댑터를 직접 생성하는 호출자는 라이프사이클을 직접 호출해야 합니다.

`exists()`는 존재하지 않는 오브젝트에 대해 `false`를 반환합니다. 권한 오류,
안전하지 않은 경로 및 손상된 메타데이터는 여전히 오류로 처리됩니다. 사용량 계산은
읽을 수 없는 디렉터리를 만났을 때 완전해 보이는 부분 합계를 반환하는 대신
실패를 반환합니다. 영구 데이터는 봉인된(sealed) 애플리케이션 및 실행 소유자
런타임 외부에 보관하십시오.

## 작업 {#operations}

복사 시에는 원본 오브젝트 키를 S3 어댑터에 그대로 전달하십시오. `каталог/a b%20.png`와 같은 키는 공백과 리터럴 `%20`을 모두 유지합니다. 어댑터가 복사 헤더를 인코딩합니다.

| 기능 영역 | 메서드 |
| --- | --- |
| 오브젝트 바이트 및 메타데이터 | `put`, `get`, `head`, `exists` |
| 목록 조회 및 복사 | `list`, `copy` |
| 삭제 | `delete`, 키별 실패 정보를 포함하는 `deleteMany` |
| 임시 전송 | `getSignedUrl` |
| 멀티파트 업로드 | `createMultipartUpload`, `uploadPart`, `listParts`, `completeMultipartUpload`, `abortMultipartUpload` |
| 사용량 | `getStorageInfo` |

`put`은 Node `Readable` 또는 `Buffer`와 `PutOptions`를 받으며, `get`은
콘텐츠 메타데이터가 포함된 스트림을 반환하고 바이트 범위 지정과 조건부 읽기를
지원합니다. `list`는 연속 토큰(continuation token)을 사용하며 접두사를 그룹화할
수 있습니다. 복사 및 업로드 결과에는 ETag가 포함되며 백엔드 버전 ID가 포함될 수도
있습니다. 선택적 결과 필드만을 근거로 버전 관리 여부를 추론하지 마십시오.

로컬 스토리지의 경우 서비스에 루트 디렉터리에 대한 독점 쓰기 권한을 부여하십시오.
오브젝트 작업은 루트를 벗어나는 경로와 루트 하위의 심볼릭 링크를 거부합니다.
`.uploads` 디렉터리와 `.meta.json` 사이드카 파일은 어댑터가 관리합니다.
목록 커서는 해당 커서를 발급한 접두사(prefix)와 구분자(delimiter)에 종속됩니다.
한 페이지의 `maxKeys` 한도에는 오브젝트와 그룹화된 접두사가 모두 합산됩니다.

멀티파트 업로드 ID는 원본 오브젝트 키에 바인딩됩니다. 완료(finalization) 단계에서는
전달된 파트 번호와 ETag를 검증하고, 기존 콘텐츠를 교체하기 전에 동일한 파일
시스템 내에서 오브젝트를 조립합니다. 잘못된 파트 영수증이 전달되더라도 이전
콘텐츠는 계속 사용할 수 있으며 업로드된 파트는 재시도를 위해 유지됩니다.

멀티파트 업로드를 완료하기 전에 `listParts`를 사용하여 백엔드의 공식 파트 번호와
ETag를 조회하십시오. 로컬 멀티파트 관리 정보는 메모리에만 저장되므로 프로세스
재시작 시 손실됩니다. 이러한 제약이 허용되지 않는 경우에는 영구 백엔드를 사용하십시오.
또한 로컬 어댑터의 서명된 URL 동작에는 애플리케이션의 HTTP 전송 라우트가 필요합니다.
S3 사용량 보고는 캐시된 값이므로 원자적(atomic) 할당량 제한 장치로 사용할 수 없습니다.

## 애플리케이션 경계 {#application-boundary}

어댑터를 호출하기 전에 허용된 오브젝트 키를 먼저 확인하십시오. 리소스 소유권,
접근 정책, 업로드 제한 및 트랜잭션 메타데이터 변경은 애플리케이션 서비스 계층에서
강제해야 합니다. 단순히 스토리지 작업이 성공했다는 이유만으로 권한을 부여된 것으로
간주하지 마십시오. 부분 삭제 오류는 정리(cleanup) 작업에서 확인할 수 있도록 유지되어야 합니다.

전체 내보내기 타입은 [컴포지션 경계](../../foundations/composition.md),
[공유 접근 정책](../../auth/access-policy.md) 및
[API 색인](../../reference/api-index.mdx)을 참고하십시오.
