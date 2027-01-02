---
sidebar_position: 3
id: "ko/omnitron/cli"
slug: "/ko/docs/omnitron/cli"
title: "CLI 레퍼런스"
description: "작업별로 명령어를 찾아보고, 검토에서 승인하는 항목을 확인하며, 해당 운영자 가이드를 찾습니다."
locale: "ko"
canonicalId: "omnitron/cli"
canonicalSha256: "0751851854fd2d77"
---

# CLI 레퍼런스 {#cli-reference}

`omnitron <command>`는 단일 바이너리입니다. 관리 명령어는 `~/.omnitron/daemon.sock`을 통해 Netron RPC를 사용합니다. 로컬 빌드, 구성 및 마이그레이션 명령어는 CLI 프로세스에서 실행되며, 애플리케이션 마이그레이션은 실행 중인 데몬 없이도 수행할 수 있습니다.

설치된 환경에서 옵션을 확인하려면 `omnitron <group> <command> --help`를 사용하세요. 이 페이지는 [API 색인의 소스 리비전](../reference/api-index.mdx)을 따릅니다. 일부 명령어는 게시된 패키지에 포함된 것보다 더 새로운 컨트롤러가 필요합니다.

## 실행 중인 노드 확인 {#check-a-running-node}

읽기 전용 확인부터 시작하세요. 목록에서 `edge`를 해당 노드의 이름으로 바꿉니다.

```bash
omnitron status
omnitron remote list
omnitron remote status edge
```

| 확인하려는 내용 | 확인할 위치 |
| --- | --- |
| 요청을 보낸 코드가 무엇인가요? | 원격 요청인 경우에도 CLI 버전은 명령어를 실행하는 머신에 속합니다. |
| 전체 노드가 업데이트되었나요? | 각 백엔드(backend), 오너(owner), 가디언(guardian) 행의 패키지와 Git 커밋을 비교하세요. 백엔드 핸드오프 시 다른 역할이 이전 빌드에 남아 있을 수 있습니다. |
| 관측 결과가 최신인가요? | 프로세스 상태를 해석하기 전에 **Owner RPC**, 관측 경과 시간, 오너 에포크(owner epoch)를 확인하세요. |
| 실행 중인 앱에 PID가 없는 이유는 무엇인가요? | 하나의 그룹에 여러 프로세스가 있을 수 있습니다. 터미널을 넓혀 들여쓰기된 프로세스 행에서 이름, 상태, PID를 확인하세요. 대시(`-`)는 해당 행에 PID가 제공되지 않았음을 의미합니다. |
| 앱이 요청을 처리할 준비가 되었나요? | 상태 및 릴리스 확인을 위해 `omnitron stack status <project> <stack>`을 사용하세요. 온라인 상태인 프로세스라도 여전히 종속성을 기다리고 있을 수 있습니다. |

구버전 피어는 버전이나 하위 프로세스를 생략할 수 있습니다. `not reported`는 근거 누락으로 간주하세요. 자동화가 필요한 경우 `omnitron --json remote status edge`를 요청하여 반환된 역할과 애플리케이션 세대(generation)를 검사하세요.

## 단일 스택 검사 {#inspect-one-stack}

질문을 선택하고 `omnitron stack list`에서 확인한 이름을 입력하세요. 이 빌더는 읽기 전용 명령어만 생성하며, 입력한 이름은 브라우저에만 유지됩니다. 생성된 명령어는 대상 컨트롤러에 직접 실행하세요.

<StackInspection hydrate="visible" locale="ko" />

예를 들어 스냅샷으로 시작한 뒤 동일한 프로세스에 대한 정상 관측 두 번을 기다릴 수 있습니다. `reports`와 `dev`를 사용 중인 프로젝트와 스택으로 변경하세요.

```bash
omnitron stack status reports dev
omnitron stack status reports dev --wait-healthy 60
```

**왜 두 번 기다리나요?** 관측 사이에 교체 프로세스가 온라인 상태가 될 수 있기 때문입니다. CLI는 릴리스, 실행 및 인프라 근거와 함께 각 프로세스의 세대, PID, 재시작 횟수를 확인합니다. 식별자가 변경되면 새로운 두 번의 관측 쌍을 시작하며, 시간 초과 시 스택을 변경하지 않고 그대로 둡니다.

사전 조건이 누락된 경우 시작을 결정하기 전에 [계획된 변경 사항을 확인](#stack-management)하세요. 원격 전송의 경우 해당 작업을 [배포 기록](#trace-a-deployment)과 비교하세요. 또한 [Console에서 동일한 범위 확인하기](./console.md#workspace-and-stack-scope)도 가능합니다.

## 전역 옵션 {#global-options}

| 옵션 / 환경 변수                          | 동작                                                   |
| ----------------------------------------- | ------------------------------------------------------ |
| `--json` / `OMNITRON_OUTPUT=json`         | 기계가 읽을 수 있는 JSON 출력; 스피너 및 스타일링 비활성화 |
| `--version`                               | CLI 버전 출력                                          |
| `--help`                                  | 명령어별 도움말                                        |

`--json`을 지원하는 명령어는 stdout으로 단일 `{ "ok": true, "data": ... }` 결과를 반환하며, 오류는 stderr로 `{ "ok": false, "error": ... }`를 사용합니다. 기계 출력은 명시적인 액션 계약입니다. 지원되지 않는 명령어는 **액션을 로드하거나 실행하기 전에** 종료 코드 `2`, 코드 `JSON_OUTPUT_UNSUPPORTED`, 그리고 `outcome: "not-started"`로 플래그를 거부합니다. 즉, 작업을 수행한 뒤 출력 형식에 대해 오류를 보고하지 않습니다. 이는 `OMNITRON_OUTPUT=json`, 중첩 명령어 및 별칭에도 동일하게 적용됩니다.

JSON 지원으로 선언된 명령어가 결과 없이 반환되면 `JSON_OUTPUT_CONTRACT_VIOLATION`과 `outcome: "unknown"`을 보고합니다. 이 경우 작업이 이미 완료되었을 수 있으므로 재시도하기 전에 상태를 먼저 검사하세요. 유한 실행(finite) 명령어는 종료하기 전에 출력을 검증하고 stdout과 stderr를 비우므로, 대용량 로그 내보내기를 다른 프로세스로 파이프할 때도 완전하게 유지됩니다. JSON 결과와 종료 상태 코드를 모두 확인하세요.

## 명령어 색인 {#command-index}

| 그룹 | 명령어 |
| ---- | ------ |
| **데몬 수명 주기** | `up`, `down`, `ping`, `kill` |
| **백엔드 설치 및 교체** | `backend status`, `backend install`, `backend installation`, `backend launcher`, `backend select`, `backend upgrade`, `backend abort`, `backend recover`, `backend schema`, `backend guardian`, `backend owner-reconcile prepare`, `backend owner-reconcile acknowledge` |
| **로컬 런타임 업데이트** | `runtime verify`, `runtime update prepare`, `runtime update apply`, `runtime update status`, `runtime update reconcile`, `runtime update recover`, `runtime update resume-apps`, `runtime update reserve`, `runtime update discard` |
| **OS 감독(supervision)** | `service install`, `service uninstall`, `service status`, `service initialize-system-slave`, `service publish-initial-system-plan`, `service system-pair-initial`, `service publish-system-plan`, `service system-pair`, `service system-delivery`, `service system-preview`, `service system-transition`, `service system-revalidate`, `service receiver-completion`, `service receiver-retention`, `service user-enrollment`, `service user-operator`, `service user-pair-prepare`, `service user-pair-import`, `service user-pair`, `service user-pair-retention`, `service inspect-stage-fence`, `service recover-stage-fence`, `service recover-installation` |
| **컨트롤러 빌드 및 릴리스** | `release build`, `release plan-build`, `release builds [project]`, `release job <id> --follow`, `release stop-build <id>`, `release list`, `release status`, `release show`, `release attest`, `release push`, `release pull`, `release prune`, `release capture-source`, `release preflight` |
| **릴리스 승인** | `stack check-release <project> <stack> <id>` |
| **개발 SDK** | `sdk init`, `sdk dev`, `sdk status`, `sdk reattest`, `sdk prepare`, `sdk reconcile`, `sdk adopt`, `sdk registry`, `sdk vendored`, `sdk recover` |
| **프로젝트** | `project add`, `project list`, `project remove`, `project scan`, `project topology`, `project configuration` |
| **토폴로지** | `topology refresh`, `topology capacity`, `topology show`, `topology export`, `topology draft`, `topology plan`, `topology apply` |
| **스택** | `stack list`, `stack create`, `stack delete`, [`stack status`, `stack progress`, `stack diagnose`](#inspect-one-stack), [`stack revalidate`](#revalidate-local), [`stack reload-gateway`](#reload-local-gateway), `stack prepare-release`, `stack start`, `stack stop`, `stack resume`, `stack runtime`, `stack account`, `stack maintenance`, `stack confirm-start`, `stack confirm-stop`, `stack plan-recovery`, `stack prepare-rehearsal`, `stack rehearse-migrations`, `stack review-host-bindings`, `stack install-host-configs`, `stack select-placement`, `stack verify-wallet-addresses` |
| **앱 수명 주기 및 감시** | `start`, `stop`, `restart`, `reload`, `watch status`, `watch suspend`, `watch resume` |
| **정보 및 시스템** | `list` (별칭 `ls`), `status`, `config`, `init`, `system`, `audit` |
| **모니터링** | `logs`, `monit`, `health`, `metrics`, `health-check`, [`telemetry reset`](#telemetry-reset), `discover` |
| **스케일링** | `scale` |
| **진단 및 스토리지** | `doctor`, `storage roots`, `inspect`, `exec`, `env` |
| **데이터베이스 스키마** | `migrate status`, `migrate verify`, `migrate up`, `migrate down` |
| **원격** | `remote add`, `remote remove`, `remote list`, `remote status`, `remote restart` |
| **플릿(Fleet)** | `fleet status`, `fleet health`, `fleet metrics`, `fleet list`, `fleet drain`, `fleet resume`, `fleet release-offline`, `fleet publish-assets`, `fleet verify-assets`, `fleet recover`, `fleet upgrade`, `fleet rollout`, `fleet rollout system-preview`, `fleet rollout system-seal`, `fleet rollout system-revalidate`, `fleet rollout receiver-completion`, `fleet rollout user-enrollment`, [Linux 시스템 배포](./cluster.md#linux-system-delivery), [게이트웨이 스테이징](./releases.md#prepare-gateway) |
| **클러스터** | `cluster status`, `cluster step-down` |
| **시크릿** | `secret set`, `secret get`, `secret list`, `secret delete`, `secret generate`, `secret copy`, `secret rotate-rpcauth`, `secret sync-probe-netrc` |
| **배포** | `deploy [project]`, `deploy build` |
| **인프라 및 인그레스** | `infra up`, `infra down`, `infra status` (`ps`), `infra logs`, `infra psql`, `infra redis-cli`, `infra migrate`, `infra reset`, `infra inspect`, `infra ingress`, `host-config`, `retained-bindings` |
| **파이프라인** | `pipeline check`, `pipeline list`, `pipeline show`, `pipeline save`, `pipeline start`, `pipeline resume`, `pipeline reconcile`, `pipeline run` (`--prepare`), `pipeline status`, `pipeline cancel`, `pipeline physical-restore`, `pipeline qualify-recovery` |
| **백업** | `backup create`, `backup full`, `backup artifact`, `backup list`, `backup restore`, `backup schedule`, `backup schedules`, `backup unschedule`, `backup operations`, `backup reconcile`, `backup cancel`, `backup acknowledge` |
| **Kubernetes** | `k8s pods`, `k8s deploy scale` |
| **노드** | `node list`, `node add`, `node update`, `node remove`, `node check`, `node reconcile`, `node ssh-keys`, [`node alert-drill`](./observability.md#alert-drill) |
| **액세스 및 파일** | `access show`, `access users`, `access create`, `access role`, `access revoke`, `access sign-owner-recovery`, `files` |
| **SSH 및 Agent Studio** | `node ssh-key`, `node ssh`, `terminal list`, `terminal close`, `studio doctor`, `studio connect` |
| **웹 앱** | `webapp build`, `webapp start`, `webapp stop`, `webapp status`, `webapp open` |
| **Tor** | `tor` |
| **지식 베이스** | `kb mcp`, `kb index`, `kb status`, `kb query` |

## 토폴로지 작업 공간 {#topology-workspace}

`omnitron topology refresh <project> [stack]`은 애플리케이션을 시작하지 않고도 비공개 SQLite에 부트스트랩 종속성 선언을 명시적으로 캡처합니다. 이 명령어는 admin 권한이 필요하며, 제한된 별도 리더 프로세스를 사용하고, 마지막으로 성공한 메타데이터를 유지하면서 애플리케이션별 실패를 반환합니다. 그래프 읽기는 viewer 권한에서도 사용할 수 있습니다. 애플리케이션이나 종속성을 다시 빌드한 후에 새로 고치고, `project topology` 또는 `topology show`로 소스/캡처 시각과 커버리지 경고를 검사하세요.

독립적으로 소유된 로컬 스택에 대해 준비된 후보의 선언을 읽으려면 `omnitron topology refresh <project> <stack> --release <id>`를 사용하세요. 관리자는 이전 릴리스가 실행 중인 동안에도 이를 캡처할 수 있습니다. [로컬 릴리스 준비](./releases.md#pin-a-local-stack)를 참조하세요.

`omnitron topology capacity <project> <stack> [--draft]`는 스택에 선언된 `capacity` 정책을 구성된 복제본, 준비된 복제본, 계획된 복제본과 비교하고, 선택적으로 적격한 추가 항목을 토폴로지 초안(draft)에 스테이징합니다.

`omnitron topology show <project> <stack>`은 구성된 배치, 목표 배치 및 관측된 배치를 읽습니다. `export`는 이식 가능한 JSON을 작성하고, `draft <project> <stack> <file>`은 리비전으로 보호되는 초안을 저장하며, `plan`은 이를 검증하고, `apply <project> <stack> <plan-id>`는 해당 대상을 수락합니다. 수락 자체는 실행 가능한 구성을 변경하거나 마이그레이션을 실행하지 않습니다. [토폴로지 검토, 권한 및 제한 사항](./topology.md)을 참조하세요.

## 데이터베이스 마이그레이션 {#database-migrations}

`omnitron migrate [status|verify|up|down]`은 기본적으로 `omnitron.migrations.ts`를 사용합니다. `--config`는 구성을 선택하고, `--daemon`은 데몬 데이터베이스를 명시적으로 선택합니다. `up --dry-run`은 미리 보기를 수행하며, `up --to NAME`은 접두사 범위를 선택하고, `down --steps N`은 접미사 개수만큼 롤백합니다. `verify`는 무결성을 알 수 없거나 일치하지 않을 때 종료 코드 2로 종료합니다. 직접 `up`과 `down`을 실행하려면 독립 실행형(standalone) 설치가 필요합니다. 클러스터링된 컨트롤러 스키마 변경의 경우 검토된 백엔드 스키마 워크플로를 사용하세요. [마이그레이션 구성 및 복구](./migrations.md)를 참조하세요.

## 백엔드 교체 {#backend-replacement}

`backend status --json`은 실행 중인 데몬이 상주 실행(resident execution)을 지원하는지 보고합니다. `backend upgrade <sealed-dist> [--from-check <file>] --check`는 후보 아티팩트와 롤백 아티팩트를 검증합니다. `--check` 없이는 상주 모드(resident-mode) 백엔드만 교체합니다. `backend abort <checkpoint>`는 퇴역(retirement) 전 준비 작업을 취소합니다. `backend recover <checkpoint>`는 관련 없는 활성 백엔드를 선점하는 것을 거부하며, 시작 선택(startup-selection) 게시가 중단된 경우 검증된 후속 백엔드를 조정(reconcile)할 수 있습니다. 공개 백엔드 API를 사용할 수 없는 상태에서 중단된 활성화를 읽기 전용으로 검사하려면 `--check`(`omnitron --json backend recover <checkpoint> --check`)를 전달하세요. `--check`는 제어권을 부여하거나 영수증(receipt)을 기록하거나 백엔드를 시작하지 않습니다. 검토된 복구(`--review <sha256>`)를 실행하려면 명시적인 모드가 필요합니다. `--certified-source`(체크포인트 없음; 복원된 준비 소스가 준비 인증서를 게시한 뒤 `unconfirmed` 보류 상태로 종료된 관리형 macOS 사용자 설치용), `--current-state`(체크포인트 없음), 또는 `--certified-candidate`(위치 인자 `<checkpoint>`와 `--check` 또는 `--review <sha256>` 모두 필요) 중 하나를 지정해야 합니다. 검사가 실수로 복구를 실행하지 않도록 `--certified-candidate` 없이 위치 인자 `<checkpoint>`만과 함께 `--review`를 전달하면 거부됩니다.

`omnitron backend install <sealed-runtime>`은 검증된 릴리스를 활성화 없이 영구 저장소에 복사합니다(관리자 수신자 설치의 경우 `receiverRetentionProtocol: 1`을 출력하고, 복사 전 예비 공간 검사에서 복사 전 거부될 경우 `kind: 'runtime-copy-refused'`가 포함된 `RuntimeCopyRefused` JSON을 출력합니다). `omnitron backend installation [--recovery] --json`은 시작 선택, 미완료된 활성화, 그리고 (`--recovery` 지정 시) 복구 레코드를 보고합니다. `omnitron backend select <sha256>`은 백엔드와 실행 오너(execution owner)가 중지된 상태일 때만 설치된 릴리스를 선택합니다. 실행 중인 설치 환경에서는 `backend upgrade`를 사용하며, 준비 완료 후 선택을 커밋하고 롤백을 보존합니다. 고정 런처 경로는 `$OMNITRON_HOME/runtime/bin/omnitron`입니다.

런처는 복구용 별도 관리 부트스트랩을 유지하면서 선택된 CLI를 따릅니다. 이전 업데이트로 인해 런처가 구버전 릴리스에 머물러 있는 경우 현재 CLI로 `omnitron backend launcher --json`을 실행하세요. 이 명령은 선택된 설치 런타임을 검증하고 설치 잠금 하에서 런처를 원자적으로 새로 고칩니다. 다른 백엔드를 선택하거나 서비스나 애플리케이션을 재시작하지 않으며, 미완료된 활성화가 있으면 거부합니다. 일상적인 도움말 및 버전 호출은 전체 백엔드 아티팩트 인가를 반복하지 않고 내부(private) 선택 정보를 읽습니다. 반면 백엔드 시작 및 전환 시에는 여전히 전체 봉인 런타임(sealed runtime)을 검증합니다.

오너 재시작을 예약하기 전에 후보를 설치한 다음 해당 CLI를 인스턴스에 대해 실행하세요.

```sh
omnitron --json backend select <installed-sha256> --check [--check-return <selected-sha256>]
```

결과에는 현재 릴리스와 제안된 릴리스, 그리고 마이그레이션 범위가 표시됩니다. `--check-return <selected-sha256>`(`--schema-plan`과 함께 사용할 수 없음)을 전달하면 단일 읽기 전용 검사(`returnCheck`)에서 배포 및 복귀 런타임, 양방향 마이그레이션, 실시간 콜드 스타트 인프라 미리 보기를 모두 검증합니다. 해당 JSON은 직접 콜드 A→C 교체가 지원될 때 `directPairRestartProtocol: 1`을 보고하며, 오너 전환 전에 새로운 전달(delivery)이나 영수증 확인이 필요한 사용자 서비스 컨트롤러 관리 앱에 대해서는 `infrastructure.ownerActions`(`redeliver` / `inspect-receipt`)도 보고합니다. 이 검사는 애플리케이션이 온라인 상태일 때 실행할 수 있습니다. 실제 선택 시에는 백엔드와 오너가 중지된 후 설치 잠금 하에서 동일한 검사를 반복합니다. 클러스터 조정이 비활성화된 독립 감독 워커는 두 릴리스의 전체 SQLite 마이그레이션 레지스트리를 비교합니다. 컨트롤러, 등록된 워커 및 관리 역할이 입증되지 않은 설치 환경은 두 레지스트리를 모두 비교합니다. 워커 마이그레이션이 변경된 경우 별도의 데이터 전환이 필요합니다. 콜드 선택 검사가 성공하더라도 실행 중인 오너와의 호환성이 보장되지는 않습니다. 이를 판단하려면 `backend upgrade --check`를 사용하세요.

웜(warm) 백엔드 검토를 수행하려면 컨트롤러와 가디언(guardian) 모두에 `backendHandoffReviewProtocol: 1`이 필요합니다. `backend upgrade <sealed-dist> --check --json`은 검토된 컨트롤러, 구성 다이제스트(digest) 및 정확한 백업 시도를 보고합니다. 적용 시에는 저널 리비전(journal revision)을 통해 해당 소유 시도만 취소할 수 있습니다. 후보는 퇴역 전에 여전히 동결된(frozen) 체크포인트를 검증하며, 검토 자체는 복구 인증서를 게시하지 않습니다. 알 수 없는 결과와 새로운 백업 시도는 전환을 차단합니다. 단독 업그레이드는 해당 명령 내에서 새로 인가를 받으며, 별도의 `--check`는 검사일 뿐 영구적인 승인이 아닙니다. Fleet 및 local-sync 계획은 호출 간에 검토된 권한을 유지합니다.

지원되는 독립 서비스의 경우 `omnitron backend guardian prepare <sealed-runtime> [--recovery-checkpoint <file>]`가 내부 전환 계획을 기록합니다. `omnitron backend guardian apply <plan> [--check]`는 실행 오너와 애플리케이션 프로세스를 유지한 채 계획을 검증하거나 적용/재개합니다. 기존 백엔드 릴리스는 업데이트된 가디언 아래에서 복원됩니다.

`omnitron backend schema prepare <sealed-runtime>`은 마스터 데이터베이스를 읽고 명시적으로 검토된 호환 추가 사항에 대한 계획을 저장합니다. `omnitron backend schema apply <plan>`은 공유 마이그레이션 잠금 하에서 해당 계획을 적용하거나 재개합니다. 롤백 후 `prepare <sealed-runtime> --from-plan <applied-plan>`은 원본 런타임과 정확한 데이터베이스 이력을 확인하여 이미 적용된 동일한 확장을 수정된 후보에 바인딩합니다. `omnitron backend upgrade <sealed-dist> --schema-plan <plan>`은 두 봉인 릴리스 간의 업그레이드 또는 롤백 시 정확히 해당 적용 계획을 요구합니다. 레거시 브리지, 변경된 정의, 외부 데이터베이스 및 로컬 노드 스키마 전환은 거부됩니다.

**Omnitron 0.4.13부터:** `backend select <installed-sha256> --schema-plan <applied-plan>`은 이미 적용된 마스터 확장 이후 콜드 선택을 허용합니다. 이 명령은 게시된 내부 영수증, 원본 봉인 릴리스, 실제 데이터베이스 및 전체 마이그레이션 이력을 검사합니다. 이후 후보는 계획의 대상과 정확히 동일한 마스터 및 노드 마이그레이션 트리를 가져야 합니다. 이 명령은 데이터베이스를 검사할 뿐 마이그레이션을 적용하거나 새 확장을 승인하지 않습니다. 실제 선택을 수행하려면 여전히 백엔드와 오너가 중지되어 있어야 합니다. `--check`는 일반 인프라 검토도 함께 수행하며 다른 작업이 해결되지 않은 상태라면 거부할 수 있습니다.

`backend upgrade --check`에는 후보의 CLI를 사용하세요. 이 명령은 드레인(drain)하거나 위임하기 전에 오너가 선언한 수명 주기 계약을 검사하며, 호환되지 않는 오너의 경우 계획된 오너 전환이 필요합니다. 백엔드가 이를 보고하면 `backend status --json`에 `execution.ownerCapabilities`가 포함됩니다.

### 실행 오너 비정상 종료 후 복구 {#recover-after-an-execution-owner-crash}

오너가 비정상 종료되면 애플리케이션 프로세스가 살아 있는 상태로 남을 수 있습니다. 새 오너는 해당 프로세스의 네이티브 프로세스 핸들을 인수(adopt)할 수 없으며, 일반 시작 절차는 동일 부팅 세션의 비정상 종료 영수증이 있으면 시작을 거부합니다. 살아남은 애플리케이션을 중지하기 전에 비정상 종료 증거를 보존하고 노드별 드레인 및 롤백을 준비하세요.

launchd를 사용하는 macOS 또는 systemd 시스템 서비스를 사용하는 Linux에서는 `omnitron backend owner-reconcile prepare <worker-pids>`가 내부 복구 계획을 봉인합니다. Node 프로세스가 아닌 프로세스를 포함하여, 비정상 종료 전 기록된 모든 애플리케이션, 워커 및 하위(descendant) PID를 쉼표로 구분된 목록으로 전달하세요. 이 계획은 프로세스 수명, 호스트 부팅, 구성된 서비스, 컨트롤러 저널 및 비정상 오너 영수증을 바인딩합니다. Linux는 구성된 cgroup도 기록하며, macOS는 launchd 도메인, 네이티브 부팅 세션, 관측된 하위 프로세스 및 유지된 프로세스 그룹을 기록합니다. 이 명령은 내부 계획/봉인 레코드만 기록하며 SQLite를 열거나 서비스를 중지하거나 애플리케이션에 시그널을 보내지 않습니다. 변경되었거나 봉인되지 않은 레거시 계획은 새로 준비해야 합니다.

별도로 승인된 드레인 이후 `omnitron backend owner-reconcile acknowledge <absolute-plan>`을 실행하려면 기존 오너 ID가 모두 종료되고, 두 구성 서비스가 모두 중지되었으며, 관측된 소유 그룹이 비어 있고, 기록된 모든 수명이 종료되었으며, 커널에 실행 소켓이 없어야 합니다. 알 수 없거나 불완전한 관측 결과, 변경된 구성, 저널, 부팅 세션 또는 계획이 있는 경우 복구가 거부됩니다. 오래되어 유효하지 않음이 입증된(stale) 오너 소켓만 제거할 수 있습니다. 원래의 비정상 종료 영수증은 보관(archive)되며, 정상 종료되었다고 주장하도록 변경되지 않습니다.

macOS에서 이 증명은 전달된 ID, 관측된 하위 프로세스 및 유지된 프로세스 그룹을 다룹니다. 일반 launchd 사용자에게는 cgroup에 해당하는 격리(containment)가 없으므로, 해당 코호트에 한 번도 기록되지 않은 채 이미 분리(detach)되고 부모가 재할당(reparent)된 프로세스는 안정적으로 찾을 수 없습니다. 독립적으로 기록된 하위 프로세스를 포함하고 드레인 과정을 감사하세요. 프로세스 이름 검색 결과가 비어 있다는 것을 증거로 취급하지 마세요. 네이티브 `ps`, `launchctl`, `sysctl` 및 `lsof` 관측이 모두 성공해야 합니다.

macOS 부트 펜스(boot fence)는 프로세스 수명 검사와 공유되는 `kern.bootsessionuuid`를 사용합니다. 기존의 `kern.boottime` 텍스트는 동일한 커널이 계속 실행되는 동안에도 미세하게 변할 수 있으므로, 변경된 타임스탬프만으로는 재부팅을 증명할 수 없습니다. 비정상(dirty) 레거시 영수증은 텍스트가 다르더라도 명시적인 조정이 필요합니다. 새 계획은 완전한 원본 영수증과 그 해시를 보존하면서 현재 UUID를 바인딩합니다. 부팅 시간 텍스트를 기반으로 한 기존 계획은 다시 준비해야 합니다. 실제로 정상 종료된 레거시 영수증은 여전히 일반 시작이 가능합니다. 레거시이거나 잘못된 형식의 로그 작성기(log-writer) ID는 해당 PID가 살아 있는 동안 미확인 상태로 남으며, 진단을 통해 불확실성이 설명되고 네이티브 종료가 확인된 후에만 복구가 진행됩니다.

호환되는 대체 오너는 애플리케이션을 시작하기 전에 커널 잠금 하에서 확인(acknowledgment)을 한 번 소비합니다. Linux는 `flock`을 사용하고 macOS는 네이티브 `lockf`를 사용합니다. 헬퍼가 종료된 후에도 Node는 잠긴 파일 디스크립터를 유지하며, 프로세스가 종료되면 잠금 파일을 삭제하거나 오래된 PID를 신뢰하지 않고도 잠금이 해제됩니다. 또한 영구 소비 레코드는 최종 확인 게시에 실패했을 때 재실행(replay)을 방지합니다. 이러한 내부 레코드는 우발적인 경쟁 상태(race)와 중단된 복구로부터 보호하기 위한 것이며, 동일한 파일 시스템 UID를 가진 다른 프로세스에 대한 증명(attestation)은 아닙니다.

시작에 실패하면 새 계획과 새로운 네이티브 증거가 필요합니다. 이 복구 계약이 없는 이전 런타임은 대체 오너가 실제로 정상 종료를 완료한 후에만 복원할 수 있습니다. 또 다른 오너 비정상 종료 이후 무조건적인 구형 바이너리 롤백을 보장하지 마세요. 고아 프로세스(orphan process)의 자동 인수는 구현되어 있지 않습니다.

[요구 사항, 첫 전환 및 복구](./backend-handoff.md)를 참조하세요.

## 로컬 런타임 업데이트 {#local-runtime-updates}

`omnitron runtime`은 네이티브 아티팩트 검증을 담당합니다. `omnitron runtime update`는
로컬 슈퍼비전, Console 및 기록된 스택의 검토된 전환을 담당합니다.

| 명령어 | 결과 |
| --- | --- |
| `omnitron runtime verify <directory>` | 후보를 실행하지 않고 봉인된 파일, 링크, 실행 비트 및 호스트 호환성을 검증합니다 |
| `omnitron runtime update prepare <runtime>` | 검증된 후보를 설치하고 현재 설치, 스택 선택 항목, 인프라 및 복구 계획을 기록합니다 |
| `omnitron runtime update apply <digest>` | 해당 정확한 SHA-256 계획을 다시 확인하고 한 번 적용합니다 |
| `omnitron runtime update status [digest]` | 지속형 영수증을 오프라인으로 읽습니다. 다이제스트를 제공하면 설치된 후보도 함께 확인합니다. |
| `omnitron runtime update reconcile <digest>` | 작업을 중지, 시작 또는 재생하지 않고 완전히 관측된 서비스 중인 후보를 수락합니다 |
| `omnitron runtime update recover <digest>` | 종료 전에 중단된 승인을 해제하거나, 프로세스 전환 후 이전 설치를 복원하고 검사합니다 |
| `omnitron runtime update resume-apps <digest> <project> <stack> [--review <sha256>]` | 런타임 업데이트 후 지연된 애플리케이션을 기록된 계획 다이제스트를 기준으로 미리 보거나 재개합니다 |
| `omnitron runtime update reserve <directory>` | 실행 중인 서비스를 중지하지 않고 후보 Console 컨테이너를 사전 할당합니다 |
| `omnitron runtime update discard <directory>` | 이 인스턴스에 의해 기록된 미사용 Console 컨테이너 예약을 해제합니다 |

`omnitron --json runtime update` 실행 중 stderr에 줄바꿈으로 구분된 진행률 이벤트를
출력하려면 `OMNITRON_UPDATE_PROGRESS=1`을 설정하세요. 클린 상태의 Omnitron 체크아웃에서
개발 범위가 변경되지 않은 경우, `pnpm exec xec update local-auto --status`는
현재 영수증을 검사하며 `pnpm exec xec update local-auto --commit <SHA> [--dry-run]`은
`local-sync`를 통해 다음 검증된 커밋을 미리 보거나 적용합니다(고정된 로컬 실행을 준비하기 전에
더티 상태인 등록된 컨슈머 워크트리가 클린 상태가 될 때까지 대기하며, 변경된 내용이 없으면
이전 `--dry-run`에서 검증되어 설치된 런타임과 일치하는 준비된 계획을 재사용합니다).
재사용 가능한 로컬 빌드에서 추가 컴파일러 환경 변수를 허용 목록에 추가하려면
`OMNITRON_DEV_BUILD_ENV`를 설정하세요.

로컬 업데이트 중 진행 상황을 확인하려면 `omnitron runtime update status`를 실행하세요.
에이전트는 데몬이 다운되었거나 후보를 사용할 수 없는 상태에서도
`omnitron --json runtime update status --journal`을 사용하여 영수증을 읽을 수 있습니다.
`receipt.phaseEnteredAt`은 업데이터가 각 단계에 처음 진입한 시간을 기록합니다.
검증된 실행 파일 경로를 확인하려면 `omnitron --json runtime update status <digest>`를 요청하세요.

업데이트를 준비하려면 클린 상태의 Omnitron 체크아웃에서 Xec를 실행하세요.

```bash
export OMNITRON_DEV_CACHE=/path/to/private/development-cache
pnpm exec xec update local-sync
```

적용하기 전에 반환된 범위, 준비 조건 및 복구 제한 사항을 검토하세요.
`pnpm exec xec update local-sync --review <digest>`는 전환을 수행하며
나열된 애플리케이션을 다시 시작할 수 있습니다. 응답이 중단된 후에는
`pnpm exec xec update local-sync --status`를 검사하세요. 불확실한 작업을
반복하지 마세요. 후보가 이미 검토된 상태를 서비스하고 있다면
`pnpm exec xec update local-sync --review <digest> --reconcile`을 사용하세요.
복원에는 `pnpm exec xec update local-sync --review <digest> --rollback`을 사용합니다.
캐시 디렉터리는 현재 사용자에게만 비공개여야 합니다. Xec는 동일한 커밋 및
네이티브 Node 프로듀서에 대해 검증된 런타임을 재사용하며, 체크아웃이 변경된 경우
새로운 준비가 필요합니다. 개발 체크아웃에서는 해당 정확한 커밋, 플랫폼,
아키텍처 및 Node 버전에 대해 완료된 로컬 릴리스 빌드도 검색합니다.
바이트는 추가 빌드, 아카이브 복사 또는 CI 요청 없이 사용하기 전에 로컬에서 검증됩니다.
선택된 아티팩트가 유효하지 않으면 조용히 다른 빌드로 폴백하는 대신 검증에 실패합니다.
준비 단계에서는 런타임을 활성화하지 않습니다.

**Omnitron 0.4.13부터:** 호스트 준비는 검증된 대상의 프로세스 로컬 파일 시스템
증명을 유지합니다. 재사용 시 동일한 내용을 다시 읽지 않고 모든 항목의 식별자,
권한, 소유권 및 변경 시간을 확인합니다. 파일, 링크 또는 매니페스트가 변경되면
해당 증명이 무효화되며, 이전 바이트를 복원하더라도 이를 되살릴 수 없습니다.
새 프로세스나 별도의 복사본은 독립적으로 검증합니다. 직렬화된 경로와
SHA-256만으로는 검증을 건너뛰는 권한이 절대 부여되지 않습니다.

패키징은 최대 4개의 독립적인 패키지를 함께 복사합니다. 설치는 최대 16개의 일반 파일을
함께 플러시한 다음, 하위 항목 이후에 디렉터리를 플러시합니다. 각 단계는 실패를 반환하기 전에
승인된 I/O를 기다리며, 설치는 검증 및 내구성 보장이 성공한 후에만 게시됩니다.
이러한 상한선은 백업, 라이브 상태 또는 롤백 승인을 변경하지 않으면서 직렬 작업을 줄여 줍니다.

`1ffcb13c`가 포함된 Omnitron 리포지토리 빌드에서는 봉인된 런타임이 설치되자마자
`local-stage`가 설치 영수증을 반환합니다. `local-sync`는 검토를 위해 준비된 계획을
반환합니다. 별도의 프로세스가 임시 빌드 디렉터리를 회수합니다.
정리를 검사할 때는 동일한 `OMNITRON_DEV_CACHE`를 유지하세요.

`pnpm exec xec update local-cleanup --status`를 실행하여 등록된 각 워크스페이스,
마지막 제거 시도, 오류 및 `$OMNITRON_HOME/runtime/accepted-cleanup.json`의
`automatic` 수락 후 정리 워커 상태(`queued | started | deferred | complete`,
`xec update local-sync --status` 및 `xec update local-auto --status`에서도
`cleanup`으로 표시됨; 자동 퇴역은 끊어지지 않은 수락된 소유자 핸드오프 체인을 통해서만
`runtime/local-updates/`의 구식 역할 참조를 해제함)를 확인하거나,
`pnpm exec xec update local-cleanup --installed --status` / `--review <sha256>`을
실행하여 `$OMNITRON_HOME/runtime/releases/` 아래에서 참조되지 않는 설치된 런타임을
검사하고 퇴역시킬 수 있습니다(최신 5개 버전, 최근에 접근된 트리 및 활성/롤백/Docker 참조를
보호하고, `policy` / `reasons` 아래에 구조화된 보존 사유를 보고하며, 검증 후
대체된 Console 참조를 퇴역시킴). 중단된 후에는 `pnpm exec xec update local-cleanup`을
실행하여 재개하세요. 클린 로컬 커밋은 `.runtime-build.lock` 아래의 검증된 동결
`node_modules` 트리를 재사용하며(독립적인 `pnpm exec` 체크아웃 간에 작동하고,
전체 재설치 없이 검증된 워크스페이스 종속성의 패치 버전을 새로 고치며,
설치 경과 시간과 변경된 캐시 입력 그룹을 검증과 별도로 보고하고, 엄격한 중첩
`verifyDepsBeforeRun=error` 하에서 단일 추가 서브패스 내보내기에 대해 봉인된
워크스페이스 링크를 재사용하며, 누락된 링크나 외부 하드 링크가 있으면 페이로드 읽기 전에
빠르게 실패하고, macOS에서는 스토어 쓰기 순서대로 APFS 복제본을 읽음),
빌드 공간 확인은 macOS 디스크 이미지 지원 볼륨을 자동으로 감지합니다
(`OMNITRON_DEV_CACHE_RESERVE_MIB`로 1–8 GiB 범위로 제한되는 1/64 용량 하한을
상향 조정할 수 있습니다). 지원하는 Xec 업데이트 하위 명령에는
`xec update revalidate`, `xec update reattest`, `xec update deploy`
(Linux systemd 및 사용자 관리자 `kind: 'user'` 정책 모두 지원),
`xec update host-auto`,
`xec update seal-deploy <node-id> <request-id> --pins <file> [--dry-run] [--review <digest>] [--observe]`
(독립적인 검증된 운영자를 통해 미확인 직접 준비를 봉인),
`xec update revalidate-deploy <node-id> <request-id> --pins <file> --renewal <file> [--dry-run] [--review <digest>] [--observe]`
(독립적인 갱신 운영자를 통해 봉인된 보존 스택 실행 선택 항목을 한 번 갱신),
`xec update supersede-deploy <node-id> <request-id> --accepted <file> [--relocation-evidence <file>] [--dry-run] [--review <digest>]`
(수락된 직접 설치 또는 검증된 과거 재배치 이후 오래된 `pending: 'prepare'` 저널 항목을
퇴역시킴; 불확실한 적용에는 절대 사용 불가),
`xec update fetch <commit> ... [--baseline-catalog <file>] [--native-archive <file>]`
(아카이브 다운로드를 리더 잠금에서 분리하고 전송 실패 후 비공개 검증된
GitHub Actions ZIP을 재사용),
`xec host-usage --node-id <uuid> --fingerprint <SHA256:...> [--tree root|outside-service|outside-workers|producer|service-data|runtime|capacity]`
(할당된 Linux 디스크 사용량을 측정하는 읽기 전용 Pipeline 생성; `capacity`는
파일 트리를 스캔하지 않고 `/` 및 `/home`에 대한 읽기 전용 `df` 용량 및 inode 보고서를 출력),
`xec host-operator <commit> ... [--user-pair] [--native-archive <file>]`
(선택적 로컬 ZIP 재사용과 함께 `$OMNITRON_HOME/user-pair-operators/<review>` 아래에
검증된 사용자 관리자 아카이브 등록),
그리고 `xec release <version> --receive <run-id> --workspace <abs-dir> --prepared-commit <sha>`
(제한된 범위 다운로드로 중단된 GitHub 릴리스 준비를 재개)도 포함됩니다.
워커는 제거하기 전에 디렉터리의 식별자와 빌드 잠금을 확인합니다.
설치된 런타임과 업데이트 영수증은 정리 과정 내내 계속 사용할 수 있습니다.

준비 단계는 실행 중인 작업에 대해 읽기 전용입니다. 계획에는 업데이트를 적용할 때
취소될 수 있는 정확한 로컬 소유 백업 시도가 명시됩니다. 복원, 알 수 없는 결과 및
로컬 소유권이 확인되지 않은 작업은 여전히 승인을 차단하며, 성공적인 취소로 간주되지 않습니다.

준비된 애플리케이션의 상태는 최종 검증까지 수락 기준선으로 유지됩니다.
`apply` 시 상태가 더 나빠지면 승인이나 프로세스 변경 전에 거부되며,
검토된 계획은 더 약한 기준선으로 대체되지 않습니다. 상태 개선만으로는 다이제스트가
유지됩니다. 애플리케이션 세대, 구성, 역할 및 인프라를 포함한 기타 변경 사항에는
여전히 기존 확인이 필요합니다. 콜드 스타트 인프라 미리 보기는 유지된 프로젝트 체크아웃
게이트웨이 세대를 검증하고 거부 사유에 타입이 지정된 `issue` 코드
(`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`)를
지정하므로, 비정상이거나 검증되지 않은 피어 서비스가 게이트웨이 자체와 구별되어
보고됩니다(그리고 변경되지 않은 라이브 할당의 `probe-pending`은 시작 후 관측
마감 시간 내에 안정화될 수 있습니다). 그렇다고 해서 워커 순환이 이전 계획과
호환되는 것은 아닙니다. [구현 및 활성화 경계](./backend-handoff.md#choose-the-update-mechanism)를 참조하세요.

비공개 재시작 스냅샷은 전체 무결성 다이제스트를 유지합니다. 재시작 의도를 비교할 때는 프로젝트의 `loadedAt` 타임스탬프만 제외되므로, 동일한 정의를 다시 로드하더라도 계획이 무효화되지 않습니다. 구성, 실행 순서, 환경, 릴리스 선택 항목 및 소유자/인벤토리 식별자는 그대로 바인딩된 상태를 유지합니다.

최종 수락(acceptance) 단계에서는 15분의 단일 제한 시간 내에 역할, 애플리케이션, 상태(health), 소스 감시, 유지된 실행 정의, Console 및 네이티브 컨테이너를 관찰합니다. 명시적으로 대기 중인 시작 또는 준비 상태 관찰은 해당 시간 예산 내에서 확정될 수 있습니다. 변경된 의도나 외부 소유권이 감지되면 즉시 거부됩니다. 읽기 손실이나 관찰 시간 만료가 발생하면 정상 상태일 수 있는 후보를 자동으로 폐기하지 않고 `recovery-required`를 기록합니다. 영수증(receipt)을 점검하여 전체 서비스 상태를 조정(reconcile)하거나 복구를 요청하세요. 두 작업 모두 불확실한 시작을 반복하지는 않습니다.

`af43c7e3`으로 빌드된 CLI는 만료된 시간 예산을 `details.timeoutMs`에 보고합니다. 하위 시스템이 대기 중인 관찰 정보를 제공한 경우 `details.lastObservation`에서 해당 단계, 사유 및 보고된 PID를 확인할 수 있습니다. 업데이트를 오프라인으로 점검할 때도 `receipt.error`에 동일한 사유가 표시됩니다. `console` 관찰 항목은 대기 중인 Console 게시를 식별할 수 있으며, `applications` 관찰 항목은 새 프로세스 세대를 기다리는 애플리케이션 이름을 지정할 수 있습니다.

검토된 다이제스트를 적용하면 먼저 `draining`을 기록합니다. `d52ccdde`가 포함된 빌드에서는 현재 Console과 애플리케이션이 서비스되는 동안 `consolePublication`이 포함된 계획이 새 nginx 컨테이너를 할당합니다. 해당 네이티브 ID, 포트, 구성 및 마운트된 빌드는 계획과 일치해야 합니다. 영수증의 `consoleAllocation.target`에는 할당이 시작되고 완료된 시점이 기록됩니다. 기존 Console이 주소를 해제하면 컨트롤러가 동일한 컨테이너를 시작하고 HTTP를 통해 빌드 스탬프를 읽습니다. 유실된 Docker 응답은 기록된 ID를 기준으로 조정됩니다.

`d52ccdde`를 실행하는 macOS 인스턴스에서는 기존 nginx 컨테이너가 여전히 Console 이름과 포트를 점유한 상태에서 launchd가 서비스 중지를 완료할 수 있습니다. 이 경우 업데이트는 `The canonical Console belongs to another allocation`을 보고하고 애플리케이션 시작을 보류합니다. 이 빌드에서는 동일한 오류가 복구도 차단할 수 있습니다. 운영자 지원 복구를 예약하기 전에 `plan.consolePublication.containerId`의 원본 ID, 할당 영수증 및 HTTP를 통해 제공되는 빌드를 점검하세요. 서비스 ID가 확정될 때까지 기존 컨테이너와 해당 구성을 보존해야 합니다.

`d1068168`로 빌드된 코디네이터는 감독된 종료(supervised shutdown) 이후 어떤 컨테이너가 공개 이름을 보유하고 있는지 확인합니다. 선택한 컨트롤러를 시작하기 전에 전체 Docker ID를 사용하여 검토된 이전 컨테이너를 해제합니다. Docker 응답이 유실되면 복구 프로세스는 동일한 폐기(retirement) 영수증을 사용해 해당 ID를 관찰합니다. 공개 이름에 다른 컨테이너가 있으면 작업이 차단됩니다. 준비된 할당을 다시 확인해도 처음 준비 상태가 된 시각은 그대로 유지됩니다.

수락(admission) 시 컨트롤러는 새 백업을 일시 중지하고 계획에 나열된 미완료 시도를 취소할 수 있습니다. 이미 완료된 시도는 재실행하지 않고 그대로 관찰합니다. 그런 다음 컨트롤러는 프로세스를 중지하기 전에 새로운 복구 인증서와 변경되지 않은 재시작 의도를 요구합니다. 새로운 백업 시도나 변경된 활성 리비전이 있으면 새로 검토해야 합니다. 서비스 중인 컨트롤러는 이 수락 계약을 위해 `runtimeRestartAdmissionProtocol: 1`을 알립니다.

이 일시 중지는 백엔드 교체 후에도 유지됩니다. 새 컨트롤러는 일정을 복원하고 백업 효과를 허용하기 전에 동일한 네이티브 업데이트 영수증을 읽습니다. 저장된 일정은 CLI 응답이 유실되더라도 `accepted`, `rolled-back` 또는 `aborted`가 영구 기록된 후에 재개됩니다. 보류 중인 동안 단일 범위 지정 관찰자(scoped observer)가 1초 후 영수증을 다시 확인합니다. 관찰자는 알 수 없는 백업 클레임을 지우거나 운영자의 일정을 덮어쓰지 않습니다. `omnitron backup schedules`는 일시 중지 상태를 보고하며, JSON `admission` 필드에는 업데이트 다이제스트/단계가 포함되거나 근거가 누락되었거나 유효하지 않은 경우 `unconfirmed` 사유가 포함됩니다.

종료 전에 수락에 실패하면 업데이트는 자체 일시 중지를 해제하고 `aborted`를 기록하며, 애플리케이션은 롤백 재시작 없이 계속 실행됩니다. 해제 확인 응답이 유실되면 영수증에 `draining`이 남습니다. 해당 단계를 복구할 때는 애플리케이션을 중지하거나 복원하지 않고 동일한 계획의 수락만 해제합니다. `omnitron backend status`는 모든 활동과 복구 차단 요소를 계속 보고합니다.

모든 스택에 정확히 저장된 인프라 보존 검토가 이미 있는 경우가 아니라면, 롤백 백엔드 역시 검토된 스택 부팅을 지원해야 합니다. 새 후보를 설치한다고 해서 이전 런타임에 이 기능이 추가되지는 않습니다. 구형 설치의 경우 먼저 `pnpm exec xec update local-check <sealed-runtime>/packages/0/dist`로 백엔드 전용 전환을 확인하세요. 해당 전환이 검토되고 활성화된 후 `local-sync`를 다시 준비하세요. 백엔드 전용 단계는 소유자와 애플리케이션을 보존하며, 후속 로컬 계획은 이들의 재시작을 포괄하고 소유자 롤백을 위해 업그레이드된 백엔드를 유지합니다. 범위와 복구 계약은 [백엔드 핸드오프](./backend-handoff.md)를 참조하세요.

프로그래밍 방식의 검증기는 `@omnitron-dev/omnitron/runtime-artifact`에서 `verifyRuntimeArtifact`, `inspectRuntimeArtifact`, `sealRuntimeArtifact`, `readRuntimeManifest`, `runtimeArtifactDigest` 또는 `runtimeDigestRecord`를 가져옵니다. `inspectRuntimeArtifact`는 검증된 파일시스템 스냅샷(`RuntimeArtifact`)에 대한 `assertUnchanged()` 검사를 반환하며, 다이제스트 검증과 최종 단일 패스 최신성(freshness) 검사 사이에 실행되는 선택적 `readDetails` 콜백을 받습니다. 스냅샷이 변경되면 증명이 무효화되며, 이는 실행이나 활성화를 위한 지속적인 권한 부여가 아닙니다.

## 배포 추적 {#trace-a-deployment}

**Projects → Deployments**를 열고 대상 스택을 선택합니다. 릴리스 ID와 수신자를 추적 중인 작업과 대조합니다. 전송이 완료되었다고 해서 전달 외의 사항까지 확인되는 것은 아닙니다. 창을 닫기 전에 각 세대의 실행과 상태를 확인하세요.

| 단계 | 명령어 및 근거 |
| --- | --- |
| 빌드 | `omnitron release plan-build <project> <stack>`은 선택한 발급자와 고정된 프로젝트 및 프레임워크 커밋에 대한 Pipeline 정의를 작성합니다. 저장하기 전에 출력 파일을 검토하세요. |
| 점검 | `omnitron pipeline show <id>`는 환경 값을 포함하여 저장된 정의를 읽습니다. 출력은 비공개로 유지하세요. 실행 상태를 확인하려면 `omnitron pipeline status <runId>`를 사용하세요. |
| 복구 복사본 검증 | `omnitron pipeline physical-restore <verifyRunId> <project> <stack>`은 등록된 노드에서 중지된 PostgreSQL 및 MinIO 복사본을 검증합니다. |
| 마이그레이션 리허설 | `omnitron stack prepare-rehearsal <project> <stack> <release>`는 물리적 검증 실행을 사용합니다. 그런 다음 `omnitron stack rehearse-migrations <project> <stack> <release>`가 해당 비공개 복사본에서 검토된 앱 레지스트리를 실행합니다. |
| 쓰기 이후 복귀 테스트 | `omnitron stack plan-recovery <project> <stack> <release>`는 복귀 릴리스, 프로브 커밋 및 QA 노드에 바인딩된 정의를 생성합니다. 해당 QA 단계에서는 고정된 검증기와 입력으로 `omnitron pipeline qualify-recovery`를 실행합니다. |
| 수락 여부 확인 | `omnitron stack check-release <project> <stack> <release>`는 대상이 이 릴리스를 수락하는지 보고합니다. 어떤 작업이든 중지하기 전에 차단 요소를 검토하세요. |

### 유실된 응답 복구 {#recover-a-lost-reply}

먼저 `omnitron pipeline reconcile <runId>`로 원래 실행을 점검하세요. 조정(reconciliation)은 영수증을 읽습니다. 응답이 누락되었다는 사실만으로는 수신자가 이미 조치를 취했는지 알 수 없습니다.

- 선택한 릴리스의 경우 `omnitron stack confirm-start <project> <stack>`으로 **실행 중인 세대를 확인**하세요. 원래의 `--release`, `--manifest` 다이제스트 및 `--node-id`를 제공하면 또 다른 복사본을 실행하지 않고 실행 중인 애플리케이션을 확인합니다.
- 전체 중지의 경우 `omnitron stack confirm-stop <project> <stack>`으로 **원래 작업을 확인**하세요. `--operation`, `--source-node` 및 `--source-host`를 검토된 중지 작업과 일치시키세요.
- 중단된 로컬 업데이트의 경우 `omnitron runtime update resume-apps <digest> <project> <stack>`이 사전 요구 사항 실패 후 건너뛴 애플리케이션을 미리 봅니다. `--review`를 제공하기 전에 제안된 목록을 검증하세요.

### 중단된 설치 점검 {#inspect-an-interrupted-installation}

중단된 패시브 단계의 경우 검증된 점검자와 함께 `omnitron fleet rollout inspect-stage-fence <node>`를 사용하세요. 이에 상응하는 Linux 관리자 명령은 `omnitron service inspect-stage-fence`입니다. `omnitron fleet rollout recover-stage-fence` 또는 로컬 대응 명령인 `omnitron service recover-stage-fence`를 사용하기 전에 관찰 결과를 보관하고 호스트 및 재부팅 근거를 검증하세요.

`omnitron service recover-installation`은 중단된 설치 프로그램과 해당 리스(lease)를 검토합니다. 등록된 인스턴스에서 검토된 리스만 폐기하세요. 내부 `omnitron fleet retain-bundles` 단계는 관리형 워크플로에 속합니다. 실행 기록과 함께 해당 영수증을 보관하세요.

## 데몬 수명 주기 {#daemon-lifecycle}

### `omnitron up` {#omnitron-up}

백그라운드에서 데몬을 시작합니다. 현재 작업 디렉터리 또는 상위 디렉터리에서
`omnitron.config.ts`를 자동으로 감지합니다.

| 옵션                       | 동작                                                   |
| -------------------------- | ------------------------------------------------------ |
| `-c, --config <path>`      | `omnitron.config.ts`의 명시적 경로                     |
| `-p, --project <name>`     | 초기 프로젝트 이름(기본값: CWD에서 자동 감지)          |
| `-f, --foreground`         | 터미널 또는 슈퍼바이저에 연결하여 데몬 실행            |
| `--no-infra`               | Docker 인프라 프로비저닝 건너뛰기                      |
| `--no-watch`               | 데몬 전체에서 파일 감시 비활성화                       |
| `--master`                 | 최초 실행: 클러스터의 마스터로 구성                    |
| `--slave [host:port]`      | 최초 실행: 슬레이브로 구성(선택적 마스터 주소 지정)    |
| `--webapp` / `--no-webapp` | 콘솔 UI 자동 시작 전환                                 |

포그라운드 시작은 제어권을 CLI 종료 핸들러가 아닌 데몬 수명 주기로 반환합니다. 프로세스는 초기화 이후에도 계속 RPC를 제공하며, 종료는 Titan이 처리합니다. 데몬이 이미 실행 중인 경우, 다른 `up --foreground` 호출은 해당 상태를 보고하고 두 번째 컨트롤러를 시작하지 않은 채 반환합니다.

### `omnitron down` {#omnitron-down}

데몬을 중지합니다 — 이 독립 실행형(standalone) 설치가 소유한 모든 관리 대상
프로젝트, 스택 및 인프라 컨테이너를 정상적으로 중지합니다. 텍스트 출력만
내보내며(시작 전 `--json` 및 `OMNITRON_OUTPUT=json`을 종료 코드 `2`로 거부),
종료에 실패하거나 데몬에 연결할 수 없으면 0이 아닌 코드로 종료합니다.

### `omnitron release preflight` {#omnitron-release-preflight}

빌드 도구 사용 가능 여부, 구성된 빌더 용량, 활성 및 대기 중인 작업,
공유 스토어(shared-store) 게시 지원 여부를 점검합니다. CI 또는 파이프라인
게이트용 `--json`을 지원합니다.

### `omnitron release builds [project]` {#omnitron-release-builds}

컨트롤러 빌드 작업 목록을 나열하며, 선택적으로 등록된 하나의 `[project]`로
범위를 제한할 수 있습니다. 에이전트 또는 CI 클라이언트용 `--json`을 지원합니다.

### `omnitron release job <id> [--follow]` {#omnitron-release-job}

게이트, 진행 상황 및 마지막 오류를 포함하여 ID로 단일 빌드 작업을 조회합니다.
작업이 완료될 때까지 단계 전환을 관찰하려면 `--follow`를 전달하세요.
`--json`을 지원합니다.

### `omnitron release stop-build <id>` {#omnitron-release-stop-build}

다른 프로젝트가 보유한 슬롯에 영향을 주지 않고 대기 중이거나 실행 중인 빌드
작업 하나를 ID로 취소합니다. `--json`을 지원합니다.

### `omnitron stack check-release <project> <stack> <release>` {#omnitron-stack-check-release}

Console 배포 대화상자와 동일한 읽기 전용 메서드를 사용하여 로컬 또는 원격
스택에 대한 배포 허용(admission) 결정을 조회합니다. `--json`을 지원하며
거부 시 0이 아닌 코드로 종료합니다.

| 옵션 | 동작 |
| --- | --- |
| `--infrastructure <mode>` | `preserve`: 동일한 소유자와 유지된 컨테이너에서 애플리케이션 재시작 검토 |
| `--add-application <name>` | `--infrastructure preserve`와 함께 사용하여, `stoppedStackReconciliation`을 지원하는 수신 측(recipient)에서 독립 애플리케이션 하나(시작 의존성이나 마이그레이션 없음)를 추가하는 작업 검토 |
| `--return-expansion <digest>` | `--infrastructure preserve`와 함께 사용하여, 단일 애플리케이션 확장에서 복귀하는 작업 검토(결과 검토 다이제스트를 `stack start --deployment-review <digest>`에 전달) |
| `--prepared <digest>` | 준비된 정확한 교체 소스 재확인 |
| `--recovery-release <id>` | 마이그레이션된 스키마에 대한 쓰기 작업이 검증된 복구 릴리스 검토 |
| `--recovery-run <uuid>` | 복구 릴리스의 네이티브 검증 실행 ID |
| `--recovery-probe <commit>` | 검증된 애플리케이션 복구 프로브의 전체 Git 커밋 |
| `--first-write` | 추가적(additive) 마이그레이션에 대한 감독 대상 애플리케이션 및 최초 쓰기 허용 여부 점검 |
| `--verify-run <uuid>` | 최초 쓰기 점검 중 닫힌 네이티브 물리적 복사본 다시 읽기 |

### `omnitron ping` {#omnitron-ping}

데몬이 소켓에서 응답하는지 프로브합니다. 종료 코드 `0`은 연결 가능함을 의미하며,
0이 아닌 코드는 데몬이 중지되었거나 연결할 수 없음을 의미합니다. 텍스트 출력만
내보내며(`--json` 및 `OMNITRON_OUTPUT=json`을 종료 코드 `2`로 거부),
구조화된 활성(liveness) 상태 확인에는 `omnitron --json status` 또는
`omnitron --json health`를 사용하세요.

### `omnitron kill` {#omnitron-kill}

`omnitron down`이 응답하지 않을 때 로컬 데몬 프로세스를 강제 종료합니다.
정상적인 애플리케이션 드레이닝(draining)을 수행하지 않으므로, 이후 실행 중인
프로세스와 소유자(owner) 영수증을 점검해야 합니다.

### `omnitron service install|uninstall|status` {#omnitron-service-installuninstallstatus}

플랫폼의 프로세스를 운영 체제에 등록합니다. 상주(resident) 모드에서는
독립적인 가디언(guardian)이 백엔드를 감독하는 동안 소유자(owner)가 애플리케이션을
계속 실행 상태로 유지합니다. 결합(coupled) 모드에서는 데몬이 애플리케이션 프로세스도
함께 소유하므로 데몬 장애 시 애플리케이션이 중단될 수 있습니다. OS 감독과
애플리케이션 감독은 서로 분리된 책임을 가집니다.

| 명령어 | 동작 |
| ------ | ---- |
| `omnitron service install` | OS 감독 등록; 상주 모드에서는 중지된 백엔드와 소유자가 필요함 |
| `omnitron service install --prepare` | 프로세스를 중지하지 않고 독립적인 소유자/백엔드 서비스 정의 준비 |
| `omnitron service install --prepare --owner-runtime <sha256>` | 선택된 가디언/백엔드와 별도로 설치된 소유자 버전 준비 |
| `omnitron service initialize-system-slave [review] [--check]` | 시스템 및 사용자 systemd 관리자 모두에서 두 역할이 부재하다고 보고하는 빈 Linux 설치 환경에서 상주 슬레이브 정책(`executionHost.enabled: true`가 포함된 `config.json`)만 확인(`--check`)하거나 초기화 |
| `omnitron service publish-initial-system-plan [review] [--check]` | `service install --scope system --prepare` 이후 빈 Linux 설치 환경에서 첫 번째 비공개 상주 감독 레코드(`supervision.json` 및 `execution/`)를 확인(`--check`)하거나 게시 |
| `omnitron service system-pair-initial <review\|install\|observe> --publication <base64url> [--review <digest>]` | (`OMNITRON_HOME`, `NODE_OPTIONS`, `NODE_PATH`가 없는 클린 환경에서) 중지된 첫 번째 `/etc/systemd/system` 유닛 쌍을 검토, 설치 또는 관찰하는 루트 운영자 명령; `partial` 상태에서 `1`로 종료 |
| `omnitron service publish-system-plan <previous-record> <target-record>` | 전용 Linux 서비스 계정이 확인된 감독 레코드를 게시하고 이전 레코드를 유지합니다. |
| `omnitron service system-pair <action>` | 호스트 관리자가 전용 systemd 쌍을 검토, 설치 또는 시작합니다. 설치 및 시작에는 정확한 검토(review)가 필요합니다. |
| `omnitron service system-preview --account <name> --instance <path> --state <path> --baseline <digest> --target <digest> --project <name> --stack <name>` | 전용 Linux 서비스 ID로 유지된 두 런타임 미리보기를 모두 읽습니다. |
| `omnitron service system-transition <operation>` | 검토된 systemd 쌍 전환(`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `reconcile`, `review-forward`, `resume-forward`, `verify-forward`, `retire`)을 감독합니다. 호환되지 않아 거부된 직접 운영자(direct operator)를 교체할 때 `--recovery-review`는 이전 `prepared.json`의 SHA-256을 받으며, `--retention <hex>`는 확정된 콜드 업데이트(cold update) 이후 대체된 런타임을 제거하기 위해 `retire`를 구동합니다(숨겨진 `omnitron service system-seal`은 미확인 직접 준비를 봉인(seal)하며, 숨겨진 `omnitron service system-revalidate`는 봉인된 보존 스택 실행 선택을 한 번 갱신하거나 관찰합니다). |
| `omnitron service receiver-completion --request <base64url>` | 업로드를 다시 재생하지 않고 독립 검사기(inspector)를 통해 유지된 검증 소스로부터 미해결 수동 수신기(passive receiver) 설치를 완료합니다. |
| `omnitron service receiver-retention --request <base64url>` | 일반 후속 설치 이후 이전 수동 수신기 단계에서 중복된 검증 완료 `source/` 및 `runtime.tgz`만 폐기(retire)합니다. |
| `omnitron service user-enrollment --request <input>` | 읽기 전용 Linux 사용자 관리자 등록 점검(`--json` 필수; 리스 챌린지나 변경을 발행하지 않음). |
| `omnitron service user-operator <operation> --review <digest>` | 활성 Fleet 리스 하에서 검증된 비활성 Linux 사용자 관리자 운영자(`inbox`, `place`, `inspect`)를 수신하거나 점검합니다. |
| `omnitron service user-pair-prepare --review <digest> --nonce <uuid> [--inbox]` | 어떠한 변경도 발행하지 않고 활성 Fleet 리스 하에서 Linux 사용자 관리자 제안을 준비합니다. |
| `omnitron service user-pair-import --command-id <digest> --review <digest> [--inbox] [--inspect]` | 등록된 호스트에서 검증된 운영자와 Fleet 사용자 계획을 바인딩하거나(또는 유지된 승인을 점검함). |
| `omnitron service user-pair <operation> --command-id <digest> --nonce <uuid>` | 활성 Fleet 리스 하에서 승인된 정확한 사용자 관리자 명령을 한 번 실행(`execute`)하거나 관찰(`observe`)합니다(숨겨진 `omnitron service user-pair-maintenance --selector <hex>`는 검토된 게이트웨이 보류(hold)를 처리하고, 숨겨진 `omnitron service user-pair-retention --request <hex>`는 확정된 콜드 업데이트 이후 대체된 Linux 사용자 범위 런타임을 폐기합니다). |
| `omnitron service inspect-stage-fence` / `recover-stage-fence` | Linux 시스템 전달(delivery) 전환 중 레거시 수동 스테이징 펜스(staging fence) 점검 또는 복구 |
| `omnitron service recover-installation` | 중단된 OS 서비스 설치 점검 또는 복구 |
| `omnitron service uninstall` | 감독 중인 데몬을 중지하고 서비스를 제거 |
| `omnitron service status` | OS의 감독 여부 및 보고 내용 확인 |

준비(preparation) 단계에서는 기본적으로 두 역할 모두 선택된 봉인 런타임(sealed runtime)을 사용합니다. `--owner-runtime`은 이미 설치되어 검증된 다른 소유자를 전체 SHA-256으로 선택합니다. 해당 네이티브 실행 파일과 선언된 기능(capabilities)은 선택된 백엔드를 충족해야 합니다. 검토된 종료 이후 동일한 소유자 해시, 선택된 백엔드 해시 및 서비스 범위로 설치하세요. 다른 설치된 역할을 검토하려면 중지된 상태에서 `service install --prepare`를 반복 실행합니다. 저장된 계획은 여전히 동일한 인스턴스, 실행 디렉터리, 범위 및 네이티브 서비스에 속해야 하며, 검증된 비공개 환경은 현재 셸에 없는 시크릿을 포함하여 그대로 보존됩니다. 유효하지 않은 저장 레코드는 준비를 거부합니다. 설치는 런타임 작업 잠금(lock) 하에서 엄격한 역할 일치를 유지하며 중지된 프로세스와 휴지(quiescent) 상태의 네이티브 서비스를 요구합니다. 단순히 PID가 없는 것만으로는 충분하지 않습니다. 설치 과정은 서비스를 중지하거나, 폴백을 선택하거나, 오래된 소유자의 기능을 자동으로 업그레이드하지 않습니다. 백엔드 전용 업데이트는 `backend upgrade`를 사용하며 현재 소유자를 유지합니다.

| 플랫폼 | 범위 (`--scope user\|system`) | 작성되는 파일 |
| ------ | ------------------------------ | ------------- |
| macOS | `user` (마스터의 기본값) | `~/Library/LaunchAgents/dev.omnitron.daemon.plist` (상주 모드에서는 `dev.omnitron.owner.plist` 추가) |
| macOS | `system` | `/Library/LaunchDaemons/dev.omnitron.daemon.plist` (상주 모드에서는 `dev.omnitron.owner.plist` 추가) |
| Linux | `user` | `~/.config/systemd/user/omnitron-daemon.service` (상주 모드에서는 `omnitron-owner.service` 추가) |
| Linux | `system` (슬레이브의 기본값) | `/etc/systemd/system/omnitron-daemon.service` (상주 모드에서는 `omnitron-owner.service` 추가) |

**재시작은 크래시 전용(crash-only)입니다.** 따라서 `up`과 `down`은 기존
의미를 그대로 유지합니다. 정상적인 `omnitron down`은 0으로 종료되어 중지 상태를
유지하며, 크래시 또는 `SIGKILL`은 비정상 종료로 처리되어 다시 시작됩니다
(launchd에서는 `KeepAlive={SuccessfulExit:false}`, systemd에서는
`Restart=on-failure`). 서비스를 설치하더라도 `down` 기능은 그대로 사용할 수
있습니다.

결합 모드에서 슈퍼바이저는 `omnitron up`이 포크(fork)하는 것과 동일한
`daemon-entry.js`를 실행합니다 — 즉, 두 개의 런처가 하나의 데몬 코드 경로를
공유합니다 — 그리고 해당 진입점은 단일 인스턴스 PID 가드를 유지하므로 둘이
동시에 바인딩되는 일은 절대 발생하지 않습니다.

## 개발 SDK {#development-sdk}

Omnitron 0.4.9부터는 소스 애플리케이션을 시작하거나 재시작할 때 실행 전에 기존 esbuild 컨텍스트를 새로고침합니다. 애플리케이션 소스 파일이 변경되지 않았더라도 복구된 패키지 설치는 다시 확인됩니다. CLI와 RPC는 온라인 상태가 확인된 애플리케이션에 대해서만 성공을 보고하므로, 재시도하기 전에 실패했거나 진행 중인 실행을 먼저 점검하세요.

| 명령 | 결과 |
| --- | --- |
| `omnitron sdk init` | 컨슈머 워크스페이스의 pnpm 훅과 배포 lockfile을 준비합니다 |
| `omnitron sdk dev [checkout]` | 로컬 SDK를 선택하고 감시합니다. `--stack <name>`은 감시 중인 로컬 애플리케이션의 새로고침을 활성화하고, `--reuse-only <digest>`는 다시 빌드하지 않고 검증된 빌드를 재사용합니다 |
| `omnitron sdk dev [checkout] --stack <name> --start-stopped --review <digest>` | SDK를 빌드하고, 검토된 인프라에서 중지된 로컬 작업 트리를 시작한 뒤 계속 감시합니다. 단일 실행을 하려면 `--no-watch`를 추가하세요. |
| `omnitron sdk status [--stack <name>] [--explain]` | 임포트를 검증하고 활성 소스를 표시합니다. 스택의 경우 SDK 출력과 현재 소유자 세대를 기록된 새로고침 영수증(receipt)과 비교합니다. `--explain`은 소유자에게 연락하지 않고(`admission: "not-checked"`) 로컬 레지스트리 메타데이터, 체크아웃 리비전/트리, lockfile/입력, 확인된 SDK 버전 및 `previous.identity`(`device-changed-without-uuid`; 새 macOS 영수증은 APFS 볼륨 UUID + inode를 바인딩)에 대한 오프라인 진단을 실행합니다. 전역 `--json` 옵션을 지원합니다. |
| `omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check] [--review <digest>]` | 다른 스택을 건드리지 않고 변경되지 않은 수락된 레지스트리 SDK에서 새로운 `preserve` 실행 1회(또는 선언된 `staticCheckoutFiles`로 제한된 변경)를 확인합니다. 저장소 객체 형식에 맞는 전체 소문자 SHA-1(16진수 40자) 또는 SHA-256(16진수 64자) 컨슈머 커밋 ID를 허용합니다. |
| `omnitron sdk prepare [checkout] --check` | 다음 개발 선택 항목에 복구 스냅샷이 필요한지 확인합니다. 컨슈머가 서비스 중일 때 이를 보존하려면 `--check`를 생략하세요. |
| `omnitron sdk reconcile --stack <name> --check` | 소유자를 기준으로 기록된 SDK 실행을 검사합니다. 승인된 실행을 확정하려면 `--check`를 생략하세요. |
| `omnitron sdk adopt --stack <name> --check` | 컨슈머가 중지된 상태에서 현재 파일을 검토합니다. `--review <digest>`는 검토된 상태를 수락하고 이전의 불확실한 시도를 기록에 유지합니다. |
| `omnitron sdk registry [--prepare <candidate> \| --prepared <token>] [--check] [--review <digest>] [--previous <checkout>] [--registry-artifacts <dir>] [--previous-registry-artifacts <dir>] [--start-stopped]` | 명시적 롤백 아티팩트와 함께 검토된 동결 레지스트리 SDK 전환을 복원하거나 준비합니다(전체 SHA-1/SHA-256 컨슈머 객체 ID를 검증하며, 이전 SDK 영수증이 없는 첫 전환에서는 `plan.before.rollbackPatch` 아래에 롤백용으로 커밋된 정확한 `@omnitron-dev/prism` 패치 하나를 보존할 수 있음. 다른 pnpm 버전을 고정한 피어 로컬 프로젝트를 검사할 때는 `OMNITRON_SDK_INSPECTION_PNPM`을 절대 경로 pnpm 바이너리로 설정하세요) |
| `omnitron sdk vendored` | 커밋된 SDK 아카이브를 복원하고 lockfile 무결성, 설치된 파일 및 전이 패키지를 검증합니다 |
| `omnitron sdk recover [--stack <name>]` | 다시 빌드하거나 설치하지 않고 보존된 SDK 바이트와 의존성 바인딩을 복원합니다 |

각 명령은 `--project-dir <path>`를 허용합니다. 개발자 선택 항목은 머신 로컬에 저장됩니다.
워처는 `sdk dev`의 포그라운드에서 실행되며, 선택 항목을 저장해도 백그라운드 워처는 생성되지 않습니다. 해당 명령을 계속 실행 상태로 두거나 종료 후 다시 실행하세요.

`recover`를 실행하려면 파일 소유권이 검증된 보존된 전환과 중지된 소스 애플리케이션이 필요합니다. `--stack`을 지정하면 명명된 로컬 스택도 함께 확인합니다. 중단된 빌드나 설치 이전에 소유권이 기록되지 않은 출력이나 관련 없는 편집 내용은 덮어쓰기를 거부합니다. 복구는 바이트와 바인딩을 복원할 뿐, 애플리케이션을 재시작하거나 준비 상태를 보증하지는 않습니다. 작업을 재개하기 전에 `sdk status`와 검토된 스택 상태를 점검하세요.

Omnitron 0.4.9부터는 `sdk status`가 현재 Turbo 빌드 입력, 네이티브 Node 프로듀서 및 출력 다이제스트도 검증합니다. 이 값들이 저장된 빌드 체크포인트와 일치할 때만 현재 빌드로 보고합니다. 소스나 의존성이 변경되었거나, 빌드가 불완전하거나, 이전 체크포인트인 경우에는 `sdk dev`로 다시 빌드해야 합니다. 검사는 애플리케이션을 설치, 빌드 또는 재시작하지 않습니다.

확인된 레지스트리 SDK 설치를 실행 중인 스택의 경우, `sdk status --stack`은 수락된 `local-sync` 런타임 업데이트 체인에 의해 생성된 새 애플리케이션 세대도 검증합니다(연결된 `registeredPath`가 물리적 `root`로 확인되고 서비스 중인 세대, 소유자 ID, 보존된 중지 ID 및 인벤토리가 prepare, admit, restore, accept 전반에서 일치할 때 `runtime update prepare`가 첨부한 읽기 전용 `registrySdk` 기준선을 사용). `registrySdk`는 `sdk status --stack` 전용 기준선 근거일 뿐이며, 설치 영수증을 변경하거나 SDK 선택, 복구, 조정 또는 마이그레이션을 승인하지 않고, 중단된 계획, 롤백, 단순 중지/시작, `preservationRenewal` 또는 변경된 체크아웃으로는 발급될 수 없습니다. SDK 보존 중 진행 상황 줄은 완료된 일반 파일, 심볼릭 링크 및 논리적 MiB를 최대 2초마다 한 번(그리고 `verify` 시 한 번) 보고합니다.

SDK 감시는 파일 시스템 관찰을 위해 Xec Loader를 사용합니다. Omnitron 0.4.9부터 감시 대상 디렉터리와 공유 파일은 Turbo 태스크 그래프를 따르며, 변경 사항이 빌드를 필요로 하는지는 Turbo 입력이 결정합니다. 생성기와 공유 구성을 포함한 빌드 입력을 Turbo에 선언하세요. 지원되지 않거나 범위가 제한되지 않은 감시 루트는 명시적 오류를 발생시킵니다. 원자적 저장이 감지되고 변경 사항은 병합되며, 빌드 중에 이루어진 편집은 빌드 이후에 처리됩니다. 생성된 출력과 설치된 의존성은 재빌드 루프를 유발하지 않습니다. 취소 시 워처를 닫고 활성 빌드가 완료될 때까지 대기합니다.
자세한 내용은 [로컬 SDK 개발 및 레지스트리 배포](./releases.md#local-sdk-development-and-registry-deployments)를 참조하세요.

## 프로젝트 관리 {#project-management}

*프로젝트*는 여러 개의 명명된 스택을 포함하는 하나의 저장소입니다. 저장소를 한 번 등록하면 하위 디렉터리 구성이 해당 소유자에게 스택을 제공합니다. 구성 방법과 안전한 통합은 [프로젝트 및 스택](./projects.md)을 참조하세요.

| 명령 | 동작 |
| ------- | ------ |
| `omnitron project add <name> <path>` | 저장소를 한 번 등록합니다 |
| `omnitron project configuration list <project>` | 소유한 구성 소스 목록을 표시합니다 |
| `omnitron project configuration import <project> <name> <path> --stack <source=target...>` | 모든 소스 스택을 가져옵니다. 선택적 `--registration`은 이전 네임스페이스를 보존합니다 |
| `omnitron project configuration detach <project> <name>` | 애플리케이션을 재시작하지 않고 가져온 소스를 독립 실행형 등록으로 복원합니다 |
| `omnitron project topology` (선택적 프로젝트, `--stack <name>`) | 구성된 의존성과 커버리지 경고를 표시합니다. 전역 `--json` 옵션을 지원합니다 |
| `omnitron project list` (별칭 `proj list`) | 등록된 프로젝트 목록을 표시합니다 |
| `omnitron project remove <name>` | 등록을 해제합니다(파일은 삭제하지 않음) |
| `omnitron project scan` | 앱 부트스트랩을 스캔하고 인프라 요구 사항을 보고합니다 |

별칭: `omnitron proj`는 `omnitron project`와 동일하게 작동합니다.

## 스택 관리 {#stack-management}

*스택(stack)*은 프로젝트 내의 이름이 지정된 환경입니다(일반적인 값: `dev`, `staging`, `prod`). 스택은 배포와 인프라의 범위를 프로젝트 앱의 하위 집합으로 한정합니다.

| 명령어 | 설명 |
| ------- | ------ |
| `omnitron stack list [-p project]` (별칭 `stacks list`) | 모든 프로젝트의 모든 스택을 조회합니다(`-p, --project`로 필터링) |
| `omnitron stack create <project> <stack> [-t type] [-a apps]` | 새 스택을 생성합니다(`-t, --type local\|remote\|cluster`, 기본값 `local`; `-a, --apps` 쉼표로 구분된 이름 목록 또는 `all`, 기본값 `all`) |
| `omnitron stack delete <project> <stack>` | 스택을 삭제합니다 |
| `omnitron stack status <project> <stack> [--deployment-review <digest>] [--wait-healthy <seconds>]` | 스택 내 앱별 상태를 표시합니다(선택적으로 원격 배포 확인 대기 포함) |
| `omnitron stack progress <project> [stack]` | 작업 ID 및 릴리스 ID(있는 경우)를 포함하여 스택, 노드 및 앱별 최신 원격 전송 관측 결과를 표시합니다 |
| `omnitron stack diagnose <project> <stack>` | 시작 전 읽기 전용 사전 요구 사항 확인 및 계획된 변경 사항을 점검합니다 |
| `omnitron stack revalidate <project> <stack> [--checkout-restart] [--review <digest>]` | [보존된 컨테이너 관측 결과](#revalidate-local)에 대한 관리자 미리 보기 또는 확인을 수행합니다(`--checkout-restart`는 체크아웃 게이트웨이 재시작 복구 이전의 기존 로컬 백엔드와의 호환을 연결합니다). 애플리케이션은 현재의 중지 또는 실행 상태를 그대로 유지합니다. |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> [--revalidate] [--review <digest>]` | 보존된 컨테이너가 있는 실행 중인 로컬 작업 트리 스택에서 [로컬 게이트웨이 Lua 리로드](#reload-local-gateway)에 대한 관리자 미리 보기 또는 확인을 수행합니다(`--revalidate`는 Docker 재시작 후 상태를 확인합니다). |
| `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid> [--review <digest>]` | [애플리케이션을 시작하지 않고 콜드 스타트 이후 로컬 게이트웨이 변경 사항을 검토합니다.](#reload-local-gateway) |
| `omnitron stack prepare-release <project> <stack> <release> [--build-run <id>] [--release-root <dir>] [--declarations <sha256>] [--file-transfer <id>]` | 구성된 스토어에서 누락된 릴리스를 가져오고, 대상 허용 여부를 확인한 뒤 로컬 또는 원격 스택에 아카이브를 스테이징합니다 |
| `omnitron stack start <project> <stack> [--release <id>] [--reinstall] [--add-application <name> \| --return-expansion <digest>] [--deployment-review <digest>] [--wait-healthy <seconds>]` | 스택을 시작합니다. 명시적 릴리스는 지속적인 로컬 선택 항목이 되며 이후 시작 시 재사용됩니다. `--infrastructure preserve`와 함께 사용하면 `--add-application` / `--return-expansion`으로 단일 애플리케이션 확장을 적용하거나 되돌립니다. |
| `omnitron stack start <project> <stack> --working-tree` | 등록된 소스에서 중지된 로컬 스택을 시작하고 릴리스 선택을 지웁니다. 릴리스 전용 스택은 이 옵션을 거부합니다. |
| `omnitron stack resume <project> <stack>` | 확인된 클러스터 중지 상태의 노드에서 유지된 릴리스를 재개합니다. 부분적이거나 확인되지 않은 결과는 0이 아닌 종료 코드로 종료됩니다. `--json` 출력에서 각 노드를 확인하십시오. |
| `omnitron stack stop <project> <stack> [--keep-infrastructure] [--for-runtime <artifact> --backup-window-minutes <1-60>] [--dry-run] [--review <digest>]` | `--dry-run`으로 모든 대상을 검사하십시오. 기본 동작은 볼륨을 유지한 채 애플리케이션과 컨테이너를 중지합니다. 컨테이너와 소유권을 보존하면서 애플리케이션만 중지하려면 `--keep-infrastructure`를 추가하십시오. 실행 시 동일한 모드와 다이제스트를 사용하십시오. |
| `omnitron stack runtime <project> <stack>` | 런타임 세부 정보(컨테이너, 포트)를 표시합니다 |

애플리케이션 전용 유지보수 중지는 자동 애플리케이션 재개도 비활성화하고 선택된 릴리스를 보존합니다. 백엔드나 소유자가 재시작되어도 애플리케이션이 다시 시작되지 않으며, 명시적으로 `stack start`를 사용해야 합니다. 두 중지 모드는 동일한 권한, 검토, 실행 펜스(execution fence) 및 노드별 영수증(receipt)을 공유합니다. 보존을 확인할 수 없는 레거시 원격 노드는 파괴적인 폴백(fallback)을 받는 대신 준비 단계를 차단합니다. 자세한 내용은 [확인된 스택 중지](./projects.md#confirmed-stack-stops)를 참조하십시오.

### 로컬 Docker 재시작 이후 {#revalidate-local}

동일한 컨테이너가 다시 정상(healthy) 상태가 되었지만 관측된 세대(generation)가 변경된 경우, 관리자는 실행 중인 백엔드에서 증거를 검토할 수 있습니다. 이를 위해서는 자체 인프라를 소유한 등록된 로컬 스택, 유지된 할당(retained allocation), 그리고 기존의 보존 시작(preserve startup) 승인이 필요합니다.

```bash
omnitron --json stack revalidate sample dev
```

미리 보기에서 프로젝트, 스택, 컨테이너 ID 및 변경 사항을 비교하십시오. 확인 여부를 결정하기 전에 `data.launch`를 점검하십시오.

| 변경된 항목 | `data.launch` | 확인 시 효과 |
| --- | --- | --- |
| 승인이 여전히 일치함 | `unchanged` | 저장된 시작 승인이 최신 상태로 유지됩니다. |
| 네이티브 관측 결과만 다름 | `renew` | Omnitron이 해당 관측 결과를 사용하여 승인을 갱신합니다. |
| 새 증거로는 이전 시작을 재현할 수 없음 | `separate-review-required` | 모니터링이 새 관측 결과를 수신합니다. 저장된 시작 정보는 변경되지 않습니다. |

시작에 별도의 검토가 필요한 경우 `omnitron stack start sample dev --infrastructure preserve --dry-run`으로 점검하십시오.

확인하려면 정확한 `data.digest`를 `omnitron stack revalidate sample dev --review <digest>`에 전달하십시오. 이 명령은 컨테이너를 다시 검사합니다. 교체된 컨테이너나 변경된 소유자, 구성 또는 인그레스(ingress) 바인딩이 있으면 확인이 차단됩니다. 어느 단계에서도 애플리케이션을 시작하거나, 컨테이너를 프로비저닝하거나, 릴리스를 선택하거나, 마이그레이션을 실행하지 않습니다.

### 로컬 게이트웨이 Lua 모듈 리로드 {#reload-local-gateway}

보존된 게이트웨이 컨테이너가 있고 독립적으로 소유된 실행 중인 로컬 작업 트리 스택에서, 관리자는 두 개의 서로 다른 40자 Git 커밋 사이에 변경된 단일 기존 `lua/*.lua` 파일(모드 `0644`)을 애플리케이션을 중지하거나 컨테이너를 교체하지 않고 검토 및 리로드할 수 있습니다.

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha>
```

미리 보기는 로컬 Git 개체에서 두 커밋을 모두 읽고, HEAD, Git 인덱스 및 실시간 마운트된 파일이 `--to`와 일치하는지 확인하며, 네 개의 읽기 전용 게이트웨이 마운트(`nginx.conf`, `docker-entrypoint.sh`, `maintenance.html`, `lua`)를 검증한 뒤, 64자 SHA-256 `digest`와 함께 `operation: "reload"`(또는 이전에 확인된 리로드가 모니터 조정(reconciliation)만 대기 중인 경우 `"adopt"`)를 반환합니다. `--review <digest>`로 확인하십시오:

```bash
omnitron --json stack reload-gateway sample dev \
  --from <approved-commit-sha> \
  --to <head-commit-sha> \
  --review <digest>
```

리로드는 OpenResty 구성을 테스트하고, `~/.omnitron/gateway-reloads/<container-id>/checkout.json` 아래에 비공개 의도 영수증(intent receipt)을 기록하며, `HUP` 시그널을 한 번 전송하고, 동일한 마스터 프로세스 아래에서 교체 워커를 대기한 다음, `launch`가 `renew`인 경우에만 저장된 시작 승인을 갱신합니다. 확인 중에 RPC 수신 확인(acknowledgement)이 유실되면 CLI는 `outcome: "unknown"`과 함께 0이 아닌 종료 코드로 종료되며 자동으로 재시도하지 않습니다. 다른 조치를 취하기 전에 스택을 점검하고 미리 보기를 다시 실행하십시오.

비활성화된 로컬 스택의 경우, 현재 완료된 `--keep-infrastructure` 중지와 함께 `--retained-stop <uuid>`를 사용하십시오(활성 인프라 모니터가 실행되고 있지 않은 콜드 게이트웨이 중지는 `stack stop --keep-infrastructure --dry-run`에서 `coldGateway: true`를 설정하며, 독립적인 인벤토리 확인과 명시적인 `--review <digest>`가 필요하고 `retainedGatewaySha256`을 기록합니다). `--revalidate`와 `--retained-stop`은 상호 배타적이며, `--retained-stop`은 소문자 v4 UUID여야 합니다. 유지된 모든 컨테이너 ID, 시작 시간 및 Lua 해시를 확인하십시오. `--review <digest>`를 추가할 때는 동일한 커밋과 중지 UUID를 유지하십시오. 미리 보기와 확인 단계에서는 `savedStart: null` 및 `launch: "separate-review-required"`를 보고합니다. 애플리케이션은 중지된 상태로 유지됩니다. 게이트웨이 영수증은 SDK, 백업 또는 데이터베이스 마이그레이션을 인가하지 않습니다.

### 보존된 인프라로 재시작 {#restart-with-preserved-infrastructure}

유지된 릴리스의 경우 실행 전에 보존 시작(preservation start)을 점검하십시오:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --dry-run --json
```

검토된 중지 이후, 반환된 다이제스트를 사용하여 정확히 해당 시작을 실행하십시오:

```bash
omnitron stack start sample dev --release <release-id> \
  --infrastructure preserve --review <digest>
```

보존 시작은 릴리스 허용 여부와 네이티브 인프라 증거를 다시 확인합니다. 프로비저닝, 설정, 마이그레이션, 정적 파일 업로드 및 환경 프로비저닝은 건너뛰며, 불일치가 발생하면 시작을 거부합니다. 런타임 또는 설치 경로가 변경되면 이전 다이제스트가 무효화되어 새로운 검토가 필요할 수 있습니다.

`stack stop --keep-infrastructure`는 보존 정책을 영구적으로 선택합니다. 일반 시작이나 자동 시작은 이를 조정(reconciliation)으로 조용히 대체할 수 없습니다. 명시적인 `--infrastructure reconcile`은 별도로 검토되는 프로비저닝, 설정 및 마이그레이션 작업입니다. 책임 경계에 대해서는 [인프라 소유권](./infrastructure.md#infrastructure-ownership)을 참조하십시오.

최초 시작 전이나 환경을 변경한 후에는 다음을 실행하십시오:

```bash
omnitron stack diagnose sample dev
omnitron --json stack diagnose sample dev
```

동일한 보고서가 Console의 **Stacks → Diagnose**에도 표시됩니다. JSON에는 `checkedAt`, `durationMs`, `status`, 구조화된 `checks` 및 명시적 `deferred` 범위가 포함됩니다. 종료 코드 `0`은 사전 요구 사항 확인을 통과했음을 의미하며(계획된 생성/다운로드가 포함될 수 있음), `1`은 차단 요소(blocker)가 발견되었음을 의미하고, `2`는 증거가 불완전하거나 요청이 실패했음을 의미합니다. 사전 요구 사항 확인에 성공하더라도 데이터베이스 마이그레이션이나 애플리케이션 시작을 보증하지는 않습니다. 프로비저닝이나 마이그레이션은 수행되지 않습니다.

로컬 Docker 확인 항목에는 선언된 컨테이너 소유권, 사양 변경, 상태(health), 이미지 및 명명된 볼륨(named volume) 가용성, 바인드 마운트 및 호스트 포트 충돌이 포함됩니다. 원격 대상 호스트 확인은 명시적으로 불완전한 상태로 남으며, `infra inspect`와 `node check`가 보완적인 증거를 제공합니다. 프로젝트 구성은 데몬에 로드된 구성이므로 프로젝트 구성 파일을 편집한 후에는 구성을 다시 로드하십시오.

### 중지된 스택을 검토된 노드로 이동 {#move-a-stopped-stack}

| 명령어 | 수행 내용 |
| --- | --- |
| `omnitron release capture-source <project> <stack> <release>` | 검증된 빌드 머신에서 이식 가능한 배포 선언을 캡처합니다. |
| `omnitron stack review-host-bindings <project> <stack>` | 릴리스 및 수신 측(recipient)에 대한 공개 호스트 구성과 유닛 다이제스트를 읽습니다. |
| `omnitron host-config attest <profile>` 및 `omnitron host-config receive <ticket>` | 설치된 비공개 구성을 증명(attest)하고 Linux 수신 측에서 단기 수동 설치를 인가합니다. |
| `omnitron stack install-host-configs <project> <stack>` | 수신 측의 티켓을 사용하여 검토된 호스트 구성을 설치합니다. |
| `omnitron stack verify-wallet-addresses <project> <stack>` | 표준 입력에서 읽은 솔트 처리된 지문(salted fingerprint)을 사용하여 발급된 Monero 메인넷 서브어드레스를 지갑과 대조 확인합니다. |
| `omnitron stack select-placement <project> <stack> --from-node <id> [--release <id>] [--prepared <digest>] [--preflight] [--previous-declaration-commit <sha>] [--restore-registration]` | 중지된 스택의 릴리스와 수신 측을 검토합니다. 반환된 다이제스트를 `--review`에 전달하면 해당 배치(placement)가 기록됩니다(시작 확인은 `stack confirm-start --journal-run <ids...>`로 수행합니다). |

배치(placement) 결정은 대상을 식별합니다. 시작 후 런타임 상태와 애플리케이션 데이터를 확인하십시오. [릴리스 수명 주기](./releases.md)

## 애플리케이션 수명 주기 {#app-lifecycle}

`omnitron watch`는 단일 애플리케이션에 대한 소스 감시를 제어합니다. 등록 상태를 확인하려면 `omnitron watch status <app>`(등록이 존재하는 경우 `Source build <state> · attempt <N> · accepted <N|none>` 출력)을 사용하고, 프로세스가 실행되는 동안 감시를 보류하려면 `omnitron watch suspend <app>`을, 향후 변경 사항에 대해 해당 등록을 복원하려면 `omnitron watch resume <app> <receipt>`를 사용합니다.

이 명령들은 `[app]` 인자를 받습니다. 애플리케이션을 지정하지 않으면 관리되는 **모든** 애플리케이션에 대해 동작합니다.

`start`, `stop` 및 `restart`는 텍스트 출력만 제공하며, 작업을 시작하기 전에 `--json`과 `OMNITRON_OUTPUT=json`을 거부합니다. 결과로 변경된 애플리케이션 상태를 구조화된 형식으로 확인하려면 `omnitron list --json`을 사용하세요.

| 명령어 | 동작 |
| ------- | ------ |
| `omnitron start [app]` | 실행 중인 데몬을 통해 지정한 애플리케이션을 시작합니다. 전체 플릿 대상 시작은 중지된 데몬도 함께 시작할 수 있습니다. |
| `omnitron stop [app] [-f]` | 선택한 애플리케이션을 중지합니다. 강제 중지를 요청하려면 `--force`를 전달합니다. |
| `omnitron restart [app]` | 중지 후 시작 |
| `omnitron reload [app]` | 지정한 부트스트랩 애플리케이션의 관리 대상 자식 프로세스들을 순차적으로 다시 로드하며, 첫 번째 자식 실패, ID 변경 또는 30초 헬스 타임아웃 발생 시 중단합니다. 클래식 애플리케이션은 재시작됩니다. 현재 일괄 명령은 전체 재시작을 호출합니다. |

요청을 하나의 프로세스 그룹으로 제한하려면 `omnitron start project/test/api` 또는 `omnitron stop project/test/api`와 같은 전체 애플리케이션 이름을 사용하세요. 기존 애플리케이션은 프로젝트 다시 로드 이후에도 등록된 실행 정의를 사용합니다. 두 스택에서 공유하는 짧은 이름의 경우 운영자가 전체 이름을 선택해야 합니다. 등록된 핸들이 누락된 경우, start 및 restart는 일치하는 프로젝트와 스택의 선언을 허용합니다. 이름을 지정한 start가 데몬에 연결할 수 없으면 오류와 함께 종료됩니다. `omnitron up`으로 데몬을 시작하면 구성된 스택도 함께 시작될 수 있습니다. 관리되는 모든 애플리케이션을 대상으로 하려면 `omnitron stop all`을 사용하세요. 이러한 작업에는 응답 가능한 데몬이 필요합니다. 데몬을 사용할 수 없다는 메시지나 연결 끊김이 발생한 후에는 무작정 재시도하지 말고 항상 `omnitron list --json`으로 관측된 애플리케이션 상태를 확인하세요. 명시적으로 데몬을 종료하려면 `omnitron down`을 사용합니다.

이름을 지정한 `stop`은 현재 프로세스 그룹만 제어하며, 활성화된 스택에서 애플리케이션 제외 상태를 영구 저장하지는 **않습니다**. 이후의 스택 시작이나 부팅 복구 시 해당 애플리케이션이 다시 시작될 수 있습니다. 중지 성공 영수증을 포트나 워크로드 ID가 대체 프로세스를 위해 계속 사용 가능하다는 보장으로 간주하지 마세요. `stack stop`은 **전체 스택**에 대한 영구적인 의도를 기록하며, 형제 애플리케이션이 활성 상태로 유지되는 동안 하나의 애플리케이션만 제외하는 수단으로 대체할 수 없습니다. [범위가 지정된 오너 계약](./backend-handoff.md#owner-compatibility)은 더 하위 수준의 펜스(fence)를 제공하지만, 공개된 애플리케이션별 수명 주기에서는 아직 해당 보장을 노출하지 않습니다.

## 정보 {#information}

| 명령어 | 동작 |
| ------- | ------ |
| `omnitron list` (별칭 `ls`) | 애플리케이션당 한 행을 출력하고, 이어서 토폴로지 프로세스당 한 행을 출력합니다 |
| `omnitron status` | 데몬 전체 개요(애플리케이션, 가동 시간, 리더, 인프라) |
| `omnitron config [--json]` | 해석된 에코시스템 구성 출력 |
| `omnitron init [--force]` | 현재 디렉터리에 스타터를 작성합니다. 기존 구성을 덮어쓰려면 확인을 거치거나 `--force`를 명시적으로 지정해야 합니다. |
| `omnitron init --existing --check` | 기존 패키지 또는 워크스페이스에 대한 프레임워크 선언 및 구성을 미리 봅니다. |
| `omnitron init --existing` | 등록을 위한 빈 애플리케이션 및 스택 구성을 작성합니다. |

Ctrl+C로 덮어쓰기 프롬프트를 취소하면 기존 구성이 보존되고 상태 코드 `130`으로 종료됩니다. 비대화형 환경에서 교체하려면 `--force`가 필요합니다. Omnitron 0.4.15부터 `--automation`, `--database` 및 `--service`는 새 [프로젝트 스타터](./projects.md#choose-a-project)의 독립적인 기능들을 선택합니다. 기존 워크스페이스의 경우 [등록 안내서](./projects.md#bring-an-existing-project)를 따르세요.

**`omnitron list`의 자식 행 읽기.** 들여쓰기된 각 행은 애플리케이션 프로세스 토폴로지의 한 항목이며, 그중 두 열은 단일 숫자로는 표현할 수 없는 정보를 나타냅니다.

`instances > 1`로 선언된 풀(pool) 항목은 여러 프로세스를 실행하며 해당 행에는 그중 하나의 PID가 출력되므로, 현재 실행 중인 워커 수도 함께 표시합니다(`transform (worker) ×2`). 이 워커 수가 토폴로지에 선언된 값에서 벗어나면 노란색으로 `×1/2`와 같이 표시되며, `doctor` 역시 동일한 불일치를 진단 결과로 보고합니다.

해당 행의 재시작 횟수를 집계하는 주체가 없을 때 `RST`는 `0`이 아니라 `-`를 표시합니다. 슈퍼바이저(supervisor)는 자식 프로세스별로 재시작 횟수를 유지하며 풀은 슈퍼바이저의 단일 자식이 아니므로, 풀 행의 경우 추적되지 않는다는 사실 그대로를 나타냅니다. `0`으로 표시하면 "한 번도 재시작되지 않음"과 "집계되지 않음"이 동일해 보이기 때문입니다.

`UPTIME`은 애플리케이션 전체가 아니라 해당 행에 PID가 출력된 프로세스의 가동 시간입니다. 일주일 동안 가동된 애플리케이션 아래에서 1시간 전에 재시작된 자식 프로세스는 1시간으로 표시됩니다.

### `omnitron system` {#omnitron-system}

```sh
omnitron system
omnitron --json system --node <registered-id>
```

이 명령은 Console의 **System**과 동일한 제한된 수집기(bounded collectors)를 사용합니다. 지정된 노드는 인증된 메시(authenticated mesh)를 통해 조회됩니다. JSON 출력에는 대상, 수집 타이밍, 완전성 여부 및 전체 스냅샷이 포함됩니다. 수집기별 실패 내역은 `snapshot.unanswered`를 확인하세요. 종료 코드 1은 사용할 수 없거나 오래되었거나 부분적인 측정값, 또는 호스트 시계가 너무 앞서 있음을 나타냅니다. 이 경우에도 JSON에는 성공한 모든 측정값이 여전히 포함됩니다.

스택 시작 역시 JSON으로 결과를 노출합니다. `outcome: "confirmed"`가 되려면 실행 중인 스택, 보고된 모든 애플리케이션의 온라인 상태, 그리고 누락된 인프라나 노드가 없어야 합니다. 부분 응답에는 영향을 받은 리소스가 포함되며 종료 코드 1이 설정됩니다. 전송 타임아웃이 발생하면 결과는 미확인 상태로 남습니다. 요청을 반복하기 전에 스택과 배포 이력을 확인하세요.

## 모니터링 {#monitoring}

상주(Resident) 모드는 독립적인 오너(owner) 및 백엔드 가디언(backend guardian) 서비스를 사용합니다. 준비 절차, 충돌 복구, 시스템 범위 및 오너 장애 경계에 대해서는 [백엔드 교체](./backend-handoff.md#independent-os-supervision)를 참조하세요.

### `omnitron logs [app]` {#omnitron-logs-app}

로그를 실시간으로 확인하거나 최근 항목을 조회합니다. `[app]`을 생략하면 데몬 자체의 로그를 읽습니다.

| 옵션 | 동작 |
| ------ | ------ |
| `-f, --follow` | 새 항목 스트리밍 |
| `-n, --lines <N>` | 마지막 N개 항목 표시 (기본값 `50`) |
| `-l, --level <lvl>` | `trace`, `debug`, `info`, `warn`, `error` 또는 `fatal`에 대한 최소 심각도 수준. 정확히 일치시키려면 `unknown`이나 애플리케이션에서 정의한 레벨을 사용하세요. |
| `-g, --grep <pattern>` | 메시지 정규식으로 필터링 |
| `--file` | 로그 파일에서 읽기 (데몬이 오프라인일 때 자동 폴백) |
| `--status` | 로컬 캡처, 내구성 큐(durable queue) 및 데이터베이스 커밋 상태 표시 |
| `--node <name-or-id>` | 등록된 단일 원격 노드에서 복제된 레코드를 읽습니다. 로컬 파일로 폴백하지 않습니다. |

프로덕션 진단을 위해서는 전체 애플리케이션 핸들을 사용하세요:

```bash
omnitron logs sample/production/mail --node worker-1 -n 100
omnitron logs sample/production/mail --node worker-1 --level unknown
omnitron --json logs sample/production/api --node worker-1 --grep 'auth\.login'
```

`--node`는 레지스트리를 통해 노드 이름 또는 고유 ID 접두사를 해석하며 Console과 동일한 `OmnitronLogs.streamLogs` 계약을 사용합니다. `--node`와 `--file`은 함께 사용할 수 없습니다. 로컬 머신을 대상으로 하려면 `--node`를 생략하세요. JSON 출력에는 소스와 노드가 기록되며, 결과가 비어 있다고 해서 요청이 발생하지 않았음을 의미하지는 않습니다.

### `omnitron monit` {#omnitron-monit}

프로세스별 실시간 상태, CPU, RSS 메모리 및 재시작 횟수를 보여주는 대화형 터미널 대시보드입니다. 종료하려면 `q`를 누르세요. `--json`은 거부합니다.

### `omnitron health [app]` {#omnitron-health-app}

`titan-health` 지표를 기반으로 한 데몬 및 애플리케이션의 복합 상태(health) 보고서입니다. 전체 데몬 요약을 보려면 `[app]`을 생략하세요. `--json`을 지원하며, 전체 상태가 저하됨(degraded) 또는 비정상(unhealthy)일 때 0이 아닌 종료 코드로 종료됩니다.

### `omnitron metrics [app]` {#omnitron-metrics-app}

현재 CPU, 메모리, 지연 시간, RPC 카운터 및 메트릭 스토리지 확인(`storage.status`) 스냅샷입니다. `--json`을 지원합니다.

| 옵션 | 동작 |
| --- | --- |
| `--local-postgres-waits` | 로컬 컨트롤 플레인 PostgreSQL 프로파일을 사용하여 집계 대기 시간(waits), 테이블 카운터, 전체 데이터베이스 크기(`databaseBytes`), 릴레이션 크기(`metrics_samples`, `logs`, `sync_ingested`) 및 `metrics_samples` 인덱스 크기/스캔 횟수를 점검합니다 |

### `omnitron telemetry reset` {#telemetry-reset}

관리자는 CLI 또는 Console에서 메트릭과 운영 로그를 별도로 초기화할 수 있습니다.

```bash
omnitron telemetry reset --scope metrics --dry-run
```

관리자는 `--dry-run`(기본값)을 사용하여 선택한 이력의 크기를 미리 확인할 수 있습니다. `--scope`는 `metrics`, `logs` 또는 `both`를 허용합니다. `--review`와 `--receipt`는 소문자 v4 UUID를 요구하며, 서로 결합하거나 `--dry-run`과 함께 사용할 수 없습니다. 중복된 `--scope`, `--review` 또는 `--receipt` 플래그와 초과된 위치 인자는 거부됩니다. 초기화는 동기화된 사본을 포함하여 컨트롤러의 PostgreSQL 데이터베이스(`public.metrics_samples` 및/또는 `public.logs`)에 있는 모든 애플리케이션의 해당 이력을 영구적으로 삭제합니다. 감사 레코드, 동기화 영수증, 로그 파일, 백업 및 원격 데이터베이스는 그대로 유지됩니다. 초기화 이후 대기 중이던 항목이나 새 항목이 나타날 수 있습니다.

2분 이내에 동일한 세션 및 범위에서 `--review <uuid>`로 한 번 확인하세요. 시작 전 검증 실패 시 `outcome: "not-started"`를 보고합니다. 확인 응답이 손실되면 CLI는 상태 코드 `1`로 종료하고 `{ scope, outcome: "unknown", receiptCommand }`를 반환합니다. 초기화를 반복하는 대신 동일한 범위에서 `--receipt <uuid>`로 상태를 확인하세요.

### `omnitron health-check [app]` {#omnitron-health-check-app}

애플리케이션이 보고한 상태, 선언된 준비 상태(readiness) 및 HTTP/TCP 가용성을 확인합니다. 프로세스가 살아 있거나 HTTP 200을 반환하더라도 실패한 애플리케이션 상태 점검 결과를 재정의할 수 없습니다. 애플리케이션 이름을 지정하지 않으면 모든 로컬 애플리케이션과 선언된 스택 인프라를 포함합니다.

동일한 구조화된 보고서를 얻으려면 `omnitron --json health-check [app]`을 사용하세요. 사람용 출력 모드와 JSON 모드 모두 하나라도 저하됨 또는 비정상인 점검 항목이 있으면 상태 코드 1로 종료되며, JSON 출력에는 개별 점검 항목과 그 원인이 유지됩니다.

### `omnitron discover` {#omnitron-discover}

`OmnitronDiscovery.scanAll`을 통해 로컬 Docker 컨테이너와 등록된 SSH 호스트를 스캔하여 레지스트리에서 아직 추적되지 않는 Omnitron 관리 프로세스 및 컨테이너를 찾아냅니다. 기존 플릿을 편입할 때 유용합니다.

## 스케일링 {#scaling}

### `omnitron scale <app> <count> --process <name>` {#omnitron-scale-app-count---process-name}

실행 중인 부트스트랩 애플리케이션에서 선언된 단일 프로세스 풀의 크기를 조정합니다. 프로세스 이름은 필수이며, 클래식 애플리케이션과 싱글톤 프로세스는 크기를 조정할 수 없습니다. 개수는 양의 안전한 정수(safe integer)여야 합니다. 고정 풀은 1부터 구성된 `maxInstances`(최댓값이 구성되지 않은 경우 선언된 크기)까지 허용합니다. 자동 풀은 선언된 초기 크기를 최솟값으로 유지하며, 구성된 최댓값(생략된 경우 초기 크기의 4배)을 최댓값으로 사용합니다.

이 작업은 재시작 전까지 런타임 멤버십을 변경합니다. 애플리케이션 구성을 다시 쓰지는 않으므로 재시작 시 선언된 크기로 복원되며 자동 스케일링은 계속 활성 상태로 유지됩니다. 결과에는 선택한 풀의 관측된 개수가 보고됩니다. 에이전트용으로 `omnitron --json scale <app> <count> --process <name>`은 요청, 관측 결과 및 `lifetime: "until-restart"`를 반환합니다. 전송된 요청이 타임아웃되거나 결과를 알 수 없는 경우 재시도하기 전에 해당 풀을 먼저 점검하세요.

오너(owner)는 `processPoolResize@1`을 알려야(advertise) 합니다. 이전 버전의 오너는 애플리케이션을 변경하지 않고 요청을 거부합니다. 백엔드만 업데이트해서는 실행 중인 오너에 이 기능이 추가되지 않습니다.

## 진단 {#diagnostics}

### `omnitron doctor` {#omnitron-doctor}

전체 설치 환경을 한 번에 점검하여, 문제를 식별하는 근거와 이를 해결하는 명령어를 함께 보고합니다.

스키마가 유실된 데몬도 RPC에는 문제없이 응답하기 때문에, 데몬을 거치지 않고 데이터베이스를 직접 읽습니다.

**검사 대상.** 모든 진단 결과의 `id`는 해당 영역 이름으로 시작하므로, 이 표는 출력에 사용되는 목록과 동일합니다:

| 영역 | 검사 내용 |
| ---- | ---------------- |
| `daemon` | 응답 여부, 응답 속도, 최근 재시작 여부, 메트릭 집계 여부 |
| `app` | 관리되는 앱과 하위 프로세스, 그리고 선언된 포트와 실제 응답 포트 비교 |
| `disk` | 인스턴스 파일 시스템의 여유 공간 및 Linux RAID 또는 NVMe 상태. [스토리지 경고 검사하기](./diagnostics.md#host-storage-health). |
| `infra` | 인프라 컨테이너, 네이티브 프로브 최신 상태(`infra.health-probe`), 스토리지/MinIO 용량 여유분 및 작업 정책 적용 범위(`infra.minio-capacity`, `infra.storage-reserve`, `infra.storage-job`, `infra.volume-capacity`, `infra.volume-comparison`), 게시된 포트, 그리고 스택에서 분리된 컨테이너 |
| `db` | 연결 가능 여부, 데몬에 필요한 테이블, 보류 중인 마이그레이션, `public.logs` 및 `public.metrics_samples` 테이블 크기/비대화(bloat) 상태(가장 오래된 행의 경과 시간 및 `omnitron telemetry reset --scope <metrics\|logs> --dry-run` 미리 보기 안내 포함) |
| `build` | 빌드 결과물보다 최신인 소스, 한 번도 빌드되지 않은 소스, 실행 중인 빌드보다 오래된 데몬 |
| `webapp` | 콘솔 제공 여부 및 프록시의 데몬 연결 가능 여부 |
| `logs` | 당일 오류 중 단일 메시지가 지배적인 경우, 단일 메시지는 아니지만 반복이 지배적인 경우, 로그 라인이 중복 저장되는 경우, 작업이 제한 없이 재시도되는 경우 |
| `alerts` | 표현식이 절대 트리거될 수 없는 활성화된 경고 규칙 |
| `metrics` | CPU 또는 메모리 측정값이 전혀 수신되고 있는지 여부 |
| `project` | 등록된 모든 프로젝트의 설정(데몬이 아닌 파일에서 직접 읽음) |
| `auth` | 자격 증명 없이 응답하는 RPC 메서드 및 이 호스트 외부에서 데몬에 접근 가능한지 여부 |
| `doctor` | 자체 실행 중 실패한 검사(누락이 조용히 묻히지 않도록 함) |

| 옵션 | 동작 |
| ------ | ------ |
| `--json` | 기계 판독 가능 출력(아래 참조) |
| `--volumes-only` | 요청 시 마운트된 볼륨 검사(소켓 핑거프린트, 디바이스 및 파일 시스템 ID별로 그룹화하며 `capacityVaries` 감지) |
| `--compare-volumes <file>` | 현재 마운트된 볼륨 관찰 결과를 저장된 `--volumes-only` JSON 스냅샷과 비교 |
| `--storage-job <file>` | 공간을 예약하거나 쓰기를 검증하지 않고(`data.jobCoverage`, `writeVerified: false`, 불완전한 적용 범위 시 `infra.storage-job` 결과 보고), `OmnitronInfra.observeStorage()`를 기준으로 로컬 `StorageJobPolicy` JSON(`<= 128 KiB`, 호출자 소유, 링크/그룹/기타 사용자 쓰기 권한 없음, `--compare-volumes`와 상호 배타적) 확인 |

심각도가 `error`인 항목이 하나라도 있으면 종료 코드 `1`을 반환하므로 CI 게이트로 활용할 수 있습니다.

**"문제 없음"의 의미.** 실행할 수 없는 검사는 실행 후 문제가 발견되지 않은 검사와 별도로 보고됩니다:

```
[?] 5 area(s) not examined:
      db.pending-migrations — not checked: whether every migration
        has been applied — the database stopped answering
      ...
```

데이터베이스에 연결할 수 없으면 5개의 검사가 함께 중단되고, 데몬이 응답하지 않으면 7개의 검사가 중단됩니다. 해당 섹션이 없다면 조용한 누락과 정상 결과가 동일하게 출력되어 운영자를 정반대 방향으로 이끌게 됩니다.

`--json`에서는 동일한 구분이 두 개의 필드로 나타납니다:

```json
{
  "ok": false,
  "complete": false,
  "worst": "error",
  "findings": [ { "id": "db.unreachable", "severity": "error", "title": "…",
                  "evidence": ["…"], "remedy": "…" } ],
  "skipped":  [ { "id": "logs.*", "reason": "not checked: … — the database stopped answering" } ]
}
```

`ok`는 "발견된 문제가 없음"을 의미하고, `complete`는 "모든 항목을 검사함"을 의미합니다. `ok`만 확인하는 게이트는 정상적인 설치 환경과 검사되지 않은 설치 환경을 구별할 수 없습니다.

진단 결과는 `db.unreachable`, `app.port-unreachable`, `infra.detached`, `build.stale-sources`, `auth.anonymous-surface`, `logs.retry-loop`, `project.config-unloadable` 등과 같은 안정적인 `id`를 갖습니다. `skipped` 항목에는 해당 검사가 보고했을 ID가 표시되며, 검사가 여러 항목을 보고하는 경우 `prefix.*` 형태로 표시됩니다.

`project.config-unloadable`은 실제로 문제가 발생하기 전에 미리 알아둘 가치가 있습니다. 데몬은 로드할 수 없는 설정을 만났을 때 앱 없이 시작하는 대신 시작 자체를 거부하므로, 이 진단 결과는 해당 프로젝트 디렉터리에서 `omnitron up`을 실행했을 때 실패하면서 알려주는 내용과 같습니다. 몇 시간 전에 로드한 설정을 유지하고 있는 데몬은 그사이에 파일이 편집되었는지 알 수 없기 때문에, 이 검사는 데몬에 질의하지 않고 파일을 직접 읽습니다.

### `omnitron storage roots` {#omnitron-storage-roots}

선택적 컨트롤러 스토리지 일괄 예약을 위한 인스턴스 로컬 파일 시스템 식별자(`device` + `inode`)를 미리 보거나 저장합니다(`OMNITRON_STORAGE_VM_ROOT`, `OMNITRON_STORAGE_BACKING_ROOT`, `OMNITRON_STORAGE_SCRATCH_ROOT`를 통해 시드 가능):

```bash
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --check
omnitron storage roots --vm /var/lib/vm --backing /mnt/backing --scratch /mnt/scratch --review <digest>
```

네이티브 로컬 호스트를 직접 대상으로 지정하려면 `--native`를 추가합니다. 가상 루트가 구성된 관리형 마스터 데몬에서는 이러한 루트가 [컨트롤러 메트릭 예약 보호](./observability.md#virtual-host-reserve-protection)도 활성화합니다. 자세한 내용은 [스토리지 루트 및 일괄 예약](./infrastructure.md#storage-roots-and-batch-reservations)을 참조하세요.

### `omnitron inspect <app>` {#omnitron-inspect-app}

앱에 대한 심층 진단을 수행합니다 — 노출된 서비스, 메모리 세부 내역, 대기 중인 요청을 확인합니다.

| 옵션 | 동작 |
| ------ | ------ |
| `--graph` | 메모리/서비스 대신 실시간 DI 의존성 그래프 렌더링 |
| `--format <mermaid|dot|json>` | 그래프 형식(기본값 `mermaid`) |
| `--focus <token>` | 그래프를 하나의 토큰과 그 클로저(closure)로 제한 |
| `--direction <ancestors|descendants|both>` | 클로저 방향(기본값 `both`) |

### `omnitron exec <app> <service> <method> [args...]` {#omnitron-exec-app-service-method-args}

관리되는 앱에서 RPC 메서드를 호출합니다:

```bash
omnitron exec api users findById u_42
```

인수는 JSON 형식으로 보이면 JSON으로 파싱되고, 그렇지 않으면 문자열로 처리됩니다.

### `omnitron env <app>` {#omnitron-env-app}

애플리케이션의 최종 결정된 환경 변수(프로젝트, 스택 및 앱별 재정의를 병합한 결과)를 표시하며, 시크릿 값은 기본적으로 마스킹 처리됩니다. `--json`을 지원합니다.

| 옵션 | 동작 |
| --- | --- |
| `--reveal` | 시크릿 값을 평문으로 표시(`admin` 전용; `OmnitronDaemon.revealEnv`를 호출하고 감사 추적에 항목을 기록함) |

## 원격 데몬 {#remote-daemons}

로컬 노드와 원격 노드에 동일한 [역할 및 프로세스 확인](#check-a-running-node) 방법을 사용합니다.

| 명령어 | 동작 |
| ------- | ------ |
| `omnitron remote add <alias> <host> [-p port] [-t tags]` | 원격 노드 등록(기본 포트 `9700`) |
| `omnitron remote remove <alias>` | 등록 해제 |
| `omnitron remote list` | 등록된 원격 노드 목록 조회 |
| `omnitron remote status <alias\|uuid> [--health]` | 별칭 또는 등록된 정확한 노드 UUID로 실행 중인 역할, 소유자 관찰 정보 및 애플리케이션 프로세스 검사(제한된 실패 코드와 함께 현재 데몬/앱 상태를 포함하려면 `--health` 전달) |

## 플릿 운영 {#fleet-operations}

모든 원격 노드(및 로컬 데몬)에 걸쳐 집계합니다.

| 명령어 | 동작 |
| ------- | ------ |
| `omnitron fleet status` | 플릿 전체 상태 |
| `omnitron fleet health` | 플릿 전체 헬스 상태 |
| `omnitron fleet metrics` | 플릿 전체 집계 메트릭 |
| `omnitron fleet list` | 하트비트 최신 상태 및 활성 배치 보류(placement-hold) 리비전과 함께 플릿 멤버 목록 조회 |
| `omnitron fleet drain <member-id> [--apply]` | 정확한 엔드포인트 배치 보류 미리 보기(기본값) 또는 설정(실행 중인 프로세스는 계속 유지됨) |
| `omnitron fleet resume <member-id> [--revision <rev>] [--apply]` | 멤버의 하트비트가 최신(`<= 30s`)이고 리비전이 일치할 때 배치 보류 미리 보기 또는 해제 |
| `omnitron fleet release-offline <member-id> [--revision <rev>] [--apply]` | 오프라인 멤버의 배치 보류 미리 보기 또는 해제 및 오프라인 상태로 표시(`admin`) |
| `omnitron fleet verify-assets --local --request <file> --request-sha256 <sha256> --receipt <file> --receipt-sha256 <sha256>` | 고정된(pinned) 요청 및 영수증 바이트를 기준으로 이전에 게시된 로컬 정적 애셋 풀 검증 |
| `omnitron fleet rollout system-preview <inboxId> --manifest <digest> --review <digest> --project <name> --stack <name>` | 워크로드를 중단하지 않고 직접 Linux 시스템 전환 및 저장된 롤백 부팅 미리 보기 관찰 |
| `omnitron fleet rollout system-transition <operation> <inboxId>` | Linux 시스템 전환 실행 또는 검사(`prepare`, `apply`, `recover`, `observe-prepare`, `observe`, `observe-external`, `status`); `observe-external`은 시도되지 않은 schema-5 계획에서 독립적으로 완료된 직접 설치를 조정하기 위해 호스트의 수락된 `runtime update status --journal` 영수증 다이제스트에서 얻은 `--review <sha256>`를 필요로 함 |
| `omnitron fleet rollout system-seal <review\|seal\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> [--seal-review <sha256>]` | 교체를 시작하지 않고 독립적으로 검증된 운영자를 통해 미확인 직접 Linux 준비를 봉인(seal) |
| `omnitron fleet rollout system-revalidate <review\|apply\|observe> <inboxId> --manifest <sha256> --recipient-review <sha256> --revision <n> --host-review <sha256> --operator-inbox <uuid> --operator-manifest <sha256> --operator-recipient <sha256> --seal-review <sha256> --renewal-inbox <uuid> --renewal-manifest <sha256> --renewal-recipient <sha256> [--revalidation-review <sha256>]` | 독립적인 갱신 운영자를 통해 봉인된 보존 스택 실행 선택의 일회성 갱신을 검토, 1회 적용 또는 관찰 |
| `omnitron fleet rollout receiver-completion <review\|complete\|inspect> <inboxId> --manifest <sha256> --review <sha256> --inspector <uuid> --inspector-manifest <sha256> --inspector-review <sha256> [--completion <sha256>]` | 독립적으로 설치된 검사기(inspector)를 사용하여 미해결 수동 수신기(passive receiver) 설치 완료 또는 검사 |
| `omnitron fleet rollout user-enrollment <file>` | `userDeploymentPolicy`를 구성하기 전에 등록된 Linux 사용자 관리자를 읽기 전용으로 검사 |
| `omnitron fleet rollout user-operator <file> [--review <digest>] [--inspect]` | 활성화 없이 검토된 Linux 사용자 관리자 운영자 아카이브를 배치하거나 검사 |
| `omnitron fleet rollout user-pair-prepare <file> --review <digest>` | 등록된 Linux 사용자 관리자를 관찰하고 별도 승인을 위한 계획 반환 |
| `omnitron fleet rollout user-pair-import <file> --review <digest> [--inspect]` | 검토된 사용자 관리자 계획을 적용하지 않고 등록된 수신자에게 전달 |
| `omnitron fleet rollout user-pair <operation> --command-id <digest>` | 승인된 정확한 사용자 관리자 명령을 1회 실행(`execute`)하거나 관찰(`observe`) |

등록된 Linux 시스템의 경우 [전달 및 전환](./cluster.md#linux-system-delivery)을 따르세요.
애플리케이션 애셋에 대해서는 [게이트웨이 스테이징 및 게시](./releases.md#prepare-gateway)를 참조하세요.

## 클러스터 (리더 선출) {#cluster-leader-election}

| 명령어 | 동작 |
| ------- | ------ |
| `omnitron cluster status` | 확인된 권한, 사유, 임대(lease) 최신 상태, 에포크(epoch) 및 수신자 제한(recipient-fenced) 작업. `--json` 지원 |
| `omnitron cluster step-down` | 관리자 권한으로 현재 임대 해제 |

클러스터 작업을 수행하려면 데몬 설정에 `cluster.enabled: true`가 필요합니다.

## 시크릿 (저장 시 암호화) {#secrets-encrypted-at-rest}

| 명령 | 동작 |
| ------- | ------ |
| `omnitron secret set <key>` | 숨겨진 터미널 입력 또는 stdin을 사용하여 시크릿 저장 |
| `omnitron secret set <key> --stdin` | 자동화를 위한 명시적 stdin 입력 |
| `omnitron secret get <key>` | 복호화된 시크릿 읽기 |
| `omnitron secret list` | 모든 키 나열 (값은 숨김) |
| `omnitron secret delete <key>` | 시크릿 삭제 |
| `omnitron secret sync-probe-netrc <name> --key <key>` | [제한된 JSON-RPC 상태 확인](./infrastructure.md#bounded-jsonrpc-probes)을 위해 단일 볼트 JSON 시크릿 `{ "user", "password" }`에서 `$OMNITRON_HOME/probe-netrc/<name>/health.netrc`(`0700` 내부의 `0600`)를 원자적으로 구체화(materialize)하거나 순환(rotate) |

`secret sync-probe-netrc`는 선택된 활성 로컬 컨트롤러에 연결해 볼트를 한 번 읽고,
`<name>`(`^[a-z0-9][a-z0-9_-]{0,62}$`)과 출력 가능한 ASCII 자격 증명 토큰(`user`의
`"`, `#`, `\`, `:`는 거부)을 검증한 뒤, `0700` 권한의 `.{name}.pending`
스테이징 디렉터리를 통해 동시 쓰기 작업을 직렬화하고, 파일과 상위 디렉터리를
`fsync`한 다음 `health.netrc`를 제 위치로 원자적으로 이름 변경(rename)합니다.
심볼릭 링크, 하드 링크, 관리되지 않는 파일, 잘못된 모드/UID 또는 4096바이트를
초과하는 크기는 거부됩니다. 중단된 쓰기 작업은 운영자가 종료 여부를 확인하고
스테이징을 정리할 때까지 새로운 동기화를 차단하는 `.{name}.pending`을 남깁니다.
파일을 직접 바인딩하지 말고 상위 디렉터리를 컨테이너에 읽기 전용으로 마운트하세요.

데몬은 SQLite 상태 저장소에 암호화된 엔벨로프를 저장하며, 기존
`~/.omnitron/secrets.enc`는 레거시 마이그레이션 소스입니다. 볼트에 대한 쓰기 권한은
실행 중인 데몬이 소유합니다. 거부된 RPC 쓰기는 파일을 변경하는 방식으로 폴백하지
않습니다.

값을 생략하면 터미널에서 에코(echo) 없이 입력하거나, stdin을 통해 보안 소스에서
값을 전달할 수 있습니다. 입력은 64 KiB로 제한되며, 마지막 LF 또는 CRLF 하나가
제거됩니다. 빈 입력과 위치 인자/`--stdin` 소스가 충돌하는 경우는 거부됩니다.
위치 인자로 값을 전달하는 방식은 호환성을 위해 유지되지만, 셸 히스토리와 프로세스
인자를 통해 노출될 수 있으므로 경고가 출력됩니다. `secret get`은 의도적으로 값을
출력하므로 해당 출력이 필요한 경우에만 사용하세요.

참조는 프로젝트 구성에 유지하세요(예:
`settings.appEnv.api.API_KEY = { secret: 'service.api-key' }`). 참조는 어떤
애플리케이션이 값을 수신할지 제한합니다. 소스 파일, 프론트엔드 번들 또는 명령
인자에 자격 증명을 넣지 마세요. 저장 시 암호화를 사용하더라도 볼트 암호문구,
상태 백업 및 호스트 계정을 보호해야 할 필요성이 사라지지는 않습니다.

원격 배포는 자격 증명을 명령 인자에 포함하지 않고, Xec의 SSH stdin 채널을 통해
해석된 구성과 마이그레이션 환경을 전송합니다. 기존 배포 리스(lease)가 여전히
이러한 작업을 펜싱(fence)합니다. 노드 구성은 애플리케이션이 컨트롤러와 독립적으로
재시작할 수 있도록 비공개 파일(0600)로 구체화되므로, 해당 호스트의 관리자는 이를
읽을 수 있습니다. 마이그레이션 출력은 공통 진단 마스킹 도구(redactor)를 사용하지만,
애플리케이션 자체도 시크릿 값을 출력하지 않도록 해야 합니다. 실패하거나 중단된
마이그레이션은 자동으로 재시도되지 않으므로, 다시 실행할지 결정하기 전에
원장(ledger)을 확인하세요.

## 배포 {#deployment}

### 프로젝트 배포 — `omnitron deploy [project]` {#stack-deployment-and-rollback}

`omnitron deploy [project]`는 등록된 단일 단계 배포 파이프라인(`OMNITRON_DEPLOYMENT_TARGET`과
대조 확인 — [배포 영수증 검증](./releases.md#deployment-target) 참조) 또는
네이티브로 검토된 불변 릴리스 교체를 실행합니다.

```bash
# Preview or run a registered project deployment workflow
omnitron deploy sample --stack prod --dry-run
omnitron deploy sample --stack prod --prepare --run-id <uuid>
omnitron deploy sample --stack prod --review <digest> --logs

# Prepare an issuer-built release for remote staging
omnitron deploy sample --stack prod --prepare \
  --build-run <id> --source <path> --release-root <path> [--file-transfer <id>]

# Native reviewed immutable release replacement (with optional additive-migration recovery pins)
omnitron deploy sample --stack prod --release <id> --dry-run
omnitron deploy sample --stack prod --release <id> --review <digest> \
  --wait-healthy 120 \
  [--recovery-release <id> --recovery-run <run-id> --recovery-probe <sha>]
```

또한 `omnitron stack start <project> <stack> --release <id>`를 통해 빌드된
릴리스를 직접 배포하거나 롤백할 수도 있습니다. 이전 릴리스로 되돌릴 때도 이전
ID를 사용하여 동일한 검토 워크플로를 따릅니다. 로컬 스택의 경우
[로컬 스택 고정](./releases.md#pin-a-local-stack)을 참조하세요.

`omnitron deploy app`과 `omnitron rollback`은 유지된 거부(retained refusal)
동작을 합니다. 기존의 앱별 경로로는 요청된 버전을 설치하거나 이전 아티팩트를
복원할 수 없었기 때문에, 애플리케이션을 변경하지 않고 0이 아닌 종료 코드로
종료됩니다. 이에 대응하는 RPC 변경 요청 역시 데이터베이스나 프로세스를 변경하기
전에 거부됩니다.

### `omnitron deploy build <app>` {#omnitron-deploy-build-app}

애플리케이션 아티팩트를 전송하거나 시작하지 않고 빌드만 수행합니다. 소스 커밋,
매니페스트 및 게이트를 포함한 릴리스를 빌드하려면 `omnitron release build`를
사용하세요.

## Tor {#tor}

### `omnitron tor [project] [stack]` {#omnitron-tor}

이 머신의 모든 Tor 컨테이너에 대한 Tor 히든 서비스 어니언 주소를 표시하거나,
단일 `[project]` 및 `[stack]`으로 범위를 좁혀 조회합니다. 전역 `--json` 옵션을
지원합니다.

```bash
omnitron tor
omnitron tor sample dev
omnitron --json tor sample dev
```

## 인프라 {#infrastructure}

각 앱의 `omnitronConfig.infrastructure`에 따라 프로비저닝된 인프라
컨테이너(Postgres / Redis / MinIO / 커스텀)를 관리합니다.

| 명령 | 동작 |
| ------- | ------ |
| `omnitron infra up` | 모든 인프라 서비스 프로비저닝 및 시작 |
| `omnitron infra down` | 현재 독립형(standalone) 구성이 소유한 컨테이너를 제거하고 볼륨은 유지합니다. 레거시 `--volumes` 옵션은 거부됩니다. |
| `omnitron infra status [--stack <project>/<stack>]` (별칭 `infra ps`) | 이 호스트를 점검하거나, 등록된 스택을 해석하여 로컬 컨테이너 또는 원격 노드별 관측 결과를 표시합니다. [인벤토리 읽기](./infrastructure.md#readiness-includes-required-service-setup) |
| `omnitron infra logs [service] [-f] [-n N]` | 하나 또는 모든 인프라 서비스의 로그 보기 |
| `omnitron infra psql [database] [--stack project/stack] [-c sql]` | 로컬 스택의 PostgreSQL 셸을 열거나 SQL을 한 번 실행합니다. 이 명령은 클라이언트의 종료 상태를 반환합니다. |
| `omnitron infra redis-cli [--stack project/stack] [--db index] [command...]` | 로컬 스택의 Redis 셸을 열거나 선택한 데이터베이스에서 Redis 명령을 실행합니다. |
| `omnitron infra migrate [app] [--stack <project>/<stack>] [--release <id> --ledger <file>] [--dry-run] [--review <sha256> --request-id <uuid>] [--status <uuid>]` | `--stack`과 함께 사용하면 등록된 스택 소유자(`OmnitronProject`)를 통해 마이그레이션을 검토(`--dry-run`), 실행(`--keep-infrastructure`로 앱을 중지한 후 `--review` + `--request-id` 사용) 또는 점검(`--status`)합니다. 프로그램별 원장을 사용하는 준비된 로컬 릴리스 마이그레이션의 경우 `--release <id> --ledger <file>`을 추가합니다. 독립형(standalone) 에코시스템에서 `--stack` 없이 사용하면 워크스페이스의 `pnpm run migrate` 스크립트를 의존성 순서대로 실행합니다. [데이터베이스 마이그레이션](./migrations.md#preview-and-diagnosis)을 참조하세요. |
| `omnitron infra reset --yes` | 기존 볼륨을 사용하여 소유된 컨테이너를 재생성합니다. |

직접적인 인프라 변경 작업에는 독립형(standalone) 설치가 필요합니다. 명명된 스택을 선언하는 프로젝트의 경우 프로젝트 및 스택 수명 주기를 사용하여 컨테이너를 프로비저닝하거나 제거하세요. 등록된 노드는 클러스터 수명 주기 프로토콜을 통한 승인(admission)이 필요합니다. 직접 컨테이너 작업은 소유권을 검증하고 제거 전에 관측된 Docker ID를 사용합니다.

## 파이프라인 (Xec 자동화) {#pipelines-xec-automation}

| 명령 | 동작 |
| ------- | ------ |
| `omnitron pipeline check <file>` | JSON 정의와 의존성 그래프를 오프라인으로 검증 |
| `omnitron pipeline list` | 모든 파이프라인 나열 |
| `omnitron pipeline show <id>` | 단일 정의와 현재 리비전 점검 |
| `omnitron pipeline save <file> [--id <id> --expected-revision <sha256>]` | JSON 정의를 생성하거나, 동시 편집을 덮어쓰지 않고 검토된 리비전을 교체 |
| `omnitron pipeline run <id> --prepare [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 실행하지 않고 안정적인 검토 요청을 영속화(persist) |
| `omnitron pipeline start <runId> --expected-digest <sha256>` | 준비된 요청을 한 번 점유(claim)하여 시작 |
| `omnitron pipeline resume <runId> --expected-digest <sha256>` | 완료된 작업을 다시 실행하지 않고 검토된 체크포인트를 이어서 진행 |
| `omnitron pipeline reconcile <runId>` | 새 작업을 디스패치하지 않고 원격 실행 영수증 점검 |
| `omnitron pipeline run <id> [--run-id <uuid>] [--expected-revision <sha256>] [--params-file <file>]` | 현재 리비전을 읽고 실행을 위해 제출 |
| `omnitron pipeline status <runId> [--json] [--output] [--shell-receipt [sha256]]` | 단계(step), 시도(attempt), 상태, 단계별 `· remote command <unconfirmed\|completed>` 결과, `cancelling`/`cancelled`/`interrupted` 실행에 대한 원격 작업 경고, 보존된 출력 및 선택적 셸 영수증 검증을 점검 |
| `omnitron pipeline cancel <runId>` | 취소를 요청하고 소유된 실행을 대기합니다(재시도 전에 원격 작업을 확인하라는 경고를 표시하며, `status`를 출력하고 `unconfirmed` 단계에 대해 경고합니다. RPC 응답이 손실되거나 실패한 경우 `getRunStatus`를 읽어 `{ runId, outcome: 'unconfirmed', observedStatus }`를 출력하고 종료 코드 `1`로 종료합니다) |

모든 파이프라인 RPC 메서드에는 `admin` 권한이 필요합니다. 매개변수는 소스 치환이 아니라 데이터입니다. 실패, 취소 및 중단된 실행은 0이 아닌 status 명령 종료 코드를 생성합니다. 정의, 제한 사항 및 복구 동작은 [Xec 자동화](./automation.md)를 참조하세요.

## 백업 {#backups}

| 명령어 | 동작 |
| ------- | ------ |
| `omnitron backup create [database]` | 단일 데이터베이스를 백업하거나, 인수가 없으면 로컬에 프로비저닝된 모든 스택 데이터베이스를 백업합니다 |
| `omnitron backup artifact storage-objects --project <name> --stack <name> --bucket <name>` | 단일 버킷의 현재 객체 콘텐츠를 캡처합니다 |
| `omnitron backup artifact tor-keys --project <name> --stack <name>` | 단일 스택의 onion ID를 캡처합니다 |
| `omnitron backup full` | 이 호스트의 스택 데이터베이스, 선언된 MinIO 버킷, Tor 키 및 데몬 상태를 순회하여 백업합니다 |
| `omnitron backup list` | ID, 스택, 대상 및 버킷과 함께 백업 목록을 조회합니다 |
| `omnitron backup restore <id>` | 기록된 원본 위치로 복원합니다 |
| `omnitron backup schedule <target> <cron>` | 단일 데이터베이스, `all` 데이터베이스 또는 `full` 실행을 예약합니다 |
| `omnitron backup schedules` | 구성된 예약, 최근 실행 결과 및 다음 실행 일정을 표시합니다 |
| `omnitron backup unschedule <target>` | 예약을 제거합니다 |

반복되는 `all` 또는 `full` 실행에서 특정 로컬 데이터베이스를 제외하려면, 해당 예약을 소유한 데몬에 [예약 데이터베이스 제외](./configuration.md#scheduled-database-exclusions)를 구성하십시오. `omnitron backup schedules`는 수동 백업만 가능한 데이터베이스를 식별해 표시합니다. 이 명령어의 JSON 출력에는 로드된 `scheduledDatabaseExclusions`와 각 실행의 `excludedDatabases`가 포함됩니다. 수동 `omnitron backup create catalog/dev/cache` 명령어는 여전히 선택한 데이터베이스를 캡처합니다.

리소스 백업에는 프로젝트와 스택을 명시적으로 지정하십시오. 애플리케이션 라이터(writer)가 중지된 상태에서 유지되는 인프라도 계속 지정할 수 있습니다. 데몬은 컨테이너 소유권을 확인하고 불변 ID를 사용합니다. 아카이브 인덱스는 프로젝트, 스택 및 버킷을 기록하며, 복원 시 원본 위치를 사용할 수 없는 경우 다른 스택을 선택하지 않고 요청을 거부합니다. 원본 메타데이터가 없는 레거시 아카이브는 적격한 로컬 대상이 정확히 하나만 있어야 합니다. 레거시 객체 아카이브는 `storage` 버킷을 가리킵니다.

```sh
omnitron backup artifact storage-objects --project acme --stack prod --bucket uploads --json
omnitron backup artifact tor-keys --project acme --stack prod
omnitron backup list
omnitron backup restore <id>
```

백업 생성과 복원에는 관리자 권한이 필요합니다. CLI와 Console 클라이언트는 `OmnitronBackups` Netron 계약을 공유하며, `createArtifactBackup`은 `{ project, stack, kind: 'storage-objects', bucket }` 또는 `{ project, stack, kind: 'tor-keys' }`를 인수로 받습니다.

`full` 실행은 선언되지 않은 버킷 인벤토리와 실패를 포함해 각 대상을 독립적으로 보고합니다. 이는 요청을 수신한 데몬에 프로비저닝된 리소스를 대상으로 하며, 원격 데몬에는 자동으로 연결하지 않습니다. MinIO 버킷 인벤토리는 스택에 선언된 `buckets`에서 가져옵니다. 명시적 아티팩트 캡처에서는 동일한 프로비저닝 서비스의 다른 버킷을 지정할 수 있습니다.

객체 콘텐츠는 제한된 동시성으로 공유 백업 파이프라인을 통해 스트리밍됩니다. 각 작업은 전용 자격 증명 디렉터리를 소유하므로 자격 증명이 호스트 명령어 인수에 노출되지 않습니다. 스냅샷은 전송 및 아카이브 검증이 완료된 후에만 게시됩니다. 복사 중 인벤토리가 변경되거나, 지원되지 않는 객체 이름 또는 이식 가능한 파일 시스템에서 충돌하는 이름이 발견되면 명시적인 실패가 발생합니다.

이러한 객체 아카이브는 S3 버전 기록, 정책, 객체 메타데이터 또는 태그가 아닌 현재 바이트 데이터만 보존합니다. `full` 실행은 서비스 간 원자적 스냅샷이 아닙니다. 애플리케이션 일관성이 필요한 경우 라이터를 일시 중지(quiesce)하십시오. 복원은 아카이브된 키를 덮어쓰고 다른 키는 그대로 유지하며 기존 버킷이 존재해야 합니다. 복원이 중단된 경우 라이터를 재개하기 전에 대상 상태를 조정하십시오.

데이터베이스 덤프는 로컬 프로세스, 압축, 파일 쓰기 및 게시 전체에 대해 하나의 데드라인과 전용 스테이징 파일을 사용합니다. 기본 데이터베이스 전송 제한 시간(budget)은 덤프 또는 복원당 30분입니다. [데이터베이스 백업 정책](./configuration.md#database-backup-policy)에 설명된 대로 각 데몬에서 이를 구성하십시오. 대상 파일은 배타적으로 생성되므로 기존 파일을 덮어쓰지 않습니다. 게시 성공이 확인되기 전에 파일 내용과 상위 디렉터리가 동기화됩니다. 게시 또는 인덱싱을 확인할 수 없는 경우, 완성된 대상 파일은 그대로 유지되며 오류 메시지에 해당 파일과 불확실한 상태가 표시됩니다. 작업을 다시 시도하기 전에 해당 경로와 백업 인덱스를 검사하십시오.

기존 `.meta.json` 레코드는 SQLite 인덱스가 동일한 ID와 메타데이터를 영구적으로 확인한 후에만 제거됩니다. 데이터베이스 오류, 레코드 충돌 또는 파일 제거 실패가 발생하면 나중에 다시 시도할 수 있도록 원본이 유지됩니다. 이는 인덱스를 보호하기 위한 동작이며, 아카이브로 애플리케이션 데이터를 복원할 수 있는지 검증하는 것은 아닙니다.

실패한 요청, 부분 캡처 및 빈 캡처 실행은 0이 아닌 CLI 종료 상태를 반환합니다. 복원 및 예약 변경 작업에는 명시적인 승인 응답이 필요합니다. 읽기 명령어는 누락된 진단 데이터와 빈 인덱스를 구분하며, 백업이나 예약이 없는 경우에도 보호되지 않은 스택을 표시합니다. 이전에 실패한 예약 실행은 그 외에 정상적인 상태 조회에서도 경고로 남아 있습니다.

`omnitron backup schedules`는 예약 및 최근 실행 결과와 함께 유효 데이터베이스 전송 제한 시간과 `databaseFreshness`(`source: 'postgres-index'`, 인벤토리에 등록된 로컬 PostgreSQL 데이터베이스를 `withinSchedule`, `overdue`, `missing`, `unscheduled`, `excluded`, `unconfirmed`로 분류하고 `unreachableStacks` 및 `inventoryIncomplete`를 포함하며 `omnitron backup list`에도 포함됨)를 보고합니다. `--json`은 동일한 진단 데이터를 반환합니다. 만료된 제한 시간은 실패한 작업으로 처리되며, 성공한 부분 백업으로 간주되지 않습니다. PostgreSQL 복원은 개인 `psql` 시작 파일을 무시하고 첫 번째 SQL 오류에서 중지됩니다. SQL 오류나 시간 초과 모두 대상에 이미 적용된 구문을 롤백하지 않습니다. 즉, 복원은 단일 트랜잭션이 아닙니다. 라이터를 계속 중지한 상태로 두고 대상을 검사한 뒤 다시 복원할지 다른 방법으로 복구할지 결정하십시오.

로컬 Docker 클라이언트가 종료되었다고 해서 컨테이너 내부의 명령어가 중지되었음이 증명되는 것은 아닙니다. 파이프라인은 종료되었다고 단정하는 대신 미해결 정리 상태를 보고합니다. 데이터베이스 제한 시간은 이 데몬의 각 PostgreSQL 덤프 또는 복원에 적용되며, S3 전송과 Tor 아카이브에는 별도의 제한이 있습니다. 데이터베이스별 재정의(override) 및 컨테이너 내부 exec 종료 검증은 구현되어 있지 않습니다.

### 단일 작업 검사 및 조정 {#backup-operation-recovery}

**Omnitron 0.4.13부터 사용할 수 있습니다.** 이 명령어들은 기존 `OmnitronBackups` 작업 계약을 노출합니다. 컨트롤러와 동일한 영수증(receipt)을 사용하며, 별도의 CLI 작업 레지스트리는 없습니다.

```sh
omnitron backup operations --json
omnitron backup operations <operation-uuid> --json
omnitron backup reconcile <operation-uuid> --revision <inspected-revision> --json
omnitron backup cancel <operation-uuid> --revision <inspected-revision> --json
```

`omnitron backup operations`는 완료되지 않은 백업 및 복원 시도를 나열합니다. 전체 UUID를 지정하면 종료 기록을 포함하여 해당 시도를 조회합니다. 검사는 읽기 전용입니다. 취소 및 조정에는 관리자 권한과 검사한 정확한 리비전이 필요합니다. 오래된(stale) 리비전은 최신 리비전을 가져와 작업을 반복하지 않고 즉시 실패합니다.

`reconcile`은 동일한 실행을 관찰할 뿐이며, 덤프나 복원을 다시 실행하지 않습니다. `cancel`은 소유자에게 해당 시도를 중지하도록 요청하고 제한된 시간 내에 확인 응답을 기다립니다. 성공적인 조정이라도 **실패(failed)**한 백업을 반환할 수 있는데, 이는 아카이브가 생성되었다는 뜻이 아니라 실행이 중지되었음이 확인되었다는 의미입니다. 완료되지 않았거나 알 수 없는 결과는 0이 아닌 종료 코드와 `BACKUP_OUTCOME_UNCONFIRMED`를 반환하며, JSON 오류에 전체 영수증이 포함됩니다. 검토되지 않은 시도는 리소스 점유(claim)를 유지합니다. 두 명령어 모두 불완전한 아카이브를 승격하거나 생성이 확인되지 않은 컨테이너 ID를 임의로 만들어내지 않습니다.

`982499fb`로 빌드된 백엔드에서는 만료된 데이터베이스 전송에 `BACKUP_DEADLINE_EXCEEDED` 코드가 포함됩니다. 조치를 취하기 전에 `state`를 확인하십시오. `failed` 영수증은 실행이 종료되었음을 확인해 줍니다. `unknown` 영수증은 제한 시간이 경과했으며 실행에 대해 여전히 조정이 필요함을 의미합니다. 작업 UUID는 영수증을 전송 단계 및 아카이브 바이트 수가 포함된 데몬 진단 정보와 연결합니다. 이전 빌드에서 영수증이 `BACKUP_FAILED`만 보고하는 경우, 일치하는 예약 실행 또는 데몬 오류를 조회하십시오.

### 알 수 없는 백업 검토 {#backup-unknown-review}

**Omnitron 0.4.13부터 사용할 수 있습니다.** 실행기 조정(reconciliation)으로 데이터베이스 백업의 결과를 확정할 수 없는 경우, 관리자는 `omnitron backup acknowledge`를 사용하여 이전 백업의 성공, 실패 또는 중지 여부를 단정하지 않고도 새 백업을 허용할 수 있습니다.

```sh
omnitron backup acknowledge <operation-uuid> \
  --revision <inspected-revision> \
  --reason "Lost execution acknowledgement; permit a new read-only backup" --json
```

이 명령어는 인증된 행위자, 사유, 타임스탬프 및 검토된 리비전을 원본 영수증에 기록합니다. 상태는 `unknown`으로 유지되며, 완료 증거나 인증된 아카이브는 생성되지 않습니다. 기존 아카이브와 미해결 스테이징 파일은 그대로 유지됩니다. 이전 작업 ID는 다시 실행할 수 없습니다. **새로운** 백업 ID가 데이터베이스를 점유할 수는 있지만, 네이티브 조정을 통해 이전 실행이 중지되었거나 존재하지 않음이 확인될 때까지 해당 리소스에 대한 복원 및 기타 영향이 있는 작업은 계속 차단됩니다. 컨트롤러는 해당 시도를 여전히 소유하고 있거나 런타임 핸드오프를 준비 중인 동안에는 검토를 거부합니다. `backup operations`는 검토된 알 수 없는 시도도 계속 표시합니다.

0 종료 상태는 검토가 커밋되었다는 것만 확인합니다. 응답이 중단된 후에는 최신 리비전으로 결정을 반복하지 말고 원본 영수증을 검사하십시오. 취소와 조정은 각각 고유한 결과 확인 절차를 유지합니다.

이 RPC 이전 버전의 컨트롤러의 경우, `--offline` 옵션이 동일한 작업 저널을 사용합니다. 이 옵션을 사용하려면 정상적인 수명 주기를 통해 모든 관리 대상 서비스가 중지되어 있어야 하고, 기록된 소유자의 정상 종료 및 네이티브 프로세스 증거가 있어야 하며, 선택된 런타임이 백업 검토를 지원해야 합니다. 이 명령어는 서비스를 **직접 중지하지 않습니다**. 이 경로를 사용하기 전에 유지보수 시간과 롤백 계획을 준비하십시오. 이를 지원하는 컨트롤러에서는 일반 온라인 명령어를 사용할 때 서비스를 중지할 필요가 없습니다.

검토가 기록되면 런타임 선택, 백엔드 교체 및 복구 과정에서 해당 기록과 복원 제한을 유지할 수 없는 컨트롤러는 거부됩니다. 애플리케이션 릴리스나 실행 소유자가 이전 버전으로 돌아가더라도 롤백 시 호환되는 백엔드를 유지해야 합니다. 이는 누락된 실행 영수증을 복구하는 것이 아니라 허용(admission) 여부에 대한 결정입니다.

예약은 데몬 재시작 후에도 유지되지만, 데몬이 중지되어 있는 동안에는 실행되지 않습니다. 활성 캡처, 복원 및 예약된 보존 작업은 백엔드 핸드오프를 차단합니다. 핸드오프 준비 단계에서는 예약 허용을 일시 중지하며, 핸드오프가 중단되면 유지된 예약을 다시 활성화합니다.

Omnitron 0.4.9부터는 명시적인 `OmnitronBackups.deleteBackup` 작업도 펜싱(fencing)합니다. 아카이브 제거는 비동기로 수행되므로 대용량 파일 삭제가 RPC나 하트비트를 멈추지 않습니다. 단일 아카이브의 복원과 삭제는 직렬화되며, 서로 다른 아카이브는 독립적으로 유지됩니다. 삭제는 파일과 인덱스 항목이 모두 제거된 후에만 승인 응답을 반환합니다. 실패 시 다시 시도하기 전에 보고된 ID를 검사하십시오. 인덱스에 미완료 정리 상태가 남아 있는 동안 파일은 이미 삭제되었을 수 있습니다. 목록 조회 명령어는 해당 삭제를 암묵적으로 완료하지 않습니다.

## Kubernetes {#kubernetes}

| 명령어 | 동작 |
| ------- | ------ |
| `omnitron k8s pods [namespace]` | Kubernetes 파드 목록을 조회합니다 |
| `omnitron k8s deploy scale <name> <replicas> [-n namespace]` | 디플로이먼트(deployment)의 레플리카 수를 조정합니다 |

## 노드(인프라 머신) {#nodes-infrastructure-machines}

플리트 작업 및 원격 배포를 위해 물리적/가상 머신을 등록합니다. `remote daemons`와 달리, 노드는 데몬을 실행할 수도 있고 실행하지 않을 수도 있는 SSH 대상입니다.

| 명령어 | 동작 |
| ------- | ------ |
| `omnitron node list` (별칭 `ls`) | 등록된 노드와 마지막으로 관측된 연결 상태입니다. `--json`은 `data.nodes`에 전체 ID를 반환합니다. |
| `omnitron node add ...` | 노드를 등록합니다(아래 플래그 참고) |
| `omnitron node update <id> ...` | 노드를 업데이트합니다 |
| `omnitron node remove <id>` (별칭 `rm`) | 노드를 제거합니다 |
| `omnitron node check [id]` | 연결 상태를 확인합니다(생략 시 모든 노드) |
| `omnitron node ssh-keys` | `~/.ssh/`에서 사용 가능한 SSH 키 목록을 조회합니다 |
| `omnitron node reconcile <node>` | 과거 미검증 메트릭을 검사합니다(관리자 전용) |
| `omnitron node alert-drill <node> [--reconnect]` | 등록된 워커 하나에서 [표시된 테스트 인시던트](./observability.md#alert-drill)를 대기열에 추가하고 검증합니다. 관리자 권한이 필요합니다. |

플리트 자동화에는 `omnitron --json node list`를 사용합니다. 각 노드에는 전체 ID, 엔드포인트, 런타임, 태그 및 가장 최근 상태가 포함됩니다. 상태가 null이면 컨트롤러에 아직 관측 기록이 없다는 뜻입니다. 동일한 명령어는 이전 버전의 컨트롤러에서도 동작합니다.

원시 node-check 결과를 해석하는 브라우저 및 CLI 도구는 `@omnitron-dev/omnitron/node-check`에서 `omnitronFinding`, `NOT_RUNNING`, `NOT_INSTALLED`와 `OmnitronCheck` / `OmnitronFinding` 타입을 임포트할 수 있습니다. 이는 모든 관측 결과를 `'running' | 'not-running' | 'not-installed' | 'unreachable' | 'unread'`로 분류하므로, SSH 타임아웃이나 잘못된 형식의 출력이 `not-installed` 또는 `not-running`으로 오인되지 않습니다.

SSH 키 인증의 경우 노드 레지스트리는 파일 참조 또는 암호화된 개인 키를 보관합니다. 노드를 조회하거나 편집하면 인라인 키에 대해 **Keep stored key**가 표시됩니다. 노드의 호스트, 포트 또는 SSH 계정을 변경할 때는 자격 증명을 명시적으로 선택해야 합니다. 기존 인라인 키는 시작 시 볼트로 이동합니다. 볼트를 사용할 수 없는 경우 복구를 위해 원래 자격 증명이 유지되며 컨트롤러는 보류 중인 마이그레이션을 보고합니다.

`node reconcile`는 `--restore`가 지정되지 않는 한 읽기 전용입니다. 보존된 소스 샘플을 원래 타임스탬프, 값 및 정규화된 레이블을 사용하여 PostgreSQL과 비교합니다. 일치하는 샘플은 재사용되며, 누락된 샘플은 Titan의 내구성 있는 스토리지 트랜잭션을 통해 복원됩니다. 소스는 해당 커밋이 완료된 후에만 증명을 수락합니다.

```bash
omnitron --json node reconcile edge-1
omnitron --json node reconcile edge-1 --restore --pages 20
```

`--pages`의 기본값은 `1`이며 `1..2000` 범위를 허용합니다. 한 페이지에는 최대 256개 항목과 2 MiB가 포함됩니다. JSON 출력에는 개수, 미해결 소스 행 및 `continuation` 객체가 포함됩니다. `--after`, `--through` 및 `--epoch`를 사용하여 해당 `after`, `through` 및 `epoch` 지점부터 재개할 수 있습니다. 승인에 실패한 후에는 동일한 커서로 재시도하십시오. 완료된 복구를 반복해도 새 샘플은 생성되지 않습니다.

소스는 조정(reconciliation) 프로토콜을 지원해야 합니다. 미검증 항목이 없는 이전 버전의 노드는 no-op으로 응답합니다. 누락 구간이 있는 이전 버전의 노드의 경우 호환되는 업데이트 또는 검토된 유지보수 워커를 준비하십시오. 이 명령어는 SSH 코드를 조용히 실행하지 않습니다. [과거 메트릭 영수증 조정](./cluster.md#reconcile-historical-metric-receipts)을 참고하십시오.

### `omnitron node add` 플래그 {#omnitron-node-add-flags}

| 플래그 | 필수 여부 | 기본값 |
| ---- | -------- | ------- |
| `--name <name>` | 예 | — |
| `--host <host>` | 예 | — |
| `--ssh-port <port>` | — | `22` |
| `--ssh-user <user>` | — | `root` |
| `--ssh-auth <method>` | — | `key` (또는 `password`) |
| `--ssh-key <path>` | — | — |
| `--ssh-secret-stdin` | — | 숨겨진 터미널 프롬프트 또는 파이프에서 읽기 |
| `--runtime <node|bun>` | — | `node` |
| `--daemon-port <port>` | — | `9700` |
| `--tags <a,b,c>` | — | — |

`--ssh-secret-stdin`를 사용하면 대화형 터미널에 마스킹된 프롬프트가 표시됩니다. **Enter**를 누르면 비밀번호나 키 암호가 제출되고, **Ctrl+C**를 누르면 노드를 변경하지 않고 취소됩니다. 파이프는 EOF까지 읽으며, 마지막 LF/CRLF 하나는 제거되지만 공백은 유지됩니다. 입력 크기는 64 KiB로 제한됩니다. 시크릿은 절대 명령줄 인수로 전달되지 않습니다.

```bash
omnitron node add --name production --host server.example.org \
  --ssh-key ~/.ssh/id_ed25519 --ssh-secret-stdin
omnitron node update production --ssh-secret-stdin
```

`node update`에서 시크릿은 `--ssh-auth`로 명시적으로 변경하지 않는 한 노드에 등록된 인증 방식에 속합니다. 따라서 기존 키 인증 노드는 `--ssh-auth key`를 반복해서 지정하지 않아도 키 암호를 전달받습니다.

## 웹앱(콘솔 UI) {#webapp-console-ui}

| 명령어 | 동작 |
| ------- | ------ |
| `omnitron webapp build` | React + Vite 번들을 빌드합니다 |
| `omnitron webapp start [-f]` | Console을 시작하고 자동 시작을 활성화합니다. `-f, --force`는 이 인스턴스가 소유한 컨테이너를 명시적으로 교체합니다 |
| `omnitron webapp stop` | 이 인스턴스의 Console을 중지하고 자동 시작을 비활성화합니다 |
| `omnitron webapp status` | 컨테이너 상태와 게시된 주소를 조회합니다 |
| `omnitron webapp open` | Console을 엽니다. 필요한 경우 자동 시작 설정을 변경하지 않고 일시적으로 시작합니다 |

Omnitron 0.4.13은 CLI와 데몬에 대해 단일 Console 수명 주기를 제공합니다. 시작(start) 시에는 서비스 중인 데몬의 로컬 관리자 소켓과 구성된 포트 및 게시 정책을 사용합니다. 상태 조회(status)와 중지(stop)는 Docker를 독립적으로 검사하므로 백엔드에 장애가 발생하더라도 Console 중지를 방해하지 않습니다. 검토된 활성 런타임 업데이트가 진행 중인 경우 해당 영수증이 종료 상태에 도달할 때까지 Console 변경이 예약 보류됩니다. 이러한 로컬 수명 주기 작업은 기본 macOS/Linux 잠금을 사용합니다.

다섯 가지 명령어 모두 전역 `--json`을 지원합니다. 빌드 출력에는 `distPath`와 `durationMs`가 포함되며, 빌더의 하위 프로세스 출력도 캡처됩니다. 시작 명령은 관측된 `running`, `healthy`, `port`, `url` 및 `autoStart`를 보고하고, 중지 명령은 `stopped`와 `autoStart`를 보고합니다. `autoStart`가 null이면 업데이트할 저장된 데몬 구성이 없었다는 의미입니다. 열기(open) 명령은 시스템 브라우저 실행기를 기다린 후 `browserOpened`와 Console을 먼저 시작했는지 여부를 보고합니다.

수명 주기 오류는 `outcome: "not-started"`(예: 데몬이 없는 경우), `"unknown"`(컨테이너 작업이 실패하여 부분적인 변경이 발생했을 수 있는 경우), 그리고 `"applied"`(Console 작업은 완료되었으나 시스템 브라우저를 여는 등의 후속 단계가 실패한 경우)를 구분합니다. `applied` 결과는 롤백되지 않습니다. 재시도하기 전에 `omnitron --json webapp status`로 상태를 확인하십시오.


## 지식 베이스(MCP) {#knowledge-base-mcp}

| 명령어 | 동작 |
| ------- | ------ |
| `omnitron kb mcp` | AI 어시스턴트용 MCP stdio 서버를 시작합니다 |
| `omnitron kb index [--full]` | 지식 베이스를 다시 색인화합니다(`v0.4.49`에서 파서가 `--watch`를 허용하지만 일회성 재색인화만 수행하고 종료됩니다) |
| `omnitron kb status` | KB 색인 상태 및 통계를 조회합니다 |
| `omnitron kb query <question>` | KB에 대한 쿼리를 테스트합니다 |

## 종료 코드 {#exit-codes}

| 코드 | 의미 |
| ---- | ------- |
| `0`  | 성공 |
| `1`  | 일반 실패(데몬 연결 불가, 권한/RPC 오류, 구성 오류, 게이트 실패 또는 차단 요소) |
| `2`  | `JSON_OUTPUT_UNSUPPORTED`, `migrate verify` 체크섬 불일치, `cluster status`에서 `OmnitronCluster` 사용 불가 또는 불완전한 `stack diagnose` / `release status` 증적 |
| `130` | `Ctrl+C`(`SIGINT`)에 의한 중단 |

`--json` 출력과 함께 사용하면 모든 CI 또는 에이전트 파이프라인을 제어하기에 충분합니다.

## 팁 {#tips}

- **`omnitron --json status | jq ...`** — 스크립트로 처리할 수 있는 모든 확인 작업에 jq로 파이프합니다.
- **`omnitron logs my-app -f --grep error`** — 주요 패턴에 대해 실시간 로그 추적을 좁혀서 확인합니다.
- **`omnitron exec my-app users findById '"u_42"'`** — 인수에 따옴표로 감싼 JSON 문자열을 사용하는 점에 유의하십시오.
- **`up` 전에 `omnitron status` 실행** — 이미 실행 중인 항목을 먼저 확인하면 실수로 중복 시작하는 것을 방지할 수 있습니다.
- 에이전트 워크플로에서 **`omnitron --json`** 사용 — 스타일이 적용된 출력은 형식이 안정적이지 않으므로 절대 파싱하지 마십시오.

## 릴리스 {#releases}

`omnitron release`는 프로젝트 및 런타임 커밋에서 아티팩트를 빌드하고 검증합니다. `omnitron release build <project> --issuer <node> --run-id <id>`를 호출할 때 테스트 기준선(baseline)을 확인하기 전에 `--run-id`가 먼저 검증됩니다(유효하지 않거나 비어 있는 ID는 `outcome: 'not-started'` 및 종료 코드 `1`로 즉시 실패합니다). 빌드, 증명(attestation), 아티팩트 스토어 전송 및 보존 명령어에 대해서는 [릴리스 및 검증](./releases.md)을 참고하십시오.

현재 스택 상태, 노드 연결 가능 여부 및 애플리케이션 수를 마지막으로 기록된 배포 정보와 함께 보려면 `omnitron release status <project>`를 사용하십시오. `--json`도 동일한 증적을 제공합니다. 종료 코드 `2`는 보고되지 않은 현재 릴리스 식별자를 포함해 응답이 불완전함을 나타내며, "배포된 항목 없음"으로 해석해서는 안 됩니다. `release list`와 `show`는 컨트롤러 아티팩트와 감사 이력을 설명할 뿐, 해당 아티팩트가 현재 실행 중임을 보장하지는 않습니다.

`omnitron release status <project> --inspect-installed`는 각 스택에 보존된 아카이브, 부트스트랩 및 보고된 프레임워크 빌드에 대한 명시적인 읽기 전용 검사를 추가합니다. 이 작업은 애플리케이션을 재시작하거나 실행 증적을 변경하지 않습니다. 아카이브 SHA-256과 바이트 수는 일치하는 모든 카탈로그 릴리스를 식별하며, 수정 사항, 모호한 일치 항목 및 사용할 수 없는 노드 백엔드도 계속 표시됩니다. JSON은 이러한 결과를 검증된 실행 영수증 및 감사 이력과 분리하여 `installed`에 보관합니다. 부트스트랩이 일치하는 것은 부분적인 확인일 뿐, 설치되거나 로드된 모든 코드에 대한 증명은 아닙니다. 이 작업은 뷰어(viewer) 권한으로도 사용할 수 있으며 노드, 아카이브 및 시간 제한의 적용을 받습니다.

## 추가 운영 명령어 {#additional-operational-commands}

| 명령어 | 동작 및 주요 옵션 |
| --- | --- |
| `omnitron stack account <project> <stack>` | 원격 스택에서 프로젝트의 계정 도구를 실행합니다. `--username`은 계정을 생성하고 생성된 비밀번호를 볼트에 저장하며, `--show`와 `--census`는 이를 조회합니다. `--remove`에는 계정 ID가 필요합니다. 프로젝트에서 역할 모델과 도구 구현을 제공합니다. |
| `omnitron stack maintenance <project> <stack> [action]` | 기본적으로 게이트웨이 유지보수 잠금을 직접 조회합니다(컨테이너 환경 변수를 읽지 않고 전송, 데이터 채널, 명령 및 JSON 오류를 구분합니다). `on --minutes 15`는 제한된 잠금을 설정하고 `off`는 이를 해제합니다(중지된 게이트웨이와 실패한 컨테이너 검사를 구분합니다). 검토된 사용자 쌍 유지보수 작업인 `review`, `hold`, `verify` 및 `release`를 수행하려면 `--json`과 함께 `--user-hold <hex>`를 전달하세요(`--minutes`는 허용되지 않으며, 스택의 선택된 원격 릴리스 및 등록된 수신자에 엄격히 고정됩니다). |
| `omnitron remote restart <alias> <app>` | 등록된 원격 데몬에서 지정한 이름의 애플리케이션을 재시작합니다. |
| `omnitron fleet rollout import <runtimes...>` | 컨트롤러 계정 아래에 봉인된 Linux 빌드를 등록합니다. 동일한 가져오기는 불변 카탈로그 항목을 재사용합니다. |
| `omnitron fleet rollout builds` | 카탈로그 커밋, 아키텍처, Node 버전 및 다이제스트를 나열합니다. `--json`을 지원합니다. |
| `omnitron fleet rollout plan <commit> [nodes...]` | 배치를 저장하고 검증을 시작합니다. `--stage`는 일치하는 카탈로그 빌드를 배포합니다. `--apply`는 모든 노드가 검증을 통과한 후 계획을 제출합니다. `--wait`는 검증 또는 활성화를 추적합니다. 멱등적 제출을 위해 `--request-id <uuid>`를 사용하세요. |
| `omnitron fleet rollout apply <id>` | 계획된 순서대로 검토된 관리형 백엔드 업데이트를 시작합니다. |
| `omnitron fleet rollout status [id]` | 저장된 계획(`Selection revision at preflight <N>` / `preflightSelectionRevision` 포함)과 각 서버의 결과를 읽습니다. 진행 상황을 추적하려면 `--wait`를 사용하세요. |
| `omnitron fleet rollout reconcile <id> [--superseded-by <commit>]` | 불확실한 결과를 현재 노드 증거와 대조하여 확인합니다(더 새로운 봉인 커밋을 기준으로 조정할 때는 `--superseded-by`를 사용하세요). |
| `omnitron fleet rollout import-receiver-catalog\|import-receiver\|receiver\|receiver-completion\|delivery-import\|delivery\|delivery-recipient\|system-seal\|system-revalidate\|inspect-stage-fence\|recover-stage-fence` | 등록된 Linux 시스템 전달, 수신자 승인/완료, 준비 봉인, 일회성 실행 선택 재검증 및 수동 스테이지 펜스 복구 명령어입니다. [Linux 시스템 전달](./cluster.md#linux-system-delivery)을 참조하세요. |
| `omnitron fleet rollout user-enrollment\|user-operator\|user-pair-prepare\|user-pair-import\|user-pair` | Linux 사용자 관리자 읽기 전용 등록, 쌍 전달, 계획 바인딩 및 일회성 상주 핸드오프 명령어입니다. [Linux 시스템 전달](./cluster.md#linux-system-delivery)을 참조하세요. |
| `omnitron fleet publish-assets [node-id] [--local] --request <file>` | 원격 노드 또는 로컬(`--local`)에서 릴리스 간에 불변 정적 자산 풀을 유지합니다. [불변 정적 자산 풀](./releases.md#immutable-static-asset-pools)을 참조하세요. |
| `omnitron retained-bindings identity\|approve\|apply\|revoke` | 레거시 인프라 바인딩의 양방향 Ed25519 + X25519 승인을 위한 로컬 Unix 소켓 관리인 워크플로입니다. [보존된 인프라 바인딩](./infrastructure.md#retained-infrastructure-bindings)을 참조하세요. |
| `omnitron studio doctor [--provider <name>] [--binary <path>]` | 로컬에 설치된 Agent Studio 공급자 CLI와 어댑터 준비 상태를 검사합니다. |
| `omnitron studio connect [project] --account <id> --provider <name> [--planning] [--binary <path>] [--model-policy <file>] [--jobs <1-8>]` | 로컬 구독 어댑터를 프로젝트 워크스페이스 또는 플래닝 룸에 연결합니다. [Agent Studio](./studio.md)를 참조하세요. |
| `omnitron fleet upgrade [nodes...]` | 등록된 노드에 Omnitron을 빌드하고 설치합니다. `--dry-run`으로 먼저 확인하세요. `--keep`은 보존할 버전을 제어합니다. 변경 사항이 커밋되지 않은 작업 트리에서는 `--allow-dirty`가 필요합니다. |
| `omnitron secret generate <key>` | 값을 출력하지 않고 볼트 시크릿을 생성합니다. `--bytes`는 16–1024를 허용하며 기본값은 32이고, `--encoding`은 base64, base64url 또는 hex를 허용합니다. |
| `omnitron secret copy <from> <to>` | 값을 출력하지 않고 볼트 키 간에 값을 복사합니다. |
| `omnitron secret rotate-rpcauth <passwordKey>` | 쌍을 이루는 RPC 비밀번호와 bitcoind 인증 값을 생성합니다. `--user-key`와 `--auth-key`가 필요합니다. |
| `omnitron infra inspect <project/stack>` | 변경 없이 원격 호스트 서비스를 검사합니다. 반복 지정 가능한 선택적 선택자: `--unit`, `--path`, `--snap`, `--config`. 자격 증명 구성 키는 거부됩니다. |
| `omnitron audit` | 컨트롤 플레인 변경 사항을 최신순으로 나열합니다. `--action`, `--resource`, `--actor` 및 `--before`로 필터링할 수 있습니다. 다음 페이지를 이어서 보려면 `--before-id <entry-id>`를 사용하며, 두 커서 옵션을 함께 사용하지 마세요. `--limit`은 1–500을 허용하며 기본값은 50입니다. |

계정 정리 모드는 프로젝트 도구에 속합니다. `--leftovers`는 전체 현황(census)을 조회하고, `--leftovers rehearse`는 롤백되는 트랜잭션에서 제거 결과를 미리 보며, `--leftovers apply`는 커밋되는 제거를 요청합니다. 정리를 적용하기 전에 현황과 프로젝트 정책을 확인하세요.

플리트 계획 영수증은 각 대상의 `backupOperations`를 노출합니다. CLI와 Console은 계획을 적용하기 전에 해당 ID, 리비전 및 리소스를 표시합니다. 완료된 아카이브는 계속 사용할 수 있습니다. 종료된 시도는 취소할 필요가 없으며, 변경되었거나 새로 활성화된 시도는 새로운 검토가 필요합니다. 자동 롤백에는 계획 수립 이후에 시작된 백업을 취소할 권한이 없습니다.

## 플리트 복구 및 호스트 인그레스 {#fleet-recovery-and-host-ingress}

`omnitron fleet recover <node> <receipt>`는 선택한 노드에 영수증으로부터 번들 활성화를 복구하도록 요청합니다. 해당 작업에서 생성된 영수증을 사용하세요. 복구는 새로운 릴리스나 임의의 파일을 배포하는 명령이 아닙니다.

`omnitron infra ingress`는 애플리케이션 스택과 독립적으로 호스트 소유 인그레스를 관리합니다. 매니페스트 기반 작업은 Compare-and-Swap 검사에 `expectedGeneration`을 사용하므로 오래된 계획이 더 새로운 소유자 상태를 덮어쓸 수 없습니다:

- `omnitron --json infra ingress configure <host.json>` — 일회성 불변 호스트 프록시 설정
- `omnitron --json infra ingress status` — 구성된 세대(generation)와 관찰된 세대, `ownerRevisions` 및 `recoveryPending` 읽기
- `omnitron --json infra ingress check <manifest.json>` — 읽기 전용 승인 검사(`nativeConfigValidated: false`)
- `omnitron --json infra ingress validate <manifest.json>` — 불변 스테이징 + 실제 `nginx -t` 실행(`nativeConfigValidated: true`, `ownerRevision` 반환)
- `omnitron --json infra ingress apply <manifest.json>` — 원자적 심볼릭 링크 게시 + 루프백 확인 응답(`preparedOwnerRevision` 및 초기 레거시 `takeover` 지원)
- `omnitron --json infra ingress remove <manifest.json>` — `(project, stack, app)` 소유자 하나 제거
- `omnitron --json infra ingress restore <manifest.json>` — `fromGeneration`, `expectedGeneration` 및 `expectedOwnerRevision`을 사용하여 소유자 하나 롤백
- `omnitron --json infra ingress rollback-takeover <manifest.json>` — 다른 테넌트가 합류하기 전에 초기 시퀀스 1 레거시 오리진 핸드오프 롤백
- `omnitron --json infra ingress recover` — 중단된 게시 또는 인수(takeover) 저널 조정

매니페스트 스키마와 인수(takeover) 사전 요구 사항은 [호스트 소유 공용 인그레스](./infrastructure.md#host-owned-public-ingress)를 참조하세요.

제어된 유지보수 기간을 적용하려면 소유자의 도메인, TLS 및 예약된 포트를 유지하고 각 경로의 위치(locations)에 `[{ "path": "/", "deny": 503 }]`를 사용하세요. 서비스나 정적 마운트를 변경하기 전에 검증하고 적용해야 합니다. HTTPS는 `503`, `Retry-After: 60` 및 `Cache-Control: no-store`를 반환하며, 다른 소유자의 경로는 그대로 유지됩니다. `infra ingress restore`를 위해 이전 세대(generation)와 유지보수 소유자 리비전을 보관하세요. 비공개 준비 상태 검사(readiness checks)를 통과한 후에만 트래픽을 개방하세요. 인그레스 복원은 라우팅만 변경할 뿐 애플리케이션 프로세스나 데이터는 변경하지 않습니다. 유지보수 상태는 명시적으로 게시하거나 복원할 때까지 데몬을 재시작해도 유지됩니다.

## Console 액세스 및 대화형 SSH {#console-access-and-interactive-ssh}

`omnitron access`와 `omnitron terminal`은 Console과 동일한 서비스 및 정책을 사용합니다.

```bash
omnitron access show
omnitron access users
omnitron access create observer --role viewer --password-stdin
omnitron access role <id> operator --expect viewer
omnitron access revoke <id>
omnitron node ssh-key edge-1
omnitron node ssh edge-1
omnitron terminal list
omnitron terminal close <id>
```

비밀번호 입력, 계정 페이지네이션 및 원자적 역할 변경은 [Console 액세스](./access.md)를 참조하세요. 독립적으로 검증된 호스트 핀, 세션 소유권 및 `Ctrl+]` 연결 해제는 [SSH 워크스페이스](./terminal.md)를 참조하세요.

| 명령어 | 결과 |
| --- | --- |
| `omnitron access sign-owner-recovery <manifest>` | 오프라인 커미셔닝 호스트에서 검토된 등록에 서명합니다. 공개 서명된 등록을 작성하려면 `--key-file` 및 `--output`을 지정하세요. [소유자 복구](./auth-rbac.md#installation-owner-recovery) |
| `omnitron access show` | 실행 중인 데몬의 유효 RPC 권한 |
| `omnitron access users` | 연속 커서를 지원하는 안전한 계정 디렉터리 |
| `omnitron access create` | 숨겨진 프롬프트 또는 stdin에서 읽은 비밀번호로 계정 생성 |
| `omnitron access role` | Compare-and-Swap 방식의 역할 변경 및 세션 해지 |
| `omnitron access revoke` | 계정의 세션 해지 |
| `omnitron node ssh-key` | 호스트 지문 검사 또는 명시적 신뢰 |
| `omnitron node ssh` | Xec를 통한 대화형 셸 |
| `omnitron terminal list` | 이 호출자가 소유한 세션 나열 |
| `omnitron terminal close` | 소유한 터미널 닫기 |

## 파일 워크스페이스 {#file-workspace}

`omnitron files`는 감사되는 Console 파일 서비스를 공유합니다. 명령어에는 `roots`, `archive-formats`, `list`, `stat`, `read`, `save`, `mkdir`, `rename`, `trash`, `trash-list`, `restore`, `copy`, `transfers`, `pause`, `resume`, `cancel`, `upload`, `download`, `upload-status`, `upload-finish` 및 `upload-abort`가 포함됩니다. 모든 명령은 `--json`을 지원하며, 검증된 변경 작업은 관찰된 `--version`을 사용합니다. 단일 디렉터리의 경우 `copy --archive-format <format> --archive-output archive|directory --archive-name <name>`으로 아카이브 파일 또는 복원된 폴더를 명시적으로 선택하며, `archive-formats --node <source> --to-node <destination>`은 노드 쌍을 프로브합니다. 플래그, 예제, 소유권, 제한 사항 및 복구 방법은 [파일 워크스페이스](./files.md)를 참조하세요.

스택 중지/상태 JSON에는 노드별 확인 정보가 포함된 지속성 `stopOperation`이 포함됩니다. 응답이 유실되면 미확인 상태가 되며, 필요한 모든 노드가 중지를 확인할 때까지 CLI는 실패로 종료됩니다. 재시도, 기존 할당 바인딩 및 업그레이드 사전 요구 사항은 [확인된 스택 중지](./projects.md#confirmed-stack-stops)를 참조하세요.

## 참고 항목 {#see-also}

- [아키텍처](./architecture.md) — 각 구성 요소의 역할
- [데몬](./daemon.md) — `up` / `down`의 실제 동작
- [서비스 레퍼런스](./services-reference.md) — 모든 CLI 명령이 대상으로 하는 RPC 인터페이스
- [Console](./console.md) — GUI 동등 기능
