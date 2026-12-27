---
sidebar_position: 3
id: "ko/utilities/cuid"
slug: "/ko/docs/utilities/cuid"
title: "cuid 유틸리티"
description: "분산 시스템을 위한 충돌 방지 URL 안전 고유 ID입니다."
locale: "ko"
canonicalId: "utilities/cuid"
canonicalSha256: "22b98ec642620ff1"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

빠르고 충돌에 강한 고유 식별자 생성기입니다. URL에 안전하고 단조 정렬이 가능하며, 별도의 조정 없이 ID 생성이 필요한 분산 시스템에 적합합니다.

`packages/cuid/src/` 기준으로 검증되었습니다.

## API {#api}

```typescript
import { cuid, isCuid, createOptimizedCuid } from '@omnitron-dev/cuid';

const id = cuid();             // e.g. 'k3j7v0a8z4m1qp9x'
isCuid(id);                    // true

// Custom-length / pre-seeded factory:
const makeId = createOptimizedCuid({ length: 24 });
const longId = makeId();
```

- `cuid()` — ID를 생성합니다(기본 16자).
- `isCuid(id)` — 가벼운 유효성 검사를 수행합니다(첫 글자 `a-z`, 나머지 `[a-z0-9]`, 길이 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — 사용자 지정 길이, 핑거프린트 또는 카운터 시드로 ID를 생성하는 클로저를 반환합니다.

## 속성 {#properties}

| 속성 | 값 |
| ---- | -- |
| 길이 | 16자(기본값; `createOptimizedCuid`로 설정 가능) |
| 문자 집합 | `[a-z0-9]`(URL 안전, 대소문자 구분 없음) |
| 시간 시드 | 예 — `Date.now()`와 프로세스별 카운터가 해시에 입력되지만, 출력은 리터럴 시간 접두사가 **아닌** SHA3-512 다이제스트입니다 |
| 충돌 방지 | 시간 + 호출별 솔트 + 단조 카운터 + 프로세스별 핑거프린트의 해시 |
| 예측 가능성 | 아니요 — 솔트 처리된 해시 출력입니다 |
| 속도 | 최신 CPU 기준 초당 약 300만 개 ID |

## 형식 {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

첫 번째 문자는 무작위 `a–z` 영문자이며, 나머지는 타임스탬프, 호출별 솔트, 단조 카운터, 프로세스별 핑거프린트를 기반으로 생성한 base36 SHA3-512 다이제스트입니다. 다시 파싱해 낼 수 있는 리터럴 시간이나 카운터 부분 문자열은 **없으며**, 정렬 가능성은 사전순이 아닌 근사적 특성입니다.

## cuid를 사용해야 하는 경우 {#when-to-use-cuid}

- **분산 기본 키** — 클라이언트에서 생성해 서버로 전송하므로 조정을 위한 왕복 통신이 필요하지 않습니다.
- **외부 공개용 ID** — URL에 사용하기에 충분히 짧고, 순서나 규모 정보가 노출되지 않을 만큼 불투명합니다.
- **조정 없는 불투명 식별자** — 중앙 할당자 없이, 그리고 행 수나 삽입 순서를 노출하지 않으면서 어디서나 생성할 수 있습니다.

## cuid를 사용하지 말아야 하는 경우 {#when-not-to-use-cuid}

- **암호학적 무작위성** — cuid는 충돌에는 강하지만 암호학적으로 무작위하지는 않습니다. 세션 토큰이나 API 키에는 `crypto.randomBytes`를 사용하세요.
- **사전순 시간 정렬 키** — 출력값은 정렬 가능한 시간 접두사가 아니라 솔트 처리된 해시입니다. cuid로 정렬해도 시간순으로 정렬되지 **않습니다**. 시간순 정렬이 필요하다면 Snowflake나 ULID 방식을 사용하세요.
- **숫자형 ID** — cuid는 문자열입니다. 정수형 기본 키가 필요하다면 Snowflake 스타일 방식을 사용하세요.

## 예제 {#examples}

### 엔티티용 ID 생성 {#generate-ids-for-entities}

```typescript
import { cuid } from '@omnitron-dev/cuid';

interface User {
  id:    string;
  email: string;
  // ...
}

const user: User = {
  id:    cuid(),
  email: 'a@b.c',
};
```

### 요청 ID {#request-ids}

```typescript
const requestId = cuid();
logger.info({ requestId }, 'incoming request');
```

### 멱등성 키 {#idempotency-keys}

```typescript
async function chargeOnce(amount: number) {
  const idempotencyKey = cuid();
  return paymentProvider.charge({ amount, idempotencyKey });
}
```

클라이언트가 키를 생성하고 네트워크 오류 시 동일한 키로 재시도하면 서버가 중복 요청을 제거합니다.

### 데이터베이스 기본값 {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

대부분의 리포지토리는 ID 컬럼의 기본값으로 cuid를 사용하므로, 삽입 시 수동으로 생성할 필요가 거의 없습니다.

## 성능 {#performance}

| 시나리오 | 처리량 |
| -------- | ------ |
| 단일 스레드 최신 CPU | 초당 약 300만 개 ID(~3M IDs/sec) |
| 핫 루프 내부(I/O 없음) | 초당 500만 개 이상 ID(~5M+ IDs/sec) |
| 프로세스 간(프로세스별 카운터 초기화) | 선형 확장, 경합 없음 |

호출자 관점에서 생성기는 상태 비저장(stateless)으로 동작하므로 호출 간 잠금 경합이 발생하지 않습니다.

## 스택 내 사용 위치 {#where-its-used-in-the-stack}

- **`titan-database`** — 리포지토리 기본 키의 기본값.
- **Omnitron** — 내부 요청 ID, 프로세스 ID, 실행(run) ID.
- **`titan-pm`** — 워커 풀 ID.
- **`titan-events`** — 메시지 ID.

## 참고 항목 {#see-also}

- [common](./common.md) — 형제 유틸리티(조건자, 프로미스 등)
- [titan-database](../titan/modules/database.mdx) — cuid의 주요 사용 사례
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) — 충돌 방지 이상의 암호학적 안전성이 필요할 때 사용하는 대안
