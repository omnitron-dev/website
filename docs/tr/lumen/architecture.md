---
id: "tr/lumen/architecture"
slug: "/tr/docs/lumen/architecture"
title: "Lumen mimarisi"
description: "Bir belgeyi ayrıştırma, erişim projeksiyonu, statik işleme, yerel arama ve tarayıcı etkinleştirme aşamaları boyunca takip edin."
locale: "tr"
canonicalId: "lumen/architecture"
canonicalSha256: "9532576dbf4c1d31"
---

# Lumen mimarisi {#lumen-architecture}

Lumen belge anlamını, yayını ve tarayıcı davranışını birbirinden ayırır. Derleyici tipli bir ağaç üretir; derlem (corpus) belge kimliği atar ve referansları çözer; yayıncı ise seçilen hedef kitlenin çıktılarını üretir. Ardından güvenilir React bileşenleri seçilen bölgeleri etkileşimli hale getirir. Bu ayrım, aynı belgenin kaynağı bir uygulama modülü gibi ele almadan bir web sayfasını, bir Markdown istemcisini, bir arama dizinini veya bir PDF'yi beslemesine olanak tanır.

## İşlem hattını keşfedin {#explore-the-pipeline}

Bu çalışan Prism örneğinde bir aşama seçin. Ayrıştırma, bağlantı çözümleme, doğrulama, projeksiyon ve yayın panelleri; küçük ve kurgusal bir derlem için kurulu Lumen API'lerinden yakalanan sonuçları gösterir. **Activate** (Etkinleştirme) aşaması gerçek bir React durum güncellemesi içerir. Aşama seçiminin kendisi bir siteyi yeniden derlemez veya bir hizmeti başlatmaz.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="tr" />

**Verify** (Doğrulama) aşaması kabul edilen bir bağlantıyı eksik bir hedefle karşılaştırır; **Project** (Projeksiyon) kısıtlı içeriği yayınlamadan önce kaldırmanın tarayıcıda gizlemekten neden farklı olduğunu gösterir. **Render** (İşleme) ise HTML, Markdown, arama kayıtlarını ve ajan dizinini incelemenizi sağlar. Kaynak paneli burada kullanılan örnek bileşeni gösterir.

## Bir belgeyi takip edin {#follow-a-document}

| Aşama | Girdi | Çıktı | Çalışma ortamı |
| --- | --- | --- | --- |
| Ayrıştırma (Parse) | Markdown/PDX ve frontmatter | `LumenDocumentAst`, konumlar ve tanılamalar | Derleme süreci; ayrıştırma API'leri bağımsız olarak da kullanılabilir |
| Birleştirme (Assemble) | Ayrıştırılmış belgeler ve rota yapılandırması | Kimlikler, rotalar, çapalar ve bildirilen ilişkiler içeren `CorpusGraph` | Derleme süreci |
| Doğrulama (Verify) | Çizge, belge ağaçları ve seçili kapılar | Hatalar veya uyarılar içeren adlandırılmış sonuçlar | CLI veya kendi entegrasyonunuz |
| Projeksiyon (Project) | Derlem ve hedef kitle rolleri | Türetilmiş üst verilerle birlikte izin verilen belgeler ve bölümler | Herkese açık işleme, dizinleme ve dışa aktarımlardan önce |
| Yayınlama (Publish) | Projeksiyonu alınmış belgeler, güvenilir düzen ve ada kayıt defteri | HTML, paketlenmiş varlıklar, Pagefind dosyaları, Markdown yansımaları ve ajan dışa aktarımları | Derleme süreci |
| Etkinleştirme (Activate) | Yayınlanmış HTML, ada tanımlayıcıları ve istemci kayıt defteri | `LumenShell` altında etkileşimli bileşenler | Okuyucunun tarayıcısı |

Aşamalar her komutun her kapıyı çalıştıracağına dair bir söz değil, sorumlulukları tanımlar. [Doğrulama tablosu](#what-checks-prove) bu ayrımı açıklar. Tarayıcı etkinleştirmesi ne tüm kaynak derlemi yeniden ayrıştırır ne de bir Titan hizmeti başlatır.

## Belge veridir; bileşen güvenilir koddur {#a-document-is-data-a-component-is-trusted-code}

Herkese açık `@omnitron-dev/lumen-ast` giriş noktası `parseDocument`, `parseDocumentSync`, tipli düğümler ve dönüşümleri dışa aktarır. Ayrıştırıcı; Markdown'ı, desteklenen yönergeleri ve değişmez (literal) PDX bileşenlerini kabul eder. Belge metninden MDX içe aktarımlarını, rastgele JavaScript ifadelerini veya olay işleyici ifadelerini çalıştırmaz.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Bir widget, sitenin güvenilir kayıt defterindeki bir bileşeni adlandırır ve serileştirilebilir veri aktarır. Derleme sürecinin anlamlı bir ilk önizleme üretmesi için bu bileşene, tarayıcının ise davranışı bağlamak için ilgili kayda ihtiyacı vardır. Eksik bir kayıt, adından çıkarım yapılarak oluşturulan yeni bir bileşen değil, bir entegrasyon hatasıdır.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample`, bu web sitesinin Prism'deki `ComponentExample` bileşenini sarmalayan özel bir bileşenidir; her projede kullanılabilen yerleşik bir Lumen etiketi değildir. Kaynağı ve önizlemesi aynı örnek modülden gelir. Kayıt ve kaynak görüntüleme ayrıntıları için [içerik oluşturma](./authoring.md) sayfasına bakın.

## Çizge belgeleri birbirine bağlar {#the-graph-connects-documents}

`CorpusGraph`; belge kimliklerini, kaynak yollarını, çıktı rotalarını, başlık çapalarını, matematiksel nesneleri ve ilişkileri saklar. Bağlantılar yalnızca dosya adlarına dayanmak yerine çizge üzerinden çözümlenebilir. Açık bağımlılık kenarları bağımlılık sıralamasına katılır; sıradan gezinme bağlantıları döngüler oluşturabilir.

`lumen types --outDir generated` komutu; herkese açık belge kimliklerinin, rotaların ve matematiksel nesne kimliklerinin birleşim (union) tiplerini yayınlar. Uygulamalar, derleme zamanı tanımlayıcı denetimine ihtiyaç duydukları yerlerde bu bildirimleri tüketebilir. Bu durum, uygulama kodundaki her Markdown bağlantısını veya her rastgele dizeyi otomatik olarak tiplemez.

## Denetimler neyi kanıtlar {#what-checks-prove}

| Denetim | Uygulanan kanıt | Sınır |
| --- | --- | --- |
| Ayrıştırma ve rota birleştirme | Sözdizimi tanılamaları; yinelenen kimlikler/rotalar ve geçersiz rotalar reddedilir | Geçerli bir belge yine de hatalı bir iddia içerebilir |
| `linksGate` ve `anchorsGate` | Dahili hedefler ve parça bağlantıları derlem içinde çözümlenir | Harici URL'ler ve dağıtılmış HTTP davranışı ayrı denetimler gerektirir |
| `codeDefaultsGate` | Belgelenen seçili varsayılan değerler, açıkça referans verilen kaynak dosyalar da dahil olmak üzere desteklenen TypeScript bildirimleriyle karşılaştırılır | Her çalışma zamanı varsayılanını veya yapılandırma dalını çıkaramaz |
| `undocumentedExportsGate` | Bildirilen semboller ve seçili kaynak dışa aktarımları belgeleme kanıtlarıyla eşleştirilir | Bir sembolden bahsedilmesi davranışsal kapsamı kanıtlamaz |
| `codeExamplesGate` | Boş üst düzey kod blokları reddedilir | Örnekleri derlemez veya çalıştırmaz |
| `mathKernelGate` | Matematiksel bağımlılık/referans bütünlüğü, döngü denetimleri ve güncel olmayan çeviri tanılamaları | Bir kanıt asistanı veya teorem doğrulayıcısı değildir |
| Bir `typescript twoslash` kod bloğu | İlgili kod bloğunun paketlenmiş standart kütüphanelerle TypeScript dil hizmeti analizi | Örneği çalıştırmaz veya bu web sitesinin çalışma alanı bağımlılıklarını çözümlemez |

`lumen check` yerleşik kapı kümesini ve yapılandırılmış özel kapıları çalıştırır; `--gates` bir alt küme seçer. `lumen build` ise ayrıştırma/rota denetimlerini, yapılandırılmış bağlantı/çapa denetimlerini ve özel kapıları yürütür. Tüm `check` paketini örtük olarak çalıştırmaz. Yayınlamanın kırık bağlantılar ve çapalar nedeniyle durması gerektiğinde bunları `throw` olarak yapılandırın.

Bu depo, kendi verdiği sözleri karşılamak için kaynak, içe aktarım, rota ve tarayıcı denetimleri ekler. Bu betikler web sitesi entegrasyonuna aittir; yeni bir Lumen projesi tarafından otomatik olarak devralınan özellikler değildir. Bir hata kendi kanıtını adlandırmalıdır: ayrıştırma hatası, çözümlenemeyen çapa, geçersiz içe aktarım, erişilemeyen denetim öğesi veya hatalı metin.

## Tek bir herkese açık projeksiyon, birden fazla çıktı {#one-public-projection-several-outputs}

Varsayılan hedef kitle anonimdir. `projectDocumentAst`, `projectCorpusDocument` ve `projectCorpus`, herkese açık çıktıları türetmeden önce erişim kurallarını uygular. Projeksiyonu alınmış ağaç; HTML, arama metni, Markdown yansımaları ve ajan dışa aktarımları için içerik sağlar. Herkese açık gezinme ve düzen verileri de aynı projeksiyonu alınmış derlemi kullanmalıdır.

Statik bir derleme çıktısında istek zamanı kimlik denetimi yoktur. Ayrıcalıklı bir derlemeyi alan herkes, arama parçaları ve Markdown dışa aktarımları dahil tüm dosyaları okuyabilir. Herkese açık ve ayrıcalıklı çıktıları ayrı yayın sınırları içinde tutun ve tüm çıktı biçimlerini inceleyin. Bir gezinme öğesini gizlemek bir erişim politikası değildir.

Pagefind derleme sırasında yerel bir dizin oluşturur. Tarayıcı, yayınlanan modülleri ve parçaları sitenin sunucusundan alır; sıradan sorgular bir arama SaaS hizmeti veya Titan uç noktası gerektirmez. Barındırma günlükleriniz, özel adalarınız, analitikleriniz ve ek arama sağlayıcılarınız ayrı gizlilik kararları olarak kalır. Pagefind her belgeyi kurallı yerel ayarı (canonical locale) altında dizinler (yalnızca belirtilmediğinde yapılandırılmış varsayılana geri döner), yerel ayar başına başlık dizinleri (`lumen-titles.<tag>.<hash>.json`) üretir ve Japonca ICU desteği belirsiz olmayan sınırlar algıladığında, özet (digest) doğrulamasıyla isteğe bağlı yüklenen doğrulanmış bir Japonca bölümleme tablosu (`lumen-segments.ja.<hash>.json`) üretir. Hem Worker hem de satır içi arama istemcileri, üst veri önbellek etiketi olarak `pagefind-entry.json` dosyasının SHA-256 özetini kullanır; dosya aktarımı başına 15 saniye boşta kalma / toplam 90 saniye süre tanır ve geçici ağ/408/429/5xx hatalarında önbelleği atlayan bir yeniden deneme gerçekleştirir; tüm `pagefind/` dizinini birlikte dağıtın ve üretilen dil dizinlerini açıkça doğrulayın.

`/manual/` yolunda barındırılan bir kılavuz için özel bir `LumenSearchDialog` bileşenini `/manual/pagefind/pagefind.js` yoluna yönlendirin. Lumen 0.4.13, rotaları dizine göre göreceli olarak saklar ve dağıtım önekini çözümlemeyi Pagefind'a bırakır. Herkese açık `buildSearchIndex` girdileri tam site yolunu içerir ve `trailingSlash` ayarını dikkate alır.

## Statik HTML ve seçici React etkinleştirmesi {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui`; `LumenShell`, ada (island) çalışma zamanı temel öğelerini, gezinme ve arama bileşenlerini dışa aktarır. Adalar, kabuğun React sağlayıcı bağlamını paylaşır. `load`, `idle`, `visible`, `interaction` veya özel `on<event>` tetikleyicileri etkinleştirme zamanlamasını denetler (props, `MAX_ISLAND_PROPS_BYTES` = `256 KiB` ve `64` iç içe geçme düzeyiyle sınırlandırılmış katı bir JSON sınırından geçer). Çalışma zamanı, yerine geçecek bileşen kesinleşene (commit) kadar sunucu önizlemesini korur; ertelenmiş kod yüklenirken kaynak HTML kullanılabilir kalır. Önizleme devri sırasında `replacePreview`, yeni odak hedefinin veya ata öğelerinden herhangi birinin devre dışı, gizli, etkisiz (inert) ya da `aria-hidden="true"` olup olmadığını denetler; yerine geçen öğe yardımcı teknolojilerden gizlenmişse odağı önizleme denetimi üzerinde tutar.

Bu kılavuz; üst bilgi, arama ve örnekler için site genelinde bir istemci sağlar. Varsayılan düzeni ve istemciyi kullanan projelerde Lumen, istemciyi belge sekmeleri, diyagramlar veya widget'lar içeren sayfalarda yükler. Tek denetim öğesi bir `:::tabs` grubu olan bir kılavuz klavye gezinmesi kazanır ve aynı derlemedeki düz Markdown sayfaları hiçbir istemci betiğine ihtiyaç duymaz. Tüm paneller etkinleştirmeden önce okunabilir kalır. Sekme hidrasyonu sırasında, halihazırda klavye odağını içeren bir panel URL parçasına (fragment) göre öncelik alır ve değerini eşleşen `syncKey` gruplarına yayar; bu sırada `LumenShell`, sekme grubunun altındaki bağlantıların tıklama esnasında kaymaması için belgenin herhangi bir yerindeki etkin bir işaretçi basımı tamamlanana kadar statik sekme panellerini daraltmayı erteler.

Bir ada güvenlik korumalı alanı (sandbox) değildir. Güvenilir bileşen kodu, istemci uygulamanızın olağan yeteneklerine sahiptir. Yalıtılmış QuickJS oyun alanı, farklı bir sınıra sahip ayrı bir yürütme mekanizmasıdır. Bir adanın gecikmeli yüklenmesini erişim kısıtlaması olarak kullanmayın.

Mermaid de ayrı bir tarayıcı iş yüküdür: gerçek motoru, etkinleştirmeden sonra diyagram kaynağını SVG'ye dönüştürür. JavaScript olmadan okuyucular kaynak geri dönüşünü (fallback) görür. Sözdizimi vurgulama, açıkça istenen Twoslash analizi ve KaTeX HTML dizgisi derleme sırasında gerçekleşebilir. Bu işlemlerin farklı maliyetleri vardır ve her özelliğin statik olduğu iddiası altında birleştirilmemelidir.

### Büyük bir derlemi işleme {#rendering-a-large-corpus}

Lumen 0.4.13 sürümünden itibaren işleyici varsayılan olarak aynı anda dört belge işler. Farklı bir pozitif tam sayı seçmek için `lumen.config.ts` dosyasında `renderConcurrency` ayarını yapın. Bir sayfanın 30 saniyelik zaman aşımı süresi, işlemesi başladığında başlar. Bir sayfa başarısız olursa Lumen etkin işlemeleri iptal eder ve önceki yayınlanmış nesli korur. Daha sonraki bir sayfa önce tamamlansa bile rotalar ve bildirim (manifest) girdileri derlem sırasını izler. Paralel bir derleme sırasında askıya alınmış React önizlemelerinin yüklemeyi tamamlayabilmesi için işleyici sayfalar arasında yürütmeyi devreder. Tek bir değişmez Prism kimliği kullanan statik derlemeler için `externalSsrStyles: true`, `cacheSsrThemes: true` (`@omnitron-dev/prism/core` içindeki `createPrismSsrThemeScope()` tarafından desteklenir), `singleClientStylesheet: true` ve `compactCodeLines: true` ayarları sayfalar genelindeki ortak CSS ve satır sarmalayıcılarını tekilleştirir. `externalSsrStyles: true` etkin olduğunda istemci derlemesi, sunucu tarafından işlenen stillerin paylaşılan istemci önbellekleri başlatılmadan önce benimsenmesi için SSR stil devri önyüklemesini ve statik içe aktarımlarını başlangıç parçasında (`$initial`) bir arada tutar; tembel etkileşimli örnekler ise isteğe bağlı olarak bölünmeye devam eder. Programatik tüketiciler derlem yüklemeyi, denetimleri ve işlemeyi `withLumenProject(root, async ({ config, build }) => { ... })` içine sarar.
[Statik işleyici](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/lumen/src/ssg/ssg-engine.ts)

## Biçimler ve çalışma zamanı giriş noktaları {#formats-and-runtime-entry-points}

| İhtiyaç | Genel giriş noktası veya komut | Entegrasyon sınırı |
| --- | --- | --- |
| Belge ayrıştırma veya dönüştürme | `@omnitron-dev/lumen-ast` | Tipli ağaç ve çıktı dönüşümleri |
| Tarayıcı sözdizimi vurgulama veya diyagramlar | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | İlgili tarayıcı özelliğini yükleyin; geniş kapsamlı sunucu odaklı bir içe aktarmadan kaçının |
| Statik proje | `@omnitron-dev/lumen`, `lumen check/build/serve` | Derleme yapılandırması, korpus, düzen ve dağıtım |
| Paylaşılan kullanıcı arayüzü ve adacıklar | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Bileşenleri ve istemci davranışını açıkça kaydedin |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Yalnızca Node üzerinde çalışan çevrimdışı Typst worker; seçili sayfa bölümleri ve yazı tipleri |
| Yerel ajan erişimi | `lumen mcp --stdio` | Anonim yerel korpus projeksiyonu; yalnızca Node için MCP sözleşmesi |
| Kimlik doğrulamalı canlı belgeler | `@omnitron-dev/titan-lumen` | Ana uygulama, kabul edilmiş Netron kimliği, kalıcılık ve politikalar |

PDF dışa aktarması, paketle birlikte gelen yazı tipleri ve bellek içi kaynakla gerçek bir Typst derleyicisi kullanır. Paket kayıt defteri veya ana sistem yazı tipi araması yapmaz. Desteklenmeyen matematiksel ifadeler veya eksik glifler hataya yol açar; diyagramlar bu çıktıda kaynak biçimlerini korur. Bu, sitenin React düzeninin bir ekran görüntüsü değil, bir belge dışa aktarmasıdır.

Titan-Lumen; `LumenService` sınıfını, modül fabrikasını, erişim filtrelemesini, revizyon farkındalığına sahip canlı düzenlemeyi ve `LumenMcpAdapter` bileşenini dışa açar (bkz. [Titan-Lumen modül kılavuzu](../titan/modules/lumen.mdx)). Roller, kabul edilen Netron çağrısından gelir. HTTP MCP bağdaştırıcısı, ana uygulamanın mevcut Netron işleyicisi üzerinden yetkilendirme yapar; ayrı bir kimlik doğrulama yığını veya dinleyici kurmaz. Yerel dosya araması, statik Pagefind aramasından ayrıdır. İsteğe bağlı olarak yapılandırılmış bir bilgi tabanı ek bir erişim bağımlılığı ekler. Mevcut sunucu araması bir `locale` seçeneği kabul eder ancak bunu her iki kaynağa da uygulamaz; bu seçeneği zorunlu bir dil filtresi olarak kullanmayın. Bunun düzeltilmesi, bilgi tabanı erişimi de dahil olmak üzere sonuç sınırlarından önce uygulanan ortak bir filtreleme sözleşmesi gerektirir.

## Örnek akışı yeniden üretme {#reproduce-the-walkthrough}

Bu web sitesi deposunda, `.xec/tasks/lumen-example.js` içindeki Xec görevi genel paket dışa aktarımlarını kullanarak geçici bir iki belgeli korpus oluşturur. Gerçek ayrıştırıcıyı, grafiği, bağlantı/çapa kapılarını, hedef kitle projeksiyonunu, serileştiricileri ve Pagefind oluşturucusunu çalıştırır, ardından sonuçlarını `src/data/lumen-pipeline.json` dosyasına kaydeder.

Dondurulmuş bağımlılık kurulumunun ardından web sitesi deposunun kök dizininden:

```bash
pnpm exec xec run check-lumen-example
```

Kontrol, kasıtlı olarak bozuk bırakılmış bir bağlantı ve örnekteki ekip notunun herkese açık çıktılardan çıkarılması dahil olmak üzere yakalanan sonucu kurulu SDK ile karşılaştırır. Normal `pnpm build` komutu bu kontrolü içerir. İnceleme için fixture dosyasını yeniden oluşturmak üzere `pnpm exec xec run update-lumen-example` komutunu kullanın. Bu, ek bir yerleşik Lumen komutu değil, web sitesine özgü bir gösterim kontrolüdür. Statik sitenin tamamı yine de kendi derleme ve tarayıcı doğrulamasını gerektirir.

## Uygulamayı inceleme {#review-the-implementation}

Temel kaynak kod sınırları `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` ve `packages/titan-lumen/src` dizinleridir. Hangi giriş noktalarının genel kullanıma açık olduğunu paket bildirimleri tanımlar. Güvendiğiniz davranışlar için ilgili uygulamayı ve testleri okuyun; dışa aktarılan tip adları ve geçmiş denetim raporları bu davranışı tek başına kanıtlamaz.

## Ayrıca bkz. {#see-also}

- [Kullanım senaryoları ve dağıtım sorumlulukları](./use-cases.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Çalışan örnek vitrini](./showcase.md)
- [İçerik oluşturma ve dışa aktarma komutları](./authoring.md)
- [Bu web sitesinin uygulaması](./this-site.md)
