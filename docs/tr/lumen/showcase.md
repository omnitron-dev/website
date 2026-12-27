---
id: "tr/lumen/showcase"
slug: "/tr/docs/lumen/showcase"
title: "Lumen vitrini"
description: "Çalışan Lumen örneklerini deneyin ve hangi kısımların derleme sırasında oluşturulduğunu veya tarayıcıda çalıştığını görün."
locale: "tr"
canonicalId: "lumen/showcase"
canonicalSha256: "0f2d055460d110e3"
---

# Lumen vitrini {#lumen-showcase}

Bu örnekler bu Lumen yayınının içinde çalışır. Her birinin belirli bir sınırı vardır: belge gezinmesi, tarayıcı durumu veya yalıtılmış bir worker. Dağıtılmış bir Omnitron örneğini yönetmek yerine bileşenleri ve entegrasyonu gösterirler.

## Yayınlama hattını takip edin {#follow-the-publishing-pipeline}

[Etkileşimli mimari rehberini](./architecture.md#explore-the-pipeline) açın. Altı aşaması, iki belge için yakalanmış gerçek API sonuçlarını ortaya koyar: ayrıştırılmış düğümler, çözümlenmiş çapalar, başarılı ve başarısız kapı çalıştırmaları, anonim projeksiyon ve yayın yapıtları. Son aşama ise açık bir statik/etkileşimli anahtara sahip canlı bir React denetimi ekler.

Bu, yeniden üretilebilir test verileri (fixtures) içeren açıklayıcı bir modeldir. Tarayıcıda bir site derliyormuş gibi davranmaz. Gerçek tanılamayı incelemek için **Eksik hedef** seçeneğini kullanın ve çıktı sınırlarını görmek için **HTML**, **Markdown**, **Arama** ve **Ajan dizini** sekmelerini karşılaştırın.

## Küçük bir belgede gezinin {#navigate-a-small-document}

**Prepare** veya **Verify** seçeneğini belirleyin ya da aralarında geçiş yapmak için düğmeyi kullanın. Seçilen bölüm, Prism'in `DocLayout` ve `DocSidebar` bileşenlerinin içindeki React durumudur. Bu, çalışan bir bileşen önizlemesidir; web sitesinin rotasını değiştirmez. Çevredeki kenar çubuğu ve sayfa bağlantıları ise sitenin gerçek gezinme öğeleridir.

<PrismExample example="doc-layout" hydrate="visible" locale="tr" />

Örneğin kaynak paneli, önizlemeyi oluşturan aynı TSX modülünü gösterir. Reset (Sıfırla) düğmesi bileşeni yeniden bağlar (remount). Uygulama ile görüntülenen kod arasındaki bu bağlantı, Prism'in `ComponentExample` bileşenini kullanan web sitesi örnek sarmalayıcısının bir parçasıdır.

## Yerel bir belgeyi düzenleyin {#edit-a-local-document}

Düzenleyicideki metni değiştirin ve **Save snapshot** seçeneğini seçin. Yakalanan kaynağı incelemek için **Saved Markdown** bölümünü genişletin. Bu işlem yalnızca tarayıcı belleğini günceller: sayfayı yeniden yüklemek düzenlemeyi sıfırlar ve hiçbir belge servisi çağrılmaz.

<PrismExample example="research-editor" hydrate="visible" locale="tr" />

Prism'in `ResearchEditor` bileşeni bir kaynak anlık görüntüsü (snapshot) üretir. Üretim ortamındaki bir içerik yazma uygulaması bu değeri Titan-Lumen'in revizyon farkındalıklı servisine bağlayabilir, ancak kimlik doğrulama, depolama ve çakışma yönetimini kendisi sağlamalıdır. Önizlemedeki zamanlama cümlesi bir performans ölçümü değil, örnek metindir.

## Sınırlı bir hesaplama çalıştırın {#execute-a-bounded-computation}

Çarpanı veya diziyi değiştirin, ardından ifadeyi çalıştırın. Sonuç, bir tarayıcı worker'ı içinde sıfırdan başlatılan bir QuickJS çalıştırması tarafından üretilir. Önceden kaydedilmiş bir çıktı değildir. Örnek hiçbir DOM, ağ, dosya sistemi veya ana bilgisayar kimlik bilgisi erişimi almaz.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Sözdizimi hatası sonuç alanında görünür. Sonraki bir çalıştırma yeni bir yürütme başlatır. Bu deneme alanı JavaScript hesaplamasını gösterir; Omnitron SDK'sını içe aktarmaz veya uzak bir servisi çağırmaz.

## Bir belgeyi farklı biçimlerde okuyun {#read-one-document-in-several-formats}

Aşağıdaki sekmeler Lumen belge yönergeleridir. İçerikleri statik HTML'de mevcuttur; tarayıcı davranışı seçim ve klavye gezinmesi ekler. Sekmeleri değiştirmek için ok tuşlarını veya başa ve sona ulaşmak için Home ve End tuşlarını kullanın.

:::tabs{label="Bir Lumen belgesini inceleyin"}
:::tab{label="HTML" value="html"}
Başlıkları, tabloları ve gezinme öğeleriyle [mimari](./architecture.md) belgesini okuyun.
:::
:::tab{label="Markdown" value="markdown"}
[Mimari Markdown yansısını](/tr/docs/lumen/architecture.md) açın ve aynı herkese açık metni inceleyin.
:::
:::tab{label="Ajan dizini" value="agents"}
Gezinme öğelerini kazımaya gerek kalmadan belgeleri keşfetmek için [ajan dizinini](https://omnitron.dev/llms.txt) kullanın.
:::
:::

## Bu yayında arama yapın {#search-this-publication}

Üst bilgi alanındaki arama denetimini açın ve **Lumen mimarisi** ifadesini arayın. Gerçek belgeye gitmek için bir sonucu takip edin. İstemci, Pagefind varlıklarını bu sitenin yayınlanmış çıktısından yükler; hiçbir Titan arama servisi kullanılmaz. [API dizini](../reference/api-index.mdx), paket ve içe aktarma yolu filtrelerine sahip, oluşturulmuş bir sembol envanteri üzerinde çalışan ayrı bir etkileşimli görünümdür.

Arama ve filtreleme farklı soruları yanıtlar. Tam metin araması bir açıklama bulur; API dizini ise herkese açık bir dışa aktarımı tanımlar. İkisi de açıklanan bir çalışma zamanı davranışının test edildiğini kanıtlamaz.

## İşleme sınırlarını inceleyin {#inspect-rendering-boundaries}

[İçerik yazma rehberi](./authoring.md), tarayıcıda işlenen gerçek bir Mermaid diyagramı, derleme zamanı KaTeX çıktısı ve bir Twoslash tür sorgusu içerir. Bunların başlangıç HTML'lerini ve etkinleştirilmiş durumlarını karşılaştırın. Bir diyagramın kaynak geri dönüşü, bir denklemin dizgilenmiş HTML'i ve derleyici tarafından üretilen bir tür açıklaması, hattın farklı birer aşamasını yansıtır.

Uygulama ayrıntıları için [bu sitenin derlemesi](./this-site.md) sayfasını takip edin. Desteklenen sözdizimi ve kayıt işlemleri için [içerik yazma](./authoring.md) sayfasını kullanın. Bu gösterimler sitenin mevcut Prism temasını ve Lumen ada çalışma zamanını (island runtime) kullanır; ayrı bir uygulama çatısı eklemez.

## Ayrıca bakınız {#see-also}

- [Mimari](./architecture.md)
- [İçerik yazma örnekleri](./authoring.md)
- [Kullanım senaryoları](./use-cases.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Bu sitenin uygulaması](./this-site.md)
