---
sidebar_position: 3
id: "ko/utilities/cuid"
slug: "/ko/docs/utilities/cuid"
title: "cuid 고유 ID 생성기"
description: "분산 시스템을 위한 충돌 방지 및 URL 안전 고유 ID 생성기."
locale: "ko"
canonicalId: "utilities/cuid"
canonicalSha256: "1c5d9eff80b031da"
---

# @omnitron-dev/cuid {#omnitron-dev-cuid}

```bash
pnpm add @omnitron-dev/cuid
```

빠르고 충돌에 강한 고유 식별자 생성기입니다. URL에 안전하고 불투명(opaque)하며 정렬되지 않는 형식으로, 별도의 조율 없이 ID를 생성해야 하는 분산 시스템에 적합합니다.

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
- `createOptimizedCuid({ length?, fingerprint?, initialCount? })` — 사용자 지정 길이, 핑거프린트(fingerprint) 및 카운터 시드를 사용해 ID를 생성하는 클로저를 반환합니다. 생성된 ID를 `isCuid()`로 검증할 예정이라면 `length`를 `2..32` 범위 내로 유지하세요(`32`를 초과하는 값은 `isCuid()`의 최대 길이를 초과합니다).

## 속성 {#properties}

| 속성 | 값 |
| ---- | -- |
| 길이 | 16자(기본값; `createOptimizedCuid`로 구성 가능) |
| 문자 집합 | `[a-z0-9]`(URL 안전, 대소문자 구분 없음) |
| 타임스탬프 시드 | 예 — `Date.now()`와 프로세스별 카운터가 해시 입력으로 사용되지만, 출력은 SHA3-512 다이제스트이며 리터럴 시간 접두사가 **아닙니다** |
| 충돌 방지 | 시간 + 호출별 솔트(salt) + 단조 카운터 + 프로세스별 핑거프린트의 해시 |
| 예측 가능성 | 아니요 — 솔트가 적용된 해시 출력 |
| 속도 | 최신 CPU 기준 초당 약 300만 개 ID 생성 |

## 형식 {#format}

```text
k    3j7v0a8z4m1qp9x
↑    ↑
↑    SHA3-512 digest of (time + salt + counter + fingerprint), base36, sliced
random first letter (a–z)
```

첫 번째 문자는 무작위 `a–z` 알파벳이며, 나머지는 타임스탬프, 호출별 솔트, 단조 카운터 및 프로세스별 핑거프린트를 기반으로 생성된 base36 인코딩 SHA3-512 다이제스트입니다. 역파싱하여 추출할 수 있는 리터럴 시간 또는 카운터 부분 문자열은 **전혀 없으며**, ID는 완전히 비정렬 상태입니다.

## cuid를 사용해야 하는 경우 {#when-to-use-cuid}

- **분산 기본 키(Primary Key)** — 클라이언트에서 생성해 서버로 전송하며, 조율을 위한 왕복 통신(round-trip)이 필요 없습니다.
- **외부 공개용 ID** — URL에 사용하기에 충분히 짧고, 생성 순서나 시스템 규모 정보를 노출하지 않을 만큼 불투명합니다.
- **불투명하고 조율 없는 식별자** — 중앙 할당기 없이 어디서나 생성할 수 있으며, 행 개수나 삽입 순서를 노출하지 않습니다.

## cuid를 사용하지 말아야 하는 경우 {#when-not-to-use-cuid}

- **암호학적 난수성** — cuid는 충돌에 강하지만 암호학적으로 안전한 난수는 아닙니다. 세션 토큰이나 API 키에는 `crypto.randomBytes`를 사용하세요.
- **사전순 시간 정렬 키** — 출력값은 솔트가 적용된 해시이지 정렬 가능한 시간 접두사가 아닙니다. cuid 기준으로 정렬해도 시간순이 **보장되지 않습니다**. 시간순 정렬이 필요하다면 snowflake 또는 ULID 방식을 사용하세요.
- **숫자형 ID** — cuid는 문자열입니다. 정수형 기본 키가 필요하다면 snowflake 스타일 방식을 사용하세요.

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

클라이언트가 키를 생성하고 네트워크 오류 발생 시 동일한 키로 재시도하면 서버가 중복 요청을 제거합니다.

### 데이터베이스 기본값 {#database-default}

```typescript
// Application-generated URL-safe string primary key (not built into titan-database)
await db.insertInto('share_links').values({
  id:    cuid(),
  email: 'ada@example.com',
}).execute();
```

`@omnitron-dev/titan-database`는 `@omnitron-dev/cuid`에 의존하지 않으며, 내장 데이터베이스 ID 헬퍼로 PostgreSQL `UUID_V7_DEFAULT`(`uuid_v7()`)와 `@omnitron-dev/titan/utils`의 `generateUuidV7()`를 함께 사용합니다. 짧고 URL에 안전한 문자열 식별자가 필요한 경우 애플리케이션 코드에서 `cuid()` 값을 명시적으로 생성하세요.

## 성능 {#performance}

| 시나리오 | 처리량 |
| -------- | ------ |
| 단일 스레드 최신 CPU | 초당 약 300만 개 ID |
| 핫 루프 내부(I/O 없음) | 초당 약 500만 개 이상 ID |
| 다중 프로세스(프로세스별 카운터 초기화) | 선형 확장, 경합 없음 |

호출자 관점에서 생성기는 무상태(stateless)이므로 호출 간 잠금 경합이 발생하지 않습니다.

## 스택 내 사용처 {#where-its-used-in-the-stack}

- **`@omnitron-dev/netron-browser`** — 클라이언트 측 상관관계(correlation) 및 요청 식별자(`v0.4.48` 기준 패키지 내부 사용처).
- **애플리케이션 코드** — URL에 안전하고 사람이 공유하기 쉬운 ID(36자 UUID보다 짧음). 서버 측 Titan/Omnitron 패키지는 `@omnitron-dev/cuid`에 의존하는 대신, 저장된 행과 내부 ID에 `@omnitron-dev/titan/utils`의 `generateUuidV7()` 또는 `node:crypto` UUID를 사용합니다.

## 참고 자료 {#see-also}

- [common](./common.md) — 형제 유틸리티(조건자, 프로미스 등)
- [titan-database](../titan/modules/database.mdx) — 데이터베이스 기본 키(`UUID_V7_DEFAULT` / `generateUuidV7()` 사용)
- [`crypto.randomUUID`](https://nodejs.org/api/crypto.html#cryptorandomuuidoptions) — 충돌 방지 이상의 암호학적 보안이 필요한 경우의 대안
