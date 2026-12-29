---
id: "tr/omnitron/topology"
slug: "/tr/docs/omnitron/topology"
title: "Topoloji çalışma alanı"
description: "Fiziksel yerleşimleri ve yapılandırılmış bağlantıları inceleyin, hedef değişikliklerini gözden geçirin ve hedef niyetini çalışma zamanı yürütmesinden ayrı tutun."
locale: "tr"
canonicalId: "omnitron/topology"
canonicalSha256: "6fdd89895a8a28f2"
---

# Topoloji çalışma alanı {#topology-workspace}

Üç soruyu yanıtlamak için **Topoloji** görünümünü kullanın: nelerin bildirildiği, nerede çalıştığı ve her bir bağlantıyı hangi kanıtların desteklediği. Bir proje ve yığın için hedef yerleşimi tasarlamak ve gözden geçirmek üzere **Çalışma Alanı** görünümünü kullanın.

:::note{title="Yürütme sınırı"}
Çalışma alanı hedef niyetini kaydeder. **Hedefi kabul et** ve `omnitron topology apply` yürütülebilir proje yapılandırmasını değiştirmez, uygulamaları başlatmaz veya durdurmaz, veri göçü yapmaz ya da otomatik devam ettirmeyi etkilemez. Standart yığın dağıtımı projenin yapılandırılmış yığınlarını kullanmaya devam eder. Bir hedef, kabul edilmiş bir çalışma zamanı göçü değildir.

Otomatik düğüm değiştirme, kaynak duyarlı filo zamanlaması ve veritabanı yük devretme özellikleri [dayanıklı kontrol düzlemi tasarımında](./resilient-control-plane.md) belirtilmiştir. Bunlar bir hedefin kaydedilmesiyle etkinleştirilmez.
:::

## Altyapı haritasını okuma {#read-the-infrastructure-map}

Genel harita, bu arka plan servisinin gerçek süreç/konteyner envanterini kayıtlı projelerdeki uzak yığın gözlemleriyle birleştirir. Bir proje veya yığın seçimi bu görünümü daraltır. Replika kartlarının fiziksel bir düğüm kimliği vardır: aynı uygulamayı çalıştıran iki düğüm ayrı yerleşimler olarak kalır.

| Kanıt | Anlam |
| --- | --- |
| Süreç gözlemi | Sahip olan arka plan servisi bu süreç ve durumuyla yanıt verdi |
| Konteyner gözlemi | Sahip olan çalışma zamanı bu konteynerin durumunu ve sağlığını döndürdü |
| Yapılandırılmış uç nokta | Uygulama başlatma yapılandırması bu hedefi adlandırıyor |
| Bildirilmiş bağımlılık | Uygulama bir başlangıç bağımlılığı bildiriyor |
| Bilinmeyen gözlem | Bu kaynak okunamadı; yokluk veya arıza kanıtlanmadı |

Yapılandırmadan türetilen bağlantılar canlı trafik iddiasında bulunmaz. Bir loopback uç noktası yalnızca aynı fiziksel düğümdeki bir servise bağlanır. Belirsiz bir uç nokta keyfi olarak eşleşen ilk veritabanına bağlanmaz. Durmuş bir konteyner, yalnızca son sağlık kontrolü başarılı olduğu için sağlıklı sayılmaz.

Uzak gözlemler düğüm bazlı hataları ve gözlem zamanlarını korur. Erişilemeyen bir replika sağlıklı bir replikayı silmez, boş bir envantere dönüşmez veya doğrulanmış olarak durmuş bir uygulama sayılmaz. Düğüm denetçisi hangi yerleşimin okunamadığını açıklarken mantıksal uygulama özetleri düşüşte (degraded) olabilir.

Graf sürükleme yalnızca görünüm yerleşimini değiştirir. Arama, graf/liste görünümü, bağlantı denetçisi ve [klavye gezinimi](./console.md#topology) dağıtım niyetini düzenlemeden kullanılabilir durumda kalır.

## Uygulama servisi yalıtımı {#application-service-isolation}

Süreç topolojisi, tek bir uygulama başlatması içindeki yerel RPC grafıdır. `topology.expose` veya `topology.access` bildiren her uygulama, yerleşik süreç sahibi tarafından yönetilen kendi yerel Netron bağlamını ve özel Unix dinleyicisini alır. Arka ucun yönetim ad alanı ayrıdır.

İki proje, yığın veya örnek aynı servis adını ve sürümünü bir sağlayıcıyı paylaşmadan kullanıma sunabilir. Örneğin, `sample/dev/quotes` ve `sample/test/quotes` her ikisi de `CollectorWorker` sunabilir; her tüketici kendi uygulamasının worker'ını `createToken('topology:CollectorWorker')` aracılığıyla çözümler. Servis yeniden adlandırma veya ek ad alanı yapılandırması gerekmez.

Tek bir uygulama içinde her servis adı/sürümü için bildirilmiş tek bir sağlayıcı bulunur. İkinci bir sağlayıcı başlangıç hatasıdır; Omnitron hiçbir zaman başka bir sağlayıcıyı sessizce değiştirmez. Havuz (pool) vekilleri PM yük dengelemesini korur ve tekil (singleton) vekiller bir yeniden başlatma sonrasında tüketicilerin servis tanımlarını değiştirmeden mevcut alt süreci çözümler.

Aynı sınırlı keşif denetimleri havuzlar ve tekil süreçler için de geçerlidir. Bildirilen alt süreçler başlayana ve sağlayıcı yayımlaması tamamlanana kadar bir uygulama `starting` durumunda kalır; hazır olan tek bir alt süreç, tamamlanmamış bir uygulamayı tek başına çevrimiçi ilan edemez. Eksik çağrılabilir servisler, geçersiz üstveriler ve RPC hataları başlangıç hatasında uygulama ve sağlayıcı adlarını korur. CLI incelemesi ve Console uygulama ayrıntıları aynı kaydedilmiş hatayı okur. Başarısız başlangıç o başlatmanın kaynaklarını serbest bırakır; tamamlanmamış temizlik başarılı bir durdurma olarak raporlanmak yerine sahipli ve yeniden denenebilir kalır.

Bir uygulamayı durdurmak veya yeniden derlemek yalnızca onun dinleyicisini ve sağlayıcılarını kapatır. Arka uç devri (handoff) bu sahip tarafından tutulan bağlamları korur. Mevcut mühürlü uygulama SDK'ları önyükleme sözleşmelerini ve `topology.access` API'sini kullanmaya devam eder. Daha eski bir sahibin bu yalıtımı kazanması için yükseltilmesi gerekir; yetenek `applicationTopology@1` olarak raporlanır ve bir sahip yükseltmesi planlı bir uygulama yeniden başlatması gerektirir.

Başka bir uygulamanın genel servislerine yapılan kasıtlı bağlantılar açık bir Netron uç noktası kullanır. Yalın bir kardeş arama (sibling lookup) hiçbir zaman başka bir uygulamaya veya yönetim soketine geri düşmez. Unix dizinleri `0700` ve soketler `0600` izinlerini kullanır; bu yönlendirme ad alanlarını ayırırken, işletim sistemi hesapları ve konteynerler karşılıklı olarak güvenilmeyen iş yükleri arasında yalıtım sağlar.

## Bildirim kapsamı {#declaration-coverage}

Harita tarafından kullanılan önyükleme üstverilerini yenilemek için seçili proje için **Bildirimler**'i açın. Bu yönetimsel eylem her benzersiz önyüklemeyi ayrı bir süreçte okur ve `requires` ile `omnitronConfig` bildirimlerini arka plan servisinin SQLite deposuna işler. Uygulama yaşam döngüsü kancalarını çağırmaz veya bir yığın başlatmaz. İçe aktarmalar güvenilen proje kodunu çalıştırabilir: yenileme açık bir yönetici işlemidir; sıradan izleyici okumaları ise hiçbir zaman önyükleme kodunu içe aktarmaz.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
# Or capture declarations from a prepared local release without switching the live stack
omnitron --json topology refresh sample prod --release <release-id>
omnitron --json project topology sample --stack prod
```

Okuma penceresi önyükleme başına 30 saniye ve proje genelinde 90 saniye ile sınırlıdır. Başarısız olan veya okunamayan bir bildirim önceki anlık görüntüsünü ve görünür bir kapsam uyarısını korur; CLI kısmi sonuçlar için sıfırdan farklı çıkış koduyla sonlanır. Uygulamaları yeniden derledikten veya bağımlılıklarını değiştirdikten sonra yenileyin. HTTP zaman aşımı bir iptal değildir: yeniden denemeden önce işlenen kapsamı incelemek için haritayı yeniden yükleyin.

Her uygulamanın kaynağını ve yakalama zamanını incelemek için araç çubuğunun altındaki **kullanılabilir bildirimler** bölümünü genişletin. JSON grafı ve `topology show` aynı kapsamı sunar:

| Kaynak | Anlam |
| --- | --- |
| `entry` | Önyükleme yok; bağımlılıklar yapılandırılmış uygulama girişinden gelir |
| `launch` | Bu uygulamayı yüklerken yürütme sahibi tarafından yakalanan bildirim |
| `snapshot` | Açık bir yenilemeden veya yığın hazırlığından kalıcı hale getirilmiş bildirim |
| `memory` | Yalnızca önceki bir süreç önbelleğinde/kontrol noktasında bulunan uyumluluk üstverisi |
| `missing` | Önyükleme bildirimleri kullanılamıyor; tam kapsam için tek başına açık yapılandırma yeterli değildir |

Yeni bir sahip, arka uç devirleri boyunca başlatma bildirimlerini taşır. Kalıcı anlık görüntüler soğuk arka uç yeniden başlatmalarında da korunur. Graf, yakalanan bir önyükleme dosyasının değiştiğini veya eksik olduğunu dosyayı çalıştırmadan raporlar. Karması (hash) **içe aktarılan tüm bağımlılık ağacını değil**, yalnızca seçilen kaynak/derlenmiş önyükleme dosyasını kapsar. Bir anlık görüntü sürekli bir kod izleyici veya canlı bağlantıların kanıtı değildir. Arıza, kaynak ve yakalama zamanı, bilinmeyen bir bağımlılığı yokmuş gibi göstermek yerine görünür kalır. Özel bildirim kayıtları arka plan servisi deposunda kalır; izleyici yanıtları ortam değerlerini veya kimlik bilgilerini değil, yalnızca arındırılmış uç nokta kimliklerini, bağımlılık kanıtlarını ve kapsamı içerir.

## Hedef tasarlama {#design-a-target}

1. Bir proje ve yığın seçin, ardından **Çalışma Alanı**'nı açın.
2. **Yerleşim**'de etkin proje uygulamalarını seçin ve bunları kayıtlı filo düğümlerine atayın. Yerel bir hedefte uzak düğüm yoktur; uzak bir hedefte bir tane vardır; küme hedefinde bir veya daha fazla düğüm bulunur.
3. **Bağlantılar**'ı inceleyin. Servis çalışma zamanları, sağlama (provisioning) ile aynı altyapı normalleştirme ve bağlama kurallarından gelir. Bilinmeyen durumluluk (statefulness) doğrulanmamış olarak kalır; diyagram bir veritabanının yerini değiştirme izni vermez.
4. **Taslağı kaydet**'e tıklayın veya Ctrl/Command+S tuşlarına basın. Kaydetme, başka bir Console veya CLI oturumundan gelen eşzamanlı düzenlemelere karşı korunur.
5. Eklemeleri, kaldırmaları, öncesi/sonrası düğüm üstverilerini ve engelleyici sorunları incelemek için **Planı gözden geçir**'e tıklayın. Bir plan geçerli yapılandırmaya ve taslak revizyonuna bağlıdır ve on dakika sonra süresi dolar.
6. **Hedefi kabul et** tam olarak o plan kimliğini saklar. Dağıtım ve yeniden başlatma yapılandırmasını değiştirmeden bırakır. Taşınabilir hedefi **JSON dışa aktar** ile dışa aktarın.

İzleyiciler ve operatörler çalışma alanını inceleyebilir. Değişiklikleri şu anda yönetici rolünü gerektirir. Sunucu, Console ve CLI için aynı kapıyı uygular. Uygulama tanımları, ortam değerleri ve SSH kimlik bilgileri taşınabilir belgede veya izleyici yığın yapılandırmasında taşınmaz.

Eşzamanlı bir düzenleme veya değişen proje yapılandırması durumunda kaydedilmiş hedefi yeniden yükleyin ya da **Düzenlemeleri yeniden temellendir**'i seçin. Yeniden temellendirme, düzenlemelerinizi yerel olarak korurken en son tabanı yükler; ardından tekrar kaydedip gözden geçirin. Çakışan bir planı sessizce birleştirmez veya uygulamaz. Kaydedilmemiş değişiklikler içeren bir düzenleyiciyi kapatmak, yerel düzenlemeleri atmadan önce onay ister. Dar pencereler, içeriği kaydırma bölgesinde tutulan tam yükseklikte bir iletişim kutusu kullanır.

## CLI denkliği {#cli-parity}

| Komut | Sonuç |
| --- | --- |
| `omnitron topology refresh` | İş yükü yeniden başlatması olmadan açık yönetici bildirimi yakalama (hazırlanmış bir yerel sürümü incelemek için tam bir yığınla `--release <id>` geçin) |
| `omnitron topology show` | Yapılandırılmış hedef, kabul edilen hedef ve gözlem boşlukları |
| `omnitron topology export` | Taşınabilir JSON belgesi |
| `omnitron topology draft` | Revizyon korumalı taslak kaydı |
| `omnitron topology plan` | Doğrulama ve süresi dolan inceleme planı |
| `omnitron topology apply` | Açık bir hedef plan kimliğini kabul etme; çalışma zamanı yürütmesi yok |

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

JSON çalışma alanı `configured`, `desired`, `draft`, `plans`, `observed`, servis/bağımlılık kanıtlarını ve kayıtlı düğüm seçeneklerini içerir. `configured`, geçerli yürütülebilir proje yapılandırmasıdır. `desired`, kabul edilen hedeftir veya hiçbiri kabul edilmemişse yapılandırılmış yerleşimdir. Otomasyonda bu ayrımı kullanın.

Taşınabilir v1 belgesi kasıtlı olarak küçüktür:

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

Adlar etkin uygulamaları tanımlamalıdır. Bilinmeyen alanlar, belgeye gömülü kimlik bilgileri, yinelenen düğümler/uygulamalar, atanmamış uygulamalar ve geçersiz bağımlılıklar reddedilir. Bir başlangıç `dependsOn` ilişkisi yerel kalır: yalnızca hedefini başka bir yere yerleştirmekle hostlar arası hazır olma durumuna dönüşemez. Düğüm `port` değeri bir veritabanı, Redis veya ağ geçidi portu değil, arka plan servisinin RPC portudur.

## Dayanıklılık ve sınırlar {#durability-and-limits}

Taslaklar, kabul edilen hedefler ve ilgili kabul kaydı yerel arka plan servisinin SQLite deposunu kullanır. Revizyon karşılaştırması ve kabul, FULL WAL dayanıklılığına sahip anlık (immediate) bir işlemi paylaşır. Bu yerel bir dayanıklılıktır; çok denetleyicili bir uzlaşı veya makineyi ve diskini kaybetmeye karşı bir garanti değildir. Kontrol düzlemi kurtarmanın bir parçası olarak arka plan servisi durumunu yedekleyin.

Son planlar penceresi yirmi plan içerir. Tutulan kabul edilmiş bir planı tekrarlamak önceki sonucunu döndürür; çıkarılmış (evicted) bir plan kimliği reddedilir, asla yeniden yürütülmez. Eski, süresi dolmuş veya geçersiz kabul edilmemiş bir plan hedefi değiştiremez. PostgreSQL denetimi ek bir aranabilir kayıttır; yerel kabulün işlenip işlenmediği konusunda yetkili kaynak değildir.

Mevcut yürütücü, mevcut yığın yapılandırması aracılığıyla düğüm başına uygulama alt kümelerini destekler. Açık bir `nodes[].apps` listesi rol etiketlerine göre önceliklidir; boş bir liste hiçbir uygulama süreci atamaz. Belirtilmediğinde, `database` veya `cache` rolüne sahip küme düğümleri yalnızca altyapı varsayılanlarını korur; diğer yerleşimler tüm uygulamalar varsayılanını korur. Planlayıcı, gözlemci ve yürütücü bu kuralları paylaşır. Altyapı bildirimleri yine de bildirilen her düğüm için sağlanır. Bu, seçici servis yerleşimi, mevcut veritabanlarının çoğaltılması veya birimlerinin otomatik olarak taşınması **değildir**.

Bir düğümün rol etiketini değiştirmek bir veritabanı kümesi oluşturmaz. Bir hedefte bir hostu değiştirmek yazıcı (writer) kimliğini devralma yetkisi vermez. Bu işlemler, kontrol düzlemi tasarımındaki kaynak, yürütme, çitleme (fencing) ve veri kurtarma sözleşmelerini gerektirir.
