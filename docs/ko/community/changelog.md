---
sidebar_position: 3
id: "ko/community/changelog"
slug: "/ko/docs/community/changelog"
title: "릴리스 노트"
description: "Omnitron에 포함된 변경 사항, 해당 소스를 찾을 수 있는 위치 및 업그레이드 계획 방법을 안내합니다."
locale: "ko"
canonicalId: "community/changelog"
canonicalSha256: "86d8b82d626d596d"
---

# 릴리스 노트 {#release-notes}

[API 인덱스](../reference/api-index.mdx)는 [Omnitron 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45)의 35개 패키지를 다룹니다.
이 페이지에서는 설정, 애플리케이션 코드 및 운영에 영향을 미치는 주요 변경 사항을 중점적으로 설명합니다.
모든 릴리스 내역은 [전체 변경 로그](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md)에서 확인할 수 있습니다.

## 0.4.45에 포함된 변경 사항 {#where-to-find-release-notes}

| 영역 | 확인할 내용 |
| --- | --- |
| 로컬 스토리지 허용(admission) 제어, 네이티브 프로브 및 Docker 복구 강화 | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor)와 [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations)는 영구 컨트롤러 예약을 통해 동시 디스크 및 MinIO 증가를 제어합니다. [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor)는 마운트된 볼륨을 필요 시점에 검사합니다. 네이티브 Docker 프로브(`probe-unverified`)와 Console의 **Check space** / **Not ready**는 새 컨테이너 상태 검사를 검증하며, 로컬 Docker exit-255 복구 및 [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management)는 체크아웃 게이트웨이를 복구합니다. |
| 클러스터 용량 정책, Fleet 배치 보류 및 Console 워크플로 업그레이드 추가 | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig)와 [`omnitron topology capacity`](../omnitron/topology.md#cli-parity)는 레플리카 예산을 계산하고 예비 용량을 초과하기 전에 롤링 업데이트를 일시 중지합니다. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations)은 정확한 엔드포인트 단위 배치 보류(`OmnitronFleet`: 9개 메서드)를 관리합니다. [Console](../omnitron/console.md)에는 접을 수 있는 **By project** 대시보드 그룹, Settings 및 Backups의 북마크 가능한 `?tab=` 링크, 공유 메트릭 기록 리더, **Replica capacity**, **Remove registration**, 검토 다이제스트가 포함된 범위 지정 **Releases → Prune**, 대화별 Studio 초안 격리가 추가되었습니다. |
| 무인 배포, 직접 Linux 업그레이드 및 SDK 재증명(reattestation) 통합 | [`xec update deploy`](../community/contributing.md#managed-controller-updates)와 `xec update host-auto`는 직접적인 콜드 A→C Linux 시스템 교체(systemd 249 및 `service system-preview`와 `fleet rollout system-preview`를 통한 `observe-prepare`/`observe` 복구 포함)를 조율합니다. [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments)와 `sdk status --explain`은 APFS-UUID 영수증에서 preserve 실행 및 `staticCheckoutFiles` 편집을 확인합니다. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis)는 준비된 로컬 릴리스 마이그레이션을 검증하며, `--add-application` / `--return-expansion`은 되돌릴 수 있는 단일 앱 확장을 지원합니다. |
| Titan 장애 조치(failover), 데드라인, 스트림, 메트릭, 스토리지 및 PM 강화 | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover)는 이제 기본적으로 1회만 시도하며 장애 조치를 위해 호출별 `hints.idempotent: true`를 요구하고, `setBackendDraining`, `hints.signal` 및 `getBackendCallFailure`를 추가합니다. HTTP 전송 계층은 `AbortSignal`을 사용하여 `min(requestTimeout, hints.timeout)` 데드라인을 적용하며, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads)은 메서드 범위 ES256 읽기 토큰을 추가하고, [`PreparedWork`](../titan/application/shutdown.md)는 `activation: 'after-ready'`를 제어하며, [`checkResponseCompatibility`](../titan/validation/contracts.md)는 롤아웃 순서를 확인합니다. [`titan-metrics`](../titan/modules/metrics.mdx)는 제한된 `maxSeries`(`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, 사전 버퍼 레이블 예산 및 강화된 `MetricsRpcService` 권한 부여를 추가합니다. [`titan-storage`](../titan/modules/storage.md)는 `S3Adapter.exists()` 오류 전파를 수정하고 `AbortSignal`과 `getReadMetrics()`를 추가하며, [`titan-pm`](../titan/modules/pm.mdx)은 `heartbeat.maxMissed` 및 미확인 스폰(unconfirmed-spawn) 핸드오프를 구현합니다. [`titan-notifications`](../titan/modules/notifications.mdx)는 `NotificationWorkerService.onDestroy()`를 추가하고, [`titan-discovery`](../titan/modules/discovery.mdx)는 종료 시 모듈이 소유한 독립형 Redis를 닫습니다. |
| Netron 구독 및 읽기 리비전 확인과 Prism/Lumen 강화 | [`netron-react`](../frontend/netron/react.md)는 `QueryRead`(`lastReadRevision`, `isReadConfirmed`), `queryFn` 없는 수동 비활성 `useQuery` 옵저버, 그리고 확인된 네이티브 WebSocket `useSubscription`(`status`, `generation`, `gap`, `onGap`, `backend`)을 추가합니다. [`netron-browser`](../frontend/netron/transports.md)는 이름 기반 백엔드 드레이닝(draining), `HttpRefusalError`, 위치 기반 `WebSocketPeer` 프레이밍 및 강화된 다중 탭 리더 선출(`pagehide`/`freeze` 핸드오프, 하트비트, `fallback: 'single-tab'`)을 추가합니다. [`prism`](../frontend/prism/index.md)은 기본 HTTP 재시도를 안전한 메서드(`GET`/`HEAD`/`OPTIONS`)로 제한하고 읽을 수 없는 JSON 응답을 거부하며, `/blocks`에서 `EmptyConfig`/`DashboardBlockLabels`를 다시 내보내고(re-export), `/components/field/upload`, `/components/image`(`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, 반응형 `Tabs.compactBelow`, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` 및 `SettingsDrawer.labels`를 추가합니다. [`lumen-ui`](../lumen/this-site.md)는 검색 앵커를 검증하고 누락된 챕터 번역(`resolveSearchSelection`)을 표시합니다. |

## 0.4.44에 포함된 변경 사항 {#release-0-4-44}

- **0.4.44**에서는 제한된 로컬 스토리지 배치 예약(`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'`(`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, 안전 메서드 전용 Prism HTTP 재시도, 확인된 네이티브 WebSocket 구독 및 `QueryRead` 리비전이 도입되었습니다. **0.4.45**에서는 직접 Linux A→C 배포 경로, 준비된 로컬 릴리스 마이그레이션(`infra migrate --release --ledger`), macOS APFS 볼륨 UUID SDK 영수증, Console **By project** 그룹화 및 **Check space** / **Not ready** 진단 기능이 완성되었으며, 워크스페이스 고정 버전이 pnpm `12.31.0`, Xec `^0.13.11`, Kysera `0.10.8`로 업그레이드되었습니다.

## 0.4.43에 포함된 변경 사항 {#release-0-4-43}

| 영역 | 확인할 내용 |
| --- | --- |
| Docker JSON-RPC 상태 검사 및 프로브 자격 증명 강화 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service)에 옵트인 방식의 `boundedProbe`, `requireResult`, `probeNetrcFile` 및 `probeNetrcAuth`(`'basic' \| 'digest'`)가 추가되었으며, 이는 [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest)와 함께 작동합니다. [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state)는 현재 컨테이너 인스턴스로 필터링된 `startedAt` 및 `healthCheck`(`{ completedAt, exitCode }`)를 보고합니다. |
| 릴리스 게이트 제한, SDK 보존 병렬화 및 레지스트리 기준선 추적 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy)는 Git에 고정되고 모든 게이트 전에 재확인되는 게이트별 데드라인(`1..1440`분, 기본값 `120`분)을 설정합니다. SDK 보존(retention)은 2초 간격 진행률 출력과 함께 병렬로 복사 및 해싱을 수행하며, [`sdk status --stack`](../omnitron/cli.md#development-sdk)는 수락된 `local-sync` 업데이트 체인(`registrySdk`)을 검증하고, [백엔드 핸드오프](../omnitron/backend-handoff.md#replace-the-backend)는 후보 및 롤백 아티팩트와 가디언 `prepareBinding` 체크포인트를 모두 검증합니다. |
| Lumen MCP 도구 조합 및 오래된 구문 강조/스캔 취소 | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access)는 도구당 128개 요소 제한 및 원자적 충돌 롤백과 함께 Lumen의 도구와 리소스를 애플리케이션 소유 `McpServer`에 연결합니다. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui)는 `{ signal }`을 수락하고, `CodeBlock`은 대체된 구문 강조를 중단하고 스타일이 지정되지 않은 뒷부분을 접으며, `DocumentCode`는 증분 방식으로 새로 고칩니다. 또한 [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing)는 취소된 SQL 스캔을 페이지 경계에서 중단합니다. |
| Titan 캐시, 상태 검사, 데이터베이스, 스케줄러 및 이벤트 보장 강화 | [`HealthService`](../titan/modules/health.mdx#ttl-caching)는 세대별로 동시 캐시된 검사를 병합하고 중단된 DB/Redis 드라이버 프로브를 격리합니다. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context)는 중첩/외부 트랜잭션을 차단하고 PostgreSQL 최종 확정 재시도를 직접적인 `40001`/`40P01` 오류로 제한합니다. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions)는 `context.preventRetry()`, `observerTimeout` 및 `maxPendingObservers`를 추가합니다. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet)는 `getL2TagStats()`, 50,000개 태그 쌍 초과 시 L1 전용 오버플로 쓰기, `IL2CacheAdapter.expiresAt`, 절대 데드라인이 적용된 직렬화된 라이트백(write-back) 및 데코레이터 펜싱(fencing)을 추가합니다. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery)는 `before` 인터셉터 이후 확인 응답(acknowledged) 리스너의 스냅샷을 생성하고 일치하는 `@omnitron-dev/eventemitter` 버전을 검증합니다. |
| 민감한 브라우저 읽기 격리 및 Netron 전송 계층 강화 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)(및 `@omnitron-dev/prism/netron`의 `useNetronSensitiveQuery`)는 `pagehide`, 탭 숨김 또는 선택적 창 포커스 해제 시 개인 데이터를 동기적으로 지우며 SSR 디하이드레이션(dehydration)에서 제외됩니다. 기본 [`RetryManager`](../frontend/netron/errors.md#retry-classification)는 이제 HTTP `429`에 대해 `idempotent: true`를 요구하며, HTTP 인증 재시도는 `preRpc401` 또는 `idempotent: true`를 요구하고, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol)는 `Retry-After` 하한선을 적용하며, [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react)는 구성된 전송 계층만 지연 로드(lazy-load)합니다. |
| Prism 경로 번들 경량화 및 접근성 개선 | Prism에 고정 LTR [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider), 서버 중립적인 [`/update-monitor`](../frontend/prism/components.md#update-notices) 및 [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/emoji`](../frontend/prism/components.md#content)를 포함한 9개의 타깃 하위 경로가 추가되었습니다. 또한 [`ComparisonScale`](../frontend/prism/components.md#table) 및 [`iconFocusRingProps`](../frontend/prism/theme.md#mixins)가 추가되었고 MapLibre, PMTiles 및 `DateRangePicker` 필드가 필요 시점에 지연 로드됩니다. |

## 0.4.42에 포함된 변경 사항 {#release-0-4-42}

- Lumen은 공유 컴포넌트가 캐시를 초기화하기 전에 서버에서 렌더링된 스타일을 적용합니다. 대화형 예제는 여전히 필요 시점에 로드됩니다.
- Netron React와 Prism은 명시적 액세스 범위 내에서 동시 읽기를 공유할 수 있습니다. Titan은 허용(admission) 카운터를 보고하고 재시도 윈도우를 관찰합니다.
- 관리자는 CLI 또는 Console에서 메트릭과 운영 로그를 개별적으로 재설정할 수 있습니다. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- 애플리케이션을 실행하지 않고도 콜드 스타트 후 로컬 게이트웨이 변경 사항을 검토할 수 있습니다. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41에 포함된 변경 사항 {#release-0-4-41}

| 작업 | 확인할 사항 |
| --- | --- |
| 독립적인 데이터 소유자와 함께 추가형(additive) PostgreSQL 마이그레이션 사전 검증하기 | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 및 `OmnitronProject`(`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`)가 쓰기 펜싱(writer fencing), 월별 파티션 검사 및 내구성 있는 복구 영수증과 함께 전용 PostgreSQL 데이터 소유자(`OmnitronPreservedDataOwner`)를 대상으로 기존 릴리스, 후보 릴리스 및 호환 가능한 복귀 릴리스를 검증합니다. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations)는 동일 SDK 핸들러 복귀를 스테이징하며 `reviewRegistryCliRelease`는 이전 레지스트리 마이그레이션 프로그램을 검증합니다. |
| 커밋된 마이그레이션 사이에서 온라인 PostgreSQL 작업 실행하기 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks)는 단일 세션 어드바이저리 잠금, 대여된 `MigrationSqlClient`, 대여된 Kysely `db` 및 `advisoryLockKey`를 공유하는 `afterMigration` 및 `afterMigrationPrefix` 콜백을 추가하며, `HardenedMigrationRunner.upTo(target)`은 대상까지 포함한 접두 범위(inclusive prefix)를 적용합니다. |
| 실시간 문서 협업 및 구조화된 검토 워크플로 사용하기 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx)은 14개의 마이그레이션(`lumen_001`–`lumen_014`)에 걸쳐 `LumenService`를 38개의 RPC 메서드로 확장합니다. 여기에는 재개 가능한 커서를 지원하는 범위 편집, 리비전 기록 및 복원, 앵커 기반 토론 및 멘션, 수정 제안, 조건부 검토 경로/단계/정족수/리마인더/에스컬레이션/재조정, 검토 개요/분석 스트림, 개인 수신함 읽음 확인 및 다중 인스턴스 Redis 선택 영역 동기화(`createRedisLiveEditBus`)가 포함됩니다. [Prism 리서치 워크스페이스](../frontend/prism/research.md)에는 `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, 시각적 TipTap 수식/표 및 `useKnowledgeNavigation`이 추가되었습니다. |
| DOM 선택 영역을 Markdown 소스에 매핑하고 수학적 증명 대안 추적하기 | `@omnitron-dev/lumen-ast`는 정확한 UTF-16 소스-텍스트 투영을 위한 `projectTextRange`를 추가했고([작성 가이드](../lumen/authoring.md#programmatic-ast-and-ui)), `@omnitron-dev/lumen`은 `CorpusGraph` 수학 출판물 및 다중 증명 지원 재계산 기능을 추가했습니다([Lumen 개요](../lumen/overview.md#mathematical-publications)). |
| 접근 권한 철회 시 오래된 캐시 지우기 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries)는 최종 401/403 응답 시 일반 쿼리 및 무한 쿼리 항목과 `keepPreviousData`를 모두 비우고, `setError` 시 대기 중인 읽기를 취소합니다. 또한 `@omnitron-dev/netron-browser/middleware`(및 `@omnitron-dev/prism/netron`)는 `isAuthError`와 함께 `errorStatus`를 내보냅니다. |
| [Console](../omnitron/console.md)에서 알림, 플로우, 컨테이너, 트레이스 및 대시보드 분류하기 | 통합 알림 및 플로우 알림 수신함(`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` 및 `ReviewDialog`), 알림 규칙의 낙관적 리비전 가드(`expectedRevision`), 컨테이너 작업용 `expectedContainerId` 바인딩, 로그-트레이스 간 이동, 프로젝트 및 파이프라인 검색, 만료된 준비 상태(readiness) 처리 및 키보드 대시보드 편집 기능을 지원합니다. |

## 0.4.40에 포함된 변경 사항 {#release-0-4-40}

| 작업 | 확인할 사항 |
| --- | --- |
| [Console](../omnitron/console.md#backups)에서 백업 및 워크스페이스 범위 검토하기 | 사이드바와 명령 팔레트가 컨트롤러 및 프로젝트 작업을 다섯 개의 섹션으로 그룹화합니다. 새로운 **Backups** 페이지(`/backups`)는 백업 적용 범위, 검색 가능한 아카이브 기록 및 작업 영수증을 표시합니다. 노드의 SSH 대상을 편집하면 이전 자격 증명이 지워지며 명시적인 선택이 필요합니다. |
| 로컬 게이트웨이 Lua 모듈 다시 불러오기 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)는 두 Git 커밋 사이의 `lua/*.lua` 변경 사항 하나를 마운트된 라이브 파일과 대조하여 검토하고, 컨테이너를 유지한 채 교체된 OpenResty 워커를 검증합니다. |
| 거부된 직접 게이트웨이 업로드 복구하기 | 수신 측은 들어오는 아카이브를 등록된 서비스 계정(`0600`) 권한으로 기록하고 게시 전에 파일 식별 정보를 검증합니다. [게이트웨이 스테이징](../omnitron/releases.md#prepare-gateway)은 거부 이후 검토된 단일 정적 전용 재시도를 지원합니다. |
| 중단된 백엔드 핸드오프 재개하기 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation)는 중단된 활성화를 읽기 전용으로 검사합니다. 관리형 macOS 사용자 설치는 언로드된 슈퍼비전을 검증하며, 복원된 소스가 종료된 후 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)를 지원합니다. |
| [Titan](../titan/application/shutdown.md#appstop-options)에서 정상 종료 시간 제한하기 | 직접 호출하는 `app.stop({ timeout })`는 드레인, 훅, 종료 작업, 리소스 해제, Netron 중지 및 정리 핸들러 전반에 걸쳐 하나의 단조 마감 기한(monotonic deadline)을 공유합니다. |
| UI에서 포커스와 스크롤을 일관되게 유지하기 | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour)는 데스크톱 레이아웃으로 전환될 때 드로어를 닫고 포커스 트랩과 스크롤 잠금을 해제합니다. [Knowledge graph](../frontend/prism/components.md#knowledgegraph)는 제목에서 확장된 대화 상자의 레이블을 지정하고 포커스를 확장 버튼으로 되돌립니다. [Lumen 탭](../lumen/architecture.md#static-html-and-selective-react-activation)은 하이드레이션 중에도 포커스된 패널을 활성 상태로 유지하며 포인터를 누르는 동안 패널 접기를 지연합니다. |

## 0.4.39에 포함된 변경 사항 {#release-0-4-39}

| 작업 | 확인할 사항 |
| --- | --- |
| [Titan 이벤트 배치](../titan/modules/events.mdx#transactions) 커밋하기 | 이제 커밋이 각 확인 응답을 기다리며 실패 시 중단됩니다. 각 배치는 한 번만 사용하고 이전 작업 결과를 조정(reconcile)하세요. |
| 저장하지 않은 작업 열어 두기 | [Prism 업데이트 알림](../frontend/prism/components.md#update-notices)은 새 빌드와 실패한 리소스 로드를 구분합니다. [Console](../omnitron/console.md#publishing-console-updates)은 편집기를 유지한 채 새로 고침을 제공합니다. |
| 재시작 진단하기 | 준비 상태를 확인할 때 [실행 세대(launch generation)](../omnitron/console.md#which-launch)를 사용하세요. 로그 기록은 재시작을 가로질러 유지될 수 있으며, 접근이 거부되면 영향을 받은 스냅샷이 지워집니다. |
| 초기 렌더링 성능 개선하기 | [Lumen 레이아웃](../lumen/this-site.md#client-asset-url)은 핑거프린트가 적용된 글꼴을 미리 로드하고 동일한 CSS URL을 공유할 수 있습니다. Prism은 활성화 전에 사이드바에서 현재 활성 페이지의 위치를 맞춥니다. |
| 최신 브랜치 검토하기 | 단일 업데이트에 대해 [두 소스 리비전을 모두 고정](../omnitron/releases.md#published-source)하세요. 등록된 체크아웃은 그대로 유지됩니다. |
| 이전 인프라 증적 검증하기 | [마운트 검사](../omnitron/backend-handoff.md#historical-mounts)는 동일한 Docker 관찰 결과를 사용하여 전체 이력 영수증을 검증할 수 있습니다. 네이티브 배포는 아카이브 검증과 압축 해제의 시간 예산을 모두 계산합니다. |

## 0.4.38에 포함된 변경 사항 {#release-0-4-38}

| 작업 | 변경 사항 |
| --- | --- |
| 패키지 설치하기 | 워크스테이션과 CI에서 [로그인 없이 패키지를 다운로드](../getting-started/package-registry.md)할 수 있습니다. 게시는 여전히 관리형 퍼블리셔를 필요로 합니다. |
| 로컬 이벤트 전달 확인하기 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery)를 사용하면 생산자가 아웃박스 항목을 전달됨으로 표시하기 전에 즉시 리스너의 처리를 기다릴 수 있습니다. 소비자는 여전히 중복을 처리해야 합니다. |
| 게이트웨이 업데이트하기 | 검토된 [게이트웨이 변경](../omnitron/releases.md#prepare-gateway)은 호환되는 호스트에서 기존 OpenResty Lua 모듈 하나를 스테이징할 수 있습니다. 검토에는 실행 중인 워커, 두 트리 및 복귀 릴리스가 포함됩니다. |
| 실패한 실행 평가하기 | 유지된 배포 경로는 최신 HTTP 프로브 결과를 확인합니다. 동일한 캐시된 실패를 여러 번 확인하더라도 롤백을 승인할 수 없습니다. |
| 게시 복구하기 | GitHub 릴리스만 누락된 경우, 복구하기 전에 [원본 릴리스 워크스페이스를 검증](./contributing.md#browser-approval-for-a-package-batch)하세요. |

## 작업별 최근 변경 사항 {#recent-changes}

- **0.4.37**에서는 Xec 스택 업데이트 시 인프라 보존을 기본값으로 설정했습니다.
  기존 직접 게이트웨이는 전환 전에 새로운 정적 에셋을 스테이징할 수 있습니다.
  먼저 [릴리스 승인](../omnitron/releases.md)을 확인하세요.
- **0.4.35–0.4.36**에서는 검토된 레지스트리 SDK 전환과 애플리케이션이
  계속 실행되는 동안 롤백 스냅샷을 준비하는 기능을 추가했습니다.
- **0.4.32**에서는 Lumen에 키보드로 접근 가능한 소스 복사 기능을 추가했습니다.
  Netron React는 마운트된 뷰에 대한 쿼리 제거 및 캐시 지우기 기능을 추가했습니다.

## 0.4.17에 포함된 변경 사항 {#release-0-4-17}

| 영역 | 주요 변경 사항 |
| --- | --- |
| 접근 복구 | 설치 소유자는 패스키를 등록하고 일회용 코드를 오프라인으로 보관할 수 있습니다. 그런 다음 페어링된 애플리케이션이 소유자의 비밀번호를 교체하고 이전 세션을 철회할 수 있습니다. [소유자 복구](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 프로젝트 SDK | 릴리스는 애플리케이션과 함께 커밋된 SDK 아카이브를 요구할 수 있습니다. 로컬 개발 후에는 `omnitron sdk vendored`로 해당 배포본을 복원하고 `omnitron sdk status`로 설치된 파일을 검증하세요. [SDK 선택](../omnitron/releases.md) |
| 오브젝트 스토리지 | S3 복사는 유니코드, 공백 및 리터럴 퍼센트 이스케이프가 포함된 키를 보존합니다. [스토리지 작업](../titan/modules/storage.md#operations) |

## 0.4.16에 포함된 변경 사항 {#release-0-4-16}

| 영역 | 주요 변경 사항 |
| --- | --- |
| 원격 배포 | 연결이 끊어지면 컨트롤러가 수신 노드의 시작 결과와 확인된 파일을 사용하여 재시도할 수 있습니다. 부분 시작 시 이미 온라인 상태인 애플리케이션을 보고합니다. [배포 복구](../omnitron/releases.md) |
| 문서 | Lumen은 HTML, Markdown 및 PDF 전반에서 표 헤더와 열 정렬을 유지합니다. 코드 주석은 두 테마 모두에서 선명하게 읽히며, 이동 경로(breadcrumb)는 처음 렌더링된 페이지부터 활성 테마를 따릅니다. [Lumen](../lumen/architecture.md) |
| React 애플리케이션 | Prism은 프로바이더 목록이 다시 빌드될 때 자식 상태를 유지합니다. Netron은 클라이언트별로 기본 메모리 세션을 격리하며 React 클라이언트 및 인증 프로바이더에서 명시적인 브라우저 스토리지를 준수합니다. [React용 Netron](../frontend/netron/multi-backend.md) |
| 알림 | 시작 중에 Rotif를 닫으면 대기 중인 퍼블리셔가 해제됩니다. 다중 프로세스 구독은 전체 채널 패턴을 유지합니다. [Titan 알림](../titan/modules/notifications.mdx) |

## 0.4.15에 포함된 변경 사항 {#release-0-4-15}

| 원하는 작업 | 시작 위치 |
| --- | --- |
| 하나의 프로젝트에서 여러 에이전트와 협업하기 | 룸을 만들고 리더를 선택한 뒤 로컬 어댑터를 연결하세요. 멤버들은 노트를 공유하고 작업을 할당받을 수 있습니다. [Agent Studio](../omnitron/studio.md#team-room) |
| 운영 작업 자동화하기 | 플로우를 구성하고 샘플 이벤트를 미리 본 뒤 활성화 전에 다음 리비전을 검토하세요. 등록된 다른 컨트롤러가 자체 검토를 위해 비활성 초안을 수신할 수 있습니다. [이벤트 플로우](../omnitron/flows.md) |
| 노드가 스토리지 알림을 발생시킨 원인 파악하기 | Console에서 보고 중인 Linux 노드의 RAID 및 NVMe 관찰 결과를 검사하세요. [호스트 스토리지 상태](../omnitron/diagnostics.md#host-storage-health) |
| 문서 사이트 구축하기 | Lumen은 병렬 렌더링 중에 페이지 간 실행을 양보(yield)하며, 렌더러를 로드하지 않고도 게시된 세대를 제공할 수 있습니다. [대규모 코퍼스 렌더링](../lumen/architecture.md#rendering-a-large-corpus) |

이 릴리스에는 컨트롤러 업데이트, 릴리스 보존, Netron React 및 Prism 관련 변경 사항도 포함되어 있습니다. 전체 목록과 이전 릴리스 내역은 [저장소 변경 이력](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md)을 참고하세요.

## 설치된 패키지를 소스와 대조하기 {#versioning-policy}

1. `npm ls @omnitron-dev/titan`으로 설치된 패키지를 확인하거나, 애플리케이션에서 사용하는 패키지로 바꾸어 확인하십시오.
2. 일치하는 Git 태그를 여십시오. 태그의 매니페스트에는 지원되는 런타임과 피어 의존성 범위가 선언되어 있습니다.
3. **main**으로 설명된 변경 사항의 경우, 해당 내용에 의존하기 전에 명시된 커밋을 확인하십시오. **Design proposal**은 아직 구현 작업이 남아 있는 명세를 가리킵니다.

### 패키지 버전 정렬 방식 {#per-package-versioning}

Xec 릴리스 워크플로는 릴리스를 준비할 때 작성된 **Unreleased** 노트를 해당 버전 섹션으로 승격합니다. 이 저장소는 배포되는 패키지 세트에 하나의 릴리스 버전을 사용합니다. Xec 및 Kysera와 같은 독립 프로젝트는 각자 고유의 릴리스 이력을 갖습니다. [릴리스 프로세스](./contributing.md#release-process)

### 1.0 이전 버전 호환성 {#pre-10-exception}

1.0 이전의 마이너 릴리스에서는 공개 계약이 변경될 수 있습니다. 독립적으로 배포되는 서비스를 업그레이드할 때는 클라이언트와 서버를 함께 확인하십시오.

## 업그레이드 계획하기 {#upgrade-guides}

중간 버전의 변경 이력 항목을 읽고, 의존성 그래프를 고정한 뒤 프로젝트에서 사용하는 경로를 테스트하십시오. 런타임 업데이트에는 호환되는 애플리케이션 빌드와 검증된 복구 경로도 필요합니다. [호환성](../reference/compatibility.md) · [런타임 업데이트](../omnitron/cli.md#local-runtime-updates)

### 호환성을 깨뜨리는 변경 사항 식별하기 {#breaking-change-communication}

애플리케이션에서 사용하는 경로에 대해 두 태그의 변경 이력, 공개 선언 및 마이그레이션 노트를 비교하십시오. [마이그레이션 가이드](../titan/migrations/index.md)에서는 구체적인 전환 방법과 제안된 설계를 설명합니다.

### 지원 범위 확인하기 {#support-windows}

런타임 요구 사항은 [호환성](../reference/compatibility.md)을 참조하십시오. 취약점 보고를 위해 지원되는 릴리스 라인은 [보안 정책](./security.md#supported-versions)에 명시되어 있습니다.

## 릴리스 소식 받아보기 {#subscribe-to-releases}

### 게시일 확인하기 {#release-cadence}

릴리스 날짜를 확인하려면 Git 태그를 사용하십시오. [패키지 레지스트리](../getting-started/package-registry.md)에는 마이그레이션된 아카이브의 가져오기 시간이 기록됩니다. 릴리스를 비교할 때는 정확한 패키지 버전과 무결성을 확인하십시오.

GitHub에서는 [릴리스 아카이브](https://github.com/omnitron-dev/omni/releases)와 [Atom 피드](https://github.com/omnitron-dev/omni/releases.atom)를 제공합니다. 패키지를 개별적으로 확인하려면 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`를 실행하십시오.

### 관련 레퍼런스 {#see-also}

[패키지 인덱스](../reference/packages.md)에서 역할별로 패키지를 찾거나 [API 인덱스](../reference/api-index.mdx)에서 공개 심볼을 확인하십시오.
