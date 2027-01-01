---
id: "tr/omnitron/topology"
slug: "/tr/docs/omnitron/topology"
title: "Topoloji çalışma alanı"
description: "Fiziksel yerleşimleri ve yapılandırılmış bağlantıları inceleyin, hedef değişikliklerini gözden geçirin ve hedef niyetini çalışma zamanı yürütmesinden ayrı tutun."
locale: "tr"
canonicalId: "omnitron/topology"
canonicalSha256: "bb33c4d31ead08ba"
---

# Topoloji çalışma alanı {#topology-workspace}

Üç soruyu yanıtlamak için **Topology** bölümünü kullanın: neyin beyan edildiği, nerede çalıştığı ve her bağlantıyı hangi kanıtın desteklediği. Bir proje ve yığın için hedef yerleşim tasarlamak ve gözden geçirmek için **Workspace** bölümünü kullanın.

:::note{title="Yürütme sınırı"}
Çalışma alanı hedef niyetini kaydeder. **Accept target** ve `omnitron topology apply`, çalıştırılabilir proje yapılandırmasını değiştirmez, uygulamaları başlatmaz veya durdurmaz, veri göçü yapmaz ya da otomatik sürdürmeyi etkilemez. Olağan yığın dağıtımı projenin yapılandırılmış yığınlarını kullanmaya devam eder. Bir hedef, kabul edilmiş bir çalışma zamanı geçişi değildir.

Otomatik düğüm değiştirme, kaynak duyarlı filo zamanlaması ve veritabanı yük devretme özellikleri [dayanıklı kontrol düzlemi tasarımında](./resilient-control-plane.md) belirtilmiştir. Bunlar bir hedef kaydedilerek etkinleştirilmez.
:::

## Altyapı haritasını okuma {#read-the-infrastructure-map}

Küresel harita, bu daemon'ın gerçek süreç/konteyner envanterini kayıtlı projeler genelindeki uzak yığın gözlemleriyle birleştirir. Bir proje veya yığın seçimi bu görünümü daraltır. Replika kartlarının fiziksel bir düğüm kimliği vardır: aynı uygulamayı çalıştıran iki düğüm ayrı yerleşimler olarak kalır.

| Kanıt | Anlam |
| --- | --- |
| Süreç gözlemi | Sahip daemon bu süreci ve durumunu bildirdi |
| Konteyner gözlemi | Sahip çalışma zamanı bu konteynerin durumunu ve sağlığını döndürdü |
| Yapılandırılmış uç nokta | Uygulama başlatma yapılandırması bu hedefi adlandırıyor |
| Beyan edilmiş bağımlılık | Uygulama bir başlangıç bağımlılığı beyan ediyor |
| Bilinmeyen gözlem | Bu kaynak okunamadı; yokluk veya başarısızlık kanıtlanmadı |

Yapılandırmadan türetilen bağlantılar canlı trafik iddiasında bulunmaz. Bir loopback uç noktası yalnızca aynı fiziksel düğümdeki bir servise bağlanır. Belirsiz bir uç nokta keyfi olarak eşleşen ilk veritabanına bağlanmaz. Durdurulmuş bir konteyner, yalnızca son sağlık kontrolü başarılı olduğu için sağlıklı sayılmaz.

Uzak gözlemler düğüm bazlı hataları ve gözlem zamanlarını korur. Erişilemeyen bir replika sağlıklı bir replikayı silmez, boş bir envantere dönüşmez veya doğrulanmış durdurulmuş bir uygulama olarak sayılmaz. Düğüm denetçisi hangi yerleşimin okunamadığını açıklarken, mantıksal uygulama özetleri düşüş (degraded) durumunda olabilir.

Grafik sürükleme yalnızca görünüm düzenini değiştirir. Arama, grafik/liste görünümü, bağlantılar denetçisi ve [klavye gezinmesi](./console.md#topology) dağıtım niyetini düzenlemeden kullanılabilir kalır.

## Uygulama servisi izolasyonu {#application-service-isolation}

Süreç topolojisi, tek bir uygulama başlatması içindeki yerel RPC grafiğidir. `topology.expose` veya `topology.access` beyan eden her uygulama, yerleşik süreç sahibinin sahip olduğu kendi yerel Netron bağlamını ve özel Unix dinleyicisini alır. Arka ucun yönetim ad alanı ayrıdır.

İki proje, yığın veya örnek, bir sağlayıcıyı paylaşmadan aynı servis adını ve sürümünü dışa aktarabilir. Örneğin, `sample/dev/quotes` ve `sample/test/quotes` her ikisi de `CollectorWorker` servisini dışa aktarabilir; her tüketici `createToken('topology:CollectorWorker')` aracılığıyla kendi uygulamasının worker'ını çözümler. Servis yeniden adlandırma veya ek ad alanı yapılandırması gerekmez.

Tek bir uygulama içinde her servis adı/sürümü için beyan edilmiş tek bir sağlayıcı vardır. İkinci bir sağlayıcı başlangıç hatasıdır; Omnitron hiçbir zaman başka bir sağlayıcıyı sessizce değiştirmez. Havuz proxy'leri PM yük dengelemesini korur ve tekil (singleton) proxy'ler tüketicilerin servis tanımlarını değiştirmeden bir yeniden başlatmanın ardından geçerli alt süreci çözümler.

Aynı sınırlı keşif kontrolleri havuzlar ve tekli süreçler için de geçerlidir. Bir uygulama, beyan edilen alt süreçleri başlayana ve sağlayıcı yayını tamamlanana kadar `starting` durumunda kalır; hazır bir alt süreç tek başına tamamlanmamış bir uygulamayı çevrimiçi ilan edemez. Eksik çağrılabilir servisler, geçersiz meta veriler ve RPC hataları başlangıç hatasında uygulama ve sağlayıcı adlarını korur. CLI denetimi ve Console uygulama ayrıntıları aynı kaydedilmiş hatayı okur. Başarısız olan başlatma o başlatmanın kaynaklarını serbest bırakır; tamamlanmamış temizlik, başarılı bir durdurma olarak raporlanmak yerine sahiplenilmiş ve yeniden denenebilir durumda kalır.

Bir uygulamayı durdurmak veya yeniden derlemek yalnızca onun dinleyicisini ve sağlayıcılarını kapatır. Arka uç devri (handoff) bu sahip tarafından tutulan bağlamları korur. Mevcut mühürlü uygulama SDK'ları önyükleme sözleşmelerini ve `topology.access` API'sini kullanmaya devam eder. Bu izolasyonu kazanmak için daha eski bir sahibin yükseltilmesi gerekir; yetenek `applicationTopology@1` olarak raporlanır ve sahip yükseltmesi planlı bir uygulama yeniden başlatması gerektirir.

Başka bir uygulamanın genel servislerine yönelik kasıtlı bağlantılar açık bir Netron uç noktası kullanır. Yalın bir kardeş arama hiçbir zaman başka bir uygulamaya veya yönetim soketine geri düşmez. Unix dizinleri `0700`, soketler `0600` kullanır; bu, yönlendirme ad alanlarını ayırırken, işletim sistemi hesapları ve konteynerler karşılıklı olarak güvenilmeyen iş yükleri arasında izolasyon sağlar.

## Beyan kapsamı {#declaration-coverage}

Harita tarafından kullanılan önyükleme meta verilerini yenilemek için seçili proje için **Declarations** bölümünü açın. Bu yönetimsel işlem, her benzersiz önyüklemeyi ayrı bir süreçte okur ve `requires` ile `omnitronConfig` beyanlarını daemon'ın SQLite deposuna işler. Uygulama yaşam döngüsü kancalarını çağırmaz veya bir yığını başlatmaz. İçe aktarmalar güvenilen proje kodunu çalıştırabilir: yenileme açık bir yönetici işlemidir; sıradan görüntüleyici okumaları ise hiçbir zaman önyükleme kodunu içe aktarmaz.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
# Or capture declarations from a prepared local release without switching the live stack
omnitron --json topology refresh sample prod --release <release-id>
omnitron --json project topology sample --stack prod
```

Okuma penceresi önyükleme başına 30 saniye ve proje genelinde 90 saniye ile sınırlıdır. Başarısız olan veya okunamayan bir beyan önceki anlık görüntüsünü ve görünür bir kapsam uyarısını korur; CLI kısmi sonuçlar için sıfır olmayan çıkış kodu döndürür. Uygulamaları yeniden derledikten veya bağımlılıklarını değiştirdikten sonra yenileyin. Bir HTTP zaman aşımı iptal değildir: yeniden denemeden önce işlenen kapsamı incelemek için haritayı yeniden yükleyin.

Her uygulamanın kaynağını ve yakalama zamanını incelemek için araç çubuğunun altındaki **declarations available** bölümünü genişletin. JSON grafiği ve `topology show` aynı kapsamı sunar:

| Kaynak | Anlam |
| --- | --- |
| `entry` | Önyükleme yok; bağımlılıklar yapılandırılmış uygulama girişinden gelir |
| `launch` | Bu uygulamayı yüklerken yürütme sahibi tarafından yakalanan beyan |
| `snapshot` | Açık bir yenilemeden veya yığın hazırlığından kalıcı hale getirilmiş beyan |
| `memory` | Yalnızca önceki bir süreç önbelleğinde/kontrol noktasında bulunan uyumluluk meta verisi |
| `missing` | Önyükleme beyanları kullanılamıyor; tam kapsam için yalnızca açık yapılandırma yeterli değil |

Yeni bir sahip, başlatma beyanlarını arka uç devirleri boyunca taşır. Kalıcı anlık görüntüler ayrıca soğuk arka uç yeniden başlatmalarında da korunur. Grafik, yakalanan bir önyükleme dosyasının değiştiğini veya eksik olduğunu dosyayı çalıştırmadan raporlar. Karması (hash), **içe aktarılan bağımlılık ağacının tamamını değil**, seçilen kaynak/derlenmiş önyükleme dosyasını kapsar. Anlık görüntü sürekli bir kod izleyici veya canlı bağlantıların kanıtı değildir. Bilinmeyen bir bağımlılığı yokmuş gibi göstermek yerine başarısızlık, kaynak ve yakalama zamanı görünür kalır. Özel beyan kayıtları daemon deposunda kalır; görüntüleyici yanıtları arındırılmış uç nokta kimliklerini, bağımlılık kanıtlarını ve kapsamı içerir, hiçbir zaman ortam değerlerini veya kimlik bilgilerini içermez.

## Hedef tasarlama {#design-a-target}

1. Bir proje ve yığın seçin, ardından **Workspace** bölümünü açın.
2. **Placement** içinde etkinleştirilmiş proje uygulamalarını seçin ve bunları kayıtlı filo düğümlerine atayın (`availableNodes[].draining`, Fleet yerleşim bekletmesi altındaki düğümleri işaretler). Yığın `capacity` beyan ettiğinde, **Replica capacity** paneli yapılandırılmış, hazır ve planlanmış replikaları trafik bütçesiyle karşılaştırır ve uygun düğümler için **Add replicas to draft** seçeneğini sunar. Yerel bir hedefte uzak düğüm yoktur; uzak bir hedefte bir tane vardır; bir küme hedefinde bir veya daha fazla vardır.
3. **Connections** bölümünü inceleyin. Servis çalışma zamanları, sağlama (provisioning) ile aynı altyapı normalizasyonu ve bağlama kurallarından gelir. Bilinmeyen durumluluk (statefulness) doğrulanmamış kalır; diyagram bir veritabanının yerini değiştirme izni vermez.
4. **Save draft** düğmesine tıklayın veya Ctrl/Command+S tuşlarına basın. Kaydetme işlemi, başka bir Console veya CLI oturumundan gelen eşzamanlı düzenlemelere karşı korunur.
5. Eklemeleri, kaldırmaları, öncesi/sonrası düğüm meta verilerini ve engelleyici sorunları incelemek için **Review plan** seçeneğini kullanın. Bir plan geçerli yapılandırmaya ve taslak revizyonuna bağlıdır ve on dakika sonra süresi dolar.
6. **Accept target** bu tam plan kimliğini depolar. Dağıtım ve yeniden başlatma yapılandırmasını değiştirmeden bırakır. Taşınabilir hedefi **Export JSON** ile dışa aktarın.

Görüntüleyiciler ve operatörler çalışma alanını inceleyebilir. Değişiklikleri şu anda yönetici (administrator) rolünü gerektirir. Sunucu, Console ve CLI için aynı kapıyı uygular. Uygulama tanımları, ortam değerleri ve SSH kimlik bilgileri taşınabilir belgede veya görüntüleyici yığın yapılandırmasında taşınmaz.

Eşzamanlı bir düzenlemede veya değişen proje yapılandırmasında, kaydedilen hedefi yeniden yükleyin veya **Rebase edits** seçeneğini belirleyin. Rebase, düzenlemelerinizi yerel olarak korurken en son tabanı yükler; yeniden kaydedin ve gözden geçirin. Çakışan bir planı sessizce birleştirmez veya uygulamaz. Kirli (kaydedilmemiş) bir düzenleyiciyi kapatmak, yerel düzenlemeleri atmadan önce onay ister. Dar pencereler, içeriği kendi kaydırma bölgesi içinde tutan tam yükseklikli bir iletişim kutusu kullanır.

## CLI eşliği {#cli-parity}

| Komut | Sonuç |
| --- | --- |
| `omnitron topology refresh` | İş yükü yeniden başlatması olmadan açık yönetici beyan yakalaması (hazırlanmış yerel bir sürümü incelemek için tam bir yığınla `--release <id>` geçirin) |
| `omnitron topology capacity` | Beyan edilen yığın `capacity` ilkesini yapılandırılmış/hazır/planlanmış replikalarla karşılaştırın (uygun eklemeleri hazırlamak için `--draft` geçirin) |
| `omnitron topology show` | Yapılandırılmış hedef, kabul edilen hedef ve gözlem boşlukları |
| `omnitron topology export` | Taşınabilir JSON belgesi |
| `omnitron topology draft` | Revizyon korumalı taslak kaydı |
| `omnitron topology plan` | Doğrulama ve süresi dolan inceleme planı |
| `omnitron topology apply` | Açık bir hedef plan kimliğini kabul edin; çalışma zamanı yürütmesi yok |

```bash
omnitron topology show sample prod
omnitron --json topology show sample prod
omnitron topology export sample prod > prod.topology.json

# Edit the exported target, then save and review it.
omnitron topology draft sample prod prod.topology.json
omnitron topology plan sample prod

# Use the explicit ID returned by plan. This accepts target intent only.
omnitron topology apply sample prod <plan-id>
```

Normal `topology export` doğrudan taşınabilir bir belge yazar. `--json` ile standart CLI zarfı bu belgeyi `data` içinde içerir; içe aktarmadan önce onu çıkarın.

JSON çalışma alanı `configured`, `desired`, `draft`, `plans`, `observed`, isteğe bağlı `capacity` (`CapacityReport`), servis/bağımlılık kanıtları ve kayıtlı düğüm seçeneklerini (`draining` dahil `availableNodes[]`) içerir. `configured`, geçerli çalıştırılabilir proje yapılandırmasıdır. `desired`, kabul edilen hedeftir veya hiçbiri kabul edilmediğinde yapılandırılmış yerleşimdir. Otomasyonda bu ayrımı kullanın.

Taşınabilir v1 belgesi bilinçli olarak küçüktür:

```json
{
  "version": 1,
  "type": "cluster",
  "apps": ["api", "worker"],
  "nodes": [
    { "host": "app-a.example", "port": 9700, "role": "app", "apps": ["api"] },
    { "host": "app-b.example", "port": 9700, "role": "worker", "apps": ["worker"] }
  ]
}
```

Adlar etkinleştirilmiş uygulamaları tanımlamalıdır. Bilinmeyen alanlar, belgeye gömülü kimlik bilgileri, yinelenen düğümler/uygulamalar, atanmamış uygulamalar ve geçersiz bağımlılıklar reddedilir. Bir başlangıç `dependsOn` yerel kalır: yalnızca hedefini başka bir yere yerleştirerek düğümler arası (cross-host) hazırlığa dönüşemez. Düğüm `port` değeri bir veritabanı, Redis veya ağ geçidi portu değil, daemon RPC portudur.

## Dayanıklılık ve sınırlar {#durability-and-limits}

Taslaklar, kabul edilen hedefler ve ilgili kabul kaydı yerel daemon SQLite deposunu
kullanır. Revizyon karşılaştırması ve kabul işlemi, FULL WAL dayanıklılığına sahip
anlık bir işlemi paylaşır. Bu durum yerel düzeyde dayanıklılık sağlar; çoklu
denetleyici uzlaşısı ya da makine ve diskinin kaybedilmesine karşı bir garanti
değildir. Kontrol düzlemi kurtarma sürecinin bir parçası olarak daemon durumunu
yedekleyin.

Son plan penceresi yirmi plan içerir. Saklanan kabul edilmiş bir planı tekrarlamak
önceki sonucunu döndürür; pencereden çıkarılmış bir plan kimliği reddedilir ve asla
yeniden çalıştırılmaz. Eski, süresi dolmuş veya geçersiz kabul edilmemiş bir plan
hedefi değiştiremez. PostgreSQL denetim kaydı aranabilir ek bir kayıttır; yerel
kabul işleminin kesinleşip kesinleşmediği konusunda yetkili kaynak değildir.

Mevcut yürütücü, mevcut yığın yapılandırması aracılığıyla düğüm başına uygulama alt
kümelerini destekler. Açıkça belirtilen bir `nodes[].apps` listesi rol
etiketlerine göre önceliklidir; boş bir liste hiçbir uygulama süreci atamaz.
Belirtilmediğinde, `database` veya `cache` rolüne sahip küme düğümleri yalnızca
altyapı varsayılanını korur; diğer yerleşimler ise tüm uygulamalar varsayılanını
korur. Planlayıcı, gözlemci ve yürütücü bu kuralları paylaşır. Altyapı bildirimleri
yine bildirilen her düğüm için sağlanmaya devam eder. Bu; seçici servis yerleşimi,
mevcut veritabanlarının çoğaltılması veya birimlerinin otomatik olarak taşınması
**değildir**.

Bir düğümün rol etiketini değiştirmek bir veritabanı kümesi oluşturmaz. Bir hedefteki
ana makineyi değiştirmek, yazıcı kimliğini devralma yetkisi vermez. Bu işlemler;
kontrol düzlemi tasarımındaki kaynak, yürütme, yalıtım (fencing) ve veri kurtarma
sözleşmelerini gerektirir.
