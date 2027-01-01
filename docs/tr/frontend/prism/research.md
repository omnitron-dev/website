---
sidebar_position: 12
id: "tr/frontend/prism/research"
slug: "/tr/docs/frontend/prism/research"
title: "Araştırma çalışma alanları"
description: "Ortak bir MUI temasıyla bilimsel belgeler, blok düzenleme ve tiplenmiş bilgi grafikleri."
locale: "tr"
canonicalId: "frontend/prism/research"
canonicalSha256: "e96c775f8eab0097"
---

# Araştırma çalışma alanları {#research-workspaces}

Prism, araştırma uygulamaları için bağımsız olarak birleştirilebilir bileşenler sunar:

| Bileşen | İçe Aktarma | Sorumluluk |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Markdown, denklemler, bağımsız Mermaid diyagramları (`embeddedMedia="text"` katı metin-akış şeması izin listesi), dizinlenmiş çok sayfalı makaleler, sayfalı karşılaştırmalar (kontrollü/kontrolsüz değişiklik gezinmesi ve `renderChangeActions` ile) ve kaynakla birebir eşlenmiş alıntıları (`createResearchArticle`, `createResearchQuoteMapper`) işler |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Canlı Netron iş birliği (`ResearchCollaboration`, `createNetronResearchTransport`), kalıcı çevrimdışı taslaklar (`openResearchDraft`, `listResearchDrafts`), revizyon geçmişi, sabitlenmiş tartışmalar ve öneriler ile bilimsel blokları, tabloları ve görsel LaTeX denklemlerini düzenler |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Koşullu çok aşamalı inceleme rotaları tasarlar (`createResearchRoute`, `researchRouteError`), inceleme analitiklerini ve eğilimlerini inceler (`exportReviewOverview`, `researchReviewMetrics`) ve kişisel gelen kutusu bildirimlerini yönetir |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Odağı koruyan gezinme ve sınırlı portlarla varlıkları, tiplenmiş ilişkileri ve iç içe komşulukları inceler |

Her bileşen için ilgili `styles.css` alt yolunu içe aktarın. Bunları uygulamanın Prism teması altında işleyin. Düğmeler, arama alanları, ekleme iletişim kutuları ve blok menüleri MUI kullanır; bu nedenle uygulama bileşeni geçersiz kılmaları ve yerel ayar yapılandırmaları çalışma alanı içinde de geçerli olur.

`parseResearchMarkdown`, bir denklem işleyici yüklemeden satır içi ve blok denklemleri tanır. Açık `{#id}` başlık çapaları, ad alanlı `#fragment` bağlantıları ve Docusaurus tarzı belirtme kutuları (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, dış çiftte fazladan iki nokta üst üste ile iç içe belirtme kutuları, düzleştirmeden önce uygulanan derinlik sınırlarıyla eşleşmeyen açılışların düz metin olarak korunması, kod/matematik/ham HTML içinde bozulmamış çitler ve eksiksiz bir HTML yorumu veya basit eşleştirilmiş `<div>` hemen sonrasında gelen belirtme kutuları; karmaşık HTML blokları boş bir satır gerektirir; varsayılan `'research'` profili başlıkları olduğu gibi işler) bildiren belgeleri işlerken `ResearchDocument` veya `parseResearchMarkdown` bileşenine `sourceProfile="docusaurus"` geçirin. Okuyucu ve düzenleyici, Prism'in bildirilen KaTeX bağımlılığı üzerinden işleme yapar; Markdown belirteçleştiricisi (tokenizer) Prism ile birlikte gelir. Tüketicilerin ikinci bir işleyici sürümünü geçersiz kılması gerekmez. Diyagramlar doğal genişliklerine kadar ortalanır ve dar ekranlarda yatay kaydırmadan önce %75 oranında küçülür; özel işleyiciler `@omnitron-dev/prism/components/doc-layout` üzerinden `diagramMediaStyle(viewBox, fit)` ve `useDiagramFontRevision(fontFamily)` kullanarak aynı boyutlandırmayı paylaşabilir.

## Tek bir görsel sistem {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="tr" />

Renkler `theme.palette` içinden; düzenleyici ve grafik köşe yarıçapları ise `theme.shape.borderRadius` içinden gelir. Bunları global `button` veya `input` CSS'i eklemek yerine [Prism teması](./theme.md) üzerinden geçersiz kılın. Bilimsel bileşenler ayrıca iki miras alınan CSS değişkeni sunar:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

İlki yapısal sınırları kontrol eder. İkincisi ise klavye odağını ve düzenleyicinin ekleme göstergesini kontrol eder. Seçim, düzeni kaydırmadan rengi değiştirir. React Flow düğümleri, denetimler, kenarlar ve aranabilir dizin aynı paleti miras alır. Yerel tuval denetimleri grafiğe kapsamlı kalır.

`className` ve `sx`, örnek bazında bileşime olanak tanır. Grafik ve düzenleyici etiketleri yapılandırılabilir; denetimlerini yerelleştirmek için bir `labels` nesnesi geçirin. Bir grafiğin `renderDetails` yuvası, Prism'i uygulamanın arka ucuna bağlamadan uygulamaya özgü revizyon ve doğrulama bilgileri içerebilir.

## Belge ve bilgi semantiğini ayrı tutun {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="tr" />

`ResearchEditor`, `initialSource` kabul eder. `onChange` geri çağrısı bir `ResearchSnapshot` iletir; kesin güncel kaynağı almak için `getSource()` çağrısı yapın. Zorunlu (imperative) `ResearchEditorHandle.getSnapshot()`, iletilen son işlem dahil olmak üzere aynı durumu okur. Bir ProseMirror filtresi bir belge, blok kaynağı veya bağlantı düzenleme işlemini reddederse, düzenleyici `source_rejected` oluşturur ve kullanıcının girdisini koruyarak düzenleme iletişim kutusunu açık tutar. Farklı bir sürüm yüklerken React anahtarını değiştirin veya mevcut bir taslağı değiştirmeden önce açıkça uzlaştırın. `readOnly`, düzenlemeyi doğrudan contenteditable yüzeyi üzerinde devre dışı bırakır.

Kayıtlı bilimsel widget'lar açık tür/sürüm girdileri kullanır. Bir belge yeni çalıştırılabilir widget'lara yetki veremez. Desteklenmeyen kaynak bloklar korunmaya devam eder ve konağın widget kayıt defterini değiştirmek taslağı atmaz.

`KnowledgeGraph`, kararlı varlık ve ilişki kimliklerine sahip `KnowledgeGraphData` alır. İlişkilerin sıralı giriş/çıkış portları vardır: keyfi ikili kenarlara düzleştirilmezler. Bileşen, projeksiyondan önce referansları doğrular ve görüntülenen komşuluğu `visibleBudget` ile sınırlar. Hariç tutulan ilişkiler açıkça sayılır. Sürükleme, `onLayoutChange` aracılığıyla görsel koordinatları değiştirir; bilgi ilişkisini değiştirmez.

Kenar rolleri birlikte ölçülür ve düğüm sınırlarından da kaçınan örtüşmeyen etiket kutularıyla yerleştirilir. Noktalı kılavuz çizgileri, yer değiştirmiş etiketlerle olan ilişkiyi korur; tekrarlanan roller asla birleştirilmez. `edgeLabelGap` ve `edgeLabelMaxWidth` boşlukları ve satır kaydırmayı yapılandırır. Görünüme sığdırma (fit-to-view), etiket kapsamını da içerir. Bir çizgiye tıklamak ilişkiyi seçer; sürükleme yalnızca koordinatları değiştirmeye devam eder. Grafiği genişletmek, erişilebilir adını görünür grafik başlığından (`labels.title`) alan tam ekran bir iletişim kutusu açar; Escape tuşuna veya Daralt düğmesine basmak klavye odağını satır içi Genişlet düğmesine (`labels.expand` / `labels.collapse`) geri döndürür.

Konak; kalıcılık, izinler, revizyon seçimi ve kanıt denetiminin sahibidir. Görsel bir seçim veya işlenmiş bir denklem bir kanıt sertifikası değildir. Doğrulanmış durumu ve tanılamaları konaktan `renderDetails` ve sıradan Prism bileşenleri aracılığıyla sağlayın.

## Yerinde denklemler {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="tr" />

Satır içi ve blok denklemler belgenin içinde açılır. Bir denkleme tıklayın veya bir ok tuşuyla bitişik bir satır içi denkleme girin. `Ctrl/Command + Shift + M` satır içi bir denklem ekler. `Escape` veya `Enter` belgeye geri döner; `Shift + Enter` MathLive için kullanılabilir kalır. Sınır okları formülün dışına çıkar. Erişilebilir bir metin komşusu olmayan bir blok denklem, çıkışta düzenlenebilir bir paragraf oluşturur. Formül düzenlemeleri, LaTeX kaynak alanından yapılan düzenlemeler dahil olmak üzere belgenin geri al/yinele geçmişine katılır.

```tsx
<ResearchEditor
  initialSource={source}
  onChange={(snapshot) => saveDraft(snapshot.getSource())}
  math={{
    locale: 'en',
    maxLength: 16_384,
    labels: { field: 'Equation', done: 'Return to document' },
    options: { mathVirtualKeyboardPolicy: 'manual' },
  }}
/>
```

`math.labels` konak denetimlerini yerelleştirir; `math.locale` MathLive'ın yerel ayarını seçer. MathLive belge genelinde bir yerel ayar ve sanal klavye kullanır. Tek bir sayfadaki düzenleyiciler uygulamanın yerel ayarını paylaşmalıdır. Konak; makroları, satır içi kısayolları ve tuş atamalarını `math.options` üzerinden yapılandırabilir. Bunlar başlangıçta verilen güvenilir ayarlardır: bunları değiştirmek için girdiyi yeniden bağlayın (remount). İçe aktarılan belge metni asla çalıştırılabilir yapılandırma sağlamaz.

`MathInput` bağımsız olarak da kullanılabilir. Kontrollü `value` ve `onChange` sağlayın; `false` döndürmek düzenlemeyi senkron olarak reddeder. `onExit` odağı konağa geri verir ve `onHistory` geri al/yinele işlemlerini konağın işlem geçmişine devreder. `readOnly`, etiketler ve değer reaktif kalır. Konak, taslak depolama ve çakışma çözümünün sahibidir.

Görsel motor, ilk düzenlemede yüklenen [MathLive](https://mathlive.io/mathfield/guides/integration/) motorudur. Yazı tipleri yerel olarak paketlenir; bileşen CDN varlıkları, ses dosyaları veya bir hesaplama motoru yüklemez. MUI denetimleri ve klavye renkleri Prism temasını miras alır. Bir temizleyici (sanitizer), etkin işaretlemeleri ve harici kaynak referanslarını kaldırırken matematiksel düzeni, düzenlenebilir girdi alıcısını ve yerel SVG simgelerini korur. Görsel yükleme başarısız olursa, LaTeX kaynak alanı kullanılabilir kalır.

Dokunulmamış bir blok, satır sonları dahil olmak üzere kesin kaynağını korur. Düzenlenmiş bir blok Markdown/LaTeX olarak serileştirilir; komşu dokunulmamış bloklar bayt düzeyinde özdeş kalır. Desteklenmeyen matematik meta verileri kaynak koruyucu blok düzenleyicide kalır. Boş bir görsel yuva açıkça `\placeholder{}` olarak saklanır. Sözdizimi hataları kaynaklarıyla birlikte görünür kalır. Girdi ve belge sınırları, kesilmiş bir ifadeyi kaydetmek yerine değişikliği atomik olarak reddeder.

Bu bir gösterim (notasyon) düzenlemesidir. Matematiksel denkliği doğrulamaz, bir kanıtı onaylamaz veya bir sertifika vermez; bu işlemler konağın doğrulama hizmetine aittir. Uzunluk sınırları, keyfi LaTeX veya güvenilir kullanıcı tanımlı makrolar için bir süre sınırı belirlemez.

### Bilgi grafiklerinde gözlem rozetleri {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` ve `KnowledgeRelation`, isteğe bağlı `badges: readonly KnowledgeBadge[]` kabul eder. Her rozetin bir `label` değeri ve isteğe bağlı bir MUI `tone` değeri (`default`, `info`, `success`, `warning`, `error`) vardır. Tuval ve dizin aynı satır kaydıran MUI çiplerini işler; rozet metni dizin aramasına katılır. Gözlemleri güncellemek nesne kimliğini, seçimi ve insidans yapısını korur.

Rozetler konak tarafından sağlanan gözlemlerdir. Prism bir renkten, bir ilişkiden veya başarılı bir düzenden kanıt geçerliliği ya da bağımlılık güncelliği çıkarımında bulunmaz. Bağımsız boyutları ayrı tutun; örneğin `Judgment verified` ve `Review dependencies` boyutlarını ayırın ve inceleyicide kesin gözlem kimliğini koruyun.

İç içe komşuluklarda (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) gezinirken odak ve tekrarlanan port sınırlarının grafik geçişleri boyunca öngörülebilir kalması için `@omnitron-dev/prism/components/knowledge-graph` alt yolundan `useKnowledgeNavigation` kullanın. Aynı alt yol, React dışında sınırlı görünümleri doğrulamak ve projekte etmek için `validateKnowledgeGraph`, `projectKnowledgeGraph`, `incidenceGraph` ve `defaultKnowledgeGraphLabels` grafik modeli yardımcılarını dışa aktarır.

## Ortak düzenleme, taslaklar ve inceleme iş akışları {#collaborative-editing-and-reviews}

[`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) ile birlikte kullanıldığında
`@omnitron-dev/prism/components/research-editor`, uçtan uca ortak düzenleme ve
yayın inceleme yapı taşları sunar:

- **Canlı iş birliği ve çevrimdışı taslaklar:** `CollaborativeResearchEditor`,
  `ResearchEditor` bileşenini `ResearchCollaboration` ve
  `createNetronResearchTransport` ile sarmalayarak aralık düzenlemelerini, eş
  seçimlerini (`ResearchPeerSelection`), revizyon geçmişini
  (`ResearchHistoryTransport`) ve bölge düzeyinde çakışma çözümlemesini
  (`ResearchMergePlan`) gerçek zamanlı olarak aktarırken; `openResearchDraft` ve
  `listResearchDrafts` üzerinden kalıcı çevrimdışı taslakları saklar (eşzamanlı
  veya iptal edilmiş oturumlarda `ResearchDraftConflictError` ya da
  `ResearchDraftRevokedError` fırlatır).
- **Büyük makaleler, diyagramlar, karşılaştırmalar ve görsel matematik:**
  `createResearchArticle` / `createResearchArticleAsync` büyük bilimsel
  makaleleri kaynak konumlu sayfalara indeksler (`ResearchArticle`,
  `ResearchComparison` — `initialChangeIndex`, kontrollü `changeIndex` /
  `onChangeIndexChange(index, change)` ve `renderChangeActions(change, index)`
  desteği sunar — `embeddedMedia?: 'inline' | 'text'` özelliğine sahip bağımsız
  `ResearchDiagram`, Mermaid dışındaki motorları kaynak blokları olarak
  korurken Mermaid'i yüklemeden önce katı biçimde yalnızca metin tabanlı akış
  diyagramlarına olanak tanır; ayrıca `createResearchQuoteMapper`,
  `researchArticleLimits`, `researchLimits` sağlanır; `createResearchArticleAsync`
  çağrısına bir `signal` verildiğinde, ilk senkron ayrıştırmadan önce bir
  mikro görev (microtask) bekleyerek aynı turda geçersiz kılınan düzenlemelerin
  gereksiz iş yapmasını önler ve iptal durumunda zamanlayıcısını hemen
  temizler); `ResearchEditor` ise makale sayfaları arasında düzenleme yapmayı,
  TipTap içinde tabloları yeniden yapılandırmayı ve yeniden indeksleme
  sırasında denklem taslaklarını korumayı destekler.
- **Tartışmalar, öneriler ve iş akışları (yapılandırma/aktarım tipleri):**
  `CollaborativeResearchEditor` bileşenine prop olarak aktarılan yalnızca tip
  dışa aktarımları olan `ResearchDiscussions`, `ResearchSuggestions`,
  `ResearchWorkflow` ve `ResearchNotifications` TypeScript arayüzleri; sabitlenmiş
  pasaj konu dizilerini, `@`-bahsetmelerini, önerilen değişiklikleri ve çok
  aşamalı onay durumlarını Titan-Lumen RPC aktarımlarına bağlar.
- **İnceleme rotaları, analitik ve gelen kutusu:** `ResearchRouteBuilder`,
  koşullu iç içe onay rotalarını ve inceleyici aşamalarını düzenler
  (`createResearchRoute`, `researchRouteError`); `ResearchReviewDashboard` ve
  `ResearchReviewInsights` canlı inceleme pencerelerini filtreler (ziyaret
  başına eşzamanlı sayfa yüklemelerini en fazla 2 ile sınırlar ve ardıl
  yenilemeleri birleştirir), eğilim çubuklarından eşleşen belgelere gider ve
  yetkilendirilmiş CSV/JSON raporlarını dışa aktarır (`exportReviewOverview`,
  `researchReviewMetrics`); `ResearchNotificationCenter` ve `ResearchInbox` ise
  kişisel gelen kutusu öğelerini görüntüler ve okundu bilgilerini Netron
  üzerinden senkronize eder.

```tsx
import {
  createResearchArticle,
  createResearchQuoteMapper,
  type ResearchChange,
  type ResearchRevision,
} from '@omnitron-dev/prism/components/research';
import {
  openResearchDraft,
  ResearchDraftConflictError,
  createResearchRoute,
  type ResearchDraftScope,
  type ResearchRouteDesigner,
} from '@omnitron-dev/prism/components/research-editor';
import { validateKnowledgeGraph, type KnowledgeGraphData } from '@omnitron-dev/prism/components/knowledge-graph';

export function inspectManuscript(
  base: ResearchRevision,
  next: ResearchRevision,
  changes: readonly ResearchChange[],
  designer: ResearchRouteDesigner,
  graph: KnowledgeGraphData,
) {
  const article = createResearchArticle(next.source, { documentId: 'paper-1' });
  const quoteMapper = createResearchQuoteMapper(base, next, changes);
  const route = createResearchRoute(designer);
  validateKnowledgeGraph(graph); // throws on invalid entities or relation references
  return { pages: article.pages.length, quoteMapper, route };
}

export async function loadOfflineDraft(scope: ResearchDraftScope) {
  try {
    return await openResearchDraft(scope);
  } catch (err) {
    if (err instanceof ResearchDraftConflictError) return null;
    throw err;
  }
}
```
