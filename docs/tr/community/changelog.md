---
sidebar_position: 3
id: "tr/community/changelog"
slug: "/tr/docs/community/changelog"
title: "Sürüm notları"
description: "Omnitron'da neler yayınlandı, ilgili kaynak kod nerede bulunur ve yükseltme nasıl planlanır."
locale: "tr"
canonicalId: "community/changelog"
canonicalSha256: "75ff28cdcdad8bd1"
---

# Sürüm notları {#release-notes}

[API dizini](../reference/api-index.mdx),
[Omnitron 0.4.39](https://github.com/omnitron-dev/omni/tree/v0.4.39) içindeki 35 paketi kapsar.
Bu sayfada kurulumu, uygulama kodunu ve operasyonları etkileyen değişiklikler öne çıkarılmaktadır.
Tüm sürümler için [tam değişiklik günlüğüne](https://github.com/omnitron-dev/omni/blob/v0.4.39/CHANGELOG.md) bakın.

## 0.4.39 sürümünde neler yayınlandı {#where-to-find-release-notes}

| Görev | Kontrol edilmesi gerekenler |
| --- | --- |
| [Titan olay toplu işlemini](../titan/modules/events.mdx#transactions) kesinleştirme | Kesinleştirme (commit) artık her onayı bekler ve hata durumunda durur. Her toplu işlemi yalnızca bir kez kullanın ve önceki etkileri uzlaştırın. |
| Kaydedilmemiş çalışmaları açık tutma | [Prism güncelleme bildirimleri](../frontend/prism/components.md#update-notices), yeni bir derlemeyi (build) başarısız kaynak yüklemesinden ayırır. [Console](../omnitron/console.md#publishing-console-updates), düzenleyicileri koruyarak yeniden yükleme seçeneği sunar. |
| Yeniden başlatmayı tanılama | Hazırlık (readiness) durumunu okurken [başlatma neslini (launch generation)](../omnitron/console.md#which-launch) kullanın. Günlük geçmişi yeniden başlatmalar arasında korunabilir. Erişim reddi etkilenen anlık görüntüleri (snapshot) temizler. |
| İlk boyamayı (first paint) iyileştirme | [Lumen düzenleri](../lumen/this-site.md#client-asset-url) parmak izli (fingerprinted) bir yazı tipini önceden yükleyebilir ve özdeş CSS URL'lerini paylaşabilir. Prism, etkinleştirme öncesinde etkin sayfayı kenar çubuğunda konumlandırır. |
| Daha yeni bir dalı (branch) gözden geçirme | Tek bir güncelleme için [her iki kaynak revizyonunu sabitleyin](../omnitron/releases.md#published-source). Kayıtlı çalışma kopyası (checkout) yerinde kalır. |
| Önceki altyapı kanıtlarını doğrulama | [Bağlama (mount) kontrolleri](../omnitron/backend-handoff.md#historical-mounts), aynı Docker gözlemini kullanarak eksiksiz bir geçmiş kaydını doğrulayabilir. Yerel dağıtım hem arşiv doğrulamasını hem de çıkarılmasını bütçeler. |

## 0.4.38 sürümünde neler yayınlandı {#release-0-4-38}

| Görev | Değişiklik |
| --- | --- |
| Paketleri yükleme | İş istasyonları ve CI ortamları [oturum açmadan paket indirebilir](../getting-started/package-registry.md). Yayınlama işlemi için yönetilen yayıncı (managed publisher) hâlâ gereklidir. |
| Yerel olay teslimatını onaylama | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery), üreticinin bir outbox öğesini teslim edildi olarak işaretlemeden önce anlık dinleyicileri beklemesini sağlar. Tüketicilerin yine de yinelenen olayları ele alması gerekir. |
| Ağ geçidini (gateway) güncelleme | İncelenmiş bir [ağ geçidi değişikliği](../omnitron/releases.md#prepare-gateway), uyumlu ana makinelerde mevcut bir OpenResty Lua modülünü hazırlayabilir (stage). İnceleme çalışan worker'ları, her iki ağacı ve geri dönüş sürümünü kapsar. |
| Başarısız bir başlatmayı değerlendirme | Korunan dağıtım yolu güncel HTTP yoklama (probe) sonuçlarını kontrol eder. Aynı önbelleğe alınmış hatanın birkaç kez görülmesi geri alma (rollback) yetkisi vermez. |
| Yayınlamayı kurtarma | Yalnızca GitHub sürümü eksikse, onarmadan önce [orijinal sürüm çalışma alanını doğrulayın](./contributing.md#browser-approval-for-a-package-batch). |

## Göreve göre son değişiklikler {#recent-changes}

- **0.4.37**, Xec yığın (stack) güncellemeleri için altyapıyı korumayı varsayılan hâle getirdi.
  Mevcut doğrudan ağ geçitleri, geçiş yapmadan önce yeni statik varlıkları hazırlayabilir.
  Önce [sürüm kabulünü](../omnitron/releases.md) kontrol edin.
- **0.4.35–0.4.36**, uygulamalar çalışmaya devam ederken incelenmiş bir kayıt defteri SDK geçişi
  ve geri alma anlık görüntüsü hazırlama desteği ekledi.
- **0.4.32**, Lumen'e klavye ile erişilebilir kaynak kodu kopyalama özelliği ekledi.
  Netron React, bağlı (mounted) görünümler için sorgu kaldırma ve önbellek temizleme özellikleri ekledi.

## 0.4.17 sürümünde neler yayınlandı {#release-0-4-17}

| Alan | Sizin için neler değişiyor |
| --- | --- |
| Erişim kurtarma | Bir kurulum sahibi geçiş anahtarı (passkey) kaydedebilir ve tek kullanımlık kodları çevrimdışı saklayabilir. Eşleştirilmiş bir uygulama ardından sahibinin parolasını değiştirebilir ve önceki oturumları iptal edebilir. [Kurulum sahibi kurtarma](../omnitron/auth-rbac.md#installation-owner-recovery) |
| Proje SDK'sı | Bir sürüm, uygulamayla birlikte commit edilmiş SDK arşivlerini gerektirebilir. Yerel geliştirmeden sonra bu dağıtımı `omnitron sdk vendored` ile geri yükleyin ve kurulu dosyaları `omnitron sdk status` ile doğrulayın. [SDK seçimi](../omnitron/releases.md) |
| Nesne depolama | S3 kopyalamaları Unicode, boşluk ve düz yüzde kaçış dizileri içeren anahtarları korur. [Depolama işlemleri](../titan/modules/storage.md#operations) |

## 0.4.16 sürümünde neler yayınlandı {#release-0-4-16}

| Alan | Sizin için neler değişiyor |
| --- | --- |
| Uzak dağıtımlar | Bağlantı koptuğunda denetleyici, yeniden denemek için alıcı düğümün başlatma sonucunu ve kontrol edilen dosyaları kullanabilir. Kısmi bir başlatma, hâlihazırda çevrimiçi olan uygulamaları bildirir. [Dağıtım kurtarma](../omnitron/releases.md) |
| Dokümantasyon | Lumen; HTML, Markdown ve PDF genelinde tablo başlıklarını ve sütun hizalamasını korur. Kod yorumları her iki temada da okunabilir kalır. İçerik yolu (breadcrumb) bileşenleri ilk işlenen sayfadan itibaren etkin temayı izler. [Lumen](../lumen/architecture.md) |
| React uygulamaları | Prism, bir sağlayıcı listesi yeniden oluşturulduğunda alt bileşen durumunu korur. Netron, varsayılan bellek oturumlarını istemci başına izole eder ve React istemcisi ile kimlik doğrulama sağlayıcısında açıkça belirtilen tarayıcı depolamasını dikkate alır. [React için Netron](../frontend/netron/multi-backend.md) |
| Bildirimler | Başlatma sırasında Rotif'in kapatılması bekleyen yayıncıları serbest bırakır. Çok süreçli abonelikler tam kanal kalıplarını korur. [Titan bildirimleri](../titan/modules/notifications.mdx) |

## 0.4.15 sürümünde neler yayınlandı {#release-0-4-15}

| Şunu yapmak istiyorsanız… | Buradan başlayın |
| --- | --- |
| Tek bir projede birden fazla ajanla çalışmak | Bir oda oluşturun, bir lider seçin ve yerel adaptörleri bağlayın. Üyeler not paylaşabilir ve görev alabilir. [Agent Studio](../omnitron/studio.md#team-room) |
| Bir operasyonu otomatikleştirmek | Bir akış çizin, örnek bir olayı önizleyin ve etkinleştirmeden önce bir sonraki revizyonunu inceleyin. Kayıtlı başka bir denetleyici, kendi incelemesi için etkin olmayan bir taslak alabilir. [Olay akışları](../omnitron/flows.md) |
| Bir düğümün neden depolama uyarısı verdiğini öğrenmek | Bildirimde bulunan Linux düğümünün RAID ve NVMe gözlemlerini Console'da inceleyin. [Ana makine depolama sağlığı](../omnitron/diagnostics.md#host-storage-health) |
| Bir dokümantasyon sitesi oluşturmak | Lumen paralel işleme sırasında sayfalar arasında yürütmeyi devreder (yield) ve işleyicisini yüklemeden yayınlanmış bir nesli sunabilir. [Büyük bir derlemi işleme](../lumen/architecture.md#rendering-a-large-corpus) |

Bu sürüm ayrıca denetleyici güncellemelerini, sürüm saklamayı, Netron React'ı ve Prism'i kapsar. Tam liste ve önceki sürümler için [depo değişiklik günlüğünü](https://github.com/omnitron-dev/omni/blob/v0.4.15/CHANGELOG.md) okuyun.

## Kurulumu kaynak koduyla eşleştirme {#versioning-policy}

1. Kurulu paketi `npm ls @omnitron-dev/titan` ile kontrol edin veya uygulamanızın kullandığı paketi yazın.
2. Eşleşen Git etiketini açın. Bildirim (manifest) dosyaları, desteklenen çalışma zamanlarını ve eş bağımlılık (peer dependency) aralıklarını tanımlar.
3. **main** olarak açıklanan değişikliklere bağımlı hâle gelmeden önce belirtilen commit'i kontrol edin. **Design proposal**, henüz uygulanması gereken işleri içeren bir belirtimi tanımlar.

### Paket sürümleri nasıl hizalanır {#per-package-versioning}

Xec sürüm iş akışı, bir sürümü hazırlarken yazılan **Unreleased** notlarını sürümlendirilmiş bölüme taşır. Depo, yayınlanan paket seti için tek bir sürüm numarası kullanır. Xec ve Kysera gibi bağımsız projelerin kendi sürüm geçmişleri vardır. [Sürüm süreci](./contributing.md#release-process)

### 1.0 öncesi uyumluluk {#pre-10-exception}

1.0 öncesi bir ikincil (minor) sürüm, genel sözleşmeleri değiştirebilir. Bağımsız olarak dağıtılan servisleri yükseltirken istemcinizi ve sunucunuzu birlikte kontrol edin.

## Yükseltme planlama {#upgrade-guides}

Aradaki değişiklik günlüğü girdilerini okuyun, bağımlılık grafiğinizi sabitleyin ve projenizin kullandığı yolları test edin. Bir çalışma zamanı güncellemesi ayrıca uyumlu bir uygulama derlemesi ve test edilmiş bir kurtarma yolu gerektirir. [Uyumluluk](../reference/compatibility.md) · [Çalışma zamanı güncellemeleri](../omnitron/cli.md#local-runtime-updates)

### Geriye dönük uyumluluğu bozan değişiklikleri belirleme {#breaking-change-communication}

Uygulamanızın kullandığı yollar için iki etiketli sürümün değişiklik günlüklerini, genel bildirimleri ve geçiş notlarını karşılaştırın. [Geçiş kılavuzları](../titan/migrations/index.md), belirli geçişleri açıklar ve önerilen tasarımları tanımlar.

### Desteği kontrol etme {#support-windows}

Çalışma zamanı gereksinimleri için [Uyumluluk](../reference/compatibility.md) sayfasına başvurun. [Güvenlik politikası](./security.md#supported-versions), güvenlik açığı bildirimleri için desteklenen sürüm hatlarını belirtir.

## Sürümleri takip etme {#subscribe-to-releases}

### Yayınlanma tarihleri {#release-cadence}

Bir sürümün tarihini belirlemek için Git etiketini kullanın. [Paket kayıt defteri](../getting-started/package-registry.md), taşınan arşivler için içe aktarma zamanını kaydeder. Sürümleri karşılaştırırken tam paket sürümünü ve bütünlüğünü (integrity) kontrol edin.

GitHub, [sürüm arşivini](https://github.com/omnitron-dev/omni/releases) ve [Atom akışını](https://github.com/omnitron-dev/omni/releases.atom) sağlar. Bir paketi bağımsız olarak kontrol etmek için `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` komutunu çalıştırın.

### İlgili başvurular {#see-also}

[Paket dizininde](../reference/packages.md) rolüne göre bir paket bulun veya [API dizininde](../reference/api-index.mdx) genel bir sembolü inceleyin.
