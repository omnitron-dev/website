---
id: "tr/foundations/privacy"
slug: "/tr/docs/foundations/privacy"
title: "Gizlilik ve sahiplik"
description: "Kendi altyapınızda barındırılan tam yığın bir platform: kodunuzun, operasyonel verilerinizin, kimlik bilgilerinizin ve kontrol düzleminizin nerede bulunduğu ve hangi bağlantıları seçtiğiniz."
locale: "tr"
canonicalId: "foundations/privacy"
canonicalSha256: "6e225549c3965cca"
---

# Sizin sisteminiz. Sizin sınırınız. {#your-system-your-boundary}

Omnitron, kontrol düzlemini veya operasyonel verilerini bir yazılım sağlayıcısına
devretmeden eksiksiz bir sistem kurmak ve işletmek isteyenler için vardır.
Makineleri, depolamayı, ağı ve sistemi yönetebilecek kişileri siz seçersiniz.
Kontrol düzlemi sizin altyapınızda çalışır. SDK kurulurken paket yöneticiniz [Omnitron kayıt defterine](../getting-started/package-registry.md) paket istekleri gönderir. İndirmeler herkese açıktır. Yayınlama kimlik bilgilerini kurulum ve çalışma zamanı ortamlarından ayrı tutun.

Tam yığın yaklaşımının nedeni budur. **Titan** uygulama mantığını çalıştırır,
**Netron** bağlantıyı kurar, **Prism** arayüzünü oluşturur, **Lumen** bilgisini
yayımlar ve **Omnitron supervisor** süreçlerini ve altyapısını işletir. Aynı
sistem bir geliştirme makinesinde, özel sunucularda veya yönettiğiniz bulut
makinelerinde çalışabilir. Barındırma seçimi sizde kalır.

## Gizlilik mimari bir sınırdır {#privacy-is-an-architectural-boundary}

```mermaid
flowchart TB
  Engineer["Engineer or authorised agent"]
  Visitor["Application user"]
  subgraph Boundary["Infrastructure and access policies you control"]
    Control["Omnitron CLI, Console and backend"]
    Runtime["Titan applications and Netron services"]
    Data[("Application data")]
    Operations[("Operational logs, metrics and history")]
    Artifacts[("Releases and backups")]
    Docs["Lumen documentation and local search"]
    Control -->|Manage| Runtime
    Runtime -->|Read and write| Data
    Runtime -->|Operational signals| Operations
    Control --> Artifacts
  end
  Engineer -->|Authenticated management| Control
  Visitor -->|Your application interface| Runtime
  Visitor -->|Read and search| Docs
```

Yerleşik operasyonel telemetri **sizin operatörleriniz** içindir: uygulama
günlükleri, süreç ölçümleri ve dağıtım geçmişi. Yerel aktarıcı (relay),
yapılandırılan Omnitron günlük toplayıcısına yazar. Filo replikasyonu, kayıtları
yapılandırdığınız denetleyiciye gönderir. Bu yollar bir ürün analitiği hesabı
veya Omnitron tarafından işletilen bir toplama uç noktası gerektirmez.

Kendi altyapınızda barındırma bu sınırı denetlenebilir kılar; her uygulamayı
otomatik olarak gizli tutmaz. Geri kalan veri akışlarını uygulama kodunuz,
entegrasyonlarınız, barındırma sağlayıcınız ve ağ politikanız belirler.

## Her veri türünün nereye gittiğini bilin {#know-where-each-kind-of-data-goes}

| Veri | Sahibi ve hedefi | Neye siz karar verirsiniz |
| --- | --- | --- |
| Uygulama kayıtları ve medya | Uygulamanızın veritabanı ve nesne depolaması | Erişim, saklama süresi, şifreleme ve yedekler |
| Uygulama stdout, stderr ve yaşam döngüsü olayları | Yerel teslimat günlüğü, yapılandırılmış günlük depolaması ve isteğe bağlı filo replikasyonu | Uygulamanın ne ürettiği, kimlerin okuyabileceği ve ne kadar süre saklanacağı |
| Süreç metrikleri ve kontrol geçmişi | Düğüm depolaması ve yapılandırılmış denetleyici veritabanı | Filo üyeliği, erişim ve saklama süresi |
| Kaynak ve sürüm yapıtları | Çalışma ağaçları, kurulu çalışma zamanı dizinleri ve yapılandırılmış sürüm depolaması | Kayıt defteri, derleme makineleri, yapıt erişimi ve sürüm seçimi |
| Yedekler | Yedekleme yapılandırmanızda seçilen hedef | Zamanlama, saklama süresi, kurtarma erişimi ve silme |
| Kimlik bilgileri | Yapılandırılmış gizli anahtar sağlayıcısı ve yetkili süreçlerin ihtiyaç duyduğu kimlik bilgileri | Sağlayıcı, anahtarlar, rotasyon ve süreç erişimi |
| Dokümantasyon araması | Okuyucunun tarayıcısındaki statik arama dizini | Hangi içeriğin yayımlanacağı; gizli içerik yayımlanmadan önce hariç tutulmalıdır |

Operasyonel kayıtlar hassas veriler içerebilir. Hedefin özel olması bir
parolanın günlüğe yazılmasını güvenli hale getirmez. Yakalamayı kaynakta
sınırlandırın ve tanılama erişimini bilinçli olarak verin. Bkz.
[gözlemlenebilirlik](../omnitron/observability.md),
[gizli anahtarlar](../omnitron/cli.md#secrets-encrypted-at-rest) ve
[yedeklemeler](../omnitron/cli.md#backups).

## Bağlantılar tasarımın bir parçasıdır {#connections-are-part-of-the-design}

Kontrol düzlemini çalıştırmak bir Omnitron bulutuyla iletişim kurmayı
gerektirmez. Diğer bağlantıların belirli amaçları vardır:

- **Kurulum ve sağlama (provisioning)**, yapılandırılan kayıt defterlerinden ve
  yukarı akış dağıtım servislerinden paketler, Node.js, kaynak kodu veya
  konteyner imajları indirebilir. Kendi altyapınızda barındırılan bir çalışma
  zamanı, çevrimdışı bir kurulum paketiyle aynı şey değildir.
- **Uzaktan yönetim**, kaydettiğiniz düğümlere bağlanır. SSH ana bilgisayar
  kimliği ve RPC yetkisi ayrı denetimlerdir. Tek başına başarılı bir SSH oturum
  açma işlemi Console içindeki her işlem için yetki vermez.
- **Filo gözlemlenebilirliği**, düğümleri yapılandırdığınız denetleyiciye ve
  depolamaya bağlar. Bir denetleyici bir iş istasyonu veya bir yönetim ağındaki
  bir sunucu olabilir; konumu yazılım sağlayıcısı tarafından dayatılmaz.
- **İsteğe bağlı entegrasyonlar**, yapılandırıldığında harici e-posta, depolama,
  izleme veya uygulama servisleriyle iletişim kurabilir. Bunların hedeflerini
  kendi dağıtımınızın bir parçası olarak gözden geçirin.

Bu kılavuz, yazı tiplerini ve arama dizinini siteyle birlikte sunar. Arama yerel
olarak çalışır. Harici bir kaynak bağlantısını izlemek siteden ayrılmanıza
neden olur ve bir harita örneğini açmak, o örnek tarafından seçilen döşeme
sağlayıcısıyla iletişim kurabilir. Statik barındırmanın da kendi erişim günlüğü
politikası vardır.

## Kontrol hesap verebilir kalmalıdır {#control-must-remain-accountable}

Gizlilik, güvenlik ve güvenilirlik farklı soruları yanıtlar:

| Soru | Mekanizma |
| --- | --- |
| Veriyi kim alır? | Kontrolünüz altındaki açık depolama ve ağ hedefleri |
| Sistemi kimler değiştirebilir? | Kimliği doğrulanmış RPC, operatör rolleri, özel yerel soketler ve güvenilen düğüm kimlikleri |
| Bir işlem gerçekte neyi değiştirdi? | Kapsamlı planlar, kayıtlı revizyonlar, sürüm kimlikleri ve işlem makbuzları |
| Bir kontrol düzlemi kesintisinden ne sağ çıkar? | Yerleşik (resident) modda bağımsız uygulama sahipliği, kalıcı günlükler ve gözetimli arka uç kurtarma |
| Bir güncellemeden nasıl geri döneriz? | Saklanan yapıtlar, gözden geçirilmiş geri alma ve gözlemlenen hazırlık durumu; uygulama veri geçişleri kendi kurtarma planını gerektirir |

CLI, Console ve ajan entegrasyonları aynı arka uç servislerini kullanır. Bir
ajan görevine uygun yetkiyi almalıdır. Bir ajan bağlamak veya tipli RPC
kullanmak, onun talimatlarını güvenilir ya da eylemlerini hatasız kılmaz.
[Erişim modeli](../omnitron/auth-rbac.md) ve
[işlem kapsamları](../omnitron/projects.md) somut sınırları tanımlar.

## Her katmanı benimseme zorunluluğu olmadan tam yığın {#full-stack-without-mandatory-adoption-of-every-layer}

Uygulama kodundan operasyona kadar tek ve tutarlı bir yol istediğinizde
eksiksiz platformu kullanın. Daha dar bir sorunu çözdüğünde tekil paketleri
kullanın: bir Titan servisi doğrudan Node.js altında çalışabilir ve bir Lumen
kılavuzu statik dosyalar olarak sunulabilir. Bu kullanımlar için supervisor
isteğe bağlıdır.

Platform, açık kaynaklı bağımlılıklar ve sistem olanakları kullanır; yazılım
tedarik zincirini veya ana bilgisayarı güvence altına alma ihtiyacını ortadan
kaldırdığını iddia etmez. Sorumluluğu, kendi sınırlarını açık ve gözden
geçirilebilir kılmaktır. [Tam yığın haritası](./architecture.md) paketlerin nasıl
bir araya geldiğini gösterir; [bir düğümün içi](../omnitron/architecture.md) ise
kontrol ve yürütmenin nerede yaşadığını gösterir.
