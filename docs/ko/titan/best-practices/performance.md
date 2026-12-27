---
sidebar_position: 4
id: "ko/titan/best-practices/performance"
slug: "/ko/docs/titan/best-practices/performance"
title: "성능"
description: "Titan 앱에서 지연 시간과 처리량이 결정되는 지점을 살펴봅니다."
locale: "ko"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "9e8bf9f14f02c829"
---

# 성능 {#performance}

Titan 프레임워크 자체의 비용은 매우 작습니다. 대부분의 성능 문제는
애플리케이션 코드나 의존성에서 발생합니다. 이 문서에서는 프레임워크가
차지하는 부분과 개발자가 직접 관리해야 하는 부분을 다룹니다.

## 프레임워크가 시간을 소비하는 지점 {#where-the-framework-spends-time}

Netron 호출당 프레임워크가 추가하는 비용은 다음과 같습니다:

| 단계 | 일반적인 비용 |
| ----------------------------- | ----------------- |
| 전송 수신 + 디코딩 | 5–15 µs |
| 서비스 디스크립터 조회 | <1 µs |
| 검증 (일반적인 스키마) | 1–5 µs |
| 메서드 디스패치 | <1 µs |
| 결과 인코딩 + 전송 송신 | 5–15 µs |

호출당 총 프레임워크 오버헤드는 대략 15–40 µs입니다.

단일 데이터베이스 쿼리를 수행하는 메서드의 경우 데이터베이스가 병목이며,
프레임워크 오버헤드는 거의 드러나지 않습니다. 아무 작업도 하지 않는
메서드(헬스 체크 등)에서는 프레임워크 오버헤드가 대부분을 차지합니다.
잘못된 계층을 최적화하지 마십시오.

## 개발자가 관리해야 하는 영역 {#whats-on-you}

### 데이터베이스 쿼리 {#database-queries}

가장 흔한 단일 성능 문제입니다. 대표적인 패턴은 다음과 같습니다:

- **N+1 문제.** 목록을 불러온 뒤 항목마다 쿼리를 한 번씩 실행하는
  패턴입니다. 조인(join)이나 배치 로드를 사용하십시오.
- **인덱스 누락.** 큰 테이블에서 쿼리가 느려집니다. 프로파일링을
  수행하고 핫 패스(hot path)에 인덱스를 추가하십시오.
- **과도한 조회(Over-fetching).** 필요한 컬럼이 세 개뿐인데 넓은
  테이블에 SELECT *를 실행하는 경우입니다. 필요한 컬럼만 명시적으로
  프로젝션하십시오.

프레임워크는 이 부분을 대신 해결해 주지 않습니다. `titan-database`는
Kysely를 노출하므로 효율적인 쿼리를 직접 작성하십시오.

### 검증 오버헤드 {#validation-overhead}

사전 컴파일된 검증기는 빠르지만(1–5 µs) 비용이 전혀 없는 것은 아닙니다.
트래픽이 매우 집중되는 핫 패스에서는 다음을 고려하십시오:

- 스키마를 작게 유지합니다.
- 비용이 큰 refinement(`z.string().refine(asyncCheck)`)를 피합니다.
- 신뢰할 수 있는 내부 호출에서는 `@Validate`를 생략합니다(TypeScript가
  이미 타입을 강제합니다).

### 로깅 {#logging}

로그 한 줄마다 다음 비용이 발생합니다:

- 포맷팅에 ~1 µs (pino 사용 시).
- 트랜스포트(transport) 기록에 ~5–10 µs.
- 프로세서가 실행되는 경우 추가 비용 발생.

타이트한 루프에서는 초당 1,000줄의 로그는 괜찮지만, 초당 100만 줄은
문제가 됩니다. 루프 내 로깅은 `trace` 레벨로 낮추거나(프로덕션에서는
비활성화) 샘플링하십시오.

### 캐시 {#cache}

읽기 작업이 많은 서비스에서 가장 큰 효과를 얻을 수 있는 방법입니다.
LRU 계층을 사용하는 `titan-cache` 예시입니다:

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable`은 **초(seconds)** 단위의 `ttl`(밀리초가 아님)과 캐시 키를
생성하기 위한 `keyGenerator`를 인자로 받습니다. 캐시 적중률이 95%에
달하면 데이터베이스 부하가 20분의 1로 줄어듭니다. 충분히 도입할 가치가 있습니다.

## 측정 {#measuring}

측정하지 않는 것은 최적화할 수 없습니다.

### 메서드별 지연 시간 {#per-method-latency}

`titan-metrics`는 기본적으로 메서드별 `rpc_request_duration_seconds`
히스토그램을 기록합니다(`method` 레이블 포함). 평균값은 롱테일(tail)
동작을 가리므로 p99 / p99.9 지표를 확인하십시오.

### 호출별 프로파일링 {#per-call-profiling}

특정 느린 메서드의 경우 하위 작업을 자식 스팬(child span)으로 감싸서
각 작업에 트레이스 컨텍스트가 전파되도록 하십시오:

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)`는 자식 `TraceContext`를 반환하며, `withTrace`는
감싼 작업에 이를 적용합니다. Titan의 트레이싱 계층은 전파(propagation)
전용입니다. 스팬 타이밍 측정과 내보내기(export)는 그 위에 얹히는
텔레메트리 계층(릴레이 모듈 또는 OTel 싱크)에서 수행되며, 이를 통해
시간이 어디서 소요되는지 확인할 수 있습니다.

### 프로세스 수준 프로파일링 {#process-level-profiling}

Node.js에는 내장 CPU 프로파일링 기능이 있습니다:

```bash
node --prof src/main.js
```

애플리케이션 전반에서 부하가 큰 함수를 찾을 때 사용합니다. 사람이 읽을 수
있는 출력을 얻으려면 `--prof-process`와 함께 사용하십시오.

프로덕션 환경에서도 안전하게 프로파일링하려면 `clinic.js` 또는 `0x`를
사용하십시오.

## 수직 확장 vs 수평 확장 {#scaling-vertically-vs-horizontally}

단일 Titan 앱은 평범한 사양의 머신에서도 초당 수천 건의 호출을 무난히
처리할 수 있습니다. 더 높은 처리량이 필요할 때는 다음 방법을 선택할 수
있습니다:

- **수직 확장(Vertically).** 더 큰 머신을 사용하고 `titan-pm`을 통해
  워커 수를 늘립니다.
- **수평 확장(Horizontally).** 로드 밸런서 뒤에 인스턴스를 추가합니다.

두 방식 모두 적합합니다. 프레임워크는 기본적으로 무상태(stateless)이므로
(싱글톤은 요청 상태가 아닌 인프라만 보유함) 수평 확장이 손쉬운 선택지입니다.

## 안티패턴 {#anti-patterns}

- **성급한 최적화.** 측정하지 않은 부분을 튜닝하지 마십시오.
- **모든 것 캐싱하기.** 복잡성과 캐시 무효화 버그를 유발합니다.
  핫 패스만 캐싱하십시오.
- **Node 내부에서 직접 스레딩하기.** 진정한 CPU 바운드 작업에는
  `titan-pm`을 통해 워커 스레드를 사용하십시오. 서비스 코드에서
  `Worker`를 직접 사용하지 마십시오.
- **거대한 단일 싱글톤 상태.** 싱글톤 안의 1 GB 캐시는 곧 1 GB
  힙 메모리를 의미합니다. 외부 캐시(Redis 계층)나 크기 제한이 있는
  LRU를 사용하십시오.

## 함께 읽기 {#read-also}

- [titan-cache](../modules/cache) — 캐싱 전략.
- [titan-pm](../modules/pm) — CPU 작업을 위한 워커 풀.
- [복원력 / 타임아웃](../resilience/timeout.md) — 외부 호출 시간 제한.

[모범 사례](/ko/docs/titan/best-practices)는 서비스 구조, 오류 처리, 관측 가능성 및 성능에 관한 가이드를 모아 둔 섹션입니다.
