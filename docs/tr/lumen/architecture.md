---
id: "tr/lumen/architecture"
slug: "/tr/docs/lumen/architecture"
title: "Lumen mimarisi"
description: "Bir belgeyi ayrıştırma, erişim projeksiyonu, statik işleme, yerel arama ve tarayıcı etkinleştirme aşamaları boyunca takip edin."
locale: "tr"
canonicalId: "lumen/architecture"
canonicalSha256: "adeac2dc5c5c9a84"
---

# Lumen mimarisi {#lumen-architecture}

Lumen; belge anlamını, yayınlamayı ve tarayıcı davranışını birbirinden ayırır. Derleyici tipli bir ağaç üretir; derlem belge kimliğini atar ve referansları çözer; yayıncı ise seçilen hedef kitlenin çıktılarını üretir. Ardından güvenilir React bileşenleri seçili bölgeleri etkileşimli hale getirir. Bu ayrım, kaynağı bir uygulama modülü olarak ele almadan aynı belgenin bir web sayfasını, bir Markdown istemcisini, bir arama dizinini veya bir PDF'yi beslemesine olanak tanır.

## İşlem hattını keşfedin {#explore-the-pipeline}

Bu çalışan Prism örneğinde bir aşama seçin. Ayrıştırma, bağlantı çözümleme, doğrulama, projeksiyon ve yayınlama panelleri, kurulu Lumen API'lerinden küçük ve kurgusal bir derlem için yakalanan sonuçları gösterir. **Etkinleştir (Activate)** aşaması gerçek bir React durum güncellemesi içerir. Aşama seçiminin kendisi bir siteyi yeniden derlemez veya bir servis başlatmaz.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="tr" />

**Doğrula (Verify)** aşaması kabul edilen bir bağlantıyı eksik bir hedefle karşılaştırır; **Yansıt (Project)** ise kısıtlı içeriği yayınlamadan önce kaldırmanın tarayıcıda gizlemekten neden farklı olduğunu gösterir. **İşle (Render)** ise HTML, Markdown, arama kayıtları ve ajan dizinini incelemenizi sağlar. Kaynak paneli burada kullanılan örnek bileşeni gösterir.

## Belgeyi takip edin {#follow-a-document}

| Aşama | Girdi | Çıktı | Çalıştığı yer |
| --- | --- | --- | --- |
| Ayrıştır | Markdown/PDX ve frontmatter | `LumenDocumentAst`, konumlar ve tanılamalar | Derleme süreci; ayrıştırma API'leri bağımsız olarak da kullanılabilir |
| Birleştir | Ayrıştırılmış belgeler ve rota yapılandırması | Kimlikler, rotalar, çapalar ve bildirilen ilişkileri içeren `CorpusGraph` | Derleme süreci |
| Doğrula | Çizge, belge ağaçları ve seçilen geçitler | Hata veya uyarı içeren adlandırılmış sonuçlar | CLI veya kendi entegrasyonunuz |
| Projeksiyon | Derlem ve hedef kitle rolleri | Türetilmiş üst verilerle birlikte izin verilen belgeler ve bölümler | Herkese açık işleme, dizinleme ve dışa aktarma öncesinde |
| Yayınla | Projeksiyonu alınmış belgeler, güvenilir yerleşim düzeni ve ada kayıt defteri | HTML, paketlenmiş varlıklar, Pagefind dosyaları, Markdown yansıları ve ajan dışa aktarımları | Derleme süreci |
| Etkinleştir | Yayınlanmış HTML, ada tanımlayıcıları ve istemci kayıt defteri | `LumenShell` altında etkileşimli bileşenler | Okuyucunun tarayıcısı |

Aşamalar sorumlulukları tanımlar; her komutun her geçidi çalıştıracağına dair bir söz vermez. [Doğrulama tablosu](#what-checks-prove) bu ayrımı açıklar. Tarayıcı etkinleştirmesi ne tüm kaynak derlemi yeniden ayrıştırır ne de bir Titan servisi başlatır.

## Belge veridir; bileşen güvenilir koddur {#a-document-is-data-a-component-is-trusted-code}

Herkese açık `@omnitron-dev/lumen-ast` giriş noktası `parseDocument`, `parseDocumentSync`, tipli düğümleri ve dönüşümleri dışa aktarır. Ayrıştırıcı; Markdown'ı, desteklenen yönergeleri ve sabit PDX bileşenlerini (widget) kabul eder. Belge metninden MDX içe aktarmalarını, rastgele JavaScript ifadelerini veya olay işleyici ifadelerini çalıştırmaz.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Bir widget, sitenin güvenilir kayıt defterindeki bir bileşeni adlandırır ve serileştirilebilir veri aktarır. Derleme, kullanışlı bir başlangıç önizlemesi üretmek için bu bileşene ihtiyaç duyar; tarayıcı ise davranış bağlamak için karşılık gelen kayda ihtiyaç duyar. Eksik bir kayıt, adından çıkarılan yeni bir bileşen değil bir entegrasyon hatasıdır.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample`, bu web sitesinin Prism'deki `ComponentExample` bileşenini saran sarmalayıcısıdır; her projede kullanılabilen yerleşik bir Lumen etiketi değildir. Kaynağı ve önizlemesi aynı örnek modülünden gelir. Kayıt ve kaynak görüntüleme ayrıntıları için [yazım kılavuzuna](./authoring.md) bakın.

## Çizge belgeleri birbirine bağlar {#the-graph-connects-documents}

`CorpusGraph`; belge kimliklerini, kaynak yollarını, çıktı rotalarını, başlık çapalarını, matematiksel nesneleri ve ilişkileri saklar. Bağlantılar yalnızca dosya adlarına güvenmek yerine çizge üzerinden çözümlenebilir. Açık bağımlılık kenarları bağımlılık sıralamasına katılır; sıradan gezinme bağlantıları döngüler oluşturabilir.

`lumen types --outDir generated`, herkese açık belge kimliklerinin, rotaların ve matematiksel nesne kimliklerinin birleşim (union) tiplerini yayınlar. Uygulamalar, derleme zamanı tanımlayıcı denetimine ihtiyaç duydukları yerlerde bu bildirimleri kullanabilir. Bu işlem, uygulama kodundaki her Markdown bağlantısını veya her rastgele dizeyi otomatik olarak tiplendirmez.

## Denetimlerin kanıtladıkları {#what-checks-prove}

| Denetim | Uygulanan kanıt | Sınır |
| --- | --- | --- |
| Ayrıştırma ve rota birleştirme | Söz dizimi tanılamaları; yinelenen kimlikler/rotalar ve geçersiz rotalar reddedilir | Geçerli bir belge yine de yanlış bir iddia içerebilir |
| `linksGate` ve `anchorsGate` | Dahili hedefler ve parçalar derlem içinde çözümlenir | Harici URL'ler ve dağıtılmış HTTP davranışı ayrı denetimler gerektirir |
| `codeDefaultsGate` | Seçilen belgelenmiş varsayılan değerler, açıkça referans verilen kaynak dosyalar dahil desteklenen TypeScript bildirimleriyle karşılaştırılır | Her çalışma zamanı varsayılanını veya yapılandırma dalını çıkaramaz |
| `undocumentedExportsGate` | Bildirilen semboller ve seçilen kaynak dışa aktarmaları belgeleme kanıtlarıyla eşleştirilir | Bir sembolden bahsedilmesi davranışsal kapsamı kanıtlamaz |
| `codeExamplesGate` | Boş üst düzey kod blokları reddedilir | Örnekleri derlemez veya çalıştırmaz |
| `mathKernelGate` | Matematiksel bağımlılık/referans bütünlüğü, döngü denetimleri ve güncel olmayan çeviri tanılamaları | Bir kanıt asistanı veya teorem doğrulayıcısı değildir |
| Bir `typescript twoslash` kod bloğu | Pakete dahil standart kütüphanelerle o kod bloğunun TypeScript dil servisi analizi | Örneği çalıştırmaz veya bu web sitesinin çalışma alanı bağımlılıklarını çözümlemez |

`lumen check`, yerleşik geçit kümesini ve yapılandırılmış özel geçitleri çalıştırır; `--gates` bir alt küme seçer. `lumen build` ise ayrıştırma/rota denetimlerini, yapılandırılmış bağlantı/çapa denetimlerini ve özel geçitleri yürütür. Tüm `check` paketini örtülü olarak çalıştırmaz. Yayınlamanın bu hatalarda durması gerektiğinde kırık bağlantıları ve çapaları `throw` olarak yapılandırın.

Bu depo, kendi taahhütlerini kapsamak için kaynak, içe aktarma, rota ve tarayıcı denetimleri ekler. Bu betikler web sitesi entegrasyonudur; yeni bir Lumen projesi tarafından otomatik olarak devralınan yetenekler değildir. Bir başarısızlık kanıtını adlandırmalıdır: ayrıştırma hatası, çözümlenmemiş çapa, geçersiz içe aktarma, erişilemeyen denetim veya hatalı metin.

## Tek herkese açık projeksiyon, birden çok çıktı {#one-public-projection-several-outputs}

Varsayılan hedef kitle anonimdir. `projectDocumentAst`, `projectCorpusDocument` ve `projectCorpus` herkese açık çıktıları türetmeden önce erişim kurallarını uygular. Projeksiyonu alınmış ağaç; HTML, arama metni, Markdown yansıları ve ajan dışa aktarımları için içerik sağlar. Herkese açık gezinme ve yerleşim düzeni verileri aynı projeksiyonu alınmış derlemi kullanmalıdır.

Statik bir çıktının istek zamanı kimlik denetimi yoktur. Ayrıcalıklı bir derlemeyi alan herkes, arama parçaları ve Markdown dışa aktarımları dahil olmak üzere dosyalarını okuyabilir. Herkese açık ve ayrıcalıklı çıktıları ayrı yayınlama sınırlarında tutun ve tüm çıktı biçimlerini denetleyin. Bir gezinme öğesini gizlemek bir erişim politikası değildir.

Pagefind, derleme sırasında yerel bir dizin oluşturur. Tarayıcı, yayınlanmış modüllerini ve parçalarını sitenin sunucusundan alır; sıradan sorgular bir arama SaaS'ı veya Titan uç noktası gerektirmez. Barındırma günlükleriniz, özel adalarınız, analitik araçlarınız ve ek arama sağlayıcılarınız ayrı gizlilik kararları olarak kalır. Pagefind, her belgeyi kanonik yerel ayarı altında dizinler (yalnızca belirtilmediğinde yapılandırılmış varsayılana geri döner), yerel ayar başına başlık dizinleri (`lumen-titles.<tag>.<hash>.json`) üretir ve — Japonca ICU desteği belirsiz olmayan sınırlar tespit ettiğinde — özet doğrulamasıyla isteğe bağlı olarak yüklenen doğrulanmış bir Japonca bölümleme tablosu (`lumen-segments.ja.<hash>.json`) üretir. Hem Worker hem de satır içi arama istemcileri, üst veri önbellek etiketi olarak `pagefind-entry.json` dosyasının SHA-256 özetini kullanır, dosya aktarımı başına 15 saniye boşta kalma / 90 saniye toplam süre tanır ve geçici ağ/408/429/5xx hatalarında önbelleği atlayan tek bir yeniden deneme gerçekleştirir; tüm `pagefind/` dizinini birlikte dağıtın ve üretilen dil dizinlerini açıkça doğrulayın.

`/manual/` adresinde barındırılan bir kılavuz için, özel bir `LumenSearchDialog` bileşenini `/manual/pagefind/pagefind.js` konumuna yönlendirin. Lumen 0.4.13, rotaları dizine göreli olarak saklar ve dağıtım ön ekini çözümlemeyi Pagefind'a bırakır. Herkese açık `buildSearchIndex` girdileri tam site yolunu içerir ve `trailingSlash` ayarına uyar.

## Statik HTML ve seçici React etkinleştirme {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui`; `LumenShell`, ada çalışma zamanı temel yapı taşlarını, gezinme ve arama bileşenlerini dışa aktarır. Adalar, kabuğun React sağlayıcı bağlamını paylaşır. `load`, `idle`, `visible` veya `interaction` tetikleyicileri etkinleştirme zamanlamasını kontrol eder. Çalışma zamanı, yerine geçecek içerik işlenene kadar sunucu önizlemesini korur; ertelenen kod yüklenirken kaynak HTML kullanılabilir kalır.

Bu kılavuz; üst bilgi, arama ve örnekler için site genelinde bir istemci sağlar. Varsayılan yerleşim düzenini ve istemciyi kullanan projelerde Lumen, istemciyi belge sekmeleri, diyagramlar veya widget'lar içeren sayfalarda yükler. Tek denetimi bir `:::tabs` grubu olan bir kılavuz klavye gezinmesi elde eder ve aynı derlemedeki düz Markdown sayfaları istemci betiğine ihtiyaç duymaz. Tüm paneller etkinleştirmeden önce okunabilir kalır. Sekme hidrasyonu sırasında, halihazırda klavye odağını içeren bir panel URL parçasına (fragment) göre öncelik alır ve değerini eşleşen `syncKey` gruplarına yayar; `LumenShell` ise bir sekme grubunun altındaki bağlantıların tıklama sırasında kaymasını önlemek için belgenin herhangi bir yerindeki etkin işaretçi basımı bitene kadar statik sekme panellerini daraltmayı erteler.

Bir ada bir güvenlik sanal alanı (sandbox) değildir. Güvenilir bileşen kodu, istemci uygulamanızın sıradan yeteneklerine sahiptir. Yalıtılmış QuickJS oyun alanı farklı bir sınıra sahip ayrı bir yürütme mekanizmasıdır. Bir adanın gecikmeli yüklenmesini erişim kısıtlaması olarak kullanmayın.

Mermaid de ayrı bir tarayıcı iş yüküdür: asıl motoru, etkinleştirmeden sonra diyagram kaynağını SVG'ye dönüştürür. JavaScript olmadan okuyucular yedek olarak kaynak metni görür. Söz dizimi vurgulama, açıkça istenen Twoslash analizi ve KaTeX HTML dizgisi derleme sırasında gerçekleşebilir. Bu işlemlerin farklı maliyetleri vardır ve her özelliğin statik olduğu yönünde tek bir iddiada birleştirilmemelidir.

### Büyük bir derlemi işleme {#rendering-a-large-corpus}

Lumen 0.4.13 sürümünden itibaren işleyici, varsayılan olarak aynı anda dört belge işler. Farklı bir pozitif tam sayı seçmek için `lumen.config.ts` içinde `renderConcurrency` ayarını yapın. Bir sayfanın 30 saniyelik zaman sınırı, işlenmesi başladığında başlar. Bir sayfa başarısız olursa Lumen etkin işlemeleri iptal eder ve önceden yayınlanmış nesli korur. Sonraki bir sayfa daha önce tamamlansa bile rotalar ve bildirim (manifest) girdileri derlem sırasını izler. İşleyici, askıya alınmış React önizlemelerinin paralel bir derleme sırasında yüklemeyi tamamlayabilmesi için sayfalar arasında yürütmeyi devreder. Tek bir değişmez Prism kimliği kullanan statik derlemeler için `externalSsrStyles: true`, `cacheSsrThemes: true` (`@omnitron-dev/prism/core` içindeki `createPrismSsrThemeScope()` ile desteklenir), `singleClientStylesheet: true` ve `compactCodeLines: true` ayarları sayfalar arasında ortak CSS ve satır sarmalayıcılarını tekilleştirir. Programatik tüketiciler derlem yükleme, denetim ve işleme adımlarını `withLumenProject(root, async ({ config, build }) => { ... })` içine sarar.
[Statik işleyici](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/lumen/src/ssg/ssg-engine.ts)

## Biçimler ve çalışma zamanı giriş noktaları {#formats-and-runtime-entry-points}

| İhtiyaç | Herkese açık giriş noktası veya komut | Entegrasyon sınırı |
| --- | --- | --- |
| Bir belgeyi ayrıştırma veya dönüştürme | `@omnitron-dev/lumen-ast` | Tipli ağaç ve çıktı dönüşümleri |
| Tarayıcıda sözdizimi vurgulama veya diyagramlar | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | İlgili tarayıcı özelliğini yükleyin; kapsamlı sunucu odaklı bir içe aktarımdan kaçının |
| Statik proje | `@omnitron-dev/lumen`, `lumen check/build/serve` | Derleme yapılandırması, derlem, yerleşim ve dağıtım |
| Paylaşılan UI ve adacıklar | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Bileşenleri ve istemci davranışını açıkça kaydedin |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Yalnızca Node üzerinde çalışan çevrimdışı Typst worker; seçili sayfa bölümleri ve yazı tipleri |
| Yerel ajan erişimi | `lumen mcp --stdio` | Anonim yerel derlem projeksiyonu; yalnızca Node için MCP sözleşmesi |
| Kimlik doğrulamalı canlı belgeler | `@omnitron-dev/titan-lumen` | Konak uygulama, kabul edilen Netron kimliği, kalıcılık ve politikalar |

PDF dışa aktarma işlemi, paketle birlikte gelen yazı tiplerini ve bellek içi bir kaynağı kullanan gerçek bir Typst derleyicisiyle çalışır. Paket kayıt defteri veya konak sistem yazı tipi araması yapmaz. Desteklenmeyen matematiksel ifadeler veya eksik glifler hataya neden olur; diyagramlar bu çıktıda kaynak hallerini korur. Bu işlem sitenin React yerleşiminin bir ekran görüntüsü değil, bir belge dışa aktarım çıktısıdır.

Titan-Lumen; `LumenService` bileşenini, modül fabrikasını, erişim filtrelemesini, revizyon farkındalığına sahip canlı düzenlemeyi ve `LumenMcpAdapter` sınıfını dışa açar (bkz. [Titan-Lumen modül kılavuzu](../titan/modules/lumen.mdx)). Roller, kabul edilen Netron çağrısından gelir. HTTP MCP bağdaştırıcısı, konak uygulamanın mevcut Netron işleyicisi üzerinden yetkilendirme yapar; ayrı bir kimlik doğrulama yığını veya dinleyici oluşturmaz. Yerel dosya araması, statik Pagefind aramasından ayrıdır. İsteğe bağlı olarak yapılandırılan bir bilgi tabanı ek bir bilgi getirme bağımlılığı ekler. Mevcut sunucu araması bir `locale` seçeneğini kabul eder ancak bunu her iki kaynağa da uygulamaz; bu seçeneği zorunlu bir dil filtresi olarak kullanmayın. Bunun düzeltilmesi, bilgi tabanı sorgulaması da dahil olmak üzere sonuç sınırlarından önce uygulanan ortak bir filtreleme sözleşmesi gerektirir.

## Adım adım örneği yeniden üretme {#reproduce-the-walkthrough}

Bu web sitesi deposunda, `.xec/tasks/lumen-example.js` içindeki Xec görevi herkese açık paket dışa aktarımlarını kullanarak geçici bir iki belgeli derlem oluşturur. Gerçek ayrıştırıcıyı, grafiği, bağlantı/çapa kapılarını, hedef kitle projeksiyonunu, serileştiricileri ve Pagefind oluşturucusunu çalıştırır; ardından sonuçları `src/data/lumen-pipeline.json` dosyasına kaydeder.

Sabitlenmiş bağımlılık kurulumundan sonra web sitesi deposunun kök dizininden:

```bash
pnpm exec xec run check-lumen-example
```

Bu kontrol, kasıtlı olarak bozuk bırakılmış bir bağlantı ve örnekteki ekip notunun herkese açık çıktılardan çıkarılması dahil olmak üzere yakalanan sonucu kurulu SDK ile karşılaştırır. Normal `pnpm build` komutu bu kontrolü içerir. İnceleme için fikstürü yeniden oluşturmak üzere `pnpm exec xec run update-lumen-example` komutunu kullanın. Bu, yerleşik bir ek Lumen komutu değil, web sitesine özgü bir gösterim kontrolüdür. Tam statik sitenin yine de kendi derleme ve tarayıcı doğrulamasına ihtiyacı vardır.

## Gerçekleştirmeyi inceleme {#review-the-implementation}

Ana kaynak sınırları `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` ve `packages/titan-lumen/src` dizinleridir. Hangi giriş noktalarının herkese açık olduğunu paket bildirimleri tanımlar. Güvendiğiniz davranış için gerçekleştirmeyi ve testleri okuyun; dışa aktarılan tip adları ve geçmiş denetim raporları tek başlarına bu davranışı garanti etmez.

## Ayrıca bkz. {#see-also}

- [Kullanım senaryoları ve dağıtım sorumlulukları](./use-cases.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Çalışan vitrin](./showcase.md)
- [Yazım ve dışa aktarma komutları](./authoring.md)
- [Bu web sitesinin gerçekleştirmesi](./this-site.md)
