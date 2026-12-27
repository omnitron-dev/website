---
id: "tr/lumen/overview"
slug: "/tr/docs/lumen/overview"
title: "Lumen Genel Bakış"
description: "Lumen ile statik bir dokümantasyon sitesi oluşturun ve yayının ihtiyaç duyduğu paketleri seçin."
locale: "tr"
canonicalId: "lumen/overview"
canonicalSha256: "f783a66df9128c92"
---

# Lumen {#lumen}

Lumen, Omnitron'un belge derleyicisi ve yayınlama sistemidir. Markdown ve PDX belgelerinden oluşan bir külliyatı statik HTML'e, yerel bir arama dizinine, Markdown yansılarına ve ajanlar tarafından okunabilir dışa aktarımlara dönüştürür. Tiplenmiş bir belge ağacı ve bir külliyat grafiği bu çıktıları rotalara, başlıklara, referanslara ve erişim meta verilerine bağlar.

Hem okunabilir sayfalara hem de yapılandırılmış yeniden kullanıma ihtiyaç duyan bir ürün dokümantasyon sitesi, bir mühendislik bilgi tabanı veya teknik bir yayın için kullanın. React adaları, faydalı oldukları yerlerde etkileşimli örnekler ekler. Bu web sitesi bu yaklaşımı Prism bileşenleriyle kullanır; sıradan bir belge, etkileşimli kontrolleri yüklenmeden önce de okunabilir kalır.

## Yanıtlamanız gereken soruyla başlayın {#start-with-the-question-you-need-to-answer}

| Soru | Sıradaki okuma |
| --- | --- |
| Kaynak dosya ile tarayıcı arasında neler olur? | [Mimari](./architecture.md), ayrıştırma, kontroller, projeksiyon, işleme ve etkinleştirme adımlarını izler |
| Hangi bölümler hazır, hangileri uygulama geliştirme çalışması gerektiriyor? | [Kullanım senaryoları](./use-cases.md), statik yayınlamayı kimlik doğrulamalı servislerden ayırır |
| Diğer dokümantasyon araçlarıyla nasıl karşılaştırılır? | [Mühendislik karşılaştırması](./comparison.md), işleme, yazım, arama ve işletim maliyetlerini inceler |
| Gerçekte nelerle etkileşime girebilirim? | [Vitrin](./showcase.md), çalışan örnekler içerir ve yürütme sınırlarını açıklar |
| Nasıl sayfa yazarım? | [Sayfa yazımı](./authoring.md), yönergeleri, tiplenmiş örnekleri, matematiği ve oyun alanlarını kapsar |

## Sınırı seçin {#choose-the-boundary}

| Paket | Sorumluluk |
| --- | --- |
| `@omnitron-dev/lumen-ast` | Markdown/PDX ayrıştırma, tiplenmiş düğümler, HTML/Markdown/Typst dönüşümleri, sözdizimi vurgulama, matematik ve diyagram desteği |
| `@omnitron-dev/lumen` | Külliyat grafiği, doğrulama kapıları, statik üretim ve CLI |
| `@omnitron-dev/lumen-ui` | Dokümantasyon düzenleri, yerel arama arayüzü ve seçici olarak etkinleştirilen adalar için paylaşılan bir React bağlamı |
| [`@omnitron-dev/titan-lumen`](../titan/modules/lumen.mdx) | Bir Titan uygulamasında Netron üzerinden sunulan belge servisleri, erişim projeksiyonu, revizyon farkındalıklı düzenleme ve bir HTTP MCP bağdaştırıcısı |
| `@omnitron-dev/lumen-migrate` | Docusaurus içerik dönüştürme ve rota/çapa karşılaştırması |

Prism, React bileşen sistemini, tasarım belirteçlerini ve araştırma/belge kontrollerini sağlar; Lumen ise belge ve yayın yaşam döngüsünü sağlar. Rolleri birbirini tamamlar.

Statik bir derleme Titan sunucusuna ihtiyaç duymaz. Titan-Lumen'i yalnızca uygulamanın kimlik doğrulamalı belge servislerine ihtiyaç duyduğu durumlarda ekleyin. Herkese açık statik bir yapı çıktısı, dosyalarını alan herkes tarafından okunabilir; ayrıcalıklı derlemeler buna karşılık gelen bir barındırma sınırı gerektirir.

## Belge sitesi oluşturun {#build-a-document-site}

Tek bir belge ve tek bir yapılandırma dosyasıyla başlayın. Kaynak dizin belge rotalarını belirler. Varsayılan rota kurallarıyla `docs/intro.md`, `/docs/intro` olur.

:::filetree{title="Mühendislik el kitabı"}
- `docs/` — herkese açık belge kaynakları
  - `intro.md` — ilk sayfa
- `lumen.config.ts` — derleme yapılandırması
:::

Giriş ve çıkış dizinlerini açıkça ayarlayın:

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

`build`, çıktısını yayınlamadan önce geçersiz rotaları ve bozuk dahili bağlantıları reddeder. `serve` mevcut derlemeyi önizler; bir arka uç başlatmaz veya siteyi dağıtmaz. `dev` izlenen içeriği yeniden derler ve yerel önizlemeyi yeniden yükler. Derleme yapılandırmasını değiştirdikten sonra onu yeniden başlatın.

## Külliyatı okuyun ve yeniden kullanın {#read-and-reuse-the-corpus}

Herkese açık her belgenin bir Markdown yansısı vardır. [Markdown olarak bu sayfa](/tr/docs/lumen/overview.md), [ajan dizini](https://omnitron.dev/llms.txt) ve [tam herkese açık külliyat](https://omnitron.dev/llms-full.txt), siteyle aynı herkese açık projeksiyondan üretilir.

HTML sayfasının yanında Markdown yansısını açın ve başlıkları karşılaştırın. Ajan dizini tek tek belgelere bağlantı verir. Tam külliyat ise tek bir indirme işlemine ihtiyaç duyan istemciler için bunları birleştirir.

Varsayılan statik hedef kitle anonimdir. Kısıtlanmış belgeler ve bölümler, HTML, arama veya ajan dışa aktarımları üretilmeden önce projeksiyon dışına çıkarılır. Herkese açık içeriğe veya istemci prop'larına gizli bilgiler koymayın.

## Yerel MCP erişimi {#local-mcp-access}

```bash
lumen mcp --stdio --root .
```

Resmi MCP SDK'sı `search_corpus`, `get_document` ve `lumen_inspect_ast` araçlarını sunar. Kaynak yolları külliyata görelidir; örneğin `lumen://corpus/docs/intro.md`. Yerel uç nokta yalnızca anonim projeksiyonu açığa çıkarır: kısıtlanmış belgeler ve bölümler arama, kaynaklar ve AST çıktısında yer almaz. Başlangıçta eksik veya geçersiz külliyatları reddeder.

Başlatan süreç bu yerel güven sınırının sahibidir. Çağrı yapan tarafından sağlanan roller erişim hakkı vermez. Netron üzerinden kimlik doğrulamalı canlı çağrılar için Titan-Lumen'in bağdaştırıcısını kullanın. Her iki bağdaştırıcı da yalnızca Node'a özgü izole `lumen-ast/mcp` sözleşmesini paylaşır; AST kökü ve tarayıcı giriş noktası sunucu SDK'sını içe aktarmaz. Tanılama çıktıları stderr'e gider ve aktarım katmanı, yeni satır gelmeden önce bile 1 MiB arabellek sınırını aşan bir girdiyi kapatır.

## Mevcut sınırlar {#current-boundaries}

CLI; çalışan statik üretim, külliyat kontrolleri, herkese açık dışa aktarımlar, yerel MCP, PDF dışa aktarma ve üretilmiş tanımlayıcı tiplerine sahiptir. Daha zengin servisler ayrı entegrasyonlardır: Titan-Lumen bir uygulama içinde yapılandırılmalıdır ve bir düzenleyici bileşeni tek başına bir kalıcılık servisi oluşturmaz.

Yerel ayar meta verileri, çeviri güncelliği kontrolleri ve yerel ayara özgü Pagefind dizinleme yerleşik olarak gelir (yerel ayara özgü başlık dizinleri ve ICU Japonca bölümlemesi mevcut olduğunda doğrulanmış bir Japonca bölümleme tablosu dahil); buna karşın çeviri yazım iş akışları, yerel ayar seçici arayüz öğeleri ve dokümantasyon sürümleme site düzeyinde entegrasyonlar olarak kalır. Çok dilli erişimi açıkça doğrulayın. Benzer şekilde, bir kod bloğu test edilmiş bir program değildir: `codeExamplesGate` boş üst düzey örnekleri kontrol ederken, Twoslash yalnızca açıkça işaretlenmiş kod bloklarını analiz eder. Bkz. [doğrulama sınırları](./architecture.md#what-checks-prove).

## Ayrıca bkz. {#continue}

- [Mimari ve doğrulama](./architecture.md)
- [Dağıtım seçenekleri ve kullanım senaryoları](./use-cases.md)
- [Mühendislik karşılaştırması](./comparison.md)
- [Çalışan vitrin](./showcase.md)
- [Yazım referansı](./authoring.md)
- [Bu sitenin derlemesi](./this-site.md)
- [Tam herkese açık paket dışa aktarımları](../reference/api-index.mdx)
