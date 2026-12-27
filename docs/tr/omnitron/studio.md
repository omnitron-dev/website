---
id: "tr/omnitron/studio"
slug: "/tr/docs/omnitron/studio"
title: "Agent Studio ve otomasyon"
description: "Lider bir modelle ekip oluşturun, yerel bağdaştırıcılar bağlayın, iş paylaşın ve canlı otomasyon önerilerini akış düzenleyicisinde inceleyin."
locale: "tr"
canonicalId: "omnitron/studio"
canonicalSha256: "b7313d14fbd492fa"
---

# Agent Studio ve otomasyon {#agent-studio-and-automation}

:::info{title="Kullanılabilirlik"}
Omnitron 0.4.15; ekip odalarını, yerel abonelik bağlayıcılarını, görsel akış düzenleyicisini ve oluşturmadan önce inceleyebileceğiniz proje başlangıç şablonlarını içerir. Denetleyiciler arası ajan yetkilendirmesi, yerel mobil istemciler ve cihaz işlemleri ise tasarım hedefleridir. [Sürüm notları](../community/changelog.md)
:::

`@omnitron-dev/omnitron/studio/mcp` giriş noktası, tur kapsamlı bir yerel araç uç noktası için `openStudioMcp` işlevini sunar. Bağlayıcı, çağırma işlevini ve iptal sinyalini sağlar. Hangi isteklerin yetkilendirileceğini oda ve odaya devredilen tur belirler. [API dizini](../reference/api-index.mdx)

## Bir ekiple çalışma {#team-room}

Proje çalışma alanında **Agent Studio → New team** yolunu açın. Odaya bir ad verin. Oda aracı desteğine sahip bir lider seçin ve hangi diğer sağlayıcıların katılabileceğini belirleyin. Maksimum üye sayısını, yetkilendirme sayısını ve maliyet kademesini ayarlayın. İlk mesajı göndermeden önce boş ekibi inceleyebilirsiniz.

Kurulu bir bağdaştırıcıyı `omnitron studio connect <project> --account <id> --provider <name>` komutuyla bağlayın. Studio, seçilen hesap ve çalışma alanı için komutu gösterir. Kullanılabilirliklerini denetlemek için denetleyici üzerinde `omnitron studio doctor` komutunu çalıştırın. Codex ve oturum açılmış desteklenen Claude Code kurulumları bir odaya liderlik edebilir. Antigravity, katı başsız (headless) bağdaştırıcısını kullanarak bir görevi tamamlayabilir. Yerleşik Kimi denetimi bir kurulumun mevcut olup olmadığını raporlar. Kimi'yi bir odada çalıştırmak için o kurulum için nitelendirilmiş bir bağlayıcı gerekir.

Kendi çıkarım servisinizi bağlamak için denetleyici üzerinde yöneticinin yetkisiyle bir bağlayıcı çalıştırın. Bağlayıcı `OmnitronStudio.connectAdapter` çağrısını yapar ve modellerini tek bir Console hesabı ve projesi için `example.org/research` gibi bir ad altında duyurur. Oda araçları sağlıyorsa lider olarak seçin ya da iş atamadan önce **Team limits → Allowed adapters** altında etkinleştirin. Yeni bağlayıcılar eklendikçe mevcut ekipler onaylı sağlayıcılarını korur.

| Yapmak istediğiniz | Nerede yapılır | Neyi doğrulayabilirsiniz |
| --- | --- | --- |
| Tek bir üyeye soru göndermek | **Chat** içinde alıcıyı seçin | Günlük; göndereni, alıcıyı ve sağlayıcı sonucunu belirtir |
| İşi iki model arasında bölmek | **Members → Add member**, ardından **Tasks** yolunu izleyin veya liderden yetkilendirmesini isteyin | Bağımsız atamalar, durum ve dönen sonuçlar |
| Üzerinde anlaşılan bir kısıtı korumak | **Memory → Add note** | Başkası notu daha önce düzenlediyse çakışma dahil olmak üzere yazar ve revizyon bilgisi |
| Bir öneriyi otomasyona dönüştürmek | **Flows → Open in flow editor** | Özgün çalışma alanı, düzenlenebilir çizge, örnek olay ve önerilen teslimatlar |

Bir lider bağlı model kataloglarını inceleyebilir ve denetleyiciden nitelikli bir uzmanı ekibe dahil etmesini isteyebilir. Model seçimi odanın sağlayıcı ve fiyat sınırlarına uyar. Bir bağlayıcının duyurduğu model adı tek başına maliyeti veya yeteneği hakkında bilgi vermez. Atanan çalışanlar işlerini tamamladığında, sonuçları liderin özgün sağlayıcı konuşmasında sentezlemesi için hazır hale gelir.

Ekip arkadaşları açıkça paylaşılan turları ve notları okuyabilir. Yerel abonelikler, sağlayıcı konuşmaları ve operatör oturumu gizli kalır. Bir öneriyi farklı bir yöneticiye devretmek için odada **Submit for administrator review** seçeneğini seçin ve inceleme bağlantısını kopyalayın. Bu bağlantı, paylaşılan çizgeyi proje çalışma alanında açar. Yönetici, etkinleştirmeden önce parametreleri ve örnek etkileri inceleyebilir. [Disk alanı akışı oluşturma](./flows.md)

## Agent Studio'yu deneyin {#try-agent-studio}

1. Operatör veya yönetici olarak **Workspace → Agent Studio** bölümünü açın. Codex veya Antigravity seçin. **Connection details** altında bağlantı komutunu kopyalayın ve daemon ana makinesinde aboneliğin sahibi olan işletim sistemi kullanıcısı olarak çalıştırın. Bu işlemi çalışır durumda bırakın.
2. Sistem çalışma alanında **Plan a project** seçeneğini seçin. İşi ve gözlemleyebileceğiniz bir sonucu açıklayın. Örneğin, “Yarın inceleyebilmem için yerel bir denetimin sonucunu kaydet.” Analist, denetimin isteğe bağlı mı çalışacağı yoksa yerleşik bir servis mi gerektirdiği gibi eksik ayrıntıları sorar.
3. Öneri hazır olduğunda **Review project starter** bölümünü açın. Form; çalışma alanı hedefini, tam bağımlılıkları, komutları, etkileri ve kaynak dosyaları gösterir. Herhangi bir seçimi değiştirebilirsiniz. Plan değiştiğinde sunucu yeni bir inceleme türetir.
4. Bir yönetici, incelenen dosyaları yazmak ve kaydetmek için **Create project** seçeneğini seçebilir. Oluşturulan README dosyası kurulum ve ilk çalıştırma komutlarını verir. Aynı form doğrudan **Projects** içinde de mevcuttur.

Mevcut kayıtlı bir proje için çalışma alanını seçin ve orada bir konuşma başlatın. Bağlayıcı, kurulu sağlayıcı CLI'ından modelleri keşfeder. Bir modeli açıkça seçin veya göreve ve bütçeye göre otomatik yönlendirme için nitelikli bir politika sağlayın. Tamamlanan her tur, sağlayıcının bildirdiği token sayılarını kaydeder. Özel bir geçici çalışma dizini konuşmayı proje dosyalarından ayırır. **Attach text**, seçilen metni düzenlenebilir isteme (prompt) ekler. Sağlayıcı, gönderilen metni abonenin hesabı üzerinden alır.

[Xec, Kysera ve bir servis seçme](./projects.md#choose-a-project), her başlangıç şablonunun tam olarak ne çalıştırdığını açıklar.

## İnceleme için başka bir denetleyiciye akış gönderme {#peer-flow-review}

Omnitron 0.4.15 bu iş akışını içerir. Her iki denetleyicinin de **Flows** barındırması ve gönderen denetleyicinin alıcıyı kaydetmiş ve SSH ana bilgisayar anahtarını onaylamış olması gerekir.

Aktarım, **Manual input** ve **Local notification** düğümlerini içeren en fazla 64 KiB boyutundaki kayıtlı çizgeleri kabul eder. Akış adını, düğümleri, bildirim metnini ve bağlantıları paylaşır. Studio mesajları, bellek ve sağlayıcı kimlik bilgileri kaynak denetleyicide kalır. Özel bir Studio önerisi için yerel bir yöneticinin kayıtlı revizyonu açabilmesi amacıyla önce **Submit for administrator review** seçeneğini kullanın.

1. **Gönderen yönetici.** Kayıtlı akışı projesinde açın ve **Share with a controller** seçeneğini seçin. Alıcı düğümü seçin, çizgeyi inceleyin ve ardından **Prepare public offer** seçeneğini seçin. Genel teklifi belirlediğiniz kanal üzerinden alıcı yöneticiye iletin.
2. **Alıcı yönetici.** Aynı ada sahip projede **Flows** bölümünü açın ve kaynak bir yığın kullanıyorsa aynı yığını seçin. **Receive a flow** seçeneğini seçin, teklifi yapıştırın ve aktarım kimliğini, kaynak kaydını ve çizge özetini (digest) göndericiyle doğrulayın. **Issue invitation** seçeneğini seçin ve genel daveti geri gönderin. Davet on dakika geçerlidir ve taslak ulaşana kadar **Revoke invitation** ile geri çekilebilir.
3. **Gönderen yönetici.** Daveti yapıştırın, alıcı kaydını doğrulayın ve **Send reviewed graph** seçeneğini seçin. Gönderici, şifrelenmiş çizgeyi göndermeden önce kimliği doğrulanmış Netron bağlantısı üzerinden daveti düzenleyen kurulumu doğrular. Her iki taraf da kendi proje kaydını denetler.
4. **Alıcı yönetici.** Özgün teklifi **Check incoming transfer** ile kullanın, ardından **Open received draft** seçeneğini seçin. Hedef, etkin olmayan tek bir taslağı ve alındısını birlikte kaydeder. Çizgeyi önizleyin ve yerel bir oturum altında etkinleştirmeyi ayrıca onaylayın. Artık her denetleyici kendi kopyasını bağımsız olarak düzenleyebilir ve işletebilir.

Yanıt kaybolursa özgün kayıtlı akışı yeniden açın, aynı düğümü seçin, özgün daveti yapıştırın ve **Check receipt** seçeneğini seçin. Kabul edildikten sonra bir aktarım; yeniden başlatmalar, davet süresinin dolması ve sonraki düzenlemeler boyunca ilk hedef taslak kimliğini ve revizyonunu döndürür. Teslimat hala doğrulanmadıysa bir sonraki denetim için özgün daveti saklayın. İptal edilmiş veya süresi dolmuş kullanılmayan bir davet yeni bir teklif gerektirir.

## İş akışları ve mevcut sınırları {#the-everyday-experience}

| İş akışı | 0.4.15 sürümünde mevcut | Henüz uygulanması gerekenler |
| --- | --- | --- |
| Proje başlatma | Gereksinimleri tartışma, başlangıç şablonunun dosyalarını ve bağımlılıklarını inceleme ve Projects içinde oluşturmayı onaylama | Bağımsız kabul ile yalıtılmış bir çalışma kopyasında ajan düzenlemeleri |
| Mevcut bir projeyi değiştirme | Projenin Studio odasını açma, seçilen metni ekleme, bir inceleyici atama ve sonucu kaydetme | Ajanın önerdiği yamayı çalışma ağacına uygulama |
| Bir işlemi otomatikleştirme | Çizge çizme, örnek önizleme, revizyonu inceleme ve teslimat alındılarını takip etme | Aynı düzenleyiciden başka bir denetleyicinin çizgesini düzenleme ve etkinleştirme |
| Bir ağı (mesh) gözlemleme | Kayıtlı bir düğüm ve bağlama noktası seçme, boş alanı gözlemleme ve yeniden bağlandıktan sonra boşlukları inceleme | İzleme denetleyicisi tarafından hiç alınmamış örnekleri yeniden oynatma |
| Telefondan çalışma | Görevleri takip etmek ve önerileri incelemek için duyarlı Console arayüzünü kullanma | Yerel mobil istemciler ve onaylı cihaz işlemleri |

## Temeller ve kalan işler {#implementation-baseline}

16 Kasım 2026 tarihinde [Omnitron `ea166e5a`](https://github.com/omnitron-dev/omni/commit/ea166e5af56e462941363729ebf381d7412adfa2)
ve [Xec `b2b6aab4`](https://github.com/xec-sh/xec/commit/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78)
sürümlerine göre incelenmiştir. Tablo bu geçmiş uygulamayı açıklar. Yukarıdaki adım adım kılavuzlar ise sonrasında yayımlanan ekip odalarını, tur kapsamlı MCP'yi ve kalıcı akış gelen kutusunu açıklar.

| Mevcut uygulama | Yeniden kullanım | Bu tasarımın yayımlanabilmesi için gereken eksikler |
| --- | --- | --- |
| [Omnitron PipelineService](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/services/pipeline.service.ts) ve Xec Pipeline | Çizge doğrulama, yürütme, iptal, revizyon denetimleri ve çalıştırma kayıtları | Yalnızca elle tetikleme; yeniden başlatma tamamlanmamış işi kesintiye uğramış olarak işaretler; dayanıklı, keyfi bir iş akışı motoru değildir |
| [Xec Workflow](https://github.com/xec-sh/xec/blob/b2b6aab4b4b0d321996ca26cd10f7b7fb92aff78/packages/ops/src/workflow/index.ts) | Veri aktarımı, bağımlılık sıralaması ve sahip olunan komut kapsamları | Görev durumu bellekte tutulur; JavaScript geri çağrıları otomatik olarak yeniden oynatılamaz |
| Omnitron sürüm ve yedekleme işlemleri | Kapsamlı planlar, yapıt (artifact) kimlikleri, seçili işlem günlükleri ve mutabakat | Keyfi harici etkiler için evrensel tam-bir-kez (exactly-once) sözleşmesi yoktur |
| Netron, Titan ve Access | İletişim, yaşam döngüsü, yetkili (principal) ve politika ilkeleri | Çalıştırma kapsamlı ajan yetkilendirmesi ve her araç sınırında yaptırım |
| [MCP bridge](https://github.com/omnitron-dev/omni/blob/ea166e5af56e462941363729ebf381d7412adfa2/apps/omnitron/src/mcp/mcp-bridge.ts) | Mevcut yerel operatör araçları | Kısıtlı bir ajan aracısı olarak kullanılmadan önce protokol yaşam döngüsü, doğrulama, iptal ve sınırlı eşzamanlılığın nitelendirilmesi gerekir |
| Prism ve Lumen | Paylaşılan kullanıcı arayüzü, etkileşimli dokümantasyon, yerel arama ve statik yayınlama | Ek iş akışı işlemleri için yerel mobil işleyiciler ve görsel yazım |

O revizyondaki MCP köprüsü sabit bir eski protokol ve sürüm duyurur, başlatma bildirimini
kendisi gönderir ve iptal bildirimlerini yok sayar. Mevcut yerel operatör erişimi,
korumalı alana (sandbox) alınmış bir ajan kimliği olarak temsil edilmemelidir.
[Ajan güvenlik tasarımı](./agents.md) yetkilendirme ve yalıtım konusunda yetkili
kaynak olmaya devam eder; bu belge ikinci bir izin sistemi tanımlamadan oluşturma,
federasyon ve iş akışı anlamlarını ekler.

## Koordinasyon ve otomasyon referansları {#reference-systems}

| Referans | Yararlı tasarım girdisi | Omnitron kararı |
| --- | --- | --- |
| [T3 Code mimarisi](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/overview.md) | Sunucu sahipliğinde çalışma alanları, paylaşılan istemci durumu, işlemsel niyet ve etki yönetimi | Bu sınırları koru; Netron/Titan ve mevcut işlem modelini kullan |
| [T3 bağlantı çalışma zamanı](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/connection-runtime.md) | Ortam başına tek bağlantı yaşam döngüsü; aktarım sağlığını veri güncelliğinden ayır | Paylaşılan senkronizasyonu tek tek görünümlere değil, Netron istemci katmanına yerleştir |
| [Impeccable](https://impeccable.style/docs/) | Ürün bağlamı, tasarım sistemi bağlamı, odaklı eleştiri ve deterministik tasarım kontrolleri | Yerleşik sürümlenmiş kalite rehberliği artı bağımsız kontroller; öznel eleştiriler etiketlenmiş değerlendirme olarak kalır |
| [Claude Code ekipleri](https://code.claude.com/docs/en/agent-teams) | Bir lider, adlandırılmış ekip arkadaşları, bir görev listesi ve hedeflenmiş mesajlar | Her oda üyesi farklı bir yerel bağdaştırıcı ve sağlayıcı konuşması kullanabilir |
| [OpenAI ajan orkestrasyonu](https://openai.github.io/openai-agents-python/multi_agent/) | Uzmanlar çalışırken yönetici sorumluluğu elinde tutabilir | Bir görevlendirme grubunun sonuçlarını aynı lider için tek bir takip adımında topla |
| [AutoGen seçici ekipleri](https://microsoft.github.io/autogen/stable/user-guide/agentchat-user-guide/selector-group-chat.html) ve [Google ADK](https://google.github.io/adk-docs/agents/multi-agents/) | Rol seçimi ve açık sonlandırma | Katılımı doğrulanmış kataloglara bağla ve operatör isteği başına alt işleri sınırla |
| [Node-RED kavramları](https://nodered.org/docs/user-guide/concepts) | Mesaj güdümlü akışlar, yeniden kullanılabilir alt akışlar ve anlaşılır bileşim | Tipli portlar ve açık kalıcılık, geri basınç (backpressure) ve etki politikası |
| [n8n kuyruk modu](https://docs.n8n.io/hosting/scaling/queue-mode/) | Giriş katmanını, kuyruğa alınan işi ve işleyicileri (worker) ayır | Sınırlı proje kuyrukları ve açık kabul; yürütme Xec içinde kalır |
| [Flowise Agentflow](https://docs.flowiseai.com/using-flowise/agentflowv2) | Açık ajan adımları, akış durumu ve insan kararları | Ajan adımları, diğer giriş noktalarıyla aynı görev sözleşmesini ve doğrulayıcıyı kullanır |
| [Temporal yürütmesi](https://docs.temporal.io/workflow-execution) ve [Restate eylemleri](https://docs.restate.dev/foundations/actions) | Dayanıklı durum geçişleri ve kaydedilmiş harici sonuçlar | Sessizce yeni bir yürütme servisi eklemeden açık dayanıklılık semantiğini benimse |

T3 Code gerçek [Expo/React Native mobil istemcilerine](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/mobile/package.json)
ve bir [Electron masaüstü kabuğuna](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/apps/desktop/package.json) sahiptir.
[Ürün analitiği](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/product-analytics.md)
ve [sunucu hesabı dosya sistemi sınırı](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/docs/internals/environment-auth.md)
burada önerilen varsayılanlar değildir. Omnitron'un ajan çalışma alanı, denetleyici
hesabından ve diğer projelerden yalıtılmış olmalıdır. Bu tasarım için herhangi bir
sağlayıcı analitik servisi gerekmez.

Bunlar kopyalanmak üzere seçilmiş bağımlılıklar değil, referans incelemeleridir. T3 Code
[MIT lisanslıdır](https://github.com/pingdotgg/t3code/blob/0a842b222d5732e12451484098e035429dc0f315/LICENSE).
Impeccable'ın [Apache-2.0 lisansı](https://github.com/pbakaus/impeccable/blob/d41d9860b0094dcb68030657da63461212835aaa/LICENSE)
ve bildirimleri yeniden kullanılan materyaller için geçerlidir. [n8n](https://github.com/n8n-io/n8n/blob/master/LICENSE.md)
ve [Flowise](https://github.com/FlowiseAI/Flowise/blob/main/LICENSE.md), bileşene göre
farklılık gösteren lisanslama sınırlarına sahiptir. Herhangi bir kod yeniden kullanımı,
dosyaya özgü lisans incelemesi ve bildirimlerin korunmasını gerektirir.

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
| Titan ve Access | Servis yaşam döngüsü, yetki sahibi (principal) yayılımı ve paylaşılan politika değerlendirmesi |
| Xec Core/Ops | Yürütme kapsamları, iptal, hedefler, graf doğrulama ve yeniden kullanılabilir iş akışı yürütme temel yapıları |
| Omnitron | Projeler, yerleşim, görev kabulü, dayanıklı orkestrasyon, işlem makbuzları ve alana özgü uzlaştırma (reconciliation) |
| Prism | Tutarlı çalışma tezgahı kontrolleri, graf düzenleme, inceleme yüzeyleri, erişilebilirlik ve paylaşılan tasarım belirteçleri (design tokens) |
| Lumen | Sürümlenmiş insan ve ajan dokümantasyonu, örnekler ve mühendislik rehberliği |
| Kysera/Titan Database | İşlemsel depolar (repository) ve şema evrimi; geçici ikinci bir kalıcılık katmanı yok |

Deterministik graf işlemlerini ve taşınabilir görev semantiğini Xec içinde tutun.
Omnitron, bu motora kalıcılık, yetki sahibi ve kaynak bağdaştırıcıları sağlar.
Tuval için bir, ajanlar için başka, CLI için üçüncü bir yeniden deneme zamanlayıcısı
uygulamayın. Rastgele bir Xec betiğini güvenle yeniden oynatılabilir bir iş akışı
olarak yorumlamayın: o, beyan edilmiş etkilere sahip açık bir aktivitedir.

## Görev, çalıştırma, deneme ve etki {#task-run-attempt-and-effect}

Bir **görev** (task), hedeflenen sonuca ve kabul sözleşmesine sahiptir. Bir
**çalıştırma** (run), tek bir planı, kaynak anlık görüntüsünü, politikayı ve bütçeyi
sabitler. Bir **deneme** (attempt), bir adımın tek bir yürütmesidir. Bir **etki**
(effect), yeniden denemeler boyunca amaçlanan tek bir harici değişikliği tanımlar.
Bir sağlayıcı konuşması çalıştırmaya eklenir; yetkili çalıştırma durumu değildir.

Komut tekilleştirmesini, beklenen revizyon kontrollerini, durum geçişini ve giden
kutusu (outbox) niyetini tek bir işlemde (transaction) kalıcı hale getirin. Bir
işleyici, giden kutusu öğesini bir kiralama (lease) ve çit nesli (fencing generation)
altında üstlenir. Aynı aktör kapsamına ve yük özetine (payload digest) sahip yinelenen
bir komut özgün makbuzunu döndürür; farklı bir yüke sahip aynı kimlik reddedilir. Bu
işlem içinde asla harici G/Ç gerçekleştirmeyin.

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

İptal talebi, iptalin tamamlandığı anlamına gelmez. Telafi (compensation), kendi
sonucuna sahip yeni ve yetkilendirilmiş bir işlemdir; özgün geçmişi silmez. Kaynağı
geri yüklemek bir e-postayı, ödemeyi veya veritabanı geçişini (migration) geri almaz.
Kurtarma işlemi, onaylanmamış bir etkiyi yeniden denemeden önce alıcının makbuzunu
incelemelidir. Eşgüçlülük (idempotency) veya uzlaştırma desteği olmadan, tam olarak
bir kez (exactly-once) yürütme sözü vermek yerine karar için durun.

## Dayanıklı kayıtlar ve protokol sınırları {#durable-records}

Aşağıdakiler önerilen semantik kayıtlardır, henüz dışa aktarılan SDK tipleri değildir.
Çalışma zamanı şemalarını bir kez tanımlayın ve TypeScript DTO'larını, CLI formlarını,
Console formlarını ve harici protokol bağdaştırıcılarını bunlardan türetin.

| Kayıt | Gerekli kimlik ve bağlamalar |
| --- | --- |
| Görev sözleşmesi | Görev kimliği, sorumlu yetki sahibi, gereksinim revizyonu, kabul revizyonu, çalışma alanı ve veri politikası |
| Çalıştırma planı | Çalıştırma kimliği, görev revizyonu, kaynak/artefakt özetleri, tipli adımlar, hedefler, politika revizyonu ve bütçe rezervasyonu |
| Yetki (Grant) | Düzenleyen, özne, hedef kitle, üst yetkilendirme devri, izin verilen işlemler/kaynaklar, geçerlilik sonu ve iptal nesli |
| Karar | Plan özeti, aktör, karar, geçerlilik sonu, tek kullanımlık nonce ve gerekli görev ayrılığı |
| Etki niyeti | Çalıştırma/adım/deneme kimlikleri, kararlı etki kimliği, alıcı, girdi özeti ve yeniden oynatma sınıfı |
| Makbuz | Etki kimliği, alıcı kimliği, yetki nesli, gözlemlenen sonuç ve kanıt referansları |
| Olay | Akış kimliği, sıralı dizi numarası, şema sürümü, nedensellik/ilişkilendirme kimlikleri ve sınırlı yük referansı |
| Kanıt | Ölçüt kimliği, doğrulayıcı kimliği/sürümü, artefakt/ortam özetleri, sonuç, eksiksizlik ve saklanan artefakt referansları |

Bir makbuz, alıcısının gözlemlediğinden fazlasını kanıtlayamaz. Kabul edildi,
başlatıldı, başarılı oldu, başarısız oldu, iptal edildi ve onaylanmadı durumları
için ayrı sonuçlar kullanın. Bir zaman aşımını veya kaybolan yanıtı asla
etkisiz-başarısız durumuna indirgemeyin. Serileştirilmiş tam sayıların, zaman
birimlerinin ve eksik/bilinmeyen alanların açık şemaları vardır. İstemciye gizli
bilgiler göndermeden yapılandırılmış hataları ve sınırlı tanılama bilgilerini koruyun.

İlk protokolün inceleme (inspect), doğrulama (validate), hazırlama (prepare),
kabul (admit), gözlemleme (observe), iptal (cancel), uzlaştırma (reconcile) ve
telafi (compensate) işlemlerine ihtiyacı vardır. Salt okunur yöntemler iş başlatmaz.
Hazırlama adımı, kesin etkileri ve çözülmemiş gereksinimleri döndürür. Kabul adımı,
incelenen özeti mevcut ilgili revizyonlarla atomik olarak karşılaştırır. Uzlaştırma
mevcut işlemi sorgular; gizlice başka bir çalıştırma oluşturmaz.

Görev/çalıştırma durumunu, kararları, komut makbuzlarını ve bekleyen etkileri
mevcut veritabanı soyutlaması aracılığıyla kalıcı hale getirin. Kaynak kiralamaları
ve benzersizlik kısıtlamaları eşzamanlı kabulü korur. Büyük günlükleri, medyayı ve
artefaktları sıcak durum satırlarının dışında tutun; saklama ve erişim üst
verileriyle kontrollü referanslar depolayın. Bütçe rezervasyonu, görev ağacı
genelinde işlemseldir ve bir ajanın tahminine göre değil, onaylanmış tamamlanma
üzerine iade edilir. Aşırı yüklenmiş işleyicilerin kendi iptallerini engelleyememesi
için kurtarma ve tanılama amacıyla kapasite ayırın.

Abonelikler akış başına bir dizi numarasından devam eder ve sınırlı arabellekler
kullanır. Geçmiş sıkıştırıldığında açık bir anlık görüntü sınırı döndürün; bir
istemci eksik bir yeniden oynatmayı daha yeni bir projeksiyonla birleştirmemelidir.
Veritabanı yedeklemeleri, geri yükleme ve geçmiş sıkıştırma işlemleri; etkin
yetkileri, bekleyen etkileri ve komut tekilleştirmesini duyurulan saklama süresi
boyunca korumalıdır.

## Görsel programlar ve kaynak kod aynı artefakttır {#visual-programs-and-source}

Taşınabilir iş akışı alt kümesi için sürümlenmiş, şema doğrulamalı tek bir ara
temsil kullanın. Bu temsil; kararlı düğüm kimliklerini, tipli girdi/çıktı portlarını,
bağımlılık kenarlarını, etki sınıfını, hedef referanslarını, zaman aşımlarını,
yeniden deneme ve telafi politikasını, artefakt sürümlerini ve sınırlı kaynak
gereksinimlerini içerir. Tuval koordinatları yürütülebilir bir anlam değil, sunum
üst verisidir.

Bu alt kümenin üretilmiş bir TypeScript bildirimi ile görsel düzenleyici, semantik
kayıp olmadan aynı temsil üzerinden çift yönlü dönüşüm (round-trip) yapabilmelidir.
Serbest TypeScript kodu, açık girdi ve çıktılara sahip sabitlenmiş bir kod aktivitesi
olarak kalır; sessizce düzenlenebilir bir grafa geri derlenmez. Desteklenmeyen yapılar
asla yakınsama yapılarak gösterilmez, oldukları gibi gösterilir.

Başlangıç düğümleri: girdi, tipli dönüşüm, dallanma, sınırlı paralel eşleme (parallel map),
Xec görevi, Netron işlemi, ajan görevi, doğrulama, insan kararı, zamanlayıcı ve çıktı.
Döngüler bir yineleme veya zaman bütçesi gerektirir. Birleştirme (join) semantiği
tümü, ilk başarılı ve çoğunluk (quorum) sonuçlarını ayırt eder. Hata ve iptal
kenarları açıktır. Gizli bilgiler asla tuval metin alanlarını değil, sunucu
tarafında çözümlenen referansları kullanır.

Bir akış revizyonu kabul edildikten sonra değişmezdir. Düzenleme yeni bir revizyon
oluşturur. Etkin çalıştırmalar sabitlenmiş tanımlarını korur. Bekleyen bir
çalıştırmanın yükseltilmesi veya geçişi, durum-şema uyumluluk kontrolleri içeren
gözden geçirilmiş bir işlemdir. Gelecekteki cron, webhook ve olay tetikleyicileri;
yayınlanmadan önce dayanıklı imleçler, tekilleştirme, kaçırılan tetikleme (misfire)
politikası, saat dilimi/yaz saati (DST) davranışı ve aşırı yük yönetimi gerektirir.

Düzenleyici, tuvale eşdeğer klavye erişimli bir adım listesi, tipli bağlantı hataları,
geri alma/yineleme, okunabilir farklar (diff) ve adım başına kanıt sunar. Büyük
graflar ayrıntıları isteğe bağlı olarak yükler. Mobil arayüz başlangıçta çalıştırmaları
inceler ve kontrol eder; küçük bir ekran masaüstü tuvalini yeniden üretmeye zorlanmaz.

[Otomasyon çalışma zamanı tasarımı](./workflow-runtime.md), bu paylaşılan temsil için
veri ve kontrol semantiğini, bağlayıcı sözleşmelerini, zamanlamayı, hata ayıklamayı
ve karşılaştırmalı kabul senaryolarını belirtir.

## Ajan federasyonu insan yetkisini takip eder {#agent-federation}

Her görevin sorumlu bir insanı veya açıkça yönetilen bir hizmet sorumlusu (service principal) vardır. Bir ajan, yalnızca devredilebilir bir yetki sınırları içinde alt görev oluşturabilir. Alt görev; mevcut üst görevin yetkisi, proje politikası, izin verilen hedefler, çalıştırma kapsamı, geçerlilik süresi ve kalan bütçenin kesişimini devralır. Yetki devri izinleri artıramaz, bütçeleri sıfırlayamaz veya soy ağacını gizleyemez.

Her güven alanı kendi kabulünü doğrular. İmzalı mesajlar; göndericiyi, alıcıyı, görev/çalıştırma kimliklerini, yük özetini (payload digest), tek seferlik sayıyı (nonce) ve geçerlilik süresini birbirine bağlar. Uzak bir düğümün yetenek bildirimi uyumluluğu tanımlar; bir erişim izni değildir. Kayıtlı düğümler kimliği sabitler ve yeniden oynatma (replay) koruması sağlar. İptal ve ağ bölünmesi (network partition) davranışları açıktır: yeni değişiklikler geçerli ve kabul edilebilir bir yetki gerektirir; hâlihazırda kabul edilmiş etkiler ise sınırlandırılmış bir tecrit (containment) gerektirir.

Eşzamanlılık çalışma alanı, yığın (stack) veya etkilenen diğer kaynaklar bazındadır. Bağımsız projeler eşzamanlı olarak ilerler. İki ajan aynı projenin çakışan revizyonlarını aynı anda yükseltemez (promote). Kilitleri tutarlı bir sırayla alın ve işleme (commit) aşamasında compare-and-set kullanın; kuyruk çekişmesi görünür olmalıdır. Askıda kalan bir proje, filo genelinde bir sürüm kilidini elinde tutmamalıdır.

MCP araçları dışa açar, [ACP](https://agentclientprotocol.com/get-started/introduction) kodlama ajanlarını uyarlar ve [A2A](https://a2a-protocol.org/latest/specification/) harici görev birlikte çalışabilirliği sağlayabilir. Bunların tümü politika farkındalığına sahip bir adaptörde sonlanır. Dahili iletişim Netron üzerinden kalır. Sağlayıcı belirteçleri (token), aktarım oturumları ve Omnitron yetkinlikleri birbirinden ayrı kimlik bilgileridir; hiçbiri diğerinin yerine geçecek şekilde doğrudan aktarılmaz.

## Gizlilik her uç noktaya aittir {#privacy-on-each-edge}

Kaynak kodlar, günlükler (log), ekran görüntüleri, model bağlamı ve üretilen yapıtlar (artifact) bir sahip, bir sınıflandırma ve izin verilen hedefler taşır. Aynı politika model çağrıları, ajan yetki devri, yapıt yükleme, önizlemeler ve destek dışa aktarımları için de geçerlidir. Yetkili bir sansürleme/gizlilik kaldırma (redaction/declassification) işlemi izin verilen yeni bir biçim oluşturmadıkça, türetilmiş özetler kaynağın kısıtlamalarını korur.

Yerel modeller ve özel olarak barındırılan çıkarım (inference) ortamları birinci sınıf hedeflerdir. Bulut modeli; sağlayıcıyı, uç noktayı ve içerik kapsamını gösteren bilinçli bir dışa çıkış (egress) tercihidir. Yerel bir modelin başarısız olması görevini asla sessizce bir bulut sağlayıcısına aktarmaz. Çıkarım yerel olsa bile model çıktısı güvenilmez kabul edilir.

Ajan çalışanları (worker); arka plan sürecinin (daemon) Unix soketini, Docker soketini, ana makinenin ev dizinini veya devralınan kimlik bilgisi deposunu değil, kapsamı sınırlandırılmış bir çalışma alanını ve aracı üzerinden sunulan araçları alır. Denetleyici (controller) hesabıyla kısıtlamasız kabuk erişimi, mantıksal proje izinlerini geçersiz kılar. Gerçek çalışan ortamında ana makine bağlamalarını (host mount) ve bildirilmemiş dışa çıkışları reddedin; sembolik bağ (symlink), alt süreç ve ağ kaçış yollarını test edin. İşletim sistemi ve kapsayıcı (container) izolasyon desteği platform bazında raporlanmalıdır.

## Web, masaüstü ve mobil {#clients-and-devices}

Protokol şemalarını, senkronizasyonu, normalize edilmiş alan durumunu (domain state), komut kimliklerini ve hata semantiğini paylaşın. Her ortama sınırlı yeniden denemelere ve yeniden oynatma/anlık görüntü (replay/snapshot) kurtarmaya sahip tek bir bağlantı sahibi verin. İstemciler bağlantı sağlığını ve veri güncelliğini ayrı ayrı gösterir. Ortam değiştirme işlemi asla sessizce başka bir düğüme geri düşmez (fallback).

Web ve masaüstü Prism/MUI kullanır. Yerel (native) bir mobil işleyici (renderer), yerel platform kontrollerini kullanırken Prism'in belirteçlerini (token) ve etkileşim sözleşmelerini paylaşmalıdır; MUI'nin DOM bileşenleri React Native bileşenleri değildir. Ayrı bir işleyici oluşturmadan önce ortak davranışı ayıklayın. Masaüstü kabuğunu marka tercihiyle seçmek yerine ölçülmüş başlangıç süresi, bellek, güncelleme ve korumalı alan (sandbox) gereksinimleriyle değerlendirin.

Sunucu tarafı çalıştırmalar, istemci kapandığında veya uyku moduna geçtiğinde de devam eder. Çevrimdışı istemciler etiketlenmiş önbellek durumunu okuyabilir ve taslakları düzenleyebilir. Yıkıcı komutlar daha sonra yürütülmek üzere sessizce kuyruğa alınmaz. Telefondan verilen bir onay; tam plan özetini (digest), hedef revizyonu, çağıranın yetkisini ve geçerlilik süresini sunucuda yeniden doğrular.

Bildirimler kaynak kod veya gizli anahtarlar (secret) değil, opak bir olay referansı içerir. APNs/FCM üzerinden yerel anlık bildirim (push) göndermek platform servislerini devreye sokar ve üst veri (metadata) ifşasına yol açar; bunu isteğe bağlı hale getirin ve bu sınırı açıklayın. Özel dağıtımlar ön plan aboneliklerini veya açıkça yapılandırılmış özel bir bildirim rotasını kullanabilir.

**Bir mobil cihazı yönetmek**, **bir mobil istemciyi kullanmaktan** ayrıdır. Cihaz kaydı ve bir cihaz yetenek bildirimi (manifest) izin verilen işlemleri tanımlar. İşletim sistemi izinlerine ve kullanıcı onayına saygı gösterin; iOS, Android, masaüstü ve yönetilen cihaz API'leri özdeş düzeyde denetim sunmaz. Desteklenmeyen cihaz işlemleri kullanılamaz durumda kalır.

## Kanıtların yeniden kullanımıyla hız {#speed-through-evidence-reuse}

Nitelik doğrulama (qualification) kanıtı yalnızca test ettiği kesin yapıt, bağımlılık kapanışı (dependency closure), doğrulayıcı sürümü ve ilgili yürütme ortamı için yeniden kullanılabilir. Bu kimlikleri sonuçla birlikte saklayın ve yalnızca etkilenen bağımlılık alt grafını geçersiz kılın. Değişebilir bir çalışma ağacı (working tree), mühürlenmiş bir yapıtla asla eşdeğer değildir. Geçerli hedef yetkisi, seçilen sürüm ve geri döndürülemez etkilerin kontrolleri kabul anında güncel kalır.

Bir kez derleyin; içerik adresli yapıtları aktarın; doğrulanmış kurulu kapanışları yeniden kullanın; tekrarlanan taramalardan ve bağımlılık kopyalarından kaçının. Yedekleme işini gerçek veri değişikliğine ve gereken kurtarma noktasına göre planlayın. Güncellik ve tutarlılık politikasını koruyun; bir gecikme (latency) hedefine ulaşmak için yedeklemeleri devre dışı bırakmayın. Herhangi bir hizmet kesintisinden önce adayı (candidate) hazırlayıp aşamalandırın.

Önerilen kıyaslama (benchmark) profili: bir yerel denetleyici, on bağımsız proje, bekleyen 100 çalıştırma, on aktif çalışan, saklanan 10.000 işlem kaydı, yerel SSD ve ayrı ölçülmüş LAN/WAN yolları. Bunlar mevcut iddialar değil, başlangıç hedefleridir:

| Ölçüm | Kabul hedefi |
| --- | --- |
| Yerel önbellekli `--help` / `--version` | p95 100 ms altında; denetleyici veya paket ağacı taraması yok |
| Hazırlanmış yerel bir işlemi kabul etme | Açıkça gereken insan girdisi hariç p95 250 ms altında |
| Yerel girdiye arayüz yanıtı | p95 100 ms altında; akış işleme etkileşimi engellememelidir |
| LAN üzerinde yeniden bağlanma ve güncellik sağlama | Sınırlı anlık görüntü (snapshot) boyutlarıyla p95 2 sn altında |
| Bağımsız projeler arası etkileşim | Engellenmiş bir çalıştırma, ilgisiz kabullere küresel bir sıralama (serialization) yükü eklemez |
| Nitelikli küçük sürüm, kurulu adaydan düğüm kabulüne | Ayrı yedekleme, aktarım ve yeniden başlatma süreleriyle 1–5 dakika hedefi |

Soğuk (cold) ve sıcak (warm) ölçümleri, yük boyutlarını, donanımı, hataları ve zaman aşımlarını raporlayın. İyileşme yaratmak amacıyla başarısız çalıştırmaları kapsam dışı bırakmayın veya ön koşul işlerini ölçülen sürenin dışına taşımayın.

## Hata ve uyumluluk kuralları {#failure-and-compatibility}

| Durum | Gereken davranış |
| --- | --- |
| Çalışan üstlenmeden önce kaybolursa | Uygun başka bir çalışan değişmemiş niyeti (intent) üstlenebilir |
| Çalışan dağıtım (dispatch) sonrasında kaybolursa | Kiralama süresini (lease) izole edin (fence); yeniden dağıtmadan önce kararlı etki kimliğini uzlaştırın (reconcile) |
| Denetleyici kabulü işleyemezse (commit) | İşlenmemiş bu istekten hiçbir etki başlatılamaz |
| İş sırasında veritabanı erişilemez olursa | Yeni değişiklik kabul etmeyin; sahte bir başarı üretmeden gözlemlenen sonuçları uzlaştırma için saklayın |
| Bir düğüm ağdan ayrılırsa (partitioned) | Hâlihazırda kabul edilmiş işi sınırlandırın; orijinal alıcıyı izole etmeden (fence) aynı idempotent olmayan etkiyi başka bir düğüme aktarmayın |
| İstemci veya model bağlantısı kesilirse | Sunucu sahipliğindeki iş ve bütçesi politikaya göre devam eder; aktarımın yeniden bağlanması yeni bir görev oluşturmaz |
| İki revizyon aynı çalışma alanı için yarışırsa | Bir revizyonu compare-and-set ile işleyin; diğeri yeni bir inceleme gereksinimiyle çakışma (conflict) hatası alır |
| Çalışma zamanı veya şema değişirse | Etkinleştirmeden önce desteklenen sözleşmeleri ve geçişleri (migration) kontrol edin; uyumlu kurtarma yapıtlarını saklayın |
| Çalıştırma sırasında kâhin (oracle) değişirse | Sabitlenmiş çalıştırma ölçütlerini koruyun; yeni bir kabul politikası açık ve yeni bir değerlendirme gerektirir |
| Bir geri çağırım (callback) güvenli biçimde sürdürülemezse | Etkisini doğrulanmamış veya kesintiye uğramış olarak işaretleyin ve bildirilen uzlaştırmayı kullanın; keyfi kodları yeniden oynatmayın |

Hata enjeksiyonu (fault-injection) kapıları kalıcı niyet, dağıtım, harici etki ve alındı (receipt) işleme arasındaki her sınırı kapsamalıdır. Bunları gecikmeli/sırası değişmiş yanıtlar ve yinelenen mesajlar dahil olmak üzere gerçek alıcı ve çalışana karşı çalıştırın. Projeler arası izolasyon, iptal, yetki iptali ve bütçe testleri de eşzamanlılık altında çalışmalıdır. Yalnızca sahte (mock) bileşenlerle geçen bir test yeterli değildir.

## Uygulama sırası ve sürüm kapıları {#implementation-order}

1. **Paylaşılan işlem temeli:** MCP yaşam döngüsünü ve kısıtlanmış kimliği doğrulayın, şemaları ve alındıları merkezileştirin, kalıcı etki uzlaştırması ve kapsamı sınırlandırılmış zamanlama ekleyin. Hata enjeksiyonu testleri ajan yazma erişiminden önce gelir.
2. **Proje stüdyosu:** Mevcut proje incelemesi ve bir yeni proje şablonu; yerel/özel model adaptörü; izole düzenleme, önizleme ve bağımsız kabul. Yürütme sözleşmesi olarak [doğrulama düzeneğini](./agent-harness.md) kullanın.
3. **Görsel otomasyon:** Aynı taşınabilir Xec grafını Prism üzerinden dışa açın; CLI ve tuval (canvas) özdeş kanonik revizyonlar ve sonuçlar üretir.
4. **Federasyon:** Bağımsız Omnitron düğümleri arasında alıcı kabulü, bütçe rezervasyonu, yetki iptali ve yeniden bağlanma testleri ekleyin. Kısıtlamasız uzak ajan yoktur.
5. **İstemciler:** Önce paylaşılan web/masaüstü durumu, ardından yerel mobil inceleme, kararlar ve bildirimler; cihaz denetimi doğrulanan her bir yetenek bazında yayınlanır.

Her aşama, tanılama ve kurtarma özellikleriyle eksiksiz bir dikey yol sunar. Tamamlanmamış düğmeler yayınlamayın veya eksik bir sunucu sözleşmesini yalnızca istemci taraflı bir kontrolün arkasına gizlemeyin. Bu yetenekler geliştirilirken mevcut uygulama işlemleri kullanılabilir kalmaya devam eder.

## Yayınlanacak sloganlar değil, kanıtlanacak fikirler {#ideas-to-prove}

- **Sonuç odaklı inceleme:** Önerilen bir değişiklikten önce etkilenen kaynakları, veri hedeflerini, kesinti süresini ve geri döndürülemez etkileri gösterin. Yürütme sonrasında bu modeli gerçek işlem alındısıyla karşılaştırın.
- **Seçici yeniden doğrulama:** Gereksinimlerden yapıtlara ve kanıtlara uzanan bir bağımlılık grafı tutun; böylece değişen bir değişmez (invariant), tam olarak yalnızca kendisine bağımlı olan kanıtları geçersiz kılar. Geçersiz kılıcıyı kasıtlı olarak atlanmış kenarlarla test edin.
- **Gizli içerikli taşınabilir kanıt:** Başka bir düğüm, ham kaynak kodları veya günlükleri almadan yapıt kimliğini ve kabul kökenini (provenance) doğrulayabilir. Kanıt gövdesine erişim ayrı bir izindir; imzalar kötü niyetli bir doğrulayıcının iddiasının doğruluğunu değil, kökenini kanıtlar.
- **Sınırlar içinde kazanılan otonomi:** Tekrarlanan başarılı değerlendirmeler daha dar, önceden onaylanmış bir oyun kitabı (playbook) önerebilir. Bu durum tek başına asla yeni bir yetki vermez, kâhini (oracle) değiştirmez veya bütçeyi artırmaz.

Bunlar yerleşik tekniklerin önerilen birleşimleridir. Değerleri daha basit bir uygulamaya kıyasla ölçülmelidir; yenilik ve evrensel üstünlük varsayılmaz.
