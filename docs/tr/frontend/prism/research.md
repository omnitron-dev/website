---
sidebar_position: 12
id: "tr/frontend/prism/research"
slug: "/tr/docs/frontend/prism/research"
title: "Araştırma çalışma alanları"
description: "Ortak bir MUI temasıyla bilimsel belgeler, blok düzenleme ve tipli bilgi grafları."
locale: "tr"
canonicalId: "frontend/prism/research"
canonicalSha256: "863dc2edd69d375b"
---

# Araştırma çalışma alanları {#research-workspaces}

Prism, araştırma uygulamaları için bağımsız olarak birleştirilebilen bileşenler sunar:

| Bileşen | İçe Aktarım | Sorumluluk |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Markdown, denklemler, diyagramlar, dizinli çok sayfalı makaleler, sayfalı karşılaştırmalar ve tam kaynak eşlemeli alıntılar oluşturma (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Canlı Netron iş birliği (`ResearchCollaboration`, `createNetronResearchTransport`), kalıcı çevrimdışı taslaklar (`openResearchDraft`, `listResearchDrafts`), revizyon geçmişi, sabitlenmiş tartışmalar ve öneriler ile bilimsel blokları, tabloları ve görsel LaTeX denklemlerini düzenleme |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Koşullu çok aşamalı inceleme rotaları tasarlama (`createResearchRoute`, `researchRouteError`), inceleme analitiklerini ve eğilimlerini inceleme (`exportReviewOverview`, `researchReviewMetrics`) ve kişisel gelen kutusu bildirimlerini yönetme |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Odak koruyan gezinme ve sınırlı portlarla varlıkları, tipli ilişkileri ve iç içe komşulukları inceleme |

Her bileşen için ilgili `styles.css` alt yolunu içe aktarın. Bunları uygulamanın Prism teması altında işleyin. Düğmeler, arama alanları, ekleme iletişim kutuları ve blok menüleri MUI kullanır; bu nedenle uygulama bileşeni geçersiz kılmaları ve yerel ayarlar çalışma alanı içinde de geçerli olur.

`parseResearchMarkdown`, bir denklem işleyici yüklemeden satır içi ve blok denklemleri tanır. Açık `{#id}` başlık çapaları, ad alanlı `#fragment` bağlantıları ve Docusaurus tarzı belirtme kutuları (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, dış çiftte ek iki nokta üst üste ile iç içe belirtme kutuları, düzleştirmeden önce derinlik sınırları uygulanan düz eşleşmemiş açıcılar, kod/matematik/ham HTML içinde bozulmamış çitler ve tam bir HTML yorumunun veya basit eşleşmiş `<div>` etiketinin hemen ardından gelen belirtme kutuları; karmaşık HTML blokları boş satır gerektirir; varsayılan `'research'` profili başlıkları olduğu gibi ele alır) bildiren belgeleri işlerken `ResearchDocument` veya `parseResearchMarkdown` bileşenine `sourceProfile="docusaurus"` geçirin. Okuyucu ve düzenleyici, Prism'in bildirilen KaTeX bağımlılığı üzerinden işlenir; Markdown belirteçleştiricisi (tokenizer) Prism ile birlikte gelir. Tüketicilerin ikinci bir işleyici sürümünü geçersiz kılması gerekmez. Diyagramlar doğal genişliklerine kadar ortalanır ve dar ekranlarda yatay kaydırmadan önce %75 oranında küçülür; özel işleyiciler `@omnitron-dev/prism/components/doc-layout` içinden `diagramMediaStyle(viewBox, fit)` ve `useDiagramFontRevision(fontFamily)` aracılığıyla aynı boyutlandırmayı paylaşabilir.

## Tek bir görsel sistem {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="tr" />

Renkler `theme.palette` içinden, düzenleyici ve graf köşe yarıçapları ise `theme.shape.borderRadius` içinden gelir. Genel `button` veya `input` CSS'i eklemek yerine bunları [Prism teması](./theme.md) üzerinden geçersiz kılın. Bilimsel bileşenler ayrıca devralınan iki CSS değişkeni sunar:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

İlki yapısal sınırları denetler. İkincisi ise klavye odağını ve düzenleyicinin ekleme göstergesini denetler. Seçim, yerleşimi kaydırmadan rengi değiştirir. React Flow düğümleri, denetimleri, kenarları ve aranabilir dizin aynı paleti devralır. Yerel tuval denetimleri graf kapsamı içinde kalır.

`className` ve `sx` örnek başına bileşime olanak tanır. Graf ve düzenleyici etiketleri yapılandırılabilirdir; denetimlerini yerelleştirmek için bir `labels` nesnesi geçirin. Bir grafın `renderDetails` yuvası, Prism'i uygulamanın arka ucuna bağımlı kılmadan uygulamaya özgü revizyon ve doğrulama bilgileri içerebilir.

## Belge ve bilgi anlambilimini ayrı tutun {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="tr" />

`ResearchEditor`, `initialSource` değerini kabul eder. `onChange` geri çağrısı bir `ResearchSnapshot` iletir; tam güncel kaynağı almak için `getSource()` yöntemini çağırın. Zorunlu (imperative) `ResearchEditorHandle.getSnapshot()` yöntemi, iletilen son işlem dahil olmak üzere aynı durumu okur. Bir ProseMirror filtresi bir belge, blok kaynağı veya bağlantı düzenleme işlemini reddederse düzenleyici `source_rejected` hatası yükseltir ve kullanıcının girdisini bozmadan düzenleme iletişim kutusunu açık tutar. Farklı bir sürüm yüklerken React anahtarını değiştirin veya değiştirmeden önce mevcut taslağı açıkça uzlaştırın. `readOnly`, contenteditable yüzeyinin kendisinde düzenlemeyi devre dışı bırakır.

Kayıtlı bilimsel bileşenler (widget) açık tür/sürüm girdileri kullanır. Bir belge yeni yürütülebilir bileşenlere yetki veremez. Desteklenmeyen kaynak bloklar korunmaya devam eder ve ana uygulamanın bileşen kayıt defterini değiştirmek taslağı silmez.

`KnowledgeGraph`, kararlı varlık ve ilişki kimliklerine sahip `KnowledgeGraphData` alır. İlişkilerin sıralı girdi/çıktı portları vardır: rastgele ikili kenarlara düzleştirilmezler. Bileşen, projeksiyondan önce başvuruları doğrular ve görüntülenen komşuluğu `visibleBudget` ile sınırlar. Dışarıda bırakılan ilişkiler açıkça sayılır. Sürükleme işlemi `onLayoutChange` aracılığıyla görsel koordinatları değiştirir; bilgi ilişkisini değiştirmez.

Kenar rolleri, düğüm sınırlarından da kaçınan ve birbirleriyle çakışmayan etiket kutularıyla birlikte ölçülür ve yerleştirilir. Noktalı kılavuz çizgiler yerinden oynatılmış etiketlerle ilişkiyi korur; tekrarlanan roller hiçbir zaman birleştirilmez. `edgeLabelGap` ve `edgeLabelMaxWidth`, boşlukları ve satır kaydırmayı yapılandırır. Görünüme sığdırma (fit-to-view) etiket alanını da kapsar. Bir çizgiye tıklamak ilişkiyi seçer; sürükleme yalnızca koordinatları değiştirmeye devam eder. Grafı genişletmek, erişilebilir adı görünür graf başlığından (`labels.title`) gelen tam ekran bir iletişim kutusu açar; Escape veya Daralt (Collapse) tuşuna basmak klavye odağını satır içi Genişlet düğmesine (`labels.expand` / `labels.collapse`) geri yükler.

Kalıcılık, izinler, revizyon seçimi ve kanıt denetimi ana uygulamaya aittir. Görsel bir seçim veya işlenmiş bir denklem, bir kanıt sertifikası değildir. Doğrulanmış durumu ve tanılamaları ana uygulamadan `renderDetails` ve sıradan Prism bileşenleri aracılığıyla sağlayın.

## Yerinde denklemler {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="tr" />

Satır içi ve blok (display) denklemler belgenin içinde açılır. Bir denkleme tıklayın veya bir ok tuşuyla bitişik bir satır içi denkleme girin. `Ctrl/Command + Shift + M` satır içi bir denklem ekler. `Escape` veya `Enter` belgeye geri döner; `Shift + Enter` MathLive için kullanılabilir durumda kalır. Sınır okları formülün dışına çıkar. Erişilebilir bir metin komşusu olmayan bir blok denklem, çıkışta düzenlenebilir bir paragraf oluşturur. LaTeX kaynak alanından yapılan düzenlemeler dahil olmak üzere formül düzenlemeleri belgenin geri al/yinele geçmişine katılır.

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

`math.labels` ana uygulama denetimlerini yerelleştirir; `math.locale` MathLive'ın yerel ayarını seçer. MathLive, belge genelinde bir yerel ayar ve sanal klavye kullanır. Aynı sayfadaki düzenleyiciler uygulamanın yerel ayarını paylaşmalıdır. Ana uygulama `math.options` aracılığıyla makroları, satır içi kısayolları ve tuş atamalarını yapılandırabilir. Bunlar başlangıçta verilen güvenilir ayarlardır: bunları değiştirmek için girişi yeniden bağlayın (remount). İçe aktarılan belge metni hiçbir zaman yürütülebilir yapılandırma sağlamaz.

`MathInput` bağımsız olarak da kullanılabilir. Kontrollü `value` ve `onChange` sağlayın; `false` döndürmek düzenlemeyi eşzamanlı olarak reddeder. `onExit` odağı ana uygulamaya geri verir ve `onHistory` geri al/yinele işlemlerini ana uygulamanın işlem geçmişine devreder. `readOnly`, etiketler ve değer reaktif kalır. Taslak depolama ve çakışma çözümleme ana uygulamaya aittir.

Görsel motor ilk düzenlemede yüklenen [MathLive](https://mathlive.io/mathfield/guides/integration/) motorudur. Yazı tipleri yerel olarak paketlenir; bileşen CDN varlıkları, ses dosyaları veya bir hesaplama motoru yüklemez. MUI denetimleri ve klavye renkleri Prism temasını devralır. Bir temizleyici (sanitizer), etkin işaretlemeleri ve harici kaynak başvurularını kaldırırken matematiksel düzeni, düzenlenebilir giriş havuzunu ve yerel SVG simgelerini korur. Görsel yükleme başarısız olursa LaTeX kaynak alanı kullanılabilir kalır.

Dokunulmamış bir blok, satır sonları dahil olmak üzere tam kaynağını korur. Düzenlenmiş bir blok Markdown/LaTeX olarak serileştirilir; komşu dokunulmamış bloklar bayt düzeyinde özdeş kalır. Desteklenmeyen matematik üst verileri kaynağı koruyan blok düzenleyicide kalır. Boş bir görsel yuva açıkça `\placeholder{}` olarak saklanır. Sözdizimi hataları kaynaklarıyla birlikte görünür kalır. Giriş ve belge sınırları, kesilmiş bir ifadeyi kaydetmek yerine değişikliği atomik olarak reddeder.

Bu bir gösterim (notasyon) düzenlemesidir. Matematiksel denkliği kanıtlamaz, bir kanıtı doğrulamaz veya sertifika vermez; bu işlemler ana uygulamanın doğrulama hizmetine aittir. Uzunluk sınırları, rastgele LaTeX veya güvenilir kullanıcı tanımlı makrolar için bir zaman sınırı oluşturmaz.

### Bilgi graflarında gözlem rozetleri {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` ve `KnowledgeRelation` isteğe bağlı `badges: readonly KnowledgeBadge[]` kabul eder. Her rozetin bir `label` değeri ve isteğe bağlı bir MUI `tone` (`default`, `info`, `success`, `warning`, `error`) değeri vardır. Tuval ve dizin, aynı satır kaydırmalı MUI yongalarını (chip) işler; rozet metni dizin aramasına katılır. Gözlemleri güncellemek nesne kimliğini, seçimi ve insidans (bağlantı) yapısını korur.

Rozetler ana uygulama tarafından sağlanan gözlemlerdir. Prism bir renkten, bir ilişkiden veya başarılı bir yerleşimden kanıt geçerliliği ya da bağımlılık güncelliği çıkarımında bulunmaz. Bağımsız boyutları ayrı tutun (örneğin `Judgment verified` ve `Review dependencies`) ve denetçide tam gözlem kimliğini koruyun.

İç içe komşuluklarda (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) gezinirken odak ve tekrarlanan port sınırlarının graf geçişleri boyunca öngörülebilir kalması için `@omnitron-dev/prism/components/knowledge-graph` içinden `useKnowledgeNavigation` kullanın. Aynı alt yol, React dışında sınırlı görünümleri doğrulamak ve projekte etmek için `validateKnowledgeGraph`, `projectKnowledgeGraph`, `incidenceGraph` ve `defaultKnowledgeGraphLabels` graf modeli yardımcı programlarını dışa aktarır.

## Ortak düzenleme, taslaklar ve inceleme iş akışları {#collaborative-editing-and-reviews}

[`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) ile birlikte kullanıldığında
`@omnitron-dev/prism/components/research-editor`, uçtan uca ortak düzenleme ve
yayın inceleme temel bileşenleri sunar:

- **Canlı ortak çalışma ve çevrimdışı taslaklar:** `CollaborativeResearchEditor`,
  `ResearchEditor` bileşenini `ResearchCollaboration` ve
  `createNetronResearchTransport` ile sarmalayarak aralık düzenlemelerini, eş
  seçimlerini (`ResearchPeerSelection`), revizyon geçmişini (`ResearchHistoryTransport`)
  ve bölge düzeyinde çakışma çözümünü (`ResearchMergePlan`) akış olarak iletirken;
  `openResearchDraft` ve `listResearchDrafts` aracılığıyla kalıcı çevrimdışı
  taslakları saklar (eşzamanlı veya iptal edilmiş oturumlarda
  `ResearchDraftConflictError` ya da `ResearchDraftRevokedError` fırlatır).
- **Büyük makaleler, tablolar ve görsel matematik:** `createResearchArticle` /
  `createResearchArticleAsync`, büyük bilimsel makaleleri kaynak konumları
  korunan sayfalara indeksler (`ResearchArticle`, `ResearchComparison`,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`;
  `createResearchArticleAsync` işlevine bir `signal` verildiğinde, ilk eşzamanlı
  ayrıştırmadan önce bir mikro görev bırakarak aynı turda geçersiz kılınan
  düzenlemelerin gereksiz işlem yapmasını önler ve iptal durumunda zamanlayıcısını
  derhal temizler); `ResearchEditor` ise makale sayfaları arasında düzenleme
  yapmayı, TipTap içinde tabloları yeniden yapılandırmayı ve yeniden indeksleme
  sırasında denklem taslaklarını korumayı destekler.
- **Tartışmalar, öneriler ve iş akışları:** `ResearchDiscussions`,
  `ResearchSuggestions`, `ResearchWorkflow` ve `ResearchNotifications`; metin
  bölümlerine sabitlenmiş tartışma dizilerini, `@`-bahsetmelerini, önerilen
  değişiklikleri ve çok aşamalı onay durumlarını Titan-Lumen RPC aktarımlarına
  bağlar.
- **İnceleme rotaları, analitik ve gelen kutusu:** `ResearchRouteBuilder`, koşullu
  iç içe onay rotalarını ve inceleyici aşamalarını düzenler (`createResearchRoute`,
  `researchRouteError`); `ResearchReviewDashboard` ve `ResearchReviewInsights`,
  canlı inceleme pencerelerini filtreler (ziyaret başına eşzamanlı sayfa yüklemelerini
  en fazla 2 ile sınırlar ve izleyen yenilemeleri birleştirir), eğilim
  çubuklarından eşleşen belgelere gider ve yetkili CSV/JSON raporlarını dışa aktarır
  (`exportReviewOverview`, `researchReviewMetrics`); `ResearchNotificationCenter`
  ve `ResearchInbox` ise kişisel gelen kutusu öğelerini görüntüler ve okundu
  bilgilerini Netron üzerinden senkronize eder.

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
