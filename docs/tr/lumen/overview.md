---
id: "tr/lumen/overview"
slug: "/tr/docs/lumen/overview"
title: "Lumen Genel Bakış"
description: "Lumen ile statik bir dokümantasyon sitesi oluşturun ve yayınınızın ihtiyaç duyduğu paketleri seçin."
locale: "tr"
canonicalId: "lumen/overview"
canonicalSha256: "2a668bedba040ff5"
---

# Lumen {#lumen}

Lumen, Omnitron'un belge derleyicisi ve yayınlama sistemidir. Markdown ve PDX belgelerinden oluşan bir derlemi statik HTML'e, yerel bir arama dizinine, Markdown yansılarına ve ajanların okuyabileceği dışa aktarımlara dönüştürür. Tiplenmiş bir belge ağacı ve bir derlem grafiği bu çıktıları rotalara, başlıklara, referanslara ve erişim üst verilerine bağlar.

Hem okunabilir sayfalara hem de yapılandırılmış yeniden kullanıma ihtiyaç duyan bir ürün dokümantasyon sitesi, bir mühendislik bilgi tabanı veya teknik bir yayın için kullanabilirsiniz. React adacıkları (islands), faydalı oldukları yerlerde etkileşimli örnekler ekler. Bu web sitesi, Prism bileşenleriyle bu yaklaşımı kullanır; sıradan bir belge, etkileşimli denetimleri yüklenmeden önce de okunabilir kalır.

## Yanıtlamanız gereken soruyla başlayın {#start-with-the-question-you-need-to-answer}

| Soru | Sıradaki okuma |
| --- | --- |
| Kaynak dosya ile tarayıcı arasında neler olur? | [Mimari](./architecture.md) ayrıştırma, kontroller, projeksiyon, işleme ve etkinleştirme adımlarını izler |
| Hangi parçalar hazır, hangileri uygulama geliştirme gerektiriyor? | [Kullanım senaryoları](./use-cases.md) statik yayınlamayı kimlik doğrulamalı servislerden ayırır |
| Diğer dokümantasyon araçlarıyla karşılaştırıldığında nasıldır? | [Mühendislik karşılaştırması](./comparison.md) işleme, içerik yazımı, arama ve işletim maliyetlerini inceler |
| Gerçekte nelerle etkileşime girebilirim? | [Vitrin](./showcase.md) çalışan örnekler içerir ve bunların yürütme sınırlarını açıklar |
| Bir sayfayı nasıl yazarım? | [İçerik yazımı](./authoring.md) yönergeleri, tiplenmiş örnekleri, matematiği ve etkileşimli deneme alanlarını kapsar |

## Sınırı seçin {#choose-the-boundary}

| Paket | Sorumluluk |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX ayrıştırma, tiplenmiş düğümler, HTML/Markdown/Typst dönüşümleri, sözdizimi vurgulama, matematik ve diyagram desteği |
| `@omnitron-dev/lumen` | Derlem grafiği, doğrulama kapıları, statik üretim ve CLI |
| `@omnitron-dev/lumen-ui` | Dokümantasyon düzenleri, yerel arama arayüzü ve seçici olarak etkinleştirilen adacıklar için paylaşılan React bağlamı |
| `@omnitron-dev/titan-lumen` | Bir Titan uygulamasında Netron üzerinden sunulan belge servisleri, erişim projeksiyonu, revizyon farkındalıklı düzenleme ve bir HTTP MCP bağdaştırıcısı |
| `@omnitron-dev/lumen-migrate` | Docusaurus içerik dönüştürme ve rota/çapa karşılaştırması |

Prism; React bileşen sistemini, tasarım belirteçlerini ve araştırma/belge denetimlerini sağlar; Lumen ise belge ve yayınlama yaşam döngüsünü sunar. Rolleri birbirini tamamlar.

Statik bir derleme için Titan sunucusu gerekmez. Titan-Lumen'i yalnızca uygulama kimlik doğrulamalı belge servislerine ihtiyaç duyduğunda ekleyin. Herkese açık statik bir çıktı, dosyalarını alan herkes tarafından okunabilir; ayrıcalıklı derlemeler ise buna uygun bir barındırma sınırı gerektirir.

## Bir belge sitesi oluşturun {#build-a-document-site}

Bir belge ve bir yapılandırma dosyasıyla başlayın. Kaynak dizini belge rotalarını belirler. Varsayılan rota kurallarıyla `docs/intro.md` dosyası `/docs/intro` yoluna dönüşür.

:::filetree{title="Mühendislik kılavuzu"}
- `docs/` — herkese açık belge kaynakları
  - `intro.md` — ilk sayfa
- `lumen.config.ts` — derleme yapılandırması
:::

Girdi ve çıktı dizinlerini açıkça belirtin:

```typescript
import { defineLumenConfig } from '@omnitron-dev/lumen';

export default defineLumenConfig({
  title: 'Engineering manual',
  srcDir: 'docs',
  outDir: 'build',
  onBrokenLinks: 'throw',
  onBrokenAnchors: 'throw',
});
```

```bash
lumen check
lumen build
lumen serve --host 127.0.0.1 --port 4173
```

`build`, çıktısını yayınlamadan önce geçersiz rotaları ve bozuk dahili bağlantıları reddeder. `serve` mevcut derlemeyi önizler; bir arka uç başlatmaz veya siteyi dağıtmaz. `dev` izlenen içeriği yeniden derler ve yerel önizlemeyi yeniden yükler. Derleme yapılandırmasını değiştirdikten sonra yeniden başlatın.

## Derlemi okuyun ve yeniden kullanın {#read-and-reuse-the-corpus}

Herkese açık her belgenin bir Markdown yansısı vardır. [Markdown olarak bu sayfa](/tr/docs/lumen/overview.md), [ajan dizini](https://omnitron.dev/llms.txt) ve [eksiksiz herkese açık derlem](https://omnitron.dev/llms-full.txt) siteyle aynı herkese açık projeksiyondan üretilir.

HTML sayfasının yanında Markdown yansısını açın ve başlıkları karşılaştırın. Ajan dizini tekil belgelere bağlantı verir. Eksiksiz derlem ise tek bir indirmeye ihtiyaç duyan istemciler için bunları birleştirir.

Varsayılan statik hedef kitle anonimdir. Kısıtlı belgeler ve bölümler, HTML, arama veya ajan dışa aktarımları üretilmeden önce projeksiyonla dışarıda bırakılır. Herkese açık içeriğe veya istemci özelliklerine (props) gizli bilgiler koymayın.

## Yerel MCP erişimi {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Resmi MCP SDK'sı `search_corpus`, `get_document` ve
`lumen_inspect_ast` araçlarını sunar. Kaynak yolları derleme görelidir; örneğin
`lumen://corpus/docs/intro.md`. Yerel uç nokta yalnızca anonim
projeksiyonu dışa açar: kısıtlı belgeler ve bölümler arama,
kaynaklar ve AST çıktısında yer almaz. Başlangıçta eksik veya geçersiz derlemleri reddeder.

Bu yerel güven sınırının sahibi başlatan süreçtir. Çağıran tarafından sağlanan roller
erişim yetkisi vermez. Netron üzerinden kimlik doğrulamalı canlı çağrılar için
Titan-Lumen'in bağdaştırıcısını kullanın. Her iki bağdaştırıcı da yalnızca Node'a özel yalıtılmış `lumen-ast/mcp` sözleşmesini paylaşır;
AST kökü ve tarayıcı giriş noktası sunucu SDK'sını içe aktarmaz. Tanılama çıktıları
stderr'a gider ve aktarım katmanı, yeni satır gelmeden önce bile 1 MiB arabellek sınırını aşan bir girdiyi kapatır.

## Mevcut sınırlar {#current-boundaries}

CLI çalışan statik üretim, derlem kontrolleri, herkese açık dışa aktarımlar, yerel MCP, PDF dışa aktarma ve üretilen tanımlayıcı tiplerine sahiptir. Daha zengin servisler ayrı entegrasyonlardır: Titan-Lumen bir uygulama içinde yapılandırılmalıdır ve bir düzenleyici bileşeni tek başına bir kalıcılık servisi oluşturmaz.

Yerel ayar üst verileri ve çeviri güncellik kontrolleri mevcuttur, ancak Lumen eksiksiz bir yerel ayar yönlendirmesi, çeviri yönetimi veya dokümantasyon sürümleme iş akışı sunmaz. Mevcut Pagefind oluşturucusu, dizinleme girdisini yapılandırılmış varsayılan yerel ayarla etiketler. Çok dilli erişimi açıkça doğrulayın. Benzer şekilde, bir kod bloğu test edilmiş bir program değildir: `codeExamplesGate` boş üst düzey örnekleri kontrol ederken, Twoslash yalnızca açıkça işaretlenmiş kod bloklarını analiz eder. Bkz. [doğrulama sınırları](./architecture.md#what-checks-prove).

## Ayrıca bkz. {#continue}

- [Mimari ve doğrulama](./architecture.md)
- [Dağıtım seçimleri ve kullanım senaryoları](./use-cases.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Çalışan vitrin](./showcase.md)
- [İçerik yazımı başvuru kılavuzu](./authoring.md)
- [Bu sitenin derlemesi](./this-site.md)
- [Kesin herkese açık paket dışa aktarımları](../reference/api-index.mdx)
