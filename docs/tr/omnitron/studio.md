---
id: "tr/omnitron/studio"
slug: "/tr/docs/omnitron/studio"
title: "Agent Studio ve otomasyon"
description: "Bir lider modelle ekip oluşturun, yerel bağdaştırıcıları bağlayın, iş paylaşımı yapın ve akış düzenleyicide canlı otomasyon önerilerini inceleyin."
locale: "tr"
canonicalId: "omnitron/studio"
canonicalSha256: "66d632bab9451b8b"
---

# Agent Studio ve otomasyon {#agent-studio-and-automation}

:::info{title="Kullanılabilirlik"}
Omnitron 0.4.15; ekip odalarını, yerel abonelik bağlayıcılarını, görsel akış düzenleyiciyi ve oluşturmadan önce inceleyebileceğiniz proje başlangıç şablonlarını içerir. Denetleyiciler arası ajan yetkilendirmesi, yerel mobil istemciler ve cihaz işlemleri tasarım hedefleri arasındadır. [Sürüm notları](../community/changelog.md)
:::

`@omnitron-dev/omnitron/studio/mcp` giriş noktası, tur kapsamlı (turn-scoped) bir yerel araç uç noktası için `openStudioMcp` işlevini dışa aktarır. Bağlayıcı, çağrı işlevini ve iptal sinyalini (abort signal) sağlar. Hangi isteklerin yetkilendirileceğini oda ve yetkilendirilen turu belirler. [API dizini](../reference/api-index.mdx)

## Bir ekiple çalışın {#team-room}

Proje çalışma alanında **Agent Studio → New team** yolunu açın. Odaya bir ad verin. Oda aracı desteğine sahip bir lider seçin ve hangi diğer sağlayıcıların katılabileceğini belirleyin. Maksimum üye sayısını, yetkilendirme sayısını ve maliyet katmanını ayarlayın. İlk mesajı göndermeden önce boş ekibi inceleyebilirsiniz.

Kurulu bir bağdaştırıcıyı `omnitron studio connect <project> --account <id> --provider <name>` komutuyla bağlayın. Studio, seçilen hesap ve çalışma alanı için komutu gösterir. Kullanılabilirliklerini incelemek için denetleyicide `omnitron studio doctor` komutunu çalıştırın. Codex ve oturum açılmış desteklenen Claude Code kurulumları bir odaya liderlik edebilir. Antigravity, katı başsız (strict headless) bağdaştırıcısını kullanarak bir görevi tamamlayabilir. Yerleşik Kimi denetimi bir kurulumun mevcut olup olmadığını raporlar. Kimi'yi bir odada çalıştırmak için o kurulum adına nitelendirilmiş bir bağlayıcı gerekir.

Kendi çıkarım (inference) servisinizi bağlamak için denetleyicide yöneticisinin yetkisi altında bir bağlayıcı çalıştırın. Bağlayıcı `OmnitronStudio.connectAdapter` yöntemini çağırır ve modellerini tek bir Console hesabı ile projesi için `example.org/research` gibi bir ad altında duyurur. Oda araçları sağladığında onu lider olarak seçin veya iş atamadan önce **Team limits → Allowed adapters** altından etkinleştirin. Yeni bağlayıcılar eklendikçe mevcut ekipler onaylı sağlayıcılarını korur.

| Yapmak istediğiniz | Nerede yapılır | Neyi doğrulayabilirsiniz |
| --- | --- | --- |
| Tek bir üyeye soru göndermek | **Chat** bölümünde alıcıyı seçin | Günlük; göndereni, alıcıyı ve sağlayıcı sonucunu listeler |
| İşi iki model arasında bölmek | **Members → Add member**, ardından **Tasks**, ya da liderden görev devretmesini isteyin | Bağımsız atamalar, durum ve dönen sonuçlar |
| Üzerinde anlaşılan bir kısıtı korumak | **Memory → Add note** | Yazar ve revizyon bilgisi; notu daha önce başka biri düzenlediyse çakışma durumu dahil |
| Bir öneriyi otomasyona dönüştürmek | **Flows → Open in flow editor** | Özgün çalışma alanı, düzenlenebilir grafik, örnek olay ve önerilen teslimatlar |

Bir lider bağlı model kataloglarını inceleyebilir ve denetleyiciden nitelikli bir uzman atamasını isteyebilir. Model seçimi, odanın sağlayıcı ve fiyat sınırlarına uyar. Bir bağlayıcının duyurduğu model adı tek başına maliyeti veya yeteneği hakkında bilgi vermez. Atanan çalışanlar işlerini tamamladığında, sonuçları liderin kendi özgün sağlayıcı konuşmasında sentez yapabilmesi için erişilebilir hale gelir.

Ekip arkadaşları açıkça paylaşılan turları ve notları okuyabilir. Yerel abonelikler, sağlayıcı konuşmaları ve operatör oturumu gizli kalır. Bir öneriyi başka bir yöneticiye devretmek için odada **Submit for administrator review** seçeneğini seçin ve inceleme bağlantısını kopyalayın. Bu bağlantı, paylaşılan grafiği proje çalışma alanında açar. Yönetici, etkinleştirmeden önce parametrelerini ve örnek etkilerini inceleyebilir. [Disk alanı akışı oluşturun](./flows.md)

### Yerel bağlayıcı CLI'ı, model politikası ve özel bağdaştırıcılar {#studio-cli-and-model-policy}

Denetleyici ana makinesinden kurulu sağlayıcı CLI'larını inceleyin ve yerel bir abonelik bağdaştırıcısı bağlayın:

```bash
omnitron studio doctor [--provider <name>] [--binary <path>]
omnitron studio connect [project] \
  --account <id> --provider <name> \
  [--planning] [--binary <path>] [--model-policy policy.json] [--jobs 2]
```

- **Eşzamanlılık ve yük sınırları:** `--jobs` parametresi `1–8` arası eşzamanlı tur kabul eder (varsayılan `1` etkin; bağlayıcı başına çalışan ve kuyruktakiler dahil toplam `16` bekleyen tur). Tekil mesajlar ve eklenen metin parçaları `32 KiB` ile sınırlıdır. Kesintiye uğrayan turlar açık denetimler sunar: **Stop turn**, **Retry same request** ve **Withdraw request**.
- **Sorumluluklar ve model seçimi politikası:** her Studio ataması tek bir sorumluluk bildirir — `analyst` (`general`/`reasoning`), `engineer` (`code`), `reviewer` (`reasoning`/`code`) veya `operator` (`general`/`reasoning`). Bunlar beklenen çıktıyı (`analysis`, `patch`, `review`, `runbook`) belirler ve hiçbir zaman Omnitron RBAC'ın yerini almaz. `@omnitron-dev/omnitron/dto/services` paketinden dışa aktarılan tarayıcı uyumlu ortak yardımcılar (`assertStudioAssignment`, `selectStudioModel`, `studioRoleRequirements`, `studioCatalogFromListing`, `createStudioProviderInput`, `studioUsageReport`), otomatik seçim için açık bir `maxPrice` veya `maxCostTier` üst sınırı gerektirir, eşitlikleri kod noktası (code-point) sırasına göre model kimliğiyle çözer, eksik token veya ücret sayaçlarını `null` olarak korur (asla `0` yapmaz) ve yeniden denemede sessiz geri dönüşü (silent fallback) reddeder.
- **Özel sağlayıcı bağdaştırıcıları:** yerel bir yönetici süreci `UnixSocketTransport` üzerinden bağlanır, Studio çalışma alanı başına (hesap, proje ve dizin kapsamlı) ad alanlı bir sağlayıcı kimliği (örneğin `example.org/research`) altında en fazla `32` bağlı sağlayıcı kaydeder ve `OmnitronStudio` üzerinde `connectAdapter` → `nextTurn` → `heartbeat` → `finishTurn` → `disconnectAdapter` döngüsünü çalıştırarak `openStudioMcp` → `OmnitronStudio.teamTool` aracılığıyla tur kapsamlı araçlar sunar.

## Agent Studio'yu deneyin {#try-agent-studio}

1. Bir operatör veya yönetici olarak **Workspace → Agent Studio** bölümünü açın. Codex veya Antigravity'yi seçin. **Connection details** altından bağlantı komutunu kopyalayın ve aboneliğin sahibi olan işletim sistemi kullanıcısı olarak daemon ana makinesinde çalıştırın. Bu süreci çalışır durumda bırakın.
2. Sistem çalışma alanında **Plan a project** seçeneğini seçin. İşi ve gözlemleyebileceğiniz bir sonucu açıklayın. Örneğin, “Yerel bir denetimin sonucunu yarın inceleyebilmem için kaydet.” Analist; denetimin isteğe bağlı mı çalışacağı yoksa yerleşik bir servis mi gerektirdiği gibi eksik ayrıntıları sorar.
3. Öneri hazır olduğunda **Review project starter** bölümünü açın. Form; çalışma alanı hedefini, tam bağımlılıkları, komutları, etkileri ve kaynak dosyaları gösterir. Herhangi bir seçimi değiştirebilirsiniz. Plan değiştiğinde sunucu yeni bir inceleme türetir.
4. Bir yönetici, incelenen dosyaları yazmak ve kaydetmek için **Create project** seçeneğini seçebilir. Oluşturulan README dosyası kurulum ve ilk çalıştırma komutlarını içerir. Aynı form doğrudan **Projects** bölümünde de mevcuttur.

Mevcut kayıtlı bir proje için çalışma alanını seçin ve orada bir konuşma açın. Bağlayıcı, kurulu sağlayıcı CLI'ından modelleri keşfeder. Doğrudan bir model seçin veya görev ve bütçeye göre otomatik yönlendirme için nitelikli bir politika sağlayın. Tamamlanan her tur, sağlayıcının bildirdiği token sayılarını kaydeder. Özel bir geçici çalışma dizini konuşmayı proje dosyalarından ayırır. **Attach text**, seçilen metni düzenlenebilir isteme (prompt) ekler. Sağlayıcı, gönderilen metni abonenin hesabı üzerinden alır.

[Xec, Kysera ve bir servis seçimi](./projects.md#choose-a-project), her başlangıç şablonunun tam olarak ne çalıştırdığını açıklar.

## Bir akışı inceleme için başka bir denetleyiciye gönderin {#peer-flow-review}

Omnitron 0.4.15 bu iş akışını içerir. Her iki denetleyicinin de **Flows** özelliğini barındırması ve gönderen denetleyicinin alıcıyı kaydetmiş ve SSH ana makine anahtarını onaylamış olması gerekir.

Aktarım, **Manual input** ve **Local notification** düğümlerini içeren en fazla 64 KiB boyutundaki kayıtlı grafikleri kabul eder. Akış adını, düğümleri, bildirim metnini ve bağlantıları paylaşır. Studio mesajları, bellek ve sağlayıcı kimlik bilgileri kaynak denetleyicide kalır. Gizli bir Studio önerisi için yerel bir yöneticinin kayıtlı revizyonu açabilmesi amacıyla önce **Submit for administrator review** seçeneğini kullanın.

1. **Gönderen yönetici.** Kayıtlı akışı projesinde açın ve **Share with a controller** seçeneğini seçin. Alıcı düğümü seçin, grafiği inceleyin ve ardından **Prepare public offer** seçeneğini seçin. Genel teklifi (public offer) belirlediğiniz kanal üzerinden alıcı yöneticiye iletin.
2. **Alıcı yönetici.** Aynı ada sahip projede **Flows** bölümünü açın ve kaynak bir yığın (stack) kullanıyorsa aynı yığını seçin. **Receive a flow** seçeneğini seçin, teklifi yapıştırın ve aktarım kimliğini, kaynak kaydını ve grafik özetini (digest) göndericiyle doğrulayın. **Issue invitation** seçeneğini seçin ve genel daveti (public invitation) geri gönderin. Davet on dakika geçerlidir ve taslak ulaşana kadar **Revoke invitation** ile geri çekilebilir.
3. **Gönderen yönetici.** Daveti yapıştırın, alıcı kaydını doğrulayın ve **Send reviewed graph** seçeneğini seçin. Gönderici, şifrelenmiş grafiği göndermeden önce kimliği doğrulanmış Netron bağlantısı üzerinden daveti düzenleyen kurulumu doğrular. Her iki taraf da kendi proje kaydını denetler.
4. **Alıcı yönetici.** Özgün teklifi **Check incoming transfer** ile kullanın, ardından **Open received draft** seçeneğini seçin. Hedef, etkin olmayan tek bir taslağı ve alındısını birlikte kaydeder. Grafiği önizleyin ve yerel bir oturum altında etkinleştirmeyi ayrı olarak onaylayın. Artık her denetleyici kendi kopyasını bağımsız olarak düzenleyebilir ve işletebilir.

Yanıt kaybolursa özgün kayıtlı akışı yeniden açın, aynı düğümü seçin, özgün daveti yapıştırın ve **Check receipt** seçeneğini seçin. Bir kez kabul edildikten sonra aktarım; yeniden başlatmalar, davet süresinin dolması ve sonraki düzenlemeler boyunca ilk hedef taslak kimliğini ve revizyonunu döndürür. Teslimat hâlâ doğrulanmadıysa bir sonraki denetim için özgün daveti saklayın. Geri çekilmiş veya süresi dolmuş kullanılmayan bir davet yeni bir teklif gerektirir.

## İş akışları ve mevcut sınırları {#the-everyday-experience}

| İş akışı | 0.4.15 sürümünde mevcut | Hâlâ geliştirilmesi gerekenler |
| --- | --- | --- |
| Proje başlatma | Gereksinimleri tartışma, başlangıç şablonunun dosya ve bağımlılıklarını inceleme ve Projects altında oluşturmayı onaylama | Bağımsız kabul süreciyle yalıtılmış bir checkout içinde ajan düzenlemeleri |
| Mevcut bir projeyi değiştirme | Projenin Studio odasını açma, seçili metni ekleme, incelemeci atama ve sonucu kaydetme | Ajanın önerdiği yamayı çalışma ağacına (working tree) uygulama |
| Bir işlemi otomatikleştirme | Grafik çizme, örnek önizleme, revizyonu inceleme ve teslimat alındılarını takip etme | Başka bir denetleyicinin grafiğini aynı düzenleyiciden düzenleme ve etkinleştirme |
| Bir ağı (mesh) gözlemleme | Kayıtlı bir düğüm ve bağlama noktası (mount) seçme, boş alanı gözlemleme ve yeniden bağlandıktan sonra boşlukları inceleme | İzleme denetleyicisi tarafından hiç alınmamış örneklerin yeniden oynatılması |
| Telefondan çalışma | Görevleri takip etmek ve önerileri incelemek için duyarlı Console arayüzünü kullanma | Yerel mobil istemciler ve onaylı cihaz işlemleri |

## Temeller ve kalan işler {#implementation-baseline}

16 Kasım 2026 tarihinde [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
ve [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
üzerinden incelenmiştir. Tablo söz konusu tarihsel implementasyonu açıklar. Yukarıdaki adım adım incelemeler ise sonradan yayımlanan ekip odalarını, tur kapsamlı MCP'yi ve kalıcı akış gelen kutusunu açıklamaktadır.

| Mevcut implementasyon | Yeniden kullanım | Bu tasarımın yayımlanabilmesi için giderilmesi gereken açıklar |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) ve Xec Pipeline | Çizge doğrulama, yürütme, iptal, revizyon kontrolleri ve çalıştırma kayıtları | Yalnızca manuel tetikleyiciler; yeniden başlatma tamamlanmamış işi kesintiye uğramış olarak işaretler; dayanıklı ve genel amaçlı bir iş akışı motoru değildir |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Veri aktarımı, bağımlılık sıralaması ve sahiplenilmiş komut kapsamları | Görev durumu bellekte tutulur; JavaScript geri çağrıları otomatik olarak yeniden oynatılamaz |
| Omnitron sürüm ve yedekleme işlemleri | Kapsamlı planlar, artifact kimlikleri, seçili işlem günlükleri ve mutabakat | Genel harici etkiler için evrensel bir tam olarak bir kez (exactly-once) sözleşmesi yoktur |
| Netron, Titan ve Access | İletişim, yaşam döngüsü, sorumlu (principal) ve ilke yapı taşları | Çalıştırma kapsamlı ajan yetkilendirmesi ve her araç sınırında yaptırım uygulaması |
| [MCP bridge](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Mevcut yerel operatör araçları | Kısıtlı bir ajan aracısı olarak kullanılmadan önce protokol yaşam döngüsü, doğrulama, iptal ve sınırlı eşzamanlılık yeterlilikten geçirilmelidir |
| Prism ve Lumen | Paylaşılan kullanıcı arayüzü, etkileşimli dokümantasyon, yerel arama ve statik yayınlama | Yerel mobil işleyiciler ve ek iş akışı işlemleri için görsel yazım |

Söz konusu revizyondaki MCP köprüsü sabit ve daha eski bir protokol ile sürüm
bildirir, başlatma bildirimini kendisi gönderir ve iptal bildirimlerini yok
sayar. Mevcut yerel operatör erişimi, korumalı alana alınmış (sandboxed) bir
ajan kimliği olarak temsil edilmemelidir. Yetkilendirme ve izolasyon konusunda
yetkili kaynak [ajan güvenlik tasarımı](./agents.md) olmaya devam etmektedir; bu
belge ikinci bir izin sistemi tanımlamadan oluşturma, federasyon ve iş akışı
semantiğini ekler.

## Koordinasyon ve otomasyon referansları {#reference-systems}

| Referans | Faydalı tasarım girdisi | Omnitron kararı |
| --- | --- | --- |
| [T3 Code mimarisi](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Sunucu tarafından sahiplenilen çalışma alanları, paylaşılan istemci durumu, işlemsel (transactional) niyet ve etki yönetimi | Bu sınırları koru; Netron/Titan ve mevcut işlem modelini kullan |
| [T3 bağlantı çalışma zamanı](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Ortam başına tek bağlantı yaşam döngüsü; aktarım sağlığını veri güncelliğinden ayır | Paylaşılan senkronizasyonu tekil görünümlere değil, Netron istemci katmanına yerleştir |
| [Impeccable](https://impeccable.style/docs/) | Ürün bağlamı, tasarım sistemi bağlamı, odaklanmış eleştiri ve deterministik tasarım kontrolleri | Yerleşik sürümlendirilmiş kalite rehberliği ve bağımsız kontroller; öznel eleştiriler etiketlenmiş değerlendirme olarak kalır |
| [Claude Code ekipleri](https://code.claude.com/docs/en/agent-teams) | Tek bir lider, adlandırılmış ekip arkadaşları, bir görev listesi ve muhatabına iletilen mesajlar | Her oda üyesi farklı bir yerel adaptör ve sağlayıcı oturumu (conversation) kullanabilir |
| [OpenAI ajan orkestrasyonu](https://openai.github.io/openai-agents-python/multi_agent/) | Uzmanlar çalışırken bir yönetici sorumluluğu elinde tutabilir | Bir görev grubunun sonuçlarını aynı lider için tek bir takip adımında topla |
| [AutoGen seçici ekipleri](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) ve [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Rol seçimi ve açık sonlandırma | Katılımı doğrulanmış kataloglara bağla ve operatör isteği başına alt işleri sınırla |
| [Node-RED kavramları](https://nodered.org/docs/user-guide/concepts) | Mesaj güdümlü akışlar, yeniden kullanılabilir alt akışlar ve anlaşılabilir bileşim | Tiplendirilmiş portlar ve açık kalıcılık, geri basınç (backpressure) ve etki ilkesi |
| [n8n kuyruk modu](https://docs.n8n.io/hosting/scaling/queue-mode/) | Girişi (ingress), kuyruğa alınan işleri ve worker'ları ayır | Sınırlı proje kuyrukları ve açık kabul (admission); yürütme Xec içinde kalır |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Açık ajan adımları, akış durumu ve insan kararları | Ajan adımları diğer giriş noktalarıyla aynı görev sözleşmesini ve doğrulayıcıyı kullanır |
| [Temporal yürütmesi](https://docs.temporal.io/workflow-execution) ve [Restate eylemleri](https://docs.restate.dev/foundations/actions) | Dayanıklı durum geçişleri ve kaydedilmiş harici sonuçlar | Sessizce başka bir yürütme servisi eklemeden açık dayanıklılık semantiğini benimse |

T3 Code, gerçek [Expo/React Native mobil istemcilerine](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
ve bir [Electron masaüstü kabuğuna](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json)
sahiptir. Ancak [ürün analitiği](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
ve [sunucu hesabı dosya sistemi sınırı](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
burada önerilen varsayılanlar değildir. Omnitron'un ajan çalışma alanı, denetleyici
(controller) hesabından ve diğer projelerden izole edilmelidir. Bu tasarım hiçbir
sağlayıcı analitik servisi gerektirmez.

Bunlar kopyalanmak üzere seçilmiş bağımlılıklar değil, referans incelemelerdir.
T3 Code [MIT lisanslıdır](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
Yeniden kullanılan materyaller için Impeccable'ın [Apache-2.0 lisansı](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
ve bildirimleri geçerlidir. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
ve [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md) bileşene
göre değişen lisans sınırlarına sahiptir. Herhangi bir kod yeniden kullanımı,
dosyaya özgü bir lisans incelemesi ve bildirimlerin korunmasını gerektirir.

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
| Netron | Tiplendirilmiş aktarım, kimliği doğrulanmış istekler, abonelikler ve geri basınç (backpressure); harici protokoller uç noktada uyarlanır |
| Titan ve Access | Servis yaşam döngüsü, sorumlu (principal) yayılımı ve paylaşılan ilke değerlendirmesi |
| Xec Core/Ops | Yürütme kapsamları, iptal, hedefler, çizge doğrulama ve yeniden kullanılabilir iş akışı yürütme yapı taşları |
| Omnitron | Projeler, yerleştirme, görev kabulü, dayanıklı orkestrasyon, işlem makbuzları (receipts) ve alana özgü mutabakat |
| Prism | Tutarlı çalışma tezgahı (workbench) kontrolleri, çizge düzenleme, inceleme yüzeyleri, erişilebilirlik ve paylaşılan tasarım belirteçleri (design tokens) |
| Lumen | Sürümlendirilmiş insan ve ajan dokümantasyonu, örnekler ve mühendislik rehberliği |
| Kysera/Titan Database | İşlemsel (transactional) depolar ve şema evrimi; geçici ikinci bir kalıcılık katmanı yok |

Deterministik çizge işlemlerini ve taşınabilir görev semantiğini Xec içinde
tutun. Omnitron bu motora kalıcılık, sorumlu (principal) ve kaynak adaptörleri
sağlar. Tuval (canvas) için bir yeniden deneme zamanlayıcısı, ajanlar için başka
bir tane ve CLI için üçüncü bir tane implemente etmeyin. Rastgele bir Xec
betiğini güvenle yeniden oynatılabilir bir iş akışı olarak yorumlamayın: bu,
beyan edilmiş etkilere sahip açık bir etkinliktir.

## Görev, çalıştırma, deneme ve etki {#task-run-attempt-and-effect}

Bir **görev (task)**, hedeflenen sonucu ve kabul sözleşmesini sahiplenir. Bir
**çalıştırma (run)**, tek bir planı, kaynak anlık görüntüsünü, ilkeyi ve bütçeyi
sabitler. Bir **deneme (attempt)**, bir adımın tek bir yürütmesidir. Bir
**etki (effect)**, yeniden denemeler boyunca hedeflenen tek bir harici
değişikliği tanımlar. Bir sağlayıcı oturumu (conversation) bir çalıştırmaya
bağlanır; yetkili çalıştırma durumu değildir.

Komut tekilleştirmesini (deduplication), beklenen revizyon kontrollerini, durum
geçişini ve giden kutusu (outbox) niyetini tek bir işlemde (transaction) kalıcı
hale getirin. Bir worker, bir giden kutusu öğesini kiralama (lease) ve çitleme
nesli (fencing generation) altında üstlenir. Aynı aktör kapsamı ve yük özetiyle
(payload digest) gelen yinelenen bir komut kendi özgün makbuzunu (receipt)
döndürür; aynı kimlikle fakat farklı bir yükle gelen komut reddedilir. Bu işlem
içinde asla harici G/Ç gerçekleştirmeyin.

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

İptalin istenmiş olması, iptalin tamamlandığı anlamına gelmez. Telafi
(compensation), kendi sonucuna sahip yeni ve yetkilendirilmiş bir işlemdir;
özgün geçmişi silmez. Kaynağı geri yüklemek bir e-postayı, ödemeyi veya
veritabanı geçişini (migration) geri almaz. Kurtarma işlemi, doğrulanmamış bir
etkiyi yeniden denemeden önce alıcının makbuzunu incelemelidir. Eşgüçlülük
(idempotency) veya mutabakat desteği olmadan, tam olarak bir kez (exactly-once)
yürütme sözü vermek yerine karar için durun.

## Dayanıklı kayıtlar ve protokol sınırları {#durable-records}

Aşağıdakiler önerilen semantik kayıtlardır; henüz dışa aktarılan SDK tipleri
değildir. Çalışma zamanı şemalarını bir kez tanımlayın ve TypeScript DTO'larını,
CLI formlarını, Console formlarını ve harici protokol adaptörlerini bunlardan
türetin.

| Kayıt | Gerekli kimlik ve bağlamalar |
| --- | --- |
| Görev sözleşmesi | Görev kimliği, sorumlu (principal), gereksinim revizyonu, kabul revizyonu, çalışma alanı ve veri ilkesi |
| Çalıştırma planı | Çalıştırma kimliği, görev revizyonu, kaynak/artifact özetleri (digest), tiplendirilmiş adımlar, hedefler, ilke revizyonu ve bütçe rezervasyonu |
| Yetki (Grant) | Düzenleyen (issuer), özne (subject), hedef kitle (audience), üst yetkilendirme, izin verilen işlemler/kaynaklar, son geçerlilik ve iptal nesli |
| Karar | Plan özeti, aktör, karar, son geçerlilik, tek kullanımlık nonce ve gereken görevler ayrılığı |
| Etki niyeti | Çalıştırma/adım/deneme kimlikleri, kararlı etki kimliği, alıcı, girdi özeti ve yeniden oynatma sınıfı |
| Makbuz (Receipt) | Etki kimliği, alıcı kimliği, yetki nesli, gözlemlenen sonuç ve kanıt referansları |
| Olay | Akış kimliği, sıralı sıra numarası, şema sürümü, nedensellik/ilişkilendirme kimlikleri ve sınırlı yük referansı |
| Kanıt | Ölçüt kimliği, doğrulayıcı kimliği/sürümü, artifact/ortam özetleri, sonuç, tamlık ve saklanan artifact referansları |

Bir makbuz, alıcısının gözlemlediğinden fazlasını kanıtlayamaz. Kabul edildi
(accepted), başlatıldı (started), başarılı oldu (succeeded), başarısız oldu
(failed), iptal edildi (cancelled) ve doğrulanmadı (unconfirmed) durumları için
ayrı sonuçlar kullanın. Zaman aşımını veya kaybolan bir yanıtı asla "etkisiz
başarısız" (failed-with-no-effect) durumuna indirgemeyin. Serileştirilmiş tam
sayılar, zaman birimleri ve eksik/bilinmeyen alanlar açık şemalara sahiptir.
İstemciye gizli anahtarlar (secrets) göndermeden yapılandırılmış hataları ve
sınırlı tanılamaları (diagnostics) koruyun.

İlk protokol inspect, validate, prepare, admit, observe, cancel, reconcile ve
compensate işlemlerine ihtiyaç duyar. Salt okunur yöntemler iş başlatmaz.
Prepare, tam etkileri ve çözülmemiş gereksinimleri döndürür. Admit, incelenen
özeti mevcut ilgili revizyonlarla atomik olarak karşılaştırır. Reconcile mevcut
işlemi sorgular; gizlice başka bir çalıştırma oluşturmaz.

Görev/çalıştırma durumunu, kararları, komut makbuzlarını ve bekleyen etkileri
mevcut veritabanı soyutlaması aracılığıyla kalıcı hale getirin. Kaynak
kiralamaları ve benzersizlik kısıtlamaları eşzamanlı kabulü (admission) korur.
Büyük günlükleri, medyayı ve artifact'leri sıcak durum satırlarının dışında
tutun; saklama ve erişim üstverileriyle kontrollü referanslar depolayın. Bütçe
rezervasyonu görev ağacı genelinde işlemseldir (transactional) ve bir ajanın
tahminine göre değil, onaylanmış tamamlanma üzerine iade edilir. Aşırı yüklenmiş
worker'ların kendi iptallerini engelleyememesi için kurtarma ve tanılama
amacıyla kapasite ayırın.

Abonelikler akış başına bir sıra numarasından devam eder ve sınırlı tamponlara
(buffer) sahiptir. Geçmiş sıkıştırıldığında (compacted) açık bir anlık görüntü
sınırı döndürün; bir istemci eksik bir yeniden oynatmayı daha yeni bir
projeksiyonla birleştirmemelidir. Veritabanı yedeklemeleri, geri yükleme ve
geçmiş sıkıştırma işlemleri; etkin yetkileri (grants), bekleyen etkileri ve
komut tekilleştirmesini duyurulan saklama ufku boyunca korumalıdır.

## Görsel programlar ve kaynak kod aynı yapıttır {#visual-programs-and-source}

Taşınabilir iş akışı alt kümesi için sürüm kontrollü, şema doğrulamalı tek bir ara gösterim kullanın. Bu gösterim; kararlı düğüm kimliklerini, tiplenmiş girdi/çıktı portlarını, bağımlılık kenarlarını, etki sınıfını, hedef referanslarını, zaman aşımlarını, yeniden deneme ve telafi politikasını, yapıt sürümlerini ve sınırlandırılmış kaynak gereksinimlerini içerir. Tuval koordinatları yürütülebilir bir anlam taşımaz; yalnızca sunum üst verisidir.

Bu alt kümeden üretilen bir TypeScript bildirimi ile görsel düzenleyici, anlam kaybı olmaksızın aynı gösterim üzerinden gidiş-dönüş (round-trip) dönüşebilmelidir. Rastgele TypeScript kodu, açık girdi ve çıktılara sahip sabitlenmiş bir kod etkinliği olarak kalır; sessizce düzenlenebilir bir grafa geri derlenmez. Desteklenmeyen yapılar oldukları gibi gösterilir, hiçbir zaman yaklaşıklanmaz.

Başlangıç düğümleri şunlardır: girdi, tiplenmiş dönüşüm, dallanma, sınırlandırılmış paralel eşleme, Xec görevi, Netron işlemi, ajan görevi, doğrulama, insan kararı, zamanlayıcı ve çıktı. Döngüler bir yineleme veya süre bütçesi gerektirir. Birleştirme (join) semantiği tümü, ilk başarılı ve çoğunluk (quorum) sonuçlarını birbirinden ayırır. Hata ve iptal kenarları açıkça belirtilir. Gizli bilgiler hiçbir zaman tuval metin alanlarında tutulmaz; sunucu tarafından çözümlenen referanslar kullanır.

Bir akış revizyonu kabul edildikten sonra değişmez (immutable) hale gelir. Düzenleme yapmak yeni bir revizyon oluşturur. Etkin çalıştırmalar sabitlenmiş tanımlarını korur. Beklemedeki bir çalıştırmanın yükseltilmesi veya taşınması, durum şeması uyumluluk denetimleri içeren, gözden geçirilmiş bir işlemdir. Gelecekteki cron, webhook ve olay tetikleyicileri; yayınlanmadan önce kalıcı imleçler, tekilleştirme, kaçırılan tetikleme (misfire) politikası, saat dilimi/yaz saati uygulaması (DST) davranışı ve aşırı yük yönetimi gerektirir.

Düzenleyici; tuvale eşdeğer klavye erişimli bir adım listesi, tiplenmiş bağlantı hataları, geri alma/yineleme, okunabilir farklar (diff) ve adım başına kanıt sunar. Büyük graflar ayrıntıları isteğe bağlı olarak yükler. Mobil arayüz başlangıçta çalıştırmaları inceler ve denetler; küçük bir ekran masaüstü tuvalini birebir üretmeye zorlanmaz.

[Otomasyon çalışma zamanı tasarımı](./workflow-runtime.md), bu paylaşılan gösterim için veri ve denetim semantiğini, bağlayıcı sözleşmelerini, zamanlamayı, hata ayıklamayı ve karşılaştırmalı kabul senaryolarını belirtir.

## Ajan federasyonu insan yetkisini izler {#agent-federation}

Her görevin sorumlu bir insanı veya açıkça yönetilen bir hizmet sorumlusu (service principal) vardır. Bir ajan yalnızca devredilebilir bir yetki kapsamında alt görev oluşturabilir. Alt görev; geçerli üst yetkinin, proje politikasının, izin verilen hedeflerin, çalıştırma kapsamının, geçerlilik süresinin ve kalan bütçenin kesişimini alır. Yetki devri izinleri artıramaz, bütçeleri sıfırlayamaz veya soy çizgisini gizleyemez.

Her güven etki alanı kendi kabulünü doğrular. İmzalanmış iletiler göndericiyi, alıcıyı, görev/çalıştırma kimliklerini, yük özetini (digest), tek kullanımlık sayıyı (nonce) ve son kullanma zamanını birbirine bağlar. Uzak bir düğümün yetenek bildirimi uyumluluğu tanımlar; bir erişim izni değildir. Kayıtlı düğümler kimliği sabitler ve tekrar saldırısı (replay) korumasını sürdürür. Yetki iptali ve ağ bölünmesi davranışı açıktır: yeni mutasyonlar geçerli ve kabul edilebilir bir yetki gerektirir; halihazırda kabul edilmiş etkiler ise sınırlandırılmış bir tecrit gerektirir.

Eşzamanlılık çalışma alanı, yığın (stack) veya etkilenen diğer kaynak başına uygulanır. Bağımsız projeler eşzamanlı olarak ilerler. İki ajan aynı projenin çakışan revizyonlarını aynı anda yükseltemez. Kilitleri tutarlı biçimde sıralayın ve kesinleştirme (commit) aşamasında compare-and-set kullanın; kuyruk çekişmesi görünür olmalıdır. Takılı kalan bir proje filo genelinde bir sürüm kilidini elinde tutmamalıdır.

MCP araçları kullanıma sunar, [ACP](https://agentclientprotocol.com/get-started/introduction) kodlama ajanlarını uyarlar ve [A2A](https://a2a-protocol.org/latest/specification/) harici görev birlikte çalışabilirliğini sağlayabilir. Bunların tümü politika farkındalığına sahip bir bağdaştırıcıda sonlanır. İç iletişim Netron üzerinden kalır. Sağlayıcı belirteçleri (token), aktarım oturumları ve Omnitron yetenekleri birbirinden ayrı kimlik bilgileridir; hiçbiri diğerinin yerine geçecek şekilde iletilmez.

## Gizlilik her kenara aittir {#privacy-on-each-edge}

Kaynak kod, günlükler, ekran görüntüleri, model bağlamı ve üretilen yapıtlar bir sahip, sınıflandırma ve izin verilen hedefler bilgisi taşır. Aynı politika model çağrıları, ajan yetki devri, yapıt yükleme, önizlemeler ve destek dışa aktarımları için de geçerlidir. Yetkili bir sansürleme/gizlilik derecesini kaldırma işlemi yeni bir izin verilen biçim oluşturmadığı sürece, türetilen özetler kaynak kısıtlamalarını korur.

Yerel modeller ve özel olarak barındırılan çıkarım (inference) ortamları birinci sınıf hedeflerdir. Bulut modeli; sağlayıcıyı, uç noktayı ve içerik kapsamını gösteren bilinçli bir dışa çıkış (egress) seçimidir. Yerel bir modelin başarısız olması görevini hiçbir zaman sessizce bir bulut sağlayıcısına aktarmaz. Çıkarım yerel olduğunda bile model çıktısına güvenilmez.

Ajan çalışanları (worker); arka plan sürecinin Unix soketini, Docker soketini, ana makine ev dizinini veya miras alınan kimlik bilgisi deposunu değil, kapsamı belirlenmiş bir çalışma alanını ve aracılı araçları alır. Denetleyici hesabıyla kısıtlamasız kabuk erişimi, mantıksal proje izinlerini geçersiz kılar. Gerçek çalışan ortamında ana makine bağlamalarını (mount) ve bildirilmemiş dışa çıkışları reddedin; sembolik bağ, alt süreç ve ağ kaçış yollarını test edin. İşletim sistemi ve konteyner yalıtım desteği platform bazında raporlanmalıdır.

## Web, masaüstü ve mobil {#clients-and-devices}

Protokol şemalarını, eşzamanlamayı, normalize edilmiş alan durumunu, komut kimliklerini ve hata semantiğini paylaşın. Her ortama, sınırlandırılmış yeniden denemelere ve tekrar oynatma/anlık görüntü kurtarmasına sahip tek bir bağlantı sahibi verin. İstemciler bağlantı sağlığını ve veri güncelliğini ayrı ayrı gösterir. Ortam değiştirmek hiçbir zaman sessizce başka bir düğüme geri düşmez.

Web ve masaüstü Prism/MUI kullanır. Yerel (native) bir mobil işleyici, yerel platform denetimlerini kullanırken Prism belirteçlerini ve etkileşim sözleşmelerini paylaşmalıdır; MUI'ın DOM bileşenleri React Native bileşenleri değildir. Ayrı bir işleyici oluşturmadan önce paylaşılan davranışı ayırıp çıkarın. Masaüstü kabuğunu marka tercihiyle seçmek yerine ölçülen başlatma, bellek, güncelleme ve korumalı alan (sandbox) gereksinimlerine göre değerlendirin.

Sunucu tarafındaki çalıştırmalar istemci kapandığında veya uyku moduna geçtiğinde de devam eder. Çevrimdışı istemciler etiketlenmiş önbellek durumunu okuyabilir ve taslakları düzenleyebilir. Yıkıcı komutlar daha sonra yürütülmek üzere sessizce kuyruğa alınmaz. Bir telefondan verilen onay, tam plan özetini, hedef revizyonu, çağıran yetkisini ve geçerlilik süresini sunucuda yeniden doğrular.

Bildirimler kaynak kod veya gizli bilgiler değil, opak bir olay referansı içerir. APNs/FCM üzerinden yerel anlık bildirimler platform hizmetlerini ve üst veri maruziyetini devreye sokar; bunu isteğe bağlı yapın ve söz konusu sınırı açıklayın. Özel dağıtımlar ön plan aboneliklerini veya açıkça yapılandırılmış özel bir bildirim rotasını kullanabilir.

**Bir mobil cihazı yönetmek**, **bir mobil istemciyi kullanmaktan** farklıdır. Kayıt ve cihaz yetenek bildirimi, izin verilen işlemleri tanımlar. İşletim sistemi izinlerine ve kullanıcı onayına saygı gösterin; iOS, Android, masaüstü ve yönetilen cihaz API'leri özdeş denetim sunmaz. Desteklenmeyen cihaz işlemleri kullanılamaz durumda kalır.

## Kanıtların yeniden kullanımıyla hız {#speed-through-evidence-reuse}

Yeterlilik kanıtı yalnızca test ettiği tam yapıt, bağımlılık kapanımı (closure), doğrulayıcı sürümü ve ilgili yürütme ortamı için yeniden kullanılabilir. Bu kimlikleri sonuçla birlikte saklayın ve yalnızca etkilenen bağımlılık alt grafını geçersiz kılın. Değiştirilebilir bir çalışma ağacı hiçbir zaman mühürlenmiş bir yapıtın yerine geçemez. Geçerli hedef yetkisi, seçilen sürüm ve geri döndürülemez etkilere ilişkin denetimler kabul anında taze tutulur.

Bir kez derleyin; içerik adresli yapıtları aktarın; doğrulanmış kurulu kapanımları yeniden kullanın; tekrarlanan taramalardan ve bağımlılık kopyalarından kaçının. Yedekleme işini gerçek veri mutasyonuna ve gereken kurtarma noktasına göre planlayın. Güncellik ve tutarlılık politikasını koruyun; bir gecikme hedefine ulaşmak için yedeklemeleri devre dışı bırakmayın. Herhangi bir hizmet kesintisinden önce adayı hazırlayın (stage).

Önerilen kıyaslama (benchmark) profili: bir yerel denetleyici, on bağımsız proje, 100 bekleyen çalıştırma, on etkin çalışan, 10.000 saklanan işlem kaydı, yerel SSD ve ayrı ayrı ölçülen LAN/WAN yolları. Bunlar mevcut iddialar değil, başlangıç hedefleridir:

| Ölçüm | Kabul hedefi |
| --- | --- |
| Yerel önbellekli `--help` / `--version` | p95 100 ms altında; denetleyici veya paket ağacı taraması yok |
| Hazırlanmış bir yerel işlemi kabul etme | Açıkça gereken insan girdisi hariç p95 250 ms altında |
| Yerel girdiye arayüz yanıtı | p95 100 ms altında; akış işleme etkileşimi engellememelidir |
| LAN üzerinde yeniden bağlanma ve güncelliği sağlama | Sınırlandırılmış anlık görüntü boyutlarıyla p95 2 sn altında |
| Bağımsız projeler arası etkileşim | Engellenmiş bir çalıştırma, ilgisiz kabullere genel bir sıralama yüklemez |
| Nitelikli küçük sürüm, kurulu adaydan düğüm kabulüne | Ayrı yedekleme, aktarım ve yeniden başlatma süreleriyle 1–5 dakika hedefi |

Soğuk ve sıcak ölçümleri, yük boyutlarını, donanımı, hataları ve zaman aşımlarını raporlayın. Yapay bir iyileştirme göstermek için başarısız çalıştırmaları hariç tutmayın veya ön koşul işlerini ölçülen sürenin dışına taşımayın.

## Hata ve uyumluluk kuralları {#failure-and-compatibility}

| Durum | Gereken davranış |
| --- | --- |
| Çalışan, talepten (claim) önce kaybolur | Uygun başka bir çalışan değişmemiş niyeti talep edebilir |
| Çalışan, dağıtım (dispatch) sonrasında kaybolur | Kiralamasını (lease) izole edin (fence); yeniden dağıtımdan önce kararlı etki kimliğini uzlaştırın |
| Denetleyici kabulü kesinleştiremez | Kesinleştirilmemiş bu istekten hiçbir etki başlatılamaz |
| İş sırasında veritabanı erişilemez olur | Yeni mutasyonları kabul etmeyin; yapay başarı üretmeden uzlaştırma için gözlemlenen sonuçları saklayın |
| Bir düğüm ağdan ayrılır (partitioned) | Halihazırda kabul edilmiş işi sınırlandırın; özgün alıcıyı izole etmeden aynı idempotent olmayan etkiyi başka bir düğüme aktarmayın |
| İstemci veya model bağlantısı kesilir | Sunucu sahipliğindeki iş ve bütçesi politikaya göre devam eder; aktarımın yeniden bağlanması yeni bir görev oluşturmaz |
| İki revizyon aynı çalışma alanı için yarışır | Bir revizyonu compare-and-set ile kesinleştirin; diğeri yeni bir inceleme gereksinimiyle çakışma hatası alır |
| Çalışma zamanı veya şema değişir | Etkinleştirmeden önce desteklenen sözleşmeleri ve geçişleri (migration) denetleyin; uyumlu kurtarma yapıtlarını saklayın |
| Çalıştırma sırasında doğrulayıcı (oracle) değişir | Sabitlenmiş çalıştırma ölçütlerini koruyun; yeni bir kabul politikası açık ve yeni bir değerlendirme gerektirir |
| Bir geri çağrı (callback) güvenli biçimde sürdürülemez | Etkisini doğrulanmamış veya kesintiye uğramış olarak işaretleyin ve bildirilen uzlaştırmasını kullanın; rastgele kodu tekrar oynatmayın |

Hata enjeksiyonu kapıları; kalıcı niyet, dağıtım, harici etki ve alındı kesinleştirme arasındaki her sınırı kapsamalıdır. Bunları gecikmiş/sırası değişmiş yanıtlar ve yinelenen iletiler dahil olmak üzere gerçek alıcı ve çalışana karşı çalıştırın. Projeler arası yalıtım, iptal, yetki iptali ve bütçe testleri de eşzamanlılık altında çalıştırılmalıdır. Yalnızca sahte nesnelerle (mock) geçen bir test yeterli değildir.

## Uygulama sırası ve sürüm kapıları {#implementation-order}

1. **Paylaşılan işlem temeli:** MCP yaşam döngüsünü ve kısıtlı kimliği nitelendirin, şemaları ve alındıları merkezileştirin, kalıcı etki uzlaştırması ve kapsamlı zamanlama ekleyin. Hata enjeksiyonu testleri ajan yazma erişiminden önce gelir.
2. **Proje stüdyosu:** mevcut proje incelemesi ve bir yeni proje şablonu; yerel/özel model bağdaştırıcısı; yalıtılmış düzenleme, önizleme ve bağımsız kabul. Yürütme sözleşmesi olarak [doğrulama koşumunu](./agent-harness.md) kullanın.
3. **Görsel otomasyon:** aynı taşınabilir Xec grafını Prism üzerinden kullanıma sunun; CLI ve tuval özdeş kanonik revizyonlar ve sonuçlar üretir.
4. **Federasyon:** bağımsız Omnitron düğümleri arasında alıcı kabulü, bütçe rezervasyonu, yetki iptali ve yeniden bağlanma testleri ekleyin. Kısıtlamasız uzak ajan yoktur.
5. **İstemciler:** önce paylaşılan web/masaüstü durumu, ardından yerel mobil inceleme, kararlar ve bildirimler; cihaz denetimi doğrulanan yetenek başına yayınlanır.

Her aşama, tanılama ve kurtarma ile birlikte eksiksiz bir dikey yol sunar. Tamamlanmamış düğmeler yayınlamayın veya eksik bir sunucu sözleşmesini yalnızca istemci tarafındaki bir denetimin arkasına gizlemeyin. Bu yetenekler geliştirilirken mevcut uygulama işlemleri kullanılabilir olmaya devam eder.

## Yayınlanacak sloganlar değil, kanıtlanacak fikirler {#ideas-to-prove}

- **Sonuçlara göre inceleme:** Önerilen bir değişiklik öncesinde etkilenen
  kaynakları, veri hedeflerini, kesinti süresini ve geri döndürülemez etkileri
  gösterin. Yürütme sonrasında bu modeli gerçek işlem alındısıyla karşılaştırın.
- **Seçici yeniden doğrulama:** Gereksinimlerden yapıtlara ve kanıtlara uzanan
  bir bağımlılık grafiği tutun; böylece değişen bir değişmez, tam olarak
  kendisine bağlı olan kanıtları geçersiz kılar. Geçersiz kılıcıyı kasıtlı
  olarak atlanmış kenarlarla test edin.
- **Gizli içerikli taşınabilir kanıt:** Başka bir düğüm, ham kaynak kodu veya
  günlükleri almadan yapıt kimliğini ve kabul kökenini doğrulayabilir. Kanıt
  gövdesine erişim ayrı bir izindir; imzalar kökeni kanıtlar, kötü niyetli
  bir doğrulayıcının iddiasının doğruluğunu değil.
- **Sınırlar içinde kazanılan özerklik:** Tekrarlanan başarılı
  değerlendirmeler, daha dar ve önceden onaylanmış bir çalıştırma rehberi
  önerebilir. Bu durum tek başına asla yeni bir yetki vermez, kâhini (oracle)
  değiştirmez veya bütçeyi artırmaz.

Bunlar, yerleşik tekniklerin önerilen birleşimleridir. Değerleri daha basit bir
uygulamayla kıyaslanarak ölçülmelidir; yenilik ve evrensel üstünlük varsayılmaz.
