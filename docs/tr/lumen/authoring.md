---
id: "tr/lumen/authoring"
slug: "/tr/docs/lumen/authoring"
title: "Lumen ile Belge Yazımı"
description: "Bağlantılar, sekmeler, çalıştırılabilir örnekler, matematiksel ifadeler ve diyagramlar içeren bir Lumen sayfası yazın."
locale: "tr"
canonicalId: "lumen/authoring"
canonicalSha256: "3287fa2847a3c2bd"
---

# Lumen ile Belge Yazımı {#authoring-with-lumen}

Belgeyi statik HTML olarak kullanışlı tutun. Etkileşimin okuyucunun bir sonucu incelemesine yardımcı olduğu yerlere bir ada (island) ekleyin.

## Kararlı rotalar ve başlıklar {#stable-routes-and-headings}

```markdown
---
title: Connection lifecycle
slug: /manual/connections
---
# Connection lifecycle

## Shutdown {#shutdown}

Close the client after the last request.
```

Baştaki eğik çizgi, `slug` değerini mutlak bir site rotası yapar. Göreli bir slug, belge dizininden çözümlenir. Bir `index.md` dosyası üst rotasını kullanır. `id`, belgeyi derlem ve kenar çubuğu içinde adlandırır; herkese açık rotadan ayrıdır.

Diğer sayfalar veya harici okuyucular bir bağlantıya bağımlı olduğunda açık başlık kimlikleri (ID) kullanın. Yinelenen otomatik başlıklar benzersiz sayısal sonekler alır. Yinelenen açık kimlikler hata olarak değerlendirilir.

## Tek kaynak, birden fazla okuyucu {#one-source-multiple-readers}

:::note{title="Sözleşmeyi görünür tutun"}
Sahipliği, ön koşulları, hata davranışını ve temizleme adımlarını örneğin yanında belirtin. Arama ve ajan dışa aktarımları aynı herkese açık belge ağacını görür.
:::

```markdown
:::note{title="Keep the contract visible"}
State ownership, prerequisites, failure behavior and cleanup next to the example. Search and agent exports see the same public document tree.
:::
```

```mermaid
flowchart LR
  Source[Document source] --> AST[Typed AST]
  AST --> HTML[Static HTML]
  AST --> Search[Local search]
  AST --> Markdown[Markdown mirror]
```

Mermaid girdisini görmek için çizimin altındaki **Diagram source** bölümünü açın. Bu, tarayıcının işlediği girdinin aynısıdır.

Mermaid diyagramları, ELK yerleşimleri de dahil olmak üzere gerçek tarayıcı motorunu kullanır. Statik
HTML, okunabilir diyagram kaynağını korur. İstemci `MermaidDiagram` bileşenini kaydeder ve
ada görünür hale geldiğinde motoru yükler; geçersiz diyagramlar bir hata gösterir
ve kaynaklarını korur. Paylaşılan yardımcı işlev
`@omnitron-dev/lumen-ast/diagrams` üzerinden kullanılabilir. SVG oluşturma için bir tarayıcı DOM'u gerektirir;
PDF ve Markdown dışa aktarımları şu anda diyagram kaynağını korur. Noktalama işareti içeren etiketleri tırnak içine alın, örneğin `A["Infrastructure (Docker / bare-metal)"]`. Mermaid kaçış kodları, HTML `&` ön eki olmadan `#quot;` veya `#40;` kullanır. Dar ekranlarda diyagramı yatay olarak kaydırın veya kaynağını genişletin.

## Dosya ağaçları {#file-trees}

Dizin yerleşimleri için yerleşik dosya ağacı bloğunu kullanın. Dosya adlarını satır içi
kod içinde, açıklamaları ise normal Markdown olarak tutun. Lumen 0.4.8'den itibaren, alt öğelere sahip
klasörler klavye ile erişilebilir yerel açılır/kapanır denetimleri kullanır ve genişletilmiş olarak başlar.

:::filetree{title="my-service/"}
- `src/` — uygulama kaynağı
  - `main.ts` — giriş noktası
  - `modules/`
    - `users.module.ts` — özellik modülü
- `package.json` — bağımlılıklar ve komutlar
:::

Ağacı yeniden oluşturmak için bu Markdown'ı kopyalayın:

```markdown
:::filetree{title="my-service/"}
- `src/` — application source
  - `main.ts` — entry point
  - `modules/`
    - `users.module.ts` — feature module
- `package.json` — dependencies and commands
:::
```

Blok statik HTML olarak işlenir. İç içe geçmiş listeler, dosya adları ve açıklamalar
arama, Markdown ve PDF dışa aktarımlarında okunabilir kalır; dosyalar sahte bağlantılar değildir.
Bu bir Lumen derleme yönergesidir. Prism ResearchEditor bunu opak bir
kaynak olarak korur; bağımsız ResearchDocument okuyucusu ise bir dosya ağacı oluşturmak yerine
bilinmeyen bir yönerge bildirir.

## Seçici React adaları {#selective-react-islands}

Bir PDX bileşeni sabit prop değerleri tanımlar. Sitenin istemci girişi, React bileşenini `LumenShell` ile kaydeder; paylaşılan portal çalışma zamanı onu belirtilen tetikleyicide etkinleştirir.

```jsx
<ApiExplorer hydrate="load" />
```

Bu sitenin [API gezgini](../reference/api-index.mdx), oluşturulan herkese açık dışa aktarım envanteri tarafından desteklenen çalışan bir adadır. Belgenin geri kalanı sunucu tarafında işlenmiş olarak kalır ve JavaScript olmadan okunabilir.

Desteklenen etkinleştirme tetikleyicileri `load`, `idle`, `visible` ve `interaction` değerleridir.
Prop'lar, `@omnitron-dev/lumen-ast/islands` aracılığıyla SSR ve tarayıcı tarafından paylaşılan katı bir JSON sınırından geçer.
Desteklenmeyen değerler, döngüler ve aşırı büyük prop'lar
açıkça başarısız olur; sessizce farklı değerlere dönüştürülmezler. Rastgele belge ifadeleri uygulama kodu değildir. Uygulama bileşenlerini güvenilir istemci girişinde içe aktarın ve kaydedin.

## Bileşen kaynağı {#component-source}

Güvenilir bir React önizlemesini onu uygulayan tam modülün yanında tutmak için `@omnitron-dev/lumen-ui/blocks` içindeki `ComponentExample` bileşenini kullanın:

```tsx
import { ComponentExample } from '@omnitron-dev/lumen-ui/blocks';
import Counter from './counter.tsx';
import source from './counter.tsx?raw';

<ComponentExample title="Request counter" code={source} resettable>
  <Counter />
</ComponentExample>
```

:::note{title="Sürüm gereksinimleri"}
`ComponentExample`, yerel Source açma/kapama denetimi ve Reset denetimi Lumen 0.4.8'den itibaren kullanılabilir. Önizleme hata izolasyonu, aşamalı sözdizimi vurgulama ve `@omnitron-dev/lumen-ast/highlight` girişi Lumen 0.4.9 veya daha yeni bir sürüm gerektirir.
:::

Source yerel bir açılır/kapanır denetim kullanır ve hidrasyon öncesinde de okunabilir kalır. Reset, kaynağı açık tutarak önizlemeyi yeniden bağlar; bir istemci işleme hatası önizleme içinde kalır, böylece Source ve Reset kullanılabilir olmaya devam eder. Kopyalama denetimi özgün metni, yorumları ve satır sonlarını korur. [Prism kataloğu](../frontend/prism/components.md) da aynı çerçeveyi kullanır.

`CodeBlock`, kaynağı görünür hale geldiğinde açık ve koyu sözdizimi renkleri ekler. Bu işlem, `highlightCode` ve sabit belirteç türlerini dışa aktaran ve istenen dil gramerini isteğe bağlı olarak yükleyen tarayıcı güvenli `@omnitron-dev/lumen-ast/highlight` girişini kullanır. TypeScript derleyicisi ve Twoslash istemci paketinin dışında kalır. Bilinmeyen diller düz metin olarak kalır; başarısız bir gramer indirmesi tam kaynağın yanında bir durum bilgisi gösterir.

0.4.12 sürümünden itibaren sözdizimi renkleri makine yükünden bağımsızdır. Belirteçlere ayırma deterministik bir girdi bütçesi kullanır: en fazla 2.500 satır (daha büyük bloklar için ilk 400 satır), satır başına 2.048 karakter ve toplamda 131.072 karakter. Bütçeyi aşan ilk satırdan önce durur ve o satır ile sonraki tüm kaynağı düz metin olarak bırakır. Kopyalama işlemi her zaman özgün kaynağın tamamını ve satır sonlarını korur.

## Çıkarılan türleri inceleyin {#inspect-inferred-types}

Bir `typescript twoslash` kod bloğu gerçek TypeScript dil hizmetinden analiz ister. İmleç işareti bir önceki satırdaki sembolü gösterir:

```typescript twoslash
const doubled = [1, 2, 3].map(value => value * 2);
//    ^?
```

Yukarıdaki ek açıklama bu sitenin derlemesi sırasında oluşturulur. Elle yazılmış bir tür etiketi değildir. Analiz, derleyicinin paketlenmiş standart kütüphanelerini bağımsız bir sanal dosyada kullanır; kodu çalıştırmaz veya bu web sitesinin çalışma alanı bağımlılıklarını içe aktarmaz.

## Matematiksel belgeler {#mathematical-documents}

$E = mc^2$ gibi satır içi matematiksel ifadeler ve blok denklemler KaTeX kullanır:

$$
\sum_{i=1}^{n} i = \frac{n(n+1)}{2}
$$

Bu sitenin istemci girişi `@omnitron-dev/prism/components/research/styles.css` dosyasını içe aktarır, böylece Vite paylaşılan matematik stil sayfasını ve yazı tiplerini diğer yerel varlıklarla birlikte yayımlar. Herhangi bir yazı tipi CDN'i gerekmez.

Bir bildiri için `pdf.paperSections` ayarını istediğiniz belge kimliklerine veya kaynak yollarına ayarlayın, ardından şunu çalıştırın:

```bash
lumen pdf --outDir papers
```

Komut, çevrimdışı Typst derleyicisini kullanarak seçilen her herkese açık belge için bir PDF yazar. Çıktı dizini zorunludur; boş bir herkese açık seçim veya bilinmeyen bir `pdf.paperSections` girdisi derlemeden önce başarısız olur. Belge kimlikleri o dizin içindeki PDF dosya adlarını belirler; mutlak yollar ve dizin geçişi reddedilir. Desteklenmeyen matematiksel komutlar açıkça başarısız olur. HTML `katexMacros` tanımları PDF makrolarını tanımlamaz; diyagram blokları PDF çıktısında kaynaklarını korur.

Herkese açık belge kimliklerinin, rotalarının ve matematiksel nesne kimliklerinin TypeScript birleşim türlerini dışa aktarmak için `lumen types --outDir generated` komutunu kullanın. Kasıtlı olarak boş bırakılmış bir derlem `never` birleşimleri üretir. Her iki dışa aktarma komutu da ayrıştırma hatalarını reddeder ve önceki üretimin tamamını Lumen'in doğrulanmış yayıncısı aracılığıyla değiştirir. Başarısız bir derleme önceki çıktıyı korur. Her dışa aktarma için statik sitenin çıktısından ve onun üst veya alt dizinlerinden ayrı, özel bir dizin kullanın.

Yapılandırılan kaynak dizin (varsayılan olarak `docs`) mevcut olmalıdır. Yalnızca `pagesDir` içinde içeriğe sahip bir site de dahil olmak üzere boş olabilir; açıkça yapılandırılmış bir sayfalar dizini de mevcut olmalıdır. Eksik bir dizin boş bir derlem değil, bir hatadır.

## İzole edilmiş bir örnek çalıştırın {#run-an-isolated-example}

Bu JavaScript kod parçacığı, yetkisiz (capability-free) bir QuickJS çalışma zamanına sahip
özel bir tarayıcı çalışanı (worker) içinde çalışır. Ağ, DOM, dosya sistemi veya ana makine kimlik bilgilerine erişimi yoktur. Kod parçacığını düzenlemek yalnızca bu yerel örneği değiştirir; bir Omnitron hizmetini çağırmaz.

<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />

Yukarıdaki düzenleyici, bu PDX bileşenindeki sabit `code` değeriyle başlar:

```jsx
<Playground hydrate="visible" code="return [1, 2, 3].map(value => value * 2)" />
```

`[2, 4, 6]` üretmek için ilk ifadeyi çalıştırın. Çarpanı değiştirin ve tekrar çalıştırın. Sayfayı yeniden yükleyerek ifadeyi sıfırlayın. Zaman aşımı veya geçersiz bir ifade sonuç alanında görünür; sonraki bir çalıştırma yeni bir yürütme başlatır.

## Geniş içeriği okuma {#reading-wide-content}

Kod, tablolar, diyagramlar ve API sembol listesi kendi yerel kaydırma davranışlarını korur.
Dahili kaydırma çubukları ince kalır ve yerleşimi değiştirmeden üzerine gelindiğinde veya klavye odağında görünür hale gelir.
Dokunmatik ve yüksek kontrast modları yerel görünürlüğü korur.
Bir kod bloğuna, tabloya veya diyagrama ulaşmak için Tab tuşunu, ardından kaydırmak için ok tuşlarını kullanın; dosya
ağaçları mevcut açılır/kapanır denetimlerini kullanır. Statik HTML, istemci JavaScript'i olmadan kullanılabilir kalır.

Bir Markdown tablosunda tire çizgisi sütun başlıklarını işaretler. Sayısal bir sütunu sağa hizalamak için sonuna iki nokta üst üste, ortalamak için her iki ucuna iki nokta üst üste ekleyin. Bu kılavuz, bu seçimleri HTML ve PDF'te koruyan Lumen işleyici düzeltmesini içerir. Markdown yansıması özgün hizalamayı korur. Tabloyu [paket listesinde](../reference/packages.md) inceleyebilirsiniz.

## Sonucu doğrulayın {#verify-the-result}

Yazarken `lumen check` komutunu çalıştırın, ardından derleyin ve gerçek çıktıyı inceleyin. Bir ayrıştırıcının bir bileşeni kabul etmesi, kayıtlı bileşenin yüklendiğinin kanıtı değildir; bunu üretim önizlemesinde test edin. Klavye odağını, dar görünüm alanlarını ve her iki renk temasını kontrol edin.


## Ayrıca bakınız {#see-also}

- [Mimari ve doğrulama sınırları](./architecture.md)
- [Çalışan vitrin](./showcase.md)
- [Kullanım senaryoları](./use-cases.md)
- [Bu sitenin derlemesi](./this-site.md)
