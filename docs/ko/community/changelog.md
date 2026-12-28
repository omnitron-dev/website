---
sidebar_position: 3
id: "ko/community/changelog"
slug: "/ko/docs/community/changelog"
title: "릴리스 노트"
description: "Omnitron에 출시된 변경 사항, 해당 소스 코드 위치, 업그레이드 계획 방법을 안내합니다."
locale: "ko"
canonicalId: "community/changelog"
canonicalSha256: "2f44954f8293062d"
---

# 릴리스 노트 {#release-notes}

[API 인덱스](../reference/api-index.mdx)는
[Omnitron 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42)에 포함된 35개 패키지를 다룹니다.
이 페이지에서는 설정, 애플리케이션 코드, 운영에 영향을 미치는 변경 사항을 중점적으로 소개합니다.
모든 릴리스 내역은 [전체 변경 로그](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md)에서 확인할 수 있습니다.

## 0.4.42 출시 내용 {#where-to-find-release-notes}

- Lumen은 공유 구성 요소가 캐시를 초기화하기 전에 서버 스타일을 적용합니다. 대화형 예제는 계속 필요할 때만 불러옵니다.
- Netron React와 Prism은 명시한 접근 범위 안에서 동시 읽기 요청을 합칠 수 있습니다. Titan은 요청 수락 통계를 제공하고 재시도 대기 시간을 지킵니다.
- 관리자는 CLI 또는 Console에서 메트릭과 운영 로그를 따로 지울 수 있습니다. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- 콜드 스타트 후 애플리케이션을 실행하지 않고 로컬 게이트웨이 변경 사항을 검토합니다. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 출시 내용 {#release-0-4-41}

| 작업 | 확인할 사항 |
| --- | --- |
| 독립적인 데이터 소유자로 추가적(additive) PostgreSQL 마이그레이션 리허설 실행 | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations)와 `OmnitronProject`(`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`)는 writer fencing, 월별 파티션 검사, 영속 복구 영수증(durable recovery receipts)을 갖춘 전용 PostgreSQL 데이터 소유자(`OmnitronPreservedDataOwner`)를 대상으로 현행(incumbent), 후보(candidate), 호환 복귀(compatible return) 릴리스를 검증합니다. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations)는 동일 SDK 핸들러 복귀를 스테이징하며, `reviewRegistryCliRelease`는 이전 레지스트리 마이그레이션 프로그램을 검증합니다. |
| 커밋된 마이그레이션 사이에서 온라인 PostgreSQL 작업 실행 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks)에 하나의 세션 어드바이저리 잠금, 빌려온 `MigrationSqlClient`, 빌려온 Kysely `db`, `advisoryLockKey`를 공유하는 `afterMigration` 및 `afterMigrationPrefix` 콜백이 추가되었습니다. `HardenedMigrationRunner.upTo(target)`은 대상까지 포함하는 접두사(inclusive prefix) 범위를 적용합니다. |
| 실시간 문서 협업 및 구조화된 리뷰 워크플로 수행 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx)는 14개의 마이그레이션(`lumen_001`–`lumen_014`)에 걸쳐 `LumenService`를 38개의 RPC 메서드로 확장했습니다. 재개 가능한 커서를 지원하는 범위 편집, 리비전 이력 및 복원, 앵커된 토론 및 멘션, 제안, 조건부 리뷰 라우트/단계/정족수/리마인더/에스컬레이션/재조정(rebalancing), 리뷰 개요 및 분석 스트림, 개인 수신함 읽음 확인, 다중 인스턴스 Redis 선택 동기화(`createRedisLiveEditBus`)가 포함됩니다. [Prism 리서치 워크스페이스](../frontend/prism/research.md)에는 `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, 시각적 TipTap 수식/표, `useKnowledgeNavigation`이 추가되었습니다. |
| DOM 선택 영역을 Markdown 소스에 매핑하고 수학적 증명 대안 추적 | `@omnitron-dev/lumen-ast`에 정확한 UTF-16 소스-텍스트 투영(projection)을 위한 `projectTextRange`가 추가되었으며([작성 가이드](../lumen/authoring.md#programmatic-ast-and-ui)), `@omnitron-dev/lumen`에는 `CorpusGraph` 수학 출판물(mathematical publications)과 다중 증명 지원 재계산 기능이 추가되었습니다([Lumen 개요](../lumen/overview.md#mathematical-publications)). |
| 접근 권한 철회 시 오래된 캐시 초기화 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries)는 최종 401/403 응답 시 일반 쿼리 및 무한 쿼리 항목과 `keepPreviousData`를 모두 지우고, `setError` 호출 시 대기 중인 읽기를 취소합니다. `@omnitron-dev/netron-browser/middleware`(및 `@omnitron-dev/prism/netron`)는 `isAuthError`와 함께 `errorStatus`를 내보냅니다. |
| [Console](../omnitron/console.md)에서 알림, 플로우, 컨테이너, 트레이스, 대시보드 분류(triage) | 통합 알림 및 플로우 수신함(`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` 및 `ReviewDialog`), 알림 규칙의 낙관적 리비전 가드(`expectedRevision`), 컨테이너 작업에 대한 `expectedContainerId` 바인딩, 로그-투-트레이스(Logs-to-Traces) 탐색, 프로젝트 및 파이프라인 검색, 오래된 준비 상태(readiness) 만료 처리, 키보드 대시보드 편집 기능이 추가되었습니다. |

## 0.4.40 출시 내용 {#release-0-4-40}

| 작업 | 확인할 사항 |
| --- | --- |
| [Console](../omnitron/console.md#backups)에서 백업 및 워크스페이스 범위 검토 | 사이드바와 명령 팔레트가 컨트롤러 및 프로젝트 작업을 다섯 개 섹션으로 그룹화합니다. 새로운 **백업(Backups)** 페이지(`/backups`)에서는 커버리지, 검색 가능한 아카이브 레코드, 작업 영수증을 확인할 수 있습니다. 노드의 SSH 대상을 편집하면 기존 자격 증명이 초기화되며 명시적인 재선택이 필요합니다. |
| 로컬 게이트웨이 Lua 모듈 재로드 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)는 마운트된 라이브 파일을 기준으로 두 Git 커밋 간의 `lua/*.lua` 변경 사항 하나를 검토하고, 컨테이너를 유지한 채 교체된 OpenResty 워커를 검증합니다. |
| 거부된 직접 게이트웨이 업로드 복구 | 수신 측에서는 등록된 서비스 계정(`0600`)으로 수신 아카이브를 기록하고 게시 전에 파일 신원을 검증합니다. [게이트웨이 스테이징](../omnitron/releases.md#prepare-gateway)은 거부 후 검토된 단일 정적 전용(static-only) 재시도를 지원합니다. |
| 중단된 백엔드 핸드오프 재개 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation)는 중단된 활성화를 읽기 전용으로 검사합니다. 관리형 macOS 사용자 설치 환경은 언로드된(unloaded) 슈퍼비전을 검증하며, 복원된 소스가 종료된 후 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)를 지원합니다. |
| [Titan](../titan/application/shutdown.md#appstop-options)에서 정상 종료(graceful shutdown) 시간 제한 | 직접 호출하는 `app.stop({ timeout })`은 드레인, 훅, 종료 작업, 리소스 해제(disposal), Netron 중지, 정리 핸들러 전반에서 하나의 단조(monotonic) 마감 시간을 공유합니다. |
| UI에서 포커스와 스크롤을 예측 가능하게 유지 | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour)는 데스크톱 레이아웃으로 전환될 때 드로어를 닫고 포커스 트랩과 스크롤 잠금을 해제합니다. [지식 그래프(Knowledge graph)](../frontend/prism/components.md#knowledgegraph)는 확장된 대화상자에 제목 기반 레이블을 지정하고 닫힐 때 포커스를 확장(Expand) 버튼으로 되돌립니다. [Lumen 탭](../lumen/architecture.md#static-html-and-selective-react-activation)은 하이드레이션(hydration) 중 포커스된 패널을 활성 상태로 유지하며 포인터를 누르는 동안 패널 접힘을 지연시킵니다. |

## 0.4.39 출시 내용 {#release-0-4-39}

| 작업 | 확인할 사항 |
| --- | --- |
| [Titan 이벤트 배치](../titan/modules/events.mdx#transactions) 커밋 | 이제 커밋은 각 응답 확인(acknowledgement)을 기다리며 실패 시 중단됩니다. 각 배치는 한 번만 사용하고 이전 효과를 조정(reconcile)해야 합니다. |
| 저장하지 않은 작업 열어 두기 | [Prism 업데이트 알림](../frontend/prism/components.md#update-notices)은 새 빌드와 리소스 로드 실패를 구분합니다. [Console](../omnitron/console.md#publishing-console-updates)은 편집기를 유지한 상태로 새로고침을 제공합니다. |
| 재시작 진단 | 준비 상태(readiness)를 확인할 때는 [실행 세대(launch generation)](../omnitron/console.md#which-launch)를 사용합니다. 로그 이력은 여러 재시작에 걸쳐 유지될 수 있습니다. 접근이 거부되면 영향을 받은 스냅샷이 지워집니다. |
| 첫 번째 페인트(first paint) 개선 | [Lumen 레이아웃](../lumen/this-site.md#client-asset-url)은 지문(fingerprint)이 적용된 폰트를 프리로드하고 동일한 CSS URL을 공유할 수 있습니다. Prism은 활성화 전에 사이드바에서 활성 페이지 위치를 맞춥니다. |
| 최신 브랜치 검토 | 단일 업데이트를 위해 [두 소스 리비전을 모두 고정](../omnitron/releases.md#published-source)할 수 있습니다. 등록된 체크아웃은 그대로 유지됩니다. |
| 이전 인프라 증적 검증 | [마운트 검사](../omnitron/backend-handoff.md#historical-mounts)는 동일한 Docker 관측 결과를 사용하여 전체 이력 영수증을 검증할 수 있습니다. 네이티브 전달은 아카이브 검증과 압축 해제를 모두 시간 예산에 반영합니다. |

## 0.4.38 출시 내용 {#release-0-4-38}

| 작업 | 변경 사항 |
| --- | --- |
| 패키지 설치 | 워크스테이션과 CI에서 [로그인 없이 패키지를 다운로드](../getting-started/package-registry.md)할 수 있습니다. 게시는 여전히 관리형 퍼블리셔(managed publisher)가 필요합니다. |
| 로컬 이벤트 전달 확인 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery)를 사용하면 프로듀서가 아웃박스 항목을 전달 완료로 표시하기 전에 즉각적인 리스너를 기다릴 수 있습니다. 컨슈머는 여전히 중복을 처리해야 합니다. |
| 게이트웨이 업데이트 | 검토된 [게이트웨이 변경](../omnitron/releases.md#prepare-gateway)은 호환되는 호스트에서 기존 OpenResty Lua 모듈 하나를 스테이징할 수 있습니다. 이 검토에는 실행 중인 워커, 두 트리, 복귀 릴리스가 포함됩니다. |
| 실패한 실행 평가 | 유지된 배포 경로는 최신 HTTP 프로브 결과를 확인합니다. 동일한 캐시된 실패를 여러 번 확인하는 것만으로는 롤백이 승인되지 않습니다. |
| 게시 복구 | GitHub 릴리스만 누락된 경우, 복구하기 전에 [원본 릴리스 워크스페이스를 검증](./contributing.md#browser-approval-for-a-package-batch)합니다. |

## 작업별 최근 변경 사항 {#recent-changes}

- **0.4.37**에서는 Xec 스택 업데이트 시 인프라 보존을 기본값으로 설정했습니다.
  기존 직접 게이트웨이는 전환 전에 새 정적 에셋을 스테이징할 수 있습니다.
  먼저 [릴리스 승인(release admission)](../omnitron/releases.md)을 확인합니다.
- **0.4.35–0.4.36**에서는 애플리케이션이 계속 실행되는 동안 검토된 레지스트리 SDK 전환과
  롤백 스냅샷 준비 기능을 추가했습니다.
- **0.4.32**에서는 Lumen에 키보드로 접근 가능한 소스 복사 기능을 추가했습니다.
  Netron React에는 마운트된 뷰를 위한 쿼리 제거 및 캐시 초기화 기능이 추가되었습니다.

## 0.4.17 출시 내용 {#release-0-4-17}

| 영역 | 사용자에게 달라지는 점 |
| --- | --- |
| 접근 복구 | 설치 소유자는 패스키를 등록하고 일회용 코드를 오프라인으로 보관할 수 있습니다. 이후 페어링된 애플리케이션이 소유자의 비밀번호를 교체하고 이전 세션을 철회할 수 있습니다. [소유자 복구](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 프로젝트 SDK | 릴리스에서 애플리케이션과 함께 커밋된 SDK 아카이브를 요구할 수 있습니다. 로컬 개발 후에는 `omnitron sdk vendored`로 해당 배포본을 복원하고 `omnitron sdk status`로 설치된 파일을 검증할 수 있습니다. [SDK 선택](../omnitron/releases.md) |
| 오브젝트 스토리지 | S3 복사는 유니코드, 공백, 리터럴 퍼센트 이스케이프가 포함된 키를 보존합니다. [스토리지 작업](../titan/modules/storage.md#operations) |

## 0.4.16 출시 내용 {#release-0-4-16}

| 영역 | 사용자에게 달라지는 점 |
| --- | --- |
| 원격 배포 | 연결이 끊어지면 컨트롤러는 수신 노드의 시작 결과와 확인된 파일을 사용하여 재시도할 수 있습니다. 부분 시작(partial start) 시에는 이미 온라인 상태인 애플리케이션을 보고합니다. [배포 복구](../omnitron/releases.md) |
| 문서 | Lumen은 HTML, Markdown, PDF 전반에서 표 헤더와 열 정렬을 보존합니다. 두 테마 모두에서 코드 주석의 가독성이 유지됩니다. 브레드크럼(breadcrumbs)은 처음 렌더링된 페이지부터 활성 테마를 따릅니다. [Lumen](../lumen/architecture.md) |
| React 애플리케이션 | Prism은 프로바이더 목록이 다시 빌드될 때 자식 상태를 유지합니다. Netron은 클라이언트별로 기본 메모리 세션을 격리하며, React 클라이언트와 인증 프로바이더에서 명시적인 브라우저 스토리지를 준수합니다. [React용 Netron](../frontend/netron/multi-backend.md) |
| 알림 | 시작 중에 Rotif를 종료하면 대기 중인 퍼블리셔가 해제됩니다. 다중 프로세스 구독은 전체 채널 패턴을 보존합니다. [Titan 알림](../titan/modules/notifications.mdx) |

## 0.4.15 출시 내용 {#release-0-4-15}

| 원하는 작업 | 시작 위치 |
| --- | --- |
| 하나의 프로젝트에서 여러 에이전트와 협업 | 룸을 만들고 리더를 선택한 다음 로컬 어댑터를 연결합니다. 멤버들은 노트를 공유하고 할당된 작업을 맡을 수 있습니다. [Agent Studio](../omnitron/studio.md#team-room) |
| 작업 자동화 | 플로우를 그린 뒤 샘플 이벤트를 미리 보고 활성화하기 전에 다음 리비전을 검토합니다. 등록된 다른 컨트롤러는 자체 검토를 위해 비활성 초안(draft)을 수신할 수 있습니다. [이벤트 플로우](../omnitron/flows.md) |
| 노드에서 스토리지 경고가 발생한 원인 파악 | Console에서 보고 중인 Linux 노드의 RAID 및 NVMe 관측 결과를 검사합니다. [호스트 스토리지 상태](../omnitron/diagnostics.md#host-storage-health) |
| 문서 사이트 구축 | Lumen은 병렬 렌더링 중에 페이지 간 양보(yield)를 수행하며 렌더러를 로드하지 않고도 게시된 세대(generation)를 제공할 수 있습니다. [대규모 코퍼스 렌더링](../lumen/architecture.md#rendering-a-large-corpus) |

이 릴리스에는 컨트롤러 업데이트, 릴리스 보존, Netron React, Prism 관련 내용도 포함됩니다. 전체 목록과 이전 릴리스 내역은 [저장소 변경 로그](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md)에서 확인할 수 있습니다.

## 설치 버전을 소스와 대조하기 {#versioning-policy}

1. `npm ls @omnitron-dev/titan`으로 설치된 패키지를 확인하거나, 애플리케이션에서 사용하는 패키지로 대체해 확인합니다.
2. 일치하는 Git 태그를 엽니다. 해당 매니페스트에 지원되는 런타임과 피어 의존성 범위가 선언되어 있습니다.
3. **main**으로 표기된 변경 사항의 경우, 이에 의존하기 전에 지정된 커밋을 확인합니다. **Design proposal**은 아직 구현 작업이 남아 있는 명세를 나타냅니다.

### 패키지 버전 정합 방식 {#per-package-versioning}

Xec 릴리스 워크플로는 릴리스를 준비할 때 작성된 **Unreleased** 노트를 버전별 섹션으로 승격합니다. 이 저장소는 배포되는 패키지 세트 전체에 단일 릴리스 버전을 사용합니다. Xec 및 Kysera와 같은 독립 프로젝트는 각자의 릴리스 이력을 갖습니다. [릴리스 프로세스](./contributing.md#release-process)

### 1.0 미만 버전 호환성 {#pre-10-exception}

1.0 미만의 마이너 릴리스에서는 공개 계약(public contract)이 변경될 수 있습니다. 독립적으로 배포된 서비스를 업그레이드할 때는 클라이언트와 서버를 함께 확인해야 합니다.

## 업그레이드 계획하기 {#upgrade-guides}

그 사이의 변경 로그 항목을 읽고, 의존성 그래프를 고정(pin)한 뒤, 프로젝트에서 사용하는 경로를 검증합니다. 런타임 업데이트 시에는 호환되는 애플리케이션 빌드와 테스트된 복구 경로도 필요합니다. [호환성](../reference/compatibility.md) · [런타임 업데이트](../omnitron/cli.md#local-runtime-updates)

### 호환성이 깨지는 변경 사항 식별하기 {#breaking-change-communication}

애플리케이션에서 사용하는 경로에 대해 두 태그의 변경 로그, 공개 선언, 마이그레이션 노트를 비교합니다. [마이그레이션 가이드](../titan/migrations/index.md)에서는 구체적인 전환 방법과 제안된 설계를 안내합니다.

### 지원 범위 확인하기 {#support-windows}

런타임 요구 사항은 [호환성](../reference/compatibility.md) 문서를 참고합니다. [보안 정책](./security.md#supported-versions)에서는 취약점 보고가 지원되는 릴리스 라인을 명시합니다.

## 릴리스 소식 받아보기 {#subscribe-to-releases}

### 배포 일자 확인 {#release-cadence}

릴리스 날짜를 확인할 때는 Git 태그를 사용합니다. [패키지 레지스트리](../getting-started/package-registry.md)에는 마이그레이션된 아카이브의 가져오기 시간이 기록됩니다. 릴리스를 비교할 때는 정확한 패키지 버전과 무결성을 확인합니다.

GitHub에서 [릴리스 아카이브](https://github.com/omnitron-dev/omni/releases)와 [Atom 피드](https://github.com/omnitron-dev/omni/releases.atom)를 제공합니다. 패키지를 개별적으로 확인하려면 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` 명령을 실행합니다.

### 관련 참고 문서 {#see-also}

[패키지 색인](../reference/packages.md)에서 역할별로 패키지를 찾거나, [API 색인](../reference/api-index.mdx)에서 공개 심볼을 확인할 수 있습니다.
