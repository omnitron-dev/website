---
id: "tr/omnitron/flows"
slug: "/tr/docs/omnitron/flows"
title: "Olay akışları"
description: "Bir ana bilgisayarı gözlemleyin, kararları modelleyin ve bir bildirim, incelenmiş bir bakım görevi ya da bir Studio üyesi için iş gönderin."
locale: "tr"
canonicalId: "omnitron/flows"
canonicalSha256: "92261f111f655c4a"
---

# Olay akışları {#event-flows}

Bir akış, çalışma alanına sahip olan denetleyici üzerinde bir gözlemi karara dönüştürür. Bir yönetici bunu **Akışlar** bölümünde çizebilir. Bir Studio lideri aynı grafiği bir ekip odasında önerebilir. Her ikisi de aynı bileşen kataloğu, doğrulayıcı ve örnek olay önizlemesi ile aynı düzenleyicide açılır.

:::info{title="Kullanılabilirlik"}
Omnitron 0.4.15, düzenleyiciyi ve denetleyici çalışma zamanını içerir. Bir ana bilgisayarda etkinleştirmeden önce aşağıdaki disk izleyiciyi örnek bir olayla deneyin.
:::

Herkese açık `@omnitron-dev/omnitron/flows` giriş noktası, düzenleyici tarafından kullanılan grafik türlerini, doğrulamayı, kayıt defterini ve önizleme değerlendiricisini dışa sunar. Bir önizleme, ziyaret edilen düğümleri ve önerilen etkileri hesaplar. Etkinleştirme, denetleyiciye bunları teslim etme yetkisi verir. [API dizini](../reference/api-index.mdx)

## Disk alanı izleyicisi oluşturma {#disk-space}

Disk alanı şablonuyla başlayın. Denetleyici üzerinde bir birim seçin, aralığı ayarlayın ve bir düşük eşik değeri ile daha yüksek bir kurtarma eşik değeri girin. Varsayılan çıktılar, alan azaldığında yerel bir bildirim ve kurtarma gerçekleştiğinde başka bir bildirim kaydeder.

Aşağıdaki kayıtlı örnek, 10 GiB'nin altında düşük durumuna geçer ve 12 GiB'de kurtarılır. Bir eylemin ne zaman tetikleneceğini görmek için gözlemler arasında gezinin. Örnekler Omnitron'un akış motoru tarafından değerlendirilmiştir.

<DiskFlowTrace hydrate="visible" locale="tr" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Kaynağı seçin, örnek bir olay girin ve vurgulanan bağlantıları inceleyin. Önizleme, her hedefe ulaşacak verileri ve etkileri listeler. Taslağı kaydedin, hedef çalışma alanını kontrol edin ve incelenmiş revizyonunu etkinleştirin. Denetleyici, sonraki gözlemleri ve teslimatları yerel geçmişine kaydeder. Bir proje operatörü bir ekip önerisini önizleyebilir ve tanımını bu denetleyicinin yöneticileriyle paylaşmak için **Yönetici incelemesine gönder** seçeneğini kullanabilir. Proje ve yığın, taslağın nerede görüneceğini ve hangi eylemleri hedefleyebileceğini belirler. Operatör, o revizyon için bir alındı belgesi alır. Özel oda, sağlayıcı konuşmaları ve bağlayıcılar ekipte kalır. Bir yönetici, gönderilen taslağı hedef çalışma alanında açar ve etkinleştirmeden önce inceler.

## Bir eylem seçin {#actions}

| Bileşen | Sonuç |
| --- | --- |
| Yerel bildirim | Akış çalışma alanında operatör tarafından görülebilen bir bildirim kaydeder. |
| Studio görevi ata | Yapılandırılan atamayı belirtilen ekibe ve üyeye gönderir. Teslimat, ortaya çıkan turu tanımlar. |
| İşlem hattı incelemesi iste | Seçilen işlem hattı revizyonunu bir yöneticinin incelemesi için hazırlar. |
| Onaylı sürüm işlem hattını çalıştır | Sınırlı yerel sürüm adımlarını kullanarak sabitlenmiş proje bakım işlem hattını başlatır. Disk okumaları ve gelen iletiler hiçbir zaman komut parametresine dönüşmez. |

Temizliği otomatikleştirmek için önce hangi verilere sahip olduğunu bilen bir proje bakım görevi yayımlayın ve doğrulayın. Yerel sürüm işlem hattını ve revizyonunu düşük dalına bağlayın. Aynı düşük alan aralığı sırasında gelen ikinci bir sinyal olayı açık tutar. Bir sonraki temizlik, kurtarma ve yeni bir düşüşün ardından uygun hale gelir. Bir yönetici akışı duraklatabilir ve tekil teslimatları inceleyebilir. [İşlem hattı yürütme ve kurtarma](./automation.md)

## Bir olay kaynağı bağlayın {#sources}

El ile tetiklenen bir kaynak, test girdisi kabul eder. Gelen olay kaynağı ise bir olay türü seçer. Kimliği doğrulanmış Netron istemcileri belirli bir etkinleştirmeye olay gönderir ve denetleyici kendi çalışma alanındaki canlı yığın yaşam döngüsü olaylarını gözlemleyebilir. Çevrimdışı bir denetleyici yerel yayınları kaçırır. Kabul öncesi geri basınç (backpressure) denetleyici tarafından raporlanır. Disk kaynağı, denetleyicinin işletim sistemi hesabı altında kullanılabilir dosya sistemi baytlarını okur.

Bir olay; kaynak düğümünü, türünü ve adlandırılmış değerlerini tanımlar. Bir çıktıya ulaşan verileri sınırlandırmak için **Alanları seç** seçeneğini kullanın. Dallar bağımsız olarak hareket edebilir. Denetleyici; işlenen olayı, koşulu ve teslimat kimliklerini birlikte işler. Aynı gönderilen olayın tekrarlanması orijinal alındı belgesini döndürür. Aynı kimlik altında içeriğinin değiştirilmesi bir çakışma hatası oluşturur.

## Tek bir denetleyiciden bir ağı izleme {#mesh}

Disk kaynağı olarak **Kayıtlı düğüm** seçeneğini seçin. Filo kayıt defterinden düğümü ve arka plan programı (daemon) tarafından bildirilen tam bağlama noktasını seçin. Revizyon; düğüm tanımlayıcısını, yönetim uç noktasını ve onaylı SSH ana bilgisayar anahtarını bağlar. Yeni ve kimliği doğrulanmış bir okuma; düğüm kimliğini, bağlama noktasını ve kullanılabilir baytları grafiğe taşır. Akışı etkinleştiren denetleyici; eşik değerlerine, bildirimlere ve teslimat alındı belgelerine sahiptir.

Bağlantısı kesilmiş bir eş, eksik bir bağlama noktası veya değişmiş bir ana bilgisayar anahtarı kaynak hatası olarak görünür. Geçerli bir örnek gelene kadar önceki eşik durumu korunur. Kaydın değiştirilmesi veya güvenilen kimliğinin güncellenmesi yeni bir inceleme gerektirir. Aynı denetleyici üzerindeki birden fazla akış, örnekleme geçişi sırasında tek bir eş anlık görüntüsünü paylaşır.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

**Örnekleme kesintiye uğradı** ve **Örnekleme devam etti** durumlarını görmek için kayıtlı bir akışta **Son olaylar** bölümünü açın. İlk başarısız gözlem bir boşluk açar. Tekrarlanan hatalar bu boşluğu açık tutar. Bir denetleyici bir aralığı atladıktan sonra yeniden başlatıldığında, geçmiş aynı zamanda kaçırılan son tarihi de tanımlar. Bir sonraki geçerli ölçüm kararı yönlendirir. Bir boşluk içindeki geçmiş değerler bilinmez.

Bir ağ bölünmesi (network partition) sırasında temizliğin devam etmesi gerektiğinde, bir disk izleyiciyi ve doğrulanmış temizlik işlem hattını birimin kendi denetleyicisine yerleştirin. Merkezi gözetim için kaynak olarak kayıtlı eşi seçin ve bildirimleri operatörün denetleyicisinde tutun. Filo dağıtımı ve kurtarma işlemlerinin her birinin hedefe özgü kendi alındı belgeleri vardır. Her Studio odasının ve akış günlüğünün tek bir sahip denetleyicisi bulunur. [Düğüm ve filo mimarisi](./architecture.md)

İkinci bir denetleyicinin el ile bildirim akışına sahip olmasına izin vermek için, ona yerel inceleme amacıyla etkin olmayan bir taslak gönderin. Hedef yönetici, bunu etkinleştirip etkinleştirmemeye kendisi karar verir. [Başka bir denetleyiciye akış gönderme](./studio.md#peer-flow-review)

## Bir denetleyiciyi genişletme {#components}

Her bileşen sürümünü, alanlarını ve çıkış portlarını bildirir. Geliştiriciler `$OMNITRON_HOME/flow-components.json` konumuna sınırlı bir JSON bileşen paketi kurabilir ve bunu denetleyici başlangıcında yükleyebilir. Yerleşik alan dönüşümlerini ve isteğe bağlı bir son kararı birleştirin. Ortaya çıkan bileşen, insan düzenleyicisinde ve liderin MCP kataloğunda görünür. Parmak izi, incelenen akış revizyonuna katkıda bulunur.

Örneğin, bir **Disk rezervi** bileşeni `freeBytes` alanını seçebilir ve operatör tarafından tanımlanan taban ve kurtarma değerleriyle bir eşik uygulayabilir. Her projede aynı **düşük** ve **kurtarıldı** portlarını dışa sunar. Hatalı biçimlendirilmiş bir paket bir tanılama çıktısı üretirken yerleşik bileşenler kullanılabilir olmaya devam eder. Sürümlenmiş kayıt defteri, özel ana bilgisayarlar için `@omnitron-dev/omnitron/flows` üzerinden de kullanılabilir. [Studio ekibiyle çalışma](./studio.md#team-room)
