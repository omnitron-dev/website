---
id: "tr/lumen/architecture"
slug: "/tr/docs/lumen/architecture"
title: "Lumen mimarisi"
description: "Bir belgenin ayrıştırma, erişim projeksiyonu, statik işleme, yerel arama ve tarayıcı etkinleştirme aşamalarından geçişini izleyin."
locale: "tr"
canonicalId: "lumen/architecture"
canonicalSha256: "a946690f0ea2f68a"
---

# Lumen mimarisi {#lumen-architecture}

Lumen belge anlamını, yayınlamayı ve tarayıcı davranışını birbirinden ayırır. Derleyici tipli bir ağaç üretir; derlem (corpus) belge kimliğini atar ve referansları çözer; yayıncı ise seçilen hedef kitleye ait yapıtları (artifacts) oluşturur. Ardından güvenilir React bileşenleri seçili bölgeleri etkileşimli hâle getirir. Bu ayrım, aynı belgenin kaynak metni bir uygulama modülü gibi ele almadan bir web sayfasını, bir Markdown istemcisini, bir arama dizinini veya bir PDF'yi besleyebilmesini sağlar.

## İş hattını keşfedin {#explore-the-pipeline}

Bu çalışan Prism örneğinde bir aşama seçin. Ayrıştırma, bağlantı çözümleme, doğrulama, projeksiyon ve yayınlama panelleri, küçük ve kurgusal bir derlem için kurulu Lumen API'lerinden yakalanan sonuçları gösterir. **Etkinleştir (Activate)** aşaması gerçek bir React durum güncellemesi içerir. Aşama seçiminin kendisi bir siteyi yeniden derlemez veya bir servis başlatmaz.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="tr" />

**Doğrula (Verify)** aşaması kabul edilen bir bağlantıyı eksik bir hedefle karşılaştırır; **Projeksiyon (Project)** ise kısıtlı içeriği yayınlamadan önce kaldırmanın tarayıcıda gizlemekten neden farklı olduğunu gösterir. **İşle (Render)**, HTML, Markdown, arama kayıtları ve ajan dizinini incelemenizi sağlar. Kaynak paneli, burada kullanılan örnek bileşeni gösterir.

## Bir belgeyi izleyin {#follow-a-document}

| Aşama | Girdi | Çıktı | Çalışma ortamı |
| --- | --- | --- | --- |
| Ayrıştır | Markdown/PDX ve frontmatter | `LumenDocumentAst`, konumlar ve tanılamalar (diagnostics) | Derleme süreci; ayrıştırma API'leri bağımsız olarak da kullanılabilir |
| Birleştir | Ayrıştırılmış belgeler ve rota yapılandırması | Kimlikler, rotalar, çapalar (anchors) ve bildirilen ilişkileri içeren `CorpusGraph` | Derleme süreci |
| Doğrula | Graf, belge ağaçları ve seçilen kapılar (gates) | Hata veya uyarılar içeren adlandırılmış sonuçlar | CLI veya kendi entegrasyonunuz |
| Projeksiyon | Derlem ve hedef kitle rolleri | Türetilmiş üst verilerle birlikte izin verilen belgeler ve bölümler | Herkese açık işleme, dizinleme ve dışa aktarımlardan önce |
| Yayınla | Projeksiyonu yapılmış belgeler, güvenilir yerleşim ve ada (island) kayıt defteri | HTML, paketlenmiş varlıklar, Pagefind dosyaları, Markdown yansımaları (mirrors) ve ajan dışa aktarımları | Derleme süreci |
| Etkinleştir | Yayınlanmış HTML, ada tanımlayıcıları ve istemci kayıt defteri | `LumenShell` altında etkileşimli bileşenler | Okuyucunun tarayıcısı |

Aşamalar sorumlulukları tanımlar; her komutun her kapıyı çalıştıracağına dair bir söz vermez. [Doğrulama tablosu](#what-checks-prove) bu ayrımı açıklar. Tarayıcı etkinleştirmesi ne tüm kaynak derlemi yeniden ayrıştırır ne de bir Titan servisi başlatır.

## Belge veridir; bileşen güvenilir koddur {#a-document-is-data-a-component-is-trusted-code}

Herkese açık `@omnitron-dev/lumen-ast` giriş noktası `parseDocument`, `parseDocumentSync`, tipli düğümler ve dönüşümleri dışa aktarır. Ayrıştırıcı Markdown, desteklenen yönergeler ve değişmez (literal) PDX widget'larını kabul eder. Belge metninden MDX içe aktarımlarını, keyfî JavaScript ifadelerini veya olay işleyici (event-handler) ifadelerini çalıştırmaz.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Bir widget, sitenin güvenilir kayıt defterindeki bir bileşeni adlandırır ve serileştirilebilir veri geçirir. Derleme süreci yararlı bir ilk önizleme üretmek için bu bileşene ihtiyaç duyar; tarayıcı ise davranışı bağlamak için ilgili kayda ihtiyaç duyar. Eksik bir kayıt, adından çıkarılan yeni bir bileşen değil, bir entegrasyon hatasıdır.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample`, bu web sitesinin Prism'in `ComponentExample` bileşeni etrafındaki sarmalayıcısıdır; her projede bulunan yerleşik bir Lumen etiketi değildir. Kaynağı ve önizlemesi aynı örnek modülünden gelir. Kayıt ve kaynak görüntüleme ayrıntıları için [yazım rehberine](./authoring.md) bakın.

## Graf belgeleri birbirine bağlar {#the-graph-connects-documents}

`CorpusGraph` belge kimliklerini, kaynak yollarını, çıktı rotalarını, başlık çapalarını, matematiksel nesneleri ve ilişkileri saklar. Bağlantılar yalnızca dosya adlarına güvenmek yerine graf üzerinden çözümlenebilir. Açık bağımlılık kenarları bağımlılık sıralamasına katılır; sıradan gezinme bağlantıları döngüler oluşturabilir.

`lumen types --outDir generated` komutu herkese açık belge kimliklerinin, rotaların ve matematiksel nesne kimliklerinin birleşim (union) tiplerini yayınlar. Uygulamalar derleme zamanı tanımlayıcı denetimine ihtiyaç duydukları yerlerde bu bildirimleri kullanabilir. Bu, uygulama kodundaki her Markdown bağlantısını veya her keyfî dizeyi otomatik olarak tiplendirmez.

## Kontroller neyi kanıtlar {#what-checks-prove}

| Kontrol | Uygulanan kanıt | Sınır |
| --- | --- | --- |
| Ayrıştırma ve rota birleştirme | Sözdizimi tanılamaları; yinelenen kimlikler/rotalar ve geçersiz rotalar reddedilir | Geçerli bir belge yine de hatalı bir iddia içerebilir |
| `linksGate` ve `anchorsGate` | Dahili hedefler ve parçalar (fragments) derlem içinde çözümlenir | Harici URL'ler ve dağıtılmış HTTP davranışı ayrı kontroller gerektirir |
| `codeDefaultsGate` | Seçilen belgelenmiş varsayılan değerler, açıkça referans verilen kaynak dosyalar da dahil olmak üzere desteklenen TypeScript bildirimleriyle karşılaştırılır | Her çalışma zamanı varsayılanını veya yapılandırma dalını çıkaramaz |
| `undocumentedExportsGate` | Bildirilen semboller ve seçilen kaynak dışa aktarımları belgelendirme kanıtlarıyla eşleştirilir | Bir sembolden bahsedilmesi davranışsal kapsamı kanıtlamaz |
| `codeExamplesGate` | Boş üst düzey kod blokları reddedilir | Örnekleri derlemez veya çalıştırmaz |
| `mathKernelGate` | Matematiksel bağımlılık/referans bütünlüğü, döngü kontrolleri ve eski çeviri tanılamaları | Bir kanıt asistanı veya teorem doğrulayıcı değildir |
| Bir `typescript twoslash` kod bloğu | Paketlenmiş standart kütüphanelerle söz konusu kod bloğunun TypeScript dil servisi analizi | Örneği çalıştırmaz veya bu web sitesinin çalışma alanı bağımlılıklarını çözümlemez |

`lumen check` yerleşik kapı kümesini ve yapılandırılmış özel kapıları çalıştırır; `--gates` bir alt küme seçer. `lumen build` ise ayrıştırma/rota kontrollerini, yapılandırılmış bağlantı/çapa kontrollerini ve özel kapıları yürütür. Tüm `check` paketini örtük olarak çalıştırmaz. Yayınlamanın bu hatalarda durması gerektiğinde kırık bağlantıları ve çapaları `throw` olarak yapılandırın.

Bu depo kendi vaatlerini kapsamak için kaynak, içe aktarım, rota ve tarayıcı kontrolleri ekler. Bu betikler yeni bir Lumen projesi tarafından otomatik olarak devralınan yetenekler değil, web sitesi entegrasyonudur. Bir başarısızlık kanıtını adlandırmalıdır: ayrıştırma hatası, çözümlenemeyen çapa, geçersiz içe aktarım, erişilemeyen denetim veya hatalı metin.

## Tek bir herkese açık projeksiyon, birden fazla çıktı {#one-public-projection-several-outputs}

Varsayılan hedef kitle anonimdir. `projectDocumentAst`, `projectCorpusDocument` ve `projectCorpus`, herkese açık çıktıları türetmeden önce erişim kurallarını uygular. Projeksiyonu yapılmış ağaç; HTML, arama metni, Markdown yansımaları ve ajan dışa aktarımları için içerik sağlar. Herkese açık gezinme ve yerleşim verileri aynı projeksiyonu yapılmış derlemi kullanmalıdır.

Statik bir yapıtın istek zamanı kimlik denetimi yoktur. Ayrıcalıklı bir derlemeyi alan herkes, arama parçaları (shards) ve Markdown dışa aktarımları dahil olmak üzere dosyalarını okuyabilir. Herkese açık ve ayrıcalıklı yapıtları ayrı yayınlama sınırları içinde tutun ve tüm çıktı biçimlerini denetleyin. Bir gezinme öğesini gizlemek bir erişim politikası değildir.

Pagefind derleme sırasında yerel bir dizin oluşturur. Tarayıcı, yayınlanmış modüllerini ve parçalarını sitenin barındırıcısından alır; sıradan sorgular bir arama SaaS'ı veya Titan uç noktası gerektirmez. Barındırma günlükleriniz, özel adalarınız, analitikleriniz ve ek arama sağlayıcılarınız ayrı gizlilik kararları olarak kalır. Lumen 0.4.13 sürümünden itibaren Pagefind her belgeyi kendi kanonik yerel ayarı (canonical locale) altında dizinler; yapılandırılmış varsayılan değer yalnızca yerel ayarı olmayan belgeler için kullanılır. Çok dilli bir site yayınlarken üretilen dil dizinlerini doğrulayın.

`/manual/` altında barındırılan bir kılavuz için özel bir `LumenSearchDialog` bileşenini `/manual/pagefind/pagefind.js` adresine yönlendirin. Lumen 0.4.13, rotaları dizine göre göreceli olarak saklar ve dağıtım önekini çözümlemeyi Pagefind'a bırakır. Herkese açık `buildSearchIndex` girdileri tam site yolunu içerir ve `trailingSlash` ayarına uyar.

## Statik HTML ve seçici React etkinleştirmesi {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui` paketi `LumenShell`, ada çalışma zamanı temel yapı taşları (primitives), gezinme ve arama bileşenlerini dışa aktarır. Adalar kabuğun (shell) React sağlayıcı bağlamını paylaşır. `load`, `idle`, `visible` veya `interaction` tetikleyicileri etkinleştirme zamanlamasını kontrol eder. Çalışma zamanı, yerine geçecek içerik işlenene (commit) kadar sunucu önizlemesini korur; ertelenmiş kod yüklenirken kaynak HTML kullanılabilir kalır.

Bu kılavuz; üst bilgisi, araması ve örnekleri için site genelinde bir istemci sağlar. Varsayılan yerleşimi ve istemciyi kullanan projelerde Lumen 0.4.13, istemciyi belge sekmeleri, diyagramlar veya widget'lar içeren sayfalarda yükler. Tek denetimi bir `:::tabs` grubu olan bir kılavuz klavye gezinmesi kazanır ve aynı derlemedeki düz Markdown sayfaları hiçbir istemci betiğine ihtiyaç duymaz. Tüm paneller etkinleştirme öncesinde okunabilir kalır.

Bir ada bir güvenlik korumalı alanı (sandbox) değildir. Güvenilir bileşen kodu, istemci uygulamanızın olağan yeteneklerine sahiptir. İzole edilmiş QuickJS oyun alanı (playground) farklı bir sınıra sahip ayrı bir yürütme mekanizmasıdır. Bir adanın gecikmeli yüklenmesini erişim kısıtlaması olarak kullanmayın.

Mermaid de ayrı bir tarayıcı iş yüküdür: gerçek motoru, etkinleştirmeden sonra diyagram kaynağını SVG'ye dönüştürür. JavaScript olmadan okuyucular yedek kaynak metni görür. Sözdizimi vurgulama, açıkça istenen Twoslash analizi ve KaTeX HTML dizgisi derleme sırasında gerçekleşebilir. Bu işlemlerin farklı maliyetleri vardır ve her özelliğin statik olduğu iddiası altında birleştirilmemelidir.

### Büyük bir derlemi işleme {#rendering-a-large-corpus}

Lumen 0.4.13 sürümünden itibaren işleyici (renderer) varsayılan olarak aynı anda dört belge işler. Farklı bir pozitif tam sayı seçmek için `lumen.config.ts` dosyasında `renderConcurrency` ayarını belirleyin. Bir sayfanın 30 saniyelik zaman aşımı süresi işlenmesi başladığında başlar. Bir sayfa başarısız olursa Lumen etkin işlemeleri iptal eder ve önceki yayınlanmış nesli korur. Daha sonraki bir sayfa daha önce tamamlansa bile rotalar ve bildirim (manifest) girdileri derlem sırasını izler. 0.4.15 sürümünde işleyici, askıya alınmış (suspended) React önizlemelerinin paralel bir derleme sırasında yüklenmesini tamamlayabilmesi için sayfalar arasında yürütmeyi devreder.
[Statik işleyici](https://github.com/omnitron-dev/omni/blob/v0.4.15/packages/lumen/src/ssg/ssg-engine.ts)

## Biçimler ve çalışma zamanı giriş noktaları {#formats-and-runtime-entry-points}

| İhtiyaç | Herkese açık giriş noktası veya komut | Entegrasyon sınırı |
| --- | --- | --- |
| Bir belgeyi ayrıştırma veya dönüştürme | `@omnitron-dev/lumen-ast` | Tipli ağaç ve çıktı dönüşümleri |
| Tarayıcı vurgulama veya diyagramları | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | İlgili tarayıcı özelliğini yükleyin; kapsamlı sunucu odaklı bir içe aktarımdan kaçının |
| Statik proje | `@omnitron-dev/lumen`, `lumen check/build/serve` | Derleme yapılandırması, derlem, yerleşim ve dağıtım |
| Paylaşılan kullanıcı arayüzü ve adalar | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Bileşenleri ve istemci davranışını açıkça kaydedin |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Yalnızca Node üzerinde çalışan çevrimdışı Typst çalışanı (worker); seçili kağıt bölümleri ve yazı tipleri |
| Yerel ajan erişimi | `lumen mcp --stdio` | Anonim yerel derlem projeksiyonu; yalnızca Node MCP sözleşmesi |
| Kimliği doğrulanmış canlı belgeler | `@omnitron-dev/titan-lumen` | Barındırıcı uygulama, kabul edilmiş Netron kimliği, kalıcılık ve politikalar |

PDF dışa aktarımı, paketlenmiş yazı tipleri ve bellek içi bir kaynak ile gerçek bir Typst derleyicisi kullanır. Paket kayıt defteri veya barındırıcı yazı tipi araması yapmaz. Desteklenmeyen matematik ifadeleri veya eksik glifler hataya yol açar; diyagramlar bu çıktıda kaynak hâlini korur. Bu, sitenin React yerleşiminin bir ekran görüntüsü değil, bir belge dışa aktarımıdır.

Titan-Lumen; `LumenService`'i, modül fabrikasını (module factory), erişim filtrelemeyi, revizyon duyarlı canlı düzenlemeyi ve `LumenMcpAdapter`'ı dışa açar. Roller, kabul edilmiş Netron çağrısından gelir. HTTP MCP bağdaştırıcısı, barındırıcının mevcut Netron işleyicisi üzerinden yetki devreder; başka bir kimlik doğrulama yığını veya dinleyici kurmaz. Yerel dosya araması statik Pagefind aramasından ayrıdır. İsteğe bağlı olarak yapılandırılan bir bilgi tabanı ek bir getirme (retrieval) bağımlılığı ekler. Mevcut sunucu araması bir `locale` seçeneği kabul eder ancak bunu hiçbir kaynağa uygulamaz; bu seçeneği zorunlu bir dil filtresi olarak kullanmayın. Bunu düzeltmek, bilgi tabanı getirmesi dahil olmak üzere sonuç sınırlarından önce uygulanan ortak bir filtreleme sözleşmesi gerektirir.

## Adım adım incelemeyi yeniden üretin {#reproduce-the-walkthrough}

Bu web sitesi deposunda, `.xec/tasks/lumen-example.js` içindeki Xec görevi, genel paket dışa aktarımlarını kullanarak iki belgeli geçici bir derlem oluşturur. Gerçek ayrıştırıcıyı, grafı, bağlantı/çapa kapılarını, hedef kitle projeksiyonunu, serileştiricileri ve Pagefind oluşturucuyu çalıştırır; ardından sonuçlarını `src/data/lumen-pipeline.json` dosyasına kaydeder.

Sabitlenmiş bağımlılık kurulumunun ardından web sitesi deposunun kök dizininden:

```bash
pnpm exec xec run check-lumen-example
```

Bu denetim, yakalanan sonucu kurulu SDK ile karşılaştırır; buna kasıtlı olarak bozulmuş bir bağlantı ve örnekteki ekip notunun genel çıktılardan hariç tutulması da dahildir. Standart `pnpm build` komutu bu denetimi içerir. İnceleme için fikstürü yeniden oluşturmak amacıyla `pnpm exec xec run update-lumen-example` komutunu kullanın. Bu, yerleşik bir ek Lumen komutu değil, web sitesine özgü bir gösterim denetimidir. Statik sitenin tamamı yine kendi derleme ve tarayıcı doğrulamasını gerektirir.

## Gerçekleştirimi inceleyin {#review-the-implementation}

Temel kaynak kod sınırları `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` ve `packages/titan-lumen/src` dizinleridir. Hangi giriş noktalarının genel olduğunu paket manifestleri tanımlar. Dayandığınız davranışlar için gerçekleştirimi ve testleri okuyun; dışa aktarılan tür adları ve geçmiş denetim raporları bu davranışı tek başına belirlemez.

## Ayrıca bkz. {#see-also}

- [Kullanım senaryoları ve dağıtım sorumlulukları](./use-cases.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Çalışan vitrin](./showcase.md)
- [Yazım ve dışa aktarma komutları](./authoring.md)
- [Bu web sitesinin gerçekleştirimi](./this-site.md)
