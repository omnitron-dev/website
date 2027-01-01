---
id: "tr/lumen/architecture"
slug: "/tr/docs/lumen/architecture"
title: "Lumen mimarisi"
description: "Bir belgenin ayrıştırma, erişim projeksiyonu, statik oluşturma, yerel arama ve tarayıcı etkinleştirme süreçlerinden nasıl geçtiğini izleyin."
locale: "tr"
canonicalId: "lumen/architecture"
canonicalSha256: "f583b16e9454cdaf"
---

# Lumen mimarisi {#lumen-architecture}

Lumen; belge anlamını, yayını ve tarayıcı davranışını birbirinden ayırır. Derleyici tipli bir ağaç üretir; derlem (corpus) belge kimliğini atar ve referansları çözümler; yayıncı ise seçilen hedef kitlenin çıktılarını üretir. Ardından güvenilir React bileşenleri seçili bölgeleri etkileşimli hale getirir. Bu ayrım, aynı belgenin kaynağı bir uygulama modülü olarak ele almadan bir web sayfasını, bir Markdown istemcisini, bir arama dizinini veya bir PDF'yi besleyebilmesini sağlar.

## İşlem hattını keşfedin {#explore-the-pipeline}

Bu çalışan Prism örneğinde bir aşama seçin. Ayrıştırma, bağlantı çözümleme, doğrulama, projeksiyon ve yayınlama panelleri, küçük ve kurgusal bir derlem için kurulu Lumen API'lerinden yakalanan sonuçları gösterir. **Activate** aşaması gerçek bir React durum güncellemesi içerir. Aşama seçiminin kendisi siteyi yeniden derlemez veya bir servis başlatmaz.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="tr" />

**Verify** aşaması kabul edilen bir bağlantıyı eksik bir hedefle karşılaştırır; **Project** aşaması kısıtlı içeriği yayınlamadan önce kaldırmanın tarayıcıda gizlemekten neden farklı olduğunu gösterir. **Render** aşaması ise HTML, Markdown, arama kayıtlarını ve ajan dizinini incelemenizi sağlar. Kaynak paneli burada kullanılan örnek bileşeni gösterir.

## Bir belgeyi izleyin {#follow-a-document}

| Aşama | Girdi | Çıktı | Çalışma ortamı |
| --- | --- | --- | --- |
| Ayrıştırma (Parse) | Markdown/PDX ve frontmatter | `LumenDocumentAst`, konumlar ve tanılama iletileri | Derleme süreci; ayrıştırma API'leri bağımsız olarak da kullanılabilir |
| Birleştirme (Assemble) | Ayrıştırılmış belgeler ve rota yapılandırması | Kimlikler, rotalar, çapalar (anchor) ve bildirilen ilişkilerle `CorpusGraph` | Derleme süreci |
| Doğrulama (Verify) | Çizge, belge ağaçları ve seçilen kapılar (gate) | Hatalar veya uyarılar içeren adlandırılmış sonuçlar | CLI veya kendi entegrasyonunuz |
| Projeksiyon (Project) | Derlem ve hedef kitle rolleri | Türetilmiş üst verilerle birlikte izin verilen belgeler ve bölümler | Herkese açık oluşturma, dizinleme ve dışa aktarımlardan önce |
| Yayınlama (Publish) | Yansıtılmış belgeler, güvenilir yerleşim ve ada (island) kayıt defteri | HTML, paketlenmiş varlıklar, Pagefind dosyaları, Markdown yansımaları ve ajan dışa aktarımları | Derleme süreci |
| Etkinleştirme (Activate) | Yayınlanmış HTML, ada tanımlayıcıları ve istemci kayıt defteri | `LumenShell` altında etkileşimli bileşenler | Okuyucunun tarayıcısı |

Bu aşamalar sorumlulukları tanımlar; her komutun her kapıyı çalıştıracağına dair bir söz vermez. [Doğrulama tablosu](#what-checks-prove) bu ayrımı açıklar. Tarayıcı etkinleştirmesi ne tüm kaynak derlemi yeniden ayrıştırır ne de bir Titan servisi başlatır.

## Belge veridir; bileşen ise güvenilir koddur {#a-document-is-data-a-component-is-trusted-code}

Herkese açık `@omnitron-dev/lumen-ast` giriş noktası `parseDocument`, `parseDocumentSync`, tipli düğümleri ve dönüşümleri dışa aktarır. Ayrıştırıcı; Markdown'ı, desteklenen yönergeleri ve sabit PDX bileşenlerini (widget) kabul eder. Belge metninden MDX içe aktarımlarını, rastgele JavaScript ifadelerini veya olay işleyici ifadelerini çalıştırmaz.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Bir widget, sitenin güvenilir kayıt defterindeki bir bileşeni adlandırır ve serileştirilebilir veri aktarır. Derleme, kullanışlı bir ilk önizleme üretmek için bu bileşene ihtiyaç duyar; tarayıcı ise davranışı bağlamak için ilgili kayda gereksinim duyar. Eksik bir kayıt, adından çıkarılan yeni bir bileşen değil, bir entegrasyon hatasıdır.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample`, bu web sitesinin Prism'in `ComponentExample` bileşeni etrafındaki sarmalayıcısıdır; her projede kullanılabilen yerleşik bir Lumen etiketi değildir. Kaynağı ve önizlemesi aynı örnek modülden gelir. Kayıt ve kaynak görüntüleme ayrıntıları için [içerik yazımı](./authoring.md) sayfasına bakın.

## Çizge belgeleri birbirine bağlar {#the-graph-connects-documents}

`CorpusGraph`; belge kimliklerini, kaynak yollarını, çıktı rotalarını, başlık çapalarını, matematiksel nesneleri ve ilişkileri saklar. Bağlantılar yalnızca dosya adlarına güvenmek yerine çizge üzerinden çözümlenebilir. Açık bağımlılık kenarları bağımlılık sıralamasına katılır; sıradan gezinme bağlantıları ise döngüler oluşturabilir.

`lumen types --outDir generated`, herkese açık belge kimliklerinin, rotalarının ve matematiksel nesne kimliklerinin birleşim (union) tiplerini yayınlar. Uygulamalar, derleme zamanı tanımlayıcı denetimine ihtiyaç duydukları yerlerde bu bildirimleri tüketebilir. Bu işlem, uygulama kodundaki her Markdown bağlantısını veya her rastgele dizeyi otomatik olarak tiplemez.

## Denetimler neyi kanıtlar {#what-checks-prove}

| Denetim | Uygulanan kanıt | Sınır |
| --- | --- | --- |
| Ayrıştırma ve rota birleştirme | Sözdizimi tanılama iletileri; yinelenen kimlikler/rotalar ve geçersiz rotalar reddedilir | Geçerli bir belge yine de hatalı bir iddia içerebilir |
| `linksGate` ve `anchorsGate` | Dahili hedefler ve parçalar (fragment) derlem içinde çözümlenir | Harici URL'ler ve dağıtılmış HTTP davranışı ayrı denetimler gerektirir |
| `codeDefaultsGate` | Belgelenmiş seçili varsayılan değerler, açıkça referans verilen kaynak dosyalar da dahil olmak üzere desteklenen TypeScript bildirimleriyle karşılaştırılır | Her çalışma zamanı varsayılanını veya yapılandırma dalını çıkaramaz |
| `undocumentedExportsGate` | Bildirilen semboller ve seçili kaynak dışa aktarımları belgeleme kanıtlarıyla eşleştirilir | Bir sembolden bahsedilmesi davranışsal kapsamı kanıtlamaz |
| `codeExamplesGate` | Boş üst düzey kod blokları reddedilir | Örnekleri derlemez veya çalıştırmaz |
| `mathKernelGate` | Matematiksel bağımlılık/referans bütünlüğü, döngü denetimleri ve güncel olmayan çeviri tanılama iletileri | Bir kanıt yardımcısı veya teorem doğrulayıcısı değildir |
| Bir `typescript twoslash` kod bloğu (fence) | Paketteki standart kütüphanelerle söz konusu kod bloğunun TypeScript dil servisi analizi | Örneği çalıştırmaz veya bu web sitesinin çalışma alanı bağımlılıklarını çözümlemez |

`lumen check`, yerleşik kapı kümesini ve yapılandırılmış özel kapıları çalıştırır; `--gates` bir alt küme seçer. `lumen build`; ayrıştırma/rota denetimlerini, yapılandırılmış bağlantı/çapa denetimlerini ve özel kapıları gerçekleştirir. Tüm `check` paketini örtük olarak çalıştırmaz. Yayınlamanın bu hatalarda durması gerektiğinde bozuk bağlantıları ve çapaları `throw` olarak yapılandırın.

Bu depo, kendi verdiği sözleri kapsamak için kaynak, içe aktarım, rota ve tarayıcı denetimleri ekler. Bu betikler web sitesi entegrasyonudur; yeni bir Lumen projesi tarafından otomatik olarak devralınan yetenekler değildir. Bir hata kendi kanıtını adlandırmalıdır: ayrıştırma hatası, çözümlenemeyen çapa, geçersiz içe aktarım, erişilemeyen denetim veya hatalı metin.

## Tek herkese açık projeksiyon, birden çok çıktı {#one-public-projection-several-outputs}

Varsayılan hedef kitle anonimdir. `projectDocumentAst`, `projectCorpusDocument` ve `projectCorpus`, herkese açık çıktıları türetmeden önce erişim kurallarını uygular. Yansıtılan ağaç; HTML, arama metni, Markdown yansımaları ve ajan dışa aktarımları için içerik sağlar. Herkese açık gezinme ve yerleşim verileri aynı yansıtılmış derlemi kullanmalıdır.

Statik bir çıktıda istek zamanı kimlik denetimi yoktur. Ayrıcalıklı bir derlemeyi edinen herkes, arama parçaları (shard) ve Markdown dışa aktarımları da dahil olmak üzere dosyalarını okuyabilir. Herkese açık ve ayrıcalıklı çıktıları ayrı yayınlama sınırlarında tutun ve tüm çıktı biçimlerini inceleyin. Bir gezinme öğesini gizlemek bir erişim politikası değildir.

Pagefind, derleme sırasında yerel bir dizin oluşturur. Tarayıcı, yayınlanmış modüllerini ve parçalarını sitenin sunucusundan alır; sıradan sorgular bir arama SaaS'ı veya Titan uç noktası gerektirmez. Barındırma günlükleriniz, özel adalarınız, analitikleriniz ve ek arama sağlayıcılarınız ayrı gizlilik kararları olarak kalır. Pagefind her belgeyi kurallı yerel ayarı (canonical locale) altında dizinler (yalnızca belirtilmediğinde yapılandırılmış varsayılana geri döner), yerel ayar başına başlık dizinleri (`lumen-titles.<tag>.<hash>.json`) üretir ve — Japonca ICU desteği belirsiz olmayan sınırlar algıladığında — özet (digest) doğrulamasıyla isteğe bağlı olarak yüklenen doğrulanmış bir Japonca bölümleme tablosu (`lumen-segments.ja.<hash>.json`) üretir. Hem Worker hem de satır içi arama istemcileri üst veri önbellek etiketi olarak `pagefind-entry.json` dosyasının SHA-256 özetini kullanır, dosya aktarımı başına 15 saniye boşta kalma / 90 saniye toplam süreye izin verir ve geçici ağ/408/429/5xx hatalarında önbelleği atlayan bir yeniden deneme gerçekleştirir; tüm `pagefind/` dizinini birlikte dağıtın ve üretilen dil dizinlerini açıkça doğrulayın.

`/manual/` altında barındırılan bir kılavuz için özel bir `LumenSearchDialog` bileşenini `/manual/pagefind/pagefind.js` adresine yönlendirin. Lumen 0.4.13, rotaları dizine göreli olarak saklar ve dağıtım ön ekini çözümlemeyi Pagefind'a bırakır. Herkese açık `buildSearchIndex` girdileri tam site yolunu içerir ve `trailingSlash` ayarına uyar. `LumenSearchDialog` ayrıca ek ağ istekleri yapmadan yayınlanmış bölüm çapalarını bir manifeste göre doğrulamak ve bir çeviri eksik olduğunda mevcut bölümün `contentLocale` değerini belirlemek için (`resolveSearchSelection` ile eşleştirilmiş) `describeResult` özelliğini kabul eder.

## Statik HTML ve seçici React etkinleştirmesi {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui`, `LumenShell`, ada (island) çalışma zamanı temelleri, gezinme ve arama bileşenlerini dışa aktarır. Adalar, kabuğun React sağlayıcı bağlamını paylaşır. `load`, `idle`, `visible`, `interaction` veya özel `on<event>` tetikleyicileri etkinleştirme zamanlamasını kontrol eder (prop'lar `MAX_ISLAND_PROPS_BYTES` = `256 KiB` ve `64` iç içe geçme düzeyiyle sınırlı katı bir JSON sınırından geçer). Çalışma zamanı, yerine geçecek bileşen işlenene (commit) kadar sunucu önizlemesini korur; ertelenmiş kod yüklenirken kaynak HTML kullanılabilir kalır. Önizleme devri sırasında `replacePreview`, yeni odak hedefinin veya herhangi bir atasının devre dışı, gizli, `inert` veya `aria-hidden="true"` olup olmadığını denetler ve yeni bileşen yardımcı teknolojiden gizlendiğinde odağı önizleme denetimi üzerinde tutar.

Bu kılavuz; üst bilgi, arama ve örnekleri için site genelinde bir istemci sağlar. Varsayılan yerleşimi ve istemciyi kullanan projelerde Lumen, istemciyi belge sekmeleri, diyagramlar veya widget'lar içeren sayfalara yükler. Tek denetimi bir `:::tabs` grubu olan bir kılavuz klavye gezinmesi kazanır ve aynı derlemedeki düz Markdown sayfaları istemci betiğine ihtiyaç duymaz. Tüm paneller etkinleştirme öncesinde okunabilir kalır. Sekme hidrasyonu sırasında, halihazırda klavye odağını içeren bir panel URL parçasına (fragment) göre öncelik alır ve değerini eşleşen `syncKey` gruplarına yayar; `LumenShell` ise bir sekme grubunun altındaki bağlantıların tıklama sırasında kaymaması için belgenin herhangi bir yerindeki etkin bir işaretçi basımı bitene kadar statik sekme panellerini daraltmayı erteler.

Bir ada bir güvenlik korumalı alanı (sandbox) değildir. Güvenilir bileşen kodu, istemci uygulamanızın olağan yeteneklerine sahiptir. Yalıtılmış QuickJS oyun alanı, farklı bir sınıra sahip ayrı bir yürütme mekanizmasıdır. Bir adanın gecikmeli yüklenmesini erişim kısıtlaması olarak kullanmayın.

Mermaid de ayrı bir tarayıcı iş yüküdür: gerçek motoru, etkinleştirmeden sonra diyagram kaynağını SVG'ye dönüştürür. JavaScript olmadan okuyucular kaynak geri dönüşünü (fallback) görmeye devam eder. Sözdizimi vurgulama, açıkça istenen Twoslash analizi ve KaTeX HTML dizgisi derleme sırasında gerçekleşebilir. Bu işlemlerin farklı maliyetleri vardır ve her özelliğin statik olduğu yönünde tek bir iddia altında birleştirilmemelidir.

### Büyük bir derlemi oluşturma {#rendering-a-large-corpus}

Lumen 0.4.13 itibarıyla oluşturucu varsayılan olarak aynı anda dört belge işler. Farklı bir pozitif tam sayı seçmek için
`lumen.config.ts` içinde `renderConcurrency` ayarını belirleyin. Bir sayfanın
30 saniyelik zaman sınırı, oluşturulması başladığında başlar. Bir sayfa başarısız
olursa Lumen etkin oluşturma işlemlerini iptal eder ve önceki yayınlanmış nesli
korur. Sonraki bir sayfa daha önce tamamlansa bile rotalar ve manifest girdileri
derlem sırasını izler. Oluşturucu, paralel derleme sırasında askıya alınmış React
önizlemelerinin yüklenmesini tamamlayabilmesi için sayfalar arasında yürütmeyi
devreder. Tek bir değişmez Prism kimliği kullanan statik derlemeler için
`externalSsrStyles: true`, `cacheSsrThemes: true` (`@omnitron-dev/prism/core`
içinden `createPrismSsrThemeScope()` ile desteklenir), `singleClientStylesheet: true`
ve `compactCodeLines: true` ayarları sayfalar arasında ortak CSS'leri ve satır
sarmalayıcılarını tekilleştirir. `externalSsrStyles: true` etkinken istemci derlemesi,
sunucu tarafından oluşturulan stiller paylaşılan istemci önbellekleri başlatılmadan
önce benimsenebilsin diye SSR stil devri önyüklemesini (bootstrap) ve statik içe
aktarımlarını ilk parçada (`$initial`) bir arada tutar; tembel yüklenen etkileşimli
örnekler ise isteğe bağlı olarak bölünmeye devam eder. Programatik tüketiciler
derlem yükleme, denetim ve oluşturma adımlarını
`withLumenProject(root, async ({ config, build }) => { ... })` içinde sarmalar.
[Statik oluşturucu](https://github.com/omnitron-dev/omni/blob/v0.4.45/packages/lumen/src/ssg/ssg-engine.ts)

## Biçimler ve çalışma zamanı giriş noktaları {#formats-and-runtime-entry-points}

| Gereksinim | Genel giriş noktası veya komut | Entegrasyon sınırı |
| --- | --- | --- |
| Belge ayrıştırma veya dönüştürme | `@omnitron-dev/lumen-ast` | Tipli ağaç ve çıktı dönüşümleri |
| Tarayıcıda sözdizimi vurgulama veya diyagramlar | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Yalnızca ilgili tarayıcı özelliğini yükleyin; geniş kapsamlı sunucu odaklı içe aktarmalardan kaçının |
| Statik proje | `@omnitron-dev/lumen`, `lumen check/build/serve` | Derleme yapılandırması, derlem, yerleşim ve dağıtım |
| Paylaşılan arayüz ve adacıklar | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Bileşenleri ve istemci davranışını açıkça kaydedin |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Yalnızca Node üzerinde çalışan çevrimdışı Typst worker'ı; seçili kağıt bölümleri ve yazı tipleri |
| Yerel ajan erişimi | `lumen mcp --stdio` | Anonim yerel derlem projeksiyonu; yalnızca Node için MCP sözleşmesi |
| Kimliği doğrulanmış canlı belgeler | `@omnitron-dev/titan-lumen` | Ana uygulama, kabul edilen Netron kimliği, kalıcılık ve politikalar |

PDF dışa aktarımı, paketle birlikte gelen yazı tipleri ve bellek içi bir kaynakla gerçek bir Typst derleyicisi kullanır. Paket kayıt defteri veya ana sistem yazı tipi araması yapmaz. Desteklenmeyen matematiksel ifadeler veya eksik glifler hataya yol açar; diyagramlar bu çıktıda kaynak kodlarını korur. Bu bir belge dışa aktarımıdır; sitenin React yerleşiminin ekran görüntüsü değildir.

Titan-Lumen; `LumenService`, modül fabrikasını, erişim filtrelemeyi, revizyon farkındalıklı canlı düzenlemeyi ve `LumenMcpAdapter`'ı dışa açar (bkz. [Titan-Lumen modül kılavuzu](../titan/modules/lumen.mdx)). Roller, kabul edilen Netron çağrısından gelir. HTTP MCP bağdaştırıcısı, ana uygulamanın mevcut Netron işleyicisi üzerinden yetkilendirme devri yapar; ayrı bir kimlik doğrulama yığını veya dinleyici kurmaz. Yerel dosya araması, statik Pagefind aramasından ayrıdır. İsteğe bağlı olarak yapılandırılan bir bilgi tabanı, ek bir bilgi getirme bağımlılığı ekler. Mevcut sunucu araması bir `locale` seçeneği kabul eder ancak bunu her iki kaynağa da uygulamaz; bu seçeneği zorunlu bir dil filtresi olarak kullanmayın. Bunun düzeltilmesi, bilgi tabanı sorgulaması da dahil olmak üzere sonuç sınırlarından önce uygulanan paylaşılan bir filtreleme sözleşmesi gerektirir.

## Adım adım incelemeyi yeniden üretme {#reproduce-the-walkthrough}

Bu web sitesi deposunda `.xec/tasks/lumen-example.js` içindeki Xec görevi, genel paket dışa aktarımlarını kullanarak geçici iki belgeli bir derlem oluşturur. Gerçek ayrıştırıcıyı, grafiği, bağlantı/çapa kapılarını, hedef kitle projeksiyonunu, serileştiricileri ve Pagefind oluşturucuyu çalıştırır; ardından sonuçlarını `src/data/lumen-pipeline.json` dosyasına kaydeder.

Dondurulmuş bağımlılık kurulumunun ardından web sitesi deposunun kök dizininden:

```bash
pnpm exec xec run check-lumen-example
```

Denetim, yakalanan sonucu kurulu SDK ile karşılaştırır; buna kasıtlı olarak bozuk bırakılmış bir bağlantı ve örnekteki ekip notunun herkese açık çıktılardan çıkarılması da dahildir. Normal `pnpm build` komutu bu denetimi içerir. İnceleme için test düzeneğini yeniden oluşturmak üzere `pnpm exec xec run update-lumen-example` komutunu kullanın. Bu, ek bir yerleşik Lumen komutu değil, bir web sitesi gösterim denetimidir. Tam statik sitenin yine de kendi derlemesine ve tarayıcı doğrulamasına ihtiyacı vardır.

## Uygulamayı inceleme {#review-the-implementation}

Ana kaynak sınırları `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` ve `packages/titan-lumen/src` dizinleridir. Hangi giriş noktalarının herkese açık olduğunu paket bildirimleri tanımlar. Güvendiğiniz davranış için uygulamayı ve testleri okuyun; dışa aktarılan tip adları ve geçmiş denetim raporları tek başlarına bu davranışı garanti etmez.

## Ayrıca bakınız {#see-also}

- [Kullanım senaryoları ve dağıtım sorumlulukları](./use-cases.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Çalışan vitrin](./showcase.md)
- [İçerik yazma ve dışa aktarma komutları](./authoring.md)
- [Bu web sitesinin uygulaması](./this-site.md)
