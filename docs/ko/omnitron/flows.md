---
id: "ko/omnitron/flows"
slug: "/ko/docs/omnitron/flows"
title: "이벤트 플로우"
description: "호스트를 관찰하고 판단 흐름을 모델링하여 알림, 검토된 유지보수 작업 또는 Studio 멤버에게 할당할 작업을 전달합니다."
locale: "ko"
canonicalId: "omnitron/flows"
canonicalSha256: "28947abbf91eafe4"
---

# 이벤트 플로우 {#event-flows}

플로우는 워크스페이스를 소유한 컨트롤러에서 관찰 결과를 판단으로 전환합니다. 관리자는 **Flows**에서 이를 직접 구성할 수 있으며, Studio 리드는 팀 룸에서 동일한 그래프를 제안할 수 있습니다. 두 경우 모두 동일한 컴포넌트 카탈로그, 검증기 및 샘플 이벤트 미리보기를 갖춘 같은 편집기에서 열립니다.

:::info{title="대화형 미리보기"}
호스트에서 플로우를 활성화하기 전에 아래의 디스크 모니터로 샘플 이벤트를 직접 시험해 볼 수 있습니다.
:::

공개 `@omnitron-dev/omnitron/flows` 엔트리 포인트는 편집기에서 사용하는 그래프 타입, 유효성 검사, 레지스트리 및 미리보기 평가기를 노출합니다. 미리보기는 방문한 노드와 제안된 효과를 계산합니다. 활성화를 수행하면 컨트롤러가 해당 효과를 실제로 전달할 수 있도록 권한이 부여됩니다. [API 색인](../reference/api-index.mdx)

## 디스크 공간 모니터 구축 {#disk-space}

디스크 공간 템플릿으로 시작합니다. 컨트롤러의 볼륨을 선택하고 간격을 설정한 뒤, 부족 임계값과 그보다 높은 복구 임계값을 입력합니다. 기본 출력은 공간이 부족할 때 로컬 알림을 기록하고, 복구 시 또 다른 알림을 기록합니다.

아래의 기록된 예제는 10 GiB 미만일 때 부족 상태에 진입하고 12 GiB에서 복구됩니다. 각 관찰 결과를 이동해 보면서 언제 작업이 실행되어야 하는지 확인합니다. 이 샘플들은 Omnitron의 플로우 엔진으로 평가되었습니다.

<DiskFlowTrace hydrate="visible" locale="ko" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

소스를 선택하고 샘플 이벤트를 입력한 다음 강조 표시된 연결을 확인합니다. 미리보기는 각 대상에 도달하게 될 데이터와 효과를 나열합니다. 초안을 저장하고 대상 워크스페이스를 확인한 뒤 검토된 리비전을 활성화합니다. 컨트롤러는 이후의 관찰 결과와 전달 내역을 로컬 기록에 저장합니다. 프로젝트 운영자는 팀 제안을 미리 보고 **Submit for administrator review**를 사용하여 해당 정의를 이 컨트롤러의 관리자에게 공유할 수 있습니다. 프로젝트와 스택에 따라 초안이 표시되는 위치와 대상으로 삼을 수 있는 작업이 결정됩니다. 운영자는 해당 리비전에 대한 영수증(receipt)을 받습니다. 비공개 룸, 프로바이더 대화 및 커넥터는 팀 내부에 그대로 유지됩니다. 관리자는 대상 워크스페이스에서 제출된 초안을 열어 활성화하기 전에 검토합니다.

## 작업 선택 {#actions}

| 컴포넌트 | 결과 |
| --- | --- |
| 로컬 알림 (Local notification) | 플로우 워크스페이스에 운영자가 볼 수 있는 알림을 기록합니다. |
| Studio 작업 할당 (Assign a Studio task) | 구성된 할당 내용을 지정된 팀과 멤버에게 전송합니다. 전달 기록에는 결과로 생성된 턴(turn)이 식별됩니다. |
| 파이프라인 검토 요청 (Request pipeline review) | 관리자가 검사할 수 있도록 선택된 파이프라인 리비전을 준비합니다. |
| 승인된 릴리스 파이프라인 실행 (Run approved release pipeline) | 제한된 로컬 릴리스 단계를 사용하여 고정된(pinned) 프로젝트 유지보수 파이프라인을 시작합니다. 디스크 측정값과 수신 메시지는 절대 명령 매개변수가 되지 않습니다. |

정리 작업을 자동화하려면 먼저 자신이 소유한 데이터를 인식하는 프로젝트 유지보수 작업을 게시하고 검증(qualify)해야 합니다. 해당 로컬 릴리스 파이프라인과 리비전을 부족(low) 분기에 바인딩합니다. 동일한 공간 부족 구간 동안 두 번째 신호가 발생하면 인시던트가 열린 상태로 유지됩니다. 다음 정리 작업은 복구된 후 다시 용량이 감소했을 때 실행 대상이 됩니다. 관리자는 플로우를 일시 중지하고 개별 전달 내역을 검사할 수 있습니다. [파이프라인 실행 및 복구](./automation.md)

## 이벤트 소스 연결 {#sources}

수동 소스는 테스트 입력을 받습니다. 수신 이벤트 소스는 이벤트 타입을 선택합니다. 인증된 Netron 클라이언트는 특정 활성화(activation)에 이벤트를 제출하며, 컨트롤러는 워크스페이스에서 실시간 스택 수명 주기 이벤트를 관찰할 수 있습니다. 오프라인 상태의 컨트롤러는 로컬 브로드캐스트를 놓치게 됩니다. 승인 전 백프레셔(backpressure)는 컨트롤러가 보고합니다. 디스크 소스는 컨트롤러의 운영체제 계정 권한으로 사용 가능한 파일 시스템 바이트를 읽습니다.

이벤트는 소스 노드, 타입 및 명명된 값을 식별합니다. 출력에 도달하는 데이터를 제한하려면 **Select fields**를 사용합니다. 각 분기는 독립적으로 동작할 수 있습니다. 컨트롤러는 처리된 이벤트, 조건 및 전달 ID를 함께 커밋합니다. 동일한 제출 이벤트를 반복하면 원래의 영수증(receipt)이 반환됩니다. 동일한 식별자 아래에서 내용을 변경하면 충돌 오류가 발생합니다.

## 단일 컨트롤러에서 메시 모니터링 {#mesh}

디스크 소스로 **Enrolled node**를 선택합니다. 플릿(fleet) 레지스트리에서 노드와 해당 데몬이 보고한 정확한 마운트를 선택합니다. 리비전은 노드 식별자, 관리 엔드포인트 및 승인된 SSH 호스트 키를 바인딩합니다. 새로 인증된 측정값은 노드 ID, 마운트 및 사용 가능한 바이트 수를 그래프로 전달합니다. 플로우를 활성화한 컨트롤러가 임계값, 알림 및 전달 영수증을 소유합니다.

연결이 끊긴 피어, 누락된 마운트 또는 변경된 호스트 키는 소스 오류로 표시됩니다. 유효한 샘플이 도착할 때까지 이전 임계값 상태가 유지됩니다. 등록을 교체하거나 신뢰할 수 있는 ID를 변경하려면 새로운 검토가 필요합니다. 동일한 컨트롤러의 여러 플로우는 샘플링 패스 동안 피어 스냅샷을 공유합니다.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

저장된 플로우에서 **Recent events**를 열면 **Sampling interrupted** 및 **Sampling resumed**를 확인할 수 있습니다. 첫 번째 관찰 실패 시 공백 구간(gap)이 열리며, 반복되는 실패는 해당 공백 구간을 열린 상태로 유지합니다. 간격을 건너뛴 후 컨트롤러가 재시작되면 기록에 누락된 마감 시한도 함께 식별됩니다. 다음 유효한 측정값이 판단을 주도하며, 공백 구간 내의 과거 값은 알 수 없는 상태로 처리됩니다.

네트워크 분할 상황에서도 정리 작업이 계속되어야 하는 경우, 디스크 모니터와 검증된 정리 파이프라인을 볼륨 자체의 컨트롤러에 배치합니다. 중앙 집중식 감독을 위해서는 등록된 피어를 소스로 선택하고 알림은 운영자의 컨트롤러에 유지합니다. 플릿 배포 및 복구에는 대상별 고유 영수증이 있습니다. 각 Studio 룸과 플로우 저널에는 하나의 소유 컨트롤러가 있습니다. [노드 및 플릿 아키텍처](./architecture.md)

두 번째 컨트롤러가 수동 알림 플로우를 소유하도록 하려면 로컬 검토를 위해 비활성 상태의 초안을 해당 컨트롤러로 전송합니다. 대상 컨트롤러의 관리자가 활성화 여부를 선택합니다. [다른 컨트롤러로 플로우 보내기](./studio.md#peer-flow-review)

## 컨트롤러 확장 {#components}

각 컴포넌트는 버전, 필드 및 출력 포트를 선언합니다. 개발자는 `$OMNITRON_HOME/flow-components.json` 경로에 제한된 JSON 컴포넌트 팩을 설치하여 컨트롤러 시작 시 로드할 수 있습니다. 내장 필드 변환과 선택적 최종 판단을 조합하여 구성할 수 있습니다. 생성된 컴포넌트는 사용자용 편집기와 리드의 MCP 카탈로그에 표시됩니다. 해당 컴포넌트의 지문(fingerprint)은 검토된 플로우 리비전에 반영됩니다.

예를 들어 **Disk reserve** 컴포넌트는 `freeBytes`를 선택하고 운영자가 정의한 하한 및 복구 값으로 임계값을 적용할 수 있습니다. 이 컴포넌트는 모든 프로젝트에서 동일한 **low** 및 **recovered** 포트를 노출합니다. 잘못된 형식의 팩은 진단을 생성하지만 내장 컴포넌트는 계속 사용할 수 있습니다. 버전이 지정된 레지스트리는 `@omnitron-dev/omnitron/flows`를 통해 커스텀 호스트에서도 사용할 수 있습니다. [Studio 팀과 협업하기](./studio.md#team-room)

## 프로그래밍 방식 플로우 API — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

`@omnitron-dev/omnitron/flows`를 사용하여 데몬을 시작하지 않고도 오프라인에서 플로우를 검증, 컴파일 및 미리보기할 수 있습니다(그래프는 최대 `maxFlowNodes` = `64`개의 비순환 노드와 `128`개의 엣지를 지원합니다):

```typescript
import {
  diskSpaceFlow,
  validateFlow,
  compileFlow,
  evaluateFlow,
  validateFlowEvent,
  isNativeFlowEvent,
  defaultFlowRegistry,
  flowCatalog,
  checkFlowConfig,
  maxFlowNodes,
  type FlowEvent,
} from '@omnitron-dev/omnitron/flows';

const GiB = 1024 ** 3;
const flow = diskSpaceFlow('/', 10 * GiB, 12 * GiB, 60_000);
validateFlow(flow, defaultFlowRegistry);

const run = compileFlow(flow, defaultFlowRegistry);
const sample: FlowEvent = {
  id: 'sample-1',
  source: 'disk',
  type: 'host.disk.sample',
  data: { freeBytes: 8 * GiB, totalBytes: 100 * GiB },
};
validateFlowEvent(sample);

const preview = run(sample);
// preview.visited -> ['disk', 'threshold', 'low']
// preview.effects -> [{ nodeId: 'low', kind: 'notification', ... }]
// evaluateFlow(flow, sample, preview.state) evaluates one-shot with carried state.
```

| 내보내기 (Export) | 역할 |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | 표준 4노드 디스크 모니터를 빌드합니다 (`host.disk@1` → `logic.threshold@1` → 두 개의 `output.notify@1` 분기) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | 구조, 노드 수 제한(`maxFlowNodes = 64`), 비순환성(acyclicity) 및 컴포넌트별 필드 스키마를 검증합니다 |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | 인접 인덱스를 한 번 컴파일하거나 `{ state, visited, traversed, effects }`를 반환하는 일회성 미리보기를 실행합니다 |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | 이벤트 식별자/스칼라 데이터 범위(최대 32개 키, 16 KiB)를 검증하고 예약된 데몬 이벤트 타입(`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`)을 확인합니다 |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | 버전이 지정된 커스텀 컴포넌트(`name@version`)를 등록하고 사용 가능한 노드 디스크립터(`FlowNodeDescriptor`)를 검사합니다 |
