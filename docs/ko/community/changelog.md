---
sidebar_position: 3
id: "ko/community/changelog"
slug: "/ko/docs/community/changelog"
title: "릴리스 노트"
description: "Omnitron에 포함된 변경 사항, 일치하는 소스 코드 위치 및 업그레이드 계획 방법을 안내합니다."
locale: "ko"
canonicalId: "community/changelog"
canonicalSha256: "43248f587d4349f1"
---

# 릴리스 노트 {#release-notes}

[API 색인](../reference/api-index.mdx)에서는
[Omnitron 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43)의 35개 패키지를 다룹니다.
이 페이지에서는 설정, 애플리케이션 코드 및 운영에 영향을 미치는 주요 변경 사항을 소개합니다.
모든 릴리스 내역은 [전체 변경 로그](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md)를 참고하십시오.

## 0.4.43에 포함된 변경 사항 {#where-to-find-release-notes}

| 영역 | 확인할 내용 |
| --- | --- |
| Docker JSON-RPC 상태 검사 및 프로브 자격 증명 강화 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service)에 선택적 옵션인 `boundedProbe`, `requireResult`, `probeNetrcFile` 및 `probeNetrcAuth`(`'basic' \| 'digest'`)가 추가되었으며, 이는 [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest)와 함께 동작합니다. [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state)는 현재 컨테이너 인스턴스에 맞게 필터링된 `startedAt` 및 `healthCheck`(`{ completedAt, exitCode }`)를 보고합니다. |
| 릴리스 게이트 시간 제한, SDK 보존 작업 병렬화 및 레지스트리 기준선 추적 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy)는 Git에 고정되고 모든 게이트 실행 전에 다시 확인되는 게이트별 제한 시간(`1..1440`분, 기본값 `120`분)을 설정합니다. SDK 보존 작업은 2초 간격의 진행률 출력과 함께 복사 및 해시 계산을 병렬로 수행하며, [`sdk status --stack`](../omnitron/cli.md#development-sdk)는 승인된 `local-sync` 업데이트 체인(`registrySdk`)을 검증하고, [백엔드 핸드오프](../omnitron/backend-handoff.md#replace-the-backend)는 후보 아티팩트와 롤백 아티팩트는 물론 가디언의 `prepareBinding` 체크포인트까지 검증합니다. |
| Lumen MCP 도구 구성 및 오래된 구문 강조/스캔 취소 | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access)는 도구당 128개 요소 제한과 원자적 충돌 롤백을 적용하여 Lumen의 도구와 리소스를 애플리케이션 소유의 `McpServer`에 연결합니다. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui)는 `{ signal }`을 수락하고, `CodeBlock`은 대체된 구문 강조를 중단하고 스타일이 적용되지 않은 뒷부분을 접으며, `DocumentCode`는 증분 새로 고침을 수행하고, [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing)는 취소된 SQL 스캔을 페이지 경계에서 중단합니다. |
| Titan 캐시, 상태 검사, 데이터베이스, 스케줄러 및 이벤트 보장 강화 | [`HealthService`](../titan/modules/health.mdx#ttl-caching)는 세대(generation)별로 동시 캐시 검사를 병합하고 중단된 DB/Redis 드라이버 프로브를 격리합니다. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context)는 중첩/외부 트랜잭션을 차단(fencing)하고 PostgreSQL 최종 확정 재시도를 직접적인 `40001`/`40P01` 오류로 제한합니다. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions)는 `context.preventRetry()`, `observerTimeout` 및 `maxPendingObservers`를 추가합니다. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet)는 `getL2TagStats()`, 50,000개 태그 쌍에서의 L1 전용 오버플로 쓰기, `IL2CacheAdapter.expiresAt`, 절대 데드라인이 적용된 직렬화 쓰기 지연(write-back) 및 데코레이터 펜싱(fencing)을 추가합니다. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery)는 `before` 인터셉터 이후에 확인 응답(acknowledged) 리스너의 스냅샷을 생성하고 `@omnitron-dev/eventemitter` 버전 일치를 검증합니다. |
| 민감한 브라우저 읽기 격리 및 Netron 전송 계층 강화 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)(및 `@omnitron-dev/prism/netron`의 `useNetronSensitiveQuery`)는 `pagehide`, 숨겨진 탭 또는 선택적 창 포커스 해제 시 개인 데이터를 동기적으로 지우며 SSR 디하이드레이션(dehydration)에서 제외됩니다. 기본 [`RetryManager`](../frontend/netron/errors.md#retry-classification)는 이제 HTTP `429`에 대해 `idempotent: true`를 요구하며, HTTP 인증 재시도는 `preRpc401` 또는 `idempotent: true`를 요구하고, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol)는 `Retry-After` 하한을 적용하며, [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react)는 구성된 전송 방식만 지연 로드(lazy-load)합니다. |
| Prism 라우트 번들 경량화 및 접근성 개선 | Prism은 고정 LTR용 [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider), 서버 중립적인 [`/update-monitor`](../frontend/prism/components.md#update-notices) 및 [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/emoji`](../frontend/prism/components.md#content)를 포함한 9개의 타겟 서브패스를 추가하고, [`ComparisonScale`](../frontend/prism/components.md#table) 및 [`iconFocusRingProps`](../frontend/prism/theme.md#mixins)를 추가하며, MapLibre, PMTiles 및 `DateRangePicker` 필드를 필요 시점에 지연 로드합니다. |

## 0.4.42에 포함된 변경 사항 {#release-0-4-42}

- Lumen은 공유 컴포넌트가 캐시를 초기화하기 전에 서버 렌더링 스타일을 적용합니다. 대화형 예제는 계속해서 필요 시점에 로드됩니다.
- Netron React와 Prism은 명시적 액세스 범위 내에서 동시 읽기를 공유할 수 있습니다. Titan은 수락 카운터를 보고하고 재시도 윈도우를 관찰합니다.
- 관리자는 CLI 또는 콘솔에서 메트릭과 운영 로그를 개별적으로 초기화할 수 있습니다. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- 콜드 스타트 이후 애플리케이션을 시작하지 않고도 로컬 게이트웨이 변경 사항을 검토할 수 있습니다. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41에 포함된 변경 사항 {#release-0-4-41}

| 작업 | 확인할 내용 |
| --- | --- |
| 독립적인 데이터 소유자와 함께 추가형(additive) PostgreSQL 마이그레이션 예행 연습 | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 및 `OmnitronProject`(`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`)는 쓰기 펜싱(writer fencing), 월별 파티션 검사 및 영구 복구 영수증과 함께 전용 PostgreSQL 데이터 소유자(`OmnitronPreservedDataOwner`)를 대상으로 기존(incumbent), 후보 및 호환 복귀 릴리스를 검증합니다. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations)는 동일 SDK 핸들러 복귀를 스테이징하며 `reviewRegistryCliRelease`는 이전 레지스트리 마이그레이션 프로그램을 검증합니다. |
| 커밋된 마이그레이션 사이에서 온라인 PostgreSQL 작업 실행 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks)는 하나의 세션 권고 잠금(advisory lock), 대여된 `MigrationSqlClient`, 대여된 Kysely `db` 및 `advisoryLockKey`를 공유하는 `afterMigration` 및 `afterMigrationPrefix` 콜백을 추가하며, `HardenedMigrationRunner.upTo(target)`은 지정한 대상까지를 포함하는 접두사(inclusive prefix)를 적용합니다. |
| 라이브 문서 협업 및 구조화된 검토 워크플로 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx)는 14개 마이그레이션(`lumen_001`–`lumen_014`)에 걸쳐 `LumenService`를 38개의 RPC 메서드로 확장합니다. 여기에는 재개 가능한 커서를 갖춘 범위 편집, 수정 내역 및 복원, 앵커 기반 토론 및 멘션, 제안, 조건부 검토 경로/단계/정족수/알림/에스컬레이션/재조정, 검토 개요/분석 스트림, 개인 받은 편지함 읽음 확인 및 다중 인스턴스 Redis 선택 동기화(`createRedisLiveEditBus`)가 포함됩니다. [Prism 연구 작업 공간](../frontend/prism/research.md)에는 `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, 시각적 TipTap 수식/표 및 `useKnowledgeNavigation`이 추가됩니다. |
| DOM 선택 영역을 Markdown 소스에 매핑하고 수학적 증명 대안 추적 | `@omnitron-dev/lumen-ast`는 정확한 UTF-16 소스-텍스트 투영을 위한 `projectTextRange`를 추가하며([작성 가이드](../lumen/authoring.md#programmatic-ast-and-ui)), `@omnitron-dev/lumen`은 `CorpusGraph` 수학 출판물 및 다중 증명 지원 재계산을 추가합니다([Lumen 개요](../lumen/overview.md#mathematical-publications)). |
| 액세스 권한 회수 시 오래된 캐시 지우기 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries)는 최종 401/403 응답 시 일반 및 무한 쿼리 항목과 `keepPreviousData`를 모두 지우고 `setError` 시 대기 중인 읽기를 취소합니다. `@omnitron-dev/netron-browser/middleware`(및 `@omnitron-dev/prism/netron`)는 `isAuthError`와 함께 `errorStatus`를 내보냅니다. |
| [콘솔](../omnitron/console.md)에서 알림, 흐름, 컨테이너, 추적 및 대시보드 선별 | 통합 알림 및 흐름 알림 받은 편지함(`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` 및 `ReviewDialog`), 알림 규칙의 낙관적 리비전 가드(`expectedRevision`), 컨테이너 작업의 `expectedContainerId` 바인딩, 로그-추적(Logs-to-Traces) 탐색, 프로젝트 및 파이프라인 검색, 오래된 준비 상태(readiness) 만료 및 키보드 기반 대시보드 편집 기능을 제공합니다. |

## 0.4.40에 포함된 변경 사항 {#release-0-4-40}

| 작업 | 확인할 내용 |
| --- | --- |
| [콘솔](../omnitron/console.md#backups)에서 백업 및 작업 공간 범위 검토 | 사이드바와 명령 팔레트는 컨트롤러 및 프로젝트 작업을 5개의 섹션으로 그룹화합니다. 새로운 **백업** 페이지(`/backups`)는 적용 범위, 검색 가능한 아카이브 레코드 및 작업 영수증을 보여줍니다. 노드의 SSH 대상을 편집하면 이전 자격 증명이 지워지며 명시적인 선택이 필요합니다. |
| 로컬 게이트웨이 Lua 모듈 다시 로드 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)는 라이브 마운트된 파일을 기준으로 두 Git 커밋 간의 `lua/*.lua` 변경 사항 하나를 검토하고 컨테이너를 유지한 채 교체된 OpenResty 워커를 검증합니다. |
| 거부된 직접 게이트웨이 업로드 복구 | 수신 측은 들어오는 아카이브를 등록된 서비스 계정(`0600`)으로 기록하고 게시하기 전에 파일 ID를 검증합니다. [게이트웨이 스테이징](../omnitron/releases.md#prepare-gateway)은 거부 후 검토된 단일 정적 전용(static-only) 재시도를 지원합니다. |
| 중단된 백엔드 핸드오프 재개 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation)는 중단된 활성화를 읽기 전용으로 검사합니다. 관리형 macOS 사용자 설치는 언로드된 감독(supervision) 상태를 검증하고 복원된 소스가 종료된 후 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)를 지원합니다. |
| [Titan](../titan/application/shutdown.md#appstop-options)에서 정상 종료 시간 제한 | 직접 호출하는 `app.stop({ timeout })`은 드레인(drain), 훅, 종료 작업, 리소스 해제(disposal), Netron 중지 및 정리 핸들러 전반에 걸쳐 하나의 단조(monotonic) 데드라인을 공유합니다. |
| UI에서 포커스와 스크롤을 예측 가능하게 유지 | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour)는 데스크톱 화면으로 전환될 때 서랍(drawer)을 닫고 포커스 트랩과 스크롤 잠금을 해제합니다. [지식 그래프](../frontend/prism/components.md#knowledgegraph)는 확장된 대화 상자에 제목 기반 레이블을 지정하고 확장(Expand) 버튼으로 포커스를 되돌립니다. [Lumen 탭](../lumen/architecture.md#static-html-and-selective-react-activation)은 하이드레이션(hydration) 중에 포커스된 패널을 활성 상태로 유지하고 포인터 누름 중에는 패널 축소를 지연합니다. |

## 0.4.39에 포함된 변경 사항 {#release-0-4-39}

| 작업 | 확인할 사항 |
| --- | --- |
| [Titan 이벤트 배치](../titan/modules/events.mdx#transactions) 커밋 | 이제 커밋은 각 응답 확인(acknowledgement)을 기다리며 실패 시 중단됩니다. 각 배치는 한 번만 사용하고 이전 효과를 조정(reconcile)하세요. |
| 저장하지 않은 작업 유지 | [Prism 업데이트 알림](../frontend/prism/components.md#update-notices)이 새 빌드와 리소스 로드 실패를 구분합니다. [Console](../omnitron/console.md#publishing-console-updates)은 편집기를 유지한 채 새로 고침을 제공합니다. |
| 재시작 진단 | 준비 상태(readiness)를 확인할 때 [실행 세대(launch generation)](../omnitron/console.md#which-launch)를 사용하세요. 로그 기록은 재시작 전후에 걸쳐 이어질 수 있습니다. 액세스가 거부되면 해당 스냅샷이 지워집니다. |
| 첫 페인트(first paint) 개선 | [Lumen 레이아웃](../lumen/this-site.md#client-asset-url)은 핑거프린트가 적용된 글꼴을 미리 로드(preload)하고 동일한 CSS URL을 공유할 수 있습니다. Prism은 활성화 전에 사이드바에서 현재 페이지 위치를 잡습니다. |
| 더 새로운 브랜치 검토 | 단일 업데이트를 위해 [두 소스 리비전을 모두 고정](../omnitron/releases.md#published-source)하세요. 등록된 체크아웃은 그대로 유지됩니다. |
| 이전 인프라 증거 검증 | [마운트 확인](../omnitron/backend-handoff.md#historical-mounts)은 동일한 Docker 관찰 결과를 사용해 완전한 이력 영수증(historical receipt)을 검증할 수 있습니다. 네이티브 전송은 아카이브 검증과 추출에 모두 예산을 할당합니다. |

## 0.4.38에 포함된 변경 사항 {#release-0-4-38}

| 작업 | 변경 사항 |
| --- | --- |
| 패키지 설치 | 워크스테이션과 CI에서 [로그인 없이 패키지를 다운로드](../getting-started/package-registry.md)할 수 있습니다. 게시(publishing)에는 여전히 관리형 게시자(managed publisher)가 필요합니다. |
| 로컬 이벤트 전달 확인 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery)를 사용하면 프로듀서가 아웃박스(outbox) 항목을 전달 완료로 표시하기 전에 즉시 실행 리스너(immediate listener)를 기다릴 수 있습니다. 컨슈머는 여전히 중복을 처리해야 합니다. |
| 게이트웨이 업데이트 | 검토된 [게이트웨이 변경 사항](../omnitron/releases.md#prepare-gateway)을 통해 호환되는 호스트에 기존 OpenResty Lua 모듈 하나를 스테이징할 수 있습니다. 검토 대상에는 실행 중인 워커, 두 트리 및 복귀(return) 릴리스가 포함됩니다. |
| 실패한 실행 평가 | 유지된 배포 경로는 최신 HTTP 프로브(probe) 결과를 확인합니다. 동일한 캐시된 실패가 여러 번 확인되더라도 롤백을 승인할 수 없습니다. |
| 게시 복구 | GitHub 릴리스만 누락된 경우 복구하기 전에 [원본 릴리스 워크스페이스를 검증](./contributing.md#browser-approval-for-a-package-batch)하세요. |

## 작업별 최근 변경 사항 {#recent-changes}

- **0.4.37**에서는 Xec 스택 업데이트 시 인프라 보존을 기본값으로 설정했습니다. 기존 직접(direct) 게이트웨이는 전환하기 전에 새 정적 에셋을 스테이징할 수 있습니다. 먼저 [릴리스 승인(release admission)](../omnitron/releases.md)을 확인하세요.
- **0.4.35–0.4.36**에서는 검토된 레지스트리 SDK 전환과 애플리케이션이 계속 실행되는 동안 롤백 스냅샷을 준비하는 기능이 추가되었습니다.
- **0.4.32**에서는 Lumen에 키보드로 접근 가능한 소스 복사 기능이 추가되었습니다. Netron React에는 마운트된 뷰에 대한 쿼리 제거 및 캐시 지우기 기능이 추가되었습니다.

## 0.4.17에 포함된 변경 사항 {#release-0-4-17}

| 영역 | 변경 내용 |
| --- | --- |
| 액세스 복구 | 설치 소유자(installation owner)는 패스키(passkey)를 등록하고 일회용 코드를 오프라인으로 보관할 수 있습니다. 페어링된 애플리케이션은 이후 소유자의 비밀번호를 교체하고 이전 세션을 해지(revoke)할 수 있습니다. [소유자 복구](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 프로젝트 SDK | 릴리스에서 애플리케이션과 함께 커밋된 SDK 아카이브를 요구할 수 있습니다. 로컬 개발 후에는 `omnitron sdk vendored`로 해당 배포본을 복원하고 `omnitron sdk status`로 설치된 파일을 검증하세요. [SDK 선택](../omnitron/releases.md) |
| 오브젝트 스토리지 | S3 복사는 유니코드, 공백 및 리터럴 퍼센트 이스케이프가 포함된 키를 보존합니다. [스토리지 작업](../titan/modules/storage.md#operations) |

## 0.4.16에 포함된 변경 사항 {#release-0-4-16}

| 영역 | 변경 내용 |
| --- | --- |
| 원격 배포 | 연결이 끊어졌을 때 컨트롤러는 수신 노드의 시작 결과와 확인된 파일을 사용하여 재시도할 수 있습니다. 부분 시작(partial start)은 이미 온라인 상태인 애플리케이션을 보고합니다. [배포 복구](../omnitron/releases.md) |
| 문서 | Lumen은 HTML, Markdown 및 PDF 전반에서 테이블 헤더와 열 정렬을 보존합니다. 코드 주석은 두 테마 모두에서 가독성을 유지합니다. 브레드크럼(breadcrumb)은 처음 렌더링되는 페이지부터 활성 테마를 따릅니다. [Lumen](../lumen/architecture.md) |
| React 애플리케이션 | Prism은 프로바이더(provider) 목록이 다시 빌드될 때 자식 상태를 유지합니다. Netron은 클라이언트별로 기본 메모리 세션을 격리하며 React 클라이언트 및 인증 프로바이더에서 명시적인 브라우저 스토리지를 준수합니다. [React용 Netron](../frontend/netron/multi-backend.md) |
| 알림 | 시작 중에 Rotif를 닫으면 대기 중인 게시자가 해제됩니다. 다중 프로세스 구독은 전체 채널 패턴을 보존합니다. [Titan 알림](../titan/modules/notifications.mdx) |

## 0.4.15에 포함된 변경 사항 {#release-0-4-15}

| 하려는 작업 | 여기서 시작하세요 |
| --- | --- |
| 하나의 프로젝트에서 여러 에이전트와 협업하기 | 룸(room)을 만들고 리더(lead)를 선택한 다음 로컬 어댑터를 연결하세요. 멤버들은 메모를 공유하고 작업을 할당받을 수 있습니다. [Agent Studio](../omnitron/studio.md#team-room) |
| 작업 자동화하기 | 플로우를 그리고 샘플 이벤트를 미리 본 다음 활성화하기 전에 다음 리비전을 검토하세요. 등록된 다른 컨트롤러가 자체 검토를 위해 비활성 초안을 받을 수 있습니다. [이벤트 플로우](../omnitron/flows.md) |
| 노드가 스토리지 경고를 발생시킨 이유 파악하기 | Console에서 보고한 Linux 노드의 RAID 및 NVMe 관찰 결과를 검사하세요. [호스트 스토리지 상태](../omnitron/diagnostics.md#host-storage-health) |
| 문서 사이트 빌드하기 | Lumen은 병렬 렌더링 중에 페이지 사이에서 제어권을 양보(yield)하며, 렌더러를 로드하지 않고도 게시된 세대(generation)를 제공할 수 있습니다. [대규모 코퍼스 렌더링](../lumen/architecture.md#rendering-a-large-corpus) |

이 릴리스에는 컨트롤러 업데이트, 릴리스 보존, Netron React 및 Prism도 포함됩니다. 전체 목록과 이전 릴리스는 [저장소 변경 로그](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md)에서 확인하세요.

## 설치를 소스와 일치시키기 {#versioning-policy}

1. `npm ls @omnitron-dev/titan`으로 설치된 패키지를 확인하거나, 애플리케이션에서 사용하는 패키지로 대체하여 확인하세요.
2. 일치하는 Git 태그를 여세요. 해당 매니페스트에 지원되는 런타임과 피어 의존성(peer dependency) 범위가 선언되어 있습니다.
3. **main**으로 설명된 변경 사항에 의존하기 전에 명시된 커밋을 확인하세요. **Design proposal**은 아직 구현해야 할 작업이 남아 있는 명세를 나타냅니다.

### 패키지 버전이 정렬되는 방식 {#per-package-versioning}

Xec 릴리스 워크플로는 릴리스를 준비할 때 작성된 **Unreleased** 노트를 버전이 지정된 섹션으로 승격합니다. 이 저장소는 게시된 세트에 대해 단일 릴리스 버전을 사용합니다. Xec 및 Kysera와 같은 독립 프로젝트는 자체 릴리스 기록을 가집니다. [릴리스 프로세스](./contributing.md#release-process)

### 1.0 이전(Pre-1.0) 호환성 {#pre-10-exception}

1.0 이전의 마이너 릴리스에서는 공개 계약(public contract)이 변경될 수 있습니다. 독립적으로 배포되는 서비스를 업그레이드할 때는 클라이언트와 서버를 함께 확인하세요.

## 업그레이드 계획하기 {#upgrade-guides}

중간 변경 로그 항목을 읽고, 의존성 그래프를 고정(pin)한 다음, 프로젝트에서 사용하는 경로를 테스트하세요. 런타임 업데이트에는 호환되는 애플리케이션 빌드와 검증된 복구 경로도 필요합니다. [호환성](../reference/compatibility.md) · [런타임 업데이트](../omnitron/cli.md#local-runtime-updates)

### 호환성 깨짐(Breaking change) 식별 {#breaking-change-communication}

애플리케이션이 사용하는 경로에 대해 두 태그의 변경 로그, 공개 선언(public declaration) 및 마이그레이션 노트를 비교하세요. [마이그레이션 가이드](../titan/migrations/index.md)에서는 구체적인 전환 방법을 설명하고 제안된 설계를 식별합니다.

### 지원 확인 {#support-windows}

런타임 요구 사항은 [호환성](../reference/compatibility.md)을 참고하세요. 취약점 보고를 위해 지원되는 릴리스 라인은 [보안 정책](./security.md#supported-versions)에서 확인할 수 있습니다.

## 릴리스 팔로우하기 {#subscribe-to-releases}

### 게시 날짜 {#release-cadence}

릴리스 날짜를 확인하려면 Git 태그를 사용하세요. [패키지 레지스트리](../getting-started/package-registry.md)에는 마이그레이션된 아카이브의 가져오기(import) 시간이 기록됩니다. 릴리스를 비교할 때는 정확한 패키지 버전과 무결성(integrity)을 확인하세요.

GitHub에서는 [릴리스 아카이브](https://github.com/omnitron-dev/omni/releases)와 [Atom 피드](https://github.com/omnitron-dev/omni/releases.atom)를 제공합니다. 패키지를 독립적으로 확인하려면 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`를 실행하세요.

### 관련 참고 자료 {#see-also}

역할별로 패키지를 찾으려면 [패키지 색인](../reference/packages.md)을, 공개 심볼을 확인하려면 [API 색인](../reference/api-index.mdx)을 참고하세요.
