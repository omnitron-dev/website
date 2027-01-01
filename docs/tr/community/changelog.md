---
sidebar_position: 3
id: "tr/community/changelog"
slug: "/tr/docs/community/changelog"
title: "Sürüm notları"
description: "Omnitron'da nelerin yayınlandığı, ilgili kaynak kodun nerede bulunacağı ve sürüm yükseltmenin nasıl planlanacağı."
locale: "tr"
canonicalId: "community/changelog"
canonicalSha256: "986bfe3c474ed634"
---

# Sürüm notları {#release-notes}

[API dizini](../reference/api-index.mdx),
[Omnitron 0.4.46](https://github.com/omnitron-dev/omni/tree/v0.4.46) sürümündeki 35 paketi kapsar.
Bu sayfa kurulumu, uygulama kodunu ve operasyonları etkileyen değişiklikleri öne çıkarır.
Tüm sürümler için [tam değişiklik günlüğüne](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md) bakın.

## 0.4.46 sürümünde neler yayınlandı {#where-to-find-release-notes}

| Alan | Kontrol edilecekler |
| --- | --- |
| Sınırlı depolama onaylarını kalıcı hale getirme ve kesintiye uğrayan işleri uzlaştırma | `@omnitron-dev/omnitron/storage-batch` üzerindeki [`openStorageJournal` ve `bindStorageJob`](../omnitron/infrastructure.md#trusted-storage-jobs), güvenilir zamanlayıcıların HMAC mühürlü sınırlı onayları kalıcı hale getirmesini (varsayılan `1024` kayıt, `25.75 MiB` kota, `StorageJournalFullError`), `observedSettlement: true` ve güncel yazma sonrası mutabakat (`settleStorage({ ticket, outcome, snapshot })`) ile paylaşılan kapasite ayırmasını, mutabakattan önce mevcut sahibini doğrulamasını, son alındı okumasında erişim süresi dolarsa mutabakat uygunluğunu korumasını ve kesintiye uğrayan işleri iş kimliğine göre kurtarmasını (`reconcile`) sağlar. Özel bir `0700` POSIX dizini ve `node:sqlite` savunmacı modu gerektirir (test edilen temel sürüm: Node.js `24.13.0`, [uyumluluk](../reference/compatibility.md)). |
| Metrik alımı sırasında sanal konak rezervlerini koruma ve Prometheus kazımalarını sınırlama | [`ControllerMetricsStorage`](../omnitron/observability.md#virtual-host-reserve-protection), bir PostgreSQL metrik yazma işlemi başlatmadan önce `vm` ve `backing` depolama köklerini kontrol edip mutabakatı yapılmamış rezervasyonları düşer (saklama çalışmaya devam ederken fazladan `1/16` rezerv korur), arşivleme sıklığını `3×`/`2×` histerezis ile uyarlar (baskı altında `60 s`, yeterli boşluk varken eşzamanlı `/metrics` kazımaları için `5 s`), [`metricsStorageReading`](../omnitron/observability.md#metric-persistence-and-confirmation) içinde `sampledOut` değerini uyarı vermeden temiz bir şekilde raporlar ve dışa aktarıcı kazıma ölçümlerini `getLatest()` / `getSnapshot()` dışında tutar. [`@omnitron-dev/titan-metrics`](../titan/modules/metrics.mdx#buffered-collection-and-diagnostics); `IMetricsStorage.archiveObservation?`, `MetricsStorageStatus.sampledOut?`, `flushInterval` değerine kadar sınırlı otomatik boşaltma yeniden deneme geri çekilmesi ve `SqlMetricsStorage.liveObservations()` / `acceptsSnapshotMetric()` ekler. |
| `titan-storage` içinde S3 hedeflerini sabitleme ve kesin yazma/silme alındılarını zorunlu kılma | [`@omnitron-dev/titan-storage`](../titan/modules/storage.md#pinning-an-s3-destination), her istek ve yeniden denemeden önce bucket, açık HTTP/HTTPS kökeni, bölge ve adresleme modunu sabitlemek için `S3Destination`, `S3Adapter.createVerified` ve `assertDestination` ekler; [`PutOptions.singleAttempt`](../titan/modules/storage.md#single-attempt-s3-uploads) ekler (gönderim sonrası belirsiz hatalarda `S3PutOutcomeUnknownError`, eksik/boş ETag durumunda `S3PutAcknowledgementError`); ve [`S3Adapter.deleteMany`](../titan/modules/storage.md#bulk-deletion-receipts) içinde toplu işlem başına katı 1'e 1 anahtar muhasebesi uygular. |
| Prism `AdminDataTable` bileşeninde ilk okumaları, yenilemeleri ve boş sayfaları ayırma | [`<AdminDataTable>`](../frontend/prism/components.md#admindatatable) isteğe bağlı `refreshing`, `loadingLabel`, `refreshingLabel`, `paginationLabels.emptyPage` ve `paginationLabels.previousPage` özelliklerini ekler: erken toplamları gizleyerek bekleyen sayfaları nötr tutar, yenileme sırasında onaylanmış satırları `inert` ve yakalama aşaması portal engellemesi ile salt okunur tutar (`Tab`/`Escape` tuşlarını koruyarak), sorgu veya kapsam değişikliklerinde çağıranların satırları temizleyip `loading` durumuna geçmesini gerektirir ve boş sonraki sayfalarda geriye doğru `Previous page` gezinmesini korur. |
| SHA-1/SHA-256 tüketici commit'lerini doğrulama ve ilk geçiş Prism geri alma yamasını saklama | [SDK geçişleri ve `sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments), çerçeve commit'lerini SHA-1 olarak korurken tam tüketici Git nesne kimliklerini hem SHA-1 (40 onaltılık) hem de SHA-256 (64 onaltılık) biçiminde doğrular; önceden SDK alındısı olmayan ilk kapsamlı kayıt defteri geçişi, geri alma için commit edilmiş tek bir kesin `@omnitron-dev/prism` yamasını saklayabilir (`@omnitron-dev/omnitron/source-layout` üzerindeki `plan.before.rollbackPatch` ve [`previousPrismLayout`](../omnitron/releases.md#validate-linked-source-checkouts)), ayrıca yalnızca bütünlük içeren kilit dosyası paket girişleri açıkça modellenir. |

## 0.4.45 sürümünde neler yayınlandı {#release-0-4-45}

| Alan | Kontrol edilecekler |
| --- | --- |
| Yerel depolama kabulünü, yerel yoklamaları ve Docker kurtarmasını sıkılaştırma | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) ve [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations), kalıcı denetleyici rezervasyonlarıyla eşzamanlı disk ve MinIO büyümesini denetler; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) bağlı birimleri isteğe bağlı olarak inceler; yerel Docker yoklamaları (`probe-unverified`) ve Console **Check space** / **Not ready** güncel konteyner sağlık kontrollerini doğrular; yerel Docker exit-255 kurtarma ve [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) checkout ağ geçitlerini kurtarır. |
| Küme kapasite politikası, Fleet yerleştirme bekletmeleri ve Console iş akışı yükseltmeleri ekleme | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) ve [`omnitron topology capacity`](../omnitron/topology.md#cli-parity) replika bütçelerini hesaplar ve rezerv kapasiteyi aşmadan önce sıralı güncellemeleri duraklatır. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations) tam uç nokta yerleştirme bekletmelerini yönetir (`OmnitronFleet`: 9 yöntem). [Console](../omnitron/console.md); daraltılabilir **By project** pano grupları, Settings ve Backups içinde yer imlerine eklenebilir `?tab=` bağlantıları, paylaşılan bir metrik geçmişi okuyucusu, **Replica capacity**, **Remove registration**, inceleme özetli kapsamlı **Releases → Prune** ve konuşma bazlı Studio taslak yalıtımı ekler. |
| Katılımsız dağıtımları, doğrudan Linux yükseltmelerini ve SDK yeniden onaylamasını birleştirme | [`xec update deploy`](../community/contributing.md#managed-controller-updates) ve `xec update host-auto`, doğrudan soğuk A→C Linux sistem değiştirmelerini (`service system-preview` ve `fleet rollout system-preview` üzerinden systemd 249 ve `observe-prepare`/`observe` kurtarma dahil) koordine eder. [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) ve `sdk status --explain`, APFS-UUID alındıları üzerinde koruma başlatmalarını ve `staticCheckoutFiles` düzenlemelerini doğrular. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis) hazırlanmış yerel sürüm geçişlerini doğrular ve `--add-application` / `--return-expansion` geri alınabilir tek uygulamalı genişletmeleri etkinleştirir. |
| Titan yük devretme, son süreler, akışlar, metrikler, depolama ve PM yapılarını sıkılaştırma | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) artık varsayılan olarak tek deneme yapar ve yük devretme için çağrı başına `hints.idempotent: true` gerektirir; `setBackendDraining`, `hints.signal` ve `getBackendCallFailure` ekler. HTTP aktarımları `AbortSignal` ile `min(requestTimeout, hints.timeout)` son sürelerini uygular, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) yöntem kapsamlı ES256 okuma belirteçleri ekler, [`PreparedWork`](../titan/application/shutdown.md) `activation: 'after-ready'` aşamasını denetler ve [`checkResponseCompatibility`](../titan/validation/contracts.md) dağıtım sırasını kontrol eder. [`titan-metrics`](../titan/modules/metrics.mdx) sınırlı `maxSeries` (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, ön arabellek etiket bütçeleri ve sıkılaştırılmış `MetricsRpcService` yetkileri ekler; [`titan-storage`](../titan/modules/storage.md) `S3Adapter.exists()` hata yayılımını düzeltir ve `AbortSignal` ile `getReadMetrics()` ekler; [`titan-pm`](../titan/modules/pm.mdx) `heartbeat.maxMissed` ve doğrulanmamış başlatma devrini uygular; [`titan-notifications`](../titan/modules/notifications.mdx) `NotificationWorkerService.onDestroy()` ekler; [`titan-discovery`](../titan/modules/discovery.mdx) yok edilirken modüle ait tekil Redis bağlantısını kapatır. |
| Netron aboneliklerini ve okuma revizyonlarını doğrulama ile Prism/Lumen sıkılaştırması | [`netron-react`](../frontend/netron/react.md) `QueryRead` (`lastReadRevision`, `isReadConfirmed`), `queryFn` olmadan pasif devre dışı `useQuery` gözlemcileri ve onaylanmış yerel WebSocket `useSubscription` (`status`, `generation`, `gap`, `onGap`, `backend`) ekler. [`netron-browser`](../frontend/netron/transports.md) adlandırılmış arka uç boşaltma, `HttpRefusalError`, konumsal `WebSocketPeer` çerçevelemesi ve sıkılaştırılmış çoklu sekme lider seçimi (`pagehide`/`freeze` devri, kalp atışları, `fallback: 'single-tab'`) ekler. [`prism`](../frontend/prism/index.md) varsayılan HTTP yeniden denemelerini güvenli yöntemlerle (`GET`/`HEAD`/`OPTIONS`) sınırlar ve okunamayan JSON yanıtlarını reddeder, `/blocks` içinden `EmptyConfig`/`DashboardBlockLabels` dışa aktarımlarını yeniler, `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, duyarlı `Tabs.compactBelow`, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` ve `SettingsDrawer.labels` ekler. [`lumen-ui`](../lumen/this-site.md) arama çapalarını doğrular ve eksik bölüm çevirilerini ortaya çıkarır (`resolveSearchSelection`). |

## 0.4.44 sürümünde neler yayınlandı {#release-0-4-44}

- **0.4.44** sürümü sınırlı yerel depolama toplu rezervasyonlarını (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, yalnızca güvenli yöntemli Prism HTTP yeniden denemelerini, onaylanmış yerel WebSocket aboneliklerini ve `QueryRead` revizyonlarını getirdi. **0.4.45** sürümü doğrudan Linux A→C dağıtım yolunu, hazırlanmış yerel sürüm geçişlerini (`infra migrate --release --ledger`), macOS APFS birim UUID SDK alındılarını, Console **By project** gruplamasını ve **Check space** / **Not ready** tanılamalarını tamamladı; çalışma alanı sabitlemelerini pnpm `12.31.0`, Xec `^0.13.11` ve Kysera `0.10.8` sürümlerine yükseltti.

## 0.4.43 sürümünde neler geldi {#release-0-4-43}

| Alan | Kontrol edilecekler |
| --- | --- |
| Docker JSON-RPC sağlık kontrollerini ve yoklama kimlik bilgilerini sıkılaştırma | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service) isteğe bağlı olarak etkinleştirilen `boundedProbe`, `requireResult`, `probeNetrcFile` ve `probeNetrcAuth` (`'basic' \| 'digest'`) seçeneklerini ekler; bunlar [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) ile birlikte çalışır. [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state), geçerli kapsayıcı örneğine filtrelenmiş `startedAt` ve `healthCheck` (`{ completedAt, exitCode }`) bilgilerini raporlar. |
| Sürüm kapılarını sınırlandırma, SDK saklama işlemlerini paralelleştirme ve kayıt defteri temel çizgilerini izleme | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy), Git'e sabitlenen ve her kapıdan önce yeniden kontrol edilen kapı başına zaman aşımlarını (`1..1440` dk, varsayılan `120` dk) ayarlar. SDK saklama işlemi 2 saniyelik ilerleme çıktısıyla paralel kopyalama ve özet (hash) hesaplama yapar; [`sdk status --stack`](../omnitron/cli.md#development-sdk) kabul edilmiş `local-sync` güncelleme zincirlerini (`registrySdk`) doğrular ve [arka uç devirleri](../omnitron/backend-handoff.md#replace-the-backend) hem aday hem de geri alma yapıtlarının yanı sıra guardian `prepareBinding` kontrol noktalarını doğrular. |
| Lumen MCP araçlarını birleştirme ve güncel olmayan sözdizimi vurgulama/taramaları iptal etme | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access), Lumen araçlarını ve kaynaklarını uygulama tarafından sahip olunan bir `McpServer` örneğine araç başına 128 öğe sınırı ve atomik çakışma geri almasıyla ekler. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) `{ signal }` parametresini kabul eder; `CodeBlock` yerini yenisine bırakan vurgulamaları iptal eder ve stillendirilmemiş kuyrukları daraltır, `DocumentCode` artımlı olarak yenilenir ve [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) iptal edilen SQL taramalarını sayfa sınırlarında sonlandırır. |
| Titan önbellek, sağlık, veritabanı, zamanlayıcı ve olay garantilerini sıkılaştırma | [`HealthService`](../titan/modules/health.mdx#ttl-caching) nesil başına eşzamanlı önbellekli kontrolleri birleştirir ve terk edilmiş DB/Redis sürücü yoklamalarını izole eder. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) iç içe/yabancı işlemleri sınırlandırır ve PostgreSQL sonlandırma yeniden denemelerini doğrudan `40001`/`40P01` hatalarıyla kısıtlar. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) `context.preventRetry()`, `observerTimeout` ve `maxPendingObservers` seçeneklerini ekler. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) `getL2TagStats()`, 50.000 etiket çiftinde yalnızca L1 taşma yazımları, `IL2CacheAdapter.expiresAt`, mutlak son teslim tarihleriyle serileştirilmiş geri yazma (write-back) ve dekoratör çitlemesi (fencing) ekler. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) `before` kesicilerinden sonra onaylı dinleyicilerin anlık görüntüsünü alır ve eşleşen `@omnitron-dev/eventemitter` sürümlerini doğrular. |
| Hassas tarayıcı okumalarını yalıtma ve Netron aktarımlarını güçlendirme | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (ve `@omnitron-dev/prism/netron` içindeki `useNetronSensitiveQuery`) özel verileri `pagehide`, gizli sekme veya isteğe bağlı pencere odak kaybında senkron olarak temizler ve SSR dehidrasyonunun dışında kalır. Varsayılan [`RetryManager`](../frontend/netron/errors.md#retry-classification) artık HTTP `429` için `idempotent: true` gerektirir; HTTP kimlik doğrulama yeniden denemesi `preRpc401` veya `idempotent: true` gerektirir; [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) `Retry-After` alt sınırlarını uygular ve [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) yalnızca yapılandırılmış aktarımı tembel (lazy) olarak yükler. |
| Prism rota paketlerini küçültme ve erişilebilirliği iyileştirme | Prism; sabit soldan sağa [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider), sunucudan bağımsız [`/update-monitor`](../frontend/prism/components.md#update-notices) ve [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) ve [`/components/emoji`](../frontend/prism/components.md#content) dahil dokuz hedefli alt yol ekler; [`ComparisonScale`](../frontend/prism/components.md#table) ve [`iconFocusRingProps`](../frontend/prism/theme.md#mixins) ekler ve MapLibre, PMTiles ile `DateRangePicker` alanlarını gerektiğinde tembel olarak yükler. |

## 0.4.42 sürümünde neler geldi {#release-0-4-42}

- Lumen, paylaşılan bileşenler önbelleklerini başlatmadan önce sunucu tarafından oluşturulan stilleri uygular. Etkileşimli örnekler hâlâ gerektiğinde yüklenir.
- Netron React ve Prism, açık bir erişim kapsamı içinde eşzamanlı okumaları paylaşabilir. Titan kabul sayaçlarını raporlar ve yeniden deneme pencerelerini gözlemler.
- Yöneticiler, CLI veya Console üzerinden metrikleri ve operasyonel günlükleri ayrı ayrı sıfırlayabilir. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Soğuk başlatmanın ardından uygulamaları başlatmadan yerel bir ağ geçidi değişikliğini gözden geçirin. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 sürümünde neler geldi {#release-0-4-41}

| Görev | Kontrol edilecekler |
| --- | --- |
| Bağımsız bir veri sahibiyle eklemeli bir PostgreSQL geçişini prova etme | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) ve `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`); yazıcı çitlemesi, aylık bölümleme kontrolleri ve kalıcı kurtarma alındılarıyla özel bir PostgreSQL veri sahibine (`OmnitronPreservedDataOwner`) karşı mevcut, aday ve uyumlu dönüş sürümlerini doğrular. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) aynı SDK'ya sahip bir işleyici dönüşünü hazırlar ve `reviewRegistryCliRelease` geçmiş kayıt defteri geçiş programlarını doğrular. |
| Kesinleşen geçişler arasında çevrimiçi PostgreSQL işleri çalıştırma | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks) tek bir oturum danışma kilidini, ödünç alınan `MigrationSqlClient`, ödünç alınan Kysely `db` ve `advisoryLockKey` değerlerini paylaşan `afterMigration` ve `afterMigrationPrefix` geri çağrılarını ekler; `HardenedMigrationRunner.upTo(target)` kapsayıcı bir ön ek uygular. |
| Canlı belgeler ve yapılandırılmış inceleme iş akışları üzerinde iş birliği yapma | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) 14 geçiş (`lumen_001`–`lumen_014`) boyunca `LumenService` hizmetini 38 RPC yöntemine genişletir: devam ettirilebilir imleçlerle aralık düzenlemeleri, revizyon geçmişi ve geri yükleme, sabitlenmiş tartışmalar ve bahsetmeler, öneriler, koşullu inceleme rotaları/aşamaları/yeter sayıları/hatırlatıcıları/yükseltmeleri/yeniden dengelemeleri, inceleme genel bakış/analitik akışları, kişisel gelen kutusu okundu bilgileri ve çoklu örnek Redis seçim senkronizasyonu (`createRedisLiveEditBus`). [Prism araştırma çalışma alanları](../frontend/prism/research.md) `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, görsel TipTap denklemleri/tabloları ve `useKnowledgeNavigation` özelliklerini ekler. |
| DOM seçimlerini Markdown kaynağıyla eşleme ve matematiksel kanıt alternatiflerini izleme | `@omnitron-dev/lumen-ast` kesin UTF-16 kaynaktan metne projeksiyon için `projectTextRange` ekler ([İçerik oluşturma](../lumen/authoring.md#programmatic-ast-and-ui)) ve `@omnitron-dev/lumen`, `CorpusGraph` matematiksel yayınlarını ve çoklu kanıt desteği yeniden hesaplamasını ekler ([Lumen genel bakış](../lumen/overview.md#mathematical-publications)). |
| Erişim iptal edildiğinde güncel olmayan önbelleği temizleme | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) son 401/403 yanıtlarında hem normal hem de sonsuz sorgu girdilerini ve `keepPreviousData` verisini temizler ve `setError` çağrısında bekleyen okumaları iptal eder; `@omnitron-dev/netron-browser/middleware` (ve `@omnitron-dev/prism/netron`), `isAuthError` ile birlikte `errorStatus` dışa aktarır. |
| [Console](../omnitron/console.md) içinde uyarıları, akışları, kapsayıcıları, izleri ve panoları önceliklendirme | Birleşik uyarı ve akış bildirimleri gelen kutusu (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` ve `ReviewDialog`), uyarı kurallarında iyimser revizyon korumaları (`expectedRevision`), kapsayıcı eylemleri için `expectedContainerId` bağlaması, Günlüklerden İzlere gezinme, proje ve ardışık düzen araması, bayat hazırlık süresi dolumu ve klavye ile pano düzenleme. |

## 0.4.40 sürümünde neler geldi {#release-0-4-40}

| Görev | Kontrol edilecekler |
| --- | --- |
| [Console](../omnitron/console.md#backups) içinde yedeklemeleri ve çalışma alanı kapsamını inceleme | Kenar çubuğu ve komut paleti, denetleyici ve proje görevlerini beş bölümde gruplar. Yeni **Backups** sayfası (`/backups`) kapsamı, aranabilir arşiv kayıtlarını ve işlem alındılarını gösterir. Bir düğümün SSH hedefini düzenlemek önceki kimlik bilgilerini temizler ve açık seçim gerektirir. |
| Yerel bir ağ geçidi Lua modülünü yeniden yükleme | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway), iki Git commit'i arasındaki bir `lua/*.lua` değişikliğini canlı bağlanmış dosyalara karşı inceler ve kapsayıcıyı koruyarak yeni OpenResty çalışanlarını doğrular. |
| Reddedilen doğrudan ağ geçidi yüklemesini kurtarma | Alıcı gelen arşivleri kayıtlı hizmet hesabı (`0600`) olarak yazar ve yayınlamadan önce dosya kimliğini doğrular. [Ağ geçidi hazırlığı](../omnitron/releases.md#prepare-gateway) reddin ardından incelenmiş tek bir yalnızca statik yeniden denemeyi destekler. |
| Kesintiye uğramış bir arka uç devrini devam ettirme | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) kesintiye uğramış bir etkinleştirmeyi salt okunur olarak inceler. Yönetilen macOS kullanıcı kurulumları yüklenmemiş denetimi doğrular ve geri yüklenen bir kaynak çıktıktan sonra [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) komutunu destekler. |
| [Titan](../titan/application/shutdown.md#appstop-options) içinde zarif kapanışı sınırlandırma | Doğrudan `app.stop({ timeout })` çağrısı; boşaltma, kancalar, kapanış görevleri, imha, Netron durdurma ve temizlik işleyicileri boyunca tek bir monotonik son teslim tarihini paylaşır. |
| Kullanıcı arayüzünde odak ve kaydırmayı öngörülebilir tutma | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour) masaüstü görünümüne geçildiğinde çekmecesini kapatır ve odak tuzağı ile kaydırma kilidini serbest bırakır. [Bilgi grafiği](../frontend/prism/components.md#knowledgegraph) genişletilmiş iletişim kutusunu başlığından etiketler ve odağı Genişlet düğmesine geri döndürür. [Lumen sekmeleri](../lumen/architecture.md#static-html-and-selective-react-activation) hidrasyon sırasında odaktaki panelleri etkin tutar ve işaretçi basılı tutma sırasında panel daraltmayı erteler. |

## 0.4.39 sürümünde neler geldi {#release-0-4-39}

| Görev | Kontrol edilecekler |
| --- | --- |
| Bir [Titan olay yığınını](../titan/modules/events.mdx#transactions) işleme | Commit artık her bir onayı bekler ve hata durumunda durur. Her yığını bir kez kullanın ve önceki etkileri uzlaştırın. |
| Kaydedilmemiş çalışmayı açık tutma | [Prism güncelleme bildirimleri](../frontend/prism/components.md#update-notices) yeni bir derlemeyi başarısız bir kaynak yüklemesinden ayırır. [Console](../omnitron/console.md#publishing-console-updates) düzenleyicileri koruyarak yeniden yükleme seçeneği sunar. |
| Yeniden başlatmayı tanılama | Hazırlık durumunu okurken [başlatma neslini](../omnitron/console.md#which-launch) kullanın. Günlük geçmişi yeniden başlatmalar arasında sürebilir. Erişim reddi etkilenen anlık görüntüleri temizler. |
| İlk boyamayı iyileştirme | [Lumen düzenleri](../lumen/this-site.md#client-asset-url) parmak izli bir yazı tipini önceden yükleyebilir ve özdeş CSS URL'lerini paylaşabilir. Prism, etkinleştirmeden önce etkin sayfayı kenar çubuğunda konumlandırır. |
| Daha yeni bir dalı gözden geçirme | Tek bir güncelleme için [her iki kaynak revizyonunu sabitleyin](../omnitron/releases.md#published-source). Kayıtlı çalışma kopyası yerinde kalır. |
| Önceki altyapı kanıtlarını doğrulama | [Bağlama kontrolleri](../omnitron/backend-handoff.md#historical-mounts) aynı Docker gözlemini kullanarak eksiksiz bir geçmiş alındıyı doğrulayabilir. Yerel teslimat hem arşiv doğrulaması hem de çıkarma işlemi için bütçe ayırır. |

## 0.4.38 sürümünde neler yayınlandı {#release-0-4-38}

| Görev | Değişiklik |
| --- | --- |
| Paketleri yükleme | İş istasyonları ve CI, [oturum açmadan paket indirebilir](../getting-started/package-registry.md). Paket yayınlama için hâlâ yönetilen yayıncı (managed publisher) gerekir. |
| Yerel olay teslimatını doğrulama | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery), üreticinin bir outbox öğesini teslim edildi olarak işaretlemeden önce doğrudan dinleyicileri beklemesini sağlar. Tüketicilerin yinelenen olayları (duplicates) işlemeye devam etmesi gerekir. |
| Ağ geçidini güncelleme | İncelenmiş bir [ağ geçidi değişikliği](../omnitron/releases.md#prepare-gateway), uyumlu ana bilgisayarlarda mevcut bir OpenResty Lua modülünü hazırlayabilir (stage). İnceleme; çalışan worker'ları, her iki ağacı ve geri dönüş sürümünü kapsar. |
| Başarısız başlatmayı değerlendirme | Tutulan dağıtım yolu güncel HTTP probe sonuçlarını kontrol eder. Önbelleğe alınmış aynı hatayı birkaç kez görmek bir geri alma (rollback) işlemini yetkilendiremez. |
| Yayınlamayı kurtarma | Yalnızca GitHub sürümü eksikse, onarmadan önce [orijinal sürüm çalışma alanını doğrulayın](./contributing.md#browser-approval-for-a-package-batch). |

## Göreve göre son değişiklikler {#recent-changes}

- **0.4.37**, Xec yığın güncellemeleri için altyapı korumayı varsayılan hâle
  getirdi. Mevcut doğrudan ağ geçitleri geçiş yapmadan önce yeni statik varlıkları
  hazırlayabilir (stage). Önce [sürüm kabulünü](../omnitron/releases.md) kontrol edin.
- **0.4.35–0.4.36**, uygulamalar çalışmaya devam ederken incelenmiş bir kayıt defteri
  SDK geçişi ve geri alma anlık görüntüsü hazırlama özelliği ekledi.
- **0.4.32**, Lumen'de klavye ile erişilebilir kaynak kopyalama özelliği ekledi.
  Netron React, bağlı (mounted) görünümler için sorgu kaldırma ve önbellek temizleme ekledi.

## 0.4.17 sürümünde neler yayınlandı {#release-0-4-17}

| Alan | Sizin için ne değişiyor |
| --- | --- |
| Erişim kurtarma | Kurulum sahibi bir passkey kaydedebilir ve tek kullanımlık kodları çevrimdışı saklayabilir. Eşleştirilmiş bir uygulama daha sonra kurulum sahibinin parolasını değiştirebilir ve önceki oturumları iptal edebilir. [Kurulum sahibi kurtarma](../omnitron/auth-rbac.md#installation-owner-recovery) |
| Proje SDK'sı | Bir sürüm, uygulamayla birlikte commit edilmiş SDK arşivlerini gerektirebilir. Yerel geliştirmeden sonra bu dağıtımı `omnitron sdk vendored` ile geri yükleyin ve kurulu dosyaları `omnitron sdk status` ile doğrulayın. [SDK seçimi](../omnitron/releases.md) |
| Nesne depolama | S3 kopyalama işlemleri Unicode, boşluk ve değişmez yüzde kaçış karakterleri içeren anahtarları korur. [Depolama işlemleri](../titan/modules/storage.md#operations) |

## 0.4.16 sürümünde neler yayınlandı {#release-0-4-16}

| Alan | Sizin için ne değişiyor |
| --- | --- |
| Uzak dağıtımlar | Bağlantı kesildiğinde denetleyici, alıcı düğümün başlatma sonucunu ve kontrol edilen dosyaları kullanarak yeniden deneyebilir. Kısmi bir başlatma, halihazırda çevrimiçi olan uygulamaları raporlar. [Dağıtım kurtarma](../omnitron/releases.md) |
| Dokümantasyon | Lumen, HTML, Markdown ve PDF genelinde tablo başlıklarını ve sütun hizalamasını korur. Kod yorumları her iki temada da okunabilir kalır. İçerik haritaları (breadcrumbs) ilk işlenen sayfadan itibaren etkin temayı izler. [Lumen](../lumen/architecture.md) |
| React uygulamaları | Prism, bir sağlayıcı listesi yeniden oluşturulduğunda alt bileşen durumunu (child state) korur. Netron, varsayılan bellek oturumlarını istemci başına izole eder ve React istemcisi ile kimlik doğrulama sağlayıcısında açıkça belirtilen tarayıcı depolamasını dikkate alır. [React için Netron](../frontend/netron/multi-backend.md) |
| Bildirimler | Başlatma sırasında Rotif'i kapatmak bekleyen yayıncıları serbest bırakır. Çoklu süreç abonelikleri tam kanal desenlerini korur. [Titan bildirimleri](../titan/modules/notifications.mdx) |

## 0.4.15 sürümünde neler yayınlandı {#release-0-4-15}

| Şunu yapmak istiyorsanız… | Buradan başlayın |
| --- | --- |
| Tek bir projede birden fazla ajanla çalışmak | Bir oda oluşturun, bir lider seçin ve yerel adaptörleri bağlayın. Üyeler not paylaşabilir ve görev alabilir. [Agent Studio](../omnitron/studio.md#team-room) |
| Bir işlemi otomatikleştirmek | Bir akış çizin, örnek bir olayı önizleyin ve etkinleştirmeden önce bir sonraki revizyonunu inceleyin. Kayıtlı başka bir denetleyici, kendi incelemesi için etkin olmayan bir taslak alabilir. [Olay akışları](../omnitron/flows.md) |
| Bir düğümün neden depolama uyarısı verdiğini öğrenmek | Raporlayan Linux düğümünün RAID ve NVMe gözlemlerini Console'da inceleyin. [Ana bilgisayar depolama sağlığı](../omnitron/diagnostics.md#host-storage-health) |
| Bir dokümantasyon sitesi oluşturmak | Lumen, paralel işleme sırasında sayfalar arasında yürütmeyi devreder (yields) ve yayınlanmış bir nesli işleyicisini (renderer) yüklemeden sunabilir. [Büyük bir derlemi işleme](../lumen/architecture.md#rendering-a-large-corpus) |

Bu sürüm ayrıca denetleyici güncellemelerini, sürüm saklamayı, Netron React'i ve Prism'i de kapsar. Tam liste ve önceki sürümler için [depo değişiklik günlüğünü](https://github.com/omnitron-dev/omni/blob/v0.4.46/CHANGELOG.md) okuyun.

## Bir kurulumu kaynağıyla eşleştirme {#versioning-policy}

1. Kurulu paketi `npm ls @omnitron-dev/titan` ile kontrol edin veya uygulamanızın kullandığı paketi yazın.
2. Eşleşen Git etiketini (tag) açın. Bildirim dosyaları (manifests) desteklenen çalışma zamanlarını ve eş bağımlılık (peer dependency) aralıklarını tanımlar.
3. **main** olarak açıklanan değişikliklere bağımlı olmadan önce belirtilen commit'i kontrol edin. **Design proposal**, henüz uygulanacak işi bulunan bir belirtimi ifade eder.

### Paket sürümleri nasıl hizalanır {#per-package-versioning}

Xec sürüm iş akışı, bir sürüm hazırlarken yazılmış **Unreleased** notlarını sürüm numaralı bölüme taşır. Depo, yayınlanan paket kümesi için tek bir sürüm numarası kullanır. Xec ve Kysera gibi bağımsız projelerin kendi sürüm geçmişleri vardır. [Sürüm süreci](./contributing.md#release-process)

### 1.0 öncesi uyumluluk {#pre-10-exception}

1.0 öncesi bir minor sürüm, genel sözleşmeleri (public contracts) değiştirebilir. Bağımsız olarak dağıtılan servisleri yükseltirken istemci ve sunucunuzu birlikte kontrol edin.

## Yükseltme planlama {#upgrade-guides}

Aradaki değişiklik günlüğü girdilerini okuyun, bağımlılık grafiğinizi sabitleyin (pin) ve projenizin kullandığı yolları test edin. Bir çalışma zamanı güncellemesi ayrıca uyumlu bir uygulama derlemesi ve test edilmiş bir kurtarma yolu gerektirir. [Uyumluluk](../reference/compatibility.md) · [Çalışma zamanı güncellemeleri](../omnitron/cli.md#local-runtime-updates)

### Geriye dönük uyumsuz değişiklikleri belirleme {#breaking-change-communication}

Uygulamanızın kullandığı yollar için iki etiketli değişiklik günlüğünü, genel bildirimleri (public declarations) ve geçiş notlarını karşılaştırın. [Geçiş kılavuzları](../titan/migrations/index.md) belirli geçişleri açıklar ve önerilen tasarımları belirtir.

### Desteği kontrol etme {#support-windows}

Çalışma zamanı gereksinimleri için [Uyumluluk](../reference/compatibility.md) sayfasına başvurun. [Güvenlik politikası](./security.md#supported-versions), güvenlik açığı bildirimleri için desteklenen sürüm hatlarını belirtir.

## Sürümleri takip etme {#subscribe-to-releases}

### Yayınlanma tarihleri {#release-cadence}

Bir sürümün tarihini belirlemek için Git etiketini kullanın. [Paket kayıt defteri](../getting-started/package-registry.md), taşınan arşivler için içe aktarma zamanını kaydeder. Sürümleri karşılaştırırken tam paket sürümünü ve bütünlüğünü (integrity) kontrol edin.

GitHub, [sürüm arşivini](https://github.com/omnitron-dev/omni/releases) ve [Atom akışını](https://github.com/omnitron-dev/omni/releases.atom) sağlar. Bir paketi bağımsız olarak kontrol etmek için `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` komutunu çalıştırın.

### İlgili referanslar {#see-also}

[Paket dizininde](../reference/packages.md) bir paketi rolüne göre bulun veya [API dizininde](../reference/api-index.mdx) genel bir sembolü inceleyin.
