---
sidebar_position: 9
id: "ko/titan/di/devtools"
slug: "/ko/docs/titan/di/devtools"
title: "개발자 도구"
description: "런타임에 컨테이너를 검사합니다 — 의존성 그래프, 성능, 상태 스냅샷."
locale: "ko"
canonicalId: "titan/di/devtools"
canonicalSha256: "3496c1d349a115e6"
---

# 컨테이너 인트로스펙션 {#container-introspection}

> **히스토리.** 과거에는 자체 와이어 프로토콜을 갖춘 실험적인 `DevToolsServer` / `DevToolsPlugin`
> 디버거가 `src/nexus/devtools.ts`에 있었습니다. 사용처가 전혀 없어
> **제거**(NX-5)되었으며, `NEXUS_FEATURES.DEVTOOLS`는 `false`입니다.
> `@omnitron-dev/titan/nexus/devtools` 하위 경로는 존재하지 않습니다.
> 현재까지 남아 있으며 이 문서에서 다루는 기능은 의존성 그래프 내보내기와
> 라이프사이클 옵저버 시스템이며, 두 기능 모두 메인
> `@omnitron-dev/titan/nexus` 배럴(barrel) 모듈에서 제공됩니다.

실행 중인 컨테이너에 대해서도 여전히 인트로스펙션(introspection)을 수행할 수 있습니다.
어떤 프로바이더가 등록되어 있는지, 무엇이 무엇에 의존하는지, 의존성 해결(resolution)에 얼마나 걸리는지,
그리고 인메모리 그래프가 어떻게 구성되어 있는지 확인할 수 있습니다.

## 검사할 수 있는 두 가지 {#two-things-you-can-inspect}

1. **의존성 그래프** — `Container.exportGraph()`는 프로바이더/의존성 그래프를 반환하며,
   DOT, Mermaid 또는 JSON 형식으로 렌더링할 수 있습니다.
2. **라이프사이클 이벤트** — 옵저버 시스템을 통해 의존성 해결 소요 시간,
   메모리 사용량, 감사 추적(audit trail) 정보를 확인할 수 있습니다.

## 의존성 그래프 — `Container.exportGraph()` {#the-dependency-graph--containerexportgraph}

컨테이너는 `exportGraph(options?)` 메서드를 직접 제공합니다. 이 메서드는
컨테이너의 등록 정보를 순회하여 안정적인 `DependencyGraph`
(`src/nexus/dependency-graph.ts`에 정의됨)를 반환합니다.

```typescript
import {
  exportToMermaid,
  exportToDot,
  exportToJson,
  focusGraph,
} from '@omnitron-dev/titan/nexus';

const graph = container.exportGraph();        // { includeParent?: boolean }

interface DependencyGraph {
  nodes: Array<{ id: string; label?: string; type?: string }>;
  edges: Array<{ from: string; to: string; type?: 'dependency' | 'parent' }>;
  roots?: string[];
  leaves?: string[];
}

// Optionally slice the graph around one provider ('ancestors' | 'descendants' | 'both'):
const focused = focusGraph(graph, 'OrdersService', 'both');

console.log(exportToMermaid(focused));        // also: exportToDot, exportToJson
```

동일한 내보내기 기능이 `omnitron inspect <app> --graph` 명령의 기반이 됩니다.
세 가지 포매터(`exportToDot` / `exportToMermaid` / `exportToJson`)가
nexus 배럴에서 내보내지므로 Graphviz나 Mermaid로 그래프를 렌더링하거나
JSON 출력을 원하는 곳으로 파이프할 수 있습니다.

## 옵저버 {#observers}

DevTools 기능은 Nexus의 라이프사이클 관찰 시스템을 기반으로 합니다.
`nexus/lifecycle.ts`에는 세 가지 내장 옵저버가 포함되어 있습니다.

| 옵저버 | 용도 |
| ----------------------- | ---------------------------------------------------- |
| `AuditObserver` | 모든 프로바이더 라이프사이클 이벤트 감사 |
| `MemoryObserver` | 프로바이더별 메모리 증가량 추적 |
| `PerformanceObserver` | 의존성 해결 소요 시간 추적 |

실행 중인 `Container`에 `container.on(event, hook)` / `container.off(event, hook)`을 사용하여
의존성 해결 훅을 직접 연결할 수 있습니다.

```typescript
import {
  LifecycleEvent,
  type LifecycleEventData,
} from '@omnitron-dev/titan/nexus';

const onBeforeResolve = (data: LifecycleEventData) => {
  // inspect data.token / data.metadata / data.timestamp
};

container.on(LifecycleEvent.BeforeResolve, onBeforeResolve);
// Later:
container.off(LifecycleEvent.BeforeResolve, onBeforeResolve);
```

> **`LifecycleManager`는 독립 실행형입니다:** 각 `Container`는 비공개
> `LifecycleManager`를 소유하며, `v0.4.49`에서는 `getLifecycleManager()`나
> `addObserver()`를 노출하지 않습니다. 따라서 `AuditObserver` / `MemoryObserver` /
> `PerformanceObserver`와 함께 독립적으로 `new LifecycleManager()`를 생성하더라도,
> `container.on(...)`의 이벤트를 직접 전달하지 않는 한 기존 `Container`의
> 이벤트를 **자동으로 수신하지 않습니다**.

의존성 해결 이벤트는 `BeforeResolve`(`'resolve:before'`),
`AfterResolve`(`'resolve:after'`), `ResolveFailed`(`'resolve:failed'`)입니다.
컨테이너, 인스턴스, 모듈, 캐시, 스코프 및 미들웨어 이벤트에 대한
전체 `LifecycleEvent` 맵은 `src/nexus/lifecycle.ts`를 참조하세요.

## 프로덕션 운영 가이드 {#production-guidance}

옵저버는 다음 경우에만 활성화하세요.

- 특정 문제(느린 부팅, 메모리 누수 의심, 원인 불명의 의존성 해결 문제)를 진단할 때
- 여유 리소스가 충분한 통제된 환경에서 실행할 때
- 제한된 기간 동안만 활성화한 뒤 비활성화할 때

옵저버는 의존성 해결마다 추가 작업을 수행하고 이벤트 데이터를 유지하므로
오버헤드가 0이 아닙니다. 장시간 실행되는 프로덕션 프로세스에 상세 옵저버를
연결해 두면 메모리가 서서히 누적되므로, 제한된 시간 동안만 연결한 뒤 제거해야 합니다.

## 안티 패턴 {#anti-patterns}

- **프로덕션 환경에서 기본값으로 상세 옵저버를 켜 두는 것.**
  이는 진단 도구이지 런타임 필수 요소가 아닙니다.
- **인트로스펙션 데이터를 사용해 런타임 분기 결정을 내리는 것.** 그래프와
  옵저버 데이터는 코드가 읽기 위한 것이 아니라 *사람이 진단하기 위한* 것입니다.
  애플리케이션이 런타임에 자신의 DI 그래프를 알아야 한다면,
  설정(configuration)을 더 나쁜 형태로 재발명한 것일 가능성이 높습니다.

→ [DI 개요](./overview.md)로 돌아가기.
