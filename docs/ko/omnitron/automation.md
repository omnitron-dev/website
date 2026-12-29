---
id: "ko/omnitron/automation"
slug: "/ko/docs/omnitron/automation"
title: "Xec 자동화"
description: "Console과 CLI를 통해 경계가 지정된 Xec 파이프라인을 작성, 검토, 실행 및 검사합니다."
locale: "ko"
canonicalId: "omnitron/automation"
canonicalSha256: "78ded28e7c82ea8e"
---

# Xec 자동화 {#xec-automation}

Console에서 **Pipelines**를 사용하여 자동화를 생성하고, 소스와 대상을 검토하며, 매개변수와 함께 실행하고, 각 단계를 검사할 수 있습니다. 정의(definition)는 데몬에 속합니다. 0.4.13부터는 프로젝트나 스택을 선택하면 해당 프로젝트 또는 스택을 릴리스나 배포 단계의 대상으로 삼는 정의가 표시됩니다. 실행(run)은 승인(admission) 시점에 캡처된 대상을 사용합니다. Omnitron 워크스페이스에는 셸 전용 정의와 기록된 대상이 없는 이전 실행 기록도 포함됩니다. 백엔드는 모든 작업에서 운영자 권한을 확인합니다. CLI도 동일한 `OmnitronPipelines` 서비스를 호출합니다. Omnitron은 권한, 영구 실행 상태 및 프레젠테이션을 담당하며, `@xec-sh/ops`는 실행 그래프, 재시도 및 취소를 담당하고, `@xec-sh/core`는 로컬 및 SSH 프로세스 실행을 담당합니다.

이 실행기(executor)는 신뢰할 수 있는 관리자용입니다. 별도의 자식 프로세스를 사용하면 스크립트가 데몬의 JavaScript 이벤트 루프를 차단하는 것은 방지할 수 있지만, 파일 시스템, 네트워크 또는 운영체제 권한을 샌드박싱하지는 **않습니다**. 신뢰할 수 없는 에이전트에게 로컬 데몬 소켓이나 이 실행기를 제공하지 마세요. [에이전트 통합 설계](./agents.md)를 참조하세요.

Omnitron 0.4.15에서는 Console 의존성 편집기를 사용하여 키보드로 파이프라인 단계를 연결하고 선행 단계를 검토할 수 있습니다. 이 편집기는 CLI가 읽는 것과 동일한 `dependsOn` 간선을 저장하며, 서버는 저장 전에 그래프를 검증합니다. 추가 워크플로 작업 및 내구성 대기(durable waits)에 대한 승인 기준은 [워크플로 런타임 계약](./workflow-runtime.md)에 있습니다.

디스크 공간 이벤트, 임계값, 로컬 알림 및 Studio 멤버에게 작업 전달을 설정하려면 **Flows**를 여세요. 플로우는 검토를 요청하거나 이미 승인된 릴리스 전용 파이프라인을 시작할 수 있습니다. [이벤트 플로우](./flows.md)

## 첫 번째 자동화 {#first-automation}

작업 디렉터리를 기존 프로젝트 디렉터리로 바꾼 뒤 다음 내용을 `inspect.json`으로 저장하세요:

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

백업 검증 및 마이그레이션 복구 적격성 검사를 위한 추가 특수 파이프라인 명령에는 `omnitron pipeline physical-restore <verifyRunId> <project> <stack>` 및 `omnitron pipeline qualify-recovery <verifier> <input>`이 포함됩니다.

`parameters.json`에는 예를 들어 `{"label":"candidate"}`와 같은 JSON 객체가 들어 있습니다. 비공개 매개변수 파일은 버전 관리 대상에서 제외하세요. 매개변수 값은 데이터로 전달되며 실행 기록에는 `[provided]`로 표시됩니다. 그렇다고 해서 비밀 값을 의도적으로 출력하거나 복사하는 것이 안전해지는 것은 아닙니다.

모든 파이프라인 명령은 전역 `--json` 플래그 또는 `OMNITRON_OUTPUT=json`을 지원합니다. 요청이 성공하면 stdout으로 하나의 `{ok: true, data: ...}` 객체를 출력하고, 요청이 실패하면 stderr로 `{ok: false, error: ...}`를 출력합니다. 실패, 취소 또는 중단된 실행에 대한 상태 요청은 종료 코드 1과 함께 해당 레코드를 여전히 반환합니다.

식별자나 실행 기록을 대체하지 않고 기존 자동화를 업데이트하려면 먼저 `omnitron --json pipeline list`에서 해당 정의와 `revision`을 검토한 다음 아래 명령을 실행하세요:

```bash
omnitron pipeline save inspect.json --id <pipeline-id> --expected-revision <reviewed-sha256>
```

업데이트는 데이터베이스 트랜잭션 내부에서 해당 리비전을 비교합니다. 다른 편집자가 정의를 변경한 경우 상대방의 작업을 덮어쓰지 않고 저장이 실패합니다. Console은 편집기를 열 때 불러온 리비전을 전송하며 충돌 시 초안을 유지합니다. 다시 저장하기 전에 현재 정의를 다시 열고 두 편집 내용을 조정하세요. 이름이 모호할 때는 ID를 사용하는 것이 좋습니다.

## 내구성 요청 {#durable-requests}

**Omnitron 0.4.13부터 사용할 수 있습니다.**
이 명령들을 사용하기 전에 컨트롤러와 클라이언트를 함께 업데이트하세요. 새 클라이언트는 `prepareRun` 및 `startRun`을 필요로 하며, 이전 데몬의 비멱등적(non-idempotent) 실행 엔드포인트로 조용히 폴백하지 않습니다.

```bash
omnitron pipeline run <pipeline-id> --prepare --run-id <uuid-v4> --params-file parameters.json --json
omnitron pipeline start <run-id> --expected-digest <review-digest> --params-file parameters.json
omnitron pipeline status <run-id> --json
```

저장된 요청을 승인하려면 `omnitron pipeline start`를 사용하세요. 디스패치 전에 UUID를 생성하고 보관해야 합니다. 준비(preparation) 단계에서는 정의 리비전과 매개변수에 대한 비공개 키 약정(private keyed commitment)에 바인딩된 하나의 요청을 `awaiting-review` 상태로 저장합니다. 이 단계에서는 어떤 명령도 실행하지 않으며 워커도 점유하지 않습니다. 해당 레코드에서 `review.digest`를 읽고 정의를 검토한 다음, 동일한 다이제스트와 동일한 매개변수로 같은 ID를 시작하세요. 매개변수 값은 다시 제공해야 하며, 승인 레코드로 복사되지 않습니다. 다른 관리자가 이를 승인할 수도 있으며, 영수증(receipt)에는 `triggeredBy`와 `startedBy`가 구분되어 기록됩니다.

Console도 동일한 순서를 사용합니다: **Run → Prepare request → Run automation**. 대화 상자를 닫으면 보류 중인 요청이 기록에 유지됩니다. **Review request**로 다시 열거나 작업을 시작하지 않고 취소할 수 있습니다. MCP도 동일한 `pipeline.prepare`, `pipeline.start` 및 `pipeline.status` 작업을 노출합니다. 이것들은 여전히 관리 도구이며, 신뢰할 수 없는 에이전트용 샌드박스가 아닙니다.

조건부 데이터베이스 업데이트는 요청을 한 번만 점유합니다. 응답이 손실된 경우 해당 ID를 조회하거나 동일한 다이제스트 및 매개변수로 `start`를 반복하세요. 완료된 영수증은 데몬 재시작 후에도 복구할 수 있습니다. 다른 파이프라인, 리비전 또는 매개변수 집합으로 요청을 반복하면 거부됩니다. 정의가 편집되면 아직 시작되지 않은 검토가 무효화되므로 새 정의에 대해 새 요청을 준비해야 합니다.

등록된 릴리스 프로젝트는 데몬의 8개 실행 제한 내에서 2개 실행 제한을 가집니다. 범위가 지정되지 않은 셸 및 TypeScript 파이프라인은 별도의 2개 실행 예산을 공유합니다. 대기 중인 검토는 슬롯을 점유하지 않으므로 다른 프로젝트가 독립적으로 완료될 수 있습니다. 용량 제한으로 거부되면 원래 요청은 검토 대기 상태로 유지되며, 대체 명령을 생성하거나 제한 없는 작업을 조용히 큐에 넣지 않습니다.

## 중단된 그래프 이어서 실행하기 {#continue-an-interrupted-graph}

Omnitron은 승인된 정확한 정의를 비공개로 보관합니다. 편집 가능한 자동화를 변경해도 기존 실행은 변경되지 않습니다. 중단이 발생한 후에는 다음과 같이 진행합니다:

```bash
omnitron pipeline status <run-id> --json
omnitron pipeline reconcile <run-id> --json
omnitron pipeline resume <run-id> --expected-digest <recovery-digest> --params-file parameters.json
```

`omnitron pipeline reconcile`은 수신자(receiver) 측 증거를 검사하고, `omnitron pipeline resume`은 검토된 체크포인트를 이어서 실행합니다. `recovery`는 `completed`, `pending` 및 `blocked` 단계를 나열합니다. 재개하기 전에 현재 `digest`를 읽으세요. 확정된 단계는 다시 실행되지 않습니다. 영구 저장된 디스패치 레코드가 없는 단계는 기존 Xec 그래프에서 계속 실행됩니다. 효과를 알 수 없는 상태로 시작된 셸, TypeScript 및 컴파일된 엔트리(compiled-entry) 작업은 연속 실행을 차단하며, 안전하지 않은 "강제 성공" 작업은 제공되지 않습니다. 조정(reconciliation)은 수신자 측에서 읽기 전용으로 동작하며 로컬 증거만 업데이트합니다. 원래 매개변수를 제공해야 하며, 저장된 비공개 약정이 다른 값을 거부합니다. 동일한 재개 요청을 반복하면 기존 영수증이 반환됩니다. 오래된 체크포인트는 거부됩니다.

Console은 실행 세부 정보에서 **Inspect remote receipts**와 **Continue remaining steps**를 제공합니다. MCP는 동일한 검토 및 권한 확인과 함께 `pipeline.reconcile` 및 `pipeline.resume`을 사용합니다. 이는 단계 경계(step-boundary) 복구이며, JavaScript 스택이나 임의의 스크립트 중간 지점부터 재개하는 것이 아닙니다. 정의 기록이 임의의 작업 디렉터리를 동결하지는 않습니다. 봉인된(sealed) 릴리스 단계는 별도의 페이로드 검증을 유지합니다. 종료 기록이 삭제되면 중복 제거가 종료됩니다.

## 원격 배포 조정 {#reconcile-a-remote-deployment}

배포 단계는 릴리스 확인, 잠금 및 노드 전송을 포함한 일반적인 ProjectService 스택 수명 주기를 호출합니다. 이 단계를 저장하기 전에 일반 스택 워크플로에서 릴리스 매니페스트 다이제스트와 보존 검토(preservation review)를 확보하세요:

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

두 다이제스트 자리 표시자를 검토된 값으로 바꾸세요. 대상은 원격 또는 클러스터 스택이어야 합니다. 셸, 환경 변수, 작업 디렉터리 및 재시도 재정의는 허용되지 않습니다. 네이티브 배포가 해당 메커니즘을 소유하기 때문입니다. Advanced JSON 편집기나 `pipeline save`를 사용하세요. 시각적 편집기는 대상을 보존합니다.

디스패치 전에 실행은 예상되는 노드/애플리케이션/아티팩트 집합을 영구 저장합니다. 응답이 손실된 후, 조정 단계에서는 모든 예상 복제본으로부터 최신 **verified-launch** 영수증을 읽습니다. 여기에는 프로듀서 및 컨슈머 릴리스, 매니페스트, 아티팩트, 설치된 트리 증거 및 라이브 애플리케이션 상태가 포함됩니다. 누락된 복제본, 변경된 배치, 수정된 페이로드 및 연결할 수 없는 노드는 미확인 상태로 남습니다. 디스크에 있는 선택된 릴리스와 파일만으로는 실행 중인 배포를 확인할 수 없습니다.

일치하는 관찰 결과에는 `observed-target` 기준(basis)이 부여됩니다. 이는 원하는 릴리스가 현재 실행 중임을 의미하지만, 어떤 요청이 실행을 유발했는지 또는 임의의 비즈니스 효과가 성공했는지는 증명하지 않습니다. 조정은 절대 재배포하지 않습니다. 모든 영수증이 일치하면 새 복구 다이제스트를 검토하고 종속 단계를 계속 진행하세요. 취소는 이후 단계를 중지하고 이미 디스패치된 네이티브 작업이 정착할 때까지 기다리며, 배포를 되돌리지는 않습니다. 교차 컨트롤러 아웃박스 디스패치, 임의 커넥터 조정 및 정확히 한 번(exactly-once) 보장되는 비즈니스 효과는 범위 밖입니다.

## 단계 및 대상 {#steps-and-targets}

| 필드 | 의미 |
| --- | --- |
| `name` | 고유한 그래프 키, 1–80자의 영문자, 숫자, `_`, `.` 또는 `-` |
| `kind` | 기본값은 `shell`; TypeScript의 경우 `xec`; 고정된(pinned) 컴파일된 엔트리의 경우 `release`; 검토된 원격 스택의 경우 `deploy`; 고정된 빌드 워크플로의 0단계인 경우 `build-issuer` (이후 재시도 없는 종속 로컬 `xec` 단계가 뒤따름) |
| `run` | 셸 소스 또는 TypeScript 스크립트; release/deploy 단계에서는 생략 |
| `target` | Release: project, stack, app, artifact 및 entry; deploy: project, stack, release ID, manifest 및 preservation review |
| `args` | Release 단계 전용: 리터럴 인수 문자열 |
| `cwd` | 기존 작업 디렉터리; 모듈 임포트는 이 디렉터리를 기준으로 해석됨 |
| `nodeId` | 등록된 노드 ID; 생략하거나 `local`을 지정하면 로컬 머신 선택 |
| `dependsOn` | 먼저 완료되어야 하는 단계 이름 목록 |
| `timeout` | 밀리초 단위의 단계 제한 시간; 기본값 5분, 최대 24시간 |
| `retries` | 추가 시도 횟수, 0–5; 반복 가능한 작업에만 사용 |
| `env` | 명시적 환경 변수 항목 |
| `condition` | `params.enabled` 또는 `params.stage == 'test'`와 같은 간단한 매개변수 표현식 |

Xec 스크립트는 `params`, 로컬 명령용 `$`, 그리고 선택된 대상용 `$target`을 받습니다. TypeScript는 로컬 자식 프로세스에서 실행되며, 원격 노드를 선택해도 해당 인터프리터가 노드로 이동하지는 않습니다. 원격 명령에는 `$target`을 사용하세요. 서버는 노드 레지스트리와 볼트에서 SSH 자격 증명을 해석하며 신뢰할 수 있는 호스트 키를 요구합니다. 브라우저는 절대 자격 증명을 받지 않습니다.

셸 단계는 매개변수를 `OMNITRON_PARAMS` JSON으로 받습니다. `{{parameter}}` 소스 치환은 거부됩니다. 지원되지 않는 조건 및 cron/웹훅 트리거는 조용히 무시되지 않고 거부됩니다. 이 릴리스는 수동 트리거만 지원합니다. Xec은 어떤 단계도 실행되기 전에 전체 의존성 그래프를 검증합니다.

Xec Ops 0.11.4가 포함된 Omnitron 0.3.5부터 SSH 셸 단계는 선언된 환경 변수와 `OMNITRON_PARAMS`를 받습니다. 로컬 콜백은 여전히 컨트롤러 환경을 읽을 수 있습니다. 자격 증명과 경로는 해당 항목을 소유한 노드에 구성하세요.

## 고정된 릴리스 실행 {#execute-a-pinned-release}

작업에서 설치된 애플리케이션 릴리스의 컴파일된 멤버를 실행해야 할 때는 `kind: 'release'`를 사용합니다. 정의(definition)는 프로듀서 아티팩트와 패키지 상대 경로 엔트리를 고정합니다. Omnitron은 선택된 설치를 검증하고 기존 Xec 실행기를 통해 상주 실행 오너의 Node를 사용합니다. 정의에는 물리적 설치 경로나 인터프리터 경로가 포함되지 않습니다.

등록된 컴파일 실행 엔트리에서 실행되는 호출자는 공개 런타임 API를 통해 프로듀서 ID를 조회할 수 있습니다.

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

`artifact`는 `releaseId`, `manifestSha256`, `artifactSha256`, `producerApp`, `projectCommit`, `frameworkCommit`을 기록합니다. 가져온 아티팩트는 기존 프로듀서를 유지하며, 실행(run)은 선택된 컨슈머 릴리스를 별도로 기록합니다. 엔트리는 동일한 검증된 클로저(closure)에 속한 물리적인 컴파일 JavaScript 멤버여야 합니다. 인수는 리터럴 배열 요소이며, 매개변수는 `OMNITRON_PARAMS` 내의 JSON으로 유지됩니다.

파이프라인을 수락(admission)하기 전에 일반 스택 수명 주기를 통해 릴리스를 준비하고 선택하세요. 수락 단계에서는 각 시도 전에 설치, 소스 ID, 선택된 릴리스, 선언, 환경 및 네이티브 오너 바인딩을 다시 확인합니다. 누락된 아티팩트를 설치하거나 준비하지 않으며, 인프라를 프로비저닝하거나 릴리스 선택을 변경하거나 애플리케이션을 시작하지도 않습니다. 이 계약은 독립적으로 소유된 로컬 스택을 지원하며, 원격 릴리스 대상은 거부됩니다. 실행 중에는 수락된 오너가 유지됩니다. 큰 클로저의 경우 전체 검증을 반복하면 비용이 많이 들 수 있습니다.

일반 파이프라인 저장/실행 명령이나 Console의 고급 JSON 편집기를 사용하세요. 저장 시 대상과 인수가 유지됩니다. 오너를 변경하면 논리적 정의, ID 또는 이력을 변경하지 않고도 검증된 물리적 설치가 바뀔 수 있으며, 다른 프로듀서를 선택하려면 검토를 거친 명시적 업데이트가 필요합니다. 실행 세부 정보에는 시도별 아티팩트, 설치된 트리, 실행 파일, 대상, 네이티브 오너 수명, 프로세스 ID 및 환경 지문(fingerprint)이 표시됩니다. 환경 변수 값은 해당 증적에 복사되지 않습니다.

릴리스 단계에서는 `PATH`, `NODE_OPTIONS` 또는 `NODE_PATH`를 설정할 수 없습니다. 검증된 애플리케이션이 리소스 전용 Node 옵션을 제공합니다. 상속되거나 선언된 `LD_*` 및 `DYLD_*` 로더 제어 변수는 거부되며, Linux 라이브러리 경로는 검증된 클로저에서만 파생됩니다. `cwd`는 절대 경로의 물리적 디렉터리여야 하며, 애플리케이션 출력은 불변(immutable) 설치 경로 외부에 저장되어야 합니다.

## 검토 및 권한 {#review-and-authority}

모든 공개 파이프라인 메서드에는 `admin` 권한이 필요합니다. 호출 시 현재 계정 역할을 포함해 사용자 세션을 다시 검증합니다. 민감한 변경 작업은 효력이 발생하기 전에 감사 의도(audit intent)를 기록해야 하며, 감사 기록 쓰기에 실패하면 작업이 거부됩니다. 오너 전용 Unix 소켓은 계속해서 OS 인가 기반의 관리 인터페이스로 유지됩니다.

실행 검토 화면에는 소스, 대상 이름 및 ID, 작업 디렉터리, 의존성, 재시도 횟수, 조건 및 환경이 표시됩니다. 수락하기 전에 각 단계를 펼쳐 확인하세요.

정의에는 SHA-256 `revision`이 포함됩니다. Console은 검토 화면에 표시된 리비전을 제출하며, CLI는 수락 직전에 선택된 정의를 가져옵니다. 직접 RPC 및 MCP 호출자는 실행과 업데이트 모두에 `expectedRevision`을 제공해야 합니다. 소스, 대상, 환경 또는 기타 저장된 정의 필드가 변경된 경우 실행을 삽입하기 전에 수락이 실패합니다. 이는 별도의 다중 승인자 워크플로가 아니라 낙관적 동시성 제어(optimistic concurrency control)입니다.

단계별 이력에는 수락된 정의의 다이제스트, 대상 ID, 행위자, 시도 횟수, 타이밍, 결과 및 제한된 stdout/stderr가 기록됩니다. 새로운 수락 건은 단계 경계 복구(step-boundary recovery)를 위해 직렬화된 정의를 내부적으로 보존합니다. 임의의 작업 디렉터리를 보관하거나 알 수 없는 외부 부수 효과를 해결하지는 않습니다.

## 기존 통합 업그레이드 {#upgrading-existing-integrations}

파이프라인 계약을 업그레이드할 때는 저장된 정의와 호출자를 검토하세요.

- 단계 이름은 영문자, 숫자, 밑줄(`_`), 마침표(`.`) 또는 하이픈(`-`)으로 이루어진 1–80자의 안정적인 식별자입니다. 단계 이름을 바꿀 때는 의존성 참조도 함께 업데이트하세요.
- 직접 RPC 호출자는 정의를 가져와 해당 `revision`을 `expectedRevision`으로 제출합니다. 업데이트하기 전에 응답에 `conditionalUpdates: true`가 포함되어 있는지 확인해야 합니다. 이전 버전의 데몬은 추가 요청 필드를 무시하므로 업데이트 사전 조건을 강제할 수 없습니다. 반복 실행 운영자는 검토된 리비전을 고정하고, 충돌 발생 시 변경 사항을 검토할 때까지 디스패치를 중단해야 하며, 더 새로운 정의를 자동으로 수락해서는 안 됩니다.
- 소스 보간을 데이터 매개변수로 교체하고 지원되지 않는 트리거 디스크립터를 제거하세요. 기존 외부 스케줄러는 수동 실행을 계속 디스패치할 수 있습니다.
- 새로운 릴리스 바인딩 통합은 `kind: 'release'`와 프로듀서 아티팩트 ID를 사용하며, 오너가 물리적 실행 파일을 확인(resolve)합니다. 절대 경로나 생성된 `PATH` 값을 비교하는 기존 셸 정의는 별도로 검토된 호출자와 명시적인 조건부 정의 업데이트가 필요합니다. 이 프레임워크 계약은 이를 자동으로 재작성하지 않습니다.

반복 디스패치를 활성화하기 전에 업데이트된 정의를 검증하세요. 정의를 다시 등록하는 작업은 배포 또는 게시 단계를 실행하는 것과 분리되어 있습니다.

고정된 반복 실행 애플리케이션이 셸 단계에서 시작되는 프로그램까지 자동으로 고정하지는 않습니다. 일회성(one-shot) 엔트리 포인트는 애플리케이션과 함께 패키징하고, 이러한 컴파일된 멤버에는 릴리스 대상을 사용하세요. 가변 데이터 디렉터리는 분리해 두어야 합니다. 디스패처는 검토된 대상, 인수, 환경 및 리비전을 필수로 요구해야 합니다. 다른 프로듀서로 이동하려면 명시적인 조건부 정의 업데이트가 필요하며, 프로덕션 실행 중에 변경된 파이프라인을 조용히 수락하거나 개발 체크아웃에서 헬퍼를 컴파일해서는 안 됩니다.

## 진행 상황 및 실패 처리 {#progress-and-failure}

Console에는 개별 단계 상태, 경과 시간, 시도 횟수, 종료 코드 및 출력이 표시됩니다. 세부 정보를 보려면 실행 항목을 여세요. 이력 테이블은 모든 실행의 출력을 다운로드하지 않고 요약 정보만 가져옵니다. 새로 고침에 실패하면 오래된 데이터(stale data)로 표시됩니다. 좁은 창에서는 세부 정보가 전체 뷰포트를 사용하며, 긴 코드나 출력은 스크롤 영역 내부에 유지됩니다.

`omnitron pipeline cancel <run-id>`는 먼저 `cancelling` 상태를 기록하고, 활성 작업에 중단 시그널을 보낸 뒤, 종료 상태를 반환하기 전에 실행기 종료를 기다립니다. 취소 후에는 후속 의존 단계가 시작되지 않습니다. 데몬이 재시작되면 완료되지 않은 실행은 `interrupted`로 표시되며, 작업을 자동으로 재실행하지 않습니다. 중단된 실행을 재시도하기 전에 외부 부수 효과를 먼저 점검하세요.

릴리스 시도는 `prepared`, `started`, `completed` 또는 `unconfirmed` 실행 증적을 유지합니다. 실행이 시작되었으나 바인딩 또는 지속적인 완료 여부를 확인할 수 없는 경우 해당 시도는 `unconfirmed` 상태가 되며 자동 재시도가 거부됩니다. 복구 과정에서는 완료된 시도를 보존하면서 미완료된 prepared/started 시도를 unconfirmed로 표시합니다. 프로세스 생성(spawn) 확인 응답이 누락되었다고 해서 아무런 효과도 발생하지 않았다는 뜻은 아닙니다. 명시적으로 다시 실행하기 전에 효과를 점검하세요. 오너 증명은 관측 결과일 뿐, 운영체제 프로세스 임대(lease)나 정확히 한 번(exactly-once) 실행을 보장하는 약속이 아닙니다.

로컬 프로세스 그룹과 Xec SSH 채널은 취소 처리에 참여합니다. 원격 프로세스를 의도적으로 분리(detach)하는 명령은 SSH 채널보다 오래 살아남을 수 있으므로, 채널 종료가 모든 원격 부수 효과가 중단되었다는 증거는 아닙니다. 장기 실행 서비스에는 관리되는 Omnitron 작업이나 명시적으로 되돌릴 수 있는 플레이북을 사용하세요.

## SSH 소유권 및 불확실한 효과 {#ssh-ownership-and-uncertain-effects}

Omnitron은 인가, 신뢰할 수 있는 노드 ID, 지속적인 작업 상태, 감사 및 프레젠테이션을 담당합니다. Xec는 SSH 인증, 호스트 검증, 연결 재사용, 채널, SFTP, 포워딩 및 취소를 담당합니다. 애플리케이션은 전송 라이브러리를 직접 임포트하거나 별도의 병렬 연결 풀을 추가하는 대신 Xec API와 공개 타입을 사용해야 합니다.

Xec 0.12는 `outcome-unknown`을 알려진 명령 실패와 구분합니다. 디스패치 후 응답을 유실했다고 해서 작업이 실행되었는지 여부가 증명되지는 않습니다. 실행 경계는 자동 재실행을 거부하고 `recoverable: false`를 노출합니다. 명시적으로 재시도하기 전에 원격 효과를 점검하거나 작업 영수증을 대조하세요. SFTP가 중단되면 대상 경로에 부분 파일이 남을 수 있으며, 업로드/다운로드 헬퍼는 원자적 배포 트랜잭션이 아닙니다. Omnitron의 지속적 작업 모델은 CLI와 Console 모두에서 이러한 구분을 유지해야 합니다.

[릴리스 체크리스트](./release-readiness.md)에서는 이 검증된 소스 후보와 설치된 플릿(fleet)의 동작을 구분합니다. 의존성 게시와 조정된 활성화는 별도의 단계로 유지됩니다. 기존 애플리케이션에는 직접적인 SSH 전송 의존성이 필요하지 않습니다.

## 리소스 제한 {#resource-bounds}

| 리소스 | 제한 |
| --- | --- |
| 정의당 단계 수 | 32개 |
| 데몬당 활성 실행 수 | 8개 |
| 실행당 동시 단계 수 | 4개 |
| 단계당 소스 크기 | 128 KiB |
| 매개변수 | 스칼라 JSON 값 64개, 총 16 KiB |
| 보관되는 stdout/stderr | 스트림 및 단계당 32 KiB |
| 이력 요청 | 최대 200개 요약 |

출력 영속화는 스로틀링(throttling)되고 대기(await) 처리되어, 무제한 데이터베이스 쓰기를 시작하는 대신 백프레셔(backpressure)를 적용합니다. Xec의 SSH 스트림은 쓰기 가능한 백프레셔를 준수하며 두 번째 무제한 캡처를 방지합니다. 이력은 잘림(truncation) 여부를 명시적으로 보고합니다. 알려진 매개변수/자격 증명 값과 개인 키 블록은 마스킹(redaction)되지만, 이는 최선 노력(best effort) 방식이므로 시크릿 격리를 대체하지는 않습니다.

데몬은 기존 Titan 메트릭 경로를 통해 제한된 레이블의 실행 카운터와 소요 시간 히스토그램을 노출합니다. 코드, 사용자 매개변수 및 실행 ID는 메트릭 레이블에 포함되지 않습니다. 시그널 조회는 [관측 가능성](./observability.md)을, 유효 권한 부여는 [Console 액세스](./access.md)를 참조하세요.
