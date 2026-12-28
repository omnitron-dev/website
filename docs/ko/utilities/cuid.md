---
sidebar_position: 3
id: "ko/utilities/cuid"
slug: "/ko/docs/utilities/cuid"
title: "cuid 고유 식별자 생성기"
description: "분산 시스템을 위한 충돌 방지 및 URL 안전 고유 ID 생성기입니다."
locale: "ko"
canonicalId: "utilities/cuid"
canonicalSha256: "25cf93fce29bdeb8"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

빠르고 충돌에 강한 고유 식별자 생성기입니다. URL에 안전하고
불투명하며(opaque) 정렬되지 않은 형태이므로, 별도의 조정(coordination) 없이
ID 생성이 필요한 분산 시스템에 적합합니다.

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
- `isCuid(id)` — 비용이 적은 유효성 검사를 수행합니다(첫 글자 `a-z`, 나머지 `[a-z0-9]`, 길이 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — 사용자 지정 길이,
  지문(fingerprint), 카운터 시드로 ID를 생성하는 클로저를 반환합니다.

## 속성 {#properties}

| 속성 | 값 |
| ---- | -- |
| 길이 | 16자(기본값; `createOptimizedCuid`로 구성 가능) |
| 문자 집합 | `[a-z0-9]`(URL 안전, 대소문자 구분 없음) |
| 시간 기반 시드 | 예 — `Date.now()`와 프로세스별 카운터가 해시 입력으로 사용되지만, 출력은 SHA3-512 다이제스트이며 **문자 그대로의 시간 접두사가 아닙니다** |
| 충돌 방지 | 시간 + 호출별 솔트(salt) + 단조 증가 카운터 + 프로세스별 지문의 해시 |
| 예측 가능성 | 아니요 — 솔트 처리된 해시 출력 |
| 속도 | 최신 CPU 기준 초당 약 300만 개 ID 생성 |

## 형식 {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

첫 번째 문자는 무작위 `a–z` 알파벳 소문자이며, 나머지는 타임스탬프, 호출별 솔트,
단조 증가 카운터, 프로세스별 지문을 조합한 SHA3-512 다이제스트의 base36 인코딩입니다.
다시 파싱해 낼 수 있는 문자 그대로의 시간이나 카운터 부분 문자열은 **없으며**,
ID는 완전히 비정렬 상태입니다.

## cuid를 사용해야 할 때 {#when-to-use-cuid}

- **분산 기본 키(Primary Key)** — 클라이언트에서 생성하여 서버로 전송할 수 있으며,
  조정을 위한 왕복(round-trip) 통신이 필요하지 않습니다.
- **외부 공개용 ID** — URL에 넣기 충분히 짧고, 생성 순서나 규모 정보를
  노출하지 않을 만큼 불투명합니다.
- **조정이 필요 없는 불투명 식별자** — 중앙 할당자 없이, 그리고 행 개수나
  삽입 순서를 노출하지 않고 어디서든 생성할 수 있습니다.

## cuid를 사용하지 말아야 할 때 {#when-not-to-use-cuid}

- **암호학적 무작위성** — cuid는 충돌 방지 특성이 있지만 암호학적으로
  무작위하지는 않습니다. 세션 토큰이나 API 키에는 `crypto.randomBytes`를 사용하십시오.
- **사전순 시간 정렬 키** — 출력은 정렬 가능한 시간 접두사가 아니라 솔트 처리된 해시입니다.
  cuid 기준으로 정렬해도 시간순이 **되지 않습니다**. 시간순 정렬이 필요하다면
  Snowflake 또는 ULID 방식을 사용하십시오.
- **숫자형 ID** — cuid는 문자열입니다. 정수형 기본 키가 필요하다면
  Snowflake 스타일의 방식을 사용하십시오.

## 예제 {#examples}

### 엔티티 ID 생성 {#generate-ids-for-entities}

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

클라이언트가 키를 생성하고 네트워크 오류 시 동일한 키로 재시도하면,
서버가 이를 기준으로 중복 요청을 제거합니다.

### 데이터베이스 기본값 {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

대부분의 리포지토리는 ID 컬럼의 기본값으로 cuid를 사용하므로,
삽입(insert) 시 수동으로 생성할 필요가 거의 없습니다.

## 성능 {#performance}

| 시나리오 | 처리량 |
| -------- | ------ |
| 단일 스레드 최신 CPU | 초당 약 300만 개 ID |
| 핫 루프 내부(I/O 없음) | 초당 약 500만 개 이상 ID |
| 다중 프로세스(프로세스별 카운터 초기화) | 선형 확장, 경합 없음 |

이 생성기는 호출자 관점에서 상태 비저장(stateless)으로 동작하므로,
호출 간 잠금 경합(lock contention)이 발생하지 않습니다.

## 스택 내 사용처 {#where-its-used-in-the-stack}

- **`titan-database`** — 리포지토리 기본 키의 기본값으로 사용됩니다.
- **Omnitron** — 내부 요청 ID, 프로세스 ID, 실행(run) ID에 사용됩니다.
- **`titan-pm`** — 워커 풀 ID에 사용됩니다.
- **`titan-events`** — 메시지 ID에 사용됩니다.

## 참고 항목 {#see-also}

- [common](./common.md) — 형제 유틸리티(조건자, 프로미스 등)
- [titan-database](../titan/modules/database.mdx) — cuid의 주요 사용 사례
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) —
  충돌 방지만으로 충분하지 않을 때 사용하는 암호학적 대안
