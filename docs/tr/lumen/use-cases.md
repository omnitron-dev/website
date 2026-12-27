---
id: "tr/lumen/use-cases"
slug: "/tr/docs/lumen/use-cases"
title: "Lumen kullanım senaryoları"
description: "Bir kılavuz, etkileşimli bir başvuru kaynağı veya kimlik doğrulamalı bir belge servisi için bir yayınlama iş akışı seçin."
locale: "tr"
canonicalId: "lumen/use-cases"
canonicalSha256: "2cd3fc525198ce39"
---

# Lumen kullanım senaryoları {#lumen-use-cases}

Lumen'i içeriğinizin ihtiyaç duyduğu yaşam döngüsüne göre seçin. Yayınlanmış bir kılavuz, etkileşimli bir bileşen başvurusu ve kimlik doğrulamalı bir düzenleme servisi ortak belge yapılarını paylaşır; ancak farklı dağıtım ve doğrulama çalışmaları gerektirir.

## En küçük yararlı sınırı seçin {#choose-the-smallest-useful-boundary}

| Durum | Mevcut temel | Uygulamanın üstlendiği iş |
| --- | --- | --- |
| Herkese açık ürün veya SDK belgeleri | Statik sayfalar, derlem kontrolleri, Pagefind, yansılar ve ajan dışa aktarımları | Gezinme, örnekler, kaynak doğrulama, yayınlama ve yönlendirmeler |
| Özel mühendislik başvuru kaynağı | Hedef kitle projeksiyonu ve bağımsız statik yapıtlar | Barındırma sınırında kimlik doğrulama, önbellek politikası ve yapıt ayrımı |
| Etkileşimli bileşen belgeleri | Kayıtlı React adaları, Prism `ComponentExample`, kaynak görüntüleme | SSR uyumlu örnekler, istemci kaydı, klavye ve tarayıcı kontrolleri |
| Matematiksel veya teknik yayın | KaTeX, numaralandırılmış matematiksel nesneler, başvuru grafiği ve çevrimdışı Typst PDF | Editoryal inceleme, desteklenen gösterim, yazı tipi kapsamı ve dışa aktarım denetimi |
| Bir Titan uygulaması içinde canlı belgeler | `LumenModule`, `LumenService`, erişim politikası, canlı düzenleme servisi ve MCP bağdaştırıcısı | Kimlik kabulü, depolama, revizyon çakışması yönetimi ve servis dağıtımı |
| Çok dilli, çok sürümlü ürün portalı | Yerel ayar (locale) üst verileri, çeviri güncelliği kanıtları ve özel yerleşimler | Yerel ayar rotaları, sürüm anlık görüntüleri, seçiciler, çevrilmiş kullanıcı arayüzü ve geri getirme doğrulaması |

Son satır bir entegrasyon projesidir. Hazır yerel ayar ve sürüm iş akışları temel gereksinimse, bu olanakları doğrudan [Docusaurus, Starlight, Rspress ve diğer sistemlerle](./comparison.md#locales-and-versions) karşılaştırın.

## Tekrarlanabilir kontrollerle bir kılavuz yayınlayın {#publish-a-guide-with-repeatable-checks}

Belge kaynaklarını ve güvenilir site kodunu sürüm kontrolünde tutun. Tam bir yayın oluşturmadan önce derlem kontrollerini çalıştırın. Minimal bir yapılandırma [genel bakış](./overview.md#build-a-document-site) sayfasında gösterilmektedir.

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

Temsili bir sayfa için üretilen HTML'i, arama sonucunu, Markdown yansısını ve ajan girdisini inceleyin. Bir SDK kılavuzu için, içe aktarım yapan örnekleri okuyucuların kuracağı paket sürümlerine göre derleyin. `codeExamplesGate` bu derlemeyi sizin yerinize yapmaz. Bir geçiş (migration) sürecinde, site dışından erişilen çapalar (anchors) da dahil olmak üzere üretilen rotaları ve parçaları önceki yayınla karşılaştırın.

Sonuç, statik dosyalar olarak sunulabilir. Yayınlama sisteminin yine de bir sunucuya, sertifikalara, önbellek kurallarına ve bir geri alma yöntemine ihtiyacı vardır. Lumen'in yerel çıktı değiştirme mekanizması bir dağıtım servisi değildir.

## Bir API'yi çalışan bir bileşenle açıklayın {#explain-an-api-with-a-working-component}

Örneği normal bir TypeScript React modülüne yerleştirin. Prism'in denetimlerini ve tema belirteçlerini (tokens) kullanın, bileşeni Lumen'e kaydedin ve kaynağı aynı modülden görüntüleyin. Okuyucu, ayrı olarak bakımı yapılan bir yaklaşık örnek yerine doğrudan gerçek uygulamayı inceleyebilir.

İlk işlemede (initial rendering) yararlı bir statik önizleme gereklidir. Denetimler yalnızca işleyicileri (handlers) bağlandıktan sonra kullanılabilir hale gelmelidir. Yalnızca tarayıcıya özgü bağımlılıklar açık bir yükleme yoluna ihtiyaç duyar. [Vitrin](./showcase.md) sayfası gezinmeyi, düzenlemeyi ve yalıtılmış çalıştırmayı gösterir ve hangi eylemlerin yalnızca tarayıcı belleğini etkilediğini belirtir.

Yalnızca bir sonucu örnekleyen kodlar için kod bloğu (code fence) kullanın. Derleyici tarafından üretilen bir tür ek açıklaması açıklamaya yardımcı oluyorsa Twoslash kullanın. Küçük ve düzenlenebilir bir JavaScript hesaplaması için yalıtılmış oyun alanını (playground) kullanın. Bunlar farklı kanıt türleridir; bir ekran görüntüsü, bir tür ek açıklaması ve başarılı bir çalıştırma birbirinin yerine geçemez.

## Bir araştırma veya mühendislik makalesi yayınlayın {#publish-a-research-or-engineering-paper}

Anlatıyı, denklemleri ve bildirilen matematiksel ilişkileri belge ağacında tutun. Bir grafik çözümlenmemiş bir başvuruyu veya bir bağımlılık döngüsünü tespit edebilir; ancak hakemler yine de argümanı ve kanıtlarını değerlendirmelidir.

`pdf.paperSections` seçeneğini belirleyin ve `lumen pdf --outDir papers` komutunu çalıştırın. Oluşan sayfaları, yazı tiplerini, denklemleri ve diyagramlar için kaynak geri dönüşlerini (fallbacks) inceleyin. HTML ve PDF dönüşümleri farklı okuma bağlamlarına hizmet eder; bu nedenle görsel birebirlik varsayılmaz. Bkz. [matematiksel içerik yazımı](./authoring.md#mathematical-documents).

Lumen bir Jupyter/Knitr çalıştırma hattı sunmaz. Python/R/Julia not defterleri üzerine kurulu araştırmalar için, özel bir entegrasyonun gerekip gerekmediğine karar vermeden önce Quarto veya MyST'yi ve bunların tekrarlanabilirlik iş akışlarını karşılaştırın.

## Gerektiğinde kimlik doğrulamalı servisler ekleyin {#add-authenticated-services-when-needed}

Titan-Lumen isteğe bağlı bir sunucu entegrasyonudur. `LumenService`, izin verilen belgeleri okur ve arar, kabul edilen çağrılar aracılığıyla düzenlenebilir belgeleri dışa açar ve revizyon/karma (hash) duyarlı düzenlemeleri destekler. `LumenMcpAdapter`, MCP okumalarını mevcut sunucunun Netron işleyicisi üzerinden yönlendirir. Yerel CLI MCP sunucusu ise anonim bir dosya derlemi arayüzü olarak kalır.

Kullanılabilir bir düzenleme ürünü; kimlik doğrulamalı bir sunucu, yapılandırılmış kalıcılık, izinler, servise bağlı bir düzenleyici ve bir çakışma/yeniden deneme deneyimi gerektirir. Prism'in `ResearchEditor` bileşeni bir düzenleme arayüzü sağlar; bu dağıtım kararlarını vermez. Yapılandırılmış bir bilgi tabanı ek bir arama yoludur; statik bir derlemenin otomatik olarak başlattığı bir şey değildir.

Reddedilen okumalar, eskimiş bir düzenleme revizyonu ve kısıtlı bir arama sonucu dahil olmak üzere tüm istek yolunu çağıranın gerçek rolleriyle doğrulayın. Bellek içi çalışan bir tarayıcı düzenleyicisini kalıcı ve ortak çalışmaya dayalı bir düzenleme çözümü olarak sunmayın.

## Benimsemeden önce neleri ölçmelisiniz {#what-to-measure-before-adopting}

Kendi derleminizi ve temsili okuyucuları kullanın. Yayınlama süresini, yapıt boyutunu, her önemli rota için istemci kodunu, arama aktarım boyutunu ve alaka düzeyini, denetimlerin kullanılabilir hale gelme süresini, klavye davranışını ve derlemeyi yeniden üretmek için gereken çabayı kaydedin. Uygulanabilir olduğu durumlarda, seçilen barındırma ve dışa aktarım yolunu erişimi kısıtlanmış içerikle test edin.

Bu ölçümler evrensel sıralamalar değil, karar kanıtlarıdır. Yerel bir dizin, harici bir servis bağımlılığını yapıt üretimi ve istemci indirmeleriyle takas eder. Özel bir ada kontrol sağlar ve aynı zamanda bakımı yapılacak kod oluşturur. Paylaşılan bir derleyici yinelenen dönüşümleri azaltır; ancak dışa aktarılan her biçimin yine de doğrulanması gerekir.

## Ayrıca bkz. {#see-also}

- [Mimari ve doğrulama sınırları](./architecture.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Çalışan vitrin](./showcase.md)
- [İçerik yazımı](./authoring.md)
- [Titan uygulama çatısı](../titan/overview.md)
