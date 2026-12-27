---
sidebar_position: 3
id: "ko/community/changelog"
slug: "/ko/docs/community/changelog"
title: "릴리스 노트"
description: "Omnitron에 포함된 변경 사항, 일치하는 소스 코드를 찾는 방법 및 업그레이드 계획 수립 방법을 안내합니다."
locale: "ko"
canonicalId: "community/changelog"
canonicalSha256: "75ff28cdcdad8bd1"
---

# 릴리스 노트 {#release-notes}

[API 색인](../reference/api-index.mdx)은 [Omnitron 0.4.39](https://github.com/omnitron-dev/omni/tree/v0.4.39)의 35개 패키지를 다룹니다.
이 페이지에서는 설정, 애플리케이션 코드 및 운영에 영향을 미치는 주요 변경 사항을 설명합니다.
모든 릴리스 내역은 [전체 변경 로그](https://github.com/omnitron-dev/omni/blob/v0.4.39/CHANGELOG.md)에서 확인할 수 있습니다.

## 0.4.39 버전의 주요 변경 사항 {#where-to-find-release-notes}

| 작업 | 확인할 사항 |
| --- | --- |
| [Titan 이벤트 배치](../titan/modules/events.mdx#transactions) 커밋 | 이제 커밋 시 각 확인 응답을 기다리며, 실패 시 중단됩니다. 각 배치는 한 번씩만 사용하고 이전 효과를 조정(reconcile)하십시오. |
| 저장하지 않은 작업 열어 두기 | [Prism 업데이트 알림](../frontend/prism/components.md#update-notices)은 새 빌드와 리소스 로드 실패를 구분합니다. [Console](../omnitron/console.md#publishing-console-updates)은 편집기를 유지한 채 새로고침을 제공합니다. |
| 재시작 진단 | 준비 상태를 읽을 때는 [시작 세대(launch generation)](../omnitron/console.md#which-launch)를 사용하십시오. 로그 기록은 재시작 전반에 걸쳐 이어질 수 있습니다. 액세스가 거부되면 영향을 받은 스냅샷이 지워집니다. |
| 첫 페인트(first paint) 개선 | [Lumen 레이아웃](../lumen/this-site.md#client-asset-url)은 핑거프린트가 적용된 글꼴을 미리 로드하고 동일한 CSS URL을 공유할 수 있습니다. Prism은 활성화 전에 사이드바에서 활성 페이지의 위치를 잡습니다. |
| 더 최신 브랜치 검토 | 단일 업데이트에 대해 [두 소스 리비전을 모두 고정](../omnitron/releases.md#published-source)하십시오. 등록된 체크아웃은 그대로 유지됩니다. |
| 이전 인프라 증적 검증 | [마운트 검사](../omnitron/backend-handoff.md#historical-mounts)는 동일한 Docker 관찰 결과를 사용하여 전체 이력 영수증(historical receipt)을 검증할 수 있습니다. 네이티브 배포는 아카이브 검증과 추출에 모두 예산을 할당합니다. |

## 0.4.38 버전의 주요 변경 사항 {#release-0-4-38}

| 작업 | 변경 사항 |
| --- | --- |
| 패키지 설치 | 워크스테이션과 CI에서 [로그인 없이 패키지를 다운로드](../getting-started/package-registry.md)할 수 있습니다. 게시에는 여전히 관리형 게시자(managed publisher)가 필요합니다. |
| 로컬 이벤트 전달 확인 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery)를 사용하면 생산자가 아웃박스(outbox) 항목을 전달 완료로 표시하기 전에 즉시 리스너(immediate listener)를 기다릴 수 있습니다. 컨슈머는 여전히 중복을 처리해야 합니다. |
| 게이트웨이 업데이트 | 검토된 [게이트웨이 변경](../omnitron/releases.md#prepare-gateway)은 호환되는 호스트에서 기존 OpenResty Lua 모듈 하나를 스테이징할 수 있습니다. 검토에는 실행 중인 워커, 두 트리 및 복귀 릴리스(return release)가 포함됩니다. |
| 실패한 시작 평가 | 유지된 배포 경로는 최신 HTTP 프로브 결과를 확인합니다. 동일한 캐시된 실패를 여러 번 확인하는 것만으로는 롤백을 승인할 수 없습니다. |
| 게시 복구 | GitHub 릴리스만 누락된 경우, 복구하기 전에 [원본 릴리스 워크스페이스를 검증](./contributing.md#browser-approval-for-a-package-batch)하십시오. |

## 작업별 최근 변경 사항 {#recent-changes}

- **0.4.37**에서는 Xec 스택 업데이트 시 인프라 보존이 기본값으로
  설정되었습니다. 기존 직접 게이트웨이(direct gateway)는 전환 전에
  새 정적 에셋을 스테이징할 수 있습니다. 먼저 [릴리스 승인](../omnitron/releases.md)을 확인하십시오.
- **0.4.35–0.4.36**에서는 검토된 레지스트리 SDK 전환과 애플리케이션이
  계속 실행되는 동안 롤백 스냅샷을 준비하는 기능이 추가되었습니다.
- **0.4.32**에서는 Lumen에 키보드로 접근 가능한 소스 복사 기능이
  추가되었습니다. Netron React에는 마운트된 뷰에 대한 쿼리 제거 및
  캐시 지우기 기능이 추가되었습니다.

## 0.4.17 버전의 주요 변경 사항 {#release-0-4-17}

| 영역 | 사용자에게 달라지는 점 |
| --- | --- |
| 액세스 복구 | 설치 소유자는 패스키를 등록하고 일회용 코드를 오프라인으로 보관할 수 있습니다. 이후 페어링된 애플리케이션이 소유자의 비밀번호를 교체하고 이전 세션을 해지할 수 있습니다. [소유자 복구](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 프로젝트 SDK | 릴리스에서 애플리케이션과 함께 커밋된 SDK 아카이브를 요구할 수 있습니다. 로컬 개발 후에는 `omnitron sdk vendored`로 해당 배포본을 복원하고 `omnitron sdk status`로 설치된 파일을 검증하십시오. [SDK 선택](../omnitron/releases.md) |
| 오브젝트 스토리지 | S3 복사는 유니코드, 공백 및 리터럴 퍼센트 이스케이프가 포함된 키를 보존합니다. [스토리지 작업](../titan/modules/storage.md#operations) |

## 0.4.16 버전의 주요 변경 사항 {#release-0-4-16}

| 영역 | 사용자에게 달라지는 점 |
| --- | --- |
| 원격 배포 | 연결이 끊어지면 컨트롤러가 수신 노드의 시작 결과와 확인된 파일을 사용하여 재시도할 수 있습니다. 부분 시작 시 이미 온라인 상태인 애플리케이션이 보고됩니다. [배포 복구](../omnitron/releases.md) |
| 문서 | Lumen은 HTML, Markdown 및 PDF 전반에서 테이블 헤더와 열 정렬을 보존합니다. 코드 주석은 두 테마 모두에서 가독성을 유지합니다. 이동 경로(breadcrumb)는 첫 번째로 렌더링된 페이지부터 활성 테마를 따릅니다. [Lumen](../lumen/architecture.md) |
| React 애플리케이션 | Prism은 프로바이더 목록이 다시 빌드될 때 자식 상태를 유지합니다. Netron은 클라이언트별로 기본 메모리 세션을 격리하며, React 클라이언트와 인증 프로바이더에서 명시적인 브라우저 스토리지를 준수합니다. [React용 Netron](../frontend/netron/multi-backend.md) |
| 알림 | 시작 중에 Rotif를 닫으면 대기 중인 게시자가 해제됩니다. 다중 프로세스 구독은 전체 채널 패턴을 보존합니다. [Titan 알림](../titan/modules/notifications.mdx) |

## 0.4.15 버전의 주요 변경 사항 {#release-0-4-15}

| 원하는 작업 | 시작 위치 |
| --- | --- |
| 하나의 프로젝트에서 여러 에이전트와 협업하기 | 룸(room)을 만들고 리더를 선택한 뒤 로컬 어댑터를 연결합니다. 멤버들은 메모를 공유하고 작업을 할당받을 수 있습니다. [Agent Studio](../omnitron/studio.md#team-room) |
| 작업 자동화하기 | 플로우를 그리고 샘플 이벤트를 미리 본 다음 활성화 전에 다음 리비전을 검토합니다. 등록된 다른 컨트롤러는 자체 검토를 위해 비활성 초안을 수신할 수 있습니다. [이벤트 플로우](../omnitron/flows.md) |
| 노드가 스토리지 경고를 발생시킨 이유 확인하기 | Console에서 보고한 Linux 노드의 RAID 및 NVMe 관찰 결과를 검사합니다. [호스트 스토리지 상태](../omnitron/diagnostics.md#host-storage-health) |
| 문서 사이트 구축하기 | Lumen은 병렬 렌더링 중에 페이지 간에 실행을 양보(yield)하며, 렌더러를 로드하지 않고도 게시된 세대를 제공할 수 있습니다. [대규모 코퍼스 렌더링](../lumen/architecture.md#rendering-a-large-corpus) |

이번 릴리스에는 컨트롤러 업데이트, 릴리스 보존, Netron React 및 Prism도 포함됩니다. 전체 목록과 이전 릴리스는 [저장소 변경 로그](https://github.com/omnitron-dev/omni/blob/v0.4.15/CHANGELOG.md)를 참조하십시오.

## 설치본과 소스 코드 대조 {#versioning-policy}

1. `npm ls @omnitron-dev/titan` 명령으로 설치된 패키지를 확인하거나, 애플리케이션에서 사용하는 패키지로 대체하여 확인하십시오.
2. 일치하는 Git 태그를 여십시오. 해당 매니페스트에 지원되는 런타임과 피어 종속성(peer dependency) 범위가 선언되어 있습니다.
3. **main**으로 설명된 변경 사항에 의존하기 전에는 명시된 커밋을 확인하십시오. **Design proposal**은 아직 구현할 작업이 남아 있는 명세를 나타냅니다.

### 패키지 버전의 정렬 방식 {#per-package-versioning}

Xec 릴리스 워크플로는 릴리스를 준비할 때 작성된 **Unreleased** 노트를 해당 버전 섹션으로 승격합니다. 이 저장소는 게시된 패키지 세트 전체에 하나의 릴리스 버전을 사용합니다. Xec 및 Kysera와 같은 독립 프로젝트는 자체 릴리스 이력을 가집니다. [릴리스 프로세스](./contributing.md#release-process)

### 1.0 이전 버전 호환성 {#pre-10-exception}

1.0 이전 마이너 릴리스에서는 공개 계약(public contract)이 변경될 수 있습니다. 독립적으로 배포되는 서비스를 업그레이드할 때는 클라이언트와 서버를 함께 확인하십시오.

## 업그레이드 계획 수립 {#upgrade-guides}

중간 버전들의 변경 로그 항목을 읽고, 종속성 그래프를 고정한 뒤 프로젝트에서 사용하는 경로를 테스트하십시오. 런타임 업데이트에는 호환되는 애플리케이션 빌드와 검증된 복구 경로도 필요합니다. [호환성](../reference/compatibility.md) · [런타임 업데이트](../omnitron/cli.md#local-runtime-updates)

### 호환성을 깨는 변경 사항 식별 {#breaking-change-communication}

태그가 지정된 두 변경 로그, 공개 선언 및 애플리케이션이 사용하는 경로에 대한 마이그레이션 노트를 비교하십시오. [마이그레이션 가이드](../titan/migrations/index.md)에서는 구체적인 전환 방법과 제안된 설계를 설명합니다.

### 지원 범위 확인 {#support-windows}

런타임 요구 사항은 [호환성](../reference/compatibility.md)을 참조하십시오. [보안 정책](./security.md#supported-versions)에서는 취약점 보고가 지원되는 릴리스 라인을 명시합니다.

## 릴리스 팔로우 {#subscribe-to-releases}

### 게시 날짜 {#release-cadence}

릴리스 날짜를 확인하려면 Git 태그를 사용하십시오. [패키지 레지스트리](../getting-started/package-registry.md)에는 마이그레이션된 아카이브의 가져오기 시간이 기록됩니다. 릴리스를 비교할 때는 정확한 패키지 버전과 무결성을 확인하십시오.

GitHub에서 [릴리스 아카이브](https://github.com/omnitron-dev/omni/releases) 및 [Atom 피드](https://github.com/omnitron-dev/omni/releases.atom)를 제공합니다. 패키지를 독립적으로 확인하려면 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`를 실행하십시오.

### 관련 참조 {#see-also}

[패키지 색인](../reference/packages.md)에서 역할별로 패키지를 찾거나, [API 색인](../reference/api-index.mdx)에서 공개 심볼을 검사할 수 있습니다.
