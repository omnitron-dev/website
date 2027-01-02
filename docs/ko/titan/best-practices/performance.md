---
sidebar_position: 4
id: "ko/titan/best-practices/performance"
slug: "/ko/docs/titan/best-practices/performance"
title: "성능"
description: "Titan 앱에서 지연 시간(latency)과 처리량(throughput)이 결정되는 지점을 알아봅니다."
locale: "ko"
canonicalId: "titan/best-practices/performance"
canonicalSha256: "aa17cdc578ce6dee"
---

# 성능 {#performance}

Titan의 프레임워크 자체 비용은 작습니다. 대부분의 성능 문제는 작성한 코드나 의존성에서 발생합니다. 이 문서에서는 프레임워크가 차지하는 비용과 개발자가 직접 관리해야 하는 부분을 다룹니다.

## 프레임워크가 시간을 쓰는 곳 {#where-the-framework-spends-time}

Netron 호출 한 번당 프레임워크는 다음과 같은 비용을 추가합니다.

| 단계                          | 일반적인 비용     |
| ----------------------------- | ----------------- |
| 전송 수신 + 디코딩            | 5–15 µs           |
| 서비스 디스크립터 조회        | <1 µs             |
| 유효성 검사(일반적인 스키마)  | 1–5 µs            |
| 메서드 디스패치               | <1 µs             |
| 결과 인코딩 + 전송 송신       | 5–15 µs           |

호출당 총 프레임워크 오버헤드는 대략 15–40 µs입니다.

단일 데이터베이스 쿼리를 수행하는 메서드의 경우 데이터베이스가 병목이 되므로 프레임워크 오버헤드는 눈에 띄지 않습니다. 아무 작업도 하지 않는 메서드(헬스 체크 등)에서는 프레임워크 오버헤드가 대부분을 차지합니다. 잘못된 계층을 최적화하지 마세요.

## 개발자가 관리해야 하는 부분 {#whats-on-you}

### 데이터베이스 쿼리 {#database-queries}

가장 흔한 단일 성능 문제입니다. 대표적인 패턴은 다음과 같습니다.

- **N+1 문제.** 목록을 불러온 뒤 항목마다 쿼리를 한 번씩 실행하는 패턴입니다. 조인(join)이나 배치 로드(batch load)를 사용하세요.
- **인덱스 누락.** 큰 테이블에서 쿼리가 느려집니다. 프로파일링을 통해 핫 패스(hot path)에 인덱스를 추가하세요.
- **과도한 조회(Over-fetching).** 필요한 컬럼이 세 개뿐인데 컬럼이 많은 테이블에 SELECT *를 실행하는 경우입니다. 필요한 컬럼만 명시적으로 프로젝션(project)하세요.

이 부분은 프레임워크가 대신 해결해 주지 않습니다. `titan-database`는 Kysely를 노출하므로 효율적인 쿼리를 작성하세요.

### 유효성 검사 오버헤드 {#validation-overhead}

사전 컴파일된 유효성 검사기(validator)는 빠르지만(1–5 µs) 비용이 전혀 없는 것은 아닙니다. 트래픽이 매우 몰리는 핫 패스에서는 다음 사항을 고려하세요.

- 스키마를 작게 유지하세요.
- 비용이 큰 refinement(`z.string().refine(asyncCheck)`)를 피하세요.
- 신뢰할 수 있는 내부 호출에서는 `@Validate`를 생략하세요(TypeScript가 이미 타입을 강제합니다).

### 로깅 {#logging}

로그 한 줄마다 다음과 같은 비용이 발생합니다.

- 포맷팅(pino 사용 시)에 ~1 µs
- 트랜스포트(transport)에 기록하는 데 ~5–10 µs
- 프로세서(processor)가 실행되는 경우 추가 비용

타이트 루프(tight loop)에서 초당 1,000줄의 로그는 괜찮지만, 초당 100만 줄은 문제가 됩니다. 루프 내 로깅은 `trace` 레벨로 낮추거나(프로덕션에서는 비활성화) 샘플링하세요.

### 캐시 {#cache}

읽기 작업이 많은 서비스에서 가장 확실한 성능 향상 수단입니다. LRU 계층을 적용한 `titan-cache` 예시입니다.

```typescript
@Public()
@Cacheable({ keyPrefix: 'user', keyGenerator: (id) => `${id}`, ttl: 30 })
async findById(id: string) { /* … */ }
```

`@Cacheable`은 **초(seconds)** 단위(밀리초가 아님)의 `ttl`과 캐시 키 생성을 위한 `keyGenerator`를 인자로 받습니다. 캐시 적중률 95%를 달성하면 데이터베이스 부하를 20배 줄일 수 있습니다. 약간의 설정 코드를 작성할 가치가 충분합니다.

## 측정 {#measuring}

측정하지 않는 것은 최적화할 수 없습니다.

### 메서드별 지연 시간 {#per-method-latency}

서비스 메서드에 `@omnitron-dev/titan-metrics`의 `@TrackMetrics` 데코레이터를 지정하면, `titan-metrics`는 `rpc_requests_total`과 함께 `rpc_request_duration_seconds` 히스토그램(`method` 레이블 포함)을 내보냅니다. 평균값은 꼬리 지연(tail behaviour)을 숨기므로 p99 / p99.9 지표를 확인하세요.

### 호출별 프로파일링 {#per-call-profiling}

특정 메서드가 느릴 때는 트레이스 컨텍스트(trace context)가 각 하위 작업으로 전파되도록 하위 작업을 자식 스팬(child span)으로 감싸세요.

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

@Public()
async findById(id: string) {
  const user = await withTrace(startSpan(), () => this.repo.findById(id));
  await withTrace(startSpan(), () => this.cache.set(id, user));
  return user;
}
```

`startSpan(parent?)`는 자식 `TraceContext`를 반환하고, `withTrace`는 감싼 작업에 해당 컨텍스트를 설정합니다. Titan의 트레이싱 계층은 전파(propagation)만 담당하며, 스팬 타이밍 측정과 내보내기(export)는 그 위에 얹히는 텔레메트리 계층(relay 모듈 또는 OTel sink)이 수행하여 시간이 어디에 소요되는지 보여줍니다.

### 프로세스 수준 프로파일링 {#process-level-profiling}

Node.js에는 CPU 프로파일링 기능이 내장되어 있습니다.

```bash
node --prof src/main.js
```

애플리케이션 전반에서 부하가 큰 함수를 찾을 때 사용합니다. 사람이 읽을 수 있는 출력으로 변환하려면 `--prof-process`와 함께 사용하세요.

프로덕션 환경에서도 안전하게 프로파일링하려면 `clinic.js` 또는 `0x`를 사용하세요.

## 수직 확장 vs 수평 확장 {#scaling-vertically-vs-horizontally}

단일 Titan 앱은 평범한 사양의 서버에서도 초당 수천 건의 호출을 무리 없이 처리할 수 있습니다. 더 높은 처리량이 필요할 때는 다음 방법을 사용할 수 있습니다.

- **수직 확장(Vertically).** 더 큰 머신을 사용하고 `titan-pm`으로 워커 수를 늘립니다.
- **수평 확장(Horizontally).** 로드 밸런서 뒤에 인스턴스를 더 배치합니다.

두 방식 모두 적합합니다. 프레임워크는 기본적으로 무상태(stateless)로 동작하므로(싱글턴은 요청 상태가 아닌 인프라만 보관합니다), 수평 확장이 간편한 선택지입니다.

## 안티패턴 {#anti-patterns}

- **성급한 최적화.** 측정하지 않은 부분을 튜닝하지 마세요.
- **모든 데이터 캐싱.** 복잡성과 캐시 무효화 버그만 늘어납니다. 핫 패스만 캐싱하세요.
- **Node 내부에서의 직접 스레딩.** 실제 CPU 바운드 작업에는 `titan-pm`을 통해 워커 스레드를 사용하세요. 서비스 코드에서 `Worker`를 직접 사용하지 마세요.
- **거대한 단일 싱글턴 상태.** 싱글턴 안에 1 GB 캐시를 두면 힙 크기가 1 GB가 됩니다. 외부 캐시(Redis 계층)나 크기가 제한된 LRU를 사용하세요.

## 함께 보기 {#read-also}

- [titan-cache](../modules/cache) — 캐싱 전략
- [titan-pm](../modules/pm) — CPU 작업을 위한 워커 풀
- [복원력 / 타임아웃](../resilience/timeout.md) — 외부 호출 시간 제한

[모범 사례](/ko/docs/titan/best-practices)에는 서비스 구조, 오류 처리, 관측 가능성 및 성능에 관한 가이드가 모여 있습니다.
