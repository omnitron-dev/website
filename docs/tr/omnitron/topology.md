---
id: "tr/omnitron/topology"
slug: "/tr/docs/omnitron/topology"
title: "Topoloji çalışma alanı"
description: "Fiziksel yerleşimleri ve yapılandırılmış bağlantıları inceleyin, hedef değişikliklerini gözden geçirin ve hedef niyetini çalışma zamanı yürütmesinden ayrı tutun."
locale: "tr"
canonicalId: "omnitron/topology"
canonicalSha256: "fcadca3a64a353dd"
---

# Topoloji çalışma alanı {#topology-workspace}

Üç soruyu yanıtlamak için **Topoloji**'yi kullanın: ne bildirildi, nerede
çalışıyor ve her bir bağlantıyı hangi kanıt destekliyor. Bir proje ve yığın için
hedef yerleşim tasarlamak ve gözden geçirmek için **Çalışma Alanı**'nı kullanın.

:::note{title="Yürütme sınırı"}
Çalışma alanı hedef niyetini kaydeder. **Hedefi kabul et** ve `omnitron topology apply`
çalıştırılabilir proje yapılandırmasını değiştirmez, uygulamaları başlatmaz veya
durdurmaz, veri taşımaz ya da otomatik sürdürmeyi etkilemez. Olağan yığın
dağıtımı projenin yapılandırılmış yığınlarını kullanmaya devam eder. Bir hedef,
kabul edilmiş bir çalışma zamanı geçişi değildir.

Otomatik düğüm değiştirme, kaynak farkındalıklı filo zamanlaması ve veritabanı
yük devretme özellikleri [dayanıklı kontrol düzlemi tasarımında](./resilient-control-plane.md)
belirtilmiştir. Bir hedefi kaydetmek bu özellikleri etkinleştirmez.
:::

## Altyapı haritasını okuma {#read-the-infrastructure-map}

Küresel harita, bu daemon'ın gerçek süreç/konteyner envanterini kayıtlı projeler
genelindeki uzak yığın gözlemleriyle birleştirir. Bir proje veya yığın seçimi bu
görünümü daraltır. Replika kartları fiziksel bir düğüm kimliğine sahiptir: aynı
uygulamayı çalıştıran iki düğüm ayrı yerleşimler olarak kalır.

| Kanıt | Anlam |
| --- | --- |
| Süreç gözlemi | Sahip olan daemon bu süreç ve durumuyla yanıt verdi |
| Konteyner gözlemi | Sahip olan çalışma zamanı bu konteynerin durumunu ve sağlığını döndürdü |
| Yapılandırılmış uç nokta | Uygulama başlatma yapılandırması bu hedefi adlandırıyor |
| Bildirilmiş bağımlılık | Uygulama bir başlangıç bağımlılığı bildiriyor |
| Bilinmeyen gözlem | Bu kaynak okunamadı; yokluk veya arıza kanıtlanmadı |

Yapılandırmadan türetilen bağlantılar canlı trafik olduğunu iddia etmez. Bir
geridöngü (loopback) uç noktası yalnızca aynı fiziksel düğümdeki bir servise
bağlanır. Belirsiz bir uç nokta keyfi olarak eşleşen ilk veritabanına bağlanmaz.
Durmuş bir konteyner, yalnızca son sağlık kontrolü başarılı olduğu için sağlıklı
sayılmaz.

Uzak gözlemler düğüm bazlı hataları ve gözlem zamanlarını korur. Erişilemeyen bir
replika sağlıklı bir replikayı silmez, boş bir envantere dönüşmez veya doğrulanmış
bir durdurulmuş uygulama olarak sayılmaz. Düğüm inceleyicisi hangi yerleşimin
okunamadığını açıklarken mantıksal uygulama özetleri bozulmuş (degraded) durumda
olabilir.

Grafiği sürüklemek yalnızca görünüm düzenini değiştirir. Arama, grafik/liste görünümü,
bağlantı inceleyicisi ve [klavye gezinimi](./console.md#topology) dağıtım niyetini
düzenlemeden kullanılabilir durumda kalır.

## Uygulama servisi izolasyonu {#application-service-isolation}

Süreç topolojisi, tek bir uygulama başlatması içindeki yerel RPC grafiğidir.
`topology.expose` veya `topology.access` bildiren her uygulama, yerleşik süreç
sahibi tarafından sahiplenilen kendi yerel Netron bağlamını ve özel Unix dinleyicisini
alır. Arka ucun yönetim ad alanı ayrıdır.

İki proje, yığın veya örnek aynı servis adını ve sürümünü bir sağlayıcıyı paylaşmadan
dışa açabilir. Örneğin, `sample/dev/quotes` ve `sample/test/quotes` aynı anda
`CollectorWorker` servisini dışa açabilir; her tüketici kendi uygulamasının
işçisini `createToken('topology:CollectorWorker')` aracılığıyla çözümler. Servis
yeniden adlandırması veya ek ad alanı yapılandırması gerekmez.

Tek bir uygulama içinde, her servis adı/sürümü için bildirilmiş tek bir sağlayıcı
bulunur. İkinci bir sağlayıcı başlangıç hatasıdır; Omnitron başka bir sağlayıcıyı
sessizce değiştirmez. Havuz (pool) vekilleri PM yük dengelemesini korur ve tekil
(singleton) vekiller bir yeniden başlatmanın ardından tüketicilerin servis tanımlarını
değiştirmeden geçerli alt süreci çözümler.

Aynı sınırlı keşif kontrolleri hem havuzlar hem de tekil süreçler için geçerlidir.
Bir uygulama, bildirdiği alt süreçler başlayana ve sağlayıcı yayını tamamlanana
kadar `starting` durumunda kalır; yalnızca hazır olan bir alt süreç tamamlanmamış
bir uygulamayı çevrimiçi ilan edemez. Eksik çağrılabilir servisler, geçersiz üst
veriler ve RPC hataları başlangıç hatasında uygulama ve sağlayıcı adlarını korur.
CLI incelemesi ve Console uygulama ayrıntıları aynı kaydedilmiş hatayı okur.
Başarısız bir başlangıç o başlatmaya ait kaynakları serbest bırakır; tamamlanmamış
temizlik başarılı bir durdurma olarak bildirilmek yerine sahiplenilmiş ve yeniden
denenebilir durumda kalır.

Bir uygulamayı durdurmak veya yeniden derlemek yalnızca onun dinleyicisini ve
sağlayıcılarını kapatır. Arka uç devri (handoff), sahip tarafından tutulan bu
bağlamları korur. Mevcut mühürlü uygulama SDK'leri önyükleme (bootstrap) sözleşmelerini
ve `topology.access` API'sini kullanmaya devam eder. Daha eski bir sahibin bu
izolasyonu kazanması için yükseltilmesi gerekir; bu yetenek `applicationTopology@1`
olarak raporlanır ve sahip yükseltmesi planlı bir uygulama yeniden başlatması
gerektirir.

Başka bir uygulamanın genel servislerine yönelik kasıtlı bağlantılar açık bir
Netron uç noktası kullanır. Yalın bir kardeş (sibling) araması hiçbir zaman başka
bir uygulamaya veya yönetim soketine geri düşmez. Unix dizinleri `0700` ve soketler
`0600` izinlerini kullanır; bu izinler yönlendirme ad alanlarını ayırırken, işletim
sistemi hesapları ve konteynerler karşılıklı olarak güvenilmeyen iş yükleri arasında
izolasyon sağlar.

## Bildirim kapsamı {#declaration-coverage}

Harita tarafından kullanılan önyükleme (bootstrap) üst verilerini yenilemek için
seçili proje için **Bildirimler**'i açın. Bu yönetimsel eylem her benzersiz
önyüklemeyi ayrı bir süreçte okur ve onun `requires` ile `omnitronConfig`
bildirimlerini daemon'ın SQLite deposuna işler. Uygulama yaşam döngüsü kancalarını
çağırmaz veya bir yığın başlatmaz. İçe aktarmalar güvenilir proje kodunu
çalıştırabilir: yenileme açık bir yönetici işlemidir; sıradan görüntüleyici
okumaları ise hiçbir zaman önyükleme kodunu içe aktarmaz.

```bash
# All registered configurations and stacks of one project
omnitron topology refresh sample
# One stack, using the same authorization and result as Console
omnitron --json topology refresh sample prod
omnitron --json project topology sample --stack prod
```

Okuma penceresi önyükleme başına 30 saniye ve proje genelinde 90 saniye ile
sınırlıdır. Başarısız olan veya okunamayan bir bildirim önceki anlık görüntüsünü
ve görünür bir kapsam uyarısını korur; CLI kısmi sonuçlar için sıfır olmayan bir
çıkış koduyla sonlanır. Uygulamaları yeniden derledikten veya bağımlılıklarını
değiştirdikten sonra yenileyin. Bir HTTP zaman aşımı iptal anlamına gelmez: yeniden
denemeden önce işlenmiş kapsamı incelemek için haritayı yeniden yükleyin.

Her uygulamanın kaynağını ve yakalama zamanını incelemek için araç çubuğunun
altındaki **kullanılabilir bildirimler** bölümünü genişletin. JSON grafiği ve
`topology show` aynı kapsamı sunar:

| Kaynak | Anlam |
| --- | --- |
| `entry` | Önyükleme yok; bağımlılıklar yapılandırılmış uygulama giriş noktasından gelir |
| `launch` | Bu uygulamayı yüklerken yürütme sahibi tarafından yakalanan bildirim |
| `snapshot` | Açık bir yenilemeden veya yığın hazırlığından kalıcı hale getirilmiş bildirim |
| `memory` | Yalnızca önceki bir süreç önbelleğinde/kontrol noktasında bulunan uyumluluk üst verisi |
| `missing` | Önyükleme bildirimleri kullanılamıyor; tam kapsam için tek başına açık yapılandırma yeterli değil |

Yeni bir sahip, başlatma bildirimlerini arka uç devirleri boyunca taşır. Kalıcı
anlık görüntüler soğuk bir arka uç yeniden başlatmasından da sağ çıkar. Grafik,
değişmiş veya eksik yakalanmış bir önyükleme dosyasını onu çalıştırmadan bildirir.
Karma (hash) değeri, **içe aktarılan bağımlılık ağacının tamamını değil**, seçili
kaynak/derlenmiş önyükleme dosyasını kapsar. Bir anlık görüntü sürekli bir kod
izleyicisi veya canlı bağlantıların kanıtı değildir. Bilinmeyen bir bağımlılığı yok
saymak yerine hata, kaynak ve yakalama zamanı görünür kalır. Özel bildirim kayıtları
daemon deposunda kalır; görüntüleyici yanıtları hiçbir zaman ortam değerlerini veya
kimlik bilgilerini değil, yalnızca arındırılmış uç nokta kimliklerini, bağımlılık
kanıtlarını ve kapsamı içerir.

## Hedef tasarlama {#design-a-target}

1. Bir proje ve yığın seçin, ardından **Çalışma Alanı**'nı açın.
2. **Yerleşim** bölümünde etkin proje uygulamalarını seçin ve bunları kayıtlı
   filo düğümlerine atayın. Yerel bir hedefte uzak düğüm yoktur; uzak bir hedefte
   bir tane vardır; küme hedefinde bir veya daha fazla düğüm bulunur.
3. **Bağlantılar**'ı inceleyin. Servis çalışma zamanları, sağlama (provisioning)
   ile aynı altyapı normalleştirme ve bağlama kurallarından gelir. Bilinmeyen
   durum bilgisi (statefulness) doğrulanmamış olarak kalır; diyagram bir veritabanının
   yerini değiştirme izni vermez.
4. **Taslağı kaydet**'e tıklayın veya Ctrl/Command+S tuşlarına basın. Kaydetme
   işlemi başka bir Console veya CLI oturumundan gelen eşzamanlı düzenlemelere
   karşı korunur.
5. Eklemeleri, çıkarmaları, öncesi/sonrası düğüm üst verilerini ve engelleyici
   sorunları incelemek için **Planı incele**'yi kullanın. Bir plan mevcut
   yapılandırmaya ve taslak revizyonuna bağlıdır ve on dakika sonra sona erer.
6. **Hedefi kabul et** tam olarak o plan kimliğini (ID) saklar. Dağıtım ve yeniden
   başlatma yapılandırmasını değiştirmeden bırakır. Taşınabilir hedefi **JSON dışa aktar**
   ile dışa aktarın.

Görüntüleyiciler ve operatörler çalışma alanını inceleyebilir. Değişiklikleri şu
anda yönetici rolünü gerektirir. Sunucu, Console ve CLI için aynı kapıyı (yetki
denetimini) uygular. Uygulama tanımları, ortam değerleri ve SSH kimlik bilgileri
taşınabilir belgede veya görüntüleyici yığın yapılandırmasında taşınmaz.

Eşzamanlı bir düzenleme veya değişmiş proje yapılandırması durumunda kaydedilmiş
hedefi yeniden yükleyin ya da **Düzenlemeleri yeniden temellendir**'i seçin. Yeniden
temellendirme, düzenlemelerinizi yerel olarak korurken en son tabanı yükler;
yeniden kaydedin ve inceleyin. Çakışan bir planı sessizce birleştirmez veya
uygulamaz. Kirli (kaydedilmemiş) bir düzenleyiciyi kapatmak yerel düzenlemeleri
atmadan önce onay ister. Dar pencereler, içeriği kaydırma bölgesinin içinde
tutulan tam yükseklikte bir iletişim kutusu kullanır.

## CLI eşdeğerliği {#cli-parity}

| Komut | Sonuç |
| --- | --- |
| `omnitron topology refresh` | İş yükünü yeniden başlatmadan açık yönetici bildirimi yakalama |
| `omnitron topology show` | Yapılandırılmış hedef, kabul edilmiş hedef ve gözlem boşlukları |
| `omnitron topology export` | Taşınabilir JSON belgesi |
| `omnitron topology draft` | Revizyon korumalı taslak kaydetme |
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

Normal `topology export` doğrudan taşınabilir bir belge yazar. `--json` ile
standart CLI zarfı bu belgeyi `data` içinde içerir; içe aktarmadan önce onu çıkarın.

JSON çalışma alanı `configured`, `desired`, `draft`, `plans`, `observed`,
servis/bağımlılık kanıtlarını ve kayıtlı düğüm seçimlerini içerir. `configured`,
mevcut çalıştırılabilir proje yapılandırmasıdır. `desired`, kabul edilmiş hedeftir
veya hiçbiri kabul edilmemişse yapılandırılmış yerleşimdir. Otomasyonda bu ayrımı
kullanın.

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

Adlar etkin uygulamaları tanımlamalıdır. Bilinmeyen alanlar, belge içine gömülü
kimlik bilgileri, yinelenen düğümler/uygulamalar, atanmamış uygulamalar ve
geçersiz bağımlılıklar reddedilir. Bir başlangıç `dependsOn` bildirimi yerel kalır:
yalnızca hedefini başka bir yere yerleştirmekle sunucular arası (cross-host)
hazırlık haline gelemez. Düğüm `port` alanı bir veritabanı, Redis veya ağ geçidi
(gateway) portu değil, daemon RPC portudur.

## Dayanıklılık ve sınırlar {#durability-and-limits}

Taslaklar, kabul edilmiş hedefler ve karşılık gelen kabul kaydı yerel daemon
SQLite deposunu kullanır. Revizyon karşılaştırması ve kabul, FULL WAL dayanıklılığına
sahip anlık bir işlemi (immediate transaction) paylaşır. Bu yerel dayanıklılıktır;
çoklu kontrolör mutabakatı veya makinenin ve diskinin kaybına karşı bir garanti
değildir. Kontrol düzlemi kurtarma sürecinin bir parçası olarak daemon durumunu
yedekleyin.

Son plan penceresi yirmi plan içerir. Tutulan kabul edilmiş bir planı tekrarlamak
önceki sonucunu döndürür; çıkarılmış (evicted) bir plan kimliği reddedilir, asla
yeniden yürütülmez. Bayat, süresi dolmuş veya geçersiz kabul edilmemiş bir plan
hedefi değiştiremez. PostgreSQL denetimi ek bir aranabilir kayıttır; yerel kabulün
işlenip işlenmediği konusunda yetki kaynağı değildir.

Mevcut yürütücü, var olan yığın yapılandırması üzerinden düğüm başına uygulama alt
kümelerini destekler. Açık bir `nodes[].apps` listesi rol etiketlerine göre öncelik
alır; boş bir liste hiçbir uygulama süreci atamaz. Belirtilmediğinde, `database`
veya `cache` rolüne sahip küme düğümleri yalnızca altyapı varsayılanını korur;
diğer yerleşimler tüm uygulamalar varsayılanını korur. Planlayıcı, gözlemci ve
yürütücü bu kuralları paylaşır. Altyapı bildirimleri yine de bildirilen düğüm başına
sağlanır. Bu, seçici servis yerleşimi, mevcut veritabanlarının çoğaltılması veya
birimlerinin (volume) otomatik taşınması **değildir**.

Bir düğümün rol etiketini değiştirmek bir veritabanı kümesi oluşturmaz. Bir hedefte
bir sunucuyu değiştirmek, bir yazıcı (writer) kimliğini devralma yetkisi vermez.
Bu işlemler kontrol düzlemi tasarımındaki kaynak, yürütme, çitleme (fencing) ve
veri kurtarma sözleşmelerini gerektirir.
