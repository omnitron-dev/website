---
sidebar_position: 3
id: "ko/community/changelog"
slug: "/ko/docs/community/changelog"
title: "릴리스 노트"
description: "Omnitron에 포함된 변경 사항, 일치하는 소스를 찾는 방법 및 업그레이드 계획 수립 방법을 안내합니다."
locale: "ko"
canonicalId: "community/changelog"
canonicalSha256: "270e13247ee784de"
---

# 릴리스 노트 {#release-notes}

[API 색인](../reference/api-index.mdx)에서는
[Omnitron 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40)에 포함된 35개 패키지를 다룹니다.
이 페이지에서는 설정, 애플리케이션 코드 및 운영에 영향을 미치는 주요 변경 사항을 설명합니다.
모든 릴리스 내역은 [전체 변경 로그](https://github.com/omnitron-dev/omni/blob/v0.4.40/CHANGELOG.md)에서 확인할 수 있습니다.

## 0.4.40의 주요 변경 사항 {#where-to-find-release-notes}

| 작업 | 확인 사항 |
| --- | --- |
| [Console](../omnitron/console.md#backups)에서 백업 및 작업 공간 범위 검토 | 사이드바와 명령 팔레트에서 컨트롤러 및 프로젝트 작업을 다섯 개의 섹션으로 분류합니다. 새로운 **Backups** 페이지(`/backups`)는 적용 범위, 검색 가능한 아카이브 기록 및 작업 영수증을 표시합니다. 노드의 SSH 대상을 편집하면 이전 자격 증명이 지워지며 명시적인 선택이 필요합니다. |
| 로컬 게이트웨이 Lua 모듈 다시 로드 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)는 두 Git 커밋 간의 단일 `lua/*.lua` 변경 사항을 현재 마운트된 라이브 파일과 대조해 검토하고, 컨테이너를 유지한 상태에서 교체된 OpenResty 워커를 검증합니다. |
| 거부된 직접 게이트웨이 업로드 복구 | 수신 측은 들어오는 아카이브를 등록된 서비스 계정(`0600`)으로 기록하고 게시 전에 파일 식별 정보를 검증합니다. [게이트웨이 스테이징](../omnitron/releases.md#prepare-gateway)은 거부 이후 검토된 단일 정적 전용 재시도를 지원합니다. |
| 중단된 백엔드 핸드오프 재개 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation)는 중단된 활성화를 읽기 전용으로 검사합니다. 관리형 macOS 사용자 설치는 언로드된 감독 상태를 검증하고, 복원된 소스가 종료된 후 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)를 지원합니다. |
| [Titan](../titan/application/shutdown.md#appstop-options)에서 정상 종료 시간 제한 | 직접 호출하는 `app.stop({ timeout })`는 드레인, 훅, 종료 작업, 리소스 해제, Netron 중지 및 정리 핸들러 전반에 걸쳐 하나의 단조(monotonic) 마감 시간을 공유합니다. |
| UI에서 포커스와 스크롤을 예측 가능하게 유지 | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour)는 데스크톱 레이아웃으로 전환될 때 드로어를 닫고 포커스 트랩과 스크롤 잠금을 해제합니다. [지식 그래프](../frontend/prism/components.md#knowledgegraph)는 확장된 대화 상자의 레이블을 제목에서 가져오고 포커스를 Expand 버튼으로 되돌립니다. [Lumen 탭](../lumen/architecture.md#static-html-and-selective-react-activation)은 하이드레이션 중 포커스된 패널을 활성 상태로 유지하고 포인터 누름 중에는 패널 축소를 지연합니다. |

## 0.4.39의 주요 변경 사항 {#release-0-4-39}

| 작업 | 확인 사항 |
| --- | --- |
| [Titan 이벤트 배치](../titan/modules/events.mdx#transactions) 커밋 | 이제 커밋 시 각 확인 응답(acknowledgement)을 기다리며 실패 시 중지됩니다. 각 배치는 한 번만 사용하고 이전의 부수 효과를 조정해야 합니다. |
| 저장하지 않은 작업 유지 | [Prism 업데이트 알림](../frontend/prism/components.md#update-notices)은 새 빌드와 리소스 로드 실패를 구분합니다. [Console](../omnitron/console.md#publishing-console-updates)은 편집기를 유지한 채로 새로 고침을 제공합니다. |
| 재시작 진단 | 준비 상태를 확인할 때 [실행 세대(launch generation)](../omnitron/console.md#which-launch)를 사용합니다. 로그 기록은 여러 번의 재시작에 걸쳐 이어질 수 있습니다. 액세스가 거부되면 영향을 받은 스냅샷이 지워집니다. |
| 초기 페인트 개선 | [Lumen 레이아웃](../lumen/this-site.md#client-asset-url)은 핑거프린트가 적용된 글꼴을 미리 로드하고 동일한 CSS URL을 공유할 수 있습니다. Prism은 활성화 전에 사이드바에서 현재 활성 페이지의 위치를 맞춥니다. |
| 최신 브랜치 검토 | 단일 업데이트에 대해 [두 소스 리비전을 모두 고정](../omnitron/releases.md#published-source)합니다. 등록된 체크아웃은 그대로 유지됩니다. |
| 이전 인프라 증적 검증 | [마운트 검사](../omnitron/backend-handoff.md#historical-mounts)는 동일한 Docker 관찰 결과를 사용해 전체 이력 영수증을 검증할 수 있습니다. 네이티브 전달은 아카이브 검증과 추출 모두에 예산을 할당합니다. |

## 0.4.38의 주요 변경 사항 {#release-0-4-38}

| 작업 | 변경 사항 |
| --- | --- |
| 패키지 설치 | 워크스테이션과 CI에서 [로그인 없이 패키지를 다운로드](../getting-started/package-registry.md)할 수 있습니다. 게시는 여전히 관리형 게시자(managed publisher)를 통해서만 가능합니다. |
| 로컬 이벤트 전달 확인 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery)를 사용하면 생산자가 아웃박스 항목을 전달 완료로 표시하기 전에 즉시 실행 리스너를 기다릴 수 있습니다. 소비자는 여전히 중복을 처리해야 합니다. |
| 게이트웨이 업데이트 | 검토된 [게이트웨이 변경 사항](../omnitron/releases.md#prepare-gateway)은 호환되는 호스트에서 기존 OpenResty Lua 모듈 하나를 스테이징할 수 있습니다. 검토 대상에는 실행 중인 워커, 양쪽 트리 및 복귀 릴리스가 포함됩니다. |
| 실패한 실행 평가 | 유지된 배포 경로는 최신 HTTP 프로브 결과를 확인합니다. 동일한 캐시된 실패를 여러 번 확인하는 것만으로는 롤백이 승인되지 않습니다. |
| 게시 복구 | GitHub 릴리스만 누락된 경우, 복구하기 전에 [원래 릴리스 작업 공간을 검증](./contributing.md#browser-approval-for-a-package-batch)해야 합니다. |

## 작업별 최근 변경 사항 {#recent-changes}

- **0.4.37**에서는 Xec 스택 업데이트 시 인프라 보존이 기본값으로 변경되었습니다.
  기존 직접 게이트웨이는 전환 전에 새 정적 에셋을 스테이징할 수 있습니다.
  먼저 [릴리스 승인](../omnitron/releases.md)을 확인하시기 바랍니다.
- **0.4.35–0.4.36**에서는 검토된 레지스트리 SDK 전환과 애플리케이션이 계속
  실행되는 동안 롤백 스냅샷을 준비하는 기능이 추가되었습니다.
- **0.4.32**에서는 Lumen에 키보드로 접근 가능한 소스 복사 기능이 추가되었습니다.
  Netron React에는 마운트된 뷰에 대한 쿼리 제거 및 캐시 지우기 기능이 추가되었습니다.

## 0.4.17의 주요 변경 사항 {#release-0-4-17}

| 영역 | 주요 변경 내용 |
| --- | --- |
| 액세스 복구 | 설치 소유자는 패스키를 등록하고 일회용 코드를 오프라인으로 보관할 수 있습니다. 그러면 페어링된 애플리케이션이 소유자의 비밀번호를 교체하고 이전 세션을 해지할 수 있습니다. [소유자 복구](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 프로젝트 SDK | 릴리스에는 애플리케이션과 함께 커밋된 SDK 아카이브가 필요할 수 있습니다. 로컬 개발 후에는 `omnitron sdk vendored`로 해당 배포판을 복원하고 `omnitron sdk status`로 설치된 파일을 검증합니다. [SDK 선택](../omnitron/releases.md) |
| 객체 스토리지 | S3 복사 작업 시 유니코드, 공백 및 리터럴 퍼센트 이스케이프가 포함된 키가 보존됩니다. [스토리지 작업](../titan/modules/storage.md#operations) |

## 0.4.16의 주요 변경 사항 {#release-0-4-16}

| 영역 | 주요 변경 내용 |
| --- | --- |
| 원격 배포 | 연결이 끊어지면 컨트롤러는 수신 노드의 시작 결과와 확인된 파일을 사용해 재시도할 수 있습니다. 부분 시작 시에는 이미 온라인 상태인 애플리케이션을 보고합니다. [배포 복구](../omnitron/releases.md) |
| 문서화 | Lumen은 HTML, Markdown 및 PDF 전반에서 표 헤더와 열 정렬을 보존합니다. 코드 주석은 두 테마 모두에서 가독성을 유지합니다. 이동 경로(Breadcrumb)는 처음 렌더링된 페이지부터 활성 테마를 따릅니다. [Lumen](../lumen/architecture.md) |
| React 애플리케이션 | Prism은 프로바이더 목록이 다시 빌드될 때 자식 상태를 유지합니다. Netron은 클라이언트별로 기본 메모리 세션을 격리하며, React 클라이언트 및 인증 프로바이더에서 명시적 브라우저 스토리지를 준수합니다. [React용 Netron](../frontend/netron/multi-backend.md) |
| 알림 | 시작 중에 Rotif를 닫으면 대기 중인 게시자가 해제됩니다. 다중 프로세스 구독은 전체 채널 패턴을 보존합니다. [Titan 알림](../titan/modules/notifications.mdx) |

## 0.4.15의 주요 변경 사항 {#release-0-4-15}

| 원하는 작업 | 시작 위치 |
| --- | --- |
| 하나의 프로젝트에서 여러 에이전트와 협업하기 | 룸을 생성하고 리더를 선택한 다음 로컬 어댑터를 연결합니다. 구성원은 메모를 공유하고 할당된 작업을 수행할 수 있습니다. [Agent Studio](../omnitron/studio.md#team-room) |
| 작업 자동화하기 | 플로우를 작성하고 샘플 이벤트를 미리 본 다음, 활성화하기 전에 다음 리비전을 검토합니다. 등록된 다른 컨트롤러는 자체 검토를 위해 비활성 초안을 받을 수 있습니다. [이벤트 플로우](../omnitron/flows.md) |
| 노드에서 스토리지 경고가 발생한 이유 확인하기 | Console에서 보고한 Linux 노드의 RAID 및 NVMe 관찰 내역을 검사합니다. [호스트 스토리지 상태](../omnitron/diagnostics.md#host-storage-health) |
| 문서 사이트 구축하기 | Lumen은 병렬 렌더링 중에 페이지 간에 제어권을 양보하며, 렌더러를 로드하지 않고도 게시된 세대를 제공할 수 있습니다. [대규모 코퍼스 렌더링](../lumen/architecture.md#rendering-a-large-corpus) |

이 릴리스에는 컨트롤러 업데이트, 릴리스 보존, Netron React 및 Prism에 대한 변경 사항도 포함되어 있습니다. 전체 목록과 이전 릴리스는 [저장소 변경 로그](https://github.com/omnitron-dev/omni/blob/v0.4.15/CHANGELOG.md)에서 확인할 수 있습니다.

## 설치를 해당 소스와 일치시키기 {#versioning-policy}

1. `npm ls @omnitron-dev/titan`으로 설치된 패키지를 확인하거나 애플리케이션에서 사용하는 패키지로 대체하여 확인합니다.
2. 일치하는 Git 태그를 엽니다. 매니페스트에는 지원되는 런타임과 피어 종속성(peer dependency) 범위가 선언되어 있습니다.
3. **main**으로 설명된 변경 사항에 의존하기 전에 지정된 커밋을 확인합니다. **설계 제안(Design proposal)**은 아직 구현 작업이 남아 있는 사양을 나타냅니다.

### 패키지 버전 구성 방식 {#per-package-versioning}

Xec 릴리스 워크플로는 릴리스를 준비할 때 작성된 **Unreleased** 노트를 해당 버전 섹션으로 승격합니다. 이 저장소는 게시된 패키지 세트 전체에 대해 단일 릴리스 버전을 사용합니다. Xec 및 Kysera와 같은 독립 프로젝트는 자체 릴리스 기록을 보유합니다. [릴리스 프로세스](./contributing.md#release-process)

### 1.0 이전 버전 호환성 {#pre-10-exception}

1.0 이전의 마이너 릴리스에서는 공개 계약(public contract)이 변경될 수 있습니다. 독립적으로 배포된 서비스를 업그레이드할 때는 클라이언트와 서버를 함께 확인해야 합니다.

## 업그레이드 계획 수립 {#upgrade-guides}

중간 버전들의 변경 로그 항목을 읽고, 종속성 그래프를 고정하며, 프로젝트에서 사용하는 경로를 테스트합니다. 런타임 업데이트에는 호환되는 애플리케이션 빌드와 검증된 복구 경로도 필요합니다. [호환성](../reference/compatibility.md) · [런타임 업데이트](../omnitron/cli.md#local-runtime-updates)

### 호환성을 깨는 변경 사항 식별 {#breaking-change-communication}

애플리케이션이 사용하는 경로에 대해 두 태그의 변경 로그, 공개 선언 및 마이그레이션 노트를 비교합니다. [마이그레이션 가이드](../titan/migrations/index.md)에서는 구체적인 전환 방법을 설명하고 제안된 설계를 식별합니다.

### 지원 범위 확인 {#support-windows}

런타임 요구 사항은 [호환성](../reference/compatibility.md)을 참고합니다. [보안 정책](./security.md#supported-versions)에서는 취약점 보고를 위해 지원되는 릴리스 라인을 명시합니다.

## 릴리스 추적 {#subscribe-to-releases}

### 게시 날짜 {#release-cadence}

릴리스 날짜를 확인하려면 Git 태그를 사용합니다. [패키지 레지스트리](../getting-started/package-registry.md)에는 마이그레이션된 아카이브의 가져오기 시간이 기록됩니다. 릴리스를 비교할 때는 정확한 패키지 버전과 무결성을 확인해야 합니다.

GitHub에서는 [릴리스 아카이브](https://github.com/omnitron-dev/omni/releases)와 [Atom 피드](https://github.com/omnitron-dev/omni/releases.atom)를 제공합니다. 패키지를 개별적으로 확인하려면 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`를 실행합니다.

### 관련 참고 자료 {#see-also}

[패키지 색인](../reference/packages.md)에서 역할별로 패키지를 찾거나 [API 색인](../reference/api-index.mdx)에서 공개 심볼을 검사할 수 있습니다.
