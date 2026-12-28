---
id: "tr/lumen/architecture"
slug: "/tr/docs/lumen/architecture"
title: "Lumen mimarisi"
description: "Bir belgenin ayrıştırma, erişim projeksiyonu, statik işleme, yerel arama ve tarayıcı etkinleştirmesi aşamalarından geçişini izleyin."
locale: "tr"
canonicalId: "lumen/architecture"
canonicalSha256: "e282d011c24b0fc5"
---

# Lumen mimarisi {#lumen-architecture}

Lumen; belge anlamını, yayınlamayı ve tarayıcı davranışını birbirinden ayırır. Derleyici tiplenmiş bir ağaç üretir; korpus belge kimliğini atar ve referansları çözer; yayıncı ise seçilen hedef kitleye ait yapıtları (artifacts) üretir. Ardından güvenilir React bileşenleri seçili bölgeleri etkileşimli hale getirir. Bu ayrım, aynı belgenin kaynağı bir uygulama modülü olarak ele almadan bir web sayfasını, bir Markdown istemcisini, bir arama dizinini veya bir PDF'i beslemesine olanak tanır.

## İşlem hattını keşfedin {#explore-the-pipeline}

Bu çalışan Prism örneğinde bir aşama seçin. Ayrıştırma, bağlantı çözümleme, doğrulama, projeksiyon ve yayınlama panelleri, kurulu Lumen API'lerinden küçük bir kurgusal korpus için yakalanan sonuçları gösterir. **Etkinleştirme (Activate)** aşaması gerçek bir React durum güncellemesi içerir. Aşama seçiminin kendisi bir siteyi yeniden derlemez veya bir servis başlatmaz.

<PrismExample example="lumen-pipeline" hydrate="visible" locale="tr" />

**Doğrulama (Verify)** aşaması kabul edilen bir bağlantıyı eksik bir hedefle karşılaştırır; **Projeksiyon (Project)** kısıtlı içeriği yayınlamadan önce kaldırmanın neden tarayıcıda gizlemekten farklı olduğunu gösterir. **İşleme (Render)**; HTML, Markdown, arama kayıtları ve ajan dizinini incelemenize olanak tanır. Kaynak paneli, burada kullanılan örnek bileşeni gösterir.

## Bir belgeyi izleyin {#follow-a-document}

| Aşama | Girdi | Çıktı | Çalışma ortamı |
| --- | --- | --- | --- |
| Ayrıştırma | Markdown/PDX ve frontmatter | `LumenDocumentAst`, konumlar ve tanılar | Derleme süreci; ayrıştırma API'leri bağımsız olarak da kullanılabilir |
| Birleştirme | Ayrıştırılmış belgeler ve rota yapılandırması | Kimlikler, rotalar, çapalar ve bildirilmiş ilişkiler içeren `CorpusGraph` | Derleme süreci |
| Doğrulama | Çizge, belge ağaçları ve seçili geçitler | Hatalar veya uyarılar içeren adlandırılmış sonuçlar | CLI veya kendi entegrasyonunuz |
| Projeksiyon | Korpus ve hedef kitle rolleri | Türetilmiş üst verilerle birlikte izin verilen belgeler ve bölümler | Herkese açık işleme, dizinleme ve dışa aktarımlardan önce |
| Yayınlama | Projeksiyonu yapılmış belgeler, güvenilir yerleşim ve ada kayıt defteri | HTML, paketlenmiş varlıklar, Pagefind dosyaları, Markdown yansımaları ve ajan dışa aktarımları | Derleme süreci |
| Etkinleştirme | Yayınlanmış HTML, ada tanımlayıcıları ve istemci kayıt defteri | `LumenShell` altındaki etkileşimli bileşenler | Okuyucunun tarayıcısı |

Aşamalar, her komutun her geçidi çalıştıracağına dair bir söz değil, sorumlulukları tanımlar. [Doğrulama tablosu](#what-checks-prove) bu ayrımı açıklar. Tarayıcı etkinleştirmesi ne tüm kaynak korpusu yeniden ayrıştırır ne de bir Titan servisi başlatır.

## Belge veridir; bileşen güvenilir koddur {#a-document-is-data-a-component-is-trusted-code}

Herkese açık `@omnitron-dev/lumen-ast` giriş noktası `parseDocument`, `parseDocumentSync`, tiplenmiş düğümleri ve dönüşümleri dışa aktarır. Ayrıştırıcı; Markdown'ı, desteklenen yönergeleri ve değişmez (literal) PDX widget'larını kabul eder. Belge metninden MDX içe aktarımlarını, keyfi JavaScript ifadelerini veya olay işleyici ifadelerini çalıştırmaz.

```typescript
import { parseDocument } from '@omnitron-dev/lumen-ast';

const document = await parseDocument(
  '# Installation\n\nRead [configuration](./configuration.md).',
  'docs/installation.md',
);
console.log(document.children.map(node => node.type));
```

Bir widget, sitenin güvenilir kayıt defterindeki bir bileşeni adlandırır ve serileştirilebilir veri aktarır. Derleme, kullanışlı bir başlangıç önizlemesi üretmek için bu bileşene; tarayıcı ise davranış bağlamak için ilgili kayda ihtiyaç duyar. Eksik bir kayıt, adından çıkarılan yeni bir bileşen değil, bir entegrasyon hatasıdır.

```jsx
<PrismExample example="doc-layout" hydrate="visible" />
```

`PrismExample`, bu web sitesinin Prism'in `ComponentExample` bileşeni etrafındaki sarmalayıcısıdır; her projede bulunan yerleşik bir Lumen etiketi değildir. Kaynağı ve önizlemesi aynı örnek modülünden gelir. Kayıt ve kaynak görüntüleme ayrıntıları için [içerik yazımı](./authoring.md) bölümüne bakın.

## Çizge belgeleri birbirine bağlar {#the-graph-connects-documents}

`CorpusGraph`; belge kimliklerini, kaynak yollarını, çıktı rotalarını, başlık çapalarını, matematiksel nesneleri ve ilişkileri saklar. Bağlantılar yalnızca dosya adlarına dayanmak yerine çizge üzerinden çözümlenebilir. Açık bağımlılık kenarları bağımlılık sıralamasına katılır; sıradan gezinme bağlantıları döngüler oluşturabilir.

`lumen types --outDir generated`, herkese açık belge kimliklerinin, rotaların ve matematiksel nesne kimliklerinin birleşimlerini (unions) yayınlar. Uygulamalar, derleme zamanı tanımlayıcı denetimine ihtiyaç duydukları yerlerde bu bildirimleri tüketebilir. Bu işlem, uygulama kodundaki her Markdown bağlantısını veya her keyfi dizeyi otomatik olarak tiplemez.

## Denetimler neyi kanıtlar {#what-checks-prove}

| Denetim | Uygulanan kanıt | Sınır |
| --- | --- | --- |
| Ayrıştırma ve rota birleştirme | Sözdizimi tanıları; yinelenen kimlikler/rotalar ve geçersiz rotalar reddedilir | Geçerli bir belge yine de hatalı bir iddia içerebilir |
| `linksGate` ve `anchorsGate` | Dahili hedefler ve parçalar korpusta çözümlenir | Harici URL'ler ve dağıtılmış HTTP davranışı ayrı denetimler gerektirir |
| `codeDefaultsGate` | Belgelenmiş seçili varsayılan değerler, açıkça referans verilen kaynak dosyalar da dahil olmak üzere desteklenen TypeScript bildirimleriyle karşılaştırılır | Her çalışma zamanı varsayılanını veya yapılandırma dalını çıkaramaz |
| `undocumentedExportsGate` | Bildirilen semboller ve seçili kaynak dışa aktarımları belgeleme kanıtlarıyla eşleştirilir | Bir sembolden bahsedilmesi davranışsal kapsamı kanıtlamaz |
| `codeExamplesGate` | Boş üst düzey kod blokları reddedilir | Örnekleri derlemez veya çalıştırmaz |
| `mathKernelGate` | Matematiksel bağımlılık/referans bütünlüğü, döngü denetimleri ve güncel olmayan çeviri tanıları | Bir kanıt asistanı veya teorem doğrulayıcısı değildir |
| Bir `typescript twoslash` kod bloğu | İlgili kod bloğunun paketlenmiş standart kütüphanelerle TypeScript dil servisi analizi | Örneği çalıştırmaz veya bu web sitesinin çalışma alanı bağımlılıklarını çözümlemez |

`lumen check` yerleşik geçit kümesini ve yapılandırılmış özel geçitleri çalıştırır; `--gates` bir alt küme seçer. `lumen build` ayrıştırma/rota denetimlerini, yapılandırılmış bağlantı/çapa denetimlerini ve özel geçitleri gerçekleştirir; ancak tüm `check` paketini örtük olarak çalıştırmaz. Yayınlamanın bu hatalarda durması gerektiğinde bozuk bağlantıları ve çapaları `throw` olarak yapılandırın.

Bu depo, kendi vaatlerini kapsamak için kaynak, içe aktarım, rota ve tarayıcı denetimleri ekler. Bu betikler web sitesi entegrasyonudur; yeni bir Lumen projesi tarafından otomatik olarak devralınan yetenekler değildir. Bir hata kendi kanıtını adlandırmalıdır: ayrıştırma hatası, çözümlenemeyen çapa, geçersiz içe aktarım, erişilemeyen denetim veya hatalı metin.

## Tek bir herkese açık projeksiyon, birden fazla çıktı {#one-public-projection-several-outputs}

Varsayılan hedef kitle anonimdir. `projectDocumentAst`, `projectCorpusDocument` ve `projectCorpus`, herkese açık çıktıları türetmeden önce erişim kurallarını uygular. Projeksiyonu yapılmış ağaç; HTML, arama metni, Markdown yansımaları ve ajan dışa aktarımları için içerik sağlar. Herkese açık gezinme ve yerleşim verileri de aynı projeksiyonu yapılmış korpusu kullanmalıdır.

Statik bir yapıtın istek zamanı kimlik denetimi yoktur. Ayrıcalıklı bir derlemeyi alan herkes, arama parçaları ve Markdown dışa aktarımları dahil olmak üzere dosyalarını okuyabilir. Herkese açık ve ayrıcalıklı yapıtları ayrı yayınlama sınırlarında tutun ve tüm çıktı biçimlerini inceleyin. Bir gezinme öğesini gizlemek bir erişim politikası değildir.

Pagefind derleme sırasında yerel bir dizin oluşturur. Tarayıcı, yayınlanan modülleri ve parçaları sitenin sunucusundan alır; sıradan sorgular bir arama SaaS'ı veya Titan uç noktası gerektirmez. Barındırma günlükleriniz, özel adalarınız, analitik araçlarınız ve ek arama sağlayıcılarınız ayrı gizlilik kararları olarak kalır. Pagefind her belgeyi kanonik yerel ayarı altında dizinler (yalnızca belirtilmediğinde yapılandırılmış varsayılana geri döner), yerel ayar başına başlık dizinleri (`lumen-titles.<tag>.<hash>.json`) üretir ve Japonca ICU desteği belirsiz olmayan sınırlar algıladığında özet doğrulamasıyla isteğe bağlı yüklenen doğrulanmış bir Japonca bölümleme tablosu (`lumen-segments.ja.<hash>.json`) üretir. Hem Worker hem de satır içi arama istemcileri `pagefind-entry.json` dosyasının SHA-256 özetini üst veri önbellek etiketi olarak kullanır, dosya aktarımı başına 15 saniye boşta kalma / toplam 90 saniye süre tanır ve geçici ağ/408/429/5xx hatalarında önbelleği atlayan bir yeniden deneme gerçekleştirir; tüm `pagefind/` dizinini birlikte dağıtın ve üretilen dil dizinlerini açıkça doğrulayın.

`/manual/` altında barındırılan bir kılavuz için özel bir `LumenSearchDialog` bileşenini `/manual/pagefind/pagefind.js` yoluna yönlendirin. Lumen 0.4.13, rotaları dizine göre göreceli olarak saklar ve dağıtım ön ekini çözümlemeyi Pagefind'a bırakır. Herkese açık `buildSearchIndex` girdileri tam site yolunu içerir ve `trailingSlash` ayarını dikkate alır.

## Statik HTML ve seçici React etkinleştirmesi {#static-html-and-selective-react-activation}

`@omnitron-dev/lumen-ui`; `LumenShell`, ada çalışma zamanı temel bileşenlerini, gezinme ve arama bileşenlerini dışa aktarır. Adalar (islands), kabuğun React sağlayıcı bağlamını paylaşır. `load`, `idle`, `visible`, `interaction` veya özel `on<event>` tetikleyicileri etkinleştirme zamanlamasını kontrol eder (prop'lar `MAX_ISLAND_PROPS_BYTES` = `256 KiB` ve `64` iç içe geçme düzeyiyle sınırlandırılmış katı bir JSON sınırından geçer). Çalışma zamanı, yerine geçecek içerik kesinleşene kadar sunucu önizlemesini korur; ertelenmiş kod yüklenirken kaynak HTML kullanılabilir kalır.

Bu kılavuz; üst bilgi, arama ve örnekler için site genelinde bir istemci sağlar. Varsayılan yerleşimi ve istemciyi kullanan projelerde Lumen, istemciyi belge sekmeleri, diyagramlar veya widget'lar içeren sayfalarda yükler. Tek denetimi bir `:::tabs` grubu olan bir kılavuz klavye gezinmesi kazanır ve aynı derlemedeki düz Markdown sayfaları istemci betiğine ihtiyaç duymaz. Etkinleştirme öncesinde tüm paneller okunabilir kalır. Sekme hidrasyonu sırasında, halihazırda klavye odağını içeren bir panel URL parçasına göre öncelik alır ve değerini eşleşen `syncKey` gruplarına yayar; `LumenShell` ise bir sekme grubunun altındaki bağlantıların tıklama sırasında kaymaması için belgenin herhangi bir yerindeki etkin işaretçi basma işlemi bitene kadar statik sekme panellerini daraltmayı erteler.

Bir ada güvenlik korumalı alanı (sandbox) değildir. Güvenilir bileşen kodu, istemci uygulamanızın sıradan yeteneklerine sahiptir. Yalıtılmış QuickJS oyun alanı, farklı bir sınıra sahip ayrı bir yürütme mekanizmasıdır. Bir adanın gecikmeli yüklenmesini erişim kısıtlaması olarak kullanmayın.

Mermaid de ayrı bir tarayıcı iş yüküdür: gerçek motoru, etkinleştirmeden sonra diyagram kaynağını SVG'ye dönüştürür. JavaScript olmadan okuyucular kaynak geri dönüşünü görür. Sözdizimi vurgulama, açıkça istenen Twoslash analizi ve KaTeX HTML dizgisi derleme sırasında gerçekleşebilir. Bu işlemlerin farklı maliyetleri vardır ve her özelliğin statik olduğu iddiası altında birleştirilmemelidir.

### Büyük bir korpusu işleme {#rendering-a-large-corpus}

Lumen 0.4.13'ten itibaren işleyici varsayılan olarak aynı anda dört belge işler. Farklı bir pozitif tam sayı seçmek için `lumen.config.ts` dosyasında `renderConcurrency` ayarını belirleyin. Bir sayfanın 30 saniyelik zaman sınırı, işlemesi başladığında başlar. Bir sayfa başarısız olursa Lumen etkin işlemeleri iptal eder ve önceden yayınlanmış sürümü korur. Sonraki bir sayfa daha önce tamamlansa bile rotalar ve bildirim girdileri korpus sırasını izler. İşleyici, paralel bir derleme sırasında askıya alınmış React önizlemelerinin yüklenmeyi tamamlayabilmesi için sayfalar arasında yürütmeyi devreder. Tek bir değişmez Prism kimliği kullanan statik derlemeler için `externalSsrStyles: true`, `cacheSsrThemes: true` (`@omnitron-dev/prism/core` içindeki `createPrismSsrThemeScope()` tarafından desteklenir), `singleClientStylesheet: true` ve `compactCodeLines: true` ayarları sayfalar genelindeki ortak CSS ve satır sarmalayıcılarını tekilleştirir. Programatik tüketiciler korpus yüklemeyi, denetimleri ve işlemeyi `withLumenProject(root, async ({ config, build }) => { ... })` içinde sarmalar.
[Statik işleyici](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/lumen/src/ssg/ssg-engine.ts)

## Biçimler ve çalışma zamanı giriş noktaları {#formats-and-runtime-entry-points}

| İhtiyaç | Genel giriş noktası veya komut | Entegrasyon sınırı |
| --- | --- | --- |
| Belgeyi ayrıştırma veya dönüştürme | `@omnitron-dev/lumen-ast` | Tipli ağaç ve çıktı dönüşümleri |
| Tarayıcı vurgulama veya diyagramlar | `@omnitron-dev/lumen-ast/highlight`, `/diagrams` | Belirli tarayıcı özelliğini yükleyin; kapsamlı sunucu odaklı içe aktarımlardan kaçının |
| Statik proje | `@omnitron-dev/lumen`, `lumen check/build/serve` | Derleme yapılandırması, derlem, düzen ve dağıtım |
| Paylaşılan kullanıcı arayüzü ve adacıklar | `@omnitron-dev/lumen-ui`, `/runtime`, `/layout`, `/blocks`, `/search` | Bileşenleri ve istemci davranışını açıkça kaydedin |
| PDF | `lumen pdf`, `@omnitron-dev/lumen-ast/typst` | Yalnızca Node ortamında çalışan çevrimdışı Typst çalışanı; seçili kağıt bölümleri ve yazı tipleri |
| Yerel ajan erişimi | `lumen mcp --stdio` | Anonim yerel derlem projeksiyonu; yalnızca Node MCP sözleşmesi |
| Kimlik doğrulamalı canlı belgeler | `@omnitron-dev/titan-lumen` | Ana uygulama, kabul edilmiş Netron kimliği, kalıcılık ve politikalar |

PDF dışa aktarımı, paketli yazı tipleri ve bellek içi bir kaynak ile gerçek bir Typst derleyicisi kullanır. Paket kayıt defteri veya ana sistem yazı tipi araması yapmaz. Desteklenmeyen matematik ifadeleri veya eksik glifler hataya neden olur; diyagramlar bu çıktıda kaynak kodlarını korur. Bu, sitenin React düzeninin bir ekran görüntüsü değil, bir belge dışa aktarımıdır.

Titan-Lumen; `LumenService`'i, modül fabrikasını, erişim filtrelemesini, revizyona duyarlı canlı düzenlemeyi ve `LumenMcpAdapter`'ı dışa sunar (bkz. [Titan-Lumen modül kılavuzu](../titan/modules/lumen.mdx)). Roller, kabul edilen Netron çağrısından gelir. HTTP MCP bağdaştırıcısı, ana uygulamanın mevcut Netron işleyicisi üzerinden devreder; başka bir kimlik doğrulama yığını veya dinleyici kurmaz. Yerel dosya araması, statik Pagefind aramasından farklıdır. İsteğe bağlı olarak yapılandırılmış bir bilgi tabanı ek bir getirme bağımlılığı ekler. Mevcut sunucu araması bir `locale` seçeneği kabul eder ancak bunu her iki kaynağa da uygulamaz; bu seçeneği zorunlu bir dil filtresi olarak kullanmayın. Bunu düzeltmek, bilgi tabanı getirmesi dahil olmak üzere sonuç sınırlarından önce uygulanan paylaşılan bir filtreleme sözleşmesi gerektirir.

## Adım adım anlatımı yeniden üretme {#reproduce-the-walkthrough}

Bu web sitesi deposunda, `.xec/tasks/lumen-example.js` içindeki Xec görevi genel paket dışa aktarımlarını kullanarak geçici bir iki belgeli derlem oluşturur. Gerçek ayrıştırıcıyı, grafiği, bağlantı/çapa kapılarını, hedef kitle projeksiyonunu, serileştiricileri ve Pagefind oluşturucuyu çalıştırır; ardından sonuçlarını `src/data/lumen-pipeline.json` dosyasına kaydeder.

Dondurulmuş bağımlılık kurulumunun ardından web sitesi deposu kök dizininden:

```bash
pnpm exec xec run check-lumen-example
```

Denetim, yakalanan sonucu kurulu SDK ile karşılaştırır; buna kasıtlı olarak bozulmuş bir bağlantı ve örnekteki ekip notunun genel çıktılardan hariç tutulması da dahildir. Normal `pnpm build` komutu bu denetimi içerir. İnceleme için fikstürü yeniden oluşturmak üzere `pnpm exec xec run update-lumen-example` komutunu kullanın. Bu ek bir yerleşik Lumen komutu değil, bir web sitesi gösterim denetimidir. Statik sitenin tamamı yine de kendi derleme ve tarayıcı doğrulamasına ihtiyaç duyar.

## Uygulamayı inceleme {#review-the-implementation}

Ana kaynak sınırları `packages/lumen-ast/src/compiler`, `packages/lumen/src/corpus`, `packages/lumen/src/gates`, `packages/lumen/src/ssg`, `packages/lumen/src/search`, `packages/lumen-ui/src/hydration` ve `packages/titan-lumen/src` dizinleridir. Hangi giriş noktalarının genel olduğunu paket bildirimleri tanımlar. Güvendiğiniz davranış için uygulamayı ve testleri okuyun; dışa aktarılan tip adları ve geçmiş denetim raporları tek başına bu davranışı kanıtlamaz.

## Ayrıca bakınız {#see-also}

- [Kullanım senaryoları ve dağıtım sorumlulukları](./use-cases.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Çalışan vitrin](./showcase.md)
- [Yazım ve dışa aktarma komutları](./authoring.md)
- [Bu web sitesinin uygulaması](./this-site.md)
