---
id: "tr/lumen/use-cases"
slug: "/tr/docs/lumen/use-cases"
title: "Lumen kullanım senaryoları"
description: "Bir kılavuz, etkileşimli bir referans veya kimlik doğrulamalı bir belge servisi için uygun yayınlama iş akışını seçin."
locale: "tr"
canonicalId: "lumen/use-cases"
canonicalSha256: "c6da58280ee138b5"
---

# Lumen kullanım senaryoları {#lumen-use-cases}

Lumen'ı içeriğinizin ihtiyaç duyduğu yaşam döngüsüne göre seçin. Yayınlanmış bir kılavuz, etkileşimli bir bileşen referansı ve kimlik doğrulamalı bir düzenleme servisi ortak belge yapılarını paylaşır, ancak farklı dağıtım ve doğrulama çalışmaları gerektirir.

## En küçük yararlı sınırı seçin {#choose-the-smallest-useful-boundary}

| Durum | Sunulan temel | Uygulamaya ait sorumluluklar |
| --- | --- | --- |
| Herkese açık ürün veya SDK dokümantasyonu | Statik sayfalar, derlem denetimleri, Pagefind, yansılar ve ajan dışa aktarımları | Gezinme, örnekler, kaynak doğrulama, yayınlama ve yönlendirmeler |
| Özel mühendislik referansı | Hedef kitle projeksiyonu ve bağımsız statik çıktılar | Barındırma sınırında kimlik doğrulama, önbellek politikası ve çıktı ayrımı |
| Etkileşimli bileşen dokümantasyonu | Kayıtlı React adacıkları (islands), Lumen UI `ComponentExample` (`@omnitron-dev/lumen-ui/blocks`), kaynak kodu gösterimi | SSR uyumlu örnekler, istemci kaydı, klavye ve tarayıcı denetimleri |
| Matematiksel veya teknik yayın | KaTeX, numaralandırılmış matematiksel nesneler, referans grafiği ve çevrimdışı Typst PDF | Editoryal inceleme, desteklenen gösterim, yazı tipi kapsamı ve dışa aktarım denetimi |
| Bir Titan uygulaması içinde canlı dokümantasyon | `LumenModule`, `LumenService`, erişim politikası, canlı düzenleme servisi ve MCP bağdaştırıcısı | Kimlik kabulü, depolama, revizyon çakışması yönetimi ve servis dağıtımı |
| Çok dilli, çok sürümlü ürün portalı | Yerel ayar (locale) üstverisi, çeviri güncelliği kanıtı ve özel düzenler | Yerel ayar rotaları, sürüm anlık görüntüleri, seçiciler, çevrilmiş arayüz ve erişim doğrulaması |

Son satır bir entegrasyon projesidir. Temel gereksiniminiz hazır yerel ayar ve sürüm iş akışlarıysa, bu olanakları doğrudan [Docusaurus, Starlight, Rspress ve diğer sistemlerle](./comparison.md#locales-and-versions) karşılaştırın.

## Tekrarlanabilir denetimlerle bir kılavuz yayınlayın {#publish-a-guide-with-repeatable-checks}

Belge kaynaklarını ve güvenilen site kodunu sürüm kontrolü altında tutun. Tam bir yayın oluşturmadan önce derlem denetimlerini çalıştırın. En temel yapılandırma [genel bakış](./overview.md#build-a-document-site) sayfasında gösterilmiştir.

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

Temsili bir sayfa için üretilen HTML, arama sonucu, Markdown yansısı ve ajan girdisini inceleyin. Bir SDK kılavuzu için, içe aktarma (import) içeren örnekleri okuyucuların kuracağı paket sürümlerine göre derleyin. `codeExamplesGate` bu derlemeyi sizin yerinize yapmaz. Bir geçiş (migration) sürecinde, site dışından erişilen bağlantılar (anchor) dahil olmak üzere üretilen rotaları ve parçaları (fragments) önceki yayınla karşılaştırın.

Sonuç statik dosyalar olarak sunulabilir. Yayınlama sistemi yine de bir barındırıcıya, sertifikalara, önbellek kurallarına ve bir geri alma (rollback) yöntemine ihtiyaç duyar. Lumen'ın yerel çıktı değiştirme özelliği bir dağıtım servisi değildir.

## Çalışan bir bileşenle bir API'yi açıklayın {#explain-an-api-with-a-working-component}

Örneği standart bir TypeScript React modülüne yerleştirin. Prism'in denetimlerini ve tema belirteçlerini (tokens) kullanın, bileşeni Lumen'a kaydedin ve kaynak kodunu doğrudan aynı modülden görüntüleyin. Böylece okuyucu ayrı olarak güncellenen yaklaşık bir kopya yerine gerçek uygulamanın ta kendisini inceleyebilir.

İlk işleme (rendering) aşamasında kullanışlı bir statik önizleme sunulmalıdır. Denetimler yalnızca işleyicileri (handlers) bağlandıktan sonra kullanılabilir hale gelmelidir. Yalnızca tarayıcıya özgü bağımlılıklar için açık bir yükleme yolu gerekir. [Vitrin](./showcase.md) sayfası gezinme, düzenleme ve yalıtılmış çalıştırmayı gösterir ve hangi eylemlerin yalnızca tarayıcı belleğini etkilediğini belirtir.

Yalnızca bir sonucu örnekleyen kodlar için kod bloğu (code fence) kullanın. Derleyici tarafından üretilen bir tür ek açıklaması anlatıma yardımcı oluyorsa Twoslash'ten yararlanın. Düzenlenebilir küçük bir JavaScript hesaplaması için yalıtılmış deneme alanını (playground) kullanın. Bunlar farklı kanıt türleridir; bir ekran görüntüsü, bir tür ek açıklaması ve başarılı bir çalıştırma birbirinin yerine geçemez.

## Bir araştırma veya mühendislik makalesi yayınlayın {#publish-a-research-or-engineering-paper}

Anlatımı, denklemleri ve tanımlanan matematiksel ilişkileri belge ağacında tutun. Bir grafik çözümlenmemiş bir referansı veya bağımlılık döngüsünü tespit edebilir; ancak argümanı ve kanıtlarını değerlendirmek yine hakemlerin sorumluluğundadır.

`pdf.paperSections` seçeneğini belirleyin ve `lumen pdf --outDir papers` komutunu çalıştırın. Ortaya çıkan sayfaları, yazı tiplerini, denklemleri ve diyagramlar için kaynak yedeklerini (fallbacks) inceleyin. HTML ve PDF dönüşümleri farklı okuma bağlamlarına hizmet eder; bu nedenle görsel birebirlik garanti edilmez. Bkz. [matematiksel içerik yazımı](./authoring.md#mathematical-documents).

Lumen bir Jupyter/Knitr çalıştırma hattı sunmaz. Python/R/Julia not defterleri (notebooks) etrafında kurgulanan araştırmalar için, özel bir entegrasyonun gerekip gerekmediğine karar vermeden önce Quarto veya MyST'i ve bunların tekrar üretilebilirlik iş akışlarını karşılaştırın.

## Gerektiğinde kimlik doğrulamalı servisler ekleyin {#add-authenticated-services-when-needed}

Titan-Lumen isteğe bağlı bir sunucu entegrasyonudur. `LumenService` izin verilen belgeleri okur ve arar, düzenlenebilir belgeleri onaylanmış (admitted) çağrılar aracılığıyla sunar ve revizyon/özet (hash) duyarlı düzenlemeleri destekler. `LumenMcpAdapter` MCP okumalarını mevcut barındırıcının Netron işleyicisi üzerinden yönlendirir. Yerel CLI MCP sunucusu ise anonim bir dosya derlemi arayüzü olarak kalır.

Kullanılabilir bir düzenleme ürünü; kimlik doğrulamalı bir barındırıcı, yapılandırılmış kalıcı depolama, izinler, servise bağlı bir düzenleyici ve bir çakışma/yeniden deneme deneyimi gerektirir. Prism'in `ResearchEditor` bileşeni bir düzenleme arayüzü sağlar; bu dağıtım kararlarını vermez. Yapılandırılmış bir bilgi tabanı ek bir arama yoludur; statik bir derlemenin otomatik olarak başlattığı bir şey değildir.

Reddedilen okumalar, eskimiş (stale) bir düzenleme revizyonu ve kısıtlı bir arama sonucu dahil olmak üzere tüm istek yolunu çağıranın gerçek rolleriyle doğrulayın. Bellek içi çalışan bir tarayıcı düzenleyicisini kalıcı ve ortak çalışmaya dayalı bir düzenleme aracı olarak sunmayın.

## Kullanıma almadan önce ölçülmesi gerekenler {#what-to-measure-before-adopting}

Kendi belge derleminizi ve temsili okuyucuları kullanın. Yayınlama süresini, çıktı boyutunu, her önemli rota için istemci kodunu, arama aktarım boyutunu ve alaka düzeyini, denetimlerin kullanılabilir hale gelme süresini, klavye davranışını ve derlemeyi yeniden üretmek için gereken çabayı kaydedin. Uygun olduğu durumlarda seçilen barındırma ve dışa aktarım yolunu erişimi kısıtlı içerikle test edin.

Bu ölçümler evrensel sıralamalar değil, karar kanıtlarıdır. Yerel bir dizin, harici bir servis bağımlılığı yerine çıktı üretimini ve istemci indirmelerini tercih eder. Özel bir adacık (island) kontrol sağlar ancak bakımı yapılması gereken kod da oluşturur. Ortak bir derleyici yinelenen dönüşümleri azaltır, fakat dışa aktarılan her biçimin yine de doğrulanması gerekir.

## Ayrıca bakınız {#see-also}

- [Mimari ve doğrulama sınırları](./architecture.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Çalışan vitrin](./showcase.md)
- [İçerik yazımı](./authoring.md)
- [Titan uygulama çatısı](../titan/overview.md)
