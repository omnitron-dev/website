---
id: "ko/omnitron/automation"
slug: "/ko/docs/omnitron/automation"
title: "Xec 자동화"
description: "Console과 CLI를 통해 경계가 지정된 Xec 파이프라인을 작성, 검토, 실행 및 검사합니다."
locale: "ko"
canonicalId: "omnitron/automation"
canonicalSha256: "680332c5fa682141"
---

# Xec 자동화 {#xec-automation}

Console의 **Pipelines**에서 자동화를 생성하고, 소스와 대상을 검토하며, 파라미터와 함께 실행하고 각 단계를 검사할 수 있습니다. 정의는 데몬에 속합니다. 0.4.13부터는 프로젝트나 스택을 선택하면 릴리스 또는 배포 단계가 해당 대상을 가리키는 정의가 표시됩니다. 실행은 승인(admission) 시점에 캡처된 대상을 사용합니다. Omnitron 워크스페이스에는 셸 전용 정의와 기록된 대상이 없는 이전 실행도 포함됩니다. 백엔드는 모든 작업에서 운영자 권한을 확인합니다. CLI는 동일한 `OmnitronPipelines` 서비스를 호출합니다. Omnitron은 권한, 영구 실행 상태 및 프레젠테이션을 담당하고, `@xec-sh/ops`는 실행 그래프, 재시도 및 취소를 담당하며, `@xec-sh/core`는 로컬 및 SSH 프로세스 실행을 담당합니다.

이 실행기는 신뢰할 수 있는 관리자를 위한 것입니다. 별도의 자식 프로세스는 스크립트가 데몬의 JavaScript 이벤트 루프를 차단하는 것을 방지하지만, 파일 시스템, 네트워크 또는 운영체제 권한을 **샌드박싱하지는 않습니다**. 신뢰할 수 없는 에이전트에게 로컬 데몬 소켓이나 이 실행기를 제공하지 마십시오. [에이전트 통합 설계](./agents.md)를 참고하십시오.

Omnitron 0.4.15에서는 Console 의존성 편집기를 사용하여 키보드로 파이프라인 단계를 연결하고 선행 단계를 검토할 수 있습니다. 이는 CLI가 읽는 것과 동일한 `dependsOn` 간선을 저장하며, 서버는 저장 전에 그래프를 검증합니다. 추가 워크플로우 작업 및 내구성 있는 대기(durable waits)에 대한 인수 기준은 [워크플로우 런타임 계약](./workflow-runtime.md)에 있습니다.

디스크 공간 이벤트, 임계값, 로컬 알림 및 Studio 멤버에게 작업을 전달하려면 **Flows**를 여십시오. 플로우는 검토를 요청하거나 이미 승인된 릴리스 전용 파이프라인을 시작할 수 있습니다. [이벤트 플로우](./flows.md)

## 첫 번째 자동화 {#first-automation}

작업 디렉터리를 기존 프로젝트 디렉터리로 바꾼 뒤 다음 내용을 `inspect.json`으로 저장하십시오:

```json
{
  "name": "inspect-runtime",
  "description": "Inspect a runtime before planning a change",
  "steps": [
    {
      "name": "runtime",
      "kind": "xec",
      "cwd": "/srv/projects/example",
      "timeout": 30000,
      "run": "const label: string = String(params.label ?? 'runtime'); console.log(label); await $target`node --version`;"
    }
  ]
}
```

```bash
omnitron pipeline check inspect.json
omnitron pipeline save inspect.json
omnitron pipeline list
omnitron pipeline show <pipeline-id>
omnitron pipeline run <pipeline-id> --params-file parameters.json
omnitron pipeline status <run-id> --output
omnitron pipeline status <run-id> --json [--shell-receipt [sha256]]
omnitron pipeline cancel <run-id>
```

백업 검증 및 마이그레이션 복구 적격성 평가를 위한 추가 전용 파이프라인 명령으로
`omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 및
`omnitron pipeline qualify-recovery <verifier> <input>`이 포함됩니다.

`parameters.json`에는 예를 들어 `{"label":"candidate"}`와 같은 JSON 객체가 들어 있습니다. 비공개 파라미터 파일은 버전 관리 외부에 보관하십시오. 파라미터 값은 데이터로 전달되며 실행 기록에는 `[provided]`로 표시됩니다. 그렇다고 해서 비밀 값을 의도적으로 출력하거나 복사하는 것이 안전해지는 것은 아닙니다.

모든 파이프라인 명령은 전역 `--json` 플래그 또는 `OMNITRON_OUTPUT=json`을 지원합니다. 성공한 요청은 stdout으로 `{ok: true, data: ...}` 객체 하나를 출력하고, 실패한 요청은 stderr로 `{ok: false, error: ...}`를 출력합니다. 실패, 취소 또는 중단된 실행에 대한 상태 요청도 해당 레코드를 반환하며 종료 코드 1을 반환합니다.

식별자나 실행 기록을 대체하지 않고 기존 자동화를 업데이트하려면 먼저 `omnitron --json pipeline list`에서 해당 정의와 `revision`을 검토한 다음 다음을 실행하십시오:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

업데이트는 데이터베이스 트랜잭션 내부에서 해당 리비전을 비교합니다. 다른 편집자가 정의를 변경한 경우 상대의 작업을 덮어쓰지 않고 저장이 실패합니다. Console은 편집기가 열릴 때 로드된 리비전을 전송하며, 충돌이 발생하면 작성 중인 초안을 유지합니다. 다시 저장하기 전에 현재 정의를 다시 열어 양쪽 편집 내용을 조정하십시오. 이름이 모호한 경우에는 ID를 사용하는 것이 좋습니다.

## 내구성 있는 요청 {#durable-requests}

**Omnitron 0.4.13부터 사용할 수 있습니다.**
이 명령을 사용하기 전에 컨트롤러와 클라이언트를 함께 업데이트하십시오.
새 클라이언트는 `prepareRun`과 `startRun`을 필요로 하며, 이전 데몬의 비멱등(non-idempotent)
실행 엔드포인트로 조용히 폴백하지 않습니다.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

저장된 요청을 승인하려면 `omnitron pipeline start`를 사용하십시오. 전달 전에 UUID를
생성하여 보관하십시오. 준비 단계에서는 정의 리비전 및 파라미터에 대한 비공개 키
커밋먼트(private keyed commitment)에 바인딩된 요청 하나를 `awaiting-review` 상태로
저장합니다. 이 단계에서는 명령을 실행하지 않으며 워커를 점유하지도 않습니다. 해당
레코드에서 `review.digest`를 읽고 정의를 검토한 뒤, 그 다이제스트와 동일한 파라미터로
같은 ID를 시작하십시오. 파라미터 값은 다시 제공해야 하며 승인 레코드에 복사되지 않습니다.
다른 관리자가 승인할 수도 있으며, 영수증은 `triggeredBy`와 `startedBy`를 구분합니다.

Console도 동일한 순서(**Run → Prepare request → Run automation**)를 사용합니다.
대화 상자를 닫아도 대기 중인 요청은 기록에 유지됩니다. **Review request**로 다시 열거나
작업을 시작하지 않고 취소할 수 있습니다. MCP는 동일한 `pipeline.prepare`,
`pipeline.start`, `pipeline.status` 작업을 노출합니다. 이는 여전히 관리 도구이며,
신뢰할 수 없는 에이전트를 위한 샌드박스가 아닙니다.

조건부 데이터베이스 업데이트는 요청을 단 한 번만 점유합니다. 응답이 유실되면 해당 ID를
조회하거나 동일한 다이제스트와 파라미터로 `start`를 다시 실행하십시오. 완료된 영수증은
데몬 재시작 후에도 복구할 수 있습니다. 다른 파이프라인, 리비전 또는 파라미터 집합으로
요청을 반복하면 거부됩니다. 정의가 편집되면 아직 시작되지 않은 검토는 무효화되므로
새 정의에 대해 새 요청을 준비하십시오.

등록된 릴리스 프로젝트에는 데몬의 8개 실행 한도 내에서 프로젝트당 2개 실행 제한이
적용됩니다. 범위가 지정되지 않은 셸 및 TypeScript 파이프라인은 별도의 2개 실행 예산을
공유합니다. 대기 중인 검토는 슬롯을 차지하지 않으므로 다른 프로젝트가 독립적으로 완료될 수
있습니다. 용량 제한으로 거부되면 원래 요청은 검토 대기 상태로 유지되며, 대체 명령을
생성하거나 무제한 작업을 조용히 큐에 넣지 않습니다.

## 중단된 그래프 이어서 실행하기 {#continue-an-interrupted-graph}

Omnitron은 승인된 정확한 정의를 비공개로 보존합니다. 편집 가능한 자동화를 변경하더라도
기존 실행은 변경되지 않습니다. 중단 이후에는 다음을 실행하십시오:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile`은 수신 측 증거를 검사하고, `omnitron pipeline resume`은 검토된 체크포인트에서 실행을 이어갑니다.
`recovery`는 `completed`, `pending`, `blocked` 단계를 나열합니다. 재개하기 전에 현재
`digest`를 확인하십시오. 확인된 단계는 다시 실행되지 않습니다. 영구 저장된 디스패치 기록이
없는 단계는 기존 Xec 그래프에서 계속 실행됩니다. 이미 시작되었으나 효과를 알 수 없는 셸,
TypeScript 및 컴파일된 엔트리 작업은 재개를 차단하며, 안전하지 않은 "강제 성공" 작업은
존재하지 않습니다. 조정(reconciliation)은 수신 측에서 읽기 전용으로 동작하며 로컬 증거만
업데이트합니다. 원래 파라미터를 제공하십시오. 저장된 비공개 커밋먼트는 다른 값을 거부합니다.
동일한 재개를 반복하면 기존 영수증을 반환하며, 오래된 체크포인트는 거부됩니다.

Console은 실행 세부 정보에서 **Inspect remote receipts**와 **Continue remaining steps**를
제공합니다. MCP는 동일한 검토 및 권한 검사를 적용하여 `pipeline.reconcile` 및
`pipeline.resume`을 사용합니다. 이는 단계 경계(step-boundary) 복구이지 JavaScript 스택이나
임의의 스크립트를 중간부터 재개하는 것이 아닙니다. 정의 이력은 임의의 작업 디렉터리를
동결하지 않습니다. 봉인된 릴리스 단계는 별도의 페이로드 검증을 유지합니다. 중복 제거는
종료된 기록이 삭제되면 종료됩니다.

## 원격 배포 조정하기 {#reconcile-a-remote-deployment}

배포 단계는 릴리스 검사, 잠금 및 노드 전송을 포함한 일반 ProjectService 스택
라이프사이클을 호출합니다. 이 단계를 저장하기 전에 일반 스택 워크플로우에서 릴리스
매니페스트 다이제스트와 보존 검토(preservation review)를 확보하십시오:

```json
{
  "name": "deploy-test",
  "kind": "deploy",
  "target": {
    "project": "sample",
    "stack": "test",
    "releaseId": "candidate",
    "manifestSha256": "<64-character-manifest-sha256>",
    "review": "<64-character-stack-preservation-review>"
  }
}
```

두 다이제스트 플레이스홀더를 모두 검토된 값으로 바꾸십시오. 대상은 원격 또는 클러스터
스택이어야 합니다. 셸, 환경 변수, 작업 디렉터리 및 재시도 재정의는 금지됩니다. 네이티브
배포가 해당 메커니즘을 소유하기 때문입니다. Advanced JSON 편집기나 `pipeline save`를
사용하십시오. 시각적 편집기는 대상을 그대로 보존합니다.

디스패치 전에 실행은 예상되는 노드/애플리케이션/아티팩트 집합을 영구 저장합니다.
응답이 유실된 후 조정 과정에서는 예상되는 모든 레플리카로부터 최신 **verified-launch**
영수증을 읽습니다. 이때 프로듀서 및 컨슈머 릴리스, 매니페스트, 아티팩트, 설치된 트리
증거 및 라이브 애플리케이션 상태를 확인합니다. 누락된 레플리카, 변경된 배치, 수정된
페이로드 및 연결할 수 없는 노드는 미확인 상태로 남습니다. 선택된 릴리스와 디스크의
파일만으로는 실행 중인 배포를 확인할 수 없습니다.

일치하는 관측 결과에는 `observed-target` 근거(basis)가 부여됩니다. 이는 원하는 릴리스가
현재 실행 중임을 의미하지만, 어떤 요청이 실행을 유발했는지 또는 임의의 비즈니스 효과가
성공했는지를 증명하지는 않습니다. 조정은 절대 재배포하지 않습니다. 모든 영수증이 일치하면
새 복구 다이제스트를 검토하고 의존 단계를 이어서 실행하십시오. 취소는 이후 단계를 중지하고
이미 디스패치된 네이티브 작업이 완료될 때까지 대기하며, 배포를 되돌리지는 않습니다.
컨트롤러 간 아웃박스 디스패치, 임의 커넥터 조정 및 정확히 한 번(exactly-once) 보장
비즈니스 효과는 범위에 포함되지 않습니다.

## 단계 및 대상 {#steps-and-targets}

| 필드 | 의미 |
| --- | --- |
| `name` | 고유 그래프 키, 영문자, 숫자, `_`, `.` 또는 `-` 1–80자 |
| `kind` | 기본값은 `shell`; TypeScript는 `xec`; 고정(pinned) 컴파일 엔트리는 `release`; 검토된 원격 스택은 `deploy`; 고정 빌드 워크플로우의 0단계는 `build-issuer`(이후 재시도 없는 의존 로컬 `xec` 단계가 이어짐) |
| `run` | 셸 소스 또는 TypeScript 스크립트; release/deploy 단계에서는 생략 |
| `target` | Release: project, stack, app, artifact 및 entry; deploy: project, stack, release ID, manifest 및 preservation review |
| `args` | release 단계 전용: 리터럴 인수 문자열 |
| `cwd` | 기존 작업 디렉터리; 모듈 임포트가 이를 기준으로 해석됨 |
| `nodeId` | 등록된 노드 ID; 생략하거나 `local`이면 로컬 머신 선택 |
| `dependsOn` | 먼저 완료되어야 하는 단계의 이름 목록 |
| `timeout` | 단계 제한 시간(밀리초); 기본값 5분, 최대 24시간 |
| `retries` | 추가 시도 횟수, 0–5; 반복 가능한 작업에만 사용 |
| `env` | 명시적 환경 변수 항목 |
| `condition` | `params.enabled` 또는 `params.stage == 'test'`와 같은 간단한 파라미터 표현식 |

Xec 스크립트는 `params`, 로컬 명령용 `$`, 선택된 대상용 `$target`을 전달받습니다. TypeScript는 로컬 자식 프로세스에서 실행되며, 원격 노드를 선택해도 해당 인터프리터가 노드로 이동하지는 않습니다. 원격 명령에는 `$target`을 사용하십시오. 서버는 노드 레지스트리와 볼트에서 SSH 자격 증명을 해석하며 신뢰할 수 있는 호스트 키를 요구합니다. 브라우저는 자격 증명을 절대 수신하지 않습니다.

셸 단계는 파라미터를 `OMNITRON_PARAMS` JSON으로 전달받습니다. `{{parameter}}` 소스 치환은 거부됩니다. 지원되지 않는 조건과 cron/웹훅 트리거는 조용히 무시되지 않고 거부됩니다. 이 릴리스는 수동 트리거를 지원합니다. Xec은 어떤 단계도 실행하기 전에 전체 의존성 그래프를 검증합니다.

Xec Ops 0.11.4가 포함된 Omnitron 0.3.5부터 SSH 셸 단계는 선언된 환경 변수와 `OMNITRON_PARAMS`를 전달받습니다. 로컬 콜백은 여전히 컨트롤러 환경을 읽을 수 있습니다. 자격 증명과 경로는 이를 소유한 노드에 구성하십시오.

## 고정된 릴리스 실행 {#execute-a-pinned-release}

작업이 설치된 애플리케이션 릴리스의 컴파일된 멤버를 실행해야 할 때는 `kind: 'release'`를 사용합니다. 정의는 프로듀서 아티팩트와 패키지 상대 경로 엔트리를 고정합니다. Omnitron은 선택된 설치본을 검증하고 기존 Xec 실행기를 통해 상주 실행 소유자의 Node를 사용합니다. 정의에는 물리적 설치 경로나 인터프리터 경로가 포함되지 않습니다.

등록된 컴파일 실행 엔트리에서 실행 중인 호출자는 공개 런타임 API를 통해 프로듀서 ID를 얻을 수 있습니다.

```ts
import { verifyInstalledRuntime } from '@omnitron-dev/omnitron/runtime';
import type { PipelineDef } from '@omnitron-dev/omnitron/dto/services';

const runtime = await verifyInstalledRuntime(new URL(import.meta.url));
if (runtime.state !== 'verified') throw Error(runtime.reason);
const definition: PipelineDef = {
  name: 'publish-results',
  steps: [{
    name: 'publish',
    kind: 'release',
    target: {
      project: 'sample', stack: 'tools', app: 'publisher',
      artifact: runtime.producer,
      entry: 'dist/publish.js',
    },
    cwd: '/srv/sample-output',
    args: ['--checked'],
    timeout: 180000,
    retries: 0,
  }],
};
```

`artifact`는 `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`, `projectCommit` 및 `frameworkCommit`을 기록합니다. 가져온 아티팩트는 원래 프로듀서를 유지하며, 실행은 선택된 컨슈머 릴리스를 별도로 기록합니다. 엔트리는 동일한 검증된 클로저에 속한 물리적 컴파일 JavaScript 멤버여야 합니다. 인수는 리터럴 배열 요소이며, 매개변수는 `OMNITRON_PARAMS` 내에 JSON으로 유지됩니다.

파이프라인을 수락하기 전에 일반 스택 수명 주기를 통해 릴리스를 준비하고 선택하세요. 수락 단계에서는 각 시도 전에 설치, 소스 ID, 선택된 릴리스, 선언, 환경 및 네이티브 소유자 바인딩을 다시 검사합니다. 누락된 아티팩트를 설치하거나 준비하지 않으며, 인프라를 프로비저닝하거나 릴리스 선택을 변경하거나 애플리케이션을 시작하지도 않습니다. 이 계약은 독립적으로 소유된 로컬 스택을 지원하며, 원격 릴리스 대상은 거부됩니다. 실행 중에는 수락된 소유자를 유지합니다. 대규모 클로저의 경우 반복적인 전체 검증에 비용이 많이 들 수 있습니다.

일반 파이프라인 저장/실행 명령이나 Console의 Advanced JSON 편집기를 사용하세요. 저장 시 대상과 인수가 유지됩니다. 소유자를 변경하면 논리적 정의, ID 또는 기록을 변경하지 않고도 검증된 물리적 설치가 바뀔 수 있으며, 다른 프로듀서를 선택하려면 검토를 거친 명시적 업데이트가 필요합니다. 실행 상세 정보에는 시도별 아티팩트, 설치 트리, 실행 파일, 대상, 네이티브 소유자 수명, 프로세스 ID 및 환경 지문(fingerprint)이 표시됩니다. 환경 변수 값은 해당 증적에 복사되지 않습니다.

릴리스 단계에서는 `PATH`, `NODE_OPTIONS` 또는 `NODE_PATH`를 설정할 수 없습니다. 검증된 애플리케이션이 리소스 전용 Node 옵션을 제공합니다. 상속되거나 선언된 `LD_*` 및 `DYLD_*` 로더 제어 설정은 거부되며, Linux 라이브러리 경로는 검증된 클로저에서만 파생됩니다. `cwd`는 절대 물리 디렉터리여야 하며, 애플리케이션 출력은 불변 설치 경로 외부에 저장해야 합니다.

## 검토 및 권한 {#review-and-authority}

모든 공개 파이프라인 메서드에는 `admin` 권한이 필요합니다. 호출 시 현재 계정 역할을 포함하여 사용자 세션을 재검증합니다. 민감한 변경 작업은 적용되기 전에 반드시 감사 의도(audit intent)를 기록해야 하며, 감사 기록에 실패하면 작업이 거부됩니다. 소유자 전용 Unix 소켓은 OS 수준에서 인가된 관리 인터페이스로 유지됩니다.

실행 검토 화면에는 소스, 대상 이름 및 ID, 작업 디렉터리, 종속성, 재시도, 조건 및 환경이 표시됩니다. 실행을 수락하기 전에 각 단계를 펼쳐 확인하세요.

정의에는 SHA-256 `revision`이 포함됩니다. Console은 검토 화면에 표시된 리비전을 제출하며, CLI는 수락 직전에 선택된 정의를 가져옵니다. 직접 RPC 및 MCP 호출자는 실행과 업데이트 모두에 `expectedRevision`을 제공해야 합니다. 소스, 대상, 환경 또는 기타 저장된 정의 필드가 변경된 경우 실행이 삽입되기 전에 수락이 실패합니다. 이는 낙관적 동시성 제어이며, 별도의 다중 승인자 워크플로가 아닙니다.

단계별 기록에는 수락된 정의의 다이제스트, 대상 ID, 행위자, 시도 횟수, 소요 시간, 결과 및 제한된 stdout/stderr가 저장됩니다. 새로운 수락 건은 단계 경계 복구를 위해 직렬화된 정의를 비공개로 보관합니다. 임의의 작업 디렉터리를 보관하거나 알 수 없는 외부 부수 효과를 해결하지는 않습니다.

## 기존 통합 업그레이드 {#upgrading-existing-integrations}

파이프라인 계약을 업그레이드할 때는 저장된 정의와 호출자를 함께 검토하세요.

- 단계 이름은 영문자, 숫자, 밑줄, 마침표 또는 하이픈으로 구성된 1–80자의 안정적인 식별자입니다. 단계 이름을 바꿀 때는 종속성 참조도 함께 업데이트하세요.
- 직접 RPC 호출자는 정의를 조회하고 해당 `revision`을 `expectedRevision`으로 제출합니다. 업데이트하기 전에 해당 응답에 `conditionalUpdates: true`가 포함되어 있는지 확인해야 합니다. 이전 버전의 데몬은 추가 요청 필드를 무시하므로 업데이트 사전 조건을 강제할 수 없습니다. 정기 실행 운영자는 검토된 리비전을 고정하고 충돌이 발생하면 운영자가 변경 사항을 검토할 때까지 디스패치를 중단해야 하며, 최신 정의를 자동으로 수락해서는 안 됩니다.
- 소스 보간을 데이터 매개변수로 대체하고 지원되지 않는 트리거 디스크립터를 제거하세요. 기존 외부 스케줄러는 수동 실행을 계속 디스패치할 수 있습니다.
- 새로운 릴리스 바인딩 통합은 `kind: 'release'`와 프로듀서 아티팩트 ID를 사용합니다. 물리적 실행 파일은 소유자가 확인합니다. 절대 경로나 생성된 `PATH` 값을 비교하는 기존 셸 정의에는 별도로 검토된 호출자와 명시적인 조건부 정의 업데이트가 필요하며, 이 프레임워크 계약이 이를 자동으로 재작성하지는 않습니다.

정기 디스패치를 활성화하기 전에 업데이트된 정의를 검증하세요. 정의를 다시 등록하는 작업은 배포 또는 게시 단계를 실행하는 작업과 별개입니다.

고정된 정기 애플리케이션이라도 셸 단계에서 실행되는 프로그램까지 자동으로 고정하지는 않습니다. 단발성 엔트리 포인트는 애플리케이션과 함께 패키징하고 해당 컴파일된 멤버에 릴리스 대상을 사용하세요. 가변 데이터 디렉터리는 별도로 분리해 두세요. 디스패처는 검토된 대상, 인수, 환경 및 리비전을 필수로 요구해야 합니다. 다른 프로듀서로 전환하려면 명시적인 조건부 정의 업데이트가 필요하며, 프로덕션 실행 중에 변경된 파이프라인을 조용히 수락하거나 개발 체크아웃에서 헬퍼를 컴파일해서는 안 됩니다.

## 진행 상황 및 실패 처리 {#progress-and-failure}

Console에는 개별 단계 상태, 경과 시간, 시도 횟수, 종료 코드 및 출력이 표시됩니다. 상세 정보를 보려면 실행 항목을 여세요. 기록 테이블은 모든 실행의 출력을 다운로드하지 않고 요약 정보만 가져옵니다. 새로고침에 실패하면 오래된(stale) 데이터로 표시됩니다. 좁은 창에서는 상세 보기가 전체 뷰포트를 사용하며, 긴 코드나 출력은 스크롤 영역 내부에 유지됩니다.

`omnitron pipeline cancel <run-id>`는 먼저 `cancelling`을 기록하고, 활성 작업에 신호를 보낸 뒤, `{ success, status?, unconfirmed? }`를 반환하기 전에 실행기 종료를 기다립니다. 취소는 원격 쓰기 작업을 되돌리거나 분리된 원격 프로세스가 중지되었음을 증명하지 않으며, 취소 이후에는 종속 단계가 시작되지 않습니다. 취소 RPC 응답이 손실되거나 실패하면 CLI와 Console은 자동으로 재시도하지 않고 `getRunStatus`를 통해 원래 실행을 읽어 상태를 조정합니다(`pipeline cancel`은 `{ runId, outcome: 'unconfirmed', observedStatus }`를 출력하고 종료 코드 `1`로 종료합니다). `pipeline status`와 Console의 실행 기록/상세 화면은 `cancelling`, `cancelled` 및 `interrupted` 상태의 실행에 대해 원격 작업을 확인하도록 운영자에게 경고합니다. 데몬이 재시작되면 완료되지 않은 실행은 `interrupted`로 표시되며 작업을 자동으로 다시 실행하지 않습니다. 중단된 실행을 재시도하기 전에 외부 부수 효과를 점검하세요.

각 원격 단계는 디스패치 전에 `remoteOutcome: 'unconfirmed'`를 지속 저장하고, 불확실성이나 실패 시 재시도를 중단하며, 확인된 종료(`exitCode >= 0`, `xec`의 경우 `exitCode === 0`, 중단되지 않고 시그널로 종료되지 않음) 시에만 `remoteOutcome: 'completed'`로 전환됩니다. `pipeline status`는 단계별로 `· remote command <unconfirmed|completed>`를 출력합니다. `remoteOutcome === 'unconfirmed'`인 단계를 하나라도 포함하는 실행은 발행자 빌드에서 `interrupted` 상태를 강제하고, 단계 계속 실행 및 복구(`completedStep`/`recoverableStep`)를 차단하며, CLI, Console(배포 활동의 `Unconfirmed`), `preparationFromRun` 및 `deploymentConfirmed` 전반에서 `releaseBuild` 및 배포 확인 영수증을 보류합니다.

릴리스 시도는 `prepared`, `started`, `completed` 또는 `unconfirmed` 실행 증적을 유지합니다. 실행이 시작되었으나 바인딩 또는 지속적인 완료를 확인할 수 없는 경우, 해당 시도는 `unconfirmed`가 되며 자동 재시도가 거부됩니다. 복구 프로세스는 완료된 시도는 보존하면서 완료되지 않은 `prepared`/`started` 시도를 `unconfirmed`로 표시합니다. 생성 확인(spawn acknowledgement)이 누락되었다고 해서 부수 효과가 전혀 발생하지 않았음을 증명하는 것은 아닙니다. 명시적으로 다시 실행하기 전에 효과를 점검하세요. 소유자 증명은 관찰 결과일 뿐이며, 운영 체제 프로세스 임대나 정확히 한 번(exactly-once) 실행에 대한 보장이 아닙니다.

로컬 프로세스 그룹과 Xec SSH 채널은 취소에 참여합니다. 원격 프로세스를 의도적으로 분리하는 명령은 SSH 채널이 닫힌 후에도 계속 실행될 수 있으므로, 채널 종료가 모든 원격 부수 효과의 중단을 증명하지는 않습니다. 장기 실행 서비스에는 관리형 Omnitron 작업이나 명시적으로 되돌릴 수 있는 플레이북을 사용하세요.

## SSH 소유권 및 불확실한 부수 효과 {#ssh-ownership-and-uncertain-effects}

Omnitron은 인가, 신뢰할 수 있는 노드 ID, 지속적인 작업 상태, 감사 및 화면 표시를 담당합니다. Xec는 SSH 인증, 호스트 검증, 연결 재사용, 채널, SFTP, 포워딩 및 취소를 담당합니다. 애플리케이션은 전송 라이브러리를 직접 가져오거나 병렬 연결 풀을 추가하는 대신 Xec API와 공개 타입을 사용해야 합니다.

Xec 0.12는 `outcome-unknown`을 알려진 명령 실패와 구분합니다. 디스패치 후 응답을 잃어버렸다고 해서 작업이 실행되었는지 여부를 단정할 수 없기 때문입니다. 실행 경계는 자동 재실행을 거부하고 `recoverable: false`를 노출합니다. 명시적으로 재시도하기 전에 원격 부수 효과를 점검하거나 작업 영수증을 대조하세요. SFTP 중단은 대상 경로에 불완전한 파일을 남길 수 있으며, 업로드/다운로드 헬퍼는 원자적 배포 트랜잭션이 아닙니다. Omnitron의 지속 작업 모델은 CLI와 Console 모두에서 이러한 구분을 유지해야 합니다.

[릴리스 체크리스트](./release-readiness.md)는 검증된 소스 후보와 설치된 플릿 동작을 구분합니다. 종속성 게시와 조정된 활성화는 별도 단계로 유지됩니다. 기존 애플리케이션에는 직접적인 SSH 전송 종속성이 필요하지 않습니다.

## 리소스 제한 {#resource-bounds}

| 리소스 | 제한 |
| --- | --- |
| 정의당 단계 수 | 32 |
| 데몬당 활성 실행 수 | 8 |
| 실행당 동시 단계 수 | 4 |
| 단계당 소스 크기 | 128 KiB |
| 매개변수 | 스칼라 JSON 값 64개, 총 16 KiB |
| 보관되는 stdout/stderr | 스트림 및 단계당 32 KiB |
| 기록 요청 | 최대 200개 요약 |

출력 영속화는 무제한 데이터베이스 쓰기를 시작하는 대신 스로틀링 및 대기를 통해 배압(backpressure)을 적용합니다. Xec의 SSH 스트림은 쓰기 가능 배압을 준수하여 두 번째 무제한 캡처가 발생하지 않도록 합니다. 기록에는 잘림 여부가 명시적으로 보고됩니다. 알려진 매개변수/자격 증명 값과 개인 키 블록은 마스킹 처리되지만, 마스킹은 최선 노력(best effort) 방식이므로 시크릿 격리를 대체하지는 않습니다.

데몬은 기존 Titan 메트릭 경로를 통해 레이블이 제한된 실행 카운터와 소요 시간 히스토그램을 노출합니다. 코드, 사용자 매개변수 및 실행 ID는 메트릭 레이블로 사용되지 않습니다. 신호 조회 방법은 [관측성](./observability.md)을, 유효 권한에 대해서는 [Console 접근](./access.md)을 참조하세요.
