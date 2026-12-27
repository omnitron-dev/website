---
id: "ko/omnitron/projects"
slug: "/ko/docs/omnitron/projects"
title: "프로젝트와 스택"
description: "Xec 및 Kysera 프로젝트를 생성하거나 등록하고, 일회성 명령을 실행하며, 지정된 환경에서 애플리케이션을 감독합니다."
locale: "ko"
canonicalId: "omnitron/projects"
canonicalSha256: "e3f00ddaa7514bb3"
---

# 프로젝트와 스택 {#projects-and-stacks}

리포지토리는 한 번만 등록합니다. 프로젝트는 애플리케이션과 내부 라이브러리를 소유하며,
스택은 지정된 단일 환경에 대한 애플리케이션, 인프라 및 배치를 선택합니다.
`local`, `test`, `stage`, `prod`는 별도의 프로젝트가 아니라 일반적인 스택 이름입니다.
스택은 단일 머신에서 실행하거나 여러 노드에 걸쳐 프로세스, 컨테이너 및
명시적으로 구성된 외부 서비스를 혼합하여 실행할 수 있습니다.

| 경계 | 소유 대상 | 의미하지 않는 것 |
| --- | --- | --- |
| 프로젝트 | 리포지토리, 애플리케이션 정의, 내부 라이브러리, 스택 구성 | 단일 서버 또는 단일 환경 |
| 스택 | 애플리케이션 선택, 서비스 재정의, 노드, 배포 정책 | 새 프로젝트 또는 소스 코드의 사본 |
| 배치 | 물리적 노드의 특정 애플리케이션/서비스 | 전체 스택에 대한 소유권 |
| 서비스 연결 | 소비자의 명시적 대상 및 자격 증명 | 공급자를 배포하거나 중지할 수 있는 권한 |

공유 내부 코드는 워크스페이스 패키지에 보관합니다. 독립적으로 버전이 관리되는 라이브러리는
[Omnitron 패키지 레지스트리](../getting-started/package-registry.md)에서 가져와 버전을 잠급니다. 개발 체크아웃은 명시적인
로컬 재정의이지, 다른 리포지토리의 파일시스템에 대한 프로덕션 종속성이 아닙니다.

## 워크로드에 맞는 프로젝트 선택하기 {#choose-a-project}

Omnitron 0.4.15는 **Projects → Create project**에서 자동화, 스토리지 및 감독 기능을 독립적으로 선택할 수 있도록 제공합니다. 아래에서 작업을 선택하면 해당 CLI 명령을 확인할 수 있습니다. 각 예제는 별도의 빈 디렉터리에서 실행하세요.

:::tabs{label="독립 실행형 프로젝트 선택"}
:::tab{label="Xec" value="xec"}
온디맨드 리포지토리 검사에는 Xec를 사용합니다. 스타터에는 단 하나의 런타임 종속성인 `@xec-sh/core`만 포함됩니다.

```bash
omnitron init --name repo-check --automation --service none
npm install
npm run automation
```

이 명령은 Node로 생성된 프로그램을 검사하고 파일 이름을 출력한 뒤 종료합니다. 검사가 수행해야 할 작업을 `starter-task.js`에 확장하여 구현하세요.
:::
:::tab{label="Kysera" value="kysera"}
스크립트에서 데이터를 저장하고 조회해야 할 때는 Kysera를 사용합니다. SQLite를 사용하면 로컬 머신에서 전체 경로를 바로 시험해 볼 수 있습니다.

```bash
omnitron init --name observations --database sqlite --service none
npm install
npm run data
```

이 명령은 `starter.sqlite`에 `starter_events`를 생성하고 Kysera 실행기를 통해 이벤트 하나를 삽입한 뒤 ID로 다시 읽어옵니다. 기존 PostgreSQL 또는 MySQL 데이터베이스를 사용하려면 생성 시 `--database postgresql` 또는 `--database mysql`을 선택하고 명령을 실행할 때 `PROJECT_OBSERVATIONS_DATABASE_URL`을 전달하세요. 예제가 테이블을 생성하고 행을 쓸 수 있는 데이터베이스를 사용해야 합니다.
:::
:::tab{label="Xec + Kysera" value="xec-kysera"}
로컬 검사 결과를 기록하는 것처럼 지속적인 결과를 남겨야 하는 작업에는 두 도구를 함께 조합합니다.

```bash
omnitron init --name weekly-report --automation --database sqlite --service none
npm install
npm run automation
```

Xec는 프로그램을 검사하고 데이터 명령을 호출합니다. 출력에는 저장된 이벤트 ID가 포함됩니다. 새로 호출할 때마다 하나의 행이 기록됩니다. 매니페스트에는 Xec, Kysera 실행기, Kysely 및 SQLite 드라이버가 포함됩니다. 워크로드에 필요한 경우 보고서 쿼리와 일정을 추가하세요.
:::
:::

각 예제는 완료 시 종료되며 스택을 선언하지 않습니다. 프로세스가 계속 온라인 상태를 유지해야 하는 경우 일반 워커에는 `--service node`를, Titan의 애플리케이션 수명 주기를 사용하려면 `--service titan`을 선택하세요. 그러면 Omnitron이 `dev` 스택을 선언하고 워커의 준비 상태(readiness)를 관찰합니다. 동일한 자동화 및 스토리지 선택 사항과 두 서비스 옵션 중 하나를 조합할 수 있습니다.

컨트롤러를 통해 작업을 운영하려면 프로젝트 디렉터리에서 `npm run --silent pipeline`으로 정의를 생성하세요. 생성된 README는 해당 정의를 확인, 저장, 검토 및 시작하는 과정을 안내합니다. 실행 및 출력 결과는 시스템 워크스페이스의 **Pipelines** 아래에 표시됩니다. 검토 단계에서는 그래프와 작업 디렉터리를 고정합니다. 실행 시에는 시작 시점에 해당 위치에 존재하는 소스와 종속성을 사용합니다.

[Studio 인터뷰](./studio.md#try-agent-studio)는 파일을 생성하기 전에 동일한 기능을 선택하고 그 효과를 미리 살펴볼 수 있는 안내형 방식을 제공합니다.

## 기존 Xec 또는 Kysera 프로젝트 가져오기 {#bring-an-existing-project}

관리하려는 리포지토리 또는 워크스페이스 멤버에서 감지된 패키지 선언을 검사하고 구성을 생성한 뒤 디렉터리를 등록합니다.

```bash
omnitron init --existing --check
omnitron init --existing
omnitron project add reports "$PWD"
```

미리보기는 패키지 매니페스트와 선언된 npm, Yarn 또는 pnpm 워크스페이스 멤버를 읽습니다. 쓰기 작업은 비어 있는 `apps`와 `stacks`만 포함된 `omnitron.config.ts`만 추가합니다. 기존 스크립트, 종속성, 잠금 파일(lockfile) 및 데이터베이스는 현재 수명 주기를 그대로 유지합니다. 리포지토리에 이미 구성이 있는 경우 이를 검토한 뒤 바로 등록 단계로 진행하세요.

## 단일 구성으로 시작하기 {#start-with-one-configuration}

루트 `omnitron.config.ts`에서 애플리케이션을 한 번만 정의하고, `stacks` 맵에
환경을 설명합니다. 루트를 등록한 다음 어디서나 동일한 프로젝트 ID를 사용합니다.

```bash
omnitron project add sample /srv/projects/sample
omnitron stack list --project sample
omnitron stack status sample test
omnitron topology show sample prod
```

[구성](./configuration.md), [인프라 재정의](./infrastructure.md#stack-level-overrides)
및 [릴리스 승인](./releases.md)을 참조하세요. 릴리스를 승격하더라도 다른 프로젝트가 생성되지는 않습니다.

## 대규모 리포지토리에서 구성 조합하기 {#compose-configurations-in-a-large-repository}

동일한 리포지토리 내에서 독립적으로 유지 관리되는 구성 디렉터리는 소유 프로젝트에
스택을 기여할 수 있습니다. 이는 프로젝트 메뉴의 별도 워크스페이스가 아니라 구성의
소스(source)로 남습니다. 모든 소스 스택은 소유 프로젝트 내에서 명시적이고 고유한
이름을 부여받습니다.

```bash
omnitron project configuration import sample research /srv/projects/sample/research --stack local=research
omnitron project configuration list sample
omnitron stack status sample research
```

Console은 **Projects → Import stacks**를 통해 동일한 작업을 제공합니다. 디렉터리는
반드시 등록된 리포지토리 내부로 해석되어야 하며, 심볼릭 링크로 해당 경계를 벗어날 수
없습니다. 구성된 모든 소스 스택과 사용자가 생성한 소스 스택을 모두 매핑해야 합니다.
이름 충돌은 거부됩니다. 구성은 실행 가능한 프로젝트 코드이므로 이를 가져오는 작업은
관리자 권한 작업입니다.

이미 등록된 프로젝트가 소유한 디렉터리에 대해 새로운 `project add`를 실행하면
해당 스택을 가져오라는 안내와 함께 거부됩니다. 프로젝트 설정에는 구성 소스가 표시되며,
탐색 구조는 **project → stack**으로 유지됩니다.

## 애플리케이션 중단 없이 기존 등록 통합하기 {#consolidate-an-older-registration-without-interrupting-applications}

리포지토리 하위 디렉터리가 이전에 `sample-research`로 등록되어 있었다면,
기존 런타임 ID를 명시적으로 연결합니다.

```bash
omnitron project configuration import sample research /srv/projects/sample/research --registration sample-research --stack local=research
```

이 작업은 별도의 카탈로그 프로젝트를 원자적으로 제거하고 해당 구성을 `sample`에
할당합니다. 프로세스를 중지, 재시작하거나 이름을 바꾸지 않습니다. 자동 시작 설정,
시크릿, 체크포인트, 로그/메트릭 ID 및 기존 실험 등록은 원래의 네임스페이스를
유지합니다. CLI 스택 작업은 공개 이름을 해당 네임스페이스로 해석합니다.
`omnitron logs sample/research/api`는 이전 이름과 동일한 애플리케이션으로 해석됩니다.
저수준 프로세스 진단에는 여전히 유지된 런타임 이름이 표시될 수 있습니다.

프로젝트 전체 로그와 메트릭에는 소유한 구성 소스가 포함되며, 단일 스택을 선택하면
해당 소스로 범위가 좁혀집니다. Console은 소유 프로젝트 내부에서 이전 등록의 저장된
선택 상태를 복원합니다. 인프라 맵도 동일한 소유권을 사용합니다.

RPC에는 `expectedRevision`이 필요하며, CLI와 Console은 읽은 카탈로그 리비전을
전달합니다. 동시 변경이 발생하면 덮어쓰는 대신 작업을 거부합니다. 구성 소유권과
이전 프로젝트 행의 제거는 FULL 동기식 내구성을 갖춘 SQLite에서 함께 커밋됩니다.
복구 및 데이터베이스 백업 열거에는 모든 소스가 포함됩니다.

더 최신 기록을 되돌리지 않고 소유권 변경만 실행 취소하려면 다음을 실행합니다.

```bash
omnitron project configuration detach sample research
```

이 명령은 이전의 독립 실행형 등록을 복원하고 런타임 상태를 보존합니다.
가져오기를 실행 취소하기 위해 더 새로운 텔레메트리 위에 오래된 전체 데몬 데이터베이스를
복원하지 마세요. 가져온 구성이 있는 소유자는 해당 구성이 분리될 때까지 제거할 수 없습니다.

## 프로젝트 경계를 넘어 서비스 재사용하기 {#reuse-a-service-across-project-boundaries}

소비자 프로젝트는 공급자의 구성을 가져오거나 수명 주기를 공유하지 않습니다.
스택의 `serviceOverrides.external`을 사용하여 외부 대상을 선언하고, 프로젝트의
시크릿 기능을 통해 소비자 자격 증명을 바인딩합니다. 공급자는 자신의 배포, 데이터 및
가용성에 대한 책임을 계속 유지합니다. 소비자를 중지하더라도 해당 공급자가 중지되거나
데이터가 제거되어서는 안 됩니다. 각 소비자 스택에 대해 명시적인 API/프로토콜 버전 및
호환성 정책과 함께 별도의 최소 권한 자격 증명을 사용하세요.

현재 이러한 연결은 명시적 엔드포인트입니다. 외부 재정의는 해당 서비스의 로컬
프로비저닝을 비활성화하며, 토폴로지는 실시간 트래픽이나 상태의 증명이 아닌 구성
증거를 보고합니다. 프로젝트 간 계약 검색, 자동 공급자 선택 및 소비자 인식 롤아웃은
향후 컨트롤 플레인 기능이며, 엔드포인트나 공유 표시 이름으로 암시되는 권한이 아닙니다.

의도된 배치(desired placement), 관찰된 상태(observed state) 및 승인된 실행(admitted execution) 간의
구분은 [토폴로지 워크스페이스](./topology.md)와
[복원력 있는 컨트롤 플레인 계약](./resilient-control-plane.md)을 참조하세요.


## 독립 실행형 스택 시작 검증하기 {#verify-a-standalone-stack-start}

개발자 체크아웃이 변경되는 동안 로컬 스택을 검토된 코드 상태로 유지하려면
[로컬 릴리스를 준비하고 선택](./releases.md#pin-a-local-stack)하세요. 각 스택에 대한
선택 사항을 기록합니다. 작업 디렉터리와 영구 데이터는 등록된 프로젝트에 그대로 연결되어
유지됩니다.
체크아웃 경로는 개발 모드의 증거가 아니므로, 실행 중인 애플리케이션의 릴리스 ID를
검사하세요. 현재 스택 전체 선택 경계 및 HMR 동작에 대해서는
[개발 모드 및 선택된 릴리스](./releases.md#development-mode-and-a-selected-release)를 참조하세요.

로컬 스택을 시작하기 전에 **Stacks → Diagnose**를 열거나
`omnitron stack diagnose sample local`을 실행하세요. 이 읽기 전용 검사는 각 서비스를
누가 관리하는지와 애플리케이션이 중지된 상태에서 어떤 사전 요구 사항을 검증할 수 있는지
보여줍니다.

스택을 시작하려면 `omnitron --json stack start sample local`을 실행하세요.
종료 코드, `data.outcome`, 그리고 `data.online` 및 `data.total` 카운트를 확인합니다.
부분 시작은 종료 코드 1을 반환합니다. 연결이 끊기면 또 다른 시작 요청을 제출하기 전에
현재 상태를 먼저 읽으세요.

```bash
omnitron stack status sample local
omnitron logs sample/local/api --lines 50
```

Console에서 스택의 **Applications** 섹션을 열거나 CLI 상태에서 **Apps** 행을
읽으세요. **Process**와 **Health**는 별도의 열이므로, 온라인 상태인 프로세스라도
도메인 검사에 실패했을 수 있습니다. 스택 상태 요약은 경고, 실패 및 누락된 관찰을
식별하며, 세부 정보는 애플리케이션과 노드를 유지합니다.
**Start prerequisites**는 아무것도 시작하지 않고 구성과 프로비저닝을 검사합니다.
[프로세스 및 상태 측정값](./diagnostics.md#process-health-and-start-prerequisites)을 참조하세요.

독립 실행형 배포는 일반적인 시작 워크플로를 사용합니다. 등록된 HA 클러스터에서는
이전에 중지된 설치를 복구하는 운영자가
[검증된 릴리스를 재개](#resume-installed-applications)할 수 있습니다.

## 확인된 스택 중지 {#confirmed-stack-stops}

Console의 스택 카드나 상세 페이지에서 **Review stop…**을 선택하세요. 뷰어 권한 사용자는 `omnitron --json stack stop <project> <stack> --dry-run` 명령으로 동일한 읽기 전용 인벤토리를 확인할 수 있습니다. 각 행에는 노드, 런타임 등록 정보, 애플리케이션 및 컨테이너가 표시됩니다. 사용할 수 없는 소유자나 누락된 소스 바인딩이 있으면 그 사유가 함께 표시되며 확정이 차단됩니다. 검토 화면을 열거나 닫더라도 자동 재개 설정이 변경되거나 중지 작업이 생성되지는 않습니다.

**애플리케이션 및 인프라**를 함께 중지할지(기본값), 아니면 스택의 컨테이너를 유지한 채 **애플리케이션만** 중지할지 선택할 수 있습니다. 후자의 경우 검토와 실행 모두에서 `--keep-infrastructure` 옵션을 사용합니다:

```bash
omnitron --json stack stop example production --keep-infrastructure --dry-run
omnitron --json stack stop example production --keep-infrastructure --review <digest>
```

운영자는 Console에서 검토한 인벤토리를 확정할 수 있습니다. 자동화 환경에서는 반환된 `data.digest`를 동일한 명령에 `--review <digest>` 옵션으로 전달하세요. 다이제스트는 선택한 모드뿐만 아니라 애플리케이션/리소스 인벤토리에도 바인딩됩니다. 모드, 프로세스 세대, 할당 또는 리소스 목록이 변경되면 새로 검토해야 합니다. 종료 코드가 0이 아니고 다이제스트가 null이면 전체 영향도를 검증할 수 없었음을 의미합니다.

`omnitron stack stop <project> <stack>` 명령은 **중지 요청을 보내기 전에 참여하는 모든 노드에서 소유권이 검증된 계획을 준비**합니다. 각 노드는 자체 비공개 SQLite 저널에 작업 식별자, 현재 애플리케이션 세대, 그리고 불변 Docker 컨테이너 ID를 기록합니다. 준비된 계획은 실행 전에 10분이 지나면 만료됩니다. 준비 단계에서는 애플리케이션을 중지하거나 컨테이너를 제거하지 않습니다.

승인이 완료되면 컨트롤러는 스택의 자동 재개를 영구적으로 비활성화합니다. 프로세스 소유자는 어떤 프로세스도 종료하기 전에 별도의 실행 펜스(execution fence)를 영속화합니다. 이 펜스는 워처 재시작, 스케일링 및 자동 복구 시작도 함께 거부합니다. 선행 중지가 확인된 이후에만 명시적인 새 스택 시작으로 이 펜스를 해제할 수 있습니다.

기본 모드에서는 애플리케이션이 인프라보다 먼저 종료됩니다. 컨테이너를 정상적으로 제거하기 전에 인프라 조정(reconciliation)과 이미 승인된 프로비저닝 작업이 드레인(drain)됩니다. Docker 볼륨은 유지됩니다. 프로세스 종료에 실패하면 해당 노드에서 인프라가 제거되지 않습니다.

`--keep-infrastructure` 옵션을 사용하면 애플리케이션 종료 및 실행 펜스 동작은 동일하지만, 기존 컨테이너, 인프라 소유권 및 원격 대상 인벤토리는 유지됩니다. 선택된 릴리스 역시 변경되지 않습니다. 두 모드 모두에서 애플리케이션 자동 재개는 비활성화되므로, 컨테이너를 유지하더라도 백엔드나 소유자가 재시작된 후 애플리케이션이 다시 활성화되지는 않습니다. 유지보수가 완료되면 명시적인 스택 시작을 사용하세요. 따라서 중지된 애플리케이션 스택에서도 인프라는 실행 중일 수 있으므로, `stack runtime`과 인프라 진단을 별도로 점검해야 합니다. 다른 스택과 노드 RPC 연결은 계속 사용할 수 있습니다.

노드는 프로세스 종료, RPC 서비스 회수, 그리고 요청된 인프라 결과(전체 중지인 경우 컨테이너 부재, 애플리케이션만 중지인 경우 유지된 컨테이너 ID의 동일성)가 확인된 후에만 영속적인 영수증(receipt)을 반환합니다. 유지된 컨테이너 인벤토리가 변경되었다면 작업은 미확인 상태로 남습니다. 동일한 작업 식별자로 재시도하면 해당 영수증이 조정(reconcile)되며, 이전 영수증으로 이후 애플리케이션 세대를 승인할 수는 없습니다. 타임아웃이나 연결 유실이 발생하면 **미확인(unconfirmed)** 상태로 남습니다. 이는 애플리케이션이 중지되었음을 의미하지 않으며, 단순 앱 이름, 포트 또는 디렉터리 기준으로 프로세스를 강제 종료하는 폴백을 트리거하지도 않습니다.

```bash
omnitron stack stop example production --json
omnitron stack status example production --json
```

응답에는 `stopOperation`이 포함되며, 여기에는 작업 식별자, 단계(phase), 커밋된 의도(intent), 노드별 결과 및 진단 사유가 담겨 있습니다. Console도 페이지나 백엔드를 새로고침한 후를 포함하여 동일한 영속 상태를 사용합니다. 중지에 실패하면 조정에 필요한 리소스가 유지되므로, 새 배포를 시작하기 전에 해당 작업을 완료해야 합니다. 모든 사용자 중지 작업은 성공 또는 실패 여부가 감사 추적(audit trail)에 기록됩니다.

### 설치된 애플리케이션 재개 {#resume-installed-applications}

운영자가 서명된 중지를 확정한 후에는 선출된 컨트롤러가 동일한 설치된 애플리케이션을 원래 노드에서 다시 재개할 수 있습니다. Console에서 **Resume installed apps**를 사용하거나 다음 명령을 실행하세요:

```bash
omnitron --json stack resume example production
omnitron --json stack status example production
```

각 노드는 여전히 소스 스택에 바인딩되어 있어야 하며, 중지된 프로세스 세대와 검증된 릴리스 아티팩트를 보유하고 있어야 합니다. 또한 중지 기록은 각 노드의 정확한 작업을 식별할 수 있어야 하며 컨테이너가 제거되지 않았어야 합니다. 배치(placement) 변경, 소유자 기능 누락, 노드 작업 ID가 없는 이전 영수증 또는 설치 누락이 있는 경우 복구가 차단됩니다. 이전 영수증을 대체하려면 새로운 중지를 검토하세요. 애플리케이션에 다른 릴리스나 구성이 필요한 경우에는 배포(deployment)를 사용해야 합니다.

프로세스 소유자는 검증된 시작 시점에 애플리케이션 세대, 실행 구성, 매니페스트, 아카이브 및 설치된 디렉터리 트리를 바인딩합니다. 백엔드 업그레이드만으로는 이전 소유자에 대한 이 증적(evidence)을 재구성할 수 없습니다. 클래식 Node 애플리케이션은 30초 이내에 IPC를 통해 준비 완료 응답을 보내야 합니다(예: `process.send?.("ready")`).

준비 단계에서는 첫 번째 실행 전에 모든 노드를 점검합니다. 각 소유자는 의존성 순서에 따라 애플리케이션을 재개합니다. 노드는 모든 애플리케이션이 온라인 상태임을 관측한 후에만 성공을 확정합니다. 결과에는 작업, 개별 노드, 관측된 애플리케이션, 시간 및 실패 사유가 포함됩니다. 응답(acknowledgement)이 유실되면 노드의 영속 영수증을 읽어 확인합니다. 컨트롤러는 불확실한 대상이 처음 발생하는 즉시 디스패치를 중단합니다. 부분적이거나 미확인인 결과에 대해 CLI는 0이 아닌 종료 코드를 반환합니다.

연결이 끊긴 후 영속화된 `resumeOperation`을 검사하려면 스택 상태 조회를 사용하세요. 관측 정보는 해당 시점의 애플리케이션 상태를 나타냅니다. 현재 상태를 확인하려면 스택의 실시간 배치와 애플리케이션 진단을 검사하세요. 부분 시작(partial start) 이후에는 영향을 받은 노드를 점검한 다음, 다시 복구를 시도하기 전에 새로운 중지를 검토하고 완료해야 합니다. 복구를 수행하더라도 이전에 비활성화된 자동 시작 정책은 그대로 유지됩니다.

### 기존 할당 및 롤아웃 {#existing-allocations-and-rollout}

생성된 노드 구성에는 `managedOrigin: { project, stack }`과 `infrastructureOwnership: 'controller'`가 포함됩니다. 소스 스택이 프로비저닝과 마이그레이션을 소유하며, 생성된 로컬 할당은 명시적으로 해석된 연결을 사용하고 별도의 인프라 스택을 새로 만들지 않은 채 애플리케이션을 시작합니다. 자세한 내용은 [인프라 소유권](./infrastructure.md#infrastructure-ownership)을 참조하세요. 원격 컨트롤러 중지와 생성된 로컬 스택의 직접 중지 모두 해당 인프라를 포함하여 동일한 소스 바인딩 프로토콜을 사용합니다. 게시(publication) 과정에서는 이 바인딩이 보존되며 다른 스택이 소유한 할당을 덮어쓰는 것은 거부됩니다. 바인딩되지 않은 기존 할당에는 증적 검증이 동반된 명시적 마이그레이션이 필요하며, 새 컨트롤러는 프로젝트 이름만으로 소유권을 추측하지 않습니다. 이 프로토콜이 없는 이전 소유자와 노드는 확인된 원격 중지를 사용하기 전에 업그레이드해야 합니다. 애플리케이션만 중지하는 작업의 경우 수신 측이 인벤토리/계획 및 영수증에서 `keepInfrastructure: true`를 명시적으로 확인해야 합니다. 이 필드를 무시하는 레거시 수신 측은 노드가 중지되기 전 준비 단계에서 거부되며, 컨트롤러가 이를 임의로 전체 중지로 대체하는 일은 절대 없습니다. 이는 자동 호환성 모드가 아니라 활성화를 위한 필수 전제 조건입니다.

레거시 `project/deployed/app` 네임스페이스는 여전히 노드당 프로젝트별 하나의 소스 스택만 지원합니다. 동일한 노드에서 여러 소스 스택을 동시에 실행하려면 [G09](./release-readiness.md)에 정의된 표준 할당 모델이 필요하며, 그 전까지는 충돌이 거부됩니다. 배포 대상(destination)은 원격 작업이 시작되기 전에 영속적으로 기록됩니다. 중지 작업은 이 저널을 현재 선언과 병합하고 컨트롤러 재시작 이후에도 제거된 대상을 유지하며, 모든 영수증과 일치하는 저널 리비전이 확인된 후에만 의무(obligation)가 해제됩니다. 원격 선언에서 로컬 선언으로 변경하더라도 원격 의무가 지워지지는 않습니다. 이 저널이 도입되기 전에 수행된 배포에는 감사를 거친 초기 인벤토리가 필요하며, 사용할 수 없는 과거 소스는 명시적인 공백으로 남습니다. 참여하는 모든 노드에서 Docker 인벤토리를 읽을 수 있어야 하며, 사용할 수 없는 Docker 데몬을 빈 인벤토리로 해석하지 않습니다. 이러한 경계 조건들은 할당 마이그레이션과 플릿 승인(fleet acceptance)이 통과될 때까지 전체 수명 주기 게이트를 열린 상태로 유지합니다.
