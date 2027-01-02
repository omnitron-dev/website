---
sidebar_position: 3
id: "ko/titan/best-practices/observability"
slug: "/ko/docs/titan/best-practices/observability"
title: "관측 가능성"
description: "로그, 메트릭, 트레이스 — 세 가지 핵심 요소와 각각의 활용 방법을 안내합니다."
locale: "ko"
canonicalId: "titan/best-practices/observability"
canonicalSha256: "5af01d4b42502ae1"
---

# 관측 가능성 {#observability}

세 가지 핵심 요소에는 각각 고유한 목적이 있습니다.

| 핵심 요소 | 답하는 질문                                                  | 이벤트당 비용 |
| --------- | ------------------------------------------------------------ | ------------- |
| 로그      | "무슨 일이 있었는가?" — 단일 이벤트의 정확한 컨텍스트        | 가장 높음     |
| 메트릭    | "얼마나, 얼마나 자주?" — 다수 이벤트에 대한 집계             | 가장 낮음     |
| 트레이스  | "작업이 어떻게 흘러갔는가?" — 이벤트 간의 관계               | 중간          |

각 요소는 다른 요소가 답할 수 없는 질문에 답합니다. 세 가지 모두 필요합니다.

## 로그 {#logs}

언젠가 조사가 필요할 수 있는 모든 이벤트를 위해 사용합니다. 구조화되고, 맥락을 담고 있으며, 적절한 로그 레벨을 갖추어야 합니다.

```typescript
this.logger.info({
  orderId:  order.id,
  userId:   order.userId,
  amount:   order.total,
  currency: order.currency,
}, 'order created');
```

하지 말아야 할 것:

- 샘플링 없이 촘촘한 반복문 안에서 로깅하기.
- 민감한 정보 로깅하기(`RedactionProcessor`를 사용하세요).
- 크기 제한 없이 객체 로깅하기 — 결국 메가바이트 단위로 커집니다.

→ [로깅](../logging/overview.md) 문서를 참고하세요.

## 메트릭 {#metrics}

차트로 시각화하거나, 알림을 설정하거나, 집계 쿼리를 실행하려는 모든 수치에 사용합니다.

```typescript
metrics.recordTyped('histogram', 'order_processing_ms', { tier: order.tier }, durationMs);
metrics.recordTyped('counter', 'order_created_total', { source: 'web' }, 1);
metrics.recordTyped('gauge', 'cache_size', {}, this.cache.size);
```

세 가지 메트릭 유형:

- **Counter** — 단조 증가하는 값입니다. 이벤트의 총 발생 횟수를 나타냅니다.
- **Gauge** — 특정 시점의 값입니다. 현재 크기나 현재 연결 수 등을 나타냅니다.
- **Histogram** — 값의 분포를 나타냅니다. 지연 시간이나 크기 등을 측정합니다.

카디널리티(cardinality)가 중요합니다. 레이블 값의 고유한 조합마다 별도의 시계열(time series)이 생성됩니다. `tier=basic|pro|enterprise`는 문제없지만(3개의 시계열), `userId=…`는 문제가 됩니다(수백만 개의 시계열).

→ [titan-metrics](../modules/metrics) 문서를 참고하세요.

## 트레이스 {#traces}

어느 서비스로의 어떤 호출이 지연이나 장애를 일으켰는지 파악하기 위해 사용합니다. 요청당 하나의 트레이스를 생성하고, 하위 작업에는 스팬(span)을 사용합니다.

```typescript
import { startSpan, withTrace } from '@omnitron-dev/titan/tracing';

// startSpan(parent?) returns a child TraceContext; withTrace installs
// it for the duration of the work. The propagation layer carries the
// context — span timing/attributes/export belong to a telemetry layer
// (the relay module or an OTel sink) on top.
const span = startSpan();
return await withTrace(span, () => this.fetch());
```

모든 함수 호출마다 스팬을 생성하지 마세요. 다음 대상에 스팬을 적용합니다.

- 인바운드 RPC / HTTP 호출(인그레스 미들웨어에서 `extractTraceparent(req.headers)`와 `withTrace`를 연결하세요 — Netron은 `v0.4.51`에서 `traceparent`를 자동으로 추출하지 않습니다).
- 아웃바운드 HTTP / DB / RPC 호출(`formatTraceparent(currentTrace())`를 명시적으로 주입하세요).
- 실패할 수 있는 긴 작업 단위.

→ [트레이싱](../tracing.md) 문서를 참고하세요.

## 계측 대상 {#what-to-instrument}

표준 서비스는 다음 시그널을 노출합니다.

| 시그널                                         | 유형      | 목적                               |
| ---------------------------------------------- | --------- | ---------------------------------- |
| `rpc_requests_total{method,status}`            | Counter   | 처리량, 오류율                     |
| `rpc_request_duration_seconds{method}`         | Histogram | 지연 시간 분포                     |
| `db.query.duration_ms{table}`                  | Histogram | 데이터베이스 테일 지연 시간        |
| `outbound.duration_ms{provider}`               | Histogram | 서드파티 성능                      |
| `cache.hit_rate{cache}`                        | Gauge     | 캐시 효율성                        |
| `app.active_connections{transport}`            | Gauge     | 리소스 사용률                      |
| `lifecycle.boot_ms`                            | Histogram | 부팅 SLA                           |

`rpc_requests_total` / `rpc_request_duration_seconds` 쌍은 `@omnitron-dev/titan-metrics`의 `@TrackMetrics` 데코레이터가 적용된 메서드에 대해 `titan-metrics`가 발행합니다(데코레이터가 없는 RPC 메서드에서는 자동으로 발행되지 않으며, Prometheus 관례에 따라 지속 시간 단위는 **초(seconds)**입니다). 나머지는 서비스별로 직접 연결하는 시그널의 예시 이름입니다. 커스텀 메트릭은 도메인 고유의 수치를 측정하는 데 사용합니다.

## 알림 정책 {#alerting-policy}

알림을 설정해야 할 대상:

- **오류율** — `rpc_requests_total{status=error}`를 `rpc_requests_total`로 나눈 값이 임계값을 초과할 때.
- **지연 시간** — `rpc_request_duration_seconds` p99가 SLO를 초과할 때.
- **리소스 고갈** — 커넥션 풀이 가득 차거나 큐 깊이가 높을 때.
- **상태(Health)** — readiness가 `unhealthy`로 전환될 때.

알림을 설정하지 말아야 할 대상:

- 개별 로그 라인(로그는 알림이 아니라 원인 조사용으로 사용하세요).
- 오류가 아닌 카운터 비율 변화(info 수준 변화로 담당자를 호출하지 마세요).
- 사소한 변동(5% 수준의 지연 시간 증가는 정상적인 노이즈입니다).

## 상관관계 {#correlation}

세 가지 핵심 요소는 공유 식별자를 통해 서로 연결됩니다.

- **`traceId`** — 하나의 트레이스에 속한 모든 로그 라인과 모든 스팬에서 동일합니다.
- **`service` / `method`** — 메트릭에서는 레이블로, 로그에서는 필드로 사용됩니다.
- **`userId` / `requestId`** — 로그의 필드이자 스팬의 속성(attribute)으로 사용됩니다.

실제 활용에서는 대시보드(메트릭)에 표시된 느린 요청의 `traceId`를 확인한 뒤, 해당 `traceId`로 트레이스(스팬)를 조회해 어디에서 시간이 소요되었는지 파악하고, 다시 `traceId`로 로그를 조회해 각 스팬에서 무슨 일이 있었는지 확인합니다.

## 안티패턴 {#anti-patterns}

- **한 가지 요소만 사용하기.** 로그만으로는 집계가 어렵고, 메트릭만으로는 원인 조사가 어려우며, 트레이스만으로는 정량화가 어렵습니다. 세 가지를 모두 사용하세요.
- **로그를 메트릭처럼 사용하기.** `grep error /var/log/app.log`로 횟수를 세는 방식은 느리고 불안정하며 유실이 발생합니다. 카운터를 발행하고 카운터를 기준으로 알림을 설정하세요.
- **메트릭을 로그처럼 사용하기.** `userId` 레이블이 포함된 메트릭은 카디널리티가 높은 시계열을 만들어 메트릭 백엔드에 과부하를 줍니다. 사용자별 데이터에는 로그를 사용하세요.
- **샘플링 없는 트레이싱.** 모든 스팬이 수집기(collector)로 전송되면 실제 비용이 발생합니다. 대규모 환경에서는 샘플링을 적용하세요(릴레이가 이를 처리합니다).
