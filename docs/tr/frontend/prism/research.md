---
sidebar_position: 12
id: "tr/frontend/prism/research"
slug: "/tr/docs/frontend/prism/research"
title: "Araştırma çalışma alanları"
description: "Ortak bir MUI temasıyla bilimsel belgeler, blok düzenleme ve tipli bilgi grafları."
locale: "tr"
canonicalId: "frontend/prism/research"
canonicalSha256: "c8ee27a7ccd5e363"
---

# Araştırma çalışma alanları {#research-workspaces}

Prism, araştırma uygulamaları için bağımsız olarak birleştirilebilen bileşenler sunar:

| Bileşen | İçe aktarma | Sorumluluk |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Markdown, denklem, diyagram, indekslenmiş çok sayfalı makale, sayfalı karşılaştırma ve birebir kaynak eşlemeli alıntıları (`createResearchArticle`, `createResearchQuoteMapper`) oluşturur |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Canlı Netron iş birliği (`ResearchCollaboration`, `createNetronResearchTransport`), kalıcı çevrimdışı taslaklar (`openResearchDraft`, `listResearchDrafts`), revizyon geçmişi, konuma sabitlenmiş tartışmalar ve önerilerle bilimsel blokları, tabloları ve görsel LaTeX denklemlerini düzenler |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Koşullu çok aşamalı inceleme rotaları tasarlar (`createResearchRoute`, `researchRouteError`), inceleme analitiklerini ve eğilimlerini inceler (`exportReviewOverview`, `researchReviewMetrics`) ve kişisel gelen kutusu bildirimlerini yönetir |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Odağı koruyan gezinme ve sınırlandırılmış portlarla varlıkları, tipli ilişkileri ve iç içe komşulukları inceler |

Her bileşen için ilgili `styles.css` alt yolunu içe aktarın. Bunları uygulamanın Prism teması altında oluşturun. Düğmeler, arama alanları, ekleme iletişim kutuları ve blok menüleri MUI kullanır; bu nedenle uygulama bileşeni geçersiz kılmaları ve yerel ayarlar çalışma alanı içinde de geçerli olur.

`parseResearchMarkdown`, bir denklem oluşturucu yüklemeden satır içi ve blok denklemleri tanır. Açık `{#id}` başlık çapaları ve ad alanlı `#fragment` bağlantıları bildiren belgeleri oluştururken `ResearchDocument` veya `parseResearchMarkdown` bileşenine `sourceProfile="docusaurus"` geçirin (varsayılan `'research'` profili başlıkları olduğu gibi ele alır). Okuyucu ve düzenleyici, Prism'in bildirilen KaTeX bağımlılığı üzerinden oluşturma yapar; Markdown belirteçleştiricisi Prism ile birlikte gelir. Tüketicilerin ikinci bir oluşturucu sürümünü geçersiz kılması gerekmez. Diyagramlar doğal genişliklerine kadar ortalanır ve dar ekranlarda yatay kaydırmadan önce %75 oranında küçülür; özel oluşturucular `@omnitron-dev/prism/components/doc-layout` altındaki `diagramMediaStyle(viewBox, fit)` ve `useDiagramFontRevision(fontFamily)` aracılığıyla aynı boyutlandırmayı paylaşabilir.

## Tek bir görsel sistem {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="tr" />

Renkler `theme.palette` içinden, düzenleyici ve graf köşe yarıçapları ise `theme.shape.borderRadius` içinden gelir. Bunları global `button` veya `input` CSS'i eklemek yerine [Prism teması](./theme.md) üzerinden geçersiz kılın. Bilimsel bileşenler ayrıca devralınan iki CSS değişkeni sunar:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

İlki yapısal sınırları kontrol eder. İkincisi klavye odağını ve düzenleyicinin ekleme göstergesini kontrol eder. Seçim, yerleşimi kaydırmadan rengi değiştirir. React Flow düğümleri, kontrolleri, kenarları ve aranabilir indeks aynı paleti devralır. Yerel tuval kontrolleri grafa kapsamlı kalır.

`className` ve `sx`, örnek bazında bileşime olanak tanır. Graf ve düzenleyici etiketleri yapılandırılabilir; kontrollerini yerelleştirmek için bir `labels` nesnesi geçirin. Bir grafın `renderDetails` yuvası, Prism'i ilgili uygulamanın arka ucuna bağlamadan uygulamaya özgü revizyon ve doğrulama bilgileri içerebilir.

## Belge ve bilgi anlambilimini ayrı tutun {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="tr" />

`ResearchEditor`, `initialSource` kabul eder. `onChange` geri çağrısı bir `ResearchSnapshot` iletir; tam geçerli kaynağı almak için `getSource()` çağrısı yapın. Zorunlu (imperative) `ResearchEditorHandle.getSnapshot()`, son iletilen işlem dahil olmak üzere aynı durumu okur. Farklı bir sürüm yüklerken React anahtarını (key) değiştirin veya değiştirmeden önce mevcut bir taslağı açıkça uzlaştırın. `readOnly`, düzenlemeyi doğrudan contenteditable yüzeyinin kendisinde devre dışı bırakır.

Kayıtlı bilimsel bileşenler (widget'lar) açık tür/sürüm girdileri kullanır. Bir belge yeni yürütülebilir bileşenlere yetki veremez. Desteklenmeyen kaynak bloklar korunmaya devam eder ve konağın bileşen kayıt defterini değiştirmek taslağı silmez.

`KnowledgeGraph`, kararlı varlık ve ilişki kimliklerine sahip `KnowledgeGraphData` alır. İlişkilerin sıralı girdi/çıktı portları vardır: keyfi ikili kenarlara düzleştirilmezler. Bileşen, projeksiyon öncesinde referansları doğrular ve görüntülenen komşuluğu `visibleBudget` ile sınırlar. Hariç tutulan ilişkiler açıkça sayılır. Sürükleme, `onLayoutChange` aracılığıyla görsel koordinatları değiştirir; bilgi ilişkisini değiştirmez.

Kenar rolleri birlikte ölçülür ve düğüm sınırlarından da kaçınan, çakışmayan etiket kutularıyla yerleştirilir. Noktalı kılavuz çizgiler yer değiştirmiş etiketlerle ilişkiyi korur; tekrarlanan roller hiçbir zaman birleştirilmez. `edgeLabelGap` ve `edgeLabelMaxWidth`, boşluk bırakma ve satır kaydırmayı yapılandırır. Görünüme sığdırma etiket kapsamını içerir. Bir çizgiye tıklamak ilişkiyi seçer; sürükleme yalnızca koordinatları değiştirmeye devam eder. Grafı genişletmek, erişilebilir adı görünür graf başlığından (`labels.title`) gelen tam ekran bir iletişim kutusu açar; Escape tuşuna basmak veya Daralt'a tıklamak klavye odağını satır içi Genişlet düğmesine (`labels.expand` / `labels.collapse`) geri yükler.

Kalıcılık, izinler, revizyon seçimi ve kanıt denetimi konağa (host) aittir. Görsel bir seçim veya oluşturulmuş bir denklem bir kanıt sertifikası değildir. Doğrulanmış durumu ve tanılamaları konaktan `renderDetails` ve standart Prism bileşenleri aracılığıyla sağlayın.

## Yerinde denklemler {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="tr" />

Satır içi ve blok (display) denklemler belgenin içinde açılır. Bir denkleme tıklayın veya bir ok tuşuyla bitişik satır içi denkleme girin. `Ctrl/Command + Shift + M` satır içi bir denklem ekler. `Escape` veya `Enter` belgeye geri döner; `Shift + Enter` MathLive için kullanılabilir durumda kalır. Sınır okları formülden dışarı gezinir. Erişilebilir metin komşusu olmayan bir blok denklem, çıkışta düzenlenebilir bir paragraf oluşturur. LaTeX kaynak alanından yapılan düzenlemeler dahil olmak üzere formül düzenlemeleri belgenin geri alma/yineleme geçmişine katılır.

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

`math.labels` konak kontrollerini yerelleştirir; `math.locale` MathLive'ın yerel ayarını seçer. MathLive belge genelinde bir yerel ayar ve sanal klavye kullanır. Tek bir sayfadaki düzenleyiciler uygulamanın yerel ayarını paylaşmalıdır. Konak; makroları, satır içi kısayolları ve tuş atamalarını `math.options` üzerinden yapılandırabilir. Bunlar başlangıç niteliğinde, güvenilir ayarlardır: bunları değiştirmek için girişi yeniden bağlayın (remount). İçe aktarılan belge metni hiçbir zaman yürütülebilir yapılandırma sağlamaz.

`MathInput` bağımsız olarak da kullanılabilir. Kontrollü `value` ve `onChange` sağlayın; `false` döndürmek düzenlemeyi eşzamanlı olarak reddeder. `onExit` odağı konağa geri verir ve `onHistory` geri alma/yineleme işlemlerini konağın işlem geçmişine devreder. `readOnly`, etiketler ve değer reaktif kalır. Taslak depolama ve çakışma çözümü konağa aittir.

Görsel motor, ilk düzenlemede yüklenen [MathLive](https://mathlive.io/mathfield/guides/integration/) motorudur. Yazı tipleri yerel olarak paketlenir; bileşen CDN varlıkları, ses dosyaları veya bir hesaplama motoru yüklemez. MUI kontrolleri ve klavye renkleri Prism temasını devralır. Bir temizleyici (sanitizer), etkin işaretlemeyi ve harici kaynak referanslarını kaldırırken matematiksel düzeni, düzenlenebilir giriş alıcısını ve yerel SVG simgelerini korur. Görsel yükleme başarısız olursa LaTeX kaynak alanı kullanılabilir kalır.

Dokunulmamış bir blok, satır sonları dahil olmak üzere tam kaynağını korur. Düzenlenen bir blok Markdown/LaTeX olarak serileştirilir; komşu dokunulmamış bloklar bayt düzeyinde birebir aynı kalır. Desteklenmeyen matematik üst verileri kaynağı koruyan blok düzenleyicide kalır. Boş bir görsel yuva açıkça `\placeholder{}` olarak saklanır. Sözdizimi hataları kaynaklarıyla birlikte görünür kalır. Giriş ve belge sınırları, kırpılmış bir ifadeyi kaydetmek yerine değişikliği atomik olarak reddeder.

Bu bir gösterim (notasyon) düzenlemesidir. Matematiksel eşdeğerlik kurmaz, bir kanıtı doğrulamaz veya bir sertifika vermez; bu işlemler konağın doğrulama hizmetine aittir. Uzunluk sınırları, keyfi LaTeX veya güvenilir kullanıcı tanımlı makrolar için bir süre sınırı oluşturmaz.

### Bilgi graflarında gözlem rozetleri {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` ve `KnowledgeRelation`, isteğe bağlı `badges: readonly KnowledgeBadge[]` kabul eder.
Her rozetin bir `label` değeri ve isteğe bağlı bir MUI `tone` değeri (`default`, `info`, `success`, `warning`, `error`) bulunur.
Tuval ve indeks aynı satır kaydıran MUI çiplerini oluşturur; rozet metni indeks aramasına katılır.
Gözlemleri güncellemek nesne kimliğini, seçimi ve bitişiklik (incidence) yapısını korur.

Rozetler konak tarafından sağlanan gözlemlerdir. Prism; bir renkten, bir ilişkiden veya başarılı bir yerleşimden kanıt geçerliliği ya da bağımlılık güncelliği çıkarmaz. Örneğin `Judgment verified` ve `Review dependencies` gibi bağımsız boyutları ayrı tutun ve tam gözlem kimliğini denetçide koruyun.

İç içe komşuluklarda (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) gezinirken odak ve tekrarlanan port sınırlarının graf geçişleri boyunca öngörülebilir kalması için `@omnitron-dev/prism/components/knowledge-graph` altındaki `useKnowledgeNavigation` kancasını kullanın. Aynı alt yol, React dışında sınırlı görünümleri doğrulamak ve yansıtmak için `validateKnowledgeGraph`, `projectKnowledgeGraph`, `incidenceGraph` ve `defaultKnowledgeGraphLabels` graf modeli yardımcılarını da dışa aktarır.

## İş birlikli düzenleme, taslaklar ve inceleme iş akışları {#collaborative-editing-and-reviews}

[`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) ile eşleştirildiğinde `@omnitron-dev/prism/components/research-editor` uçtan uca iş birlikli düzenleme ve yayın inceleme yapı taşları sunar:

- **Canlı iş birliği ve çevrimdışı taslaklar:** `CollaborativeResearchEditor`, `ResearchEditor` bileşenini `ResearchCollaboration` ve `createNetronResearchTransport` ile sarmalayarak aralık düzenlemelerini, eş seçimlerini (`ResearchPeerSelection`), revizyon geçmişini (`ResearchHistoryTransport`) ve bölge düzeyinde çakışma çözümünü (`ResearchMergePlan`) akış halinde iletir; aynı zamanda `openResearchDraft` ve `listResearchDrafts` aracılığıyla kalıcı çevrimdışı taslakları saklar (eşzamanlı veya iptal edilmiş oturumlarda `ResearchDraftConflictError` veya `ResearchDraftRevokedError` fırlatır).
- **Büyük makaleler, tablolar ve görsel matematik:** `createResearchArticle` / `createResearchArticleAsync`, büyük bilimsel el yazmalarını kaynak konumlu sayfalara indeksler (`ResearchArticle`, `ResearchComparison`, `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`); `ResearchEditor` ise makale sayfaları genelinde düzenlemeyi, TipTap'te tabloları yeniden yapılandırmayı ve yeniden indeksleme boyunca denklem taslaklarını korumayı destekler.
- **Tartışmalar, öneriler ve iş akışları:** `ResearchDiscussions`, `ResearchSuggestions`, `ResearchWorkflow` ve `ResearchNotifications`; konuma sabitlenmiş pasaj dizilerini, `@`-bahsetmelerini, önerilen değişiklikleri ve çok aşamalı onay durumlarını Titan-Lumen RPC aktarımlarına bağlar.
- **İnceleme rotaları, analitikler ve gelen kutusu:** `ResearchRouteBuilder`, koşullu iç içe onay rotalarını ve inceleyici aşamalarını düzenler (`createResearchRoute`, `researchRouteError`); `ResearchReviewDashboard` ve `ResearchReviewInsights`, canlı inceleme pencerelerini filtreler, eğilim çubuklarından eşleşen belgelere gider ve yetkili CSV/JSON raporlarını dışa aktarır (`exportReviewOverview`, `researchReviewMetrics`); `ResearchNotificationCenter` ve `ResearchInbox`, kişisel gelen kutusu öğelerini görüntüler ve okundu bilgilerini Netron üzerinden senkronize eder.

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
