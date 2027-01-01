---
sidebar_position: 12
id: "tr/frontend/prism/research"
slug: "/tr/docs/frontend/prism/research"
title: "Araştırma çalışma alanları"
description: "Ortak bir MUI temasıyla bilimsel belgeler, blok düzenleme ve tipli bilgi grafları."
locale: "tr"
canonicalId: "frontend/prism/research"
canonicalSha256: "b50b74936782df5c"
---

# Araştırma çalışma alanları {#research-workspaces}

Prism, araştırma uygulamaları için bağımsız olarak birleştirilebilen bileşenler sunar:

| Bileşen | İçe aktarma | Sorumluluk |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Markdown, denklemler, tek başına Mermaid diyagramları (`embeddedMedia="text"` katı metin-akış diyagramı izin listesi), dizinlenmiş çok sayfalı makaleler, sayfalandırılmış karşılaştırmalar (kontrollü/kontrolsüz değişiklik gezinmesi ve `renderChangeActions` ile) ve tam kaynak eşlemeli alıntılar (`createResearchArticle`, `createResearchQuoteMapper`) oluşturur |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Bilimsel blokları, tabloları ve görsel LaTeX denklemlerini canlı Netron iş birliği (`ResearchCollaboration`, `createNetronResearchTransport`), kalıcı çevrimdışı taslaklar (`openResearchDraft`, `listResearchDrafts`), revizyon geçmişi, sabitlenmiş tartışmalar ve önerilerle düzenler |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Koşullu çok aşamalı inceleme rotaları tasarlar (`createResearchRoute`, `researchRouteError`), inceleme analitiğini ve eğilimlerini inceler (`exportReviewOverview`, `researchReviewMetrics`) ve kişisel gelen kutusu bildirimlerini yönetir |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Varlıkları, tipli ilişkileri ve iç içe komşulukları odağı koruyan gezinme ve sınırlı portlarla inceler |

Her bileşen için ilgili `styles.css` alt yolunu içe aktarın. Bunları uygulamanın Prism teması altında işleyin. Düğmeler, arama alanları, ekleme iletişim kutuları ve blok menüleri MUI kullanır; bu nedenle uygulama bileşen geçersiz kılmaları ve yerel ayarlar çalışma alanı içinde de geçerli olur.

`parseResearchMarkdown`, bir denklem işleyici yüklemeden satır içi ve blok denklemleri tanır. Açık `{#id}` başlık çapaları, ad alanlı `#fragment` bağlantıları ve Docusaurus tarzı bilgi kutuları (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, dış çiftte fazladan iki nokta üst üste ile iç içe bilgi kutuları, düzleştirme öncesinde derinlik sınırları uygulanan eşleşmemiş düz açıcılar, kod/matematik/ham HTML içinde bozulmamış çitler ve eksiksiz bir HTML yorumundan veya basit eşli `<div>` etiketinden hemen sonra gelen bilgi kutuları; karmaşık HTML blokları boş satır gerektirir; varsayılan `'research'` profili başlıkları olduğu gibi işler) bildiren belgeleri işlerken `ResearchDocument` veya `parseResearchMarkdown` öğesine `sourceProfile="docusaurus"` geçirin. Okuyucu ve düzenleyici, Prism'in bildirilen KaTeX bağımlılığı aracılığıyla işleme yapar; Markdown belirteçleştiricisi (tokenizer) Prism ile birlikte gelir. Tüketicilerin ikinci bir işleyici sürümünü geçersiz kılması gerekmez. Diyagramlar doğal genişliklerine kadar ortalanır ve yatay kaydırmadan önce dar ekranlarda %75 oranında küçülür; özel işleyiciler `@omnitron-dev/prism/components/doc-layout` içindeki `diagramMediaStyle(viewBox, fit)` ve `useDiagramFontRevision(fontFamily)` aracılığıyla aynı boyutlandırmayı paylaşabilir.

## Tek görsel sistem {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="tr" />

Renkler `theme.palette` içinden; düzenleyici ve graf köşe yarıçapları ise `theme.shape.borderRadius` içinden gelir. Genel `button` veya `input` CSS'i eklemek yerine bunları [Prism teması](./theme.md) üzerinden geçersiz kılın. Bilimsel bileşenler ayrıca devralınan iki CSS değişkeni de sunar:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

İlki yapısal sınırları kontrol eder. İkincisi klavye odağını ve düzenleyicinin ekleme göstergesini kontrol eder. Seçim, yerleşimi kaydırmadan rengi değiştirir. React Flow düğümleri, kontrolleri, kenarları ve aranabilir dizin aynı paleti devralır. Yerel tuval kontrolleri grafa kapsamlı kalır.

`className` ve `sx`, örnek bazında bileşime olanak tanır. Graf ve düzenleyici etiketleri yapılandırılabilir; kontrollerini yerelleştirmek için bir `labels` nesnesi geçirin. Bir grafın `renderDetails` yuvası, Prism'i ilgili uygulamanın arka ucuna bağımlı hale getirmeden uygulamaya özgü revizyon ve doğrulama bilgileri içerebilir.

## Belge ve bilgi anlambilimini ayrı tutun {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="tr" />

`ResearchEditor`, `initialSource` değerini kabul eder. `onChange` geri çağrısı bir `ResearchSnapshot` iletir; tam geçerli kaynağı almak için `getSource()` çağrısı yapın. Zorunlu (imperative) `ResearchEditorHandle.getSnapshot()`, son iletilen işlem dahil olmak üzere aynı durumu okur. Bir ProseMirror filtresi bir belge, blok kaynağı veya bağlantı düzenleme işlemini reddederse düzenleyici `source_rejected` hatası yükseltir ve kullanıcının girdisini koruyarak düzenleme iletişim kutusunu açık tutar. Farklı bir sürüm yüklerken React anahtarını değiştirin veya değiştirmeden önce mevcut bir taslağı açıkça uzlaştırın. `readOnly`, düzenlemeyi doğrudan contenteditable yüzey üzerinde devre dışı bırakır.

Kayıtlı bilimsel widget'lar açık tip/sürüm girdileri kullanır. Bir belge yeni yürütülebilir widget'lara yetki veremez. Desteklenmeyen kaynak blokları korunur ve ana uygulamanın widget kayıt defterini değiştirmek taslağı atmaz.

`KnowledgeGraph`, kararlı varlık ve ilişki kimliklerine sahip `KnowledgeGraphData` alır. İlişkiler sıralı giriş/çıkış portlarına sahiptir: keyfi ikili kenarlara düzleştirilmezler. Bileşen, projeksiyondan önce referansları doğrular ve görüntülenen komşuluğu `visibleBudget` ile sınırlar. Atlanan ilişkiler açıkça sayılır. Sürükleme, `onLayoutChange` aracılığıyla görsel koordinatları değiştirir; bilgi ilişkisini değiştirmez.

Kenar rolleri, düğüm sınırlarından da kaçınan çakışmayan etiket kutularıyla birlikte ölçülür ve yerleştirilir. Noktalı kılavuz çizgileri, yer değiştiren etiketlerle ilişkiyi korur; yinelenen roller asla birleştirilmez. `edgeLabelGap` ve `edgeLabelMaxWidth` boşlukları ve satır kaydırmayı yapılandırır. Görünüme sığdır (fit-to-view) özelliği etiket kapsamını da içerir. Bir çizgiye tıklamak ilişkiyi seçer; sürükleme yalnızca koordinatları değiştirmeye devam eder. Grafı genişletmek, erişilebilir adı görünür graf başlığından (`labels.title`) gelen tam ekran bir iletişim kutusu açar; Escape'e basmak veya Daralt'a tıklamak klavye odağını satır içi Genişlet düğmesine (`labels.expand` / `labels.collapse`) geri döndürür.

Kalıcılık, izinler, revizyon seçimi ve kanıt denetimi ana uygulamaya aittir. Görsel bir seçim veya işlenmiş bir denklem bir kanıt sertifikası değildir. Doğrulanmış durumu ve tanılamaları ana uygulamadan `renderDetails` ve sıradan Prism bileşenleri aracılığıyla sağlayın.

## Yerinde denklemler {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="tr" />

Satır içi ve blok denklemler belgenin içinde açılır. Bir denkleme tıklayın veya bitişik bir satır içi denkleme bir ok tuşuyla girin. `Ctrl/Command + Shift + M` satır içi denklem ekler. `Escape` veya `Enter` belgeye geri döner; `Shift + Enter` MathLive için kullanılabilir kalır. Sınır okları formülün dışına çıkar. Ulaşılabilir metin komşusu olmayan bir blok denklem, çıkışta düzenlenebilir bir paragraf oluşturur. LaTeX kaynak alanından yapılan düzenlemeler dahil olmak üzere formül düzenlemeleri belgenin geri al/yinele geçmişine katılır.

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

`math.labels` ana uygulama kontrollerini yerelleştirir; `math.locale` MathLive'ın yerel ayarını seçer. MathLive, belge genelinde bir yerel ayar ve sanal klavye kullanır. Aynı sayfadaki düzenleyiciler uygulamanın yerel ayarını paylaşmalıdır. Ana uygulama `math.options` aracılığıyla makroları, satır içi kısayolları ve tuş bağlamalarını yapılandırabilir. Bunlar başlangıçtaki güvenilir ayarlardır: değiştirmek için girişi yeniden bağlayın (remount). İçe aktarılan belge metni asla yürütülebilir yapılandırma sağlamaz.

`MathInput` bağımsız olarak da kullanılabilir. Kontrollü `value` ve `onChange` sağlayın; `false` döndürmek düzenlemeyi eşzamanlı olarak reddeder. `onExit` odağı ana uygulamaya geri verir ve `onHistory` geri al/yinele işlemlerini onun işlem geçmişine devreder. `readOnly`, etiketler ve değer reaktif kalır. Taslak depolama ve çakışma çözümü ana uygulamaya aittir.

Görsel motor, ilk düzenlemede yüklenen [MathLive](https://mathlive.io/mathfield/guides/integration/) motorudur. Yazı tipleri yerel olarak paketlenir; bileşen CDN varlıkları, ses dosyaları veya bir hesaplama motoru yüklemez. MUI kontrolleri ve klavye renkleri Prism temasını devralır. Bir temizleyici (sanitizer), etkin işaretlemeyi ve harici kaynak referanslarını kaldırırken matematiksel yerleşimi, düzenlenebilir giriş havuzunu ve yerel SVG simgelerini korur. Görsel yükleme başarısız olursa LaTeX kaynak alanı kullanılabilir kalır.

Dokunulmamış bir blok, satır sonları dahil tam kaynağını korur. Düzenlenen bir blok Markdown/LaTeX olarak serileştirilir; komşu dokunulmamış bloklar bayt düzeyinde özdeş kalır. Desteklenmeyen matematik meta verileri, kaynağı koruyan blok düzenleyicide kalır. Boş bir görsel yuva açıkça `\placeholder{}` olarak saklanır. Sözdizimi hataları kaynaklarıyla birlikte görünür kalır. Giriş ve belge sınırları, kesilmiş bir ifadeyi kaydetmek yerine bir değişikliği atomik olarak reddeder.

Bu bir gösterim düzenlemesidir. Matematiksel eşdeğerlik kurmaz, bir kanıtı doğrulamaz veya sertifika vermez; bu işlemler ana uygulamanın doğrulama hizmetine aittir. Uzunluk sınırları, keyfi LaTeX veya güvenilir kullanıcı tanımlı makrolar için bir zaman sınırı oluşturmaz.

### Bilgi graflarında gözlem rozetleri {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` ve `KnowledgeRelation` isteğe bağlı `badges: readonly KnowledgeBadge[]` kabul eder. Her rozetin bir `label` değeri ve isteğe bağlı bir MUI `tone` (`default`, `info`, `success`, `warning`, `error`) değeri vardır. Tuval ve dizin, aynı satır kaydıran MUI çiplerini işler; rozet metni dizin aramasına katılır. Gözlemleri güncellemek nesne kimliğini, seçimi ve insidans yapısını korur.

Rozetler ana uygulama tarafından sağlanan gözlemlerdir. Prism bir renkten, bir ilişkiden veya başarılı bir yerleşimden kanıt geçerliliği ya da bağımlılık güncelliği çıkarmaz. Örneğin `Judgment verified` ve `Review dependencies` gibi bağımsız boyutları ayrı tutun ve denetçide tam gözlem kimliğini koruyun.

Graf geçişleri boyunca odağın ve yinelenen port sınırlarının öngörülebilir kalması için iç içe komşuluklarda (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) gezinirken `@omnitron-dev/prism/components/knowledge-graph` içindeki `useKnowledgeNavigation` kancasını kullanın. Aynı alt yol, React dışında sınırlı görünümleri doğrulamak ve projekte etmek için `validateKnowledgeGraph`, `projectKnowledgeGraph`, `incidenceGraph` ve `defaultKnowledgeGraphLabels` graf modeli yardımcı programlarını dışa aktarır.

## Ortak düzenleme, taslaklar ve inceleme iş akışları {#collaborative-editing-and-reviews}

[`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) ile eşleştirildiğinde
`@omnitron-dev/prism/components/research-editor` uçtan uca ortak düzenleme ve
yayın inceleme yapı taşları sunar:

- **Canlı işbirliği ve çevrimdışı taslaklar:** `CollaborativeResearchEditor`,
  `ResearchEditor` bileşenini `ResearchCollaboration` ve
  `createNetronResearchTransport` ile sarmalayarak aralık düzenlemelerini, eş
  seçimleri (`ResearchPeerSelection`), revizyon geçmişini
  (`ResearchHistoryTransport`) ve bölge düzeyinde çakışma çözümlemeyi
  (`ResearchMergePlan`) akışa aktarırken `openResearchDraft` ve
  `listResearchDrafts` aracılığıyla kalıcı çevrimdışı taslakları saklar
  (eşzamanlı veya iptal edilmiş oturumlarda `ResearchDraftConflictError` ya da
  `ResearchDraftRevokedError` fırlatır).
- **Büyük makaleler, diyagramlar, karşılaştırmalar ve görsel matematik:**
  `createResearchArticle` / `createResearchArticleAsync`, büyük bilimsel
  makaleleri kaynak konumlu sayfalara dizinler (`ResearchArticle`,
  `initialChangeIndex`, kontrollü `changeIndex` /
  `onChangeIndexChange(index, change)` ve `renderChangeActions(change, index)`
  destekli `ResearchComparison` — Mermaid dışı motorları kaynak blokları olarak
  korurken Mermaid yüklenmeden önce katı biçimde yalnızca metin akış şemalarına
  izin veren `embeddedMedia?: 'inline' | 'text'` özelliğine sahip bağımsız
  `ResearchDiagram`, `createResearchQuoteMapper`, `researchArticleLimits`,
  `researchLimits`; `createResearchArticleAsync` işlevine bir `signal`
  sağlandığında, yerini alan aynı tur düzenlemelerinin işi atlayabilmesi için
  ilk senkron ayrıştırmadan önce bir mikro görev bırakır ve iptal anında
  zamanlayıcısını hemen temizler); `ResearchEditor` ise makale sayfaları arasında
  düzenleme yapmayı, TipTap'te tabloları yeniden yapılandırmayı ve yeniden
  dizinleme sırasında denklem taslaklarını korumayı destekler.
- **Tartışmalar, öneriler ve iş akışları:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` ve `ResearchNotifications`,
  sabitlenmiş pasaj tartışma dizilerini, `@`-bahsetmelerini, önerilen
  değişiklikleri ve çok aşamalı onay durumlarını Titan-Lumen RPC aktarımlarına
  bağlar.
- **İnceleme rotaları, analitik ve gelen kutusu:** `ResearchRouteBuilder`,
  koşullu iç içe onay rotalarını ve inceleyen aşamalarını düzenler
  (`createResearchRoute`, `researchRouteError`); `ResearchReviewDashboard` ve
  `ResearchReviewInsights`, canlı inceleme pencerelerini filtreler (ziyaret
  başına eşzamanlı sayfa yüklemelerini en fazla 2 ile sınırlar ve sondaki
  yenilemeleri birleştirir), eğilim çubuklarından eşleşen belgelere gider ve
  yetkili CSV/JSON raporlarını dışa aktarır (`exportReviewOverview`,
  `researchReviewMetrics`); `ResearchNotificationCenter` ve `ResearchInbox` ise
  kişisel gelen kutusu öğelerini görüntüler ve Netron üzerinden okundu
  bilgilerini senkronize eder.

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
