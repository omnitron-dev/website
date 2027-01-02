---
sidebar_position: 5
id: "ko/deployment/bare-metal"
slug: "/ko/docs/deployment/bare-metal"
title: "systemd를 사용하는 Linux"
description: "Linux 호스트 또는 VM에서 서비스 범위를 식별하고, 프로세스 감독을 준비하며, 릴리스를 검증합니다."
locale: "ko"
canonicalId: "deployment/bare-metal"
canonicalSha256: "125650e0c4ff128a"
---

# systemd를 사용하는 Linux에서 Omnitron 실행하기 {#run-omnitron-on-linux-with-systemd}

서비스 계정과 해당 인스턴스 디렉터리부터 확인합니다. 기존 호스트에서는 유닛, 런타임 또는 애플리케이션 선택을 변경하기 전에 현재 설치 상태를 점검합니다. 복구를 위해 현재 역할 빌드와 애플리케이션 릴리스 ID를 보관해 둡니다.

## 토폴로지 {#topology}

[상주 모드(resident mode)](../omnitron/architecture.md#component-map)에서는 systemd가 owner와 guardian을 감독합니다. guardian은 backend를 감독하며, owner는 호환되는 backend 핸드오프 이후에도 유지될 수 있는 애플리케이션 프로세스를 실행합니다.

```mermaid
flowchart TB
  OS[systemd] --> Owner
  OS --> Guardian
  Guardian --> Backend
  Backend -->|management requests| Owner
  Owner --> Applications
```

`omnitron status`로 실제 모드를 확인합니다. 독립 실행형 데몬에는 단일 서비스만 존재할 수 있습니다. 설치 환경에서 보고하는 역할 정보를 사용합니다.

## 사전 요구 사항 {#prerequisites}

- CLI 및 애플리케이션의 [런타임 요구 사항](../getting-started/installation.md#prerequisites)을 확인합니다.
- 계정과 영구 인스턴스 디렉터리를 선택합니다. 해당 인스턴스를 점검할 때는 동일한 `OMNITRON_HOME`을 사용합니다.
- 새 런타임, 보존된 릴리스 및 복구 데이터를 위한 디스크 공간을 확인합니다. 서비스 계정이 애플리케이션 구성을 읽을 수 있는지 확인합니다.

```bash
node --version
omnitron --version
omnitron service status
```

## 빌드 배포 {#ship-the-build}

호환되는 대상 환경에서 애플리케이션을 빌드하고 검증(qualify)합니다. 컨트롤러에서 [릴리스를 준비](../omnitron/releases.md#deploy-a-qualified-release)하고 수신 대상을 확인합니다. 애플리케이션 릴리스와 Omnitron 런타임은 서로 별도의 식별자와 업데이트 절차를 가집니다.

## 서비스 범위 선택 {#systemd-unit}

| 범위 | 유닛 디렉터리 | 운영 경계 |
| --- | --- | --- |
| `user` | `~/.config/systemd/user/` | 서비스 계정의 사용자 매니저에서 관리 |
| `system` | `/etc/systemd/system/` | 관리자 검토를 거친 호스트 수준 설치 |

봉인된(sealed) 런타임이 선택된 기존 상주 설치 환경에서는 의도한 범위 아래에 제안된 서비스 정의를 준비합니다. 이 예제에서는 사용자 매니저를 사용합니다. 준비 단계에서는 계획만 기록하며 실행 중인 프로세스는 그대로 유지합니다.

```bash
omnitron service install --scope user --prepare
```

런타임 해시, 범위 및 인스턴스 식별자를 확인합니다. 독립적으로 선택된 owner는 backend의 요구 사항을 충족해야 합니다. 전용 계정 상주 시스템 슬레이브로 구축되는 빈 Linux 호스트의 경우, 상주 슬레이브 정책만 초기화하고(`omnitron service initialize-system-slave --check` 실행 후 `<review>`), `omnitron service install --scope system --prepare`를 실행한 뒤 첫 번째 비공개 감독 레코드를 게시합니다(`omnitron service publish-initial-system-plan --check` 실행 후 `<review>`). 그런 다음 루트 관리자가 클린 환경에서 `omnitron service system-pair-initial review|install|observe --publication <base64url>`을 사용하여 중지된 `/etc/systemd/system` 유닛 쌍을 검토하고 설치하도록 합니다. 전용 Linux 계정 및 관리자 절차는 [서비스 준비 및 시스템 쌍](../omnitron/cli.md#omnitron-service-installuninstallstatus) 및 [Linux 시스템 배포](../omnitron/cluster.md#linux-system-delivery)를 참조합니다.

## 활성화 및 검증 {#enable--start}

위의 `user` 범위의 경우 `omnitron service install --scope user`를 사용하여 설치합니다. 계획을 검토하고 필요한 중지 작업을 완료한 후에만 설치합니다. 준비 단계에서 owner 해시를 지정했다면 설치 시에도 동일한 해시를 제공합니다. 승인이 완료될 때까지 이전 계획과 런타임을 사용할 수 있는 상태로 유지합니다.

동일한 계정으로 결과를 다시 읽어 확인합니다.

```bash
omnitron service status
omnitron status
systemctl --user status omnitron-owner.service omnitron-daemon.service
```

`system` 범위의 경우 `--user` 없이 시스템 매니저를 점검합니다. owner, guardian 및 backend 커밋이 계획과 일치하는지 확인합니다. 애플리케이션을 변경하기 전에 누락되거나 오래된 owner 관측 상태가 있으면 먼저 조사합니다.

## 데이터베이스 설정 {#database-setup}

각 서비스가 사용하는 데이터베이스와 볼륨을 식별합니다. 라이브 스키마를 [마이그레이션 이력](../omnitron/releases.md#inspect-migration-provenance)과 비교합니다. 스키마 변경을 승인하기 전에 격리된 복사본을 대상으로 복구 테스트를 수행합니다.

## 리버스 프록시 {#reverse-proxy-nginx}

퍼블릭 호스트 이름을 의도한 애플리케이션 게이트웨이로 라우팅합니다. 관리 리스너는 비공개로 유지합니다. 퍼블릭 경로를 통한 일반 사용자 요청과 각 종속성에 대한 별도의 준비 상태 확인을 검증합니다.

## TLS 인증서 {#tls-via-lets-encrypt}

인그레스에 구성된 인증서 공급자를 사용합니다. 프록시를 변경한 후 호스트 외부에서 호스트 이름, 인증서 체인 및 갱신 경로를 확인합니다.

## 업데이트 {#updating}

| 변경 사항 | 절차 |
| --- | --- |
| 애플리케이션 코드 | [릴리스 검토 및 실행](./index.md#preview-the-change) |
| Backend만 변경 | [역할 식별자 및 핸드오프](../omnitron/architecture.md#component-map)를 확인하고 애플리케이션 세대가 유지되는지 검증합니다 |
| Owner 또는 guardian | 역할을 교체하기 전에 서비스 정의, 다운타임, 보존된 데이터 및 복귀 계획을 검토합니다 |

관리 연결이 끊어지면 두 번째 변경을 실행하기 전에 [기존 시도 내역을 점검](../omnitron/releases.md#remote-start-evidence)합니다. 새 owner는 선택한 애플리케이션 아티팩트를 검증하거나 다시 설치해야 할 수 있습니다. 수신 대상에서 배포 상태를 확인합니다.

## 백업 {#backups}

각 데이터베이스를 담당하는 데몬에서 [일정 및 실제 백업 결과](../omnitron/cli.md#backups)를 확인합니다. 복구 계획에 외부 볼륨을 포함합니다. 릴리스 전환만으로는 데이터베이스 콘텐츠를 복원할 수 없습니다.

## 멀티 서버 플릿 {#multi-server-fleet}

각 호스트에서 [원격 상태 확인](../omnitron/cli.md#check-a-running-node)을 실행하고 현재 역할을 기록합니다. 등록된 노드 전반의 런타임 변경에는 [Fleet 워크플로](../omnitron/cli.md#fleet-operations)를 사용합니다.

## 모니터링 {#monitoring}

등록된 프로젝트 및 스택에 대해 `omnitron stack status example test`와 서비스 상태를 비교합니다. 애플리케이션 로그와 저널에서 동일한 시간 범위를 점검합니다. 사용자 서비스의 경우 다음 명령을 실행합니다.

```bash
journalctl --user -u omnitron-owner.service -u omnitron-daemon.service --since "15 minutes ago"
```

## 방화벽 {#firewall}

이 호스트의 실제 리스너와 허용된 클라이언트 목록을 파악합니다. 의도한 인그레스만 외부에서 접근 가능하고 관리 경로가 컨트롤러에서 작동하는지 확인합니다.

## 보안 강화 체크리스트 {#hardening-checklist}

- 서비스 식별자와 상태 파일 및 자격 증명 파일에 대한 권한을 확인합니다.
- 시크릿이 애플리케이션 아카이브와 로그에 포함되지 않도록 유지합니다.
- 보존된 런타임과 이전 릴리스가 여전히 사용 가능한지 확인합니다.
- 배포 후 사용자가 기록했을 데이터를 포함하여 복구 테스트를 수행합니다.

## Linux 호스트를 선택해야 하는 경우 {#when-bare-metal-beats-dockerk8s}

팀에서 호스트, 스토리지, 인그레스 및 복구를 직접 관리하는 경우 이 모델을 선택합니다. 스케줄러가 이미 애플리케이션 레플리카를 소유하고 있다면 해당 워크로드에 대해서는 스케줄러의 수명 주기 및 상태 제어를 사용합니다.

## 참고 항목 {#see-also}

- [배포 체크리스트](./index.md)
- [프로젝트 및 스택 작업](../omnitron/projects.md)
- [백업 및 데이터 복구](../omnitron/cli.md#backups)
