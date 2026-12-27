---
sidebar_position: 3
id: "tr/community/changelog"
slug: "/tr/docs/community/changelog"
title: "Sürüm notları"
description: "Omnitron'da neler yayınlandı, eşleşen kaynak koduna nereden ulaşılır ve yükseltme nasıl planlanır."
locale: "tr"
canonicalId: "community/changelog"
canonicalSha256: "8b146a36bbecab0d"
---

# Sürüm notları {#release-notes}

[API dizini](../reference/api-index.mdx), [Omnitron 0.4.40](https://github.com/omnitron-dev/omni/tree/v0.4.40) sürümündeki 35 paketi kapsar.
Bu sayfa kurulumu, uygulama kodunu ve operasyonları etkileyen değişiklikleri öne çıkarır.
Tüm sürümler için [tam değişiklik günlüğüne](https://github.com/omnitron-dev/omni/blob/v0.4.40/CHANGELOG.md) bakın.

## 0.4.40 sürümünde neler yayınlandı {#where-to-find-release-notes}

| Görev | Kontrol edilecekler |
| --- | --- |
| [Console](../omnitron/console.md#backups) içinde yedeklemeleri ve çalışma alanı kapsamını inceleme | Kenar çubuğu ve komut paleti, denetleyici ve proje görevlerini beş bölümde gruplar. Yeni **Backups** sayfası (`/backups`) kapsamı, aranabilir arşiv kayıtlarını ve işlem makbuzlarını gösterir. Bir düğümün SSH hedefini düzenlemek önceki kimlik bilgilerini temizler ve açık bir seçim gerektirir. |
| Yerel bir ağ geçidi Lua modülünü yeniden yükleme | [`omnitron stack reload-gateway`](../omnitron/cli.md#reload-local-gateway), iki Git commit'i arasındaki tek bir `lua/*.lua` değişikliğini canlı olarak bağlanmış dosyalarla karşılaştırarak inceler ve konteyneri korurken yeni OpenResty worker'larını doğrular. |
| Reddedilen doğrudan ağ geçidi yüklemesini kurtarma | Alıcı, gelen arşivleri kayıtlı hizmet hesabı olarak (`0600`) yazar ve yayımlamadan önce dosya kimliğini doğrular. [Ağ geçidi hazırlama](../omnitron/releases.md#prepare-gateway), reddetme sonrasında incelenmiş tek bir yalnızca statik yeniden denemeyi destekler. |
| Kesintiye uğramış bir arka uç devrini sürdürme | [`backend recover <checkpoint> --check`](../omnitron/backend-handoff.md#interrupted-operation), kesintiye uğramış bir etkinleştirmeyi salt okunur olarak inceler. Yönetilen macOS kullanıcı kurulumları, kaldırılmış gözetimi doğrular ve geri yüklenen bir kaynak çıkış yaptıktan sonra [`backend recover --certified-source`](../omnitron/cli.md#backend-replacement) komutunu destekler. |
| [Titan](../titan/application/shutdown.md#appstop-options) içinde kontrollü kapanışı sınırlama | Doğrudan `app.stop({ timeout })` çağrısı; boşaltma, kancalar, kapatma görevleri, kaynak serbest bırakma, Netron durdurma ve temizleme işleyicileri arasında tek bir monotonik son süre paylaşır. |
| Kullanıcı arayüzünde odak ve kaydırmayı öngörülebilir tutma | [Prism `MobileSidenav`](../frontend/prism/layouts.md#behaviour), masaüstü görünümü devraldığında çekmecesini kapatır, odak tuzağını ve kaydırma kilidini serbest bırakır. [Bilgi grafiği](../frontend/prism/components.md#knowledgegraph) genişletilmiş iletişim kutusunu başlığından etiketler ve odağı Expand düğmesine geri döndürür. [Lumen sekmeleri](../lumen/architecture.md#static-html-and-selective-react-activation) hidrasyon sırasında odaktaki panelleri etkin tutar ve işaretçi basılıyken panel daraltmayı erteler. |

## 0.4.39 sürümünde neler yayınlandı {#release-0-4-39}

| Görev | Kontrol edilecekler |
| --- | --- |
| Bir [Titan olay toplu işini](../titan/modules/events.mdx#transactions) işleme | İşleme (commit) artık her onayı bekler ve hata durumunda durur. Her toplu işi bir kez kullanın ve önceki etkileri uzlaştırın. |
| Kaydedilmemiş çalışmaları açık tutma | [Prism güncelleme bildirimleri](../frontend/prism/components.md#update-notices) yeni bir derlemeyi başarısız bir kaynak yüklemesinden ayırır. [Console](../omnitron/console.md#publishing-console-updates) düzenleyicileri koruyarak yeniden yükleme seçeneği sunar. |
| Yeniden başlatmayı tanılama | Hazır olma durumunu okurken [başlatma neslini](../omnitron/console.md#which-launch) kullanın. Günlük geçmişi yeniden başlatmalara yayılabilir. Erişim reddi etkilenen anlık görüntüleri temizler. |
| İlk boyamayı iyileştirme | [Lumen düzenleri](../lumen/this-site.md#client-asset-url) parmak izli bir yazı tipini önceden yükleyebilir ve aynı CSS URL'lerini paylaşabilir. Prism etkinleştirmeden önce etkin sayfayı kenar çubuğunda konumlandırır. |
| Daha yeni bir dalı inceleme | Tek bir güncelleme için [her iki kaynak revizyonunu sabitleyin](../omnitron/releases.md#published-source). Kayıtlı çalışma kopyası yerinde kalır. |
| Önceki altyapı kanıtlarını doğrulama | [Bağlama kontrolleri](../omnitron/backend-handoff.md#historical-mounts) aynı Docker gözlemini kullanarak eksiksiz bir geçmiş makbuzunu doğrulayabilir. Yerel dağıtım hem arşiv doğrulama hem de çıkarma için süre bütçesi ayırır. |

## 0.4.38 sürümünde neler yayınlandı {#release-0-4-38}

| Görev | Değişiklik |
| --- | --- |
| Paket yükleme | İş istasyonları ve CI [oturum açmadan paket indirebilir](../getting-started/package-registry.md). Yayımlama için yine yönetilen yayıncı gerekir. |
| Yerel olay teslimatını onaylama | [`emitAcknowledged`](../titan/modules/events.mdx#acknowledged-delivery), üreticinin bir giden kutusu (outbox) öğesini teslim edilmiş olarak işaretlemeden önce doğrudan dinleyicileri beklemesini sağlar. Tüketicilerin yine de yinelenen olayları işlemesi gerekir. |
| Ağ geçidini güncelleme | İncelenmiş bir [ağ geçidi değişikliği](../omnitron/releases.md#prepare-gateway), uyumlu ana bilgisayarlarda mevcut bir OpenResty Lua modülünü hazırlayabilir. İnceleme çalışan worker'ları, her iki dizin ağacını ve geri dönüş sürümünü kapsar. |
| Başarısız bir başlatmayı değerlendirme | Korunan dağıtım yolu güncel HTTP yoklama sonuçlarını kontrol eder. Aynı önbelleğe alınmış hatayı birkaç kez görmek geri alma işlemini yetkilendiremez. |
| Yayımlamayı kurtarma | Yalnızca GitHub sürümü eksikse, onarmadan önce [orijinal sürüm çalışma alanını doğrulayın](./contributing.md#browser-approval-for-a-package-batch). |

## Göreve göre son değişiklikler {#recent-changes}

- **0.4.37** Xec yığın güncellemeleri için altyapı korumayı varsayılan hale getirdi. Mevcut doğrudan ağ geçitleri geçiş yapmadan önce yeni statik varlıkları hazırlayabilir. Önce [sürüm kabulü](../omnitron/releases.md) bölümünü kontrol edin.
- **0.4.35–0.4.36** gözden geçirilmiş bir kayıt defteri SDK geçişi ve uygulamalar çalışmaya devam ederken geri alma anlık görüntüsü hazırlama özelliğini ekledi.
- **0.4.32** Lumen'de klavye ile erişilebilir kaynak kopyalamayı ekledi. Netron React, bağlanmış görünümler için sorgu kaldırma ve önbellek temizleme ekledi.

## 0.4.17 sürümünde neler yayınlandı {#release-0-4-17}

| Alan | Sizin için neler değişiyor |
| --- | --- |
| Erişim kurtarma | Bir kurulum sahibi geçiş anahtarı (passkey) kaydedebilir ve tek kullanımlık kodları çevrimdışı saklayabilir. Eşleştirilmiş bir uygulama daha sonra sahibin parolasını değiştirebilir ve önceki oturumları iptal edebilir. [Sahip kurtarma](../omnitron/auth-rbac.md#installation-owner-recovery) |
| Proje SDK'sı | Bir sürüm, uygulama ile birlikte commit edilen SDK arşivlerini gerektirebilir. Yerel geliştirmeden sonra bu dağıtımı `omnitron sdk vendored` ile geri yükleyin ve kurulu dosyaları `omnitron sdk status` ile doğrulayın. [SDK seçimi](../omnitron/releases.md) |
| Nesne depolama | S3 kopyaları Unicode, boşluk ve düz yüzde kaçış karakterleri içeren anahtarları korur. [Depolama işlemleri](../titan/modules/storage.md#operations) |

## 0.4.16 sürümünde neler yayınlandı {#release-0-4-16}

| Alan | Sizin için neler değişiyor |
| --- | --- |
| Uzak dağıtımlar | Bir bağlantı koptuğunda denetleyici, yeniden denemek için alıcı düğümün başlangıç sonucunu ve kontrol edilen dosyaları kullanabilir. Kısmi bir başlatma, halihazırda çevrimiçi olan uygulamaları raporlar. [Dağıtım kurtarma](../omnitron/releases.md) |
| Dokümantasyon | Lumen; HTML, Markdown ve PDF genelinde tablo başlıklarını ve sütun hizalamasını korur. Kod yorumları her iki temada da okunabilir kalır. İçerik haritaları (breadcrumbs) ilk işlenen sayfadan itibaren etkin temayı izler. [Lumen](../lumen/architecture.md) |
| React uygulamaları | Prism, bir sağlayıcı listesi yeniden oluşturulduğunda alt bileşen durumunu korur. Netron, varsayılan bellek oturumlarını istemci başına izole eder ve React istemcisi ile kimlik doğrulama sağlayıcısında açık tarayıcı depolamasını dikkate alır. [React için Netron](../frontend/netron/multi-backend.md) |
| Bildirimler | Başlatma sırasında Rotif'i kapatmak bekleyen yayıncıları serbest bırakır. Çoklu süreç abonelikleri tam kanal desenlerini korur. [Titan bildirimleri](../titan/modules/notifications.mdx) |

## 0.4.15 sürümünde neler yayınlandı {#release-0-4-15}

| Şunu yapmak istiyorsanız… | Buradan başlayın |
| --- | --- |
| Tek bir projede birden fazla ajanla çalışmak | Bir oda oluşturun, bir lider seçin ve yerel bağdaştırıcıları bağlayın. Üyeler not paylaşabilir ve görev alabilir. [Agent Studio](../omnitron/studio.md#team-room) |
| Bir işlemi otomatikleştirmek | Bir akış çizin, örnek bir olayı önizleyin ve etkinleştirmeden önce bir sonraki revizyonunu inceleyin. Kayıtlı başka bir denetleyici kendi incelemesi için etkin olmayan bir taslak alabilir. [Olay akışları](../omnitron/flows.md) |
| Bir düğümün neden depolama uyarısı verdiğini öğrenmek | Raporlayan Linux düğümünün RAID ve NVMe gözlemlerini Console'da inceleyin. [Ana bilgisayar depolama sağlığı](../omnitron/diagnostics.md#host-storage-health) |
| Bir dokümantasyon sitesi oluşturmak | Lumen, paralel işleme sırasında sayfalar arasında kontrolü devreder ve yayımlanmış bir nesli işleyicisini yüklemeden sunabilir. [Büyük bir derlemi işleme](../lumen/architecture.md#rendering-a-large-corpus) |

Bu sürüm ayrıca denetleyici güncellemelerini, sürüm saklamayı, Netron React'i ve Prism'i kapsar. Tam liste ve önceki sürümler için [depo değişiklik günlüğünü](https://github.com/omnitron-dev/omni/blob/v0.4.40/CHANGELOG.md) okuyun.

## Kurulumu kaynak koduyla eşleştirme {#versioning-policy}

1. Kurulu paketi `npm ls @omnitron-dev/titan` komutuyla kontrol edin veya uygulamanızın kullandığı paketi yerine koyun.
2. Eşleşen Git etiketini açın. Manifest dosyaları desteklenen çalışma zamanlarını ve eş bağımlılık (peer dependency) aralıklarını bildirir.
3. **main** olarak açıklanan değişikliklere bağımlı olmadan önce belirtilen commit'i kontrol edin. **Design proposal** (Tasarım önerisi), henüz uygulanması gereken işleri bulunan bir belirtimi tanımlar.

### Paket sürümlerinin hizalanması {#per-package-versioning}

Xec sürüm iş akışı, bir sürüm hazırlarken yazılmış **Unreleased** notlarını sürümlenmiş bölüme yükseltir. Depo, yayımlanan paket kümesi için tek bir sürüm numarası kullanır. Xec ve Kysera gibi bağımsız projelerin kendi sürüm geçmişleri vardır. [Sürüm süreci](./contributing.md#release-process)

### 1.0 öncesi uyumluluk {#pre-10-exception}

1.0 öncesi bir ikincil (minor) sürüm genel sözleşmeleri değiştirebilir. Bağımsız olarak dağıtılan hizmetleri yükseltirken istemcinizi ve sunucunuzu birlikte kontrol edin.

## Yükseltme planlama {#upgrade-guides}

Aradaki değişiklik günlüğü girdilerini okuyun, bağımlılık grafiğinizi sabitleyin ve projenizin kullandığı yolları test edin. Bir çalışma zamanı güncellemesi ayrıca uyumlu bir uygulama derlemesi ve test edilmiş bir kurtarma yolu gerektirir. [Uyumluluk](../reference/compatibility.md) · [Çalışma zamanı güncellemeleri](../omnitron/cli.md#local-runtime-updates)

### Uyumluluk bozan değişiklikleri belirleme {#breaking-change-communication}

Uygulamanızın kullandığı yollar için iki etiketli değişiklik günlüğünü, genel bildirimleri ve geçiş notlarını karşılaştırın. [Geçiş kılavuzları](../titan/migrations/index.md) belirli geçişleri açıklar ve önerilen tasarımları belirtir.

### Desteği kontrol etme {#support-windows}

Çalışma zamanı gereksinimleri için [Uyumluluk](../reference/compatibility.md) sayfasına başvurun. [Güvenlik politikası](./security.md#supported-versions) güvenlik açığı bildirimleri için desteklenen sürüm hatlarını belirtir.

## Sürümleri takip etme {#subscribe-to-releases}

### Yayımlama tarihleri {#release-cadence}

Bir sürümün tarihini belirlemek için Git etiketini kullanın. [Paket kayıt defteri](../getting-started/package-registry.md), taşınan arşivler için içe aktarma zamanını kaydeder. Sürümleri karşılaştırırken tam paket sürümünü ve bütünlüğünü kontrol edin.

GitHub, [sürüm arşivini](https://github.com/omnitron-dev/omni/releases) ve [Atom akışını](https://github.com/omnitron-dev/omni/releases.atom) sağlar. Bir paketi bağımsız olarak kontrol etmek için `npm view @omnitron-dev/titan version --registry=https://registry.omnitron.dev/` komutunu çalıştırın.

### İlgili başvurular {#see-also}

[Paket dizininde](../reference/packages.md) bir paketi rolüne göre bulun veya [API dizininde](../reference/api-index.mdx) genel bir sembolü inceleyin.
