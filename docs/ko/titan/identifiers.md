---
sidebar_position: 6
id: "ko/titan/identifiers"
slug: "/ko/docs/titan/identifiers"
title: "식별자"
description: "어떤 ID 생성기를 선택해야 하는지, 그리고 기본값이 시간순 정렬인 이유를 설명합니다."
locale: "ko"
canonicalId: "titan/identifiers"
canonicalSha256: "a6d40fd7ca7ac7f2"
---

# 식별자 {#identifiers}

`@omnitron-dev/titan/utils`는 여덟 가지 ID 생성기를 제공합니다. 각 생성기는 보장하는 특성이 서로 다르며, 이러한 차이는 ID가 데이터베이스 키로 사용될 때 가장 중요하게 작용합니다.

```typescript
import { generateUuidV7 } from '@omnitron-dev/titan/utils';
```

## `generateUuidV7()` — 저장되는 행을 위한 기본값 {#generateuuidv7--the-default-for-stored-rows}

RFC 9562 UUIDv7 규격을 따릅니다. 48비트 밀리초 타임스탬프, 12비트 카운터, 그리고 74비트 난수로 구성됩니다. 여기에서 두 가지 특성이 비롯되며, 둘 다 실무에서 매우 유용합니다.

**문자열 기준으로 생성 시간순으로 정렬됩니다.** `01a07bd1-66a7-7c7a-…`처럼 앞부분 16진수가 타임스탬프이므로 사전식 순서(lexical order)가 곧 시간순(chronological order)이 됩니다. 이를 키로 사용하는 B-트리(B-tree)는 무작위 페이지에 쓰기 작업을 분산하는 대신 한쪽 끝에만 데이터를 추가합니다. 이는 자주 접근되는 핫 리프 페이지(hot leaf page)를 유지하느냐, 인덱스가 파편화되느냐의 차이를 만듭니다. UUIDv4 기본 키를 사용하면 얻는 이점 없이 이러한 지역성(locality)을 포기하게 됩니다.

**프로세스 내에서 단조 증가(monotonic)합니다.** 동일한 밀리초 안에서는 카운터가 증가하며(밀리초당 4096개), 카운터가 오버플로되면 값이 반복되지 않고 타임스탬프가 1 증가합니다. 따라서 클록 해상도보다 빠른 버스트(burst) 요청이 들어와도 순서가 유지됩니다.

추론이 아닌 실제 측정 결과, 연속으로 20,000번 호출했을 때 중복 없이 이미 정렬된 상태로 생성됩니다.

난수는 `node:crypto`에서 가져오며, 약 64개의 ID마다 다시 채워지는 640바이트 풀(pool)에서 추출합니다. 따라서 버스트 상황에서도 64번이 아닌 단 한 번의 시스템 콜(syscall) 비용만 발생합니다.

`generateUuid()`는 이 함수의 별칭(alias)입니다. 가급적 명시적인 이름을 사용하는 것이 좋습니다. 대부분의 사람들에게 `Uuid`라는 이름만으로는 "v4"로 인식되기 쉬우며, 여기서 핵심은 바로 버전이기 때문입니다.

## 나머지 생성기 {#the-rest}

| 함수 | 형식 | 용도 |
| --- | --- | --- |
| `generateResolutionId()` | `res_` + 16진수 32자리 (v7 기반) | 단일 DI 해석(resolution) — 마찬가지로 시간순 정렬 |
| `generateConnectionId()` | `conn_` + 16진수 16자리 | 전송 연결(transport connection) |
| `generateTraceId()` | 16진수 32자리 | W3C Trace Context trace-id |
| `generateSpanId()` | 16진수 16자리 | W3C Trace Context span-id |
| `generateLockValue()` | 16진수 32자리 | 분산 잠금(distributed lock)의 펜싱(fencing) 값 |
| `generatePrefixedId(prefix)` | `<prefix>_` + 16진수 16자리 | 가독성 있는 태그가 필요한 그 외 모든 대상 |

trace와 span의 길이는 스타일상의 선택이 아닙니다. W3C Trace Context 표준이 이를 각각 16바이트와 8바이트로 고정하고 있으므로, 다른 길이의 값은 해당 헤더를 처리하는 모든 컨슈머(consumer)에서 거부됩니다.

`generateLockValue()`는 의도적으로 시간순 정렬 대신 무작위 값을 생성합니다. 잠금 값은 잠금을 해제할 때 동등성(equality) 비교에 사용되므로, 누구도 추측하거나 재구성할 수 없어야 합니다. 시간순 정렬은 오히려 값을 유추할 여지를 주게 됩니다.

## 선택 기준 {#choosing}

테이블에 저장되는 데이터에는 `generateUuidV7()`을 사용하십시오. 메모리나 로그 라인에 남는 대상처럼 사람이 읽을 때 어떤 종류의 개체인지 바로 파악하는 편이 유리한 경우에는 접두사가 붙은 16진수 ID를 사용하십시오. trace 및 span 헬퍼는 해당 프로토콜 용도로만 사용해야 합니다.

공유 링크나 공개 핸들(public handle)처럼 UUID보다 짧고 URL에 안전한(URL-safe) ID가 필요하다면 [`@omnitron-dev/cuid`](../utilities/cuid.md)를 참고하십시오. UUID의 36자 대신 16자의 base36 문자로 구성되며, 이스케이프하거나 더블 클릭 시 선택에서 빠질 수 있는 하이픈도 없습니다.

대신 포기해야 하는 것은 정렬 순서이며, 그 이유를 정확히 알아둘 필요가 있습니다. cuid 역시 base36 타임스탬프를 포함하기는 하지만, 무작위 첫 글자 뒤에 배치되므로 연속된 ID가 시간순으로 정렬되지 않습니다. 실제 측정 결과, 연속으로 생성한 5,000개의 cuid는 정렬되지 않은 상태로 나오는 반면, 20,000개의 UUIDv7은 이미 정렬된 상태로 나옵니다.

또한 *형식*도 포기하게 됩니다. Postgres의 `uuid` 컬럼과 해당 형식을 인식하는 모든 도구를 활용할 수 없게 됩니다.

정리하면, 사람이 읽거나 직접 입력하는 ID에는 cuid를, 키로 사용되는 곳에는 `generateUuidV7()`을 사용하십시오.
