---
id: "ko/omnitron/flows"
slug: "/ko/docs/omnitron/flows"
title: "이벤트 플로우"
description: "호스트를 관찰하고, 의사 결정을 모델링하며, 알림이나 검토된 유지보수 작업 또는 Studio 멤버에게 할당할 작업을 전달합니다."
locale: "ko"
canonicalId: "omnitron/flows"
canonicalSha256: "5eb0ca80671f4dff"
---

# 이벤트 플로우 {#event-flows}

플로우는 워크스페이스를 소유한 컨트롤러에서 관찰 결과를 의사 결정으로 전환합니다. 관리자는 **Flows**에서 플로우를 작성할 수 있으며, Studio 리드도 팀 룸에서 동일한 그래프를 제안할 수 있습니다. 두 경로 모두 동일한 컴포넌트 카탈로그, 유효성 검사기, 샘플 이벤트 미리보기가 제공되는 같은 편집기에서 열립니다.

:::info{title="대화형 미리보기"}
호스트에서 플로우를 활성화하기 전에 아래 디스크 모니터를 샘플 이벤트로 먼저 시험해 볼 수 있습니다.
:::

공개 `@omnitron-dev/omnitron/flows` 진입점은 편집기에서 사용하는 그래프 타입, 유효성 검사, 레지스트리 및 미리보기 평가기를 제공합니다. 미리보기는 방문한 노드와 제안된 효과를 계산하며, 활성화는 컨트롤러가 해당 효과를 실제로 전달할 수 있도록 승인합니다. [API 색인](../reference/api-index.mdx)

## 디스크 공간 모니터 구축하기 {#disk-space}

디스크 공간 템플릿으로 시작합니다. 컨트롤러의 볼륨을 선택하고, 확인 주기를 설정한 뒤, 부족 임계값과 그보다 높은 복구 임계값을 입력합니다. 기본 출력은 공간이 부족해질 때 로컬 알림을 한 번 기록하고, 복구될 때 또 다른 알림을 기록합니다.

아래에 기록된 예시는 여유 공간이 10 GiB 미만일 때 부족 상태에 진입하고 12 GiB에 도달하면 복구됩니다. 각 관찰 기록을 따라가며 언제 작업이 실행되어야 하는지 확인할 수 있습니다. 이 샘플들은 Omnitron의 플로우 엔진으로 평가되었습니다.

<DiskFlowTrace hydrate="visible" locale="ko" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

소스를 선택하고 샘플 이벤트를 입력한 다음 강조 표시된 연결을 확인합니다. 미리보기는 각 대상에 도달할 데이터와 효과를 나열합니다. 초안을 저장하고 대상 워크스페이스를 확인한 후 검토된 리비전을 활성화합니다. 컨트롤러는 이후의 관찰 결과와 전달 내역을 로컬 히스토리에 기록합니다. 프로젝트 운영자는 팀 제안을 미리 보고 **관리자 검토용으로 제출(Submit for administrator review)**을 사용하여 해당 정의를 이 컨트롤러의 관리자와 공유할 수 있습니다. 프로젝트와 스택에 따라 초안이 표시되는 위치와 대상으로 지정할 수 있는 작업이 결정됩니다. 운영자는 해당 리비전에 대한 영수증을 받습니다. 비공개 룸, 프로바이더 대화 및 커넥터는 팀 내부에 그대로 유지됩니다. 관리자는 대상 워크스페이스에서 제출된 초안을 열어 활성화하기 전에 검토합니다.

## 작업 선택하기 {#actions}

| 컴포넌트 | 결과 |
| --- | --- |
| 로컬 알림 | 플로우 워크스페이스에 운영자가 확인할 수 있는 알림을 기록합니다. |
| Studio 작업 할당 | 지정된 팀과 멤버에게 구성된 할당 작업을 전송합니다. 전달 내역에는 생성된 턴(turn)이 식별됩니다. |
| 파이프라인 검토 요청 | 관리자가 검사할 수 있도록 선택한 파이프라인 리비전을 준비합니다. |
| 승인된 릴리스 파이프라인 실행 | 제한된 로컬 릴리스 단계를 사용하여 고정된 프로젝트 유지보수 파이프라인을 시작합니다. 디스크 측정값이나 수신 메시지는 절대 명령 매개변수로 사용되지 않습니다. |

정리 작업을 자동화하려면 먼저 자신이 소유한 데이터를 알고 있는 프로젝트 유지보수 작업을 게시하고 검증해야 합니다. 그런 다음 해당 로컬 릴리스 파이프라인과 리비전을 부족(low) 분기에 바인딩합니다. 동일한 공간 부족 구간 중에 두 번째 신호가 발생하면 기존 인시던트가 열린 상태로 유지됩니다. 다음 정리 작업은 복구된 후 공간이 다시 떨어져야 실행 자격을 얻습니다. 관리자는 플로우를 일시 중지하고 개별 전달 내역을 검사할 수 있습니다. [파이프라인 실행 및 복구](./automation.md)

## 이벤트 소스 연결하기 {#sources}

수동 소스는 테스트 입력을 받습니다. 수신 이벤트 소스는 이벤트 타입을 선택합니다. 인증된 Netron 클라이언트는 특정 활성화에 이벤트를 제출하며, 컨트롤러는 워크스페이스에서 실시간 스택 수명 주기 이벤트를 관찰할 수 있습니다. 오프라인 상태인 컨트롤러는 로컬 브로드캐스트를 놓치게 됩니다. 승인 전 단계의 백프레셔(backpressure)는 컨트롤러에 의해 보고됩니다. 디스크 소스는 컨트롤러의 운영체제 계정 권한으로 사용 가능한 파일시스템 바이트 수를 읽습니다.

이벤트는 소스 노드, 타입 및 명명된 값을 식별합니다. **필드 선택(Select fields)**을 사용하여 출력에 도달하는 데이터를 제한할 수 있습니다. 각 분기는 독립적으로 동작할 수 있습니다. 컨트롤러는 처리된 이벤트, 조건 및 전달 ID를 함께 커밋합니다. 동일한 제출 이벤트를 반복 전송하면 원래의 영수증이 반환되며, 같은 식별자로 내용을 변경하여 전송하면 충돌이 발생합니다.

## 하나의 컨트롤러에서 메시 모니터링하기 {#mesh}

디스크 소스로 **등록된 노드(Enrolled node)**를 선택합니다. 플릿(fleet) 레지스트리에서 노드를 고르고 해당 데몬이 보고한 정확한 마운트를 선택합니다. 리비전은 노드 식별자, 관리 엔드포인트 및 승인된 SSH 호스트 키를 바인딩합니다. 새로 인증된 측정값은 노드 ID, 마운트 및 사용 가능한 바이트 수를 그래프로 전달합니다. 플로우를 활성화한 컨트롤러가 해당 임계값, 알림 및 전달 영수증을 소유합니다.

연결이 끊긴 피어, 누락된 마운트 또는 변경된 호스트 키는 소스 오류로 표시됩니다. 유효한 샘플이 도착할 때까지 이전 임계값 상태가 그대로 유지됩니다. 등록 정보를 교체하거나 신뢰된 ID를 변경하려면 새 검토가 필요합니다. 같은 컨트롤러에 있는 여러 플로우는 샘플링 패스 동안 하나의 피어 스냅샷을 공유합니다. Linux 피어에서 `mesh.disk@1`은 고정된 `OmnitronInfra.inspectHostServices`를 통해 `/`를 측정하고(`/` 마운트에 고정된 `/etc/os-release` 검증), 루트가 아닌 마운트는 경량 `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })`를 통해 읽습니다.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

저장된 플로우에서 **최근 이벤트(Recent events)**를 열면 **샘플링 중단됨(Sampling interrupted)**과 **샘플링 재개됨(Sampling resumed)**을 확인할 수 있습니다. 첫 번째 관찰 실패 시 공백 구간(gap)이 열리며, 실패가 반복되면 해당 구간이 열린 상태로 유지됩니다. 주기를 건너뛴 후 컨트롤러가 재시작되면 히스토리는 놓친 마감 시한도 함께 식별합니다. 다음 유효 측정값이 의사 결정을 이끌며, 공백 구간 내부의 과거 값은 알 수 없는 상태로 처리됩니다.

네트워크 파티션 상황에서도 정리 작업이 계속되어야 하는 경우 볼륨을 소유한 컨트롤러 자체에 디스크 모니터와 검증된 정리 파이프라인을 배치합니다. 중앙 집중식 감독이 필요한 경우에는 등록된 피어를 소스로 선택하고 알림은 운영자의 컨트롤러에 유지합니다. 플릿 배포 및 복구에는 대상별 고유 영수증이 있습니다. 각 Studio 룸과 플로우 저널은 하나의 소유 컨트롤러를 가집니다. [노드 및 플릿 아키텍처](./architecture.md)

두 번째 컨트롤러가 수동 알림 플로우를 소유하도록 하려면 로컬 검토용 비활성 초안을 해당 컨트롤러로 전송합니다. 대상 컨트롤러의 관리자가 활성화 여부를 선택합니다. [다른 컨트롤러로 플로우 전송하기](./studio.md#peer-flow-review)

## 컨트롤러 확장하기 {#components}

각 컴포넌트는 버전, 필드 및 출력 포트를 선언합니다. 개발자는 `$OMNITRON_HOME/flow-components.json` 경로에 제한된 JSON 컴포넌트 팩을 설치하고(데몬 계정 소유이며 그룹 또는 기타 사용자 쓰기 권한이 없어야 함, 최대 `64`개 컴포넌트) 컨트롤러 시작 시 로드할 수 있습니다:

```json
{
  "version": 1,
  "components": [
    {
      "name": "disk.reserve",
      "version": 1,
      "title": "Disk reserve",
      "fields": [
        { "name": "below", "type": "number", "required": true },
        { "name": "rearmAt", "type": "number", "required": true }
      ],
      "steps": [
        { "use": "transform.pick@1", "bind": { "fields": ["freeBytes"] } },
        { "use": "logic.threshold@1", "bind": { "field": "freeBytes", "below": "$field:below", "rearmAt": "$field:rearmAt" } }
      ]
    }
  ]
}
```

내장된 필드 변환과 선택적 최종 결정을 조합합니다. 생성된 컴포넌트는 사용자 편집기와 리드의 MCP 카탈로그에 표시되며, 해당 컴포넌트의 핑거프린트는 검토된 플로우 리비전에 반영됩니다.

예를 들어 위의 **Disk reserve** 컴포넌트는 `freeBytes`를 선택하고 운영자가 정의한 하한(floor) 및 복구 값으로 임계값을 적용합니다. 모든 프로젝트에서 동일한 **low** 및 **recovered** 포트를 노출합니다. 잘못된 형식의 팩이 있으면 진단 메시지가 생성되지만 내장 컴포넌트는 계속 사용할 수 있습니다. 버전이 지정된 레지스트리는 `@omnitron-dev/omnitron/flows`를 통해 커스텀 호스트에서도 사용할 수 있습니다.

RPC를 통해 `OmnitronFlows`는 Studio 제안을 프로젝트 관리자에게 전달하기 위한 `submitProposal({ project, threadId, proposalId })`, 커서 기반 페이지네이션을 지원하는 `list`, 그리고 `OmnitronAlerts`와 함께 사용자별 읽음 확인을 동기화하기 위한 `markNotificationsRead`(`notifications`의 `inboxFor` 포함)를 제공합니다. 컨트롤러를 이전 봉인된(sealed) 릴리스로 롤백할 때는 먼저 활성 플로우 전송 및 최신 저널 레코드가 대상 런타임과 호환되는지 확인해야 합니다. [Studio 팀과 협업하기](./studio.md#team-room)

## 프로그래밍 방식 플로우 API — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

`@omnitron-dev/omnitron/flows`를 사용하면 데몬을 시작하지 않고도 오프라인에서 플로우의 유효성을 검사하고, 컴파일하며, 미리 볼 수 있습니다(그래프는 최대 `maxFlowNodes` = `64`개의 비순환 노드와 `128`개의 엣지를 지원합니다):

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

| 내보내기 | 역할 |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | 표준 4노드 디스크 모니터(`host.disk@1` → `logic.threshold@1` → 두 개의 `output.notify@1` 분기)를 구성합니다 |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | 구조, 노드 수 제한(`maxFlowNodes = 64`), 비순환성 및 컴포넌트별 필드 스키마의 유효성을 검사합니다 |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | 인접 인덱스를 한 번 컴파일하거나 `{ state, visited, traversed, effects }`를 반환하는 일회성 미리보기를 실행합니다 |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | 이벤트 식별자/스칼라 데이터 크기 제한(최대 32개 키, 16 KiB)을 검증하고 예약된 데몬 이벤트 타입(`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`)을 확인합니다 |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | 버전이 지정된 커스텀 컴포넌트(`name@version`)를 등록하고 사용 가능한 노드 디스크립터(`FlowNodeDescriptor`)를 검사합니다 |
