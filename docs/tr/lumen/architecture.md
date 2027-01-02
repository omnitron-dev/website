---
id: "tr/lumen/architecture"
slug: "/tr/docs/lumen/architecture"
title: "Lumen mimarisi"
description: "Bir belgenin ayrıştırma, erişim projeksiyonu, statik işleme, yerel arama ve tarayıcı etkinleştirme aşamalarından geçişini takip edin."
locale: "tr"
canonicalId: "lumen/architecture"
canonicalSha256: "ae98326d8e231679"
---

# Lumen mimarisi {#lumen-architecture}

Lumen; belge anlamını, yayınlamayı ve tarayıcı davranışını birbirinden ayırır. Derleyici tipli bir ağaç üretir; derlem belge kimliğini atar ve referansları çözer; yayıncı ise seçili bir hedef kitlenin çıktılarını üretir. Ardından güvenilir React bileşenleri seçili bölgeleri etkileşimli hale getirir. Bu ayrım, kaynağa bir uygulama modülü gibi davranmadan aynı belgenin bir web sayfasını, bir Markdown istemcisini, bir arama dizinini veya bir PDF'yi beslemesine olanak tanır.

## İşlem hattını keşfedin {#explore-the-pipeline}

Bu çalışan Prism örneğinde bir aşama seçin. Ayrıştırma, bağlantı çözümleme, doğrulama, projeksiyon ve yayınlama panelleri, küçük ve kurgusal bir derlem için kurulu Lumen API'lerinden yakalanan sonuçları gösterir. **Etkinleştir** aşaması gerçek bir React durum güncellemesi içerir. Aşama seçiminin kendisi bir siteyi yeniden derlemez veya bir hizmet başlatmaz.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="tr" />

**Doğrula** aşaması kabul edilen bir bağlantıyı eksik bir hedefle karşılaştırır; **Projeksiyon**, kısıtlı içeriği yayınlamadan önce kaldırmanın tarayıcıda gizlemekten neden farklı olduğunu gösterir. **İşle** aşaması HTML, Markdown, arama kayıtları ve ajan dizinini incelemenizi sağlar. Kaynak paneli, burada kullanılan örnek bileşeni gösterir.

## Bir belgeyi takip edin {#follow-a-document}

| Aşama | Girdi | Çıktı | Çalışma ortamı |
| --- | --- | --- | --- |
| Ayrıştır | Markdown/PDX ve frontmatter | `LumenDocumentAst`, konumlar ve tanılar | Derleme süreci; ayrıştırma API'leri bağımsız olarak da kullanılabilir |
| Birleştir | Ayrıştırılmış belgeler ve rota yapılandırması | Kimlikler, rotalar, çapalar ve bildirilmiş ilişkiler içeren `CorpusGraph` | Derleme süreci |
| Doğrula | Çizge, belge ağaçları ve seçili kapılar | Hatalar veya uyarılar içeren adlandırılmış sonuçlar | CLI veya kendi entegrasyonunuz |
| Projeksiyon | Derlem ve hedef kitle rolleri | Türetilmiş üst verilerle birlikte izin verilen belgeler ve bölümler | Herkese açık işleme, dizinleme ve dışa aktarma öncesinde |
| Yayınla | Projeksiyon uygulanmış belgeler, güvenilir düzen ve ada kayıt defteri | HTML, paketlenmiş varlıklar, Pagefind dosyaları, Markdown yansımaları ve ajan dışa aktarımları | Derleme süreci |
| Etkinleştir | Yayınlanmış HTML, ada tanımlayıcıları ve istemci kayıt defteri | `LumenShell` altında etkileşimli bileşenler | Okuyucunun tarayıcısı |

Bu aşamalar her komutun her kapıyı çalıştıracağı vaadini değil, sorumlulukları tanımlar. [Doğrulama tablosu](#what-checks-prove) bu ayrımı açıklar. Tarayıcı etkinleştirmesi ne tüm kaynak derlemi yeniden ayrıştırır ne de bir Titan hizmeti başlatır.

## Belge veridir; bileşen güvenilir koddur {#a-document-is-data-a-component-is-trusted-code}

Herkese açık `@omnitron-dev/lumen-ast` giriş noktası `parseDocument`, `parseDocumentSync`, tipli düğümler ve dönüşümleri dışa aktarır. Ayrıştırıcı; Markdown, desteklenen yönergeler ve değişmez PDX widget'larını kabul eder. Belge metninden MDX içe aktarmalarını, keyfi JavaScript ifadelerini veya olay işleyici ifadelerini çalıştırmaz.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Bir widget, sitenin güvenilir kayıt defterindeki bir bileşeni adlandırır ve serileştirilebilir veri aktarır. Derleme sürecinin anlamlı bir ilk önizleme üretebilmesi için bu bileşene, tarayıcının ise davranış bağlayabilmesi için karşılık gelen kayda ihtiyacı vardır. Eksik bir kayıt, adından çıkarılan yeni bir bileşen değil, bir entegrasyon hatasıdır.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample`, bu web sitesinin Lumen UI'daki `ComponentExample` (`@omnitron-dev/lumen-ui/blocks`) için kullandığı sarmalayıcıdır; her projede bulunan yerleşik bir Lumen etiketi değildir. Kaynağı ve önizlemesi aynı örnek modülden gelir. Kayıt ve kaynak görüntüleme ayrıntıları için [içerik yazımı](./authoring.md) sayfasına bakın.

## Çizge belgeleri birbirine bağlar {#the-graph-connects-documents}

`CorpusGraph`; belge kimliklerini, kaynak yollarını, çıktı rotalarını, başlık çapalarını, matematiksel nesneleri ve ilişkileri depolar. Bağlantılar yalnızca dosya adlarına güvenmek yerine çizge üzerinden çözümlenebilir. Açık bağımlılık kenarları bağımlılık sıralamasına katılır; sıradan gezinme bağlantıları ise döngüler oluşturabilir.

`lumen types --outDir generated` komutu herkese açık belge kimliklerinin, rotaların ve matematiksel nesne kimliklerinin birleşim tiplerini yayımlar. Uygulamalar, derleme zamanı tanımlayıcı denetimine ihtiyaç duydukları yerlerde bu bildirimleri tüketebilir. Bu işlem, uygulama kodundaki her Markdown bağlantısını veya her keyfi dizeyi otomatik olarak tiplendirmez.

## Denetimler neyi kanıtlar {#what-checks-prove}

| Denetim | Uygulanan kanıt | Sınır |
| --- | --- | --- |
| Ayrıştırma ve rota birleştirme | Sözdizimi tanıları; yinelenen kimlikler/rotalar ve geçersiz rotalar reddedilir | Geçerli bir belge yine de yanlış bir iddia içerebilir |
| `linksGate` ve `anchorsGate` | Dahili hedefler ve parçalar derlem içinde çözümlenir | Harici URL'ler ve dağıtılmış HTTP davranışı ayrı denetimler gerektirir |
| `codeDefaultsGate` | Seçilen belgelenmiş varsayılanlar, açıkça referans verilen kaynak dosyalar da dahil olmak üzere desteklenen TypeScript bildirimleriyle karşılaştırılır | Her çalışma zamanı varsayılanını veya yapılandırma dalını çıkaramaz |
| `undocumentedExportsGate` | Bildirilen semboller ve seçili kaynak dışa aktarımları belgeleme kanıtlarıyla eşleştirilir | Bir sembolün anılması davranışsal kapsama kanıtı oluşturmaz |
| `codeExamplesGate` | Boş üst düzey kod blokları reddedilir | Örnekleri derlemez veya çalıştırmaz |
| `mathKernelGate` | Matematiksel bağımlılık/referans bütünlüğü, döngü denetimleri ve güncel olmayan çeviri tanıları | Bir kanıt asistanı veya teorem doğrulayıcısı değildir |
| Bir `typescript twoslash` kod bloğu | İlgili kod bloğunun paketlenmiş standart kütüphanelerle TypeScript dil hizmeti analizi | Örneği çalıştırmaz veya bu web sitesinin çalışma alanı bağımlılıklarını çözümlemez |

`lumen check` yerleşik kapı kümesini ve yapılandırılmış özel kapıları çalıştırır; `--gates` bir alt küme seçer. `lumen build` ayrıştırma/rota denetimlerini, yapılandırılmış bağlantı/çapa denetimlerini ve özel kapıları gerçekleştirir. Tüm `check` paketini örtük olarak çalıştırmaz. Yayınlamanın bu hatalarda durması gerektiğinde kırık bağlantıları ve çapaları `throw` olarak yapılandırın.

Bu depo, kendi vaatlerini kapsamak için kaynak, içe aktarma, rota ve tarayıcı denetimleri ekler. Bu betikler web sitesi entegrasyonudur; yeni bir Lumen projesinin otomatik olarak devraldığı yetenekler değildir. Bir başarısızlık kendi kanıtını adlandırmalıdır: ayrıştırma hatası, çözümlenmemiş çapa, geçersiz içe aktarma, erişilemeyen denetim veya hatalı düzyazı.

## Tek bir herkese açık projeksiyon, birden çok çıktı {#one-public-projection-several-outputs}

Varsayılan hedef kitle anonimdir. `projectDocumentAst`, `projectCorpusDocument` ve `projectCorpus` işlevleri; herkese açık çıktıları türetmeden önce erişim kurallarını uygular, `headers` alanını görünür başlıklardan yeniden oluşturur ve çıkarılan başlıkları ilk görünür başlıktan (veya belge kimliğinden) yeniden türetir; böylece kısıtlı bölümler hiçbir zaman `<title>`, `og:title`, `llms.txt` veya `llms-full.txt` içerisine sızmaz. Projeksiyon uygulanmış ağaç; HTML, arama metni, Markdown yansımaları ve ajan dışa aktarımları (`llmsFull: { mode: 'split', maxBytes }` yapılandırıldığında dil başına bölünmüş `llms-full/<locale>/NNNN.txt` parçaları dahil) için içerik sağlar. Herkese açık gezinme ve düzen verileri de aynı projeksiyon uygulanmış derlemi kullanmalıdır.

Statik bir çıktıda istek anında kimlik denetimi bulunmaz. Ayrıcalıklı bir derlemeyi alan herkes, arama parçaları ve Markdown dışa aktarımları dahil olmak üzere dosyalarını okuyabilir. Herkese açık ve ayrıcalıklı çıktıları ayrı yayın sınırlarında tutun ve tüm çıktı biçimlerini inceleyin. Bir gezinme öğesini gizlemek bir erişim politikası değildir.

Pagefind, derleme sırasında yerel bir dizin oluşturur. Tarayıcı, yayınlanmış modüllerini ve parçalarını sitenin sunucusundan alır; sıradan sorgular bir arama SaaS hizmeti veya Titan uç noktası gerektirmez. Barındırma günlükleriniz, özel adalarınız, analitik araçlarınız ve ek arama sağlayıcılarınız ayrı gizlilik kararları olarak kalır. Pagefind her belgeyi kurallı yerel ayarı altında dizinler (yalnızca belirtilmediğinde yapılandırılan varsayılana geri döner), yerel ayar başına başlık dizinleri (`lumen-titles.<tag>.<hash>.json`) üretir ve Japonca ICU desteği belirsiz olmayan sınırları algıladığında, özet doğrulamasıyla isteğe bağlı yüklenen doğrulanmış bir Japonca bölümleme tablosu (`lumen-segments.ja.<hash>.json`) üretir. Hem Worker hem de satır içi arama istemcileri, üst veri önbellek etiketi olarak `pagefind-entry.json` dosyasının SHA-256 özetini kullanır, dosya aktarımı başına 15 saniye boşta kalma / 90 saniye toplam süreye izin verir ve geçici ağ/408/429/5xx hatalarında önbelleği atlayan bir yeniden deneme gerçekleştirir; tüm `pagefind/` dizinini birlikte dağıtın ve üretilen dil dizinlerini açıkça doğrulayın.

`/manual/` altında barındırılan bir kılavuz için özel bir `LumenSearchDialog` bileşenini `/manual/pagefind/pagefind.js` yoluna yönlendirin. Lumen 0.4.13, rotaları dizine göreli olarak saklar ve dağıtım önekini çözümlemeyi Pagefind'a bırakır. Herkese açık `buildSearchIndex` girdileri tam site yolunu içerir ve `trailingSlash` ayarını dikkate alır. `LumenSearchDialog` ayrıca, ek ağ istekleri yapmadan yayınlanmış bölüm çapalarını bir bildirim dosyasına göre doğrulamak ve bir çeviri eksik olduğunda mevcut bölümün `contentLocale` değerini belirlemek için (`resolveSearchSelection` ile eşleştirilmiş) `describeResult` işlevini kabul eder.

## Statik HTML ve seçici React etkinleştirme {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui`, `LumenShell` bileşenini, ada (island) çalışma zamanı temel yapı taşlarını, gezinme ve arama bileşenlerini dışa aktarır. Adalar, kabuğun React sağlayıcı bağlamını paylaşır. `load`, `idle`, `visible`, `interaction` veya özel `on<event>` tetikleyicileri etkinleştirme zamanlamasını kontrol eder (prop'lar `MAX_ISLAND_PROPS_BYTES` = `256 KiB` ve `64` iç içe geçme düzeyiyle sınırlı katı bir JSON sınırından geçer). Çalışma zamanı, yerine geçecek bileşen commit edilene kadar sunucu önizlemesini korur; ertelenen kod yüklenirken kaynak HTML kullanılabilir kalır. Önizleme devri sırasında `replacePreview`, yeni odak hedefinin veya üst öğelerinden herhangi birinin devre dışı, gizli, inert ya da `aria-hidden="true"` olup olmadığını denetler; yeni öğe yardımcı teknolojilerden gizlenmişse odağı önizleme denetimi üzerinde tutar.

Bu kılavuz; üst bilgi, arama ve örnekler için site genelinde bir istemci sağlar. Varsayılan yerleşimi ve istemciyi kullanan projelerde Lumen, istemciyi belge sekmeleri, diyagramlar veya araçlar (widget) içeren sayfalarda yükler. Tek denetimi bir `:::tabs` grubu olan bir kılavuz klavye gezinmesi kazanır; aynı derlemedeki düz Markdown sayfaları ise hiçbir istemci betiğine ihtiyaç duymaz. Tüm paneller etkinleştirme öncesinde okunabilir kalır. Sekme hidrasyonu sırasında, halihazırda klavye odağını taşıyan bir panel URL parçasına (fragment) göre öncelik alır ve değerini eşleşen `syncKey` gruplarına yayar; `LumenShell` ise belge içindeki herhangi bir etkin işaretçi basma işlemi tamamlanana kadar statik sekme panellerini daraltmayı erteler, böylece sekme grubunun altındaki bağlantılar tıklama sırasında kaymaz.

Bir ada güvenlik korumalı alanı (sandbox) değildir. Güvenilir bileşen kodu, istemci uygulamanızın olağan yeteneklerine sahiptir. Yalıtılmış QuickJS oyun alanı (playground), farklı bir sınıra sahip ayrı bir yürütme mekanizmasıdır. Bir adanın gecikmeli yüklenmesini erişim kısıtlaması olarak kullanmayın.

Mermaid de ayrı bir tarayıcı iş yüküdür: gerçek motoru, etkinleştirme sonrasında diyagram kaynağını SVG'ye dönüştürür. JavaScript olmadan okuyucular kaynak geri dönüşünü (fallback) görür. Sözdizimi vurgulama, açıkça istenen Twoslash analizi ve KaTeX HTML dizgisi derleme sırasında gerçekleşebilir. Bu işlemlerin maliyetleri farklıdır ve her özelliğin statik olduğu yönünde tek bir iddia altında birleştirilmemelidir.

### Büyük bir derlemi işleme {#rendering-a-large-corpus}

Lumen 0.4.13 sürümünden itibaren işleyici (renderer) varsayılan olarak aynı anda dört belgeyi işler. Farklı bir pozitif tam sayı seçmek için `lumen.config.ts` dosyasında `renderConcurrency` ayarını yapın. Bir sayfanın 30 saniyelik zaman aşımı süresi, işlenmesi başladığında başlar. Bir sayfa başarısız olursa Lumen etkin işleme görevlerini iptal eder ve önceden yayımlanmış nesli korur. Sonraki bir sayfa daha önce tamamlansa bile rotalar ve bildirim (manifest) girdileri derlem sırasını izler. İşleyici, paralel derleme sırasında askıya alınmış React önizlemelerinin yüklenmeyi tamamlayabilmesi için sayfalar arasında yürütmeyi devreder. Tek bir değişmez Prism kimliği kullanan statik derlemelerde `externalSsrStyles: true`, `cacheSsrThemes: true` (`@omnitron-dev/prism/core` paketindeki `createPrismSsrThemeScope()` tarafından desteklenir), `singleClientStylesheet: true` ve `compactCodeLines: true` ayarları sayfalar arasındaki ortak CSS ve satır sarmalayıcılarını tekilleştirir. `externalSsrStyles: true` etkinken istemci derlemesi, paylaşılan istemci önbellekleri başlatılmadan önce sunucu tarafında işlenmiş stillerin benimsenebilmesi için SSR stil devri önyüklemesini ve statik içe aktarmalarını başlangıç parçasında (`$initial`) bir arada tutar; tembel yüklenen etkileşimli örnekler ise talep üzerine bölünmeye devam eder. `.lumen-generation.json` içindeki yayımlanmış nesil kanıtları, eşzamanlı işleme tamamlanma sırasından bağımsız olarak envanter yollarını deterministik biçimde sıralar. Programatik tüketiciler; derlem yüklemeyi, denetimleri ve işlemeyi `withLumenProject(root, async ({ config, build }) => { ... })` içine sarar.
[Statik işleyici](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/lumen/src/ssg/ssg-engine.ts)

## Biçimler ve çalışma zamanı giriş noktaları {#formats-and-runtime-entry-points}

| İhtiyaç | Genel giriş noktası veya komut | Tümleştirme sınırı |
| --- | --- | --- |
| Bir belgeyi ayrıştırma veya dönüştürme | `@omnitron-dev/lumen-ast` | Tiplenmiş ağaç ve çıktı dönüşümleri |
| Tarayıcıda vurgulama veya diyagramlar | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | İlgili tarayıcı özelliğini yükleyin; geniş kapsamlı sunucu odaklı içe aktarmadan kaçının |
| Statik proje | `@omnitron-dev/lumen`, `lumen check/build/serve` | Derleme yapılandırması, derlem, yerleşim ve dağıtım |
| Paylaşılan arayüz ve adalar | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Bileşenleri ve istemci davranışını açıkça kaydedin |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Yalnızca Node üzerinde çalışan çevrimdışı Typst worker'ı; seçili kâğıt bölümleri ve yazı tipleri |
| Yerel ajan erişimi | `lumen mcp --stdio` | Anonim yerel derlem projeksiyonu; yalnızca Node MCP sözleşmesi |
| Kimlik doğrulamalı canlı belgeler | `@omnitron-dev/titan-lumen` | Ana uygulama, kabul edilmiş Netron kimliği, kalıcılık ve ilkeler |

PDF dışa aktarımı, paketlenmiş yazı tipleri ve bellek içi bir kaynakla gerçek bir Typst derleyicisi kullanır. Paket kayıt defteri veya ana makine yazı tipi araması yapmaz. Desteklenmeyen matematiksel ifadeler veya eksik glifler hataya yol açar; diyagramlar bu çıktıda kaynak hallerini korur. Bu, sitenin React yerleşiminin bir ekran görüntüsü değil, bir belge dışa aktarımıdır.

Titan-Lumen; `LumenService` yapısını, modül fabrikasını, erişim filtrelemesini, revizyon farkındalıklı canlı düzenlemeyi ve `LumenMcpAdapter` bileşenini dışa aktarır (bkz. [Titan-Lumen modül kılavuzu](../titan/modules/lumen.mdx)). Roller kabul edilmiş Netron çağrısından gelir. HTTP MCP bağdaştırıcısı, ana uygulamanın mevcut Netron işleyicisi üzerinden yönlendirme yapar; ayrı bir kimlik doğrulama yığını veya dinleyici kurmaz. Yerel dosya araması, statik Pagefind aramasından ayrıdır. İsteğe bağlı olarak yapılandırılan bir bilgi tabanı ek bir getirme bağımlılığı ekler. Mevcut sunucu araması bir `locale` seçeneği kabul eder ancak bunu hiçbir kaynağa uygulamaz; bu seçeneği zorunlu bir dil filtresi olarak kullanmayın. Bunun düzeltilmesi, bilgi tabanı getirmesi de dahil olmak üzere sonuç sınırlarından önce uygulanan ortak bir filtreleme sözleşmesi gerektirir.

## Adım adım incelemeyi yeniden üretme {#reproduce-the-walkthrough}

Bu web sitesi deposunda `.xec/tasks/lumen-example.js` içindeki Xec görevi, genel paket dışa aktarmalarını kullanarak iki belgeli geçici bir derlem oluşturur. Gerçek ayrıştırıcıyı, grafı, bağlantı/çapa kapılarını, hedef kitle projeksiyonunu, serileştiricileri ve Pagefind oluşturucuyu çalıştırır; ardından sonuçlarını `src/data/lumen-pipeline.json` dosyasına kaydeder.

Dondurulmuş bağımlılık kurulumunun ardından web sitesi deposu kök dizininden:

```bash
pnpm exec xec run check-lumen-example
```

Bu denetim, yakalanan sonucu kurulu SDK ile karşılaştırır; buna kasıtlı olarak bozuk bırakılmış bir bağlantı ve örnekteki ekip notunun genel çıktılardan hariç tutulması da dahildir. Normal `pnpm build` komutu bu denetimi içerir. İnceleme amacıyla test verisini yeniden oluşturmak için `pnpm exec xec run update-lumen-example` komutunu kullanın. Bu, ek bir yerleşik Lumen komutu değil, web sitesine özgü bir gösterim denetimidir. Tam statik sitenin yine de kendi derleme ve tarayıcı doğrulamasına ihtiyacı vardır.

## Uygulamayı inceleme {#review-the-implementation}

Ana kaynak sınırları `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` ve `packages/titan-lumen/src` dizinleridir. Hangi giriş noktalarının genel olduğunu paket bildirimleri (manifest) tanımlar. Dayandığınız davranış için gerçek uygulamayı ve testleri okuyun; dışa aktarılan tip adları ve geçmiş denetim raporları tek başlarına bu davranışı garanti etmez.

## Ayrıca bakınız {#see-also}

- [Kullanım senaryoları ve dağıtım sorumlulukları](./use-cases.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Çalışan vitrin](./showcase.md)
- [Yazım ve dışa aktarma komutları](./authoring.md)
- [Bu web sitesinin uygulaması](./this-site.md)
