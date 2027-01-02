---
sidebar_position: 3
id: "ko/utilities/cuid"
slug: "/ko/docs/utilities/cuid"
title: "cuid 고유 ID 생성기"
description: "분산 시스템을 위한 충돌 저항성 URL-safe 고유 ID 생성기입니다."
locale: "ko"
canonicalId: "utilities/cuid"
canonicalSha256: "0e7fd10cf9773a35"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

빠르고 충돌 저항성이 뛰어난 고유 식별자 생성기입니다. URL에 안전하고 불투명하며 정렬되지 않은 형식을 가지므로, 별도의 조율 없이 ID를 생성해야 하는 분산 시스템에 적합합니다.

`packages/cuid/src/`를 기준으로 검증되었습니다.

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
- `isCuid(id)` — 비용이 적은 유효성 검사를 수행합니다(첫 글자는 `a-z`, 나머지는 `[a-z0-9]`, 길이 2–32).
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — 사용자 지정 길이, 핑거프린트 또는 카운터 시드로 ID를 생성하는 클로저를 반환합니다. 생성된 ID를 `isCuid()`로 검증할 경우 `length`를 `2..32` 범위로 유지하십시오(`32`를 초과하는 값은 `isCuid()`의 최대 길이를 넘습니다).

## 속성 {#properties}

| 속성 | 값 |
| -------- | ----- |
| 길이 | 16자(기본값; `createOptimizedCuid`로 설정 가능) |
| 문자 집합 | `[a-z0-9]` (URL-safe, 대소문자 구분 없음) |
| 시간 시드 사용 | 예 — `Date.now()`와 프로세스별 카운터가 해시 입력으로 사용되지만, 출력은 리터럴 시간 접두사가 **아닌** SHA3-512 다이제스트입니다 |
| 충돌 저항성 | 시간 + 호출별 솔트 + 단조 증가 카운터 + 프로세스별 핑거프린트의 해시 |
| 예측 가능성 | 아니요 — 솔트가 적용된 해시 출력 |
| 속도 | 최신 CPU 기준 초당 약 300만 개 ID 생성 |

## 형식 {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

첫 번째 문자는 무작위 `a–z` 소문자이며, 나머지는 타임스탬프, 호출별 솔트, 단조 증가 카운터 및 프로세스별 핑거프린트를 기반으로 생성된 base36 인코딩 SHA3-512 다이제스트입니다. 다시 파싱하여 추출할 수 있는 리터럴 시간이나 카운터 부분 문자열은 **없으며**, ID는 전혀 정렬되지 않습니다.

## cuid를 사용해야 하는 경우 {#when-to-use-cuid}

- **분산 기본 키(Primary Key)** — 클라이언트에서 생성하여 서버로 전송하므로 조율을 위한 왕복 통신이 필요하지 않습니다.
- **외부 공개용 ID** — URL에 사용하기에 충분히 짧고, 순서나 규모 정보를 노출하지 않을 만큼 불투명합니다.
- **조율이 필요 없는 불투명 식별자** — 중앙 할당기 없이 어디서나 생성할 수 있으며 행 개수나 삽입 순서를 노출하지 않습니다.

## cuid를 사용하지 말아야 하는 경우 {#when-not-to-use-cuid}

- **암호학적 난수성** — cuid는 충돌 저항성을 갖추고 있지만 암호학적으로 안전한 난수는 아닙니다. 세션 토큰이나 API 키에는 `crypto.randomBytes`를 사용하십시오.
- **사전순 시간 정렬 가능한 키** — 출력값은 정렬 가능한 시간 접두사가 아니라 솔트가 적용된 해시입니다. cuid 기준으로 정렬해도 시간순으로 정렬되지 **않습니다**. 시간순 정렬이 필요하다면 Snowflake 또는 ULID 방식을 사용하십시오.
- **숫자형 ID** — cuid는 문자열입니다. 정수형 기본 키가 필요하다면 Snowflake 스타일의 방식을 사용하십시오.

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

클라이언트가 키를 생성하고 네트워크 오류 발생 시 동일한 키로 재시도하면, 서버가 중복 요청을 제거합니다.

### 데이터베이스 기본값 {#database-default}

```typescript
// titan-database / Kysera repository
class UsersTable {
  id:        Generated<string>;   // defaults via cuid()
  email:     string;
  createdAt: Generated<Date>;
}
```

대부분의 리포지토리는 ID 컬럼의 기본값으로 cuid를 사용하므로, 데이터를 삽입할 때 수동으로 ID를 생성할 필요가 거의 없습니다.

## 성능 {#performance}

| 시나리오 | 처리량 |
| -------- | ---------- |
| 단일 스레드 최신 CPU | 초당 약 300만 개 ID |
| 핫 루프 내부 (I/O 없음) | 초당 약 500만 개 이상 ID |
| 다중 프로세스 (프로세스별 카운터 초기화) | 선형 확장, 경합 없음 |

호출자 관점에서 생성기는 상태를 가지지 않으므로 호출 간 잠금 경합이 발생하지 않습니다.

## 스택 내 사용처 {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — 클라이언트 측 상관관계(correlation) 및 요청 식별자(`v0.4.48` 기준 패키지의 내부 사용처).
- **애플리케이션 코드** — 사람이 공유하기 쉽고 URL에 안전한 ID(36자 UUID보다 짧음). 서버 측 Titan/Omnitron 패키지는 `@omnitron-dev/cuid`에 의존하는 대신, 저장된 행과 내부 ID에 `@omnitron-dev/titan/utils`의 `generateUuidV7()` 또는 `node:crypto` UUID를 사용합니다.

## 참고 항목 {#see-also}

- [common](./common.md) — 형제 유틸리티(조건자, 프로미스 등)
- [titan-database](../titan/modules/database.mdx) — cuid의 주요 사용 사례
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) — 충돌 저항성만으로 충분하지 않을 때 사용하는 암호학적 대안
