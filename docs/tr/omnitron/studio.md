---
id: "tr/omnitron/studio"
slug: "/tr/docs/omnitron/studio"
title: "Agent Studio ve otomasyon"
description: "Lider bir modelle ekip oluşturun, yerel bağdaştırıcılar bağlayın, iş paylaşın ve canlı otomasyon önerilerini akış düzenleyicide inceleyin."
locale: "tr"
canonicalId: "omnitron/studio"
canonicalSha256: "0b2d8b47dd00480d"
---

# Agent Studio ve otomasyon {#agent-studio-and-automation}

:::info{title="Kullanılabilirlik"}
Omnitron 0.4.15; ekip odalarını, yerel abonelik bağlayıcılarını, görsel akış düzenleyiciyi ve oluşturmadan önce inceleyebileceğiniz proje başlangıçlarını içerir. Denetleyiciler arası ajan yetkilendirmesi, yerel mobil istemciler ve cihaz işlemleri tasarım hedefleridir. [Sürüm notları](../community/changelog.md)
:::

`@omnitron-dev/omnitron/studio/mcp` giriş noktası, tur kapsamlı bir yerel araç uç noktası için `openStudioMcp` işlevini dışa aktarır. Bağlayıcı, çağırma işlevini ve iptal sinyalini sağlar. Hangi isteklerin yetkilendirileceğini oda ve yetkilendirilmiş tur belirler. [API dizini](../reference/api-index.mdx)

## Bir ekiple çalışın {#team-room}

Proje çalışma alanında **Agent Studio → Yeni ekip** yolunu açın. Odaya bir ad verin. Oda aracı desteğine sahip bir lider seçin ve başka hangi sağlayıcıların katılabileceğini belirleyin. Azami üye sayısını, yetkilendirme sayısını ve maliyet katmanını ayarlayın. İlk mesajı göndermeden önce boş ekibi inceleyebilirsiniz.

Kurulu bir bağdaştırıcıyı `omnitron studio connect <project> --account <id> --provider <name>` komutuyla bağlayın. Studio, seçilen hesap ve çalışma alanı için komutu gösterir. Kullanılabilirliklerini denetlemek için denetleyicide `omnitron studio doctor` komutunu çalıştırın. Codex ve desteklenen oturum açmış Claude Code kurulumları bir odaya liderlik edebilir. Antigravity, katı başsız bağdaştırıcısını kullanarak bir görevi tamamlayabilir. Yerleşik Kimi denetimi bir kurulumun kullanılabilir olup olmadığını bildirir. Kimi'yi bir odada çalıştırmak, o kurulum için nitelendirilmiş bir bağlayıcı gerektirir.

Kendi çıkarım hizmetinizi bağlamak için denetleyicide yöneticisinin yetkisi altında bir bağlayıcı çalıştırın. Bağlayıcı `OmnitronStudio.connectAdapter` işlevini çağırır ve modellerini tek bir Console hesabı ve projesi için `example.org/research` gibi bir ad altında duyurur. Oda araçları sağladığında bunu lider olarak seçin ya da iş atamadan önce **Ekip sınırları → İzin verilen bağdaştırıcılar** altında etkinleştirin. Yeni bağlayıcılar eklendikçe mevcut ekipler onaylanmış sağlayıcılarını korur.

| Şunu yapmak istiyorsanız | Nerede yapabilirsiniz | Neyi doğrulayabilirsiniz |
| --- | --- | --- |
| Tek bir üyeye soru göndermek | **Sohbet** bölümünde alıcıyı seçin | Günlük, göndereni, alıcıyı ve sağlayıcı sonucunu adlandırır |
| İşi iki model arasında bölmek | **Üyeler → Üye ekle**, ardından **Görevler** veya liderden yetkilendirmesini isteyin | Bağımsız atamalar, durum ve döndürülen sonuçlar |
| Üzerinde anlaşılan bir kısıtı korumak | **Bellek → Not ekle** | Birisi notu önce düzenlediyse çakışma da dahil olmak üzere yazar ve revizyon |
| Bir öneriyi otomasyona dönüştürmek | **Akışlar → Akış düzenleyicide aç** | Özgün çalışma alanı, düzenlenebilir grafik, örnek olay ve önerilen teslimatlar |

Bir lider bağlı model kataloglarını inceleyebilir ve denetleyiciden nitelikli bir uzmanı ekibe dahil etmesini isteyebilir. Model seçimi odanın sağlayıcı ve fiyat sınırlarına uyar. Bir bağlayıcının duyurduğu model adı tek başına maliyeti veya becerisi hakkında bilgi vermez. Atanan çalışanlar işlerini tamamladığında, sonuçları özgün sağlayıcı konuşmasında sentez yapabilmesi için liderin erişimine açılır.

Ekip arkadaşları açıkça paylaşılan turları ve notları okuyabilir. Yerel abonelikler, sağlayıcı konuşmaları ve operatör oturumu gizli kalır. Bir öneriyi farklı bir yöneticiye devretmek için odada **Yönetici incelemesine gönder** seçeneğini seçin ve inceleme bağlantısını kopyalayın. Bağlantı, paylaşılan grafiği proje çalışma alanında açar. Yönetici, etkinleştirmeden önce parametrelerini ve örnek etkilerini inceleyebilir. [Disk alanı akışı oluşturun](./flows.md)

### Yerel bağlayıcı CLI, model ilkesi ve özel bağdaştırıcılar {#studio-cli-and-model-policy}

Kurulu sağlayıcı CLI'larını inceleyin ve denetleyici ana bilgisayarından yerel bir abonelik bağdaştırıcısı bağlayın:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Eşzamanlılık ve yük sınırları:** `--jobs`, `1–8` arası eşzamanlı turu kabul eder (varsayılan `1` etkin, `16` kuyrukta). Bireysel mesajlar ve eklenen metin parçacıkları `32 KiB` ile sınırlandırılmıştır. Kesintiye uğrayan turlar açık denetimler sunar: **Turu durdur**, **Aynı isteği yeniden dene** ve **İsteği geri çek**.
- **Sorumluluklar ve model seçimi ilkesi:** Her Studio ataması tek bir sorumluluk bildirir: `analyst` (`general`/`reasoning`), `engineer` (`code`), `reviewer` (`reasoning`/`code`) veya `operator` (`general`/`reasoning`). Bunlar beklenen çıktıyı (`analysis`, `patch`, `review`, `runbook`) belirler ve hiçbir zaman Omnitron RBAC'nin yerini almaz. `@omnitron-dev/omnitron/dto/services` içinden dışa aktarılan paylaşılan tarayıcı uyumlu yardımcılar (`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`, `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`), otomatik seçim için açık bir `maxPrice` veya `maxCostTier` üst sınırı gerektirir, eşitlikleri model kimliğinin kod noktası sırasına göre çözer, eksik belirteç veya ücret sayaçlarını `null` (asla `0` değil) olarak korur ve yeniden denemede sessiz geri dönüşü reddeder.
- **Özel sağlayıcı bağdaştırıcıları:** Yerel bir yönetici süreci `UnixSocketTransport` üzerinden bağlanır, ad alanı eklenmiş bir sağlayıcı kimliği (örneğin `example.org/research`) altında hesap başına en fazla `32` katalog duyurur ve `OmnitronStudio` üzerinde `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` → `disconnectAdapter` döngüsünü çalıştırarak `openStudioMcp` → `OmnitronStudio.teamTool` aracılığıyla tur kapsamlı araçlar sunar.

## Agent Studio'yu deneyin {#try-agent-studio}

1. Bir operatör veya yönetici olarak **Çalışma Alanı → Agent Studio** bölümünü açın. Codex veya Antigravity'yi seçin. **Bağlantı ayrıntıları** altında bağlantı komutunu kopyalayın ve daemon ana bilgisayarında aboneliğin sahibi olan işletim sistemi kullanıcısı olarak çalıştırın. Bu süreci çalışır durumda bırakın.
2. Sistem çalışma alanında **Proje planla** seçeneğini seçin. İşi ve gözlemleyebileceğiniz bir sonucu açıklayın. Örneğin, “Yerel bir denetimin sonucunu yarın inceleyebilmem için kaydet.” Analist, denetimin isteğe bağlı olarak mı çalışacağı yoksa yerleşik bir hizmete mi ihtiyaç duyacağı gibi eksik ayrıntıları sorar.
3. Öneri hazır olduğunda **Proje başlangıcını incele** seçeneğini açın. Form; çalışma alanı hedefini, tam bağımlılıkları, komutları, etkileri ve kaynak dosyaları gösterir. Herhangi bir seçimi değiştirebilirsiniz. Plan değiştiğinde sunucu yeni bir inceleme türetir.
4. Bir yönetici, incelenen dosyaları yazmak ve kaydetmek için **Proje oluştur** seçeneğini seçebilir. Oluşturulan README kurulum ve ilk çalıştırma komutlarını verir. Aynı form doğrudan **Projeler** içinde de mevcuttur.

Mevcut kayıtlı bir proje için çalışma alanını seçin ve orada bir konuşma açın. Bağlayıcı, kurulu sağlayıcı CLI'sından modelleri keşfeder. Açıkça bir model seçin ya da göreve ve bütçeye göre otomatik yönlendirme için nitelikli bir ilke sağlayın. Tamamlanan her tur, sağlayıcının bildirdiği belirteç sayılarını kaydeder. Özel bir geçici çalışma dizini konuşmayı proje dosyalarından ayırır. **Metin ekle**, seçili metni düzenlenebilir isteme ekler. Sağlayıcı, gönderilen metni abonenin hesabı üzerinden alır.

[Xec, Kysera ve bir hizmet seçme](./projects.md#choose-a-project) her başlangıcın tam olarak ne çalıştırdığını açıklar.

## İnceleme için başka bir denetleyiciye akış gönderin {#peer-flow-review}

Omnitron 0.4.15 bu iş akışını içerir. Her iki denetleyicinin de **Akışlar** özelliğini barındırması ve gönderen denetleyicinin alıcıyı kaydetmiş ve SSH ana bilgisayar anahtarını onaylamış olması gerekir.

Aktarım, **Manuel girdi** ve **Yerel bildirim** düğümleri içeren en fazla 64 KiB boyutundaki kayıtlı grafikleri kabul eder. Akış adını, düğümleri, bildirim metnini ve bağlantıları paylaşır. Studio mesajları, bellek ve sağlayıcı kimlik bilgileri kaynak denetleyicide kalır. Gizli bir Studio önerisi için yerel bir yöneticinin kaydedilen revizyonu açabilmesi adına önce **Yönetici incelemesine gönder** seçeneğini kullanın.

1. **Gönderen yönetici.** Projesinde kayıtlı akışı açın ve **Denetleyici ile paylaş** seçeneğini seçin. Alıcı düğümü seçin, grafiği inceleyin, ardından **Genel teklif hazırla** seçeneğini seçin. Genel teklifi belirlediğiniz kanal üzerinden alıcı yöneticiye verin.
2. **Alıcı yönetici.** Aynı ada sahip projede **Akışlar** bölümünü açın ve kaynak bir yığın kullanıyorsa aynı yığını seçin. **Akış al** seçeneğini seçin, teklifi yapıştırın ve aktarım kimliğini, kaynak kaydını ve grafik özetini gönderici ile doğrulayın. **Davet düzenle** seçeneğini seçin ve genel daveti geri gönderin. Davet on dakika boyunca geçerlidir ve taslak ulaşana kadar **Daveti iptal et** ile geri çekilebilir.
3. **Gönderen yönetici.** Daveti yapıştırın, alıcı kaydını doğrulayın ve **İncelenmiş grafiği gönder** seçeneğini seçin. Gönderici, şifrelenmiş grafiği göndermeden önce kimliği doğrulanmış Netron bağlantısı üzerinden düzenleyen kurulumu doğrular. Her iki taraf da kendi proje kaydını denetler.
4. **Alıcı yönetici.** Özgün teklifi **Gelen aktarımı denetle** ile kullanın, ardından **Alınan taslağı aç** seçeneğini seçin. Hedef, etkin olmayan tek bir taslağı ve alındı bilgisini birlikte kaydeder. Grafiği önizleyin ve yerel bir oturum altında etkinleştirmeyi ayrı olarak onaylayın. Her denetleyici artık kendi kopyasını bağımsız olarak düzenleyip çalıştırabilir.

Yanıt kaybolursa özgün kayıtlı akışı yeniden açın, aynı düğümü seçin, özgün daveti yapıştırın ve **Alındı bilgisini denetle** seçeneğini seçin. Kabul edildikten sonra bir aktarım, yeniden başlatmalar, davet süresinin dolması ve sonraki düzenlemeler boyunca ilk hedef taslak kimliğini ve revizyonunu döndürür. Teslimat hâlâ onaylanmadıysa bir sonraki denetim için özgün daveti saklayın. İptal edilmiş veya süresi dolmuş kullanılmayan bir davet yeni bir teklif gerektirir.

## İş akışları ve mevcut sınırları {#the-everyday-experience}

| İş akışı | 0.4.15 sürümünde mevcut | Hâlâ uygulanması gerekenler |
| --- | --- | --- |
| Bir proje başlatmak | Gereksinimleri tartışın, başlangıcın dosyalarını ve bağımlılıklarını inceleyin ve Projeler bölümünde oluşturmayı onaylayın | Bağımsız kabul ile yalıtılmış bir çalışma kopyasında ajan düzenlemeleri |
| Mevcut bir projeyi değiştirmek | Studio odasını açın, seçili metni ekleyin, bir inceleyici atayın ve sonucu kaydedin | Bir ajanın önerdiği yamayı çalışma ağacına uygulamak |
| Bir işlemi otomatikleştirmek | Bir grafik çizin, bir örneği önizleyin, revizyonu inceleyin ve teslimat alındı bilgilerini takip edin | Aynı düzenleyiciden başka bir denetleyicinin grafiğini düzenlemek ve etkinleştirmek |
| Bir ağı gözlemlemek | Kayıtlı bir düğüm ve bağlama noktası seçin, boş alanı gözlemleyin ve yeniden bağlandıktan sonra boşlukları inceleyin | İzleme denetleyicisi tarafından hiç alınmayan örnekleri yeniden oynatmak |
| Telefondan çalışmak | Görevleri takip etmek ve önerileri incelemek için duyarlı Console'u kullanın | Yerel mobil istemciler ve onaylı cihaz işlemleri |

## Temeller ve kalan çalışmalar {#implementation-baseline}

16 Kasım 2026 tarihinde [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
ve [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78) sürümlerine göre incelenmiştir.
Tablo, bu tarihsel uygulamayı açıklamaktadır. Yukarıdaki ayrıntılı incelemeler ise sonradan yayımlanan ekip odalarını, tur kapsamlı MCP'yi ve kalıcı akış gelen kutusunu açıklamaktadır.

| Mevcut uygulama | Yeniden kullanım | Bu tasarımın yayımlanabilmesi için kalan açıklar |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) ve Xec Pipeline | Çizge doğrulama, yürütme, iptal, revizyon kontrolleri ve çalıştırma kayıtları | Yalnızca manuel tetikleyiciler; yeniden başlatma tamamlanmamış işi kesintiye uğramış olarak işaretler; dayanıklı ve genel amaçlı bir iş akışı motoru değildir |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Veri aktarımı, bağımlılık sıralaması ve sahip olunan komut kapsamları | Görev durumu bellekte tutulur; JavaScript geri çağrıları otomatik olarak yeniden oynatılabilir değildir |
| Omnitron sürüm ve yedekleme işlemleri | Kapsamlı planlar, yapıt kimlikleri, seçili işlem günlükleri ve mutabakat | Keyfi harici etkiler için evrensel bir tam olarak bir kez sözleşmesi yoktur |
| Netron, Titan ve Access | İletişim, yaşam döngüsü, sorumlu ve ilke ilkelleri | Her araç sınırında çalıştırma kapsamlı ajan yetkilendirmesi ve uygulanması |
| [MCP köprüsü](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Mevcut yerel operatör araçları | Kısıtlı bir ajan aracısı olarak kullanılmadan önce protokol yaşam döngüsü, doğrulama, iptal ve sınırlı eşzamanlılığın nitelendirilmesi gerekir |
| Prism ve Lumen | Paylaşılan kullanıcı arayüzü, etkileşimli dokümantasyon, yerel arama ve statik yayınlama | Ek iş akışı işlemleri için yerel mobil oluşturucular ve görsel yazım |

Söz konusu revizyondaki MCP köprüsü sabit ve eski bir protokol ile sürüm bildirir,
başlatma bildirimini kendisi gönderir ve iptal bildirimlerini yoksayar.
Mevcut yerel operatör erişimi, yalıtılmış bir ajan kimliği olarak temsil edilmemelidir.
Yetkilendirme ve yalıtım için yetkili kaynak [ajan güvenlik tasarımı](./agents.md) olmaya devam etmektedir;
bu belge, ikinci bir izin sistemi tanımlamadan oluşturma, federasyon ve iş akışı semantiğini ekler.

## Koordinasyon ve otomasyon referansları {#reference-systems}

| Referans | Yararlı tasarım girdisi | Omnitron kararı |
| --- | --- | --- |
| [T3 Code mimarisi](https://github.com/pingdotgg/t3code/blob/0a842b222d57321996ca26cd10f7b7fb92aff78/docs/internals/overview.md) | Sunucunun sahip olduğu çalışma alanları, paylaşılan istemci durumu, işlemsel niyet ve etki yönetimi | Bu sınırları koru; Netron/Titan'ı ve mevcut işlem modelini kullan |
| [T3 bağlantı çalışma zamanı](https://github.com/pingdotgg/t3code/blob/0a842b222d57321996ca26cd10f7b7fb92aff78/docs/internals/connection-runtime.md) | Ortam başına tek bağlantı yaşam döngüsü; aktarım sağlığını veri tazeliğinden ayır | Paylaşılan senkronizasyonu tekil görünümlere değil, Netron istemci katmanına yerleştir |
| [Impeccable](https://impeccable.style/docs/) | Ürün bağlamı, tasarım sistemi bağlamı, odaklı eleştiri ve belirlenimci tasarım kontrolleri | Yerleşik sürümlü kalite rehberliği ile bağımsız kontroller; öznel eleştiri işaretlenmiş değerlendirme olarak kalır |
| [Claude Code ekipleri](https://code.claude.com/docs/en/agent-teams) | Bir lider, adlandırılmış ekip arkadaşları, görev listesi ve adreslenmiş mesajlar | Her oda üyesi farklı bir yerel bağdaştırıcı ve sağlayıcı konuşması kullanabilir |
| [OpenAI ajan orkestrasyonu](https://openai.github.io/openai-agents-python/multi_agent/) | Uzmanlar çalışırken bir yönetici sorumluluğu elinde tutabilir | Bir atama grubunun sonuçlarını aynı lider için tek bir takip adımında topla |
| [AutoGen seçici ekipleri](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) ve [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Rol seçimi ve açık sonlandırma | Katılımı doğrulanmış kataloglara bağla ve alt çalışmayı operatör isteği başına sınırla |
| [Node-RED kavramları](https://nodered.org/docs/user-guide/concepts) | Mesaj güdümlü akışlar, yeniden kullanılabilir alt akışlar ve anlaşılır bileşim | Tipli portlar ile açık kalıcılık, geri basınç ve etki ilkesi |
| [n8n kuyruk modu](https://docs.n8n.io/hosting/scaling/queue-mode/) | Girişi, kuyruğa alınmış işi ve çalışanları ayır | Sınırlı proje kuyrukları ve açık kabul; yürütme Xec içinde kalır |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Açık ajan adımları, akış durumu ve insan kararları | Ajan adımları diğer giriş noktalarıyla aynı görev sözleşmesini ve doğrulayıcısını kullanır |
| [Temporal yürütme](https://docs.temporal.io/workflow-execution) ve [Restate eylemleri](https://docs.restate.dev/foundations/actions) | Dayanıklı durum geçişleri ve kaydedilmiş harici sonuçlar | Sessizce başka bir yürütme servisi eklemeden açık dayanıklılık semantiğini benimse |

T3 Code'un gerçek [Expo/React Native mobil istemcileri](https://github.com/pingdotgg/t3code/blob/0a842b222d57321996ca26cd10f7b7fb92aff78/apps/mobile/package.json)
ve bir [Electron masaüstü kabuğu](https://github.com/pingdotgg/t3code/blob/0a842b222d57321996ca26cd10f7b7fb92aff78/apps/desktop/package.json) vardır.
[Ürün analitiği](https://github.com/pingdotgg/t3code/blob/0a842b222d57321996ca26cd10f7b7fb92aff78/docs/internals/product-analytics.md)
ve [sunucu hesabı dosya sistemi sınırı](https://github.com/pingdotgg/t3code/blob/0a842b222d57321996ca26cd10f7b7fb92aff78/docs/internals/environment-auth.md)
burada önerilen varsayılanlar değildir. Omnitron'un ajan çalışma alanı, denetleyici hesabından
ve diğer projelerden yalıtılmış olmalıdır. Bu tasarım herhangi bir sağlayıcı
analitik servisi gerektirmez.

Bunlar kopyalanmak üzere seçilmiş bağımlılıklar değil, referans incelemeleridir. T3 Code
[MIT lisanslıdır](https://github.com/pingdotgg/t3code/blob/0a842b222d57321996ca26cd10f7b7fb92aff78/LICENSE).
Impeccable'ın [Apache-2.0 lisansı](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
ve bildirimleri yeniden kullanılan materyaller için geçerlidir. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
ve [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md), bileşene göre
değişen lisans sınırlarına sahiptir. Herhangi bir kod yeniden kullanımı, dosyaya özgü
bir lisans incelemesi ve bildirimlerin korunmasını gerektirir.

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
| Netron | Tipli aktarım, kimliği doğrulanmış istekler, abonelikler ve geri basınç; harici protokoller sınırda uyarlanır |
| Titan ve Access | Servis yaşam döngüsü, sorumlu yayılımı ve paylaşılan ilke değerlendirmesi |
| Xec Core/Ops | Yürütme kapsamları, iptal, hedefler, çizge doğrulama ve yeniden kullanılabilir iş akışı yürütme ilkelleri |
| Omnitron | Projeler, yerleştirme, görev kabulü, dayanıklı orkestrasyon, işlem makbuzları ve alana özgü mutabakat |
| Prism | Tutarlı çalışma tezgahı kontrolleri, çizge düzenleme, inceleme yüzeyleri, erişilebilirlik ve paylaşılan tasarım belirteçleri |
| Lumen | Sürümlü insan ve ajan dokümantasyonu, örnekler ve mühendislik rehberliği |
| Kysera/Titan Database | İşlemsel depolar ve şema evrimi; amaca özel ikinci bir kalıcılık katmanı yoktur |

Belirlenimci çizge işlemlerini ve taşınabilir görev semantiğini Xec içinde tutun.
Omnitron bu motora kalıcılık, sorumlu ve kaynak bağdaştırıcıları sağlar.
Tuval için bir, ajanlar için başka bir, CLI için de üçüncü bir yeniden deneme zamanlayıcısı uygulamayın.
Keyfi bir Xec betiğini güvenli biçimde yeniden oynatılabilir bir iş akışı olarak yorumlamayın:
bu, beyan edilmiş etkilere sahip açık bir etkinliktir.

## Görev, çalıştırma, girişim ve etki {#task-run-attempt-and-effect}

Bir **görev**, hedeflenen sonucu ve kabul sözleşmesini sahiplenir. Bir **çalıştırma**, tek bir
planı, kaynak anlık görüntüsünü, ilkeyi ve bütçeyi sabitler. Bir **girişim**, bir adımın
tek bir yürütmesidir. Bir **etki**, yeniden denemeler boyunca hedeflenen tek bir harici değişikliği tanımlar.
Bir sağlayıcı konuşması bir çalıştırmaya bağlanır; yetkili çalıştırma durumu değildir.

Komut tekilleştirmesini, beklenen revizyon kontrollerini, durum geçişini ve
giden kutusu niyetini tek bir işlem içinde kalıcı hale getirin. Bir çalışan,
bir kiralama ve çit kuşağı altında bir giden kutusu öğesini sahiplenir. Aynı aktör kapsamına ve
yük özetine sahip yinelenen bir komut kendi özgün makbuzunu döndürür; farklı bir
yüke sahip aynı kimlik ise reddedilir. Bu işlemin içinde asla harici G/Ç gerçekleştirmeyin.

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

İptal isteğinin gönderilmesi, iptalin tamamlandığı anlamına gelmez. Telafi, kendi sonucuna sahip
yeni ve yetkili bir işlemdir; özgün geçmişi silmez. Kaynağı geri yüklemek bir e-postayı,
bir ödemeyi veya bir veritabanı geçişini geri almaz. Kurtarma mekanizması, doğrulanmamış bir
etkiyi yeniden denemeden önce alıcının makbuzunu incelemelidir. İdempotans veya mutabakat desteği
olmadan, tam olarak bir kez yürütme sözü vermek yerine karar için durun.

## Dayanıklı kayıtlar ve protokol sınırları {#durable-records}

Aşağıdakiler henüz dışa aktarılmış SDK tipleri değil, önerilen anlamsal kayıtlardır.
Çalışma zamanı şemalarını bir kez tanımlayın ve TypeScript DTO'larını, CLI formlarını,
Console formlarını ve harici protokol bağdaştırıcılarını bunlardan türetin.

| Kayıt | Gerekli kimlik ve bağlamalar |
| --- | --- |
| Görev sözleşmesi | Görev kimliği, sorumlu ilke, gereksinim revizyonu, kabul revizyonu, çalışma alanı ve veri ilkesi |
| Çalıştırma planı | Çalıştırma kimliği, görev revizyonu, kaynak/yapıt özetleri, tipli adımlar, hedefler, ilke revizyonu ve bütçe rezervasyonu |
| Yetki | Düzenleyen, özne, hedef kitle, üst yetkilendirme, izin verilen işlemler/kaynaklar, son geçerlilik ve iptal kuşağı |
| Karar | Plan özeti, aktör, karar, son geçerlilik, tek kullanımlık nonce ve gerekli görevler ayrılığı |
| Etki niyeti | Çalıştırma/adım/girişim kimlikleri, kararlı etki kimliği, alıcı, girdi özeti ve yeniden oynatma sınıfı |
| Makbuz | Etki kimliği, alıcı kimliği, yetki kuşağı, gözlemlenen sonuç ve kanıt referansları |
| Olay | Akış kimliği, sıralı dizi numarası, şema sürümü, nedensellik/korelasyon kimlikleri ve sınırlı yük referansı |
| Kanıt | Ölçüt kimliği, doğrulayıcı kimliği/sürümü, yapıt/ortam özetleri, sonuç, eksiksizlik ve saklanan yapıt referansları |

Bir makbuz, alıcısının gözlemlediğinden fazlasını kanıtlayamaz. Kabul edildi, başlatıldı,
başarılı oldu, başarısız oldu, iptal edildi ve doğrulanmadı için ayrı sonuçlar kullanın. Bir zaman
aşımını veya kaybolan yanıtı asla etkisiz başarısızlık durumuna indirgemeyin. Serileştirilmiş
tamsayılar, zaman birimleri ve mevcut olmayan/bilinmeyen alanlar açık şemalara sahiptir.
İstemciye gizli bilgileri göndermeden yapılandırılmış hataları ve sınırlı tanı verilerini koruyun.

İlk protokolün inceleme, doğrulama, hazırlama, kabul etme, gözlemleme, iptal etme,
mutabakat ve telafi işlemlerine ihtiyacı vardır. Salt okunur yöntemler çalışma başlatmaz.
Hazırlama, kesin etkileri ve çözülmemiş gereksinimleri döndürür. Kabul etme, incelenen özeti
mevcut ilgili revizyonlarla atomik olarak karşılaştırır. Mutabakat mevcut işlemi sorgular;
gizlice başka bir çalıştırma oluşturmaz.

Görev/çalıştırma durumunu, kararları, komut makbuzlarını ve bekleyen etkileri mevcut veritabanı
soyutlaması üzerinden kalıcı hale getirin. Kaynak kiralamaları ve benzersizlik kısıtlamaları eşzamanlı
kabulü korur. Büyük günlükleri, medyayı ve yapıtları sıcak durum satırlarının dışında tutun;
bunları saklama ve erişim meta verileriyle birlikte denetimli referanslar olarak depolayın.
Bütçe rezervasyonu görev ağacı genelinde işlemseldir ve bir ajanın tahminine göre değil,
onaylanmış tamamlanma üzerine iade edilir. Aşırı yüklenmiş çalışanların kendi iptallerini
engelleyememesi için kurtarma ve tanılamaya yönelik kapasite ayırın.

Abonelikler akış başına bir sıra numarasından devam eder ve sınırlı arabellekler kullanır.
Geçmiş sıkıştırıldığında açık bir anlık görüntü sınırı döndürün; bir istemci eksik bir yeniden
oynatmayı daha yeni bir projeksiyonla birleştirmemelidir. Veritabanı yedeklemeleri, geri yükleme
ve geçmiş sıkıştırma; duyurulan saklama ufku boyunca etkin yetkileri, bekleyen etkileri ve
komut tekilleştirmesini korumalıdır.

## Görsel programlar ve kaynak kod aynı artifakttır {#visual-programs-and-source}

Taşınabilir iş akışı alt kümesi için sürümlenmiş ve şema doğrulamalı tek bir ara temsil kullanın. Bu temsil; kararlı düğüm kimliklerini, tiplenmiş giriş/çıkış portlarını, bağımlılık kenarlarını, etki sınıfını, hedef referanslarını, zaman aşımlarını, yeniden deneme ve telafi politikasını, artifakt sürümlerini ve sınırlı kaynak gereksinimlerini içerir. Tuval koordinatları yürütülebilir bir anlam taşımaz, yalnızca sunum üst verisidir.

Bu alt kümenin üretilen bir TypeScript bildirimi ile görsel düzenleyici, anlam kaybı olmadan aynı ara temsil üzerinden çift yönlü dönüşüm yapabilmelidir. Rastgele TypeScript kodu, açık girişleri ve çıkışları olan sabitlenmiş bir kod etkinliği olarak kalır; sessizce düzenlenebilir bir grafa geri derlenmez. Desteklenmeyen yapılar oldukları gibi gösterilir, hiçbir zaman yaklaşıklanarak dönüştürülmez.

Başlangıç düğümleri şunlardır: giriş, tiplenmiş dönüşüm, dallanma, sınırlı paralel eşleme, Xec görevi, Netron işlemi, ajan görevi, doğrulama, insan kararı, zamanlayıcı ve çıkış. Döngüler bir yineleme veya süre bütçesi gerektirir. Birleştirme semantiği; tüm sonuçlar, ilk başarılı sonuç ve çoğunluk sonuçları arasında ayrım yapar. Hata ve iptal kenarları açıkça tanımlanır. Gizli veriler tuval metin alanlarında değil, sunucu tarafından çözümlenen referanslarda tutulur.

Bir akış revizyonu kabul edildikten sonra değiştirilemez. Düzenleme yapmak yeni bir revizyon oluşturur. Etkin çalıştırmalar sabitlenmiş tanımlarını korur. Bekleyen bir çalıştırmanın yükseltilmesi veya taşınması, durum şeması uyumluluk denetimleri içeren gözden geçirilmiş bir işlemdir. Gelecekteki cron, webhook ve olay tetikleyicileri; yayınlanmadan önce kalıcı imleçler, tekilleştirme, kaçırılan tetikleme politikası, saat dilimi/yaz saati uygulaması davranışı ve aşırı yük yönetimi gerektirir.

Düzenleyici; tuvale eşdeğer klavye erişimli bir adım listesi, tiplenmiş bağlantı hataları, geri alma/yineleme, okunabilir farklar ve adım bazlı kanıtlar sunar. Büyük graflar ayrıntıları isteğe bağlı olarak yükler. Mobil arayüz başlangıçta çalıştırmaları inceler ve denetler; küçük bir ekran masaüstü tuvalini birebir kopyalamaya zorlanmaz.

[Otomasyon çalışma zamanı tasarımı](./workflow-runtime.md), bu paylaşılan temsil için veri ve kontrol semantiğini, bağlayıcı sözleşmelerini, zamanlamayı, hata ayıklamayı ve karşılaştırmalı kabul senaryolarını tanımlar.

## Ajan federasyonu insan yetkisini izler {#agent-federation}

Her görevin sorumlu bir insanı veya açıkça yönetilen bir hizmet sorumlusu vardır. Bir ajan yalnızca devredilebilir bir yetki kapsamında alt görev oluşturabilir. Alt görev; mevcut üst yetkinin, proje politikasının, izin verilen hedeflerin, çalıştırma kapsamının, geçerlilik süresinin ve kalan bütçenin kesişimini devralır. Yetki devri izinleri artıramaz, bütçeleri sıfırlayamaz veya soy ağacını gizleyemez.

Her güven etki alanı kendi kabulünü doğrular. İmzalı mesajlar göndericiyi, alıcıyı, görev/çalıştırma kimliklerini, yük özetini, tek kullanımlık sayıyı ve son kullanma zamanını birbirine bağlar. Uzak bir düğümün yetenek bildirimi uyumluluğu tanımlar; bir erişim izni değildir. Kayıtlı düğümler kimliği sabitler ve tekrar saldırısı korumasını sürdürür. Yetki iptali ve ağ bölünmesi davranışı açıkça belirlenmiştir: yeni mutasyonlar güncel ve kabul edilebilir bir yetki gerektirir; halihazırda kabul edilmiş etkiler ise sınırlı bir tecrit gerektirir.

Eşzamanlılık çalışma alanı, yığın veya etkilenen diğer kaynak bazında yönetilir. Bağımsız projeler eşzamanlı olarak ilerler. İki ajan aynı projenin çakışan revizyonlarını eşzamanlı olarak yükseltemez. Kilitleri tutarlı biçimde sıralayın ve işleme anında karşılaştır-ve-ata yöntemini kullanın; kuyruk çekişmesi görünür olmalıdır. Askıda kalan bir proje filo genelinde bir sürüm kilidini tutmamalıdır.

MCP araçları dışa açar, [ACP](https://agentclientprotocol.com/get-started/introduction) kodlama ajanlarını uyarlar ve [A2A](https://a2a-protocol.org/latest/specification/) harici görev birlikte çalışabilirliği sağlayabilir. Bunların tümü politika farkındalığına sahip bir bağdaştırıcıda sonlanır. İç iletişim Netron olarak kalır. Sağlayıcı belirteçleri, aktarım oturumları ve Omnitron yetkinlikleri birbirinden ayrı kimlik bilgileridir; hiçbiri diğerinin yerine geçecek şekilde iletilmez.

## Gizlilik her kenara aittir {#privacy-on-each-edge}

Kaynak kod, günlükler, ekran görüntüleri, model bağlamı ve üretilen artifaktlar bir sahip, sınıflandırma ve izin verilen hedefler bilgisi taşır. Aynı politika model çağrıları, ajan yetki devri, artifakt yüklemeleri, önizlemeler ve destek dışa aktarımları için de geçerlidir. Türetilen özetler, yetkili bir sansürleme veya gizlilik kaldırma işlemi yeni bir izin verilen biçim oluşturmadığı sürece kaynak kısıtlamalarını korur.

Yerel modeller ve özel olarak barındırılan çıkarım ortamları birinci sınıf hedeflerdir. Bulut modeli; sağlayıcıyı, uç noktayı ve içerik kapsamını gösteren bilinçli bir dışa çıkış tercihidir. Yerel bir modelin başarısız olması, görevini hiçbir zaman sessizce bir bulut sağlayıcısına aktarmaz. Çıkarım yerel olsa bile model çıktısı güvenilir kabul edilmez.

Ajan çalışanları, arka plan servisinin Unix soketini, Docker soketini, ana bilgisayar ev dizinini veya devralınan kimlik bilgisi deposunu değil, kapsamı belirlenmiş bir çalışma alanı ve aracılı araçlar alır. Denetleyici hesabı olarak kısıtlamasız kabuk erişimi, mantıksal proje izinlerini boşa çıkarır. Gerçek çalışan ortamında ana makine bağlamalarını ve bildirilmemiş dışa çıkışları reddedin; sembolik bağlantı, alt süreç ve ağ kaçış yollarını test edin. İşletim sistemi ve kapsayıcı yalıtım desteği platform bazında raporlanmalıdır.

## Web, masaüstü ve mobil {#clients-and-devices}

Protokol şemalarını, eşitlemeyi, normalleştirilmiş etki alanı durumunu, komut kimliklerini ve hata semantiğini paylaşın. Her ortama, sınırlı yeniden denemelere ve yeniden oynatma/anlık görüntü kurtarmasına sahip tek bir bağlantı sahibi verin. İstemciler bağlantı sağlığını ve veri güncelliğini ayrı ayrı gösterir. Ortam değiştirmek hiçbir zaman sessizce başka bir düğüme geri düşmez.

Web ve masaüstü Prism/MUI kullanır. Yerel bir mobil işleyici, yerel platform denetimlerini kullanırken Prism'in tasarım belirteçlerini ve etkileşim sözleşmelerini paylaşmalıdır; MUI'nin DOM bileşenleri React Native bileşenleri değildir. Ayrı bir işleyici oluşturmadan önce ortak davranışı ayrıştırın. Masaüstü kabuğunu yalnızca marka tercihiyle seçmek yerine ölçülmüş başlangıç, bellek, güncelleme ve korumalı alan gereksinimlerine göre değerlendirin.

Sunucu tarafındaki çalıştırmalar istemci kapansa veya uyku moduna geçse bile yaşamaya devam eder. Çevrimdışı istemciler etiketlenmiş önbellek durumunu okuyabilir ve taslakları düzenleyebilir. Yıkıcı komutlar daha sonra yürütülmek üzere sessizce kuyruğa alınmaz. Telefondan verilen onay; sunucuda tam plan özetini, hedef revizyonu, çağıran yetkisini ve geçerlilik süresini yeniden doğrular.

Bildirimler kaynak kod veya gizli veriler değil, opak bir olay referansı içerir. APNs/FCM üzerinden yerel anlık bildirimler platform hizmetlerini devreye sokar ve üst veri maruziyetine yol açar; bunu isteğe bağlı yapın ve bu sınırı açıklayın. Özel dağıtımlar ön plan aboneliklerini veya açıkça yapılandırılmış özel bir bildirim rotasını kullanabilir.

**Bir mobil cihazı yönetmek**, **bir mobil istemci kullanmaktan** farklıdır. Kayıt işlemi ve cihaz yetenek bildirimi izin verilen işlemleri tanımlar. İşletim sistemi izinlerine ve kullanıcı onayına saygı gösterin; iOS, Android, masaüstü ve yönetilen cihaz API'leri birebir aynı denetimi sunmaz. Desteklenmeyen cihaz işlemleri kullanılamaz durumda kalır.

## Kanıtların yeniden kullanımıyla hız {#speed-through-evidence-reuse}

Yeterlilik kanıtı yalnızca test ettiği tam artifakt, bağımlılık kapanımı, doğrulayıcı sürümü ve ilgili yürütme ortamı için yeniden kullanılabilir. Bu kimlikleri sonuçla birlikte saklayın ve yalnızca etkilenen bağımlılık alt grafını geçersiz kılın. Değiştirilebilir bir çalışma ağacı hiçbir zaman mühürlenmiş bir artifakt ile eşdeğer tutulamaz. Güncel hedef yetkisi, seçili sürüm ve geri döndürülemez etkilerin denetimleri kabul anında taze tutulur.

Bir kez derleyin; içerik adreslemeli artifaktları aktarın; doğrulanmış kurulu kapanımları yeniden kullanın; tekrarlanan taramalardan ve bağımlılık kopyalarından kaçının. Yedekleme işini gerçek veri mutasyonuna ve gereken kurtarma noktasına göre planlayın. Güncellik ve tutarlılık politikasını koruyun; bir gecikme hedefine ulaşmak için yedeklemeleri devre dışı bırakmayın. Herhangi bir hizmet kesintisinden önce adayı hazırlayın.

Önerilen kıyaslama profili: bir yerel denetleyici, on bağımsız proje, bekleyen 100 çalıştırma, on etkin çalışan, saklanan 10.000 işlem kaydı, yerel SSD ve ayrı ölçülmüş LAN/WAN yolları. Bunlar mevcut iddialar değil, başlangıç hedefleridir:

| Ölçüm | Kabul hedefi |
| --- | --- |
| Yerel önbellekli `--help` / `--version` | p95 100 ms altında; denetleyici veya paket ağacı taraması yok |
| Hazırlanmış bir yerel işlemi kabul etme | Açıkça gereken insan girdisi hariç p95 250 ms altında |
| Yerel girdiye arayüz yanıtı | p95 100 ms altında; akış işleme etkileşimi engellememelidir |
| LAN üzerinde yeniden bağlanma ve güncelliği sağlama | Sınırlı anlık görüntü boyutlarıyla p95 2 s altında |
| Bağımsız proje girişimi | Engellenen bir çalıştırma ilgisiz kabullere küresel bir serileştirme eklemez |
| Nitelikli küçük sürüm, kurulu adaydan düğüm kabulüne | Ayrı yedekleme, aktarım ve yeniden başlatma süreleriyle 1–5 dakika hedefi |

Soğuk ve sıcak ölçümleri, yük boyutlarını, donanımı, hataları ve zaman aşımlarını raporlayın. Yapay bir iyileşme göstermek için başarısız çalıştırmaları dışlamayın veya ön koşul işlerini ölçülen yolun dışına taşımayın.

## Hata ve uyumluluk kuralları {#failure-and-compatibility}

| Durum | Gereken davranış |
| --- | --- |
| Çalışan üstlenmeden önce kaybolursa | Değişmemiş niyeti uygun başka bir çalışan üstlenebilir |
| Çalışan dağıtım sonrası kaybolursa | Kiralamasını yalıtın; yeniden dağıtmadan önce kararlı etki kimliğini uzlaştırın |
| Denetleyici kabulü işleyemezse | İşlenmemiş bu istekten hiçbir etki başlatılamaz |
| İş sırasında veritabanı erişilemez olursa | Yeni mutasyonları kabul etmeyin; yapay başarı üretmeden gözlemlenen sonuçları uzlaştırma için saklayın |
| Bir düğüm ağdan ayrılırsa | Halihazırda kabul edilmiş işi sınırlayın; özgün alıcıyı yalıtmadan aynı idempotent olmayan etkiyi başka bir düğüme aktarmayın |
| İstemci veya model bağlantısı kesilirse | Sunucu sahipliğindeki iş ve bütçesi politikaya göre devam eder; aktarım yeniden bağlantısı yeni bir görev oluşturmaz |
| İki revizyon bir çalışma alanı için yarışırsa | Bir revizyonu karşılaştır-ve-ata ile işleyin; diğeri yeni bir inceleme gereksinimiyle çakışma hatası alır |
| Çalışma zamanı veya şema değişirse | Etkinleştirmeden önce desteklenen sözleşmeleri ve geçişleri denetleyin; uyumlu kurtarma artifaktlarını saklayın |
| Çalıştırma sırasında kahin değişirse | Sabitlenmiş çalıştırma ölçütlerini koruyun; yeni bir kabul politikası açıkça yeni bir değerlendirme gerektirir |
| Bir geri çağırım güvenli biçimde sürdürülemezse | Etkisini doğrulanmamış veya kesintiye uğramış olarak işaretleyin ve bildirilen uzlaştırmayı kullanın; rastgele kodu yeniden yürütmeyin |

Hata enjeksiyonu kapıları; kalıcı niyet, dağıtım, harici etki ve alındı kaydı arasındaki her sınırı kapsamalıdır. Bunları gecikmiş/sırası bozulmuş yanıtlar ve yinelenen mesajlar dahil olmak üzere gerçek alıcı ve çalışana karşı çalıştırın. Projeler arası yalıtım, iptal, yetki iptali ve bütçe testleri de eşzamanlılık altında çalıştırılmalıdır. Yalnızca taklit bileşenlerle geçilen bir test yeterli değildir.

## Uygulama sırası ve sürüm kapıları {#implementation-order}

1. **Paylaşılan işlem temeli:** MCP yaşam döngüsünü ve kısıtlı kimliği nitelendirin, şemaları ve alındıları merkezileştirin, kalıcı etki uzlaştırması ve kapsamlı zamanlama ekleyin. Hata enjeksiyonu testleri ajan yazma erişiminden önce gelir.
2. **Proje stüdyosu:** mevcut proje incelemesi ve bir yeni proje şablonu; yerel/özel model bağdaştırıcısı; yalıtılmış düzenleme, önizleme ve bağımsız kabul. Yürütme sözleşmesi olarak [doğrulama koşumunu](./agent-harness.md) kullanın.
3. **Görsel otomasyon:** aynı taşınabilir Xec grafını Prism üzerinden sunun; CLI ve tuval birebir aynı kanonik revizyonları ve sonuçları üretir.
4. **Federasyon:** bağımsız Omnitron düğümleri arasında alıcı kabulü, bütçe ayırma, yetki iptali ve yeniden bağlanma testleri ekleyin. Kısıtlamasız uzak ajan yoktur.
5. **İstemciler:** önce paylaşılan web/masaüstü durumu, ardından yerel mobil inceleme, kararlar ve bildirimler; cihaz denetimi doğrulanan yetenek bazında yayınlanır.

Her aşama, tanılama ve kurtarma özellikleriyle eksiksiz bir dikey yol sunar. Tamamlanmamış düğmeler yayınlamayın veya eksik bir sunucu sözleşmesini yalnızca istemci tarafında yapılan bir denetimin arkasına gizlemeyin. Bu yetenekler geliştirilirken mevcut uygulama işlemleri kullanılabilir olmaya devam eder.

## Yayınlanacak sloganlar değil, kanıtlanacak fikirler {#ideas-to-prove}

- **Sonuca göre inceleme:** Önerilen bir değişiklik öncesinde etkilenen
  kaynakları, veri hedeflerini, kesinti süresini ve geri döndürülemez etkileri
  gösterin. Yürütme sonrasında bu modeli gerçek işlem makbuzuyla karşılaştırın.
- **Seçici yeniden doğrulama:** Değişen bir değişmezin tam olarak kendisine
  bağlı olan kanıtları geçersiz kılması için gereksinimlerden artifact'lara ve
  kanıtlara uzanan bir bağımlılık grafiği tutun. Geçersiz kılıcıyı kasıtlı
  olarak atlanmış kenarlarla test edin.
- **Gizli içeriğe sahip taşınabilir kanıt:** Başka bir düğüm, ham kaynağı
  veya günlükleri almadan artifact kimliğini ve kabul kökenini doğrulayabilir.
  Kanıt gövdesine erişim ayrı bir izindir; imzalar kötü niyetli bir
  doğrulayıcının iddiasının doğruluğunu değil, kökeni kanıtlar.
- **Sınırlar içinde kazanılan özerklik:** Tekrarlanan başarılı değerlendirmeler,
  daha dar kapsamlı ve önceden onaylanmış bir uygulama kılavuzu önerebilir.
  Tek başına asla yeni bir yetki vermez, oracle'ı değiştirmez veya bütçeyi
  artırmaz.

Bunlar, yerleşik tekniklerin önerilen birleşimleridir. Değerleri daha basit bir
uygulamayla kıyaslanarak ölçülmelidir; yenilik ve evrensel üstünlük
varsayılmaz.
