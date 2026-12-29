---
sidebar_position: 3
id: "tr/community/changelog"
slug: "/tr/docs/community/changelog"
title: "Sürüm notları"
description: "Omnitron'da neler yayınlandığı, ilgili kaynak kodun nerede bulunacağı ve yükseltmenin nasıl planlanacağı."
locale: "tr"
canonicalId: "community/changelog"
canonicalSha256: "43248f587d4349f1"
---

# Sürüm notları {#release-notes}

[API dizini](../reference/api-index.mdx), [Omnitron 0.4.43](https://github.com/omnitron-dev/omni/tree/v0.4.43) sürümündeki 35 paketi kapsar.
Bu sayfa kurulumu, uygulama kodunu ve operasyonları etkileyen değişiklikleri öne çıkarır.
Tüm sürümler için [tam değişiklik günlüğüne](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md) bakın.

## 0.4.43 sürümünde neler yayınlandı {#where-to-find-release-notes}

| Alan | Kontrol edilmesi gerekenler |
| --- | --- |
| Docker JSON-RPC sağlık kontrollerini ve yoklama kimlik bilgilerini güçlendirme | [`IServiceHealthCheck.jsonrpc`](../omnitron/infrastructure.md#health-checks-per-service), [`omnitron secret sync-probe-netrc`](../omnitron/cli.md#secrets-encrypted-at-rest) ile eşleştirilmiş isteğe bağlı `boundedProbe`, `requireResult`, `probeNetrcFile` ve `probeNetrcAuth` (`'basic' \| 'digest'`) seçeneklerini ekler. [`IStackInfraStatus`](../omnitron/infrastructure.md#container-state), mevcut konteyner örneğine göre filtrelenmiş `startedAt` ve `healthCheck` (`{ completedAt, exitCode }`) alanlarını raporlar. |
| Sürüm kapılarını sınırlama, SDK saklamasını paralelleştirme ve kayıt defteri temel çizgilerini izleme | [`omnitron.release.gateTimeoutMinutes`](../omnitron/releases.md#qualify-a-separate-working-copy), Git'e sabitlenmiş ve her kapıdan önce yeniden kontrol edilen kapı başına zaman sınırları (`1..1440` dk, varsayılan `120` dk) belirler. SDK saklama işlemi 2 saniyelik ilerleme çıktısıyla paralel olarak kopyalama ve özetleme yapar, [`sdk status --stack`](../omnitron/cli.md#development-sdk) kabul edilmiş `local-sync` güncellemelerinin (`registrySdk`) zincirlerini doğrular ve [arka uç devirleri](../omnitron/backend-handoff.md#replace-the-backend) hem aday hem de geri alma yapıtlarının yanı sıra guardian `prepareBinding` kontrol noktalarını doğrular. |
| Lumen MCP araçlarını birleştirme ve güncel olmayan vurgulamaları/taramaları iptal etme | [`registerLumenMcp`](../lumen/overview.md#local-mcp-access), Lumen araçlarını ve kaynaklarını araç başına 128 öğe sınırı ve atomik çakışma geri almasıyla uygulama sahipliğindeki bir `McpServer` örneğine bağlar. [`highlightCode`](../lumen/authoring.md#programmatic-ast-and-ui) `{ signal }` kabul eder, `CodeBlock` geçersiz kılınan vurgulamaları durdurur ve stillendirilmemiş son kısımları daraltır, `DocumentCode` artımlı olarak yenilenir ve [`LiveEditService.getLiveReviewOverview`](../titan/modules/lumen.mdx#durable-live-editing) iptal edilen SQL taramalarını sayfa sınırlarında sonlandırır. |
| Titan önbellek, sağlık, veritabanı, zamanlayıcı ve olay garantilerini sıkılaştırma | [`HealthService`](../titan/modules/health.mdx#ttl-caching) nesil başına eşzamanlı önbellekli kontrolleri birleştirir ve terk edilmiş DB/Redis sürücü yoklamalarını izole eder. [`withTransactionRetry`](../titan/modules/database.mdx#transaction-context) iç içe/harici işlemleri sınırlar ve PostgreSQL sonlandırma yeniden denemelerini doğrudan `40001`/`40P01` hatalarıyla kısıtlar. [`titan-scheduler`](../titan/modules/scheduler.mdx#ischedulermoduleoptions) `context.preventRetry()`, `observerTimeout` ve `maxPendingObservers` ekler. [`MultiTierCache`](../titan/modules/cache.mdx#multi-tier-api--imultitiercachet-extends-icachet) `getL2TagStats()`, 50.000 etiket çiftinde yalnızca L1 taşma yazmaları, `IL2CacheAdapter.expiresAt`, mutlak zaman sınırlı serileştirilmiş geri yazma ve dekoratör koruması ekler. [`titan-events`](../titan/modules/events.mdx#acknowledged-delivery) `before` kesicilerinden sonra onaylanmış dinleyicilerin anlık görüntüsünü alır ve eşleşen `@omnitron-dev/eventemitter` sürümlerini doğrular. |
| Hassas tarayıcı okumalarını izole etme ve Netron aktarımlarını güçlendirme | [`useSensitiveQuery`](../frontend/netron/react.md#usesensitivequery) (ve `@omnitron-dev/prism/netron` içindeki `useNetronSensitiveQuery`) `pagehide`, gizli sekme veya isteğe bağlı pencere odak kaybında özel verileri eşzamanlı olarak temizler ve SSR dehidrasyonunun dışında tutulur. Varsayılan [`RetryManager`](../frontend/netron/errors.md#retry-classification) artık HTTP `429` için `idempotent: true` gerektirir, HTTP kimlik doğrulama yeniden denemesi `preRpc401` veya `idempotent: true` gerektirir, [`parseRetryAfterMs` / `retryDelayFloorMs`](../reference/protocol.md#omnitron-devnetron-protocol) `Retry-After` alt sınırlarını uygular ve [`@omnitron-dev/netron-browser/client/{backend,multi-backend}`](../frontend/netron/multi-backend.md#backend-pool-no-react) yalnızca yapılandırılan aktarımı tembel (lazy) yükler. |
| Prism rota paketlerini küçültme ve erişilebilirliği iyileştirme | Prism; sabit LTR [`@omnitron-dev/prism/core/ltr`](../frontend/prism/theme.md#fixed-ltr-provider), sunucudan bağımsız [`/update-monitor`](../frontend/prism/components.md#update-notices) ve [`/utils/format-crypto`](../frontend/prism/components.md#additional-exported-components), [`/components/markdown-view`](../frontend/prism/components.md#contentrenderer), [`/components/tiptap-renderer`](../frontend/prism/components.md#editor--tiptaprenderer), [`/components/editor/plain`](../frontend/prism/components.md#editor--tiptaprenderer) ve [`/components/emoji`](../frontend/prism/components.md#content) dahil dokuz hedeflenmiş alt yol ekler; [`ComparisonScale`](../frontend/prism/components.md#table) ve [`iconFocusRingProps`](../frontend/prism/theme.md#mixins) bileşenlerini ekler; ayrıca MapLibre, PMTiles ve `DateRangePicker` alanlarını isteğe bağlı olarak tembel yükler. |

## 0.4.42 sürümünde neler yayınlandı {#release-0-4-42}

- Lumen, paylaşılan bileşenler önbelleklerini başlatmadan önce sunucu tarafından işlenen stilleri uygular. Etkileşimli örnekler hâlâ isteğe bağlı olarak yüklenir.
- Netron React ve Prism, açık bir erişim kapsamı içinde eşzamanlı okumaları paylaşabilir. Titan kabul sayaçlarını raporlar ve yeniden deneme pencerelerini gözlemler.
- Yöneticiler CLI veya Console üzerinden metrikleri ve operasyonel günlükleri ayrı ayrı sıfırlayabilir. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Soğuk başlangıçtan sonra uygulamaları başlatmadan yerel bir ağ geçidi değişikliğini inceleyin. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 sürümünde neler yayınlandı {#release-0-4-41}

| Görev | Kontrol edilmesi gerekenler |
| --- | --- |
| Bağımsız bir veri sahibiyle eklemeli PostgreSQL geçişini prova etme | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) ve `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`); yazıcı koruması, aylık bölümleme kontrolleri ve kalıcı kurtarma makbuzlarıyla mevcut, aday ve uyumlu dönüş sürümlerini özel bir PostgreSQL veri sahibine (`OmnitronPreservedDataOwner`) karşı doğrular. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) aynı SDK'lı bir işleyici dönüşünü hazırlar ve `reviewRegistryCliRelease` geçmiş kayıt defteri geçiş programlarını doğrular. |
| Kesinleştirilmiş geçişler arasında çevrimiçi PostgreSQL işleri çalıştırma | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks), tek bir oturum danışma kilidini, ödünç alınan `MigrationSqlClient`, ödünç alınan Kysely `db` ve `advisoryLockKey` değerlerini paylaşan `afterMigration` ve `afterMigrationPrefix` geri çağrılarını ekler; `HardenedMigrationRunner.upTo(target)` kapsayıcı bir ön ek uygular. |
| Canlı belgeler ve yapılandırılmış inceleme iş akışları üzerinde iş birliği yapma | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx), `LumenService` servisini 14 geçiş (`lumen_001`–`lumen_014`) boyunca 38 RPC yöntemine genişletir: sürdürülebilir imleçlerle aralık düzenlemeleri, revizyon geçmişi ve geri yükleme, sabitlenmiş tartışmalar ve bahsetmeler, öneriler, koşullu inceleme rotaları/aşamaları/yeter sayıları/hatırlatıcıları/yükseltmeleri/yeniden dengelemeleri, inceleme genel bakış/analitik akışları, kişisel gelen kutusu okundu bilgileri ve çok örnekli Redis seçim eşitlemesi (`createRedisLiveEditBus`). [Prism araştırma çalışma alanları](../frontend/prism/research.md); `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, görsel TipTap denklemleri/tabloları ve `useKnowledgeNavigation` ekler. |
| DOM seçimlerini Markdown kaynağına eşleme ve matematiksel kanıt alternatiflerini izleme | `@omnitron-dev/lumen-ast`, tam UTF-16 kaynaktan metne projeksiyon için `projectTextRange` ekler ([İçerik oluşturma](../lumen/authoring.md#programmatic-ast-and-ui)) ve `@omnitron-dev/lumen`, `CorpusGraph` matematiksel yayınlarını ve çoklu kanıt desteği yeniden hesaplamasını ekler ([Lumen genel bakış](../lumen/overview.md#mathematical-publications)). |
| Erişim iptal edildiğinde güncel olmayan önbelleği temizleme | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries) nihai 401/403 yanıtlarında hem normal hem de sonsuz sorgu girdilerini ve `keepPreviousData` verisini temizler ve `setError` çağrısında bekleyen okumaları iptal eder; `@omnitron-dev/netron-browser/middleware` (ve `@omnitron-dev/prism/netron`) `isAuthError` ile birlikte `errorStatus` dışa aktarır. |
| [Console](../omnitron/console.md) üzerinde uyarıları, akışları, konteynerleri, izleri ve panoları ayıklama | Birleşik uyarı ve akış bildirimleri gelen kutusu (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` ve `ReviewDialog`), uyarı kurallarında iyimser revizyon korumaları (`expectedRevision`), konteyner eylemleri için `expectedContainerId` bağlaması, Günlüklerden İzlere gezinme, proje ve ardışık düzen araması, güncel olmayan hazırlık süresi dolumu ve klavyeyle pano düzenleme. |

## 0.4.40 sürümünde neler yayınlandı {#release-0-4-40}

| Görev | Kontrol edilmesi gerekenler |
| --- | --- |
| [Console](../omnitron/console.md#backups) içinde yedeklemeleri ve çalışma alanı kapsamını inceleme | Kenar çubuğu ve komut paleti, denetleyici ve proje görevlerini beş bölümde gruplar. Yeni **Yedeklemeler** sayfası (`/backups`) kapsamı, aranabilir arşiv kayıtlarını ve işlem makbuzlarını gösterir. Bir düğümün SSH hedefini düzenlemek önceki kimlik bilgilerini temizler ve açık seçim gerektirir. |
| Yerel bir ağ geçidi Lua modülünü yeniden yükleme | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway), iki Git commit'i arasındaki bir `lua/*.lua` değişikliğini canlı bağlanmış dosyalara karşı inceler ve konteyneri korurken yedek OpenResty çalışanlarını doğrular. |
| Reddedilen doğrudan ağ geçidi yüklemesini kurtarma | Alıcı, gelen arşivleri kayıtlı hizmet hesabı (`0600`) olarak yazar ve yayınlamadan önce dosya kimliğini doğrular. [Ağ geçidi hazırlama](../omnitron/releases.md#prepare-gateway), reddedilme sonrasında incelenmiş tek bir yalnızca statik yeniden denemeyi destekler. |
| Kesintiye uğramış bir arka uç devrini sürdürme | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation) kesintiye uğramış bir etkinleştirmeyi salt okunur olarak inceler. Yönetilen macOS kullanıcı kurulumları, yüklenmemiş denetimi doğrular ve geri yüklenen bir kaynak çıktıktan sonra [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) komutunu destekler. |
| [Titan](../titan/application/shutdown.md#appstop-options) içinde düzgün kapanmayı sınırlama | Doğrudan `app.stop({ timeout })` çağrısı; boşaltma, kancalar, kapatma görevleri, imha, Netron durdurma ve temizleme işleyicileri genelinde tek bir monotonik zaman sınırı paylaşır. |
| Kullanıcı arayüzünde odak ve kaydırmayı öngörülebilir tutma | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour), masaüstü görünümü devraldığında çekmecesini kapatır ve odak tuzağı ile kaydırma kilidini serbest bırakır. [Bilgi grafiği](../frontend/prism/components.md#knowledgegraph), genişletilmiş iletişim kutusunu başlığından etiketler ve odağı Genişlet düğmesine geri döndürür. [Lumen sekmeleri](../lumen/architecture.md#static-html-and-selective-react-activation), hidrasyon sırasında odaklanılan panelleri etkin tutar ve işaretçi basılıyken panel daraltmayı erteler. |

## 0.4.39 sürümünde neler geldi {#release-0-4-39}

| Görev | Kontrol edilmesi gerekenler |
| --- | --- |
| Bir [Titan olay toplu işini](../titan/modules/events.mdx#transactions) commit etme | Commit işlemi artık her bir onay (acknowledgement) için bekler ve hata durumunda durur. Her toplu işi yalnızca bir kez kullanın ve önceki etkileri uzlaştırın. |
| Kaydedilmemiş çalışmaları açık tutma | [Prism güncelleme bildirimleri](../frontend/prism/components.md#update-notices), yeni bir derlemeyi (build) başarısız bir kaynak yüklemesinden ayırır. [Console](../omnitron/console.md#publishing-console-updates), düzenleyicileri (editors) koruyarak yeniden yükleme seçeneği sunar. |
| Yeniden başlatmayı tanılama | Hazırlık (readiness) durumunu okurken [başlatma neslini (launch generation)](../omnitron/console.md#which-launch) kullanın. Günlük (log) geçmişi yeniden başlatmalar boyunca devam edebilir. Erişim reddi etkilenen anlık görüntüleri temizler. |
| İlk boyamayı (first paint) iyileştirme | [Lumen yerleşimleri](../lumen/this-site.md#client-asset-url) parmak izli (fingerprinted) bir yazı tipini önceden yükleyebilir ve aynı CSS URL'lerini paylaşabilir. Prism, etkinleştirme öncesinde kenar çubuğunda etkin sayfayı konumlandırır. |
| Daha yeni bir dalı (branch) inceleme | Tek bir güncelleme için [her iki kaynak revizyonunu sabitleyin](../omnitron/releases.md#published-source). Kayıtlı çalışma kopyası (checkout) yerinde kalır. |
| Önceki altyapı kanıtlarını doğrulama | [Bağlama (mount) kontrolleri](../omnitron/backend-handoff.md#historical-mounts), aynı Docker gözlemini kullanarak eksiksiz bir geçmiş alındısını doğrulayabilir. Yerel (native) teslimat hem arşiv doğrulama hem de çıkarma işlemlerini bütçeler. |

## 0.4.38 sürümünde neler geldi {#release-0-4-38}

| Görev | Değişiklik |
| --- | --- |
| Paketleri yükleme | İş istasyonları ve CI, [oturum açmadan paket indirebilir](../getting-started/package-registry.md). Yayınlama işlemi için hâlâ yönetilen yayıncı (managed publisher) gereklidir. |
| Yerel olay teslimatını onaylama | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery), üreticinin bir giden kutusu (outbox) öğesini teslim edildi olarak işaretlemeden önce doğrudan dinleyicileri beklemesini sağlar. Tüketicilerin yine de yinelenen olayları ele alması gerekir. |
| Ağ geçidini (gateway) güncelleme | İncelenmiş bir [ağ geçidi değişikliği](../omnitron/releases.md#prepare-gateway), uyumlu ana bilgisayarlarda mevcut bir OpenResty Lua modülünü hazırlayabilir (stage). İnceleme çalışan worker'ları, her iki ağacı ve dönüş sürümünü kapsar. |
| Başarısız bir başlatmayı değerlendirme | Korunan dağıtım yolu güncel HTTP yoklama (probe) sonuçlarını kontrol eder. Önbelleğe alınmış aynı hatanın birden çok kez görülmesi geri alma (rollback) yetkisi veremez. |
| Yayını kurtarma | Yalnızca GitHub sürümü eksikse, onarmadan önce [orijinal sürüm çalışma alanını doğrulayın](./contributing.md#browser-approval-for-a-package-batch). |

## Göreve göre son değişiklikler {#recent-changes}

- **0.4.37**, Xec yığın (stack) güncellemeleri için altyapı korumayı varsayılan hâle getirdi. Mevcut doğrudan ağ geçitleri, geçiş yapmadan önce yeni statik varlıkları hazırlayabilir (stage). Önce [sürüm kabulünü (release admission)](../omnitron/releases.md) kontrol edin.
- **0.4.35–0.4.36**, uygulamalar çalışmaya devam ederken incelenmiş bir kayıt defteri (registry) SDK geçişi ve geri alma anlık görüntüsü hazırlığı ekledi.
- **0.4.32**, Lumen'de klavye ile erişilebilir kaynak kopyalama özelliği ekledi. Netron React, bağlı (mounted) görünümler için sorgu kaldırma ve önbellek temizleme ekledi.

## 0.4.17 sürümünde neler geldi {#release-0-4-17}

| Alan | Sizin için neler değişiyor |
| --- | --- |
| Erişim kurtarma | Bir kurulum sahibi bir geçiş anahtarı (passkey) kaydedebilir ve tek kullanımlık kodları çevrimdışı saklayabilir. Eşleştirilmiş bir uygulama daha sonra sahibinin parolasını değiştirebilir ve önceki oturumları iptal edebilir. [Kurulum sahibi kurtarma](../omnitron/auth-rbac.md#installation-owner-recovery) |
| Proje SDK'sı | Bir sürüm, uygulama ile birlikte commit edilmiş SDK arşivlerini gerektirebilir. Yerel geliştirmeden sonra bu dağıtımı `omnitron sdk vendored` ile geri yükleyin ve kurulu dosyaları `omnitron sdk status` ile doğrulayın. [SDK seçimi](../omnitron/releases.md) |
| Nesne depolama | S3 kopyaları Unicode, boşluk ve düz yüzde kaçış karakterleri (percent escapes) içeren anahtarları korur. [Depolama işlemleri](../titan/modules/storage.md#operations) |

## 0.4.16 sürümünde neler geldi {#release-0-4-16}

| Alan | Sizin için neler değişiyor |
| --- | --- |
| Uzak dağıtımlar | Bağlantı kesildiğinde denetleyici (controller), yeniden denemek için alıcı düğümün (node) başlatma sonucunu ve kontrol edilen dosyalarını kullanabilir. Kısmi bir başlatma, hâlihazırda çevrimiçi olan uygulamaları raporlar. [Dağıtım kurtarma](../omnitron/releases.md) |
| Belgelendirme | Lumen; HTML, Markdown ve PDF genelinde tablo başlıklarını ve sütun hizalamasını korur. Kod yorumları her iki temada da okunaklı kalır. Gezinme izleri (breadcrumbs), ilk oluşturulan sayfadan itibaren etkin temayı izler. [Lumen](../lumen/architecture.md) |
| React uygulamaları | Prism, bir sağlayıcı (provider) listesi yeniden oluşturulduğunda alt bileşen durumunu (child state) korur. Netron, varsayılan bellek oturumlarını istemci başına izole eder ve React istemcisi ile kimlik doğrulama sağlayıcısında açık tarayıcı depolamasını dikkate alır. [React için Netron](../frontend/netron/multi-backend.md) |
| Bildirimler | Başlatma sırasında Rotif'i kapatmak bekleyen yayıncıları serbest bırakır. Çok süreçli (multi-process) abonelikler tam kanal desenlerini korur. [Titan bildirimleri](../titan/modules/notifications.mdx) |

## 0.4.15 sürümünde neler geldi {#release-0-4-15}

| Şunu yapmak istiyorsanız… | Buradan başlayın |
| --- | --- |
| Tek bir projede birden fazla ajanla çalışmak | Bir oda oluşturun, bir lider seçin ve yerel bağdaştırıcıları (adapters) bağlayın. Üyeler not paylaşabilir ve görev alabilir. [Agent Studio](../omnitron/studio.md#team-room) |
| Bir işlemi otomatikleştirmek | Bir akış çizin, örnek bir olayı önizleyin ve etkinleştirmeden önce bir sonraki revizyonunu inceleyin. Kayıtlı başka bir denetleyici, kendi incelemesi için etkin olmayan bir taslak alabilir. [Olay akışları](../omnitron/flows.md) |
| Bir düğümün neden depolama uyarısı verdiğini öğrenmek | Raporlayan Linux düğümünün RAID ve NVMe gözlemlerini Console'da inceleyin. [Ana bilgisayar depolama sağlığı](../omnitron/diagnostics.md#host-storage-health) |
| Bir belgelendirme sitesi oluşturmak | Lumen, paralel işleme (rendering) sırasında sayfalar arasında kontrolü devreder (yield) ve oluşturucusunu (renderer) yüklemeden yayınlanmış bir nesli sunabilir. [Büyük bir derlemi işleme](../lumen/architecture.md#rendering-a-large-corpus) |

Sürüm ayrıca denetleyici güncellemelerini, sürüm saklamayı (release retention), Netron React'i ve Prism'i de kapsar. Tam liste ve önceki sürümler için [depo değişiklik günlüğünü](https://github.com/omnitron-dev/omni/blob/v0.4.43/CHANGELOG.md) okuyun.

## Bir kurulumu kaynağıyla eşleştirme {#versioning-policy}

1. Kurulu paketi `npm ls @omnitron-dev/titan` ile kontrol edin veya uygulamanızın kullandığı paketi yazın.
2. Eşleşen Git etiketini (tag) açın. Bildirimleri (manifests), desteklenen çalışma zamanlarını ve eş bağımlılık (peer dependency) aralıklarını beyan eder.
3. **main** olarak açıklanan değişiklikler için, bunlara bağımlı olmadan önce belirtilen commit'i kontrol edin. **Design proposal** (Tasarım önerisi), henüz uygulanacak işi bulunan bir belirtimi tanımlar.

### Paket sürümleri nasıl hizalanır {#per-package-versioning}

Xec sürüm iş akışı, bir sürüm hazırlarken yazılmış **Unreleased** notlarını sürümlenmiş bölüme yükseltir. Depo, yayınlanan set için tek bir sürüm numarası kullanır. Xec ve Kysera gibi bağımsız projelerin kendi sürüm geçmişleri vardır. [Sürüm süreci](./contributing.md#release-process)

### 1.0 öncesi uyumluluk {#pre-10-exception}

1.0 öncesi bir ikincil (minor) sürüm genel sözleşmeleri değiştirebilir. Bağımsız olarak dağıtılan hizmetleri yükseltirken istemcinizi ve sunucunuzu birlikte kontrol edin.

## Yükseltme planlama {#upgrade-guides}

Aradaki değişiklik günlüğü girdilerini okuyun, bağımlılık grafiğinizi sabitleyin ve projenizin kullandığı yolları deneyin. Bir çalışma zamanı güncellemesi ayrıca uyumlu bir uygulama derlemesi ve test edilmiş bir kurtarma yolu gerektirir. [Uyumluluk](../reference/compatibility.md) · [Çalışma zamanı güncellemeleri](../omnitron/cli.md#local-runtime-updates)

### Geriye dönük uyumsuz değişiklikleri belirleme {#breaking-change-communication}

Uygulamanızın kullandığı yollar için iki etiketli değişiklik günlüğünü, genel bildirimleri ve geçiş notlarını karşılaştırın. [Geçiş kılavuzları](../titan/migrations/index.md) belirli geçişleri açıklar ve önerilen tasarımları belirtir.

### Desteği kontrol etme {#support-windows}

Çalışma zamanı gereksinimleri için [Uyumluluk](../reference/compatibility.md) sayfasına başvurun. [Güvenlik politikası](./security.md#supported-versions), güvenlik açığı bildirimleri için desteklenen sürüm hatlarını belirtir.

## Sürümleri takip etme {#subscribe-to-releases}

### Yayınlanma tarihleri {#release-cadence}

Bir sürümün tarihini belirlemek için Git etiketini kullanın. [Paket kayıt defteri](../getting-started/package-registry.md), taşınan arşivler için içe aktarma zamanını kaydeder. Sürümleri karşılaştırırken tam paket sürümünü ve bütünlüğünü (integrity) kontrol edin.

GitHub, [sürüm arşivini](https://github.com/omnitron-dev/omni/releases) ve [Atom akışını](https://github.com/omnitron-dev/omni/releases.atom) sağlar. Bir paketi bağımsız olarak kontrol etmek için `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` komutunu çalıştırın.

### İlgili başvurular {#see-also}

[Paket dizininde](../reference/packages.md) rolüne göre bir paket bulun veya [API dizininde](../reference/api-index.mdx) genel bir sembolü inceleyin.
