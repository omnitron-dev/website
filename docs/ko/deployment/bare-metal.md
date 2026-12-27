---
sidebar_position: 5
id: "ko/deployment/bare-metal"
slug: "/ko/docs/deployment/bare-metal"
title: "systemd 기반 Linux 환경"
description: "Linux 호스트 또는 VM에서 서비스 범위를 확인하고, 프로세스 감독(supervision)을 준비하며, 릴리스를 검증합니다."
locale: "ko"
canonicalId: "deployment/bare-metal"
canonicalSha256: "688a81389c9b9332"
---

# systemd 기반 Linux 환경에서 Omnitron 실행 {#run-omnitron-on-linux-with-systemd}

서비스 계정과 해당 인스턴스 디렉터리 확인부터 시작합니다. 기존 호스트에서는 유닛, 런타임 또는 애플리케이션 선택을 변경하기 전에 현재 설치 상태를 점검하십시오. 복구를 위해 현재 역할 빌드와 애플리케이션 릴리스 ID를 보관해 두십시오.

## 토폴로지 {#topology}

[상주 모드(resident mode)](../omnitron/architecture.md#component-map)에서는 systemd가 오너(owner)와 가디언(guardian)을 감독(supervise)합니다. 가디언은 백엔드(backend)를 감독합니다. 오너는 애플리케이션 프로세스를 실행하며, 호환되는 백엔드 핸드오프(handoff) 중에도 애플리케이션 프로세스는 중단 없이 유지될 수 있습니다.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

실제 모드는 `omnitron status`로 확인하십시오. 독립 실행형(standalone) 데몬은 단일 서비스만 가질 수 있습니다. 설치 환경에서 보고하는 역할 정보를 사용하십시오.

## 사전 요구 사항 {#prerequisites}

- CLI와 애플리케이션의 [런타임 요구 사항](../getting-started/installation.md#prerequisites)을 확인하십시오.
- 서비스 계정과 영구 인스턴스 디렉터리를 선택하십시오. 해당 인스턴스를 점검할 때는 동일한 `OMNITRON_HOME`을 사용하십시오.
- 새 런타임, 보존된 릴리스 및 복구 데이터를 위한 디스크 공간을 확인하십시오. 서비스 계정이 애플리케이션 구성을 읽을 수 있는지 확인하십시오.

```bash
node --version
omnitron --version
omnitron service status
```

## 빌드 배포 {#ship-the-build}

호환되는 대상 환경에서 애플리케이션을 빌드하고 검증(qualify)하십시오.
컨트롤러에서 [릴리스를 준비](../omnitron/releases.md#deploy-a-qualified-release)하고 수신 대상(recipient)을 확인하십시오. 애플리케이션 릴리스와 Omnitron 런타임은 서로 다른 식별자와 업데이트 절차를 가집니다.

## 서비스 범위 선택 {#systemd-unit}

| 범위 | 유닛 디렉터리 | 운영 경계 |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | 서비스 계정의 사용자 매니저(user manager)가 관리 |
| `system` | `/etc/systemd/system/` | 관리자 검토를 거친 호스트 수준 설치 |

봉인된(sealed) 런타임이 선택된 기존 상주 설치 환경의 경우, 의도한 범위 아래에 제안된 서비스 정의를 준비하십시오. 이 예제에서는 사용자 매니저를 사용합니다. 준비(preparation) 단계는 계획(plan)만 작성하고 실행 중인 프로세스는 그대로 유지합니다.

```bash
omnitron service install --scope user --prepare
```

런타임 해시, 범위 및 인스턴스 식별자를 확인하십시오. 독립적으로 선택된 오너는 백엔드의 요구 사항을 충족해야 합니다. 전용 Linux 계정 및 관리자 절차는 [서비스 준비 및 시스템 페어](../omnitron/cli.md#omnitron-service-installuninstallstatus)를 참조하십시오.

## 활성화 및 검증 {#enable--start}

위에서 설명한 사용자 범위의 경우 `omnitron service install --scope user`를 사용하여 설치합니다.
계획을 검토하고 필요한 종료 작업을 완료한 후에만 설치를 진행하십시오.
준비 단계에서 오너 해시를 지정했다면 설치 시에도 동일한 해시를 제공하십시오.
승인(acceptance)이 완료될 때까지 이전 계획과 런타임을 사용할 수 있는 상태로 유지하십시오.

동일한 계정에서 결과를 다시 읽어 확인하십시오.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

시스템 범위의 경우 `--user` 없이 시스템 매니저를 점검하십시오. 오너, 가디언 및 백엔드 커밋이 계획과 일치하는지 대조하십시오. 애플리케이션을 변경하기 전에 누락되었거나 오래된 오너 관측(observation) 상태가 있다면 먼저 원인을 조사하십시오.

## 데이터베이스 설정 {#database-setup}

각 서비스가 사용하는 데이터베이스와 볼륨을 식별하십시오. 라이브 스키마를 [마이그레이션 이력](../omnitron/releases.md#inspect-migration-provenance)과 비교하십시오.
스키마 변경을 승인하기 전에 격리된 복사본을 대상으로 복구 테스트를 수행하십시오.

## 리버스 프록시 {#reverse-proxy-nginx}

공개 호스트 이름을 의도한 애플리케이션 게이트웨이로 라우팅하십시오. 관리 리스너(management listener)는 비공개로 유지하십시오. 공개 경로를 통한 일반 사용자 요청과 각 종속성에 대한 별도의 준비 상태(readiness) 점검을 검증하십시오.

## TLS 인증서 {#tls-via-lets-encrypt}

인그레스(ingress)에 구성된 인증서 공급자를 사용하십시오. 프록시를 변경한 후 호스트 외부에서 호스트 이름, 인증서 체인 및 갱신 경로를 확인하십시오.

## 업데이트 {#updating}

| 변경 대상 | 절차 |
| --- | --- |
| 애플리케이션 코드 | [릴리스 검토 및 실행](./index.md#preview-the-change) |
| 백엔드만 변경 | [역할 식별 정보 및 핸드오프](../omnitron/architecture.md#component-map)를 확인하고 애플리케이션 세대(generation)가 유지되는지 검증 |
| 오너 또는 가디언 | 역할을 교체하기 전에 서비스 정의, 다운타임, 보존 데이터 및 복원(return) 계획을 검토 |

관리 연결이 끊어진 경우 두 번째 변경을 실행하기 전에 [기존 시도를 점검](../omnitron/releases.md#remote-start-evidence)하십시오. 새 오너는 선택된 애플리케이션 아티팩트를 검증하거나 다시 설치해야 할 수 있습니다. 수신 대상에서 배포를 확인하십시오.

## 백업 {#backups}

각 데이터베이스를 담당하는 데몬에서 [백업 일정 및 실제 백업 결과](../omnitron/cli.md#backups)를 확인하십시오. 복구 계획에 외부 볼륨을 포함하십시오. 릴리스 전환만으로는 데이터베이스 내용을 복원할 수 없습니다.

## 멀티 서버 플릿 {#multi-server-fleet}

각 호스트에 대해 [원격 상태 확인](../omnitron/cli.md#check-a-running-node)을 실행하고 현재 역할을 기록하십시오. 등록된 노드 전반에 걸쳐 런타임을 변경하려면 [플릿(Fleet) 워크플로](../omnitron/cli.md#fleet-operations)를 사용하십시오.

## 모니터링 {#monitoring}

등록된 프로젝트 및 스택에 대해 서비스 상태를 `omnitron stack status example test` 결과와 비교하십시오. 애플리케이션 로그와 저널(journal)에서 동일한 시간 범위를 점검하십시오. 사용자 서비스의 경우 다음 명령을 실행하십시오.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## 방화벽 {#firewall}

이 호스트의 실제 리스너와 허용된 클라이언트 목록을 파악하십시오. 의도한 인그레스만 외부에 공개되어 접근 가능한지, 그리고 컨트롤러에서 관리 경로가 정상 작동하는지 검증하십시오.

## 보안 강화 체크리스트 {#hardening-checklist}

- 서비스 식별 정보와 해당 상태 파일 및 자격 증명 파일의 권한을 확인하십시오.
- 애플리케이션 아카이브와 로그에 시크릿(secret)이 포함되지 않도록 하십시오.
- 보존된 런타임과 이전 릴리스가 여전히 사용 가능한지 확인하십시오.
- 배포 후 사용자가 기록했을 법한 데이터를 포함하여 복구 테스트를 수행하십시오.

## Linux 호스트를 선택해야 하는 경우 {#when-bare-metal-beats-dockerk8s}

팀이 호스트, 스토리지, 인그레스 및 복구를 직접 관리하는 경우 이 모델을 선택하십시오. 이미 스케줄러가 애플리케이션 레플리카를 소유하고 관리하는 환경이라면 해당 워크로드에 대해서는 스케줄러의 수명 주기 및 상태 제어 기능을 사용하십시오.

## 참고 자료 {#see-also}

- [배포 체크리스트](./index.md)
- [프로젝트 및 스택 운영](../omnitron/projects.md)
- [백업 및 데이터 복구](../omnitron/cli.md#backups)
