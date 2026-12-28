---
id: "ko/omnitron/studio"
slug: "/ko/docs/omnitron/studio"
title: "Agent Studio 및 자동화"
description: "리드 모델로 팀을 구성하고, 로컬 어댑터를 연결하며, 작업을 공유하고, 플로우 편집기에서 실시간 자동화 제안을 검토합니다."
locale: "ko"
canonicalId: "omnitron/studio"
canonicalSha256: "a484844c7120eae1"
---

# Agent Studio 및 자동화 {#agent-studio-and-automation}

:::info{title="제공 현황"}
Omnitron 0.4.15에는 팀 룸, 로컬 구독 커넥터, 시각적 플로우 편집기, 생성 전에 미리 검토할 수 있는 프로젝트 스타터가 포함되어 있습니다. 컨트롤러 간 에이전트 위임, 네이티브 모바일 클라이언트 및 장치 작업은 향후 설계 목표입니다. [릴리스 노트](../community/changelog.md)
:::

`@omnitron-dev/omnitron/studio/mcp` 진입점은 턴 범위(turn-scoped) 로컬 도구 엔드포인트용 `openStudioMcp`를 노출합니다. 커넥터는 호출 함수와 중단 신호(abort signal)를 제공합니다. 어떤 요청이 인가되는지는 룸과 위임된 턴에 의해 결정됩니다. [API 색인](../reference/api-index.mdx)

## 팀으로 작업하기 {#team-room}

프로젝트 워크스페이스에서 **Agent Studio → 새 팀(New team)**을 엽니다. 룸 이름을 지정합니다. 룸 도구를 지원하는 리드를 선택하고 참여할 수 있는 다른 공급자를 고릅니다. 최대 멤버 수, 위임 횟수 및 비용 등급을 설정합니다. 첫 번째 메시지를 보내기 전에 빈 팀 구성을 먼저 확인할 수 있습니다.

`omnitron studio connect <project> --account <id> --provider <name>` 명령으로 설치된 어댑터를 연결합니다. Studio는 선택한 계정과 워크스페이스에 맞는 명령을 표시합니다. 컨트롤러에서 `omnitron studio doctor`를 실행하면 사용 가능 여부를 점검할 수 있습니다. Codex와 지원되는 로그인된 Claude Code 설치본은 룸의 리드 역할을 맡을 수 있습니다. Antigravity는 엄격한 헤드리스 어댑터를 사용해 할당된 작업을 완료할 수 있습니다. 내장된 Kimi 점검 기능은 설치본의 사용 가능 여부를 보고합니다. 룸에서 Kimi를 실행하려면 해당 설치본에 대해 검증된 커넥터가 필요합니다.

자체 추론 서비스를 연결하려면 컨트롤러에서 관리자 권한으로 커넥터를 실행합니다. 커넥터는 `OmnitronStudio.connectAdapter`를 호출하여 단일 Console 계정과 프로젝트에 대해 `example.org/research`와 같은 이름으로 모델을 등록합니다. 커넥터가 룸 도구를 제공하는 경우 리드로 선택하거나, 작업을 할당하기 전에 **팀 제한(Team limits) → 허용된 어댑터(Allowed adapters)**에서 활성화합니다. 새 커넥터가 추가되더라도 기존 팀은 이미 승인된 공급자를 그대로 유지합니다.

| 원하시는 작업 | 실행 위치 | 확인할 수 있는 항목 |
| --- | --- | --- |
| 특정 멤버 한 명에게 질문 보내기 | **채팅(Chat)**에서 수신자 선택 | 저널에 발신자, 수신자 및 공급자 결과가 기록됨 |
| 두 모델 간에 작업 분할하기 | **멤버(Members) → 멤버 추가(Add member)** 후 **작업(Tasks)**을 사용하거나 리드에게 위임 요청 | 독립된 작업 할당, 상태 및 반환된 결과 |
| 합의된 제약 조건 보관하기 | **메모리(Memory) → 메모 추가(Add note)** | 작성자와 리비전(누군가 먼저 메모를 수정한 경우 충돌 정보 포함) |
| 제안을 자동화로 전환하기 | **플로우(Flows) → 플로우 편집기에서 열기(Open in flow editor)** | 원본 워크스페이스, 편집 가능한 그래프, 샘플 이벤트 및 제안된 전달 대상 |

리드는 연결된 모델 카탈로그를 조회하고 컨트롤러에 적합한 전문가 모델을 편성하도록 요청할 수 있습니다. 모델 선택은 룸의 공급자 및 가격 제한을 준수합니다. 커넥터가 알리는 모델 이름만으로는 비용이나 역량에 대한 정보를 알 수 없습니다. 할당된 워커가 작업을 마치면, 리드가 원래의 공급자 대화에서 결과를 종합할 수 있도록 해당 결과가 전달됩니다.

팀원들은 명시적으로 공유된 턴과 메모를 읽을 수 있습니다. 로컬 구독 정보, 공급자 대화 및 운영자 세션은 비공개로 유지됩니다. 다른 관리자에게 제안을 전달하려면 룸에서 **관리자 검토 요청(Submit for administrator review)**을 선택하고 검토 링크를 복사하세요. 이 링크를 열면 프로젝트 워크스페이스에서 공유된 그래프가 열립니다. 관리자는 활성화하기 전에 매개변수와 샘플 실행 효과를 확인할 수 있습니다. [디스크 공간 플로우 만들기](./flows.md)

### 로컬 커넥터 CLI, 모델 정책 및 커스텀 어댑터 {#studio-cli-and-model-policy}

컨트롤러 호스트에서 설치된 공급자 CLI를 점검하고 로컬 구독 어댑터를 연결합니다:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **동시성 및 페이로드 제한:** `--jobs`는 `1–8`개의 동시 턴을 허용합니다(기본값: 활성 `1`개, 대기열 `16`개). 개별 메시지와 첨부된 텍스트 스니펫의 크기는 `32 KiB`로 제한됩니다. 중단된 턴에는 **턴 중지(Stop turn)**, **동일 요청 재시도(Retry same request)**, **요청 철회(Withdraw request)**와 같은 명시적 제어 기능이 제공됩니다.
- **역할 및 모델 선택 정책:** 모든 Studio 작업 할당은 `analyst`(`general`/`reasoning`), `engineer`(`code`), `reviewer`(`reasoning`/`code`), `operator`(`general`/`reasoning`) 중 하나의 역할을 선언합니다. 이 역할은 예상 산출물(`analysis`, `patch`, `review`, `runbook`)을 결정하며, Omnitron RBAC을 대체하지는 않습니다. 브라우저에서 안전하게 사용할 수 있는 공유 헬퍼(`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`, `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`)는 자동 선택 시 명시적인 `maxPrice` 또는 `maxCostTier` 상한을 요구하고, 동점일 경우 코드 포인트 순서로 모델 ID를 비교해 우선순위를 정하며, 누락된 토큰 또는 요금 카운터를 (`0`이 아닌) `null`로 유지하고, 재시도 시 조용한 폴백(silent fallback)을 거부합니다.
- **커스텀 공급자 어댑터:** 로컬 관리자 프로세스는 `UnixSocketTransport`를 통해 연결하고, 네임스페이스가 지정된 공급자 ID(예: `example.org/research`) 아래 계정당 최대 `32`개의 카탈로그를 등록하며, `OmnitronStudio`에서 `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` → `disconnectAdapter` 루프를 실행하여 `openStudioMcp` → `OmnitronStudio.teamTool`을 통해 턴 범위 도구를 제공합니다.

## Agent Studio 체험하기 {#try-agent-studio}

1. 운영자 또는 관리자 권한으로 **워크스페이스(Workspace) → Agent Studio**를 엽니다. Codex 또는 Antigravity를 선택합니다. **연결 세부 정보(Connection details)** 아래에서 연결 명령을 복사하고, 데몬 호스트에서 구독을 소유한 OS 사용자로 해당 명령을 실행합니다. 이 프로세스는 계속 실행 상태로 둡니다.
2. 시스템 워크스페이스에서 **프로젝트 계획(Plan a project)**을 선택합니다. 수행할 작업과 관찰할 수 있는 결과 한 가지를 설명합니다. 예를 들어, “내일 확인할 수 있도록 로컬 점검 결과를 기록해 주세요.”라고 입력합니다. 그러면 분석가(analyst)가 점검을 요청 시(on demand) 실행할지 또는 상주 서비스가 필요한지 등 누락된 세부 사항을 질문합니다.
3. 추천 결과가 준비되면 **프로젝트 스타터 검토(Review project starter)**를 엽니다. 양식에는 워크스페이스 대상 경로, 정확한 종속성, 명령어, 효과 및 소스 파일이 표시됩니다. 어떤 선택 항목이든 수정할 수 있습니다. 계획이 변경되면 서버가 새로운 검토 내역을 도출합니다.
4. 관리자는 **프로젝트 생성(Create project)**을 선택해 검토된 파일을 작성하고 등록할 수 있습니다. 생성된 README에는 설치 및 최초 실행 명령이 안내되어 있습니다. 동일한 양식은 **프로젝트(Projects)**에서도 바로 이용할 수 있습니다.

이미 등록된 기존 프로젝트의 경우 해당 워크스페이스를 선택하고 그 안에서 대화를 엽니다. 커넥터가 설치된 공급자 CLI에서 모델을 검색합니다. 모델을 직접 선택하거나, 작업 및 예산에 따라 자동 라우팅되도록 적합한 정책을 지정할 수 있습니다. 완료된 각 턴에는 공급자가 보고한 토큰 수가 기록됩니다. 비공개 임시 작업 디렉터리가 대화를 프로젝트 파일과 분리합니다. **텍스트 첨부(Attach text)**를 사용하면 선택한 텍스트를 편집 가능한 프롬프트에 추가할 수 있습니다. 공급자는 구독자의 계정을 통해 제출된 텍스트를 수신합니다.

[Xec, Kysera 및 서비스 선택하기](./projects.md#choose-a-project)에서 각 스타터가 실행하는 내용을 정확히 확인할 수 있습니다.

## 검토를 위해 다른 컨트롤러로 플로우 전송하기 {#peer-flow-review}

이 워크플로는 Omnitron 0.4.15에 포함되어 있습니다. 두 컨트롤러 모두 **Flows**를 호스팅해야 하며, 송신 컨트롤러가 수신 컨트롤러를 등록하고 해당 SSH 호스트 키를 승인한 상태여야 합니다.

전송 시 **수동 입력(Manual input)** 및 **로컬 알림(Local notification)** 노드를 포함하는 최대 64 KiB 크기의 저장된 그래프를 허용합니다. 플로우 이름, 노드, 알림 텍스트 및 연결 정보가 공유됩니다. Studio 메시지, 메모리 및 공급자 자격 증명은 원본 컨트롤러에 그대로 남습니다. 비공개 Studio 제안의 경우, 먼저 **관리자 검토 요청(Submit for administrator review)**을 사용하여 로컬 관리자가 저장된 리비전을 열 수 있도록 하세요.

1. **송신 관리자.** 해당 프로젝트에서 저장된 플로우를 열고 **컨트롤러와 공유(Share with a controller)**를 선택합니다. 수신 노드를 선택하고 그래프를 검토한 다음 **공개 제안 준비(Prepare public offer)**를 선택합니다. 지정된 채널을 통해 공개 제안을 수신 관리자에게 전달합니다.
2. **수신 관리자.** 동일한 이름의 프로젝트에서 **Flows**를 열고, 원본이 스택을 사용하는 경우 동일한 스택을 선택합니다. **플로우 수신(Receive a flow)**을 선택하여 제안을 붙여넣고, 송신자와 함께 전송 ID, 원본 등록 정보 및 그래프 다이제스트를 검증합니다. **초대 발급(Issue invitation)**을 선택하고 공개 초대를 송신자에게 반환합니다. 이 초대는 10분간 유효하며, 초안이 도착하기 전까지는 **초대 철회(Revoke invitation)**로 취소할 수 있습니다.
3. **송신 관리자.** 초대를 붙여넣고 수신 측 등록 정보를 검증한 뒤 **검토된 그래프 전송(Send reviewed graph)**을 선택합니다. 송신 측은 암호화된 그래프를 보내기 전에 인증된 Netron 연결에서 발급 설치본을 검증합니다. 양측 모두 각자의 프로젝트 등록 정보를 확인합니다.
4. **수신 관리자.** 원래의 제안을 사용하여 **수신 전송 확인(Check incoming transfer)**을 실행한 뒤 **수신된 초안 열기(Open received draft)**를 선택합니다. 대상 컨트롤러에는 비활성 상태의 초안 하나와 그 수신 확인서(receipt)가 함께 기록됩니다. 그래프를 미리 보고 로컬 세션에서 활성화를 별도로 승인합니다. 이제 각 컨트롤러는 자신의 사본을 독립적으로 편집하고 운영할 수 있습니다.

응답이 유실된 경우, 원래 저장된 플로우를 다시 열고 동일한 노드를 선택한 뒤 원래 초대를 붙여넣고 **수신 확인(Check receipt)**을 선택합니다. 한 번 수락된 전송은 재시작, 초대 만료 및 이후 편집이 발생하더라도 첫 번째 대상 초안 ID와 리비전을 반환합니다. 전달 여부가 아직 확인되지 않았다면 다음 확인을 위해 원래 초대를 보관해 두세요. 철회되었거나 사용하지 않은 채 만료된 초대의 경우 새로운 제안을 생성해야 합니다.

## 워크플로 및 현재 제한 사항 {#the-everyday-experience}

| 워크플로 | 0.4.15에서 제공되는 기능 | 추가 구현이 필요한 항목 |
| --- | --- | --- |
| 프로젝트 시작하기 | 요구 사항 논의, 스타터의 파일 및 종속성 확인, Projects에서 생성 승인 | 독립된 승인을 거친 격리된 체크아웃에서의 에이전트 편집 |
| 기존 프로젝트 수정하기 | Studio 룸 열기, 선택한 텍스트 첨부, 검토자 지정 및 결과 기록 | 에이전트가 제안한 패치를 작업 트리에 적용하기 |
| 운영 자동화하기 | 그래프 그리기, 샘플 미리 보기, 리비전 검토 및 전달 수신 확인 추적 | 동일한 편집기에서 다른 컨트롤러의 그래프 편집 및 활성화 |
| 메시 관측하기 | 등록된 노드 및 마운트 선택, 여유 공간 관측 및 재연결 후 누락 구간 점검 | 모니터링 컨트롤러가 수신하지 못한 샘플 재전송(replay) |
| 모바일에서 작업하기 | 반응형 Console을 사용해 작업 추적 및 제안 검토 | 네이티브 모바일 클라이언트 및 동의 기반 장치 작업 |

## 기반 구조와 남은 과제 {#implementation-baseline}

2026년 11월 16일 [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)와
[Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)를 기준으로 검토한 내용입니다.
아래 표는 당시의 기존 구현 상태를 설명하며, 앞선 워크스루는 이후 출시된 팀 룸, 턴 범위 MCP 및 영속 플로우 인박스를 다룹니다.

| 기존 구현 | 재사용 요소 | 이 설계를 출시하기 전에 해소해야 할 격차 |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) 및 Xec Pipeline | 그래프 검증, 실행, 취소, 리비전 검사 및 실행 레코드 | 수동 트리거만 지원; 재시작 시 미완료 작업이 중단됨으로 표시됨; 범용 영속 워크플로 엔진이 아님 |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | 데이터 전달, 의존성 순서 지정 및 소유된 명령 스코프 | 태스크 상태가 메모리에만 유지됨; JavaScript 콜백은 자동으로 재생(replay)할 수 없음 |
| Omnitron 릴리스 및 백업 작업 | 스코프가 지정된 계획, 아티팩트 식별자, 선별된 작업 저널 및 조정(reconciliation) | 임의의 외부 이펙트에 대한 보편적인 정확히 한 번(exactly-once) 계약 부재 |
| Netron, Titan 및 Access | 통신, 수명 주기, 주체(principal) 및 정책 기본 요소 | 모든 도구 경계에서의 실행 범위 에이전트 위임 및 집행 |
| [MCP bridge](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | 기존 로컬 운영자 도구 | 제한된 에이전트 브로커로 사용하려면 프로토콜 수명 주기, 검증, 취소 및 제한된 동시성에 대한 적격성 검증(qualification) 필요 |
| Prism 및 Lumen | 공유 UI, 대화형 문서, 로컬 검색 및 정적 퍼블리싱 | 추가 워크플로 작업을 위한 네이티브 모바일 렌더러 및 시각적 저작 기능 |

해당 리비전의 MCP bridge는 고정된 구형 프로토콜과 버전을 알리고, 초기화 알림을
직접 전송하며, 취소 알림을 무시합니다. 기존 로컬 운영자 접근 권한을
샌드박스 처리된 에이전트 신원으로 표현해서는 안 됩니다. 위임 및 격리에 대한
권한 체계의 기준은 여전히 [에이전트 보안 설계](./agents.md)이며, 이 문서는
별도의 제2 권한 시스템을 정의하지 않고 생성, 연합(federation) 및 워크플로
시맨틱을 추가합니다.

## 조율 및 자동화 레퍼런스 {#reference-systems}

| 레퍼런스 | 유용한 설계 참고 사항 | Omnitron 결정 사항 |
| --- | --- | --- |
| [T3 Code architecture](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | 서버 소유의 워크스페이스, 공유 클라이언트 상태, 트랜잭션 기반 의도(intent) 및 이펙트 처리 | 이러한 경계를 유지하고, Netron/Titan 및 기존 작업 모델을 사용함 |
| [T3 connection runtime](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | 환경당 단일 연결 수명 주기; 전송 상태(transport health)와 데이터 최신성(data freshness) 분리 | 개별 뷰가 아닌 Netron 클라이언트 계층에 공유 동기화 배치 |
| [Impeccable](https://impeccable.style/docs/) | 제품 컨텍스트, 디자인 시스템 컨텍스트, 집중 비평(focused critique) 및 결정론적 디자인 검사 | 내장 버전 관리 품질 가이던스 및 독립 검사 적용; 주관적 비평은 명확히 판단(judgment)으로 레이블 지정 |
| [Claude Code teams](https://code.claude.com/docs/en/agent-teams) | 단일 리드(lead), 이름이 지정된 팀원, 태스크 목록 및 수신처가 지정된 메시지 | 각 룸 멤버는 서로 다른 로컬 어댑터 및 프로바이더 대화를 사용할 수 있음 |
| [OpenAI agent orchestration](https://openai.github.io/openai-agents-python/multi_agent/) | 전문 에이전트가 작업하는 동안 매니저가 책임을 유지할 수 있음 | 할당 그룹의 결과를 동일한 리드를 위한 하나의 후속 작업으로 수집 |
| [AutoGen selector teams](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) 및 [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | 역할 선택 및 명시적 종료 | 참여를 검증된 카탈로그에 바인딩하고 운영자 요청당 하위 작업 수를 제한 |
| [Node-RED concepts](https://nodered.org/docs/user-guide/concepts) | 메시지 기반 플로우, 재사용 가능한 서브플로우 및 이해하기 쉬운 조합(composition) | 타입이 지정된 포트와 명시적인 영속성, 백프레셔(backpressure) 및 이펙트 정책 적용 |
| [n8n queue mode](https://docs.n8n.io/hosting/scaling/queue-mode/) | 수신(ingress), 대기열에 등록된 작업 및 워커 분리 | 제한된 프로젝트 큐와 명시적 수락(admission); 실행은 Xec에서 유지 |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | 명시적 에이전트 단계, 플로우 상태 및 인간 의사 결정 | 에이전트 단계는 다른 진입점과 동일한 태스크 계약 및 검증기(verifier)를 사용 |
| [Temporal execution](https://docs.temporal.io/workflow-execution) 및 [Restate actions](https://docs.restate.dev/foundations/actions) | 영속적 상태 전이 및 기록된 외부 결과 | 별도의 실행 서비스를 암묵적으로 추가하지 않고 명시적 영속성 시맨틱을 채택 |

T3 Code에는 실제 [Expo/React Native 모바일 클라이언트](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)와
[Electron 데스크톱 셸](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json)이 있습니다.
그러나 T3 Code의 [제품 분석(product analytics)](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)과
[서버 계정 파일 시스템 경계](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)는
여기서 제안하는 기본값이 아닙니다. Omnitron의 에이전트 워크스페이스는 컨트롤러 계정 및 다른
프로젝트와 격리되어야 하며, 이 설계에는 벤더 분석 서비스가 필요하지 않습니다.

이들은 복제를 위해 선택한 의존성이 아니라 참고 연구 대상입니다. T3 Code는
[MIT 라이선스](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE)를 따릅니다.
Impeccable의 [Apache-2.0 라이선스](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)와
고지 사항은 재사용된 자료에 적용됩니다. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)과
[Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md)는
컴포넌트별로 라이선스 경계가 다릅니다. 코드를 재사용할 때는
파일 단위의 라이선스 검토와 고지 사항 유지가 필요합니다.

## 단일 실행 경로 {#one-execution-path}

```mermaid
flowchart TB
  subgraph Clients["Engineer-owned clients"]
    Web["Prism web / desktop"]
    Mobile["Mobile client"]
    CLI["CLI / agent adapters"]
  end
  Netron["Netron contracts"]
  Policy["Policy and admission"]
  Journal[("Intent and evidence")]
  subgraph Workers["Isolated execution under Omnitron"]
    Agent["Agent worker"]
    Verifier["Independent verifier"]
    Xec["Xec execution"]
  end
  Targets["Scoped targets"]
  Web --> Netron
  Mobile --> Netron
  CLI --> Netron
  Netron --> Policy
  Policy -->|Commit intent before effects| Journal
  Journal -->|Admitted work| Workers
  Agent -->|Proposed tool call| Policy
  Verifier -->|Evidence| Journal
  Xec -->|Authorised effect| Targets
  Targets -->|Observed result| Journal
```

| 계층 | 단일 책임 |
| --- | --- |
| Netron | 타입이 지정된 전송, 인증된 요청, 구독(subscription) 및 백프레셔; 외부 프로토콜은 엣지에서 어댑팅됨 |
| Titan 및 Access | 서비스 수명 주기, 주체 전파 및 공유 정책 평가 |
| Xec Core/Ops | 실행 스코프, 취소, 타깃, 그래프 검증 및 재사용 가능한 워크플로 실행 기본 요소 |
| Omnitron | 프로젝트, 배치(placement), 태스크 수락(admission), 영속 오케스트레이션, 작업 영수증(receipt) 및 도메인별 조정 |
| Prism | 일관된 워크벤치 컨트롤, 그래프 편집, 리뷰 화면, 접근성 및 공유 디자인 토큰 |
| Lumen | 버전 관리되는 사람 및 에이전트용 문서, 예제 및 엔지니어링 가이던스 |
| Kysera/Titan Database | 트랜잭션 기반 리포지토리 및 스키마 진화; 별도의 임시(ad hoc) 제2 영속 계층 금지 |

결정론적 그래프 작업과 이식 가능한 태스크 시맨틱은 Xec에 유지합니다.
Omnitron은 해당 엔진에 영속성, 주체 및 리소스 어댑터를 제공합니다.
캔버스용, 에이전트용, CLI용 재시도 스케줄러를 각각 따로 구현하지 마십시오.
임의의 Xec 스크립트를 안전하게 재생 가능한 워크플로로 해석해서는 안 되며,
이는 선언된 이펙트를 가진 명시적 액티비티(activity)로 취급해야 합니다.

## 태스크, 실행, 시도 및 이펙트 {#task-run-attempt-and-effect}

**태스크(task)**는 목표 결과와 인수 계약(acceptance contract)을 소유합니다. **실행(run)**은 하나의 계획,
소스 스냅샷, 정책 및 예산을 고정합니다. **시도(attempt)**는 한 단계의 단일 실행입니다.
**이펙트(effect)**는 재시도 전반에 걸쳐 의도된 하나의 외부 변경 사항을 식별합니다.
프로바이더 대화는 실행에 연결되지만, 권한 있는 실행 상태(authoritative run state)의 원본은 아닙니다.

명령 중복 제거, 예상 리비전 검사, 상태 전이 및 아웃박스(outbox) 의도를
단일 트랜잭션으로 영속화합니다. 워커는 리스(lease)와 펜싱 세대(fencing generation) 아래에서
아웃박스 항목을 선점합니다. 동일한 액터 스코프와 페이로드 다이제스트를 가진 중복 명령은
원래의 영수증을 반환하며, 동일한 ID에 다른 페이로드가 전달되면 거부됩니다.
해당 트랜잭션 내부에서는 절대 외부 I/O를 수행하지 마십시오.

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Validated: contracts and policy pass
  Validated --> AwaitingApproval: policy requires a decision
  Validated --> Admitted: existing grant is sufficient
  AwaitingApproval --> Admitted: matching unexpired approval
  Admitted --> Running: worker claim committed
  Running --> Verifying: effects observed
  Verifying --> Succeeded: acceptance evidence passes
  Verifying --> Failed: criteria fail
  Running --> Waiting: durable timer, event or human input
  Waiting --> Running: accepted resume event
  Running --> Reconciling: outcome is unconfirmed
  Reconciling --> Verifying: result established
  Reconciling --> Blocked: evidence insufficient
  Running --> Cancelling: cancellation requested
  Cancelling --> Cancelled: termination confirmed
  Cancelling --> Reconciling: termination unconfirmed
```

취소 요청은 취소 완료가 아닙니다. 보상(compensation)은 자체 결과를 갖는
새로운 인가된 작업이며, 원래의 이력을 지우지 않습니다. 소스를 복원하더라도
이메일 발송, 결제 또는 데이터베이스 마이그레이션은 롤백되지 않습니다. 복구 로직은
미확인 이펙트를 재시도하기 전에 반드시 수신자의 영수증을 검사해야 합니다.
멱등성이나 조정(reconciliation) 지원이 없다면 정확히 한 번 실행을 약속하는 대신
의사 결정을 위해 중단해야 합니다.

## 영속 레코드와 프로토콜 경계 {#durable-records}

다음은 제안된 시맨틱 레코드이며 아직 내보내기된 SDK 타입이 아닙니다.
런타임 스키마를 한 번 정의하고 여기에서 TypeScript DTO, CLI 폼, Console 폼 및
외부 프로토콜 어댑터를 파생하십시오.

| 레코드 | 필수 식별자 및 바인딩 |
| --- | --- |
| 태스크 계약(Task contract) | 태스크 ID, 책임 주체, 요구 사항 리비전, 인수 리비전, 워크스페이스 및 데이터 정책 |
| 실행 계획(Run plan) | 실행 ID, 태스크 리비전, 소스/아티팩트 다이제스트, 타입이 지정된 단계, 타깃, 정책 리비전 및 예산 예약 |
| 그랜트(Grant) | 발급자, 주체, 대상(audience), 상위 위임, 허용된 작업/리소스, 만료 및 폐기 세대(revocation generation) |
| 결정(Decision) | 계획 다이제스트, 액터, 결정 내용, 만료, 일회용 논스(nonce) 및 필수 직무 분리(separation of duties) |
| 이펙트 의도(Effect intent) | 실행/단계/시도 ID, 안정적 이펙트 ID, 수신자, 입력 다이제스트 및 재생 클래스(replay class) |
| 영수증(Receipt) | 이펙트 ID, 수신자 신원, 권한 세대(authority generation), 관측된 결과 및 증거 참조 |
| 이벤트(Event) | 스트림 ID, 정렬된 시퀀스, 스키마 버전, 인과/상관 ID(causation/correlation IDs) 및 제한된 페이로드 참조 |
| 증거(Evidence) | 기준 ID, 검증기 신원/버전, 아티팩트/환경 다이제스트, 결과, 완전성 및 보존된 아티팩트 참조 |

영수증은 수신자가 관측한 것 이상을 증명할 수 없습니다. 수락됨(accepted), 시작됨(started),
성공(succeeded), 실패(failed), 취소됨(cancelled), 미확인(unconfirmed)에 대해 구분된 결과를 사용하십시오.
타임아웃이나 응답 유실을 이펙트 없는 실패(failed-with-no-effect)로 뭉뚱그려 처리해서는 안 됩니다.
직렬화된 정수, 시간 단위, 부재/알 수 없음(absent/unknown) 필드는 명시적 스키마를 가집니다.
클라이언트에 시크릿을 전송하지 않으면서 구조화된 오류와 제한된 진단 정보를 보존하십시오.

초기 프로토콜에는 inspect, validate, prepare, admit, observe, cancel,
reconcile 및 compensate 작업이 필요합니다. 읽기 전용 메서드는 작업을 시작하지 않습니다.
prepare는 정확한 이펙트와 미해결 요구 사항을 반환합니다. admit은 검토된 다이제스트를
현재 관련 리비전과 원자적으로 비교합니다. reconcile은 기존 작업을 조회할 뿐
몰래 다른 실행을 생성하지 않습니다.

태스크/실행 상태, 결정, 명령 영수증 및 대기 중인 이펙트는 기존 데이터베이스 추상화를 통해
영속화합니다. 리소스 리스와 고유성 제약 조건은 동시 수락(concurrent admission)을 보호합니다.
대용량 로그, 미디어 및 아티팩트는 핫 상태 행(hot state rows)에 두지 말고,
보존 기간과 접근 메타데이터를 포함한 제어된 참조로 저장하십시오.
예산 예약은 에이전트의 추정치가 아니라 태스크 트리 전체에 걸쳐 트랜잭션으로 처리되며,
완료가 확인될 때 반환됩니다. 과부하된 워커가 자체 취소를 차단하지 않도록
복구 및 진단을 위한 용량을 예약하십시오.

구독은 스트림별 시퀀스에서 재개되며 제한된 버퍼를 가집니다.
이력이 압축(compacted)된 경우 명시적 스냅샷 경계를 반환해야 하며,
클라이언트는 불완전한 재생(replay)을 최신 프로젝션에 병합해서는 안 됩니다.
데이터베이스 백업, 복원 및 이력 압축은 공지된 보존 기간 동안
활성 그랜트, 미완료 이펙트 및 명령 중복 제거 정보를 반드시 보존해야 합니다.

## 시각적 프로그램과 소스는 동일한 아티팩트입니다 {#visual-programs-and-source}

이식 가능한 워크플로 부분집합에는 버전이 지정되고 스키마로 검증된 단일 중간 표현(IR)을 사용합니다. 여기에는 안정적인 노드 ID, 타입이 지정된 입출력 포트, 의존성 에지, 효과 클래스(effect class), 대상 참조, 타임아웃, 재시도 및 보상 정책, 아티팩트 버전, 그리고 제한된 리소스 요구 사항이 포함됩니다. 캔버스 좌표는 표현을 위한 메타데이터일 뿐 실행 가능한 의미가 아닙니다.

이 부분집합에서 생성된 TypeScript 선언과 시각적 에디터는 의미 손실 없이 동일한 표현을 통해 왕복 변환(round-trip)되어야 합니다. 임의의 TypeScript 코드는 명시적 입력과 출력을 가진 고정된 코드 액티비티로 유지되며, 편집 가능한 그래프로 몰래 역컴파일되지 않습니다. 지원되지 않는 구문은 있는 그대로 표시되며, 절대 근사치로 대체되지 않습니다.

초기 노드는 입력, 타입 변환(typed transform), 분기(branch), 제한된 병렬 맵(bounded parallel map), Xec 태스크, Netron 작업, 에이전트 태스크, 검증, 사람 의사결정(human decision), 타이머, 출력으로 구성됩니다. 루프에는 반복 횟수 또는 시간 예산이 필요합니다. 조인(join) 의미론은 전체 완료, 최초 성공, 정족수(quorum) 결과를 구분합니다. 실패와 취소 에지는 명시적으로 표현됩니다. 시크릿은 캔버스 텍스트 필드가 아니라 서버에서 해석되는 참조를 사용합니다.

플로우 리비전은 승인(admit)되면 불변 상태가 됩니다. 편집 시 새로운 리비전이 생성됩니다. 실행 중인 런(run)은 고정된 정의를 그대로 유지합니다. 대기 중인 런의 업그레이드 또는 마이그레이션은 상태 스키마 호환성 검사를 거치는 검토 대상 작업입니다. 향후 추가될 cron, 웹훅, 이벤트 트리거는 릴리스 전에 내구성 있는 커서, 중복 제거, 미실행(misfire) 정책, 시간대/서머타임(DST) 동작, 과부하 처리가 먼저 갖춰져야 합니다.

에디터는 캔버스와 동등한 수준의 키보드 접근 가능한 단계 목록, 타입이 지정된 연결 오류 표시, 실행 취소/다시 실행, 읽기 쉬운 diff, 단계별 증거를 제공합니다. 대규모 그래프는 세부 정보를 온디맨드로 로드합니다. 모바일은 우선 런을 검사하고 제어하는 역할을 하며, 작은 화면에 데스크톱 캔버스를 억지로 재현하지 않습니다.

[자동화 런타임 설계](./workflow-runtime.md)에서는 이 공유 표현에 대한 데이터 및 제어 의미론, 커넥터 계약, 스케줄링, 디버깅, 비교 인수 시나리오를 정의합니다.

## 에이전트 연합은 사람의 권한을 따릅니다 {#agent-federation}

모든 태스크에는 책임을 지는 사람 또는 명시적으로 관리되는 서비스 주체(service principal)가 있습니다. 에이전트는 위임 가능한 권한 부여 범위 내에서만 하위 태스크를 생성할 수 있습니다. 하위 태스크는 현재 상위 권한, 프로젝트 정책, 허용된 대상, 런 범위, 만료 시간, 잔여 예산의 교집합을 부여받습니다. 위임을 통해 권한을 늘리거나 예산을 초기화하거나 계보(lineage)를 숨길 수 없습니다.

각 신뢰 도메인은 자체 승인을 검증합니다. 서명된 메시지는 발신자, 수신자, 태스크/런 ID, 페이로드 다이제스트, 논스(nonce), 만료 시간을 바인딩합니다. 원격 노드의 기능 광고(capability advertisement)는 호환성을 설명할 뿐 접근 권한 부여가 아닙니다. 등록된 노드는 신원을 고정하고 재전송 공격 방지(replay protection)를 유지합니다. 철회(revocation)와 네트워크 분할 동작은 명시적입니다. 새로운 변경 작업에는 현재 유효하고 허용 가능한 권한이 필요하며, 이미 승인된 효과(effect)에는 제한된 격리 조치가 필요합니다.

동시성은 워크스페이스, 스택 또는 기타 영향을 받는 리소스 단위로 제어됩니다. 독립적인 프로젝트는 동시에 진행됩니다. 두 에이전트가 동일한 프로젝트의 충돌하는 리비전을 동시에 승격(promote)할 수는 없습니다. 잠금 순서를 일관되게 유지하고 커밋 시 compare-and-set을 사용해야 하며, 큐 경합은 가시적이어야 합니다. 응답이 없는 프로젝트가 전체 플릿(fleet) 차원의 릴리스 잠금을 점유해서는 안 됩니다.

MCP는 도구를 노출하고, [ACP](https://agentclientprotocol.com/get-started/introduction)는 코딩 에이전트를 어댑팅하며, [A2A](https://a2a-protocol.org/latest/specification/)는 외부 태스크 상호 운용성을 제공할 수 있습니다. 이들은 정책을 인식하는 어댑터에서 종단됩니다. 내부 통신은 여전히 Netron을 사용합니다. 프로바이더 토큰, 전송 세션, Omnitron 권한(capability)은 서로 구분되는 자격 증명이며, 어느 하나가 다른 하나를 대체하여 그대로 전달되지 않습니다.

## 프라이버시는 각 에지에 속합니다 {#privacy-on-each-edge}

소스 코드, 로그, 스크린샷, 모델 컨텍스트, 생성된 아티팩트에는 소유자, 등급 분류, 허용된 대상이 지정됩니다. 모델 호출, 에이전트 위임, 아티팩트 업로드, 미리보기, 지원용 내보내기에도 동일한 정책이 적용됩니다. 파생된 요약본도 인가된 마스킹(redaction)/등급 해제 작업으로 새로운 허용 형식이 확립되지 않는 한 원본의 제한 사항을 그대로 유지합니다.

로컬 모델과 프라이빗 호스팅 추론은 일급 대상(first-class target)입니다. 클라우드 모델은 프로바이더, 엔드포인트, 콘텐츠 범위를 명시적으로 표시하는 의도적인 외부 송출(egress) 선택입니다. 로컬 모델이 실패하더라도 해당 태스크를 클라우드 프로바이더로 몰래 내보내지 않습니다. 추론이 로컬에서 이루어지더라도 모델 출력은 신뢰할 수 없는 입력으로 취급합니다.

에이전트 워커는 데몬의 Unix 소켓, Docker 소켓, 호스트 홈 디렉터리 또는 상속된 자격 증명 저장소가 아니라 범위가 제한된 워크스페이스와 중개된 도구만 전달받습니다. 컨트롤러 계정 권한으로 제한 없는 셸 접근을 허용하면 논리적 프로젝트 권한이 무력화됩니다. 실제 워커 환경에서 호스트 마운트와 선언되지 않은 외부 송출을 차단하고, 심볼릭 링크, 자식 프로세스, 네트워크 탈출 경로를 테스트해야 합니다. OS 및 컨테이너 격리 지원 여부는 플랫폼별로 보고되어야 합니다.

## 웹, 데스크톱 및 모바일 {#clients-and-devices}

프로토콜 스키마, 동기화, 정규화된 도메인 상태, 명령 ID, 오류 의미론을 공유합니다. 모든 환경에 제한된 재시도와 재생(replay)/스냅샷 복구를 갖춘 단일 연결 소유자(connection owner)를 둡니다. 클라이언트는 연결 상태와 데이터 최신성(freshness)을 구분하여 표시합니다. 환경을 전환할 때 다른 노드로 몰래 폴백하지 않습니다.

웹과 데스크톱은 Prism/MUI를 사용합니다. 네이티브 모바일 렌더러는 네이티브 플랫폼 컨트롤을 사용하되 Prism의 토큰과 상호작용 계약을 공유해야 합니다. MUI의 DOM 컴포넌트는 React Native 컴포넌트가 아닙니다. 별도의 렌더러를 만들기 전에 공유 동작을 먼저 추출해야 합니다. 데스크톱 셸은 브랜딩 목적이 아니라 측정된 시작 시간, 메모리, 업데이트, 샌드박스 요구 사항을 기준으로 평가하여 선택해야 합니다.

서버 측 런은 클라이언트가 닫히거나 절전 모드에 들어가도 계속 유지됩니다. 오프라인 클라이언트는 레이블이 지정된 캐시 상태를 읽고 초안을 편집할 수 있습니다. 파괴적인 명령은 나중에 실행되도록 몰래 큐에 대기시키지 않습니다. 휴대폰에서의 승인은 서버에서 정확한 플랜 다이제스트, 대상 리비전, 호출자 권한, 만료 시간을 다시 검증합니다.

알림에는 소스 코드나 시크릿이 아닌 불투명한(opaque) 이벤트 참조만 포함됩니다. APNs/FCM을 통한 네이티브 푸시는 플랫폼 서비스 의존과 메타데이터 노출을 수반하므로 선택 사항으로 두고 그 경계를 명확히 설명해야 합니다. 프라이빗 배포 환경에서는 포그라운드 구독이나 명시적으로 구성된 프라이빗 알림 경로를 사용할 수 있습니다.

**모바일 기기 관리**는 **모바일 클라이언트 사용**과 구분됩니다. 기기 등록과 기기 기능 매니페스트가 허용되는 작업을 정의합니다. OS 권한과 사용자 동의를 존중해야 하며, iOS, Android, 데스크톱 및 관리형 기기 API는 동일한 수준의 제어를 제공하지 않습니다. 지원되지 않는 기기 작업은 비활성 상태로 유지됩니다.

## 증거 재사용을 통한 속도 향상 {#speed-through-evidence-reuse}

검증 증거는 테스트 당시와 정확히 동일한 아티팩트, 의존성 클로저(dependency closure), 검증기 버전 및 관련 실행 환경에 대해서만 재사용할 수 있습니다. 이러한 식별자를 결과와 함께 저장하고 영향을 받는 의존성 하위 그래프만 무효화합니다. 변경 가능한 작업 트리는 봉인된(sealed) 아티팩트와 절대 대체될 수 없습니다. 현재 대상 권한, 선택된 릴리스, 되돌릴 수 없는 효과에 대한 검사는 승인 시점에 항상 최신 상태로 수행됩니다.

한 번만 빌드하고, 콘텐츠 주소 지정(content-addressed) 아티팩트를 전송하며, 검증된 설치 클로저를 재사용하여 반복적인 스캔과 의존성 복사를 피합니다. 백업 작업은 실제 데이터 변경량과 필요한 복구 시점을 기준으로 계획합니다. 백업의 최신성 및 일관성 정책을 유지하며, 지연 시간 목표를 맞추기 위해 백업을 비활성화하지 마세요. 서비스 중단이 발생하기 전에 후보를 먼저 스테이징합니다.

제안된 벤치마크 프로파일은 로컬 컨트롤러 1대, 독립 프로젝트 10개, 대기 중인 런 100개, 활성 워커 10개, 보존된 작업 기록 10,000건, 로컬 SSD 및 별도 측정된 LAN/WAN 경로로 구성됩니다. 다음은 현재 성능 주장이 아닌 초기 목표치입니다.

| 측정 항목 | 수용 목표 |
| --- | --- |
| 로컬 캐시된 `--help` / `--version` | p95 100 ms 미만; 컨트롤러 또는 패키지 트리 스캔 없음 |
| 준비된 로컬 작업 승인(admit) | p95 250 ms 미만(명시적으로 필요한 사람 입력 시간 제외) |
| 로컬 입력에 대한 UI 응답 | p95 100 ms 미만; 스트림 처리가 상호작용을 차단하지 않아야 함 |
| LAN 환경에서 재연결 및 최신성 확보 | 제한된 스냅샷 크기로 p95 2초 미만 |
| 독립 프로젝트 간 간섭 | 차단된 런이 무관한 승인 작업에 전역 직렬화를 유발하지 않음 |
| 검증된 소규모 릴리스(설치된 후보에서 노드 인수까지) | 백업, 전송, 재시작 시간을 별도로 측정하며 목표 1–5분 |

콜드(cold) 및 웜(warm) 측정치, 페이로드 크기, 하드웨어, 실패 및 타임아웃을 모두 보고해야 합니다. 성능 개선을 인위적으로 꾸미기 위해 실패한 런을 제외하거나 사전 작업을 측정 경로 밖으로 빼내지 마세요.

## 장애 및 호환성 규칙 {#failure-and-compatibility}

| 상황 | 필수 동작 |
| --- | --- |
| 클레임(claim) 전에 워커가 사라짐 | 자격이 있는 다른 워커가 변경되지 않은 인텐트(intent)를 클레임할 수 있음 |
| 디스패치(dispatch) 후에 워커가 사라짐 | 해당 리스(lease)를 펜싱(fence)하고, 재디스패치 전에 안정적인 효과 ID를 조정(reconcile)함 |
| 컨트롤러가 승인을 커밋할 수 없음 | 커밋되지 않은 해당 요청으로부터 어떤 효과도 시작되어서는 안 됨 |
| 작업 중 데이터베이스를 사용할 수 없게 됨 | 새로운 변경 작업을 승인하지 않음; 성공을 임의로 만들어내지 않고 조정을 위해 관측된 결과를 보존함 |
| 노드가 네트워크로 분할됨 | 이미 승인된 작업을 제한(bound)함; 원래 수신 노드를 펜싱하지 않고 동일한 비멱등적 효과를 다른 노드로 이전하지 않음 |
| 클라이언트 또는 모델 연결이 끊김 | 서버 소유의 작업과 해당 예산은 정책에 따라 계속 진행됨; 전송 재연결이 새 태스크를 생성하지 않음 |
| 두 리비전이 워크스페이스를 두고 경쟁함 | 한 리비전만 compare-and-set으로 커밋하고, 다른 리비전에는 새 검토 요구 사항과 함께 충돌 응답을 반환함 |
| 런타임 또는 스키마가 변경됨 | 활성화 전에 지원되는 계약과 마이그레이션을 확인하고, 호환 가능한 복구 아티팩트를 보존함 |
| 런 도중 오라클(oracle)이 변경됨 | 고정된 런 기준을 유지함; 새로운 인수 정책은 명시적인 새 평가를 필요로 함 |
| 콜백을 안전하게 재개할 수 없음 | 해당 효과를 미확인(unconfirmed) 또는 중단됨으로 표시하고 선언된 조정 절차를 사용함; 임의의 코드를 재실행(replay)하지 않음 |

장애 주입(fault-injection) 게이트는 내구성 있는 인텐트, 디스패치, 외부 효과, 영수증 커밋 사이의 모든 경계를 포괄해야 합니다. 지연되거나 순서가 뒤바뀐 응답 및 중복 메시지를 포함하여 실제 수신자와 워커를 대상으로 실행해야 합니다. 프로젝트 간 격리, 취소, 철회, 예산 테스트 또한 동시성 환경에서 실행되어야 합니다. 모의 객체(mock)만으로 통과하는 테스트로는 충분하지 않습니다.

## 구현 순서 및 릴리스 게이트 {#implementation-order}

1. **공유 작업 기반:** MCP 수명 주기와 제한된 신원을 검증하고, 스키마와 영수증을 중앙 집중화하며, 내구성 있는 효과 조정과 범위가 제한된 스케줄링을 추가합니다. 에이전트 쓰기 권한 부여에 앞서 장애 주입 테스트가 선행됩니다.
2. **프로젝트 스튜디오:** 기존 프로젝트 검사와 새 프로젝트 템플릿 1종, 로컬/프라이빗 모델 어댑터, 격리된 편집, 미리보기 및 독립 인수를 구현합니다. [검증 하네스](./agent-harness.md)를 실행 계약으로 사용합니다.
3. **시각적 자동화:** Prism을 통해 동일한 이식 가능 Xec 그래프를 노출하여, CLI와 캔버스가 동일한 정규(canonical) 리비전과 결과를 생성하도록 합니다.
4. **연합(Federation):** 독립적인 Omnitron 노드 간에 수신자 승인, 예산 예약, 철회 및 재연결 테스트를 추가합니다. 제한 없는 원격 에이전트는 허용하지 않습니다.
5. **클라이언트:** 공유 웹/데스크톱 상태를 먼저 구축하고, 이어서 네이티브 모바일 검사, 의사결정 및 알림을 구현합니다. 기기 제어는 검증된 기능 단위로 순차 출시합니다.

각 단계는 진단과 복구 기능을 갖춘 완전한 수직 경로를 제공합니다. 미완성 버튼을 게시하거나 누락된 서버 계약을 클라이언트 전용 검사 뒤에 숨기지 마세요. 이러한 기능들이 개발되는 동안에도 기존 애플리케이션 작업은 계속 사용할 수 있습니다.

## 출시할 슬로건이 아니라 검증해야 할 아이디어 {#ideas-to-prove}

- **결과 기반 검토:** 제안된 변경 사항이 적용되기 전에 영향받는 리소스, 데이터 전송 대상, 다운타임 및 되돌릴 수 없는 영향을 표시합니다. 실행 후에는 해당 모델을 실제 작업 영수증과 비교합니다.
- **선택적 재검증:** 요구사항에서 아티팩트와 증적으로 이어지는 의존성 그래프를 유지하여, 불변성 조건이 변경되었을 때 그에 의존하던 증명만 정확히 무효화합니다. 의도적으로 누락시킨 간선을 통해 무효화 로직을 테스트합니다.
- **비공개 콘텐츠를 유지하는 이식 가능한 증적:** 다른 노드는 원본 소스나 로그를 전달받지 않고도 아티팩트 신원과 승인 출처를 검증할 수 있습니다. 증적 본문에 대한 접근 권한은 별도로 부여되며, 서명은 출처를 증명할 뿐 악의적인 검증자의 주장 자체가 참임을 보증하지는 않습니다.
- **경계 내에서 확보되는 자율성:** 반복적으로 성공한 평가 결과에 따라 더 좁은 범위의 사전 승인된 플레이북이 추천될 수 있습니다. 하지만 이 과정이 스스로 새로운 권한을 부여하거나, 오라클을 변경하거나, 예산을 늘리는 일은 절대 없습니다.

이 아이디어들은 이미 검증된 기존 기법들을 조합한 제안입니다. 그 가치는 더 단순한 구현 방식과 비교하여 평가되어야 하며, 참신함이나 보편적 우월성을 전제로 하지 않습니다.
