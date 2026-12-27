---
sidebar_position: 1
id: "ko/deployment/index"
slug: "/ko/docs/deployment"
title: "배포"
description: "스택 변경 사항을 미리 확인하고, 각 프로세스의 릴리스를 검증하며, 새로운 쓰기 작업을 보존하는 복귀 계획을 수립합니다."
locale: "ko"
canonicalId: "deployment/index"
canonicalSha256: "04c0e47799acb818"
---

# 릴리스 배포 {#deploy-a-release}

기존 Omnitron 스택의 경우, 서비스를 중단하기 전에 먼저 설치된 릴리스를 확인하고 다음 릴리스를 미리 검토하십시오. 처음 설치하는 경우 [배포 대상을 선택](#choose-your-path)하고 [프로젝트와 스택을 등록](../omnitron/projects.md)하십시오.

## 기존 스택 점검 {#inspect-a-stack}

이 예제에서 `example`은 프로젝트이고 `test`는 스택입니다. 컨트롤러에 등록된 이름으로 대체하십시오. 이 명령들은 상태만 읽습니다.

```bash
omnitron stack status example test
omnitron release status example
omnitron release list
```

| 확인 항목 | 알려주는 내용 | 다음 점검 사항 |
| --- | --- | --- |
| 릴리스 카탈로그 | 사용 가능한 빌드 목록 | `omnitron release show`와 릴리스 ID로 매니페스트 열기 |
| 선택된 릴리스 | 컨트롤러가 실행하려는 빌드 | 노드, 매니페스트 및 실제 애플리케이션 세대(generation) 비교 |
| 프로세스 상태 | 현재 응답 중인 종속성 | 일반 게이트웨이를 통해 사용자 대상 경로 호출 테스트 |

불완전한 `release status`는 종료 코드 `2`로 종료됩니다. 결과를 자동화에 사용하기 전에 누락된 근거(evidence)를 먼저 해결하십시오. [CLI 레퍼런스](../omnitron/cli.md#releases)에서는 설치된 아카이브를 점검하는 방법도 다룹니다.

## 변경 사항 미리 보기 {#preview-the-change}

[검증된 릴리스](../omnitron/releases.md#deploy-a-qualified-release)를 선택하십시오. 셸에서 `RELEASE_ID`를 해당 릴리스의 정확한 카탈로그 ID로 설정하십시오. Git 커밋만으로는 대상 런타임, 매니페스트 또는 빌드 검사 통과 여부를 식별할 수 없습니다.

```bash
omnitron release show "$RELEASE_ID"
omnitron stack check-release example test "$RELEASE_ID"
omnitron stack start example test --release "$RELEASE_ID" --dry-run
```

컨트롤러가 아카이브를 가져와야 하는 경우, Console에서 **Fetch and verify**를 사용하거나 동일한 프로젝트, 스택 및 릴리스 ID로 `omnitron stack prepare-release`를 실행하십시오. 준비 작업은 카탈로그에 기록을 남길 수 있습니다. 완료 후 점검을 다시 반복하십시오.

수신자(recipient), 릴리스, 인프라, 마이그레이션 이력 및 복귀 경로(return path)를 검토하십시오. 배포 검토가 필요한 경우, 컨트롤러가 반환한 정확한 작업을 사용하십시오. 적용하기 전에 변경된 선택 사항이나 만료된 검토 결과를 다시 확인하십시오. [시작 및 중지 규칙](../omnitron/cli.md#stack-management)을 참고하십시오.

## 실행 과정 추적 {#follow-the-launch}

Console에서 프로젝트의 **Deployments** 보기를 열고 대상 스택을 선택하십시오. 재시도하는 동안에도 동일한 활동 화면을 열어 두십시오. 터미널에서는 전송 상태와 실행 중인 애플리케이션을 각각 별도로 점검하십시오.

```bash
omnitron stack progress example test
omnitron stack status example test
omnitron release status example
```

연결이 끊어지면 재시도하기 전에 [수신자의 실행 근거를 점검](../omnitron/releases.md#remote-start-evidence)하십시오. 의도한 모든 세대(generation)가 실행 중이면 수신자에서 릴리스 ID, 매니페스트 및 준비 상태(readiness)를 검증하십시오. 그런 다음 게이트웨이를 통해 실제 요청을 테스트하십시오. 전송 완료 자체는 파일 전달만 입증할 뿐입니다.

## 배포 경로 선택 {#choose-your-path}

| 대상 | 시작 가이드 |
| --- | --- |
| Linux 호스트 또는 VM | [systemd로 실행](./bare-metal.md) |
| 단일 호스트의 컨테이너 | [Docker Compose](./docker.md) |
| 외부 스케줄러를 사용하는 클러스터 | [Kubernetes](./kubernetes.md) |
| 관리형 애플리케이션 플랫폼 | [PaaS](./paas.md) |

각 프로세스마다 하나의 소유자(owner)를 선택하십시오. 외부 플랫폼이 서비스를 직접 관리하는 경우, 해당 서비스에는 그 플랫폼의 롤아웃 및 롤백 제어 기능을 사용하십시오.

## 운영 체크리스트 {#cross-cutting-concerns}

### 배포할 항목 {#what-you-ship}

검증된 아카이브, 매니페스트, 프로젝트 선언 파일 및 정적 자산을 함께 유지하십시오. 소스 커밋, 플랫폼 및 런타임을 기록하십시오. 릴리스를 이동하기 전에 [빌드 대상을 검증](../omnitron/releases.md#match-the-execution-target)하십시오.

### 대상 환경이 제공하는 항목 {#what-you-provide-at-the-target}

[Node.js 버전](../getting-started/installation.md#prerequisites), 디스크 공간 및 선언된 각 데이터베이스, 캐시, 오브젝트 스토어에 대한 접근 권한을 확인하십시오. 컨테이너를 교체하기 전에 영구 볼륨의 식별자를 기록하십시오.

### 환경 변수 {#environment-variables--the-canonical-set}

| 설정 | 범위 |
| --- | --- |
| `OMNITRON_HOME` | 인스턴스 상태. 서비스와 CLI에 동일한 디렉터리를 사용하십시오. |
| `OMNITRON_RELEASES_DIR` | 기존의 절대 경로 [릴리스 저장 디렉터리](../omnitron/releases.md#choose-build-storage) |
| 애플리케이션 변수 | 각 서비스의 구성 소스와 환경 변수 접두사로 정의됨 |

### 로그 및 메트릭 {#logs-and-metrics}

[노드 상태](../omnitron/cli.md#check-a-running-node)를 사용하여 역할 빌드, 프로세스 및 관측 경과 시간(observation age)을 대조하십시오. 애플리케이션 로그를 실패한 단계 및 동일한 세대(generation)와 비교하십시오. 관리 엔드포인트가 정상이라고 해서 애플리케이션의 준비 상태까지 보장되지는 않습니다.

### 시크릿 {#secrets}

자격 증명은 릴리스 소스, 로그 및 배포 예제에서 제외하십시오. 대상 환경의 시크릿 공급자를 구성하고 서비스 계정으로 접근할 수 있는지 검증하십시오.

### 마이그레이션 {#migrations}

[마이그레이션 이력](../omnitron/releases.md#inspect-migration-provenance)을 실제 스키마와 비교하십시오. 작업 중단 상황과 새로운 쓰기 작업 이후의 복귀 시나리오를 사전에 연습하십시오. `--infrastructure preserve`를 지정하여 시작하면 설정과 마이그레이션을 건너뜁니다. 릴리스에 두 작업 중 하나가 필요한 경우 검토된 조정(reconciliation) 계획을 사용하십시오.

### 백업 {#backups}

`omnitron backup list`와 `omnitron backup schedules`를 확인하십시오. 데이터베이스, 소유자, 타임스탬프 및 테스트된 복원 대상 위치를 기록하십시오. 데이터베이스 인수를 지정하지 않으면 `omnitron backup create`는 로컬에 프로비저닝된 모든 스택 데이터베이스를 대상으로 합니다. [백업 범위 및 복원 점검](../omnitron/cli.md#backups)을 참고하십시오.

### 릴리스 중 가용성 {#zero-downtime-deploys}

워커 리로드(worker reload)와 스택 배포는 서로 다른 영향을 미칩니다. 중지가 필요한 경우 `omnitron stack stop example test --dry-run`으로 중지 영향을 미리 확인하십시오. 영향을 받는 모든 애플리케이션과 컨테이너를 검토하십시오. 유지보수 시간대(maintenance window)를 설정하기 전에 데이터베이스 복구, 캐시 로딩 및 종속성 프로브에 필요한 시간을 충분히 확보하십시오.

### 멀티 리전 {#multi-region}

먼저 하나의 대상에서 시작하십시오. 다른 리전을 변경하기 전에 해당 대상의 릴리스와 정상 요청 경로를 검증하십시오. 리전 간에 데이터를 어떻게 공유하는지, 그리고 어느 복제본이 쓰기 작업을 수락하는지 문서화하십시오.

### 관측 가능성 체크리스트 {#observability-checklist}

- 각 애플리케이션에 대해 선택된 릴리스와 실행 중인 릴리스를 비교합니다.
- 여러 번의 프로브에 걸쳐 프로세스 세대(generation)와 재시작 횟수가 안정적인지 확인합니다.
- 정상 인그레스(ingress)를 통해 종속성과 사용자 요청을 검증합니다.

### 보안 체크리스트 {#security-checklist-deploy-time}

- 작업 대상인 수신자의 ID와 접근 범위를 확인합니다.
- 관리 인터페이스를 의도한 관리 네트워크 내에 유지합니다.
- 릴리스 다이제스트와 복구 아티팩트의 출처를 확인합니다.

### 롤백 {#rollback}

**현재** 스키마와 새 레코드를 읽을 수 있는 마지막 검증된 릴리스를 선택하십시오. 해당 릴리스 ID와 현재 수신자로 [미리 보기 단계](#preview-the-change)를 다시 실행하십시오. 이로 인해 쓰기 데이터가 유실될 수 있다면, 테스트를 거친 호환 가능한 복구 릴리스를 사용하거나 작업을 중지하고 데이터 복구 계획을 검토하십시오.

검토된 작업을 적용하고 [실행 검증](#follow-the-launch)을 다시 수행하십시오. 레거시 애플리케이션별 명령은 배포 및 롤백을 거부합니다. [CLI 동작 방식](../omnitron/cli.md#stack-deployment-and-rollback)을 참고하십시오.

## 관련 가이드 참고 {#read-the-per-target-guides}

서비스 업데이트 방법은 [Linux](./bare-metal.md#updating) 가이드를 참고하십시오.
각 프로세스를 소유하는 컨트롤러는 [Kubernetes](./kubernetes.md#topology) 가이드에서 확인할 수 있습니다.

## 참고 항목 {#see-also}

- [릴리스 빌드 및 점검](../omnitron/releases.md#build-and-inspect)
- [노드 및 플릿 아키텍처](../omnitron/architecture.md)
- [프로젝트 및 스택 운영](../omnitron/projects.md)
