---
id: "tr/omnitron/studio"
slug: "/tr/docs/omnitron/studio"
title: "Agent Studio ve otomasyon"
description: "Lider bir modelle ekip oluşturun, yerel bağdaştırıcıları bağlayın, işleri paylaşın ve canlı otomasyon önerilerini akış düzenleyicisinde inceleyin."
locale: "tr"
canonicalId: "omnitron/studio"
canonicalSha256: "a484844c7120eae1"
---

# Agent Studio ve otomasyon {#agent-studio-and-automation}

:::info{title="Kullanılabilirlik"}
Omnitron 0.4.15; ekip odalarını, yerel abonelik bağlayıcılarını, görsel akış düzenleyicisini ve oluşturma öncesinde inceleyebileceğiniz proje başlangıç şablonlarını içerir. Denetleyiciler arası ajan yetkilendirmesi, yerel mobil istemciler ve cihaz işlemleri ise tasarım hedefleridir. [Sürüm notları](../community/changelog.md)
:::

`@omnitron-dev/omnitron/studio/mcp` giriş noktası, tur kapsamlı bir yerel araç uç noktası için `openStudioMcp` işlevini dışa aktarır. Bağlayıcı, çağrı işlevini ve iptal sinyalini sağlar. Hangi isteklerin yetkilendirileceğini oda ve odaya devredilen tur belirler. [API dizini](../reference/api-index.mdx)

## Ekiple çalışma {#team-room}

Proje çalışma alanında **Agent Studio → Yeni ekip** menüsünü açın. Odaya bir ad verin. Oda aracı desteği olan bir lider seçin ve hangi diğer sağlayıcıların katılabileceğini belirleyin. Maksimum üye sayısını, yetkilendirme sayısını ve maliyet katmanını ayarlayın. İlk mesajı göndermeden önce boş ekibi inceleyebilirsiniz.

Kurulu bir bağdaştırıcıyı `omnitron studio connect <project> --account <id> --provider <name>` komutuyla bağlayın. Studio, seçilen hesap ve çalışma alanı için komutu gösterir. Kullanılabilirliklerini denetlemek için denetleyicide `omnitron studio doctor` komutunu çalıştırın. Codex ve oturumu açılmış desteklenen Claude Code kurulumları bir odaya liderlik edebilir. Antigravity, katı başsız (headless) bağdaştırıcısını kullanarak bir görevi tamamlayabilir. Yerleşik Kimi denetimi bir kurulumun mevcut olup olmadığını raporlar. Kimi'yi bir odada çalıştırmak, söz konusu kurulum için nitelendirilmiş bir bağlayıcı gerektirir.

Kendi çıkarım servisinizi bağlamak için denetleyici üzerinde yöneticisinin yetkisi altında bir bağlayıcı çalıştırın. Bağlayıcı `OmnitronStudio.connectAdapter` yöntemini çağırır ve modellerini tek bir Console hesabı ve projesi için `example.org/research` gibi bir ad altında duyurur. Oda araçları sağlıyorsa lider olarak seçin veya iş atamadan önce **Ekip sınırları → İzin verilen bağdaştırıcılar** altından etkinleştirin. Yeni bağlayıcılar geldikçe mevcut ekipler onaylı sağlayıcılarını korur.

| Yapmak istediğiniz | Yapacağınız yer | Doğrulayabileceğiniz çıktı |
| --- | --- | --- |
| Tek bir üyeye soru sormak | **Sohbet** bölümünde alıcıyı seçin | Günlük; göndereni, alıcıyı ve sağlayıcı sonucunu listeler |
| İşi iki model arasında bölmek | **Üyeler → Üye ekle**, ardından **Görevler**, veya liderden yetkilendirmesini isteyin | Bağımsız atamalar, durumlar ve döndürülen sonuçlar |
| Üzerinde anlaşılan bir kısıtı saklamak | **Bellek → Not ekle** | Biri notu daha önce düzenlediyse çakışma bilgisi dahil olmak üzere yazar ve revizyon |
| Bir öneriyi otomasyona dönüştürmek | **Akışlar → Akış düzenleyicisinde aç** | Orijinal çalışma alanı, düzenlenebilir çizge, örnek olay ve önerilen teslimatlar |

Bir lider bağlı model kataloglarını inceleyebilir ve denetleyiciden nitelikli bir uzman görevlendirmesini isteyebilir. Model seçimi odanın sağlayıcı ve fiyat sınırlarına uyar. Bir bağlayıcının duyurduğu model adı tek başına maliyeti veya yetkinliği hakkında bilgi vermez. Atanan çalışanlar işlerini tamamladığında sonuçları, orijinal sağlayıcı görüşmesinde sentezlenmek üzere liderin kullanımına sunulur.

Ekip arkadaşları açıkça paylaşılan turları ve notları okuyabilir. Yerel abonelikler, sağlayıcı görüşmeleri ve operatör oturumu gizli kalır. Bir öneriyi farklı bir yöneticiye devretmek için odada **Yönetici incelemesine gönder** seçeneğini seçin ve inceleme bağlantısını kopyalayın. Bu bağlantı, paylaşılan çizgeyi proje çalışma alanında açar. Yönetici, etkinleştirmeden önce parametrelerini ve örnek etkilerini inceleyebilir. [Disk alanı akışı oluşturma](./flows.md)

### Yerel bağlayıcı CLI, model politikası ve özel bağdaştırıcılar {#studio-cli-and-model-policy}

Kurulu sağlayıcı CLI'larını inceleyin ve denetleyici ana bilgisayarından yerel bir abonelik bağdaştırıcısı bağlayın:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Eşzamanlılık ve yük sınırları:** `--jobs` seçeneği `1–8` eşzamanlı turu kabul eder
  (varsayılan `1` etkin, `16` kuyrukta). Tekil mesajlar ve eklenen metin
  parçacıkları `32 KiB` ile sınırlıdır. Kesintiye uğrayan turlar açık kontroller sunar:
  **Turu durdur**, **Aynı isteği yeniden dene** ve **İsteği geri çek**.
- **Sorumluluklar ve model seçim politikası:** Her Studio ataması
  tek bir sorumluluk beyan eder — `analyst` (`general`/`reasoning`), `engineer`
  (`code`), `reviewer` (`reasoning`/`code`) veya `operator` (`general`/`reasoning`).
  Bunlar beklenen çıktıyı (`analysis`, `patch`, `review`, `runbook`) belirler
  ve hiçbir zaman Omnitron RBAC yerine geçmez. Tarayıcı uyumlu paylaşılan yardımcı işlevler
  (`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`,
  `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`)
  otomatik seçim için açık bir `maxPrice` veya `maxCostTier` tavanı gerektirir,
  eşitlik durumlarını kod noktası sırasına göre model kimliğiyle çözer, eksik belirteç (token)
  veya ücret sayaçlarını `null` olarak korur (asla `0` yapmaz) ve yeniden denemede sessiz geri dönüşü (silent fallback) reddeder.
- **Özel sağlayıcı bağdaştırıcıları:** Yerel bir yönetici süreci
  `UnixSocketTransport` üzerinden bağlanır, ad alanlı bir sağlayıcı kimliği
  (örneğin `example.org/research`) altında hesap başına en fazla `32` katalog duyurur ve
  `OmnitronStudio` üzerinde `connectAdapter` → `nextTurn` → `heartbeat` →
  `finishTurn` → `disconnectAdapter` döngüsünü çalıştırarak
  `openStudioMcp` → `OmnitronStudio.teamTool` aracılığıyla tur kapsamlı araçlar sunar.

## Agent Studio'yu deneyin {#try-agent-studio}

1. Bir operatör veya yönetici olarak **Çalışma Alanı → Agent Studio** menüsünü açın. Codex veya Antigravity seçin. **Bağlantı ayrıntıları** altından bağlantı komutunu kopyalayın ve daemon ana bilgisayarında aboneliğin sahibi olan işletim sistemi kullanıcısı olarak çalıştırın. Bu süreci çalışır durumda bırakın.
2. Sistem çalışma alanında **Bir proje planla** seçeneğini seçin. Yapılacak işi ve gözlemleyebileceğiniz bir sonucu açıklayın. Örneğin: “Yarın inceleyebilmem için yerel bir denetimin sonucunu kaydet.” Analist, denetimin isteğe bağlı mı çalışacağı yoksa yerleşik bir servis gerektirip gerektirmediği gibi eksik ayrıntıları sorar.
3. Öneri hazır olduğunda **Proje başlangıç şablonunu incele** ekranını açın. Form; çalışma alanı hedefini, tam bağımlılıkları, komutları, etkileri ve kaynak dosyaları gösterir. İstediğiniz seçimi değiştirebilirsiniz. Plan değiştiğinde sunucu yeni bir inceleme türetir.
4. Bir yönetici, incelenen dosyaları yazmak ve kaydetmek için **Proje oluştur** seçeneğini seçebilir. Oluşturulan README dosyası kurulum ve ilk çalıştırma komutlarını verir. Aynı form doğrudan **Projeler** bölümünde de mevcuttur.

Kayıtlı bir mevcut proje için çalışma alanını seçin ve orada bir görüşme başlatın. Bağlayıcı, kurulu sağlayıcı CLI'sından modelleri keşfeder. Bir modeli açıkça seçin veya görev ve bütçeye göre otomatik yönlendirme için nitelikli bir politika belirtin. Tamamlanan her tur, sağlayıcının bildirdiği belirteç (token) sayılarını kaydeder. Özel bir geçici çalışma dizini, görüşmeyi proje dosyalarından ayırır. **Metin ekle**, seçilen metni düzenlenebilir isteme ekler. Sağlayıcı, gönderilen metni abonenin hesabı üzerinden alır.

[Xec, Kysera ve bir servis seçimi](./projects.md#choose-a-project) her başlangıç şablonunun tam olarak ne çalıştırdığını açıklar.

## Bir akışı inceleme için başka bir denetleyiciye gönderme {#peer-flow-review}

Omnitron 0.4.15 bu iş akışını içerir. Her iki denetleyici de **Akışlar** özelliğini barındırmalı ve gönderen denetleyici alıcıyı kaydetmiş ve SSH ana bilgisayar anahtarını onaylamış olmalıdır.

Aktarım, **El ile giriş** ve **Yerel bildirim** düğümlerini içeren 64 KiB'a kadar kayıtlı çizgeleri kabul eder. Akış adını, düğümleri, bildirim metnini ve bağlantıları paylaşır. Studio mesajları, bellek ve sağlayıcı kimlik bilgileri kaynak denetleyicide kalır. Gizli bir Studio önerisi için önce **Yönetici incelemesine gönder** seçeneğini kullanın; böylece yerel bir yönetici kayıtlı revizyonu açabilir.

1. **Gönderen yönetici.** Kayıtlı akışı projesinde açın ve **Bir denetleyiciyle paylaş** seçeneğini seçin. Alıcı düğümü seçin, çizgeyi inceleyin ve ardından **Genel teklif hazırla** seçeneğini seçin. Genel teklifi yerleşik kanalınız üzerinden alıcı yöneticiye iletin.
2. **Alıcı yönetici.** Aynı ada sahip projede **Akışlar** bölümünü açın ve kaynak bir yığın kullanıyorsa aynı yığını seçin. **Akış al** seçeneğini seçin, teklifi yapıştırın ve aktarım kimliğini, kaynak kaydını ve çizge özetini (digest) gönderenle doğrulayın. **Davetiye düzenle** seçeneğini seçin ve genel davetiyeyi geri gönderin. Davetiye on dakika boyunca geçerlidir ve taslak ulaşana kadar **Davetiyeyi iptal et** ile geri çekilebilir.
3. **Gönderen yönetici.** Davetiyeyi yapıştırın, alıcı kaydını doğrulayın ve **İncelenen çizgeyi gönder** seçeneğini seçin. Gönderen, şifrelenmiş çizgeyi göndermeden önce kimliği doğrulanmış Netron bağlantısı üzerinden düzenleyen kurulumu doğrular. Her iki taraf da kendi proje kaydını denetler.
4. **Alıcı yönetici.** Orijinal teklifi **Gelen aktarımı denetle** ve ardından **Alınan taslağı aç** ile kullanın. Hedef, etkin olmayan bir taslağı ve alındısını birlikte kaydeder. Çizgeyi önizleyin ve yerel bir oturum altında etkinleştirmeyi ayrı olarak onaylayın. Her denetleyici artık kendi kopyasını bağımsız olarak düzenleyip işletebilir.

Yanıt kaybolursa, orijinal kayıtlı akışı yeniden açın, aynı düğümü seçin, orijinal davetiyeyi yapıştırın ve **Alındıyı denetle** seçeneğini seçin. Bir aktarım kabul edildikten sonra, yeniden başlatmalar, davetiye süresinin dolması ve sonraki düzenlemeler boyunca ilk hedef taslak kimliğini ve revizyonunu döndürür. Teslimat hâlâ onaylanmadıysa bir sonraki denetim için orijinal davetiyeyi saklayın. İptal edilmiş veya süresi dolmuş kullanılmayan bir davetiye için yeni bir teklif gerekir.

## İş akışları ve mevcut sınırları {#the-everyday-experience}

| İş akışı | 0.4.15 sürümünde kullanılabilir | Hâlâ uygulanması gerekenler |
| --- | --- | --- |
| Proje başlatma | Gereksinimleri tartışma, başlangıç şablonunun dosyalarını ve bağımlılıklarını inceleme ve Projeler bölümünde oluşturmayı onaylama | Bağımsız kabul ile yalıtılmış bir çalışma kopyasında (checkout) ajan düzenlemeleri |
| Mevcut bir projeyi değiştirme | Studio odasını açma, seçili metni ekleme, bir inceleyici atama ve sonucu kaydetme | Bir ajanın önerdiği yamayı çalışma ağacına uygulama |
| Bir işlemi otomatikleştirme | Çizge çizme, örneği önizleme, revizyonu inceleme ve teslimat alındılarını takip etme | Aynı düzenleyiciden başka bir denetleyicinin çizgesini düzenleme ve etkinleştirme |
| Bir ağı (mesh) gözlemleme | Kayıtlı bir düğüm ve bağlama noktası (mount) seçme, boş alanı gözlemleme ve yeniden bağlandıktan sonra boşlukları inceleme | İzleme denetleyicisi tarafından hiç alınmamış örnekleri yeniden oynatma |
| Telefondan çalışma | Görevleri takip etmek ve önerileri incelemek için duyarlı (responsive) Console arayüzünü kullanma | Yerel mobil istemciler ve onaylı cihaz işlemleri |

## Temeller ve kalan işler {#implementation-baseline}

16 Kasım 2026 tarihinde [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
ve [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
revizyonları esas alınarak gözden geçirilmiştir. Aşağıdaki tablo o tarihteki mevcut uygulamayı açıklamaktadır. Yukarıdaki adım adım incelemeler ise daha sonra yayımlanan ekip odalarını, tur kapsamlı MCP'yi ve kalıcı akış gelen kutusunu anlatmaktadır.

| Mevcut uygulama | Yeniden kullanım | Bu tasarımın üretime alınabilmesi için giderilmesi gereken eksikler |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) ve Xec Pipeline | Graf doğrulama, yürütme, iptal, revizyon kontrolleri ve çalıştırma kayıtları | Yalnızca manuel tetikleyiciler; yeniden başlatma tamamlanmamış işleri kesintiye uğramış olarak işaretler; genel amaçlı dayanıklı bir iş akışı motoru değildir |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Veri aktarımı, bağımlılık sıralaması ve sahip olunan komut kapsamları | Görev durumu bellekte tutulur; JavaScript geri çağrıları (callback) otomatik olarak yeniden oynatılamaz |
| Omnitron sürüm ve yedekleme işlemleri | Kapsamlı planlar, artifact kimlikleri, seçili işlem günlükleri ve mutabakat | Keyfi harici etkiler için evrensel bir tam olarak bir kez (exactly-once) yürütme sözleşmesi yoktur |
| Netron, Titan ve Access | İletişim, yaşam döngüsü, yetkili (principal) ve ilke temel yapıları | Çalıştırma kapsamlı ajan yetkilendirmesi ve her araç sınırında yaptırım uygulanması |
| [MCP köprüsü](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Mevcut yerel operatör araçları | Kısıtlı bir ajan aracısı olarak kullanılmadan önce protokol yaşam döngüsü, doğrulama, iptal ve sınırlı eşzamanlılık özelliklerinin niteliklendirilmesi gerekir |
| Prism ve Lumen | Paylaşılan arayüz, etkileşimli dokümantasyon, yerel arama ve statik yayınlama | Ek iş akışı işlemleri için yerel mobil işleyiciler (renderer) ve görsel yazım araçları |

Bu revizyondaki MCP köprüsü sabit ve eski bir protokol ile sürüm bildirir,
başlatma bildirimini kendisi gönderir ve iptal bildirimlerini yok sayar.
Mevcut yerel operatör erişimi, yalıtılmış (sandboxed) bir ajan kimliği olarak
temsil edilmemelidir. Yetkilendirme ve yalıtım için tek yetkili kaynak
[ajan güvenliği tasarımı](./agents.md) olmaya devam eder; bu belge ikinci bir izin
sistemi tanımlamadan oluşturma, federasyon ve iş akışı semantiğini ekler.

## Koordinasyon ve otomasyon referansları {#reference-systems}

| Referans | Faydalı tasarım girdisi | Omnitron kararı |
| --- | --- | --- |
| [T3 Code mimarisi](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Sunucu sahipliğindeki çalışma alanları, paylaşılan istemci durumu, işlemsel (transactional) niyet ve etki yönetimi | Bu sınırları koru; Netron/Titan ve mevcut işlem modelini kullan |
| [T3 bağlantı çalışma zamanı](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Ortam başına tek bağlantı yaşam döngüsü; aktarım sağlığını veri güncelliğinden ayırma | Paylaşılan senkronizasyonu tekil görünümlere değil, Netron istemci katmanına yerleştir |
| [Impeccable](https://impeccable.style/docs/) | Ürün bağlamı, tasarım sistemi bağlamı, odaklı eleştiri ve deterministik tasarım kontrolleri | Yerleşik sürümlenmiş kalite rehberliği ile bağımsız kontroller; öznel değerlendirmeler etiketli yargı olarak kalır |
| [Claude Code ekipleri](https://code.claude.com/docs/en/agent-teams) | Bir lider, adlandırılmış ekip arkadaşları, görev listesi ve hedeflenmiş mesajlar | Her oda üyesi farklı bir yerel bağdaştırıcı ve sağlayıcı konuşması kullanabilir |
| [OpenAI ajan orkestrasyonu](https://openai.github.io/openai-agents-python/multi_agent/) | Uzmanlar çalışırken bir yöneticinin sorumluluğu elinde tutabilmesi | Bir atama grubunun sonuçlarını aynı lider için tek bir takip adımında topla |
| [AutoGen seçici ekipleri](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) ve [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Rol seçimi ve açık sonlandırma | Katılımı doğrulanmış kataloglara bağla ve alt işleri operatör isteği başına sınırla |
| [Node-RED kavramları](https://nodered.org/docs/user-guide/concepts) | Mesaj güdümlü akışlar, yeniden kullanılabilir alt akışlar ve anlaşılır bileşim | Tiplenmiş portlar ile açık kalıcılık, geri basınç (backpressure) ve etki ilkesi |
| [n8n kuyruk modu](https://docs.n8n.io/hosting/scaling/queue-mode/) | Giriş (ingress), kuyruğa alınan iş ve çalışanları (worker) ayırma | Sınırlı proje kuyrukları ve açık kabul mekanizması; yürütme Xec içinde kalır |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Açık ajan adımları, akış durumu ve insan kararları | Ajan adımları diğer giriş noktalarıyla aynı görev sözleşmesini ve doğrulayıcıyı kullanır |
| [Temporal yürütme](https://docs.temporal.io/workflow-execution) ve [Restate eylemleri](https://docs.restate.dev/foundations/actions) | Dayanıklı durum geçişleri ve kaydedilmiş harici sonuçlar | Sessizce başka bir yürütme servisi eklemeden açık dayanıklılık semantiğini benimse |

T3 Code gerçek [Expo/React Native mobil istemcilerine](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
ve bir [Electron masaüstü kabuğuna](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json) sahiptir.
[Ürün analitiği](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
ve [sunucu hesabı dosya sistemi sınırı](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
burada önerilen varsayılanlar değildir. Omnitron'un ajan çalışma alanı,
denetleyici hesabından ve diğer projelerden yalıtılmış olmalıdır. Bu tasarım
herhangi bir üçüncü taraf analitik servisi gerektirmez.

Bunlar kopyalanmak üzere seçilmiş bağımlılıklar değil, referans incelemeleridir. T3 Code
[MIT lisanslıdır](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
Impeccable'ın [Apache-2.0 lisansı](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
ve bildirimleri yeniden kullanılan materyaller için geçerlidir. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
ve [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) bileşene göre
değişen lisanslama sınırlarına sahiptir. Herhangi bir kod yeniden kullanımı, dosyaya
özgü lisans incelemesi yapılmasını ve bildirimlerin korunmasını gerektirir.

## Tek yürütme yolu {#one-execution-path}

```mermaid
flowchart TB
  subgraph Clients["Engineer-owned clients"]
    Web["Prism web / desktop"]
    Mobile["Mobile client"]
    CLI["CLI / agent adapters"]
  end
  Netron["Netron contracts"]
  Policy["Policy and admission"]
  Journal[("Intent and evidence")]
  subgraph Workers["Isolated execution under Omnitron"]
    Agent["Agent worker"]
    Verifier["Independent verifier"]
    Xec["Xec execution"]
  end
  Targets["Scoped targets"]
  Web --> Netron
  Mobile --> Netron
  CLI --> Netron
  Netron --> Policy
  Policy -->|Commit intent before effects| Journal
  Journal -->|Admitted work| Workers
  Agent -->|Proposed tool call| Policy
  Verifier -->|Evidence| Journal
  Xec -->|Authorised effect| Targets
  Targets -->|Observed result| Journal
```

| Katman | Tek sorumluluk |
| --- | --- |
| Netron | Tiplenmiş aktarım, kimliği doğrulanmış istekler, abonelikler ve geri basınç (backpressure); harici protokoller sınırda (edge) uyarlanır |
| Titan ve Access | Servis yaşam döngüsü, yetkili (principal) aktarımı ve paylaşılan ilke değerlendirmesi |
| Xec Core/Ops | Yürütme kapsamları, iptal, hedefler, graf doğrulama ve yeniden kullanılabilir iş akışı yürütme temel yapıları |
| Omnitron | Projeler, yerleştirme, görev kabulü, dayanıklı orkestrasyon, işlem alındıları ve alana özgü mutabakat |
| Prism | Tutarlı çalışma tezgâhı denetimleri, graf düzenleme, inceleme yüzeyleri, erişilebilirlik ve paylaşılan tasarım belirteçleri (design token) |
| Lumen | Sürümlenmiş insan ve ajan dokümantasyonu, örnekler ve mühendislik rehberliği |
| Kysera/Titan Database | İşlemsel (transactional) depolar (repository) ve şema evrimi; sonradan eklenen ikinci bir kalıcılık katmanı yoktur |

Deterministik graf işlemlerini ve taşınabilir görev semantiğini Xec içinde tutun.
Omnitron bu motora kalıcılık, yetkili ve kaynak bağdaştırıcıları sağlar.
Tuval için ayrı, ajanlar için ayrı ve CLI için üçüncü bir yeniden deneme
zamanlayıcısı uygulamayın. Keyfi bir Xec betiğini güvenle yeniden oynatılabilir
bir iş akışı olarak yorumlamayın: bu, etkileri açıkça beyan edilmiş bir etkinliktir.

## Görev, çalıştırma, deneme ve etki {#task-run-attempt-and-effect}

Bir **görev** (task), hedeflenen sonucu ve kabul sözleşmesini sahiplenir. Bir **çalıştırma** (run),
tek bir planı, kaynak anlık görüntüsünü, ilkeyi ve bütçeyi sabitler. Bir **deneme** (attempt),
bir adımın tek bir yürütmesidir. Bir **etki** (effect), yeniden denemeler boyunca hedeflenen
tek bir harici değişikliği tanımlar. Sağlayıcı konuşması bir çalıştırmaya bağlanır;
yetkili çalıştırma durumu değildir.

Komut tekilleştirmeyi, beklenen revizyon kontrollerini, durum geçişini ve
giden kutusu (outbox) niyetini tek bir işlem (transaction) içinde kalıcı hale getirin.
Bir çalışan (worker), giden kutusu öğesini bir kiralama (lease) ve çitleme nesli
(fencing generation) altında devralır. Aynı aktör kapsamına ve yük özetine (payload digest)
sahip yinelenen bir komut kendi özgün alındısını döndürür; aynı kimliğe fakat farklı bir
yüke sahip komut ise reddedilir. Bu işlemin içinde asla harici G/Ç (I/O) gerçekleştirmeyin.

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Validated: contracts and policy pass
  Validated --> AwaitingApproval: policy requires a decision
  Validated --> Admitted: existing grant is sufficient
  AwaitingApproval --> Admitted: matching unexpired approval
  Admitted --> Running: worker claim committed
  Running --> Verifying: effects observed
  Verifying --> Succeeded: acceptance evidence passes
  Verifying --> Failed: criteria fail
  Running --> Waiting: durable timer, event or human input
  Waiting --> Running: accepted resume event
  Running --> Reconciling: outcome is unconfirmed
  Reconciling --> Verifying: result established
  Reconciling --> Blocked: evidence insufficient
  Running --> Cancelling: cancellation requested
  Cancelling --> Cancelled: termination confirmed
  Cancelling --> Reconciling: termination unconfirmed
```

İptal isteğinin gönderilmiş olması iptalin tamamlandığı anlamına gelmez. Telafi
(compensation), kendi sonucuna sahip yeni ve yetkilendirilmiş bir işlemdir; özgün
geçmişi silmez. Kaynağı geri yüklemek bir e-postayı, bir ödemeyi veya bir veritabanı
geçişini (migration) geri almaz. Kurtarma mekanizması, doğrulanmamış bir etkiyi
yeniden denemeden önce alıcının alındısını incelemelidir. Eşgüçlülük (idempotency)
veya mutabakat desteği yoksa, tam olarak bir kez yürütme vaadinde bulunmak yerine
bir karar verilmesi için durun.

## Dayanıklı kayıtlar ve protokol sınırları {#durable-records}

Aşağıdakiler önerilen anlamsal kayıtlardır; henüz dışa aktarılmış SDK tipleri değildir.
Çalışma zamanı şemalarını tek bir yerde tanımlayın ve TypeScript DTO'larını, CLI
formlarını, Console formlarını ve harici protokol bağdaştırıcılarını bunlardan türetin.

| Kayıt | Gerekli kimlik ve bağlamalar |
| --- | --- |
| Görev sözleşmesi | Görev kimliği, sorumlu yetkili, gereksinim revizyonu, kabul revizyonu, çalışma alanı ve veri ilkesi |
| Çalıştırma planı | Çalıştırma kimliği, görev revizyonu, kaynak/artifact özetleri, tiplenmiş adımlar, hedefler, ilke revizyonu ve bütçe rezervasyonu |
| Yetki (Grant) | Düzenleyen (issuer), özne, hedef kitle (audience), üst yetkilendirme, izin verilen işlemler/kaynaklar, son kullanma süresi ve iptal nesli |
| Karar | Plan özeti, aktör, karar, son kullanma süresi, tek kullanımlık nonce ve gerekli görev ayrılığı |
| Etki niyeti | Çalıştırma/adım/deneme kimlikleri, kararlı etki kimliği, alıcı, girdi özeti ve yeniden oynatma sınıfı |
| Alındı | Etki kimliği, alıcı kimliği, yetki nesli, gözlemlenen sonuç ve kanıt referansları |
| Olay (Event) | Akış kimliği, sıralı sıra numarası, şema sürümü, nedensellik/ilişkilendirme kimlikleri ve sınırlı yük referansı |
| Kanıt | Ölçüt kimliği, doğrulayıcı kimliği/sürümü, artifact/ortam özetleri, sonuç, tamlık ve saklanan artifact referansları |

Bir alındı, alıcısının gözlemlediğinden fazlasını kanıtlayamaz. Kabul edildi (accepted),
başlatıldı (started), başarılı oldu (succeeded), başarısız oldu (failed), iptal edildi
(cancelled) ve doğrulanmadı (unconfirmed) durumları için ayrı sonuçlar kullanın. Zaman
aşımını veya kaybolan bir yanıtı asla "etkisiz başarısız" (failed-with-no-effect)
durumuna indirgemeyin. Serileştirilmiş tam sayılar, zaman birimleri ve eksik/bilinmeyen
alanlar açık şemalara sahiptir. İstemciye gizli bilgileri (secret) göndermeden
yapılandırılmış hataları ve sınırlı tanı verilerini koruyun.

İlk protokolün inceleme (inspect), doğrulama (validate), hazırlama (prepare), kabul
(admit), gözlemleme (observe), iptal (cancel), mutabakat (reconcile) ve telafi
(compensate) işlemlerine ihtiyacı vardır. Salt okunur yöntemler iş başlatmaz.
Hazırlama işlemi kesin etkileri ve çözülmemiş gereksinimleri döndürür. Kabul işlemi
incelenen özeti güncel ilgili revizyonlarla atomik olarak karşılaştırır. Mutabakat
işlemi mevcut işlemi sorgular; gizlice başka bir çalıştırma oluşturmaz.

Görev/çalıştırma durumunu, kararları, komut alındılarını ve bekleyen etkileri mevcut
veritabanı soyutlaması üzerinden kalıcı hale getirin. Kaynak kiralamaları ve benzersizlik
kısıtlamaları eşzamanlı kabulü korur. Büyük günlükleri, medyayı ve artifact'leri
sıcak durum satırlarının dışında tutun; saklama ve erişim üst verileriyle birlikte
denetimli referanslar depolayın. Bütçe rezervasyonu görev ağacı boyunca işlemseldir
(transactional) ve bir ajanın tahminine göre değil, doğrulanmış tamamlanma üzerine iade
edilir. Aşırı yüklenmiş çalışanların kendi iptallerini engellememesi için kurtarma ve
tanı işlemleri için kapasite ayırın.

Abonelikler akış başına tutulan sıra numarasından devam eder ve sınırlı arabelleklere
sahiptir. Geçmiş sıkıştırıldığında açık bir anlık görüntü sınırı döndürün; bir istemci
eksik bir yeniden oynatmayı daha yeni bir projeksiyonla birleştirmemelidir. Veritabanı
yedeklemeleri, geri yükleme ve geçmiş sıkıştırma işlemleri; duyurulan saklama süresi
boyunca etkin yetkileri, bekleyen etkileri ve komut tekilleştirmesini korumalıdır.

## Görsel programlar ve kaynak kod aynı yapıttır {#visual-programs-and-source}

Taşınabilir iş akışı alt kümesi için sürümlenmiş ve şema doğrulamasından geçmiş tek bir ara temsil kullanın. Bu temsil; kararlı düğüm kimliklerini, tipli girdi/çıktı portlarını, bağımlılık kenarlarını, etki sınıfını, hedef referanslarını, zaman aşımlarını, yeniden deneme ve telafi (compensation) politikasını, yapıt sürümlerini ve sınırlandırılmış kaynak gereksinimlerini içerir. Tuval koordinatları yürütme anlamı taşıyan bir bilgi değil, sunum meta verisidir.

Bu alt kümenin üretilen bir TypeScript bildirimi ile görsel düzenleyici, anlam kaybı olmadan aynı temsil üzerinden çift yönlü dönüşebilmelidir. Keyfi (arbitrary) TypeScript kodu, açık girdi ve çıktılara sahip sabitlenmiş bir kod etkinliği olarak kalır; sessizce düzenlenebilir bir grafa tersine derlenmez. Desteklenmeyen yapılar hiçbir zaman yaklaşıklanmaz, olduğu gibi gösterilir.

Başlangıç düğümleri: girdi, tipli dönüşüm, dallanma, sınırlandırılmış paralel eşleme (bounded parallel map), Xec görevi, Netron işlemi, ajan görevi, doğrulama, insan kararı, zamanlayıcı ve çıktı. Döngüler bir yineleme veya süre bütçesi gerektirir. Birleştirme (join) semantiği tüm sonuçları, ilk başarılı sonucu ve çoğunluk (quorum) sonuçlarını ayırt eder. Hata ve iptal kenarları açıktır. Gizli bilgiler asla tuval metin alanlarında değil, sunucu tarafından çözümlenen referanslarda tutulur.

Bir akış revizyonu kabul edildikten sonra değiştirilemez hale gelir. Düzenleme yeni bir revizyon oluşturur. Etkin çalıştırmalar sabitlenmiş tanımlarını korur. Bekleyen bir çalıştırmanın yükseltilmesi veya taşınması, durum-şema uyumluluk kontrolleriyle yürütülen, incelemeden geçmiş bir işlemdir. Gelecekteki cron, webhook ve olay tetikleyicileri; yayınlanmadan önce kalıcı imleçler, tekilleştirme, kaçırılan tetikleme (misfire) politikası, saat dilimi/yaz saati uygulaması (DST) davranışı ve aşırı yük yönetimi gerektirir.

Düzenleyici; tuvale eşdeğer klavye erişimli bir adım listesi, tipli bağlantı hataları, geri alma/yineleme, okunabilir farklar ve adım başına kanıt sunar. Büyük graflar ayrıntıları isteğe bağlı olarak yükler. Mobil arayüz başlangıçta çalıştırmaları inceler ve kontrol eder; küçük bir ekran masaüstü tuvalini birebir kopyalamaya zorlanmaz.

[Otomasyon çalışma zamanı tasarımı](./workflow-runtime.md), bu paylaşılan temsil için veri ve kontrol semantiğini, bağlayıcı sözleşmelerini, zamanlamayı, hata ayıklamayı ve karşılaştırmalı kabul senaryolarını belirtir.

## Ajan federasyonu insan yetkisini izler {#agent-federation}

Her görevin sorumlu bir insanı veya açıkça yönetilen bir hizmet sorumlusu (service principal) vardır. Bir ajan yalnızca devredilebilir bir yetki dahilinde alt görev oluşturabilir. Alt görev; mevcut üst yetkinin, proje politikasının, izin verilen hedeflerin, çalıştırma kapsamının, geçerlilik süresinin ve kalan bütçenin kesişimini alır. Yetki devri izinleri artıramaz, bütçeleri sıfırlayamaz veya köken bilgisini (lineage) gizleyemez.

Her güven etki alanı kendi kabulünü kendisi doğrular. İmzalı mesajlar göndereni, alıcıyı, görev/çalıştırma kimliklerini, yük özetini, tek seferlik sayıyı (nonce) ve geçerlilik süresini bağlar. Uzak bir düğümün yetenek ilanı uyumluluğu tanımlar; bir erişim yetkisi değildir. Kayıtlı düğümler kimliği sabitler ve yeniden oynatma (replay) korumasını sürdürür. Yetki iptali ve ağ bölünmesi davranışları açıktır: yeni değişiklikler geçerli ve kabul edilebilir yetki gerektirir; halihazırda kabul edilmiş etkiler ise sınırlandırılmış tecrit (containment) gerektirir.

Eşzamanlılık çalışma alanı, yığın (stack) veya etkilenen diğer kaynak bazındadır. Bağımsız projeler eşzamanlı olarak ilerler. İki ajan aynı projenin çakışan revizyonlarını eşzamanlı olarak yükseltemez. Kilitleri tutarlı bir sırayla alın ve işleme (commit) sırasında compare-and-set kullanın; kuyruk çekişmesi görünür olmalıdır. Askıda kalan bir proje, filo çapında bir yayın kilidini elinde tutmamalıdır.

MCP araçları dışa açar, [ACP](https://agentclientprotocol.com/get-started/introduction) kodlama ajanlarını uyarlar ve [A2A](https://a2a-protocol.org/latest/specification/) harici görev birlikte çalışabilirliği sağlayabilir. Bunlar politika farkındalığına sahip bir bağdaştırıcıda sonlanır. Dahili iletişim Netron olarak kalır. Sağlayıcı belirteçleri, aktarım oturumları ve Omnitron yetenekleri birbirinden ayrı kimlik bilgileridir; hiçbiri diğerinin yerine geçecek şekilde doğrudan aktarılmaz.

## Gizlilik her kenara aittir {#privacy-on-each-edge}

Kaynak kod, günlükler, ekran görüntüleri, model bağlamı ve üretilen yapıtlar bir sahip, sınıflandırma ve izin verilen hedefler bilgisi taşır. Aynı politika model çağrıları, ajan yetki devri, yapıt yükleme, önizlemeler ve destek dışa aktarımları için de geçerlidir. Türetilen özetler, yetkili bir sansürleme/gizlilik kaldırma işlemi yeni bir izin verilen biçim oluşturmadıkça kaynak kısıtlamalarını korur.

Yerel modeller ve özel olarak barındırılan çıkarım (inference) birincil hedeflerdir. Bulut modeli; sağlayıcıyı, uç noktayı ve içerik kapsamını gösteren bilinçli bir dışa aktarım (egress) seçimidir. Yerel bir modelin başarısız olması görevini asla sessizce bir bulut sağlayıcısına aktarmaz. Çıkarım yerel olduğunda bile model çıktısı güvenilmez kabul edilir.

Ajan işçileri arka plan sürecinin Unix soketini, Docker soketini, ana bilgisayar ev dizinini veya devralınan kimlik bilgisi deposunu değil, kapsamı belirlenmiş bir çalışma alanı ve aracılı (brokered) araçlar alır. Denetleyici hesabı olarak kısıtlamasız kabuk erişimi mantıksal proje izinlerini geçersiz kılar. Gerçek işçi ortamında ana bilgisayar bağlamalarını ve bildirilmemiş dışa aktarımı reddedin; sembolik bağlantı, alt süreç ve ağ kaçış yollarını test edin. İşletim sistemi ve kapsayıcı yalıtım desteği platform bazında raporlanmalıdır.

## Web, masaüstü ve mobil {#clients-and-devices}

Protokol şemalarını, senkronizasyonu, normalleştirilmiş etki alanı durumunu, komut kimliklerini ve hata semantiğini paylaşın. Her ortama sınırlı yeniden denemeler ve yeniden oynatma/anlık görüntü kurtarma özelliklerine sahip tek bir bağlantı sahibi verin. İstemciler bağlantı sağlığını ve veri güncelliğini ayrı ayrı gösterir. Ortam değiştirmek asla sessizce başka bir düğüme geri düşmez.

Web ve masaüstü Prism/MUI kullanır. Yerel (native) bir mobil işleyici, yerel platform kontrollerini kullanırken Prism'in belirteçlerini ve etkileşim sözleşmelerini paylaşmalıdır; MUI'nin DOM bileşenleri React Native bileşenleri değildir. Ayrı bir işleyici oluşturmadan önce paylaşılan davranışı ayıklayın. Masaüstü kabuğunu marka tercihiyle seçmek yerine ölçülen başlatma, bellek, güncelleme ve korumalı alan (sandbox) gereksinimleriyle değerlendirin.

Sunucu tarafı çalıştırmalar istemcinin kapanması veya uyku moduna geçmesi durumunda da devam eder. Çevrimdışı istemciler etiketlenmiş önbellek durumunu okuyabilir ve taslakları düzenleyebilir. Yıkıcı komutlar daha sonra yürütülmek üzere sessizce kuyruğa alınmaz. Bir telefondan verilen onay; sunucuda tam plan özetini, hedef revizyonu, çağıran yetkisini ve geçerlilik süresini yeniden doğrular.

Bildirimler kaynak kod veya gizli bilgiler değil, opak bir olay referansı içerir. APNs/FCM üzerinden yerel anlık bildirimler platform hizmetlerini ve meta veri maruziyetini beraberinde getirir; bunu isteğe bağlı yapın ve bu sınırı açıklayın. Özel dağıtımlar ön plan aboneliklerini veya açıkça yapılandırılmış özel bir bildirim rotasını kullanabilir.

**Bir mobil cihazı yönetmek**, **bir mobil istemciyi kullanmaktan** farklıdır. Kayıt ve cihaz yetenek bildirimi izin verilen işlemleri tanımlar. İşletim sistemi izinlerine ve onayına saygı gösterin; iOS, Android, masaüstü ve yönetilen cihaz API'leri birebir aynı kontrolü sunmaz. Desteklenmeyen cihaz işlemleri kullanılamaz durumda kalır.

## Kanıtların yeniden kullanımıyla hız {#speed-through-evidence-reuse}

Niteliklendirme kanıtı yalnızca test ettiği tam yapıt, bağımlılık kapanımı (dependency closure), doğrulayıcı sürümü ve ilgili yürütme ortamı için yeniden kullanılabilir. Bu kimlikleri sonuçla birlikte saklayın ve yalnızca etkilenen bağımlılık alt grafını geçersiz kılın. Değiştirilebilir bir çalışma ağacı hiçbir zaman mühürlenmiş bir yapıtla eşdeğer değildir. Geçerli hedef yetkisi, seçilen sürüm ve geri döndürülemez etkilere ilişkin kontroller kabul anında taze kalır.

Bir kez derleyin; içerik adresli yapıtları aktarın; doğrulanmış kurulu kapanımları yeniden kullanın; tekrarlanan taramalardan ve bağımlılık kopyalamalarından kaçının. Yedekleme işini gerçek veri değişikliğine ve gereken kurtarma noktasına göre planlayın. Güncellik ve tutarlılık politikasını koruyun; bir gecikme hedefine ulaşmak için yedeklemeleri devre dışı bırakmayın. Herhangi bir hizmet kesintisinden önce adayı hazırlayın.

Önerilen kıyaslama profili: bir yerel denetleyici, on bağımsız proje, 100 bekleyen çalıştırma, on etkin işçi, 10.000 saklanan işlem kaydı, yerel SSD ve ayrı ölçülmüş LAN/WAN yolları. Mevcut iddialar değil, başlangıç hedefleridir:

| Ölçüm | Kabul hedefi |
| --- | --- |
| Yerel önbellekli `--help` / `--version` | p95 100 ms altında; denetleyici veya paket ağacı taraması yok |
| Hazırlanmış bir yerel işlemi kabul etme | Açıkça gereken insan girdisi hariç p95 250 ms altında |
| Yerel girdiye kullanıcı arayüzü yanıtı | p95 100 ms altında; akış işleme etkileşimi engellememelidir |
| LAN üzerinde yeniden bağlanma ve güncellik sağlama | Sınırlı anlık görüntü boyutlarıyla p95 2 s altında |
| Bağımsız proje girişimi | Engellenen bir çalıştırma, ilgisiz kabullere genel bir serileştirme eklemez |
| Nitelikli küçük sürüm, kurulu adaydan düğüm kabulüne | Ayrı yedekleme, aktarım ve yeniden başlatma süreleriyle 1–5 dakika hedefi |

Soğuk ve sıcak ölçümleri, yük boyutlarını, donanımı, hataları ve zaman aşımlarını raporlayın. Yapay bir iyileşme üretmek için başarısız çalıştırmaları hariç tutmayın veya ön koşul işleri zamanlanan yolun dışına taşımayın.

## Hata ve uyumluluk kuralları {#failure-and-compatibility}

| Durum | Gereken davranış |
| --- | --- |
| İşçi talep etmeden önce kaybolursa | Başka bir uygun işçi değişmemiş niyeti (intent) talep edebilir |
| İşçi dağıtım sonrası kaybolursa | Kirasını (lease) izole edin (fence); yeniden dağıtmadan önce kararlı etki kimliğini uzlaştırın |
| Denetleyici kabulü işleyemezse | İşlenmemiş bu istekten hiçbir etki başlayamaz |
| İş sırasında veritabanı kullanılamaz hale gelirse | Yeni değişiklikleri kabul etmeyin; yapay başarı üretmeden uzlaştırma için gözlemlenen sonuçları saklayın |
| Bir düğüm bölünürse | Halihazırda kabul edilmiş işi sınırlandırın; özgün alıcıyı izole etmeden aynı idempotent olmayan etkiyi başka bir düğüme aktarmayın |
| İstemci veya model bağlantısı kesilirse | Sunucu sahipliğindeki iş ve bütçesi politikaya göre devam eder; aktarım yeniden bağlantısı yeni bir görev oluşturmaz |
| İki revizyon bir çalışma alanı için yarışırsa | Bir revizyonu compare-and-set ile uygulayın; diğeri yeni bir inceleme gereksinimiyle çakışma hatası alır |
| Çalışma zamanı veya şema değişirse | Etkinleştirmeden önce desteklenen sözleşmeleri ve geçişleri kontrol edin; uyumlu kurtarma yapıtlarını saklayın |
| Çalıştırma sırasında kâhin (oracle) değişirse | Sabitlenmiş çalıştırma ölçütlerini koruyun; yeni bir kabul politikası açık bir yeni değerlendirme gerektirir |
| Bir geri çağırma güvenli biçimde sürdürülemezse | Etkisini doğrulanmamış veya kesintiye uğramış olarak işaretleyin ve bildirilen uzlaştırmasını kullanın; keyfi kodu yeniden oynatmayın |

Hata enjeksiyonu geçitleri; kalıcı niyet, dağıtım, harici etki ve makbuz işleme arasındaki her sınırı kapsamalıdır. Bunları gecikmeli/sırası bozulmuş yanıtlar ve yinelenen mesajlar dahil olmak üzere gerçek alıcı ve işçiye karşı çalıştırın. Projeler arası yalıtım, iptal, yetki iptali ve bütçe testleri de eşzamanlılık altında çalışmalıdır. Yalnızca sahte (mock-only) bir geçiş yeterli değildir.

## Uygulama sırası ve yayın geçitleri {#implementation-order}

1. **Paylaşılan işlem temeli:** MCP yaşam döngüsünü ve kısıtlı kimliği nitelendirin, şemaları ve makbuzları merkezileştirin, kalıcı etki uzlaştırması ve kapsamlı zamanlama ekleyin. Hata enjeksiyonu testleri ajan yazma erişiminden önce gelir.
2. **Proje stüdyosu:** mevcut proje incelemesi ve bir yeni proje şablonu; yerel/özel model bağdaştırıcısı; yalıtılmış düzenleme, önizleme ve bağımsız kabul. Yürütme sözleşmesi olarak [doğrulama düzeneğini](./agent-harness.md) kullanın.
3. **Görsel otomasyon:** aynı taşınabilir Xec grafını Prism üzerinden kullanıma sunun; CLI ve tuval birebir aynı kanonik revizyonları ve sonuçları üretir.
4. **Federasyon:** bağımsız Omnitron düğümleri arasında alıcı kabulü, bütçe rezervasyonu, yetki iptali ve yeniden bağlanma testleri ekleyin. Kısıtlamasız uzak ajan yoktur.
5. **İstemciler:** önce paylaşılan web/masaüstü durumu, ardından yerel mobil inceleme, kararlar ve bildirimler; cihaz kontrolü doğrulanan yetenek bazında yayınlanır.

Her aşama, tanılama ve kurtarma özellikleriyle birlikte eksiksiz bir dikey yol sunar. Eksik bir sunucu sözleşmesini yalnızca istemci tarafı bir kontrolün arkasına gizlemeyin veya tamamlanmamış düğmeler yayınlamayın. Bu yetenekler geliştirilirken mevcut uygulama işlemleri kullanılabilir olmaya devam eder.

## Yayınlanacak sloganlar değil, kanıtlanacak fikirler {#ideas-to-prove}

- **Sonuca göre inceleme:** Önerilen bir değişiklik öncesinde etkilenen kaynakları,
  veri hedeflerini, kesinti süresini ve geri döndürülemez etkileri gösterin. Bu
  modeli yürütme sonrasında gerçek işlem makbuzuyla karşılaştırın.
- **Seçici yeniden doğrulama:** Gereksinimlerden yapıtlara ve kanıtlara
  uzanan bir bağımlılık grafiği tutun; böylece değişen bir değişmez, tam olarak
  ona bağlı olan kanıtları geçersiz kılsın. Geçersiz kılıcıyı kasıtlı olarak eksik
  bırakılmış kenarlarla test edin.
- **Gizli içeriğe sahip taşınabilir kanıt:** Başka bir düğüm, ham kaynak kodu veya
  günlükleri almadan yapıt kimliğini ve kabul kökenini doğrulayabilir.
  Kanıt gövdesine erişim ayrı bir izindir; imzalar kötü niyetli bir doğrulayıcının
  iddiasının doğruluğunu değil, kökenini kanıtlar.
- **Sınırlar içinde kazanılan otonomi:** Tekrarlanan başarılı değerlendirmeler,
  daha dar ve önceden onaylanmış bir uygulama planı önerebilir. Kendi başına
  asla yeni bir yetki vermez, doğrulama kaynağını (oracle) değiştirmez veya
  bütçeyi artırmaz.

Bunlar, yerleşik tekniklerin önerilen birleşimleridir. Değerleri daha basit bir
uygulamaya karşı ölçülmelidir; yenilik ve evrensel üstünlük varsayılmaz.
