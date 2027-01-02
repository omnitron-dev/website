---
id: "tr/lumen/architecture"
slug: "/tr/docs/lumen/architecture"
title: "Lumen mimarisi"
description: "Bir belgeyi ayrıştırma, erişim projeksiyonu, statik işleme, yerel arama ve tarayıcı etkinleştirme aşamaları boyunca takip edin."
locale: "tr"
canonicalId: "lumen/architecture"
canonicalSha256: "4b7e480009bcc570"
---

# Lumen mimarisi {#lumen-architecture}

Lumen; belge anlamını, yayımlamayı ve tarayıcı davranışını birbirinden ayırır. Derleyici tipli bir ağaç üretir; korpus belge kimliğini atar ve referansları çözer; yayımlayıcı ise seçilen hedef kitlenin çıktılarını üretir. Ardından güvenilir React bileşenleri seçili bölgeleri etkileşimli hale getirir. Bu ayrım, aynı belgenin kaynağı bir uygulama modülü gibi ele almadan bir web sayfasını, bir Markdown istemcisini, bir arama dizinini veya bir PDF'yi beslemesine olanak tanır.

## İşlem hattını keşfedin {#explore-the-pipeline}

Bu çalışan Prism örneğinde bir aşama seçin. Ayrıştırma, bağlantı çözme, doğrulama, projeksiyon ve yayımlama panelleri, küçük bir kurgusal korpus için kurulu Lumen API'lerinden yakalanan sonuçları gösterir. **Etkinleştirme (Activate)** aşaması gerçek bir React durum güncellemesi içerir. Aşama seçiminin kendisi bir siteyi yeniden derlemez veya bir servis başlatmaz.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="tr" />

**Doğrulama (Verify)** aşaması kabul edilen bir bağlantıyı eksik bir hedefle karşılaştırır; **Projeksiyon (Project)**, kısıtlı içeriği yayımlamadan önce kaldırmanın tarayıcıda gizlemekten neden farklı olduğunu gösterir. **İşleme (Render)** ise HTML'yi, Markdown'ı, arama kayıtlarını ve ajan dizinini incelemenize olanak tanır. Kaynak paneli burada kullanılan örnek bileşeni gösterir.

## Bir belgeyi takip edin {#follow-a-document}

| Aşama | Girdi | Çıktı | Çalışma ortamı |
| --- | --- | --- | --- |
| Ayrıştırma (Parse) | Markdown/PDX ve frontmatter | `LumenDocumentAst`, konumlar ve tanılar | Derleme süreci; ayrıştırma API'leri bağımsız olarak da kullanılabilir |
| Birleştirme (Assemble) | Ayrıştırılmış belgeler ve rota yapılandırması | Kimlikler, rotalar, çapalar ve tanımlı ilişkiler içeren `CorpusGraph` | Derleme süreci |
| Doğrulama (Verify) | Grafik, belge ağaçları ve seçilen kapılar | Hatalar veya uyarılar içeren adlandırılmış sonuçlar | CLI veya kendi entegrasyonunuz |
| Projeksiyon (Project) | Korpus ve hedef kitle rolleri | Türetilmiş üst verilerle birlikte izin verilen belgeler ve bölümler | Herkese açık işleme, dizinleme ve dışa aktarımlardan önce |
| Yayımlama (Publish) | Projeksiyonu yapılmış belgeler, güvenilir düzen ve ada kayıt defteri | HTML, paketlenmiş varlıklar, Pagefind dosyaları, Markdown aynaları ve ajan dışa aktarımları | Derleme süreci |
| Etkinleştirme (Activate) | Yayımlanmış HTML, ada tanımlayıcıları ve istemci kayıt defteri | `LumenShell` altında etkileşimli bileşenler | Okuyucunun tarayıcısı |

Aşamalar sorumlulukları tanımlar; her komutun her kapıyı çalıştıracağına dair bir garanti değildir. [Doğrulama tablosu](#what-checks-prove) bu ayrımı açıklar. Tarayıcı etkinleştirmesi ne tüm kaynak korpusunu yeniden ayrıştırır ne de bir Titan servisi başlatır.

## Belge veridir; bileşen güvenilir koddur {#a-document-is-data-a-component-is-trusted-code}

Herkese açık `@omnitron-dev/lumen-ast` giriş noktası `parseDocument`, `parseDocumentSync`, tipli düğümler ve dönüşümleri dışa aktarır. Ayrıştırıcı; Markdown, desteklenen yönergeler ve değişmez (literal) PDX widget'larını kabul eder. Belge metninden MDX içe aktarımlarını, keyfi JavaScript ifadelerini veya olay işleyici ifadelerini çalıştırmaz.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Bir widget, sitenin güvenilir kayıt defterindeki bir bileşeni adlandırır ve serileştirilebilir veri aktarır. Derleme, kullanışlı bir ilk önizleme üretmek için o bileşene ihtiyaç duyar; tarayıcı ise davranış bağlamak için karşılık gelen kayda ihtiyaç duyar. Eksik bir kayıt bir entegrasyon hatasıdır; adından çıkarılan yeni bir bileşen değildir.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample`, bu web sitesinin Lumen UI'nin `ComponentExample` (`@omnitron-dev/lumen-ui/blocks`) bileşeni etrafındaki sarmalayıcısıdır; her projede bulunan yerleşik bir Lumen etiketi değildir. Kaynağı ve önizlemesi aynı örnek modülden gelir. Kayıt ve kaynak görüntüleme ayrıntıları için [içerik yazımı](./authoring.md) sayfasına bakın.

## Grafik belgeleri birbirine bağlar {#the-graph-connects-documents}

`CorpusGraph`; belge kimliklerini, kaynak yollarını, çıktı rotalarını, başlık çapalarını, matematiksel nesneleri ve ilişkileri saklar. Bağlantılar yalnızca dosya adlarına güvenmek yerine grafik üzerinden çözülebilir. Açık bağımlılık kenarları bağımlılık sıralamasına katılır; sıradan gezinme bağlantıları döngü oluşturabilir.

`lumen types --outDir generated` komutu; herkese açık belge kimliklerinin, rotaların ve matematiksel nesne kimliklerinin birleşim (union) tiplerini yayımlar. Uygulamalar, derleme zamanında tanımlayıcı denetimine ihtiyaç duydukları yerlerde bu bildirimleri tüketebilir. Bu işlem, uygulama kodundaki her Markdown bağlantısını veya her keyfi dizeyi otomatik olarak tiplendirmez.

## Denetimler neyi kanıtlar {#what-checks-prove}

| Denetim | Uygulanan kanıt | Sınır |
| --- | --- | --- |
| Ayrıştırma ve rota birleştirme | Sözdizimi tanıları; yinelenen kimlikler/rotalar ve geçersiz rotalar reddedilir | Geçerli bir belge yine de yanlış bir iddia içerebilir |
| `linksGate` ve `anchorsGate` | Dahili hedefler ve parçalar korpus içinde çözülür | Harici URL'ler ve dağıtılmış HTTP davranışı ayrı denetimler gerektirir |
| `codeDefaultsGate` | Belgelenmiş seçili varsayılan değerler, açıkça referans verilen kaynak dosyalar da dahil olmak üzere desteklenen TypeScript bildirimleriyle karşılaştırılır | Her çalışma zamanı varsayılanını veya yapılandırma dalını çıkaramaz |
| `undocumentedExportsGate` | Bildirilen semboller ve seçili kaynak dışa aktarımları dokümantasyon kanıtlarıyla eşleştirilir | Bir sembolden bahsedilmesi davranışsal kapsama kanıtı oluşturmaz |
| `codeExamplesGate` | Boş üst düzey kod blokları reddedilir | Örnekleri derlemez veya çalıştırmaz |
| `mathKernelGate` | Matematiksel bağımlılık/referans bütünlüğü, döngü denetimleri ve güncel olmayan çeviri tanıları | Bir kanıt asistanı veya teorem doğrulayıcısı değildir |
| Bir `typescript twoslash` kod bloğu | Pakete dahil standart kütüphanelerle o kod bloğunun TypeScript dil servisi analizi | Örneği çalıştırmaz veya bu web sitesinin çalışma alanı bağımlılıklarını çözmez |

`lumen check` yerleşik kapı kümesini ve yapılandırılmış özel kapıları çalıştırır; `--gates` bir alt küme seçer. `lumen build` ayrıştırma/rota denetimlerini, yapılandırılmış bağlantı/çapa denetimlerini ve özel kapıları gerçekleştirir. Tüm `check` paketini örtük olarak çalıştırmaz. Yayımlamanın bu hatalarda durması gerektiğinde bozuk bağlantıları ve çapaları `throw` olarak yapılandırın.

Bu depo, kendi vaatlerini kapsamak için kaynak, içe aktarım, rota ve tarayıcı denetimleri ekler. Bu betikler web sitesi entegrasyonudur; yeni bir Lumen projesi tarafından otomatik olarak devralınan yetenekler değildir. Bir hata kanıtını adlandırmalıdır: ayrıştırma hatası, çözülmemiş çapa, geçersiz içe aktarım, erişilemeyen kontrol veya hatalı metin.

## Tek bir herkese açık projeksiyon, birden fazla çıktı {#one-public-projection-several-outputs}

Varsayılan hedef kitle anonimdir. `projectDocumentAst`, `projectCorpusDocument` ve `projectCorpus`, herkese açık çıktıları türetmeden önce erişim kurallarını uygular. Projeksiyonu yapılmış ağaç; HTML, arama metni, Markdown aynaları ve ajan dışa aktarımları için içerik sağlar. Herkese açık gezinme ve düzen verileri de aynı projeksiyonu yapılmış korpusu kullanmalıdır.

Statik bir çıktıda istek zamanı kimlik denetimi yoktur. Ayrıcalıklı bir derlemeyi alan herkes, arama parçaları ve Markdown dışa aktarımları da dahil olmak üzere dosyalarını okuyabilir. Herkese açık ve ayrıcalıklı çıktıları ayrı yayımlama sınırlarında tutun ve tüm çıktı biçimlerini denetleyin. Bir gezinme öğesini gizlemek bir erişim politikası değildir.

Pagefind, derleme sırasında yerel bir dizin oluşturur. Tarayıcı, yayımlanan modüllerini ve parçalarını sitenin sunucusundan alır; sıradan sorgular bir arama SaaS hizmeti veya Titan uç noktası gerektirmez. Barındırma günlükleriniz, özel adalarınız, analitik araçlarınız ve ek arama sağlayıcılarınız ayrı gizlilik kararları olarak kalır. Pagefind her belgeyi kanonik yerel ayarı altında dizinler (yalnızca belirtilmediğinde yapılandırılan varsayılana geri döner), yerel ayar başına başlık dizinleri (`lumen-titles.<tag>.<hash>.json`) üretir ve — Japonca ICU desteği belirsiz olmayan sınırlar algıladığında — özet doğrulamasıyla isteğe bağlı yüklenen doğrulanmış bir Japonca bölümleme tablosu (`lumen-segments.ja.<hash>.json`) üretir. Hem Worker hem de satır içi arama istemcileri üst veri önbellek etiketi olarak `pagefind-entry.json` dosyasının SHA-256 değerini kullanır, dosya aktarımı başına 15 saniye boşta kalma / 90 saniye toplam süre tanır ve geçici ağ/408/429/5xx hatalarında önbelleği atlayan bir yeniden deneme gerçekleştirir; tüm `pagefind/` dizinini birlikte dağıtın ve üretilen dil dizinlerini açıkça doğrulayın.

`/manual/` altında barındırılan bir kılavuz için özel bir `LumenSearchDialog` bileşenini `/manual/pagefind/pagefind.js` adresine yönlendirin. Lumen 0.4.13, rotaları dizine göreli olarak saklar ve dağıtım ön ekini çözmeyi Pagefind'a bırakır. Herkese açık `buildSearchIndex` girdileri tam site yolunu içerir ve `trailingSlash` ayarını dikkate alır. `LumenSearchDialog` ayrıca, ek ağ istekleri olmadan yayımlanan bölüm çapalarını bir manifest dosyasına göre doğrulamak ve bir çeviri eksik olduğunda mevcut bölümün `contentLocale` değerini belirlemek için `describeResult` (`resolveSearchSelection` ile eşleştirilmiş) seçeneğini kabul eder.

## Statik HTML ve seçici React etkinleştirmesi {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui`; `LumenShell`, ada çalışma zamanı temel yapı taşlarını, gezinme ve arama bileşenlerini dışa aktarır. Adalar, kabuğun React sağlayıcı bağlamını paylaşır. `load`, `idle`, `visible`, `interaction` veya özel `on<event>` tetikleyicileri etkinleştirme zamanlamasını kontrol eder (prop'lar `MAX_ISLAND_PROPS_BYTES` = `256 KiB` ve `64` iç içe geçme düzeyiyle sınırlı katı bir JSON sınırından geçer). Çalışma zamanı, yerine geçecek bileşen kesinleşene kadar sunucu önizlemesini korur; ertelenmiş kod yüklenirken kaynak HTML kullanılabilir kalır. Önizleme devri sırasında `replacePreview`, yeni odak hedefinin veya üst öğelerinden herhangi birinin devre dışı, gizli, `inert` veya `aria-hidden="true"` olup olmadığını denetler ve yeni bileşen yardımcı teknolojilerden gizlenmişse odağı önizleme kontrolü üzerinde tutar.

Bu kılavuz; üst bilgisi, araması ve örnekleri için site genelinde bir istemci sağlar. Varsayılan düzeni ve istemciyi kullanan projelerde Lumen, istemciyi belge sekmeleri, diyagramlar veya widget'lar içeren sayfalarda yükler. Tek kontrolü bir `:::tabs` grubu olan bir kılavuz klavye gezintisi kazanır ve aynı derlemedeki düz Markdown sayfaları hiçbir istemci betiğine ihtiyaç duymaz. Tüm paneller etkinleştirmeden önce okunabilir kalır. Sekme hidrasyonu sırasında, halihazırda klavye odağını içeren bir panel URL parçasına göre öncelik alır ve değerini eşleşen `syncKey` gruplarına yayar; bu sırada `LumenShell`, bir sekme grubunun altındaki bağlantıların tıklama anında kaymaması için statik sekme panellerini daraltmayı belgenin herhangi bir yerindeki etkin işaretçi basımı bitene kadar erteler.

Bir ada bir güvenlik sanal alanı değildir. Güvenilir bileşen kodu, istemci uygulamanızın olağan yeteneklerine sahiptir. Yalıtılmış QuickJS oyun alanı, farklı bir sınıra sahip ayrı bir yürütme mekanizmasıdır. Bir adanın gecikmeli yüklenmesini erişim kısıtlaması olarak kullanmayın.

Mermaid de ayrı bir tarayıcı iş yüküdür: asıl motoru, etkinleştirmeden sonra diyagram kaynağını SVG'ye dönüştürür. JavaScript olmadan okuyucular kaynak geri dönüşünü korur. Sözdizimi renklendirmesi, açıkça istenen Twoslash analizi ve KaTeX HTML dizgisi derleme sırasında gerçekleşebilir. Bu işlemlerin farklı maliyetleri vardır ve her özelliğin statik olduğu iddiası altında birleştirilmemelidir.

### Büyük bir korpusu işleme {#rendering-a-large-corpus}

Lumen 0.4.13'ten itibaren işleyici varsayılan olarak aynı anda dört belge
işler. Farklı bir pozitif tam sayı seçmek için `lumen.config.ts` içinde
`renderConcurrency` değerini ayarlayın. Bir sayfanın 30 saniyelik zaman
sınırı, işlemesi başladığında başlar. Bir sayfa başarısız olursa Lumen etkin
işlemeleri iptal eder ve önceki yayımlanan sürümü korur. Sonraki bir sayfa
daha önce tamamlansa bile rotalar ve manifest girdileri korpus sırasını
izler. İşleyici, askıya alınmış React önizlemelerinin paralel bir derleme
sırasında yüklenmesini tamamlayabilmesi için sayfalar arasında kontrolü
devreder. Tek bir değişmez Prism kimliği kullanan statik derlemeler için
`externalSsrStyles: true`, `cacheSsrThemes: true` (`@omnitron-dev/prism/core`
içindeki `createPrismSsrThemeScope()` ile desteklenir),
`singleClientStylesheet: true` ve `compactCodeLines: true` seçenekleri
sayfalar arasındaki ortak CSS ve satır sarmalayıcılarını tekilleştirir.
`externalSsrStyles: true` etkinken istemci derlemesi, sunucu tarafından
işlenen stillerin paylaşılan istemci önbellekleri başlatılmadan önce
benimsenmesi için SSR stil devri önyüklemesini ve statik içe aktarımlarını
başlangıç parçasında (`$initial`) bir arada tutarken tembel etkileşimli
örnekler isteğe bağlı olarak bölünmeye devam eder. Programatik tüketiciler;
korpus yükleme, denetimler ve işlemeyi `withLumenProject(root, async ({ config, build }) => { ... })`
içine sarar.
[Statik işleyici](https://github.com/omnitron-dev/omni/blob/v0.4.48/packages/lumen/src/ssg/ssg-engine.ts)

## Biçimler ve çalışma zamanı giriş noktaları {#formats-and-runtime-entry-points}

| Gereksinim | Genel giriş noktası veya komut | Entegrasyon sınırı |
| --- | --- | --- |
| Bir belgeyi ayrıştırma veya dönüştürme | `@omnitron-dev/lumen-ast` | Tiplenmiş ağaç ve çıktı dönüşümleri |
| Tarayıcıda kod vurgulama veya diyagramlar | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Belirli tarayıcı özelliğini yükleyin; kapsamlı sunucu odaklı içe aktarmadan kaçının |
| Statik proje | `@omnitron-dev/lumen`, `lumen check/build/serve` | Derleme yapılandırması, külliyat, yerleşim ve dağıtım |
| Paylaşılan UI ve adacıklar | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Bileşenleri ve istemci davranışını açıkça kaydedin |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Yalnızca Node üzerinde çalışan çevrimdışı Typst worker'ı; seçilen kağıt bölümleri ve yazı tipleri |
| Yerel ajan erişimi | `lumen mcp --stdio` | Anonim yerel külliyat projeksiyonu; yalnızca Node MCP sözleşmesi |
| Kimlik doğrulamalı canlı belgeler | `@omnitron-dev/titan-lumen` | Ana uygulama, kabul edilmiş Netron kimliği, kalıcılık ve politikalar |

PDF dışa aktarma, paketlenmiş yazı tipleri ve bellek içi bir kaynak ile gerçek bir Typst derleyicisi kullanır. Paket kayıt defteri veya ana bilgisayar yazı tipi araması yapmaz. Desteklenmeyen matematiksel ifadeler veya eksik glifler hataya yol açar; diyagramlar bu çıktıda kaynak kodunu korur. Bu, sitenin React yerleşiminin bir ekran görüntüsü değil, bir belge dışa aktarımıdır.

Titan-Lumen, `LumenService`, modül fabrikası, erişim filtreleme, revizyon duyarlı canlı düzenleme ve `LumenMcpAdapter` bileşenlerini sunar (bkz. [Titan-Lumen modül kılavuzu](../titan/modules/lumen.mdx)). Roller, kabul edilen Netron çağrısından gelir. HTTP MCP bağdaştırıcısı, ana uygulamanın mevcut Netron işleyicisi üzerinden devreder; başka bir kimlik doğrulama yığını veya dinleyici oluşturmaz. Yerel dosya araması, statik Pagefind aramasından ayrıdır. İsteğe bağlı olarak yapılandırılan bir bilgi tabanı, ek bir bilgi getirme bağımlılığı ekler. Mevcut sunucu araması bir `locale` seçeneği kabul eder ancak bunu her iki kaynağa da uygulamaz; bu seçeneği zorunlu bir dil filtresi olarak kullanmayın. Bunu düzeltmek, bilgi tabanı getirme işlemi de dahil olmak üzere sonuç sınırlarından önce uygulanan paylaşılan bir filtreleme sözleşmesi gerektirir.

## Adım adım incelemeyi yeniden üretme {#reproduce-the-walkthrough}

Bu web sitesi deposunda, `.xec/tasks/lumen-example.js` içindeki Xec görevi, genel paket dışa aktarımlarını kullanarak geçici iki belgeli bir külliyat oluşturur. Gerçek ayrıştırıcıyı, grafiği, bağlantı/çapa kapılarını, hedef kitle projeksiyonunu, serileştiricileri ve Pagefind oluşturucuyu çalıştırır, ardından sonuçlarını `src/data/lumen-pipeline.json` dosyasında yakalar.

Dondurulmuş bağımlılık kurulumunun ardından web sitesi deposunun kök dizininden:

```bash
pnpm exec xec run check-lumen-example
```

Bu kontrol, kasıtlı olarak bozuk bir bağlantı ve örneğin ekip notunun genel çıktılardan çıkarılması dahil olmak üzere yakalanan sonucu kurulu SDK ile karşılaştırır. Normal `pnpm build` komutu bu kontrolü içerir. İnceleme için fikstürü yeniden oluşturmak üzere `pnpm exec xec run update-lumen-example` komutunu kullanın. Bu, yerleşik ek bir Lumen komutu değil, bir web sitesi gösterim kontrolüdür. Tam statik sitenin yine de kendi derleme ve tarayıcı doğrulamasına ihtiyacı vardır.

## Uygulamayı inceleme {#review-the-implementation}

Ana kaynak sınırları `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` ve `packages/titan-lumen/src` dizinleridir. Hangi giriş noktalarının genel olduğunu paket manifestoları tanımlar. Güvendiğiniz davranışlar için uygulamayı ve testleri okuyun; dışa aktarılan tip adları ve geçmiş denetim raporları tek başlarına bu davranışı garanti etmez.

## Ayrıca bakınız {#see-also}

- [Kullanım senaryoları ve dağıtım sorumlulukları](./use-cases.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Çalışan vitrin](./showcase.md)
- [Yazım ve dışa aktarma komutları](./authoring.md)
- [Bu web sitesinin uygulaması](./this-site.md)
