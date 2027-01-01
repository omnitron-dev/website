---
sidebar_position: 3
id: "tr/community/changelog"
slug: "/tr/docs/community/changelog"
title: "Sürüm notları"
description: "Omnitron'da neler yayınlandığı, ilgili kaynak kodun nerede bulunacağı ve yükseltmenin nasıl planlanacağı."
locale: "tr"
canonicalId: "community/changelog"
canonicalSha256: "86d8b82d626d596d"
---

# Sürüm notları {#release-notes}

[API dizini](../reference/api-index.mdx),
[Omnitron 0.4.45](https://github.com/omnitron-dev/omni/tree/v0.4.45) sürümündeki 35 paketi kapsar.
Bu sayfa; kurulumu, uygulama kodunu ve operasyonları etkileyen değişiklikleri öne çıkarır.
Tüm sürümler için [tam değişiklik günlüğüne](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md) bakın.

## 0.4.45 sürümünde neler yayınlandı {#where-to-find-release-notes}

| Alan | Kontrol edilecekler |
| --- | --- |
| Yerel depolama kabulünü, yerel probları ve Docker kurtarmasını sıkılaştırma | [`omnitron storage roots`](../omnitron/cli.md#omnitron-doctor) ve [`@omnitron-dev/omnitron/storage-batch`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations) / [`/runtime-space`](../omnitron/infrastructure.md#storage-roots-and-batch-reservations), kalıcı denetleyici rezervasyonlarıyla eşzamanlı disk ve MinIO büyümesini denetler; [`omnitron doctor --volumes-only` / `--compare-volumes`](../omnitron/cli.md#omnitron-doctor) bağlı birimleri isteğe bağlı olarak inceler; yerel Docker probları (`probe-unverified`) ve Console **Check space** / **Not ready** yeni konteyner sağlık kontrollerini doğrular; yerel Docker exit-255 kurtarması ve [`stack revalidate --checkout-restart`](../omnitron/cli.md#stack-management) checkout ağ geçitlerini kurtarır. |
| Küme kapasitesi politikası, Fleet yerleştirme bekletmeleri ve Console iş akışı yükseltmeleri ekleme | [`IStackConfig.capacity`](../omnitron/configuration.md#istackconfig) ve [`omnitron topology capacity`](../omnitron/topology.md#cli-parity), replika bütçelerini hesaplar ve yedek kapasite aşılmadan önce sıralı güncellemeleri duraklatır. [`omnitron fleet list \| drain \| resume \| release-offline`](../omnitron/cluster.md#operations), tam uç nokta yerleştirme bekletmelerini yönetir (`OmnitronFleet`: 9 metot). [Console](../omnitron/console.md); daraltılabilir **By project** pano grupları, Ayarlar ve Yedeklemeler'de yer imine eklenebilir `?tab=` bağlantıları, paylaşılan bir metrik geçmişi okuyucusu, **Replica capacity**, **Remove registration**, inceleme özetli kapsamlandırılmış **Releases → Prune** ve konuşma bazlı Studio taslak yalıtımı ekler. |
| Katılımsız dağıtımları, doğrudan Linux yükseltmelerini ve SDK yeniden doğrulamasını birleştirme | [`xec update deploy`](../community/contributing.md#managed-controller-updates) ve `xec update host-auto`, doğrudan soğuk A→C Linux sistem değişimlerini koordine eder (systemd 249 ve `service system-preview` ile `fleet rollout system-preview` üzerinden `observe-prepare`/`observe` kurtarması dahil). [`omnitron sdk reattest`](../omnitron/releases.md#local-sdk-development-and-registry-deployments) ve `sdk status --explain`, APFS-UUID makbuzları üzerindeki koruma başlatmalarını ve `staticCheckoutFiles` düzenlemelerini onaylar. [`omnitron infra migrate --release --ledger`](../omnitron/migrations.md#preview-and-diagnosis), hazırlanmış yerel sürüm geçişlerini doğrular ve `--add-application` / `--return-expansion`, geri alınabilir tek uygulamalı genişletmeleri etkinleştirir. |
| Titan yük devretme, zaman sınırları, akışlar, metrikler, depolama ve PM mekanizmalarını sıkılaştırma | [`MultiBackendClient`](../titan/netron/multi-backend.md#failover) artık varsayılan olarak tek deneme yapar ve yük devretme için çağrı bazında `hints.idempotent: true` gerektirir; `setBackendDraining`, `hints.signal` ve `getBackendCallFailure` ekler. HTTP aktarımları `AbortSignal` ile `min(requestTimeout, hints.timeout)` zaman sınırlarını uygular, [`@omnitron-dev/titan-auth/preset/service-token`](../titan/modules/auth.mdx#server-to-server-http-reads) metot kapsamlı ES256 okuma belirteçleri ekler, [`PreparedWork`](../titan/application/shutdown.md) `activation: 'after-ready'` geçişini denetler ve [`checkResponseCompatibility`](../titan/validation/contracts.md) dağıtım sırasını kontrol eder. [`titan-metrics`](../titan/modules/metrics.mdx) sınırlı `maxSeries` (`getSeriesStatus()`), `METRICS_POSTGRES_SCHEMA_V2`, ön arabellek etiket bütçeleri ve sıkılaştırılmış `MetricsRpcService` yetkileri ekler; [`titan-storage`](../titan/modules/storage.md) `S3Adapter.exists()` hata iletimini düzeltir ve `AbortSignal` ile `getReadMetrics()` ekler; [`titan-pm`](../titan/modules/pm.mdx) `heartbeat.maxMissed` ve onaylanmamış başlatma devrini uygular; [`titan-notifications`](../titan/modules/notifications.mdx) `NotificationWorkerService.onDestroy()` ekler; [`titan-discovery`](../titan/modules/discovery.mdx) yok etme sırasında modüle ait bağımsız Redis örneğini kapatır. |
| Netron aboneliklerini ve okuma revizyonlarını doğrulama, Prism/Lumen'i sıkılaştırma | [`netron-react`](../frontend/netron/react.md) `QueryRead` (`lastReadRevision`, `isReadConfirmed`), `queryFn` olmadan pasif devre dışı `useQuery` gözlemcileri ve onaylanmış yerel WebSocket `useSubscription` (`status`, `generation`, `gap`, `onGap`, `backend`) ekler. [`netron-browser`](../frontend/netron/transports.md) adlandırılmış backend boşaltma, `HttpRefusalError`, konumsal `WebSocketPeer` çerçevelemesi ve sıkılaştırılmış çoklu sekme lider seçimi (`pagehide`/`freeze` devri, kalp atışları, `fallback: 'single-tab'`) ekler. [`prism`](../frontend/prism/index.md) varsayılan HTTP yeniden denemelerini güvenli metotlarla (`GET`/`HEAD`/`OPTIONS`) sınırlar ve okunamayan JSON yanıtlarını reddeder; `/blocks` altından `EmptyConfig`/`DashboardBlockLabels` öğelerini yeniden dışa aktarır; `/components/field/upload`, `/components/image` (`ImageAction`), `PrismProvider.muiLocale`, `createPrismThemeWithLocale`, `Table.rowGroup`, uyumlu `Tabs.compactBelow`, `ConfirmDialog.mobileSheet`, `Markdown.math`, `placeMapLabels` ve `SettingsDrawer.labels` ekler. [`lumen-ui`](../lumen/this-site.md) arama çapalarını doğrular ve eksik bölüm çevirilerini ortaya çıkarır (`resolveSearchSelection`). |

## 0.4.44 sürümünde neler yayınlandı {#release-0-4-44}

- **0.4.44** sürümü; sınırlı yerel depolama toplu rezervasyonlarını (`storage-batch`, `runtime-space`), `omnitron storage roots`, `omnitron fleet list/drain/resume/release-offline`, `omnitron topology capacity`, `omnitron sdk reattest`, `xec update deploy` / `host-auto` / `local-cleanup --installed`, `activation: 'after-ready'` (`PreparedWork`), `checkResponseCompatibility`, `@omnitron-dev/titan-auth/preset/service-token`, yalnızca güvenli metotlu Prism HTTP yeniden denemelerini, onaylanmış yerel WebSocket aboneliklerini ve `QueryRead` revizyonlarını getirdi. **0.4.45** sürümü ise doğrudan Linux A→C dağıtım yolunu, hazırlanmış yerel sürüm geçişlerini (`infra migrate --release --ledger`), macOS APFS birim UUID SDK makbuzlarını, Console **By project** gruplamasını ve **Check space** / **Not ready** tanılamalarını tamamladı; ayrıca çalışma alanı sürüm sabitlemelerini pnpm `12.31.0`, Xec `^0.13.11` ve Kysera `0.10.8` sürümlerine yükseltti.

## 0.4.43 sürümünde neler yayınlandı {#release-0-4-43}

| Alan | Kontrol edilecekler |
| --- | --- |
| Docker JSON-RPC sağlık kontrollerini ve prob kimlik bilgilerini sıkılaştırma | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service), [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) ile eşleştirilmiş olarak isteğe bağlı `boundedProbe`, `requireResult`, `probeNetrcFile` ve `probeNetrcAuth` (`'basic' \| 'digest'`) seçeneklerini ekler. [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state), mevcut konteyner örneğine göre filtrelenmiş `startedAt` ve `healthCheck` (`{ completedAt, exitCode }`) alanlarını raporlar. |
| Sürüm kapılarını sınırlandırma, SDK saklama işlemlerini paralelleştirme ve kayıt defteri taban çizgilerini izleme | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy), Git'e sabitlenmiş ve her kapıdan önce yeniden kontrol edilen kapı başına zaman sınırlarını (`1..1440` dk, varsayılan `120` dk) ayarlar. SDK saklama işlemi kopyalama ve özetleme adımlarını 2 saniyelik ilerleme çıktısıyla paralel yürütür, [`sdk status --stack`](../omnitron/cli.md#development-sdk) kabul edilen `local-sync` güncellemelerinin (`registrySdk`) zincirlerini doğrular ve [backend devirleri](../omnitron/backend-handoff.md#replace-the-backend) hem aday hem geri alma yapıtlarını hem de guardian `prepareBinding` denetim noktalarını doğrular. |
| Lumen MCP araçlarını birleştirme ve bayatlamış vurgulama/taramaları iptal etme | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access), araç başına 128 öğe sınırı ve atomik çakışma geri almasıyla Lumen araçlarını ve kaynaklarını uygulama tarafından sahip olunan bir `McpServer` örneğine bağlar. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) `{ signal }` kabul eder, `CodeBlock` geçersiz kılınan vurgulamaları durdurur ve stilsiz kuyrukları daraltır, `DocumentCode` artımlı olarak yenilenir ve [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) iptal edilen SQL taramalarını sayfa sınırlarında sonlandırır. |
| Titan önbellek, sağlık, veritabanı, zamanlayıcı ve olay garantilerini sıkılaştırma | [`HealthService`](../titan/modules/health.mdx#ttl-caching) nesil başına eşzamanlı önbelleğe alınmış kontrolleri birleştirir ve terk edilmiş DB/Redis sürücü problarını sınırlar. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) iç içe/yabancı işlemleri izole eder ve PostgreSQL sonlandırma yeniden denemelerini doğrudan `40001`/`40P01` hatalarıyla sınırlar. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) `context.preventRetry()`, `observerTimeout` ve `maxPendingObservers` ekler. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) `getL2TagStats()`, 50.000 etiket çiftinde yalnızca L1 taşma yazmaları, `IL2CacheAdapter.expiresAt`, mutlak zaman sınırlarıyla serileştirilmiş geri yazma ve dekoratör izolasyonu ekler. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) `before` kesicilerinden sonra onaylanan dinleyicilerin anlık görüntüsünü alır ve eşleşen `@omnitron-dev/eventemitter` sürümlerini doğrular. |
| Hassas tarayıcı okumalarını yalıtma ve Netron aktarımlarını sıkılaştırma | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (ve `@omnitron-dev/prism/netron` içindeki `useNetronSensitiveQuery`), `pagehide`, gizli sekme veya isteğe bağlı pencere odak kaybı durumlarında özel verileri eşzamanlı olarak temizler ve SSR dehidrasyonunun dışında kalır. Varsayılan [`RetryManager`](../frontend/netron/errors.md#retry-classification) artık HTTP `429` için `idempotent: true` gerektirir, HTTP kimlik doğrulama yeniden denemesi `preRpc401` veya `idempotent: true` gerektirir, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) `Retry-After` alt sınırlarını uygular ve [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) yalnızca yapılandırılan aktarımı tembel yükler. |
| Prism rota paketlerini küçültme ve erişilebilirliği iyileştirme | Prism; sabit LTR [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider), sunucudan bağımsız [`/update-monitor`](../frontend/prism/components.md#update-notices) ve [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) ve [`/components/emoji`](../frontend/prism/components.md#content) dahil dokuz hedefli alt yol ekler; [`ComparisonScale`](../frontend/prism/components.md#table) ve [`iconFocusRingProps`](../frontend/prism/theme.md#mixins) ekler; MapLibre, PMTiles ve `DateRangePicker` alanlarını ise isteğe bağlı olarak tembel yükler. |

## 0.4.42 sürümünde neler yayınlandı {#release-0-4-42}

- Lumen, paylaşılan bileşenler önbelleklerini başlatmadan önce sunucu tarafında oluşturulan stilleri uygular. Etkileşimli örnekler yine isteğe bağlı olarak yüklenir.
- Netron React ve Prism, açık bir erişim kapsamı içinde eşzamanlı okumaları paylaşabilir. Titan kabul sayaçlarını raporlar ve yeniden deneme pencerelerini gözlemler.
- Yöneticiler, CLI veya Console üzerinden metrikleri ve operasyonel günlükleri ayrı ayrı sıfırlayabilir. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Uygulamaları başlatmadan soğuk başlatma sonrasında yerel bir ağ geçidi değişikliğini inceleyin. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 sürümünde neler geldi {#release-0-4-41}

| Görev | Kontrol edilecekler |
| --- | --- |
| Bağımsız bir veri sahibiyle eklemeli (additive) PostgreSQL migrasyonunu prova etme | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) ve `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`); mevcut, aday ve uyumlu geri dönüş sürümlerini yazıcı çitleme (writer fencing), aylık bölümleme kontrolleri ve kalıcı kurtarma alındılarıyla özel bir PostgreSQL veri sahibine (`OmnitronPreservedDataOwner`) karşı doğrular. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) aynı SDK'ya sahip bir işleyici dönüşünü hazırlar ve `reviewRegistryCliRelease` geçmiş kayıt defteri migrasyon programlarını doğrular. |
| Onaylanmış (committed) migrasyonlar arasında çevrimiçi PostgreSQL işleri çalıştırma | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks); tek bir oturum danışma kilidini (session advisory lock), ödünç alınan `MigrationSqlClient`'ı, ödünç alınan Kysely `db`'yi ve `advisoryLockKey`'i paylaşan `afterMigration` ve `afterMigrationPrefix` geri çağrılarını ekler; `HardenedMigrationRunner.upTo(target)` kapsayıcı bir önek uygular. |
| Canlı belgeler ve yapılandırılmış inceleme iş akışları üzerinde iş birliği yapma | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx), `LumenService`'i 14 migrasyon (`lumen_001`–`lumen_014`) boyunca 38 RPC metoduna genişletir: sürdürülebilir imleçlerle aralık düzenlemeleri, revizyon geçmişi ve geri yükleme, sabitlenmiş tartışmalar ve bahsetmeler, öneriler, koşullu inceleme rotaları/aşamaları/çoğunlukları/hatırlatıcıları/yükseltmeleri/yeniden dengelemeleri, inceleme genel bakış/analitik akışları, kişisel gelen kutusu okundu bilgileri ve çoklu örnek Redis seçim senkronizasyonu (`createRedisLiveEditBus`). [Prism araştırma çalışma alanları](../frontend/prism/research.md); `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, görsel TipTap denklemleri/tabloları ve `useKnowledgeNavigation` ekler. |
| DOM seçimlerini Markdown kaynağıyla eşleme ve matematiksel kanıt alternatiflerini izleme | `@omnitron-dev/lumen-ast`, birebir UTF-16 kaynaktan metne projeksiyon için `projectTextRange` ekler ([Yazım](../lumen/authoring.md#programmatic-ast-and-ui)); `@omnitron-dev/lumen` ise `CorpusGraph` matematiksel yayınları ve çoklu kanıt desteği yeniden hesaplamasını ekler ([Lumen genel bakışı](../lumen/overview.md#mathematical-publications)). |
| Erişim iptal edildiğinde bayatlamış önbelleği temizleme | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries), nihai 401/403 yanıtlarında hem normal hem de sonsuz sorgu girdilerini ve `keepPreviousData`'yı temizler, ayrıca `setError` üzerinde bekleyen okumaları iptal eder; `@omnitron-dev/netron-browser/middleware` (ve `@omnitron-dev/prism/netron`) `isAuthError` ile birlikte `errorStatus` dışa aktarır. |
| [Console](../omnitron/console.md) içinde uyarıları, akışları, konteynerleri, izleri ve panoları önceliklendirme | Birleşik uyarı ve akış bildirimleri gelen kutusu (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` ve `ReviewDialog`), uyarı kurallarında iyimser revizyon korumaları (`expectedRevision`), konteyner eylemleri için `expectedContainerId` bağlaması, Günlüklerden İzlere gezinme, proje ve ardışık düzen araması, bayatlamış hazırlık süresi dolumu ve klavyeyle pano düzenleme. |

## 0.4.40 sürümünde neler geldi {#release-0-4-40}

| Görev | Kontrol edilecekler |
| --- | --- |
| [Console](../omnitron/console.md#backups) içinde yedeklemeleri ve çalışma alanı kapsamını inceleme | Kenar çubuğu ve komut paleti, denetleyici ve proje görevlerini beş bölümde gruplar. Yeni **Yedeklemeler** (**Backups**) sayfası (`/backups`) kapsamı, aranabilir arşiv kayıtlarını ve işlem alındılarını gösterir. Bir düğümün SSH hedefini düzenlemek önceki kimlik bilgilerini temizler ve açık seçim yapılmasını gerektirir. |
| Yerel bir ağ geçidi Lua modülünü yeniden yükleme | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway), iki Git commit'i arasındaki bir `lua/*.lua` değişikliğini canlı olarak bağlı dosyalara karşı inceler ve konteyneri korurken yeni OpenResty worker'larını doğrular. |
| Reddedilen doğrudan ağ geçidi yüklemesini kurtarma | Alıcı, gelen arşivleri kayıtlı hizmet hesabı (`0600`) olarak yazar ve yayımlamadan önce dosya kimliğini doğrular. [Ağ geçidi hazırlama](../omnitron/releases.md#prepare-gateway), reddedilme sonrasında incelenmiş tek bir yalnızca statik (static-only) yeniden denemeyi destekler. |
| Kesintiye uğramış bir arka uç devrini (handoff) sürdürme | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) kesintiye uğramış bir etkinleştirmeyi salt okunur olarak inceler. Yönetilen macOS kullanıcı kurulumları, yüklenmemiş gözetimi doğrular ve geri yüklenen bir kaynak sonlandıktan sonra [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) komutunu destekler. |
| [Titan](../titan/application/shutdown.md#appstop-options) içinde kontrollü kapatmayı sınırlandırma | Doğrudan `app.stop({ timeout })` çağrısı; boşaltma (drain), kancalar, kapatma görevleri, kaynak serbest bırakma, Netron durdurma ve temizleme işleyicileri genelinde tek bir monoton son tarih paylaşır. |
| Kullanıcı arayüzünde odaklanmayı ve kaydırmayı öngörülebilir tutma | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour), masaüstü görünümü devraldığında çekmecesini kapatır, odak tuzağını ve kaydırma kilidini serbest bırakır. [Bilgi grafiği](../frontend/prism/components.md#knowledgegraph), genişletilmiş iletişim kutusunu başlığından etiketler ve odağı Genişlet düğmesine geri döndürür. [Lumen sekmeleri](../lumen/architecture.md#static-html-and-selective-react-activation), hidrasyon sırasında odaklanılmış panelleri etkin tutar ve işaretçi basılıyken panel daraltmayı erteler. |

## 0.4.39 sürümünde neler geldi {#release-0-4-39}

| Görev | Kontrol edilecekler |
| --- | --- |
| Bir [Titan olay yığınını](../titan/modules/events.mdx#transactions) onaylama | Commit artık her bir onay (acknowledgement) için bekler ve hata durumunda durur. Her yığını bir kez kullanın ve önceki etkileri uzlaştırın. |
| Kaydedilmemiş çalışmayı açık tutma | [Prism güncelleme bildirimleri](../frontend/prism/components.md#update-notices), yeni bir derlemeyi başarısız olan bir kaynak yüklemesinden ayırır. [Console](../omnitron/console.md#publishing-console-updates), düzenleyicileri koruyarak yeniden yükleme seçeneği sunar. |
| Yeniden başlatmayı tanılama | Hazırlık durumunu okurken [başlatma neslini](../omnitron/console.md#which-launch) kullanın. Günlük geçmişi yeniden başlatmalar arasında devam edebilir. Erişim reddi etkilenen anlık görüntüleri temizler. |
| İlk boyama (first paint) süresini iyileştirme | [Lumen düzenleri](../lumen/this-site.md#client-asset-url) parmak izli bir yazı tipini önceden yükleyebilir ve özdeş CSS URL'lerini paylaşabilir. Prism, etkinleştirme öncesinde etkin sayfayı kenar çubuğunda konumlandırır. |
| Daha yeni bir dalı (branch) inceleme | Tek bir güncelleme için [her iki kaynak revizyonunu sabitleyin](../omnitron/releases.md#published-source). Kayıtlı çalışma kopyası (checkout) yerinde kalır. |
| Önceki altyapı kanıtlarını doğrulama | [Bağlama kontrolleri](../omnitron/backend-handoff.md#historical-mounts), aynı Docker gözlemini kullanarak eksiksiz bir geçmiş alındıyı doğrulayabilir. Yerel teslimat, hem arşiv doğrulamasına hem de arşiv açmaya bütçe ayırır. |

## 0.4.38 sürümünde neler geldi {#release-0-4-38}

| Görev | Değişiklik |
| --- | --- |
| Paketleri yükleme | İş istasyonları ve CI, [oturum açmadan paket indirebilir](../getting-started/package-registry.md). Yayımlama işlemi hâlâ yönetilen yayıncıyı gerektirir. |
| Yerel olay teslimini doğrulama | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery), üreticinin bir giden kutusu (outbox) öğesini teslim edildi olarak işaretlemeden önce anlık dinleyicileri beklemesini sağlar. Tüketicilerin yine de yinelenen olayları işlemesi gerekir. |
| Bir ağ geçidini güncelleme | İncelenmiş bir [ağ geçidi değişikliği](../omnitron/releases.md#prepare-gateway), uyumlu ana bilgisayarlarda mevcut bir OpenResty Lua modülünü hazırlayabilir. İnceleme çalışan worker'ları, her iki ağacı ve geri dönüş sürümünü kapsar. |
| Başarısız olan bir başlatmayı değerlendirme | Korunan dağıtım yolu güncel HTTP yoklama sonuçlarını kontrol eder. Aynı önbelleğe alınmış hatanın birkaç kez görülmesi geri almaya yetki veremez. |
| Yayımlamayı kurtarma | Yalnızca GitHub sürümü eksikse, onarmadan önce [orijinal sürüm çalışma alanını doğrulayın](./contributing.md#browser-approval-for-a-package-batch). |

## Göreve göre son değişiklikler {#recent-changes}

- **0.4.37**, Xec yığın güncellemeleri için altyapı korumayı varsayılan hâle getirdi.
  Mevcut doğrudan ağ geçitleri geçiş yapmadan önce yeni statik varlıkları
  hazırlayabilir. Önce [sürüm kabulünü](../omnitron/releases.md) kontrol edin.
- **0.4.35–0.4.36**, uygulamalar çalışmaya devam ederken incelenmiş bir kayıt
  defteri SDK geçişi ve geri alma anlık görüntüsü hazırlama özelliğini ekledi.
- **0.4.32**, Lumen'de klavyeyle erişilebilir kaynak kopyalama özelliğini ekledi.
  Netron React, bağlanmış görünümler için sorgu kaldırma ve önbellek temizleme ekledi.

## 0.4.17 sürümünde neler geldi {#release-0-4-17}

| Alan | Sizin için neler değişiyor |
| --- | --- |
| Erişim kurtarma | Bir kurulum sahibi geçiş anahtarı (passkey) kaydedebilir ve tek kullanımlık kodları çevrimdışı saklayabilir. Eşleştirilmiş bir uygulama daha sonra kurulum sahibinin parolasını değiştirebilir ve önceki oturumları iptal edebilir. [Kurulum sahibi kurtarma](../omnitron/auth-rbac.md#installation-owner-recovery) |
| Proje SDK'sı | Bir sürüm, uygulamayla birlikte commit edilmiş SDK arşivlerini gerektirebilir. Yerel geliştirmeden sonra bu dağıtımı `omnitron sdk vendored` ile geri yükleyin ve kurulu dosyaları `omnitron sdk status` ile doğrulayın. [SDK seçimi](../omnitron/releases.md) |
| Nesne depolama | S3 kopyaları Unicode, boşluk ve değişmez yüzde kaçış karakterleri içeren anahtarları korur. [Depolama işlemleri](../titan/modules/storage.md#operations) |

## 0.4.16 sürümünde neler geldi {#release-0-4-16}

| Alan | Sizin için neler değişiyor |
| --- | --- |
| Uzak dağıtımlar | Bir bağlantı koptuğunda denetleyici, yeniden denemek için alıcı düğümün başlangıç sonucunu ve kontrol edilen dosyaları kullanabilir. Kısmi bir başlatma, hâlihazırda çevrimiçi olan uygulamaları raporlar. [Dağıtım kurtarma](../omnitron/releases.md) |
| Dokümantasyon | Lumen; HTML, Markdown ve PDF genelinde tablo başlıklarını ve sütun hizalamasını korur. Kod yorumları her iki temada da okunabilir kalır. İçerik haritası (breadcrumbs) ilk işlenen sayfadan itibaren etkin temayı izler. [Lumen](../lumen/architecture.md) |
| React uygulamaları | Prism, bir sağlayıcı listesi yeniden oluşturulduğunda alt bileşen durumunu (state) korur. Netron, istemci başına varsayılan bellek oturumlarını yalıtır ve React istemcisinde ve kimlik doğrulama sağlayıcısında açıkça belirtilen tarayıcı depolamasını dikkate alır. [React için Netron](../frontend/netron/multi-backend.md) |
| Bildirimler | Başlatma sırasında Rotif'i kapatmak bekleyen yayıncıları serbest bırakır. Çoklu süreç abonelikleri tam kanal desenlerini korur. [Titan bildirimleri](../titan/modules/notifications.mdx) |

## 0.4.15 sürümünde neler geldi {#release-0-4-15}

| Şunu yapmak istiyorsanız… | Buradan başlayın |
| --- | --- |
| Tek bir projede birden fazla ajanla çalışmak | Bir oda oluşturun, bir lider seçin ve yerel bağdaştırıcıları bağlayın. Üyeler not paylaşabilir ve görev alabilir. [Agent Studio](../omnitron/studio.md#team-room) |
| Bir işlemi otomatikleştirmek | Bir akış çizin, örnek bir olayı önizleyin ve etkinleştirmeden önce bir sonraki revizyonunu inceleyin. Kayıtlı başka bir denetleyici kendi incelemesi için etkin olmayan bir taslak alabilir. [Olay akışları](../omnitron/flows.md) |
| Bir düğümün neden depolama uyarısı verdiğini öğrenmek | Raporlayan Linux düğümünün RAID ve NVMe gözlemlerini Console'da inceleyin. [Ana bilgisayar depolama sağlığı](../omnitron/diagnostics.md#host-storage-health) |
| Bir dokümantasyon sitesi oluşturmak | Lumen paralel işleme sırasında sayfalar arasında yürütmeyi devreder ve işleyicisini yüklemeden yayımlanmış bir nesli sunabilir. [Büyük bir derlemi işleme](../lumen/architecture.md#rendering-a-large-corpus) |

Bu sürüm ayrıca denetleyici güncellemelerini, sürüm saklamayı, Netron React'ı ve Prism'i de kapsar. Tam liste ve önceki sürümler için [depo değişiklik günlüğünü](https://github.com/omnitron-dev/omni/blob/v0.4.45/CHANGELOG.md) okuyun.

## Kurulumu kaynak koduyla eşleştirin {#versioning-policy}

1. Kurulu paketi `npm ls @omnitron-dev/titan` komutuyla kontrol edin veya uygulamanızın kullandığı paketi yazın.
2. Eşleşen Git etiketini açın. İçindeki manifest dosyaları desteklenen çalışma zamanlarını ve peer bağımlılık aralıklarını bildirir.
3. **main** olarak açıklanan değişiklikler için, bunlara bağımlılık oluşturmadan önce belirtilen commit'i kontrol edin. **Tasarım önerisi** ise henüz uygulanacak işleri bulunan bir belirtimi ifade eder.

### Paket sürümleri nasıl hizalanır {#per-package-versioning}

Xec sürüm iş akışı, bir sürüm hazırlarken yazılan **Unreleased** notlarını sürümlendirilmiş bölüme taşır. Depo, yayımlanan paket kümesi için tek bir sürüm numarası kullanır. Xec ve Kysera gibi bağımsız projelerin kendi sürüm geçmişleri vardır. [Sürüm süreci](./contributing.md#release-process)

### 1.0 öncesi uyumluluk {#pre-10-exception}

1.0 öncesi bir minor sürüm herkese açık sözleşmeleri değiştirebilir. Bağımsız olarak dağıtılan servisleri yükseltirken istemci ve sunucuyu birlikte kontrol edin.

## Yükseltme planlayın {#upgrade-guides}

Aradaki değişiklik günlüğü kayıtlarını okuyun, bağımlılık grafiğinizi sabitleyin ve projenizin kullandığı yolları test edin. Bir çalışma zamanı güncellemesi ayrıca uyumlu bir uygulama derlemesi ve test edilmiş bir kurtarma yolu gerektirir. [Uyumluluk](../reference/compatibility.md) · [Çalışma zamanı güncellemeleri](../omnitron/cli.md#local-runtime-updates)

### Kırıcı değişiklikleri belirleyin {#breaking-change-communication}

Uygulamanızın kullandığı yollar için iki etiketli sürümün değişiklik günlüğünü, herkese açık bildirimleri ve geçiş notlarını karşılaştırın. [Geçiş kılavuzları](../titan/migrations/index.md) belirli geçişleri açıklar ve önerilen tasarımları belirtir.

### Desteği kontrol edin {#support-windows}

Çalışma zamanı gereksinimleri için [Uyumluluk](../reference/compatibility.md) sayfasına başvurun. [Güvenlik politikası](./security.md#supported-versions), güvenlik açığı bildirimleri için desteklenen sürüm hatlarını belirtir.

## Sürümleri takip edin {#subscribe-to-releases}

### Yayımlanma tarihleri {#release-cadence}

Bir sürümün tarihini belirlemek için Git etiketini kullanın. [Paket kayıt defteri](../getting-started/package-registry.md), taşınan arşivler için içe aktarma zamanını kaydeder. Sürümleri karşılaştırırken tam paket sürümünü ve bütünlüğünü kontrol edin.

GitHub, [sürüm arşivini](https://github.com/omnitron-dev/omni/releases) ve [Atom akışını](https://github.com/omnitron-dev/omni/releases.atom) sağlar. Bir paketi bağımsız olarak kontrol etmek için `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` komutunu çalıştırın.

### İlgili başvurular {#see-also}

[Paket dizininde](../reference/packages.md) rolüne göre bir paket bulun veya [API dizininde](../reference/api-index.mdx) herkese açık bir sembolü inceleyin.
