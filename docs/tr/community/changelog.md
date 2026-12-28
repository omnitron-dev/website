---
sidebar_position: 3
id: "tr/community/changelog"
slug: "/tr/docs/community/changelog"
title: "Sürüm notları"
description: "Omnitron'da neler yayınlandı, ilgili kaynak kod nerede bulunur ve yükseltme nasıl planlanır."
locale: "tr"
canonicalId: "community/changelog"
canonicalSha256: "2f44954f8293062d"
---

# Sürüm notları {#release-notes}

[API dizini](../reference/api-index.mdx), [Omnitron 0.4.42](https://github.com/omnitron-dev/omni/tree/v0.4.42)
sürümündeki 35 paketi kapsar.
Bu sayfa kurulumu, uygulama kodunu ve operasyonları etkileyen değişiklikleri öne çıkarır.
Tüm sürümler için [tam değişiklik günlüğüne](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md) bakın.

## 0.4.42 sürümünde neler yayınlandı {#where-to-find-release-notes}

- Lumen, paylaşılan bileşenler önbelleklerini başlatmadan önce sunucudan gelen stilleri uygular. Etkileşimli örnekler gerektiğinde yüklenir.
- Netron React ve Prism, açıkça tanımlanmış bir erişim kapsamında eşzamanlı okumaları birleştirebilir. Titan, istek kabul sayaçları sunar ve yeniden deneme sürelerine uyar.
- Yöneticiler metrikleri ve işlem günlüklerini CLI veya Console üzerinden ayrı ayrı temizleyebilir. [`omnitron telemetry reset`](../omnitron/cli.md#telemetry-reset)
- Soğuk başlatmadan sonra uygulamaları çalıştırmadan yerel ağ geçidindeki değişiklikleri inceleyin. [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway)

## 0.4.41 sürümünde neler yayınlandı {#release-0-4-41}

| Görev | Kontrol edilecekler |
| --- | --- |
| Bağımsız bir veri sahibiyle eklemeli PostgreSQL migrasyonunu prova edin | [`xec migrate-release`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) ve `OmnitronProject` (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), mevcut, aday ve uyumlu dönüş sürümlerini özel bir PostgreSQL veri sahibine (`OmnitronPreservedDataOwner`) karşı yazıcı çitleme (writer fencing), aylık bölümleme kontrolleri ve kalıcı kurtarma makbuzlarıyla doğrular. [`xec recovery-handlers`](../omnitron/migrations.md#reviewed-additive-postgres-migrations) aynı SDK üzerinden bir işleyici dönüşünü hazırlar ve `reviewRegistryCliRelease` geçmiş kayıt defteri migrasyon programlarını doğrular. |
| Onaylanmış migrasyonlar arasında çevrimiçi PostgreSQL işleri çalıştırın | [`runMigrationCli`](../titan/modules/database.mdx#online-migration-hooks), tek bir oturum danışma kilidini (session advisory lock), ödünç alınan `MigrationSqlClient`, ödünç alınan Kysely `db` ve `advisoryLockKey` değerlerini paylaşan `afterMigration` ve `afterMigrationPrefix` geri çağrılarını ekler; `HardenedMigrationRunner.upTo(target)` kapsayıcı bir önek uygular. |
| Canlı belgeler ve yapılandırılmış inceleme iş akışları üzerinde iş birliği yapın | [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx), `LumenService` servisini 14 migrasyon (`lumen_001`–`lumen_014`) boyunca 38 RPC metoduna genişletir: devam ettirilebilir imleçlerle aralık düzenlemeleri, revizyon geçmişi ve geri yükleme, sabitlenmiş tartışmalar ve bahsetmeler, öneriler, koşullu inceleme rotaları/aşamaları/yeter sayıları/hatırlatıcıları/yükseltmeleri/yeniden dengelemeleri, inceleme genel bakış/analitik akışları, kişisel gelen kutusu okundu bilgileri ve çoklu örnek Redis seçim senkronizasyonu (`createRedisLiveEditBus`). [Prism araştırma çalışma alanları](../frontend/prism/research.md) `CollaborativeResearchEditor`, `ResearchArticle`, `ResearchComparison`, `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox`, görsel TipTap denklemleri/tabloları ve `useKnowledgeNavigation` özelliklerini ekler. |
| DOM seçimlerini Markdown kaynağına eşleyin ve matematiksel ispat alternatiflerini izleyin | `@omnitron-dev/lumen-ast`, tam UTF-16 kaynaktan metne projeksiyon için `projectTextRange` işlevini ekler ([İçerik oluşturma](../lumen/authoring.md#programmatic-ast-and-ui)); `@omnitron-dev/lumen` ise `CorpusGraph` matematiksel yayınlarını ve çoklu ispat desteği yeniden hesaplamasını ekler ([Lumen genel bakış](../lumen/overview.md#mathematical-publications)). |
| Erişim iptal edildiğinde bayat önbelleği temizleyin | [`@omnitron-dev/netron-react`](../frontend/netron/caching.md#account-and-permission-boundaries), nihai 401/403 yanıtlarında hem normal hem de sonsuz sorgu girdilerini ve `keepPreviousData` verisini temizler ve `setError` çağrısında bekleyen okumaları iptal eder; `@omnitron-dev/netron-browser/middleware` (ve `@omnitron-dev/prism/netron`) `isAuthError` ile birlikte `errorStatus` dışa aktarımını sağlar. |
| [Console](../omnitron/console.md) içinde uyarıları, akışları, konteynerleri, izleri ve panoları yönetin | Birleşik uyarı ve akış bildirimleri gelen kutusu (`OmnitronAlerts.markNotificationsRead`, `OmnitronFlows.markNotificationsRead`, `daemon.inbox_changed`, Prism `NotificationCenter` ve `ReviewDialog`), uyarı kurallarında iyimser revizyon korumaları (`expectedRevision`), konteyner eylemleri için `expectedContainerId` bağlaması, Günlüklerden İzlere (Logs-to-Traces) gezinme, proje ve ardışık düzen araması, bayat hazırlık süresi dolumu ve klavyeyle pano düzenleme. |

## 0.4.40 sürümünde neler yayınlandı {#release-0-4-40}

| Görev | Kontrol edilecekler |
| --- | --- |
| [Console](../omnitron/console.md#backups) içinde yedekleri ve çalışma alanı kapsamını inceleyin | Kenar çubuğu ve komut paleti, denetleyici ve proje görevlerini beş bölümde gruplar. Yeni **Yedekler** sayfası (`/backups`) kapsamı, aranabilir arşiv kayıtlarını ve işlem makbuzlarını gösterir. Bir düğümün SSH hedefini düzenlemek önceki kimlik bilgilerini temizler ve açık seçim gerektirir. |
| Yerel bir ağ geçidi Lua modülünü yeniden yükleyin | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway), iki Git commit'i arasındaki tek bir `lua/*.lua` değişikliğini canlı bağlanmış dosyalara karşı inceler ve konteyneri korurken yeni OpenResty worker'larını doğrular. |
| Reddedilen bir doğrudan ağ geçidi yüklemesini kurtarın | Alıcı, gelen arşivleri kayıtlı hizmet hesabı (`0600`) olarak yazar ve yayınlamadan önce dosya kimliğini doğrular. [Ağ geçidi hazırlama](../omnitron/releases.md#prepare-gateway), reddedilme sonrasında incelenmiş tek bir yalnızca statik yeniden denemeyi destekler. |
| Kesintiye uğramış bir arka uç devrini sürdürün | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation), kesintiye uğramış bir etkinleştirmeyi salt okunur olarak inceler. Yönetilen macOS kullanıcı kurulumları, kaldırılmış gözetimi doğrular ve geri yüklenen bir kaynak çıktıktan sonra [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) komutunu destekler. |
| [Titan](../titan/application/shutdown.md#appstop-options) içinde zarif kapanmayı sınırlandırın | Doğrudan `app.stop({ timeout })` çağrısı; boşaltma, kancalar, kapanma görevleri, kaynak serbest bırakma, Netron durdurma ve temizlik işleyicileri arasında tek bir monotonik son teslim süresi paylaşır. |
| Kullanıcı arayüzünde odak ve kaydırmayı öngörülebilir tutun | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour), masaüstü görünüm devraldığında çekmecesini kapatır, odak tuzağını ve kaydırma kilidini serbest bırakır. [Bilgi grafiği](../frontend/prism/components.md#knowledgegraph), genişletilmiş iletişim kutusunu başlığından etiketler ve odağı Genişlet düğmesine geri döndürür. [Lumen sekmeleri](../lumen/architecture.md#static-html-and-selective-react-activation), hidrasyon sırasında odaklanılmış panelleri etkin tutar ve işaretçi basılıyken panel daraltmayı erteler. |

## 0.4.39 sürümünde neler yayınlandı {#release-0-4-39}

| Görev | Kontrol edilecekler |
| --- | --- |
| Bir [Titan olay toplu işini](../titan/modules/events.mdx#transactions) onaylayın | Onaylama işlemi artık her onayı bekler ve hata durumunda durur. Her toplu işi bir kez kullanın ve önceki etkileri uzlaştırın. |
| Kaydedilmemiş çalışmayı açık tutun | [Prism güncelleme bildirimleri](../frontend/prism/components.md#update-notices), yeni bir derlemeyi başarısız bir kaynak yüklemesinden ayırır. [Console](../omnitron/console.md#publishing-console-updates), düzenleyicileri korurken yeniden yükleme seçeneği sunar. |
| Yeniden başlatmayı teşhis edin | Hazırlık durumunu okurken [başlatma neslini](../omnitron/console.md#which-launch) kullanın. Günlük geçmişi yeniden başlatmaları kapsayabilir. Erişim reddi etkilenen anlık görüntüleri temizler. |
| İlk boyamayı iyileştirin | [Lumen düzenleri](../lumen/this-site.md#client-asset-url), parmak izli bir yazı tipini önceden yükleyebilir ve özdeş CSS URL'lerini paylaşabilir. Prism, etkinleştirmeden önce etkin sayfayı kenar çubuğunda konumlandırır. |
| Daha yeni bir dalı inceleyin | Tek bir güncelleme için [her iki kaynak revizyonunu da sabitleyin](../omnitron/releases.md#published-source). Kayıtlı çalışma kopyası yerinde kalır. |
| Önceki altyapı kanıtlarını doğrulayın | [Bağlama kontrolleri](../omnitron/backend-handoff.md#historical-mounts), aynı Docker gözlemini kullanarak eksiksiz bir geçmiş makbuzu doğrulayabilir. Yerel teslimat, hem arşiv doğrulamasına hem de çıkarmaya bütçe ayırır. |

## 0.4.38 sürümünde neler yayınlandı {#release-0-4-38}

| Görev | Değişiklik |
| --- | --- |
| Paketleri yükleyin | İş istasyonları ve CI [oturum açmadan paket indirebilir](../getting-started/package-registry.md). Yayınlama için hâlâ yönetilen yayıncı gerekir. |
| Yerel olay teslimini onaylayın | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery), üreticinin bir giden kutusu öğesini teslim edildi olarak işaretlemeden önce anlık dinleyicileri beklemesini sağlar. Tüketicilerin yine de yinelenen olayları işlemesi gerekir. |
| Bir ağ geçidini güncelleyin | İncelenmiş bir [ağ geçidi değişikliği](../omnitron/releases.md#prepare-gateway), uyumlu ana makinelerde mevcut bir OpenResty Lua modülünü hazırlayabilir. İnceleme çalışan worker'ları, her iki ağacı ve dönüş sürümünü kapsar. |
| Başarısız bir başlatmayı değerlendirin | Korunan dağıtım yolu taze HTTP yoklama sonuçlarını kontrol eder. Aynı önbelleğe alınmış hatayı birkaç kez görmek geri almayı yetkilendiremez. |
| Yayınlamayı kurtarın | Yalnızca GitHub sürümü eksikse, onarmadan önce [orijinal sürüm çalışma alanını doğrulayın](./contributing.md#browser-approval-for-a-package-batch). |

## Göreve göre son değişiklikler {#recent-changes}

- **0.4.37**, Xec yığın güncellemeleri için altyapı korumayı varsayılan
  hale getirdi. Mevcut doğrudan ağ geçitleri geçiş yapmadan önce yeni statik
  varlıkları hazırlayabilir. Önce [sürüm kabulünü](../omnitron/releases.md) kontrol edin.
- **0.4.35–0.4.36**, uygulamalar çalışmaya devam ederken incelenmiş bir kayıt
  defteri SDK geçişi ve bir geri alma anlık görüntüsü hazırlığı ekledi.
- **0.4.32**, Lumen'de klavyeyle erişilebilir kaynak kopyalamayı ekledi. Netron
  React, bağlı görünümler için sorgu kaldırma ve önbellek temizleme ekledi.

## 0.4.17 sürümünde neler yayınlandı {#release-0-4-17}

| Alan | Sizin için neler değişti |
| --- | --- |
| Erişim kurtarma | Bir kurulum sahibi bir geçiş anahtarı (passkey) kaydedebilir ve tek kullanımlık kodları çevrimdışı saklayabilir. Eşleştirilmiş bir uygulama daha sonra sahibinin parolasını değiştirebilir ve önceki oturumları iptal edebilir. [Sahip kurtarma](../omnitron/auth-rbac.md#installation-owner-recovery) |
| Proje SDK'sı | Bir sürüm, uygulamayla birlikte işlenmiş SDK arşivleri gerektirebilir. Yerel geliştirmeden sonra bu dağıtımı `omnitron sdk vendored` ile geri yükleyin ve kurulu dosyaları `omnitron sdk status` ile doğrulayın. [SDK seçimi](../omnitron/releases.md) |
| Nesne depolama | S3 kopyaları Unicode, boşluk ve düz yüzde kaçışları içeren anahtarları korur. [Depolama işlemleri](../titan/modules/storage.md#operations) |

## 0.4.16 sürümünde neler yayınlandı {#release-0-4-16}

| Alan | Sizin için neler değişti |
| --- | --- |
| Uzak dağıtımlar | Bir bağlantı koptuğunda denetleyici, yeniden denemek için alıcı düğümün başlangıç sonucunu ve kontrol edilen dosyaları kullanabilir. Kısmi bir başlatma, halihazırda çevrimiçi olan uygulamaları raporlar. [Dağıtım kurtarma](../omnitron/releases.md) |
| Dokümantasyon | Lumen; HTML, Markdown ve PDF genelinde tablo başlıklarını ve sütun hizalamasını korur. Kod yorumları her iki temada da okunabilir kalır. İçerik haritaları ilk işlenen sayfadan itibaren etkin temayı izler. [Lumen](../lumen/architecture.md) |
| React uygulamaları | Prism, bir sağlayıcı listesi yeniden oluşturulduğunda alt bileşen durumunu korur. Netron, varsayılan bellek oturumlarını istemci başına izole eder ve React istemcisi ile kimlik doğrulama sağlayıcısında açıkça belirtilen tarayıcı depolamasını dikkate alır. [React için Netron](../frontend/netron/multi-backend.md) |
| Bildirimler | Başlangıç sırasında Rotif'i kapatmak bekleyen yayıncıları serbest bırakır. Çoklu işlem abonelikleri tam kanal desenlerini korur. [Titan bildirimleri](../titan/modules/notifications.mdx) |

## 0.4.15 sürümünde neler yayınlandı {#release-0-4-15}

| Şunu yapmak istiyorsanız… | Buradan başlayın |
| --- | --- |
| Tek bir projede birden fazla ajanla çalışmak | Bir oda oluşturun, bir lider seçin ve yerel bağdaştırıcıları bağlayın. Üyeler not paylaşabilir ve görev üstlenebilir. [Agent Studio](../omnitron/studio.md#team-room) |
| Bir işlemi otomatikleştirmek | Bir akış çizin, örnek bir olayı önizleyin ve etkinleştirmeden önce bir sonraki revizyonunu inceleyin. Kayıtlı başka bir denetleyici, kendi incelemesi için etkin olmayan bir taslak alabilir. [Olay akışları](../omnitron/flows.md) |
| Bir düğümün neden depolama uyarısı verdiğini öğrenmek | Raporlayan Linux düğümünün RAID ve NVMe gözlemlerini Console'da inceleyin. [Ana makine depolama sağlığı](../omnitron/diagnostics.md#host-storage-health) |
| Bir dokümantasyon sitesi oluşturmak | Lumen, paralel işleme sırasında sayfalar arasında işlemci zamanı bırakır ve işleyicisini yüklemeden yayınlanmış bir nesli sunabilir. [Büyük bir derlemi işleme](../lumen/architecture.md#rendering-a-large-corpus) |

Bu sürüm ayrıca denetleyici güncellemelerini, sürüm saklamayı, Netron React ve Prism'i de kapsar. Tam liste ve önceki sürümler için [depo değişiklik günlüğünü](https://github.com/omnitron-dev/omni/blob/v0.4.42/CHANGELOG.md) okuyun.

## Bir kurulumu kaynağıyla eşleştirme {#versioning-policy}

1. Kurulu paketi `npm ls @omnitron-dev/titan` komutuyla kontrol edin veya uygulamanızın kullandığı paketi yazın.
2. Eşleşen Git etiketini (tag) açın. Manifest dosyaları desteklenen çalışma zamanlarını ve eş bağımlılık (peer dependency) aralıklarını belirtir.
3. **main** olarak tanımlanan değişiklikler için, bunlara bağımlı olmadan önce adı geçen commit'i kontrol edin. **Tasarım önerisi** (Design proposal), henüz uygulanacak işleri bulunan bir spesifikasyonu tanımlar.

### Paket sürümlerinin hizalanması {#per-package-versioning}

Xec sürüm iş akışı, bir sürüm hazırlarken yazılmış **Unreleased** notlarını sürüm numaralı bölüme taşır. Depo, yayımlanan paket kümesi için tek bir sürüm numarası kullanır. Xec ve Kysera gibi bağımsız projelerin kendi sürüm geçmişleri vardır. [Sürüm süreci](./contributing.md#release-process)

### 1.0 öncesi uyumluluk {#pre-10-exception}

1.0 öncesi bir minor (ikincil) sürüm, genel sözleşmeleri (public contracts) değiştirebilir. Bağımsız olarak dağıtılan servisleri yükseltirken istemci ve sunucuyu birlikte kontrol edin.

## Yükseltme planlama {#upgrade-guides}

Aradaki sürüm notu kayıtlarını okuyun, bağımlılık grafiğinizi sabitleyin (pin) ve projenizin kullandığı kod yollarını test edin. Bir çalışma zamanı güncellemesi ayrıca uyumlu bir uygulama derlemesi ve test edilmiş bir kurtarma yolu gerektirir. [Uyumluluk](../reference/compatibility.md) · [Çalışma zamanı güncellemeleri](../omnitron/cli.md#local-runtime-updates)

### Geriye dönük uyumsuz değişiklikleri belirleme {#breaking-change-communication}

Uygulamanızın kullandığı yollar için etiketlenmiş iki sürüm notunu, genel bildirimleri (public declarations) ve geçiş notlarını karşılaştırın. [Geçiş kılavuzları](../titan/migrations/index.md) belirli geçişleri açıklar ve önerilen tasarımları belirtir.

### Desteği kontrol etme {#support-windows}

Çalışma zamanı gereksinimleri için [Uyumluluk](../reference/compatibility.md) belgesine başvurun. [Güvenlik politikası](./security.md#supported-versions), güvenlik açığı bildirimleri için desteklenen sürüm hatlarını belirtir.

## Sürümleri takip etme {#subscribe-to-releases}

### Yayın tarihleri {#release-cadence}

Bir sürümün tarihini belirlemek için Git etiketini (tag) kullanın. [Paket kayıt defteri](../getting-started/package-registry.md), taşınan arşivler için içe aktarma zamanını kaydeder. Sürümleri karşılaştırırken tam paket sürümünü ve bütünlüğünü (integrity) kontrol edin.

GitHub, [sürüm arşivini](https://github.com/omnitron-dev/omni/releases) ve [Atom akışını](https://github.com/omnitron-dev/omni/releases.atom) sağlar. Bir paketi bağımsız olarak kontrol etmek için `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` komutunu çalıştırın.

### İlgili referanslar {#see-also}

[Paket dizininde](../reference/packages.md) bir paketi rolüne göre bulun veya [API dizininde](../reference/api-index.mdx) genel bir sembolü inceleyin.
