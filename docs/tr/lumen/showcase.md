---
id: "tr/lumen/showcase"
slug: "/tr/docs/lumen/showcase"
title: "Lumen vitrini"
description: "Çalışan Lumen örneklerini deneyin ve hangi kısımların derleme sırasında oluşturulduğunu, hangilerinin tarayıcıda çalıştığını görün."
locale: "tr"
canonicalId: "lumen/showcase"
canonicalSha256: "e2c20773cc58775f"
---

# Lumen vitrini {#lumen-showcase}

Bu örnekler bu Lumen yayınının içinde çalışır. Her birinin belirli bir sınırı vardır: belge gezinimi, tarayıcı durumu veya yalıtılmış bir worker. Dağıtılmış bir Omnitron örneğini kontrol etmek yerine bileşenleri ve entegrasyonu gösterirler.

## Yayınlama işlem hattını takip edin {#follow-the-publishing-pipeline}

[Etkileşimli mimari rehberini](./architecture.md#explore-the-pipeline) açın. Altı aşaması, iki belge için yakalanmış gerçek API sonuçlarını sunar: ayrıştırılmış düğümler, çözümlenmiş çapalar, başarılı ve başarısız geçit çalıştırmaları, anonim projeksiyon ve yayın çıktıları. Son aşama, açık bir statik/etkileşimli anahtara sahip canlı bir React denetimi ekler.

Bu, tekrarlanabilir test verilerine sahip açıklayıcı bir modeldir. Tarayıcıda bir site derliyormuş gibi davranmaz. Gerçek tanıyı incelemek için **Eksik hedef** seçeneğini kullanın ve çıktı sınırlarını görmek için **HTML**, **Markdown**, **Arama** ve **Ajan dizini** seçeneklerini karşılaştırın.

## Küçük bir belgede gezinin {#navigate-a-small-document}

**Hazırla** veya **Doğrula** seçeneğini seçin ya da aralarında geçiş yapmak için düğmeyi kullanın. Seçilen bölüm, Prism'in `DocLayout` ve `DocSidebar` bileşenlerinin içindeki React durumudur. Bu, çalışan bir bileşen önizlemesidir; web sitesinin rotasını değiştirmez. Çevredeki kenar çubuğu ve sayfa bağlantıları gerçek sitenin gezinme öğeleridir.

<PrismExample example="doc-layout" hydrate="visible" locale="tr" />

Örneğin kaynak paneli, önizlemeyi oluşturan aynı TSX modülünü gösterir. Sıfırla düğmesi bileşeni yeniden bağlar. Uygulama ile görüntülenen kod arasındaki bu bağlantı, Lumen UI'ın `ComponentExample` (`@omnitron-dev/lumen-ui/blocks`) bileşenini kullanan web sitesi örnek sarmalayıcısının bir parçasıdır.

## Yerel bir belgeyi düzenleyin {#edit-a-local-document}

Düzenleyicideki metni değiştirin ve **Anlık görüntüyü kaydet** seçeneğini seçin. Yakalanan kaynağı incelemek için **Kaydedilen Markdown** bölümünü genişletin. Bu yalnızca tarayıcı belleğini günceller: sayfayı yeniden yüklemek düzenlemeyi atar ve hiçbir belge servisi çağrılmaz.

<PrismExample example="research-editor" hydrate="visible" locale="tr" />

Prism'in `ResearchEditor` bileşeni bir kaynak anlık görüntüsü üretir. Üretim ortamındaki bir yazma uygulaması bu değeri Titan-Lumen'in sürüm farkındalıklı servisine bağlayabilir; ancak kimlik doğrulama, depolama ve çakışma yönetimini kendisi sağlamalıdır. Önizlemedeki zamanlama cümlesi örnek bir metindir, performans ölçümü değildir.

## Sınırlı bir hesaplama çalıştırın {#execute-a-bounded-computation}

Çarpanı veya diziyi değiştirin, ardından ifadeyi çalıştırın. Sonuç, bir tarayıcı worker'ında yeni bir QuickJS yürütmesi tarafından üretilir. Önceden kaydedilmiş bir çıktı değildir. Örnek; DOM, ağ, dosya sistemi veya ana makine kimlik bilgilerine erişemez.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Sözdizimi hatası sonuç alanında görünür. Sonraki bir çalıştırma yeni bir yürütme başlatır. Bu deneme alanı JavaScript hesaplamasını gösterir; Omnitron SDK'sını içe aktarmaz veya uzak bir servisi çağırmaz.

## Tek bir belgeyi farklı biçimlerde okuyun {#read-one-document-in-several-formats}

Aşağıdaki sekmeler Lumen belge yönergeleridir. İçerikleri statik HTML içinde yer alır; tarayıcı davranışı seçim ve klavye gezinimi ekler. Sekmeleri değiştirmek için ok tuşlarını veya başa ya da sona gitmek için Home ve End tuşlarını kullanın.

:::tabs{label="Tek bir Lumen belgesini inceleyin"}
:::tab{label="HTML" value="html"}
Başlıkları, tabloları ve gezinme öğeleriyle [mimari](./architecture.md) belgesini okuyun.
:::
:::tab{label="Markdown" value="markdown"}
[Mimari Markdown yansısını](/tr/docs/lumen/architecture.md) açın ve aynı herkese açık metni inceleyin.
:::
:::tab{label="Ajan dizini" value="agents"}
Gezinme öğelerini kazımadan belgeleri keşfetmek için [ajan dizinini](https://omnitron.dev/llms.txt) kullanın.
:::
:::

## Bu yayında arama yapın {#search-this-publication}

Üst bilgideki arama denetimini açın ve **Lumen mimarisi** için arama yapın. Bir sonucu izleyerek gerçek belgeye gidin. İstemci, Pagefind varlıklarını bu sitenin yayınlanmış çıktısından yükler; herhangi bir Titan arama servisi kullanılmaz. [API dizini](../reference/api-index.mdx), paket ve içe aktarma yolu filtreleriyle oluşturulmuş bir sembol envanteri üzerinde çalışan ayrı bir etkileşimli görünümdür.

Arama ve filtreleme farklı soruları yanıtlar. Tam metin araması bir açıklamayı bulur; API dizini ise herkese açık bir dışa aktarımı tanımlar. İkisi de açıklanan bir çalışma zamanı davranışının test edildiğini kanıtlamaz.

## Oluşturma sınırlarını inceleyin {#inspect-rendering-boundaries}

[Yazım kılavuzu](./authoring.md), tarayıcıda oluşturulan gerçek bir Mermaid diyagramı, derleme zamanı KaTeX çıktısı ve bir Twoslash tür sorgusu içerir. Bunların ilk HTML çıktısını ve etkinleştirilmiş durumunu karşılaştırın. Bir diyagramın kaynak yedeği, bir denklemin dizgilenmiş HTML'i ve derleyici tarafından üretilen bir ek açıklama, işlem hattının farklı bir aşamasını yansıtır.

Uygulama ayrıntıları için [bu sitenin derlemesini](./this-site.md) takip edin. Desteklenen sözdizimi ve kayıt işlemleri için [yazım kılavuzunu](./authoring.md) kullanın. Bu gösterimler sitenin mevcut Prism temasını ve Lumen ada çalışma zamanını kullanır; ayrı bir uygulama çatısı eklemez.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md)
- [Yazım örnekleri](./authoring.md)
- [Kullanım senaryoları](./use-cases.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Bu sitenin uygulaması](./this-site.md)
