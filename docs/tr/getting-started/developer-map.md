---
id: "tr/getting-started/developer-map"
slug: "/tr/docs/getting-started/developer-map"
title: "Geliştirici haritası"
description: "Bir geliştirme görevinden ilgili kılavuza, API referansına ve doğrulama adımına doğrudan giden yollar."
locale: "tr"
canonicalId: "getting-started/developer-map"
canonicalSha256: "b5c4ca9468950e56"
---

# Geliştirici haritası {#developer-map}

Şu anda üzerinde çalıştığınız görevi seçin. Her rota, çalışan bir kılavuzu
uygulama daha karmaşık hale geldiğinde ihtiyaç duyacağınız referansla bağlar.

## Arka uç geliştirin {#build-a-backend}

| Görev | Kılavuz | Doğrula |
| --- | --- | --- |
| Paket erişimini yapılandırma | [Kayıt defteri kurulumu](./package-registry.md) | Paket üstverisini okuyun ve arşiv sunucusunu kontrol edin |
| Servis başlatma | [Hızlı başlangıç](./quickstart.md) · [Yaşam döngüsü](../titan/application/lifecycle.md) | Derleyin, bir RPC çağrısı yapın, temiz bir şekilde durdurun |
| Bağımlılıkları düzenleme | [Modül sistemi](../titan/modules-system/defining-modules.md) · [DI](../titan/di/overview.md) | Grafiği çözümleyin ve geçersiz kılmaları test edin |
| Veri depolama | [Veritabanı](../titan/modules/database.mdx) | Migrasyonları çalıştırın ve işlem geri almayı test edin |
| Çağrıları doğrulama | [Token üretimi](../auth/token-issuance.md) · [RPC kimlik doğrulama](../titan/netron/authentication.md) | Eksik, süresi dolmuş ve yetersiz kimlik bilgilerini test edin |
| Kiracıları izole etme | [Bağlam korumaları](../titan/modules/rls.md) · [Veritabanı](../titan/modules/database.mdx) | Kiracılar arası okuma ve yazma girişiminde bulunun |
| İşleri koordine etme | [Kilitler](../titan/modules/lock.mdx) · [Zamanlayıcı](../titan/modules/scheduler.mdx) | Kilit kaybını, çakışan işleri ve kapatmayı test edin |
| Bağımlılık hatalarından kurtarma | [Dayanıklılık](../titan/resilience/overview.md) | Zaman aşımı, kaynak tükenmesi ve kurtarma senaryolarını deneyin |

## Arayüz oluşturun {#build-an-interface}

| Görev | Kılavuz | Doğrula |
| --- | --- | --- |
| Herhangi bir arayüzden RPC çağırma | [Tarayıcı istemcisi](../frontend/netron/browser.md) | Bağlanın, çağrı yapın, tipli bir hatayı işleyin, bağlantıyı kesin |
| React üzerinden sorgulama | [React bağlayıcıları](../frontend/netron/react.md) · [Önbellekleme](../frontend/netron/caching.md) | Yükleme, boş durum, hata, mutasyon ve önbellek geçersiz kılma |
| Ekran oluşturma | [Prism bileşenleri](../frontend/prism/components.md) · [Düzenler](../frontend/prism/layouts.md) | Klavye navigasyonu ve dar görünüm alanı |
| Kullanıcı girdisi alma | [Formlar](../frontend/prism/forms.md) | İstemci doğrulaması ve sunucu reddi |
| Tercihleri kalıcı hale getirme | [Durum yönetimi](../frontend/prism/state.md) · [Tema](../frontend/prism/theme.md) | Hidrasyon ve kalıcı durum migrasyonu |
| REST uç noktası çağırma | [HTTP istemcisi](../frontend/prism/http.md) | İptal etme ve açık yeniden deneme politikası |
| Bileşen kaynak kodunu uyarlama | [Prism CLI](../frontend/prism/cli.md) | Kopyalanan kodu ve kayıt defteri farkını inceleyin |
| Erişilebilirliği doğrulama | [Erişilebilirlik](../frontend/prism/accessibility.md) | Odaklanma, etiketler, her iki tema ve yakınlaştırma |

## Test edin ve işletin {#test-and-operate}

| Görev | Kılavuz | Doğrula |
| --- | --- | --- |
| Bir modülü test etme | [Test](../testing/index.md) · [Test yardımcıları](../testing/testing-package.md) | Temizleme işlemini bekleyin; durum ve depolamayı izole edin |
| Uygulamaları yönetme | [Operasyonlar](../omnitron/overview.md) · [Yapılandırma](../omnitron/configuration.md) | Sağlık durumu, yeniden başlatma ve kapatma davranışı |
| Sürüm yayınlama | [Sürüm yaşam döngüsü](../omnitron/releases.md) | Derleyin, kapı kontrollerinden geçirin, dağıtın, doğrulayın ve geri alma provası yapın |
| Bir dağıtımı teşhis etme | [CLI](../omnitron/cli.md) · [Gözlemlenebilirlik](../omnitron/observability.md) | Gerçek çalışma zamanını ve tanılama bulgularını inceleyin |
| Üretim ortamını hazırlama | [Üretime hazırlık](../deployment/production-readiness.md) | Arıza ve kurtarma prosedürlerini uygulayın |

## Proje oluşturun ve işleri otomatikleştirin {#projects-and-automation}

| Görev | Kılavuz | Doğrula |
| --- | --- | --- |
| Başlangıç şablonu seçme | [Projeler ve yığınlar](../omnitron/projects.md#choose-a-project) | Oluşturulan servisi, veritabanı işlemini veya Xec görevini çalıştırın |
| Bir ajan ekibi bağlama | [Agent Studio](../omnitron/studio.md#team-room) | Sınırlandırılmış bir görev atayın ve sonucunu proje odasında inceleyin |
| Ana makine olayına yanıt verme | [Olay akışları](../omnitron/flows.md#disk-space) | Etkinleştirmeden önce normal, düşük alan ve kurtarma okumalarını önizleyin |
| Kesintiye uğramış bir çalıştırmayı inceleme | [İş hatları](../omnitron/automation.md) | Devam etmeden önce adım sonuçlarını uzak makbuzlarla karşılaştırın |

## Doğru API'yi bulun {#find-the-exact-api}

Bir bağımlılık seçmek için [paket dizinini](../reference/packages.md), bir dışa aktarım
veya içe aktarım yolu bulmak için ise [API dizinini](../reference/api-index.mdx) kullanın.
[Modül haritası](../titan/modules/module-map.mdx) bileşimi açıklar.
[Sözlük](../reference/glossary.md) terminolojiyi netleştirir.

**Design RFC** olarak işaretlenmiş sayfalar, ek geliştirme gerektiren uygulama
mimarisini tanımlar. Bir RFC'nin kod yapısını benimsemeden önce yayınlanmış
modül referansını okuyun.
