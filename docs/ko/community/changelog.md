---
sidebar_position: 3
id: "ko/community/changelog"
slug: "/ko/docs/community/changelog"
title: "릴리스 노트"
description: "Omnitron에 포함된 변경 사항, 일치하는 소스의 위치, 그리고 업그레이드 계획 방법을 안내합니다."
locale: "ko"
canonicalId: "community/changelog"
canonicalSha256: "35f820b20447d842"
---

# 릴리스 노트 {#release-notes}

[API 색인](../reference/api-index.mdx)은
[Omnitron 0.4.47](https://github.com/omnitron-dev/omni/tree/v0.4.47)에 포함된 35개 패키지를 다룹니다.
이 페이지는 설정, 애플리케이션 코드 및 운영에 영향을 미치는 주요 변경 사항을 정리합니다.
모든 릴리스 내역은 [전체 변경 로그](https://github.com/omnitron-dev/omni/blob/v0.4.47/CHANGELOG.md)에서 확인할 수 있습니다.

## 0.4.47에 포함된 변경 사항 {#where-to-find-release-notes}

| 영역 | 확인 사항 |
| --- | --- |
| 미수령 스토리지 작업 철회, 입증된 커밋 복구 및 핸드오프 펜싱 | `@omnitron-dev/omnitron/storage-batch`의 [`TrustedJournal`](../omnitron/infrastructure.md#trusted-storage-jobs)에 `declineReady`(미수령 `'ready'` 작업을 원자적으로 `'withdrawn'` 상태로 전환하고 `declined-ready` 정산을 확정)와 `recoverCommitted`(엄격하게 더 최신인 실행 권한 아래에서 예기치 않은 펜싱된 소유자 손실 이후 단일 시도 정산 수행)가 추가되었습니다. `runStorageBatch` / `bindStorageJob`은 실행 전 `storageStatus`를 통해 영속화된 `jobVersion`, `withdrawalDigest` 및 `outstandingTopology`를 검증하며, 데몬은 핸드오프 또는 재시작 전에 미정산 스토리지 보류를 드레인합니다(`StorageAdmission.assertDrained()`). |
| 범위가 제한된 S3 접두사 스캔, 단일 시도 버전 삭제 및 경로 검증 추가 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md)에 [`S3Adapter#scanPrefix`](../titan/modules/storage.md#bounded-prefix-inventory)(불완전한 페이지나 정렬 오류 시 실패하는, 범위가 제한되고 캐시되지 않는 `ListObjectsV2` 인벤토리)와 [`S3Adapter#deleteVersionOnce`](../titan/modules/storage.md#single-attempt-version-deletion)(미확인 삭제 시 `S3DeleteVersionOutcomeUnknownError`를 발생시키며 키 전용 삭제로 폴백하지 않음)가 추가되었고, 단일 시도 `PUT`, `HEAD` 및 `GET`에서 고정 대상의 키/메서드/경로/호스트 검사가 강화되었습니다. |
| 단일 Fleet 검토 아래 Linux user-manager 서비스 스테이징 및 이전 | [`omnitron service` / `omnitron fleet rollout`](../omnitron/cli.md#fleet-operations)에 `user-operator`, `user-pair-prepare`, `user-pair-import` 및 `user-pair` 작업(`OmnitronNodes` 관리자 RPC 및 `stack maintenance --user-hold` 기반)이 추가되었으며, [`xec host-operator --user-pair` 및 `xec update deploy`](../omnitron/cluster.md)는 하나의 배포 검토(`verifyManagedBoot`) 아래에서 `kind: 'user'` 백엔드 스테이징과 상주 user-manager 핸드오프를 조율합니다. 또한 독립적으로 수락된 설치를 조정하기 위한 `fleet rollout system-transition observe-external`과 `xec update supersede-deploy`도 추가되었습니다. |
| 검증된 로컬 런타임, 증분 빌드 및 공유 SDK 아카이브 재사용 | 컨트롤러 전용 변경 시 관련 없는 Turbo 빌드 키가 그대로 유지되며(`OMNITRON_DEV_BUILD_ENV`로 추가 빌드 환경 변수를 허용 목록에 지정 가능), `xec update local-auto`는 검증된 `--dry-run` 계획을 재사용합니다. `copyRuntimeTree`는 독립적인 패키지 복사를 병렬로 중첩 실행하고 Node 22 바이너리를 보존하며, [SDK 복구 이미지](../omnitron/releases.md#local-sdk-development-and-registry-deployments)는 `>= 8 MiB` `node_modules`를 리더 간 공유 아카이브 검증을 거친 인덱싱된 포맷-1 아카이브로 스트리밍합니다. 또한 GitHub 네이티브 빌드는 제한된 범위로 다운로드됩니다(`xec update fetch --baseline-catalog`). |
| Prism 포커스/페이지네이션/확인 가드 및 Console 롤아웃 조정 강화 | [Prism](../frontend/prism/components.md)은 재마운트 없이 빠르게 다시 열 때 메뉴 포커스를 초기화하도록 `Select`/`TextField` 및 `Field.Select`를 래핑하고, `AdminDataTable` 새로고침 시 키가 지정된 행의 포커스를 유지하며, 페이지 크기가 고정된 경우 페이지 크기 선택기를 숨기고(`usePageSizeOptions`), 중복 제출/닫기에 대비해 `ConfirmDialog`를 동기적으로 보호합니다. [Console](../omnitron/console.md)은 중복 배포/롤아웃을 차단하기 위해 탭별 제출 마커를 기록하고, 시작 명령을 다시 전송하지 않고 미확인 실행을 폴링하며, `preflightSelectionRevision`을 보고하고, 로드 실패 시에도 이전 Pipelines 페이지에 계속 접근할 수 있도록 유지합니다. |

## 0.4.46에 포함된 변경 사항 {#release-0-4-46}

| 영역 | 확인 사항 |
| --- | --- |
| 범위가 제한된 스토리지 승인 영속화 및 중단된 작업 조정 | `@omnitron-dev/omnitron/storage-batch`의 [`openStorageJournal` 및 `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs)을 통해 신뢰할 수 있는 스케줄러가 HMAC으로 봉인된 제한된 승인(기본값 `1024`개 항목, `25.75 MiB` 할당량, `StorageJournalFullError`)을 영속화하고, `observedSettlement: true` 및 쓰기 후 최신 정산(`settleStorage({ ticket, outcome, snapshot })`)으로 공유 용량을 예약하며, 정산 전에 현재 소유자를 검증하고, 최종 영수증 읽기 시 액세스가 만료되더라도 정산 자격을 유지하며, 비즈니스 ID별로 중단된 작업을 복구(`reconcile`)할 수 있습니다. 이를 위해서는 비공개 `0700` POSIX 디렉터리와 `node:sqlite` 방어 모드(테스트된 기준선: Node.js `24.13.0`, [호환성](../reference/compatibility.md))가 필요합니다. |
| 메트릭 수집 중 가상 호스트 예약 공간 보호 및 Prometheus 스크래핑 제한 | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection)는 PostgreSQL 메트릭 쓰기 트랜잭션을 열기 전에 `vm` 및 `backing` 스토리지 루트를 확인하고 미정산 예약을 차감하며(보존 작업이 계속 실행되는 동안 추가 `1/16` 예약 공간 유지), `3×`/`2×` 히스테리시스(압박 시 `60 s`, 충분한 여유가 있는 동시 `/metrics` 스크래핑 시 `5 s`)로 아카이브 주기를 조정하고, 경고 없이 [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation)에 `sampledOut`을 깔끔하게 보고하며, `getLatest()` / `getSnapshot()`에서 익스포터 스크래핑 게이지를 제외합니다. [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics)에는 `IMetricsStorage.archiveObservation?`, `MetricsStorageStatus.sampledOut?`, `flushInterval`까지 범위가 제한된 자동 플러시 재시도 백오프, 그리고 `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()`이 추가되었습니다. |
| `titan-storage`에서 S3 대상 고정 및 명확한 쓰기/삭제 영수증 적용 | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination)에 매 요청 및 재시도 전에 버킷, 명시적 HTTP/HTTPS 오리진, 리전 및 주소 지정 모드를 고정하는 `S3Destination`, `S3Adapter.createVerified` 및 `assertDestination`이 추가되었고, [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads)(전송 후 모호한 실패 시 `S3PutOutcomeUnknownError`, ETag 누락/공백 시 `S3PutAcknowledgementError` 발생)가 추가되었으며, [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts)에서 배치당 엄격한 1대1 키 집계를 적용합니다. |
| Prism `AdminDataTable`에서 초기 읽기, 새로고침 및 빈 페이지 분리 | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable)에 선택적 옵션인 `refreshing`, `loadingLabel`, `refreshingLabel`, `paginationLabels.emptyPage` 및 `paginationLabels.previousPage`가 추가되었습니다. 이 기능은 섣부른 합계 표시를 억제해 대기 중인 페이지를 중립 상태로 유지하고, 새로고침 중에는 `inert`와 캡처 단계 포털 차단을 통해 확정된 행을 읽기 전용으로 유지하며(`Tab`/`Escape` 보존), 쿼리 또는 범위 변경 시 호출자가 행을 비우고 `loading`으로 전환하도록 요구하고, 비어 있는 이후 페이지에서도 이전 `Previous page` 탐색이 가능하도록 유지합니다. |
| SHA-1/SHA-256 컨슈머 커밋 검증 및 첫 전환 Prism 롤백 패치 유지 | [SDK 전환 및 `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments)는 프레임워크 커밋을 SHA-1으로 유지하면서 SHA-1(16진수 40자리)과 SHA-256(16진수 64자리) 모두에서 전체 컨슈머 Git 객체 ID를 검증합니다. 이전 SDK 영수증이 없는 첫 번째 범위 지정 레지스트리 전환에서는 롤백을 위해 커밋된 정확한 `@omnitron-dev/prism` 패치 하나를 유지할 수 있으며(`plan.before.rollbackPatch` 및 `@omnitron-dev/omnitron/source-layout`의 [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts)), 무결성 전용 잠금 파일 패키지 항목도 명시적으로 모델링됩니다. |

## 0.4.45 출시 내용 {#release-0-4-45}

| 영역 | 확인 사항 |
| --- | --- |
| 로컬 스토리지 어드미션, 네이티브 프로브 및 Docker 복구 강화 | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) 및 [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations)가 영속적인 컨트롤러 예약을 통해 동시 디스크 및 MinIO 증가를 제어합니다. [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor)는 필요 시 마운트된 볼륨을 검사하며, 네이티브 Docker 프로브(`probe-unverified`)와 Console의 **Check space** / **Not ready**는 새 컨테이너의 헬스 체크를 검증합니다. 또한 로컬 Docker exit-255 복구와 [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management)가 체크아웃 게이트웨이를 복구합니다. |
| 클러스터 용량 정책, Fleet 배치 보류 및 Console 워크플로 업그레이드 추가 | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig)와 [`omnitron topology capacity`](../omnitron/topology.md#cli-parity)가 레플리카 예산을 계산하고 예약 용량을 초과하기 전에 롤링 업데이트를 일시 중지합니다. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations)는 정확한 엔드포인트 배치 보류(`OmnitronFleet`: 9개 메서드)를 관리합니다. [Console](../omnitron/console.md)에는 접을 수 있는 **By project** 대시보드 그룹, Settings 및 Backups의 북마크 가능한 `?tab=` 링크, 공유 메트릭 히스토리 리더, **Replica capacity**, **Remove registration**, 검토 다이제스트가 포함된 범위 지정 **Releases → Prune**, 대화별 Studio 초안 격리 기능이 추가되었습니다. |
| 무인 배포, 직접 Linux 업그레이드 및 SDK 재증명 통합 | [`xec update deploy`](../community/contributing.md#managed-controller-updates)와 `xec update host-auto`가 직접 콜드 A→C Linux 시스템 교체를 조율합니다(systemd 249 및 `service system-preview`와 `fleet rollout system-preview`를 통한 `observe-prepare`/`observe` 복구 포함). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments)와 `sdk status --explain`은 APFS-UUID 영수증에서 preserve 실행과 `staticCheckoutFiles` 편집을 확인합니다. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis)는 준비된 로컬 릴리스 마이그레이션을 검증하며, `--add-application` / `--return-expansion`은 되돌릴 수 있는 단일 앱 확장을 지원합니다. |
| Titan 페일오버, 데드라인, 스트림, 메트릭, 스토리지 및 PM 강화 | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover)는 이제 기본적으로 한 번만 시도하며 페일오버를 위해 호출별 `hints.idempotent: true`를 요구하고, `setBackendDraining`, `hints.signal`, `getBackendCallFailure`를 추가합니다. HTTP 전송 계층은 `AbortSignal`을 사용해 `min(requestTimeout, hints.timeout)` 데드라인을 적용하고, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads)은 메서드 범위의 ES256 읽기 토큰을 추가하며, [`PreparedWork`](../titan/application/shutdown.md)는 `activation: 'after-ready'`를 제어하고, [`checkResponseCompatibility`](../titan/validation/contracts.md)는 롤아웃 순서를 검사합니다. [`titan-metrics`](../titan/modules/metrics.mdx)는 제한된 `maxSeries`(`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, 사전 버퍼 레이블 예산 및 강화된 `MetricsRpcService` 권한 부여를 추가합니다. [`titan-storage`](../titan/modules/storage.md)는 `S3Adapter.exists()` 오류 전파를 수정하고 `AbortSignal` 및 `getReadMetrics()`를 추가하며, [`titan-pm`](../titan/modules/pm.mdx)은 `heartbeat.maxMissed`와 미확인 스폰(unconfirmed-spawn) 핸드오프를 구현합니다. [`titan-notifications`](../titan/modules/notifications.mdx)는 `NotificationWorkerService.onDestroy()`를 추가하고, [`titan-discovery`](../titan/modules/discovery.mdx)는 종료 시 모듈이 소유한 독립 실행형 Redis를 닫습니다. |
| Netron 구독, 읽기 리비전 확인 및 Prism/Lumen 강화 | [`netron-react`](../frontend/netron/react.md)는 `QueryRead`(`lastReadRevision`, `isReadConfirmed`), `queryFn`이 없는 수동 비활성화 `useQuery` 옵저버, 확인된 네이티브 WebSocket `useSubscription`(`status`, `generation`, `gap`, `onGap`, `backend`)을 추가합니다. [`netron-browser`](../frontend/netron/transports.md)는 이름 지정 백엔드 드레이닝, `HttpRefusalError`, 위치 기반 `WebSocketPeer` 프레이밍 및 강화된 멀티 탭 리더 선출(`pagehide`/`freeze` 핸드오프, 하트비트, `fallback: 'single-tab'`)을 추가합니다. [`prism`](../frontend/prism/index.md)는 기본 HTTP 재시도를 안전한 메서드(`GET`/`HEAD`/`OPTIONS`)로 제한하고 읽을 수 없는 JSON 응답을 거부하며, `/blocks`에서 `EmptyConfig`/`DashboardBlockLabels`를 다시 내보내고, `/components/field/upload`, `/components/image`(`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, 반응형 `Tabs.compactBelow`, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels`, `SettingsDrawer.labels`를 추가합니다. [`lumen-ui`](../lumen/this-site.md)는 검색 앵커를 검증하고 누락된 챕터 번역(`resolveSearchSelection`)을 표시합니다. |

## 0.4.44 출시 내용 {#release-0-4-44}

- **0.4.44**에서는 제한된 로컬 스토리지 일괄 예약(`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'`(`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, 안전 메서드 전용 Prism HTTP 재시도, 확인된 네이티브 WebSocket 구독 및 `QueryRead` 리비전이 도입되었습니다. **0.4.45**에서는 직접 Linux A→C 배포 경로, 준비된 로컬 릴리스 마이그레이션(`infra migrate --release --ledger`), macOS APFS 볼륨 UUID SDK 영수증, Console **By project** 그룹화 및 **Check space** / **Not ready** 진단을 완료했으며, 워크스페이스 고정 버전을 pnpm `12.31.0`, Xec `^0.13.11`, Kysera `0.10.8`로 업그레이드했습니다.

## 0.4.43 출시 내용 {#release-0-4-43}

| 영역 | 확인 사항 |
| --- | --- |
| Docker JSON-RPC 헬스 체크 및 프로브 자격 증명 강화 | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service)에 [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest)와 연동되는 옵트인 `boundedProbe`, `requireResult`, `probeNetrcFile`, `probeNetrcAuth`(`'basic' \| 'digest'`)가 추가되었습니다. [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state)는 현재 컨테이너 인스턴스로 필터링된 `startedAt`과 `healthCheck`(`{ completedAt, exitCode }`)를 보고합니다. |
| 릴리스 게이트 제한, SDK 보존 병렬화 및 레지스트리 기준선 추적 | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy)는 Git에 고정되고 모든 게이트 실행 전에 다시 확인되는 게이트별 데드라인(`1..1440`분, 기본값 `120`분)을 설정합니다. SDK 보존(retention)은 2초 간격의 진행률 출력과 함께 병렬로 복사 및 해싱을 수행하며, [`sdk status --stack`](../omnitron/cli.md#development-sdk)은 수락된 `local-sync` 업데이트 체인(`registrySdk`)을 검증하고, [백엔드 핸드오프](../omnitron/backend-handoff.md#replace-the-backend)는 후보 및 롤백 아티팩트와 가디언 `prepareBinding` 체크포인트를 모두 검증합니다. |
| Lumen MCP 도구 구성 및 오래된 하이라이팅/스캔 취소 | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access)는 도구당 128개 요소 제한과 원자적 충돌 롤백을 갖추어 애플리케이션이 소유한 `McpServer`에 Lumen의 도구와 리소스를 연결합니다. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui)는 `{ signal }`을 수락하고, `CodeBlock`은 대체된 하이라이트를 중단하고 스타일이 지정되지 않은 꼬리 부분을 접으며, `DocumentCode`는 증분 방식으로 새로고침하고, [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing)는 취소된 SQL 스캔을 페이지 경계에서 중단합니다. |
| Titan 캐시, 헬스, 데이터베이스, 스케줄러 및 이벤트 보장 강화 | [`HealthService`](../titan/modules/health.mdx#ttl-caching)는 세대별로 동시 캐시 검사를 병합하고 중단된 DB/Redis 드라이버 프로브를 격리합니다. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context)는 중첩/외부 트랜잭션을 차단하고 PostgreSQL 최종 확정 재시도를 직접적인 `40001`/`40P01` 오류로 제한합니다. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions)는 `context.preventRetry()`, `observerTimeout`, `maxPendingObservers`를 추가합니다. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet)는 `getL2TagStats()`, 50,000개 태그 쌍에서의 L1 전용 오버플로 쓰기, `IL2CacheAdapter.expiresAt`, 절대 데드라인을 적용한 직렬화된 라이트백 및 데코레이터 펜싱을 추가합니다. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery)는 `before` 인터셉터 이후 확인 응답 리스너의 스냅샷을 생성하고 일치하는 `@omnitron-dev/eventemitter` 버전을 검증합니다. |
| 민감한 브라우저 읽기 격리 및 Netron 전송 계층 강화 | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery)(및 `@omnitron-dev/prism/netron`의 `useNetronSensitiveQuery`)는 `pagehide`, 숨겨진 탭 또는 선택적 창 포커스 해제 시 민감 데이터를 동기적으로 지우며 SSR 하이드레이션에서 제외됩니다. 기본 [`RetryManager`](../frontend/netron/errors.md#retry-classification)는 이제 HTTP `429`에 대해 `idempotent: true`를 요구하며, HTTP 인증 재시도는 `preRpc401` 또는 `idempotent: true`를 요구합니다. [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol)는 `Retry-After` 하한을 적용하며, [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react)는 구성된 전송 계층만 지연 로드합니다. |
| Prism 라우트 번들 경량화 및 접근성 개선 | Prism은 고정 LTR [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider), 서버 중립적인 [`/update-monitor`](../frontend/prism/components.md#update-notices) 및 [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/emoji`](../frontend/prism/components.md#content)를 포함한 9개의 대상 서브패스를 추가합니다. 또한 [`ComparisonScale`](../frontend/prism/components.md#table)와 [`iconFocusRingProps`](../frontend/prism/theme.md#mixins)를 추가하며, MapLibre, PMTiles 및 `DateRangePicker` 필드를 필요 시 지연 로드합니다. |

## 0.4.42 출시 내용 {#release-0-4-42}

- Lumen은 공유 컴포넌트가 캐시를 초기화하기 전에 서버에서 렌더링된 스타일을 적용합니다. 대화형 예제는 계속해서 필요 시 로드됩니다.
- Netron React와 Prism은 명시적인 액세스 범위 내에서 동시 읽기를 공유할 수 있습니다. Titan은 어드미션 카운터를 보고하고 재시도 윈도우를 관찰합니다.
- 관리자는 CLI 또는 Console에서 메트릭과 운영 로그를 개별적으로 초기화할 수 있습니다. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- 애플리케이션을 시작하지 않고도 콜드 스타트 후 로컬 게이트웨이 변경 사항을 검토할 수 있습니다. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41에 포함된 변경 사항 {#release-0-4-41}

| 작업 | 확인할 사항 |
| --- | --- |
| 독립적인 데이터 소유자와 함께 추가형(additive) PostgreSQL 마이그레이션 예행 연습 | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) 및 `OmnitronProject`(`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`)는 writer fencing, 월별 파티션 검사, 영속적인 복구 영수증을 통해 전용 PostgreSQL 데이터 소유자(`OmnitronPreservedDataOwner`)를 기준으로 현행(incumbent), 후보(candidate) 및 호환 가능한 복귀 릴리스를 검증합니다. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations)는 동일 SDK 핸들러 복귀를 스테이징하며 `reviewRegistryCliRelease`는 이전 레지스트리 마이그레이션 프로그램을 검증합니다. |
| 커밋된 마이그레이션 사이에서 온라인 PostgreSQL 작업 실행 | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks)에 하나의 세션 권고 잠금(session advisory lock), 대여된 `MigrationSqlClient`, 대여된 Kysely `db` 및 `advisoryLockKey`를 공유하는 `afterMigration` 및 `afterMigrationPrefix` 콜백이 추가되었으며, `HardenedMigrationRunner.upTo(target)`는 해당 대상까지 포함하는 prefix를 적용합니다. |
| 실시간 문서 협업 및 구조화된 리뷰 워크플로 | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx)은 14개의 마이그레이션(`lumen_001`–`lumen_014`)에 걸쳐 `LumenService`를 38개의 RPC 메서드로 확장합니다. 여기에는 재개 가능한 커서를 사용한 범위 편집, 리비전 히스토리 및 복원, 앵커 기반 토론 및 멘션, 수정 제안, 조건부 리뷰 라우트/단계/정족수/알림/에스컬레이션/재조정, 리뷰 개요/분석 스트림, 개인 수신함 읽음 확인 및 멀티 인스턴스 Redis 선택 영역 동기화(`createRedisLiveEditBus`)가 포함됩니다. [Prism 리서치 워크스페이스](../frontend/prism/research.md)에는 `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, 시각적 TipTap 수식/표 및 `useKnowledgeNavigation`이 추가되었습니다. |
| DOM 선택 영역을 Markdown 소스에 매핑 및 수학적 증명 대안 추적 | `@omnitron-dev/lumen-ast`는 정확한 UTF-16 소스-텍스트 투영을 위해 `projectTextRange`를 추가했고([작성 가이드](../lumen/authoring.md#programmatic-ast-and-ui)), `@omnitron-dev/lumen`은 `CorpusGraph` 수학 출판물 및 다중 증명 지원 재계산 기능을 추가했습니다([Lumen 개요](../lumen/overview.md#mathematical-publications)). |
| 접근 권한 취소 시 오래된 캐시 삭제 | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries)는 최종 401/403 응답 시 일반 쿼리와 무한 쿼리 항목 및 `keepPreviousData`를 모두 삭제하고, `setError` 호출 시 대기 중인 읽기를 취소합니다. `@omnitron-dev/netron-browser/middleware`(및 `@omnitron-dev/prism/netron`)는 `isAuthError`와 함께 `errorStatus`를 내보냅니다. |
| [Console](../omnitron/console.md)에서 알림, 플로우, 컨테이너, 트레이스 및 대시보드 분류 및 처리 | 통합 알림 및 플로우 알림 수신함(`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` 및 `ReviewDialog`), 알림 규칙의 낙관적 리비전 가드(`expectedRevision`), 컨테이너 작업에 대한 `expectedContainerId` 바인딩, 로그-트레이스(Logs-to-Traces) 이동, 프로젝트 및 파이프라인 검색, 오래된 준비 상태 만료 처리 및 키보드 대시보드 편집 기능을 지원합니다. |

## 0.4.40에 포함된 변경 사항 {#release-0-4-40}

| 작업 | 확인할 사항 |
| --- | --- |
| [Console](../omnitron/console.md#backups)에서 백업 및 워크스페이스 범위 검토 | 사이드바와 명령 팔레트(command palette)가 컨트롤러 및 프로젝트 작업을 다섯 개의 섹션으로 그룹화합니다. 새로운 **Backups** 페이지(`/backups`)는 백업 범위, 검색 가능한 아카이브 기록 및 작업 영수증을 보여줍니다. 노드의 SSH 대상을 편집하면 기존 자격 증명이 지워지며 명시적인 선택이 필요합니다. |
| 로컬 게이트웨이 Lua 모듈 다시 로드 | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)는 두 Git 커밋 간의 `lua/*.lua` 변경 사항 하나를 마운트된 라이브 파일과 대조하여 검토하고, 컨테이너를 유지한 상태에서 교체된 OpenResty 워커를 검증합니다. |
| 거부된 직접 게이트웨이 업로드 복구 | 수신 측은 등록된 서비스 계정(`0600`)으로 들어오는 아카이브를 기록하고 게시 전에 파일 식별 정보를 검증합니다. [게이트웨이 스테이징](../omnitron/releases.md#prepare-gateway)은 거부 후 검토된 단일 정적 전용(static-only) 재시도를 지원합니다. |
| 중단된 백엔드 핸드오프 재개 | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation)는 중단된 활성화를 읽기 전용으로 검사합니다. 관리형 macOS 사용자 설치는 언로드된 감독(supervision)을 확인하고, 복원된 소스가 종료된 후 [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement)를 지원합니다. |
| [Titan](../titan/application/shutdown.md#appstop-options)에서 정상 종료(graceful shutdown) 시간 제한 | 직접 호출하는 `app.stop({ timeout })`는 드레인(drain), 훅, 종료 작업, 리소스 해제, Netron 중지 및 정리 핸들러 전반에 걸쳐 하나의 단조 데드라인(monotonic deadline)을 공유합니다. |
| UI에서 포커스와 스크롤 동작을 예측 가능하게 유지 | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour)는 데스크톱 뷰로 전환될 때 드로어를 닫고 포커스 트랩과 스크롤 잠금을 해제합니다. [지식 그래프](../frontend/prism/components.md#knowledgegraph)는 확장된 대화 상자에 제목을 기준으로 레이블을 지정하고 포커스를 확장(Expand) 버튼으로 되돌립니다. [Lumen 탭](../lumen/architecture.md#static-html-and-selective-react-activation)은 하이드레이션 중에도 포커스된 패널을 활성 상태로 유지하고 포인터 누름 동작 중에는 패널 축소를 지연합니다. |

## 0.4.39에 포함된 변경 사항 {#release-0-4-39}

| 작업 | 확인할 사항 |
| --- | --- |
| [Titan 이벤트 배치](../titan/modules/events.mdx#transactions) 커밋 | 이제 커밋이 각 응답 확인(acknowledgement)을 기다리며 실패 시 중단됩니다. 각 배치는 한 번만 사용하고 이전 효과를 조정(reconcile)하세요. |
| 저장하지 않은 작업 유지 | [Prism 업데이트 알림](../frontend/prism/components.md#update-notices)은 새 빌드와 리소스 로드 실패를 구분합니다. [Console](../omnitron/console.md#publishing-console-updates)은 편집기를 유지한 상태로 새로고침을 제공합니다. |
| 재시작 진단 | 준비 상태를 읽을 때 [실행 세대(launch generation)](../omnitron/console.md#which-launch)를 사용하세요. 로그 히스토리는 여러 재시작에 걸쳐 이어질 수 있습니다. 접근 거부 시 영향을 받은 스냅샷이 지워집니다. |
| 최초 페인트(first paint) 개선 | [Lumen 레이아웃](../lumen/this-site.md#client-asset-url)은 핑거프린트(fingerprint)가 적용된 글꼴을 미리 로드하고 동일한 CSS URL을 공유할 수 있습니다. Prism은 활성화 전에 사이드바에서 현재 활성 페이지의 위치를 맞춥니다. |
| 더 최신 브랜치 검토 | 단일 업데이트를 위해 [양쪽 소스 리비전을 고정](../omnitron/releases.md#published-source)하세요. 등록된 체크아웃은 그대로 유지됩니다. |
| 이전 인프라 증적 검증 | [마운트 검사](../omnitron/backend-handoff.md#historical-mounts)는 동일한 Docker 관찰 결과를 사용하여 전체 과거 영수증을 검증할 수 있습니다. 네이티브 배포는 아카이브 검증과 압축 해제를 모두 예산 범위 내에서 수행합니다. |

## 0.4.38에 포함된 변경 사항 {#release-0-4-38}

| 작업 | 변경 사항 |
| --- | --- |
| 패키지 설치 | 워크스테이션과 CI에서 [로그인 없이 패키지를 다운로드](../getting-started/package-registry.md)할 수 있습니다. 게시는 여전히 관리형 퍼블리셔(managed publisher)가 필요합니다. |
| 로컬 이벤트 전달 확인 | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery)를 사용하면 프로듀서가 아웃박스(outbox) 항목을 전달 완료로 표시하기 전에 즉시 실행 리스너의 완료를 기다릴 수 있습니다. 컨슈머는 여전히 중복을 처리해야 합니다. |
| 게이트웨이 업데이트 | 검토된 [게이트웨이 변경 사항](../omnitron/releases.md#prepare-gateway)은 호환되는 호스트에서 기존 OpenResty Lua 모듈 하나를 스테이징할 수 있습니다. 검토에는 실행 중인 워커, 양쪽 트리 및 복귀 릴리스가 포함됩니다. |
| 실패한 실행 평가 | 유지된 배포 경로는 최신 HTTP 프로브 결과를 확인합니다. 동일한 캐시된 실패를 여러 번 확인하는 것만으로는 롤백을 승인할 수 없습니다. |
| 게시 복구 | GitHub 릴리스만 누락된 경우, 복구하기 전에 [원본 릴리스 워크스페이스를 검증](./contributing.md#browser-approval-for-a-package-batch)하세요. |

## 작업별 최근 변경 사항 {#recent-changes}

- **0.4.37**에서는 Xec 스택 업데이트 시 인프라 보존이 기본값으로 설정되었습니다. 기존 직접 게이트웨이는 전환 전에 새 정적 에셋을 스테이징할 수 있습니다. 먼저 [릴리스 승인(release admission)](../omnitron/releases.md)을 확인하세요.
- **0.4.35–0.4.36**에서는 검토된 레지스트리 SDK 전환과 애플리케이션이 계속 실행되는 동안 롤백 스냅샷을 준비하는 기능이 추가되었습니다.
- **0.4.32**에서는 Lumen에 키보드로 접근 가능한 소스 복사 기능이 추가되었습니다. Netron React에는 마운트된 뷰를 위한 쿼리 제거 및 캐시 삭제 기능이 추가되었습니다.

## 0.4.17에 포함된 변경 사항 {#release-0-4-17}

| 영역 | 변경 내용 |
| --- | --- |
| 접근 복구 | 설치 소유자(installation owner)는 패스키를 등록하고 일회용 코드를 오프라인으로 보관할 수 있습니다. 이후 페어링된 애플리케이션이 소유자의 비밀번호를 교체하고 이전 세션을 해지할 수 있습니다. [소유자 복구](../omnitron/auth-rbac.md#installation-owner-recovery) |
| 프로젝트 SDK | 릴리스에서 애플리케이션과 함께 커밋된 SDK 아카이브를 요구할 수 있습니다. 로컬 개발 후 `omnitron sdk vendored`로 해당 배포본을 복원하고 `omnitron sdk status`로 설치된 파일을 검증하세요. [SDK 선택](../omnitron/releases.md) |
| 오브젝트 스토리지 | S3 복사 시 유니코드, 공백 및 리터럴 퍼센트 이스케이프가 포함된 키가 보존됩니다. [스토리지 작업](../titan/modules/storage.md#operations) |

## 0.4.16에 포함된 변경 사항 {#release-0-4-16}

| 영역 | 변경 내용 |
| --- | --- |
| 원격 배포 | 연결이 끊어지면 컨트롤러는 수신 노드의 시작 결과와 확인된 파일을 사용하여 재시도할 수 있습니다. 부분 시작 시 이미 온라인 상태인 애플리케이션을 보고합니다. [배포 복구](../omnitron/releases.md) |
| 문서 | Lumen은 HTML, Markdown 및 PDF 전반에서 표 헤더와 열 정렬을 유지합니다. 코드 주석은 두 테마 모두에서 선명하게 읽힙니다. 브레드크럼(breadcrumb)은 처음 렌더링되는 페이지부터 활성 테마를 따릅니다. [Lumen](../lumen/architecture.md) |
| React 애플리케이션 | Prism은 프로바이더 목록이 다시 빌드될 때 자식 상태를 유지합니다. Netron은 클라이언트별로 기본 메모리 세션을 격리하며 React 클라이언트 및 인증 프로바이더에서 명시적인 브라우저 스토리지를 준수합니다. [React용 Netron](../frontend/netron/multi-backend.md) |
| 알림 | 시작 중에 Rotif를 닫으면 대기 중인 퍼블리셔가 해제됩니다. 멀티 프로세스 구독은 전체 채널 패턴을 보존합니다. [Titan 알림](../titan/modules/notifications.mdx) |

## 0.4.15에 포함된 변경 사항 {#release-0-4-15}

| 원하는 작업 | 시작하기 |
| --- | --- |
| 하나의 프로젝트에서 여러 에이전트와 작업 | 룸을 만들고 리더를 선택한 뒤 로컬 어댑터를 연결하세요. 멤버들은 노트를 공유하고 작업을 할당받을 수 있습니다. [Agent Studio](../omnitron/studio.md#team-room) |
| 작업 자동화 | 플로우를 그리고 샘플 이벤트를 미리 본 다음 활성화하기 전에 다음 리비전을 검토하세요. 등록된 다른 컨트롤러가 자체 검토를 위해 비활성 초안을 수신할 수 있습니다. [이벤트 플로우](../omnitron/flows.md) |
| 노드에서 스토리지 알림이 발생한 이유 확인 | Console에서 보고한 Linux 노드의 RAID 및 NVMe 관찰 결과를 검사하세요. [호스트 스토리지 상태](../omnitron/diagnostics.md#host-storage-health) |
| 문서 사이트 구축 | Lumen은 병렬 렌더링 중에 페이지 간 실행을 양보(yield)하며, 렌더러를 로드하지 않고도 게시된 세대(generation)를 제공할 수 있습니다. [대규모 코퍼스 렌더링](../lumen/architecture.md#rendering-a-large-corpus) |

이번 릴리스에는 컨트롤러 업데이트, 릴리스 보존, Netron React 및 Prism에 대한 내용도 포함됩니다. 전체 목록과 이전 릴리스는 [저장소 변경 이력](https://github.com/omnitron-dev/omni/blob/v0.4.47/CHANGELOG.md)을 참고하세요.

## 설치된 버전을 소스와 대조하기 {#versioning-policy}

1. `npm ls @omnitron-dev/titan`으로 설치된 패키지를 확인하거나, 애플리케이션에서 사용하는 패키지로 대체해 확인합니다.
2. 일치하는 Git 태그를 엽니다. 해당 매니페스트에 지원되는 런타임과 피어 의존성(peer dependency) 범위가 선언되어 있습니다.
3. **main**으로 설명된 변경 사항에 의존하기 전에는 명시된 커밋을 확인합니다. **설계 제안(Design proposal)**은 아직 구현 작업이 남아 있는 명세를 나타냅니다.

### 패키지 버전 정렬 방식 {#per-package-versioning}

Xec 릴리스 워크플로는 릴리스를 준비할 때 작성된 **Unreleased** 노트를 버전이 지정된 섹션으로 승격합니다. 이 저장소는 게시되는 패키지 세트 전체에 하나의 릴리스 버전을 사용합니다. Xec 및 Kysera와 같은 독립 프로젝트는 자체 릴리스 이력을 가집니다. [릴리스 프로세스](./contributing.md#release-process)

### 1.0 이전 버전 호환성 {#pre-10-exception}

1.0 이전의 마이너 릴리스에서는 공개 계약(public contract)이 변경될 수 있습니다. 독립적으로 배포되는 서비스를 업그레이드할 때는 클라이언트와 서버를 함께 확인합니다.

## 업그레이드 계획 수립 {#upgrade-guides}

중간 버전들의 변경 이력 항목을 읽고, 의존성 그래프를 고정(pin)한 뒤 프로젝트에서 사용하는 경로를 테스트합니다. 런타임 업데이트에는 호환되는 애플리케이션 빌드와 검증된 복구 경로도 필요합니다. [호환성](../reference/compatibility.md) · [런타임 업데이트](../omnitron/cli.md#local-runtime-updates)

### 호환성이 깨지는 변경 사항 식별 {#breaking-change-communication}

애플리케이션이 사용하는 경로에 대해 두 태그의 변경 이력, 공개 선언 및 마이그레이션 노트를 비교합니다. [마이그레이션 가이드](../titan/migrations/index.md)는 구체적인 전환 방법을 설명하고 제안된 설계를 안내합니다.

### 지원 범위 확인하기 {#support-windows}

런타임 요구 사항은 [호환성](../reference/compatibility.md) 문서를 참조합니다. [보안 정책](./security.md#supported-versions)은 취약점 보고가 지원되는 릴리스 라인을 명시합니다.

## 릴리스 추적하기 {#subscribe-to-releases}

### 게시 날짜 {#release-cadence}

릴리스 날짜를 확인할 때는 Git 태그를 사용합니다. 마이그레이션된 아카이브의 가져오기 시간은 [패키지 레지스트리](../getting-started/package-registry.md)에 기록됩니다. 릴리스를 비교할 때는 정확한 패키지 버전과 무결성을 확인합니다.

GitHub에서는 [릴리스 아카이브](https://github.com/omnitron-dev/omni/releases)와 [Atom 피드](https://github.com/omnitron-dev/omni/releases.atom)를 제공합니다. 패키지를 개별적으로 확인하려면 `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/`를 실행합니다.

### 관련 참고 자료 {#see-also}

[패키지 인덱스](../reference/packages.md)에서 역할별로 패키지를 찾거나, [API 인덱스](../reference/api-index.mdx)에서 공개 심볼을 확인할 수 있습니다.
