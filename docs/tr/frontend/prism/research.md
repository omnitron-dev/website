---
sidebar_position: 12
id: "tr/frontend/prism/research"
slug: "/tr/docs/frontend/prism/research"
title: "Araştırma çalışma alanları"
description: "Ortak bir MUI temasıyla bilimsel belgeler, blok düzenleme ve tipli bilgi grafları."
locale: "tr"
canonicalId: "frontend/prism/research"
canonicalSha256: "c946942a2327718a"
---

# Araştırma çalışma alanları {#research-workspaces}

Prism, araştırma uygulamaları için bağımsız olarak birleştirilebilen bileşenler sunar:

| Bileşen | İçe Aktarma | Sorumluluk |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison`, `ResearchDiagram` | `@omnitron-dev/prism/components/research` | Markdown, denklemler, bağımsız Mermaid diyagramları (`embeddedMedia="text"` sıkı metin-akış şeması izin listesi), dizinlenmiş çok sayfalı makaleler, sayfalandırılmış karşılaştırmalar (kontrollü/kontrolsüz değişiklik gezinmesi ve `renderChangeActions` ile) ve tam kaynak eşlemeli alıntılar (`createResearchArticle`, `createResearchQuoteMapper`) işler |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Canlı Netron iş birliği (`ResearchCollaboration`, `createNetronResearchTransport`), dayanıklı çevrimdışı taslaklar (`openResearchDraft`, `listResearchDrafts`), revizyon geçmişi, çapa bağlantılı tartışmalar ve öneriler ile bilimsel blokları, tabloları ve görsel LaTeX denklemlerini düzenler |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter` | `@omnitron-dev/prism/components/research-editor` | Koşullu çok aşamalı inceleme rotaları tasarlar (`createResearchRoute`, `researchRouteError`), inceleme analitiklerini ve eğilimlerini inceler (`exportReviewOverview`, `researchReviewMetrics`) ve kullanıcı arayüzü olmayan `ResearchInbox` denetleyicisi (`new ResearchInbox(transport)`) tarafından yönlendirilen kişisel gelen kutusu bildirimlerini işler |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Odağı koruyan gezinme ve sınırlı portlarla varlıkları, tipli ilişkileri ve iç içe komşulukları inceler |

Her bileşen için karşılık gelen `styles.css` alt yolunu içe aktarın. Bunları
uygulamanın Prism teması altında işleyin. Düğmeler, arama alanları, ekleme iletişim
kutuları ve blok menüleri MUI kullanır; bu nedenle uygulama bileşen geçersiz kılmaları
ve yerel ayar yapılandırmaları çalışma alanı içinde de geçerlidir.

`parseResearchMarkdown` bir denklem işleyici yüklemeden satır içi ve blok denklemleri
tanır. Açık `{#id}` başlık çapaları, ad alanlı `#fragment` bağlantıları ve Docusaurus
tarzı uyarı kutuları (`:::tip[Title]`, `:::tip "Title"`, `:::tip{title="Title"}`, dış
çiftte fazladan iki nokta üst üste ile iç içe uyarı kutuları, düzleştirme öncesinde
uygulanan derinlik sınırlarıyla eşleşmemiş açılış ifadelerinin düz metin olarak korunması,
kod/matematik/ham HTML içindeki bozulmamış kod blokları ve tam bir HTML yorumunun veya
basit bir eşleşmiş `<div>` etiketinin hemen ardından gelen uyarı kutuları; karmaşık HTML
blokları boş bir satır gerektirir; varsayılan `'research'` profili başlıkları olduğu gibi
işler) bildiren belgeleri işlerken `ResearchDocument` veya `parseResearchMarkdown`
içine `sourceProfile="docusaurus"` iletin. Okuyucu ve düzenleyici, Prism'in bildirilen
KaTeX bağımlılığı üzerinden işlenir; Markdown belirteçleyici Prism ile birlikte gelir.
Tüketicilerin ikinci bir işleyici sürümünü geçersiz kılması gerekmez. Diyagramlar doğal
genişliklerine kadar ortalanır ve yatay kaydırmadan önce dar ekranlarda %75 oranında
küçülür; özel işleyiciler `@omnitron-dev/prism/components/doc-layout` üzerinden
`diagramMediaStyle(viewBox, fit)` ve `useDiagramFontRevision(fontFamily)` aracılığıyla
aynı boyutlandırmayı paylaşabilir.

## Tek bir görsel sistem {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="tr" />

Renkler `theme.palette` içinden; düzenleyici ve graf yarıçapları ise
`theme.shape.borderRadius` içinden gelir. Bunları genel `button` veya `input` CSS'i
eklemek yerine [Prism teması](./theme.md) üzerinden geçersiz kılın. Bilimsel
bileşenler ayrıca devralınan iki CSS değişkeni sunar:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

İlki yapısal sınırları denetler. İkincisi klavye odağını ve düzenleyicinin ekleme
göstergesini denetler. Seçim, düzeni kaydırmadan rengi değiştirir. React Flow
düğümleri, denetimleri, kenarları ve aranabilir dizin aynı paleti devralır. Yerel
tuval denetimleri grafa kapsamlı kalır.

`className` ve `sx` örnek bazlı bileşime olanak tanır. Graf ve düzenleyici etiketleri
yapılandırılabilir; denetimlerini yerelleştirmek için bir `labels` nesnesi iletin. Bir
grafın `renderDetails` yuvası, Prism'i o uygulamanın arka ucuna bağlamadan uygulamaya
özgü revizyon ve doğrulama bilgileri içerebilir.

## Belge ve bilgi anlambilimini ayrı tutun {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="tr" />

`ResearchEditor`, `initialSource` kabul eder. `onChange` geri çağrısı bir
`ResearchSnapshot` iletir; tam geçerli kaynağı almak için `getSource()` çağrısı
yapın. Zorunlu `ResearchEditorHandle.getSnapshot()` yöntemi, teslim edilen son işlem
dahil olmak üzere aynı durumu okur. Bir ProseMirror filtresi bir belge, blok kaynağı
veya bağlantı düzenleme işlemini reddederse düzenleyici `source_rejected` hatası
yükseltir ve kullanıcının girdisini bozulmadan tutarak düzenleme iletişim kutusunu
açık bırakır. Farklı bir sürüm yüklerken React anahtarını değiştirin veya değiştirmeden
önce mevcut bir taslağı açıkça uzlaştırın. `readOnly`, `contenteditable` yüzeyinin
kendisinde düzenlemeyi devre dışı bırakır.

Kayıtlı bilimsel widget'lar açık tür/sürüm girdileri kullanır. Bir belge yeni
yürütülebilir widget'lara yetki veremez. Desteklenmeyen kaynak blokları korunmaya
devam eder ve konağın widget kayıt defterini değiştirmek taslağı atmaz.

`KnowledgeGraph`, kararlı varlık ve ilişki kimliklerine sahip `KnowledgeGraphData`
alır. İlişkiler sıralı giriş/çıkış portlarına sahiptir: rastgele ikili kenarlara
düzleştirilmezler. Bileşen, projeksiyon öncesinde referansları doğrular ve
görüntülenen komşuluğu `visibleBudget` ile sınırlar. Atlanan ilişkiler açıkça
sayılır. Sürükleme, `onLayoutChange` aracılığıyla görsel koordinatları değiştirir;
bilgi ilişkisini değiştirmez.

Kenar rolleri birlikte ölçülür ve düğüm sınırlarından da kaçınan örtüşmeyen etiket
kutularıyla yerleştirilir. Noktalı kılavuz çizgileri yer değiştirmiş etiketlerle olan
ilişkiyi korur; yinelenen roller hiçbir zaman birleştirilmez. `edgeLabelGap` ve
`edgeLabelMaxWidth` boşlukları ve satır kaydırmayı yapılandırır. Görünüme sığdırma
özelliği etiket kapsamını da içerir. Bir çizgiye tıklamak ilişkiyi seçer; sürükleme
yalnızca koordinatları değiştirmeye devam eder. Grafı genişletmek, erişilebilir adı
görünür graf başlığından (`labels.title`) gelen tam ekran bir iletişim kutusu açar;
Escape tuşuna veya Daralt düğmesine basmak klavye odağını satır içi Genişlet
düğmesine (`labels.expand` / `labels.collapse`) geri döndürür.

Konak; kalıcılık, izinler, revizyon seçimi ve kanıt denetiminden sorumludur.
Görsel bir seçim veya işlenmiş bir denklem bir kanıt sertifikası değildir. Doğrulanmış
durumu ve tanılamaları konaktan `renderDetails` ve sıradan Prism bileşenleri
aracılığıyla sağlayın.

## Yerinde denklemler {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="tr" />

Satır içi ve blok denklemler belgenin içinde açılır. Bir denkleme tıklayın veya bir ok
tuşuyla bitişik bir satır içi denkleme girin. `Ctrl/Command + Shift + M` satır içi
bir denklem ekler. `Escape` veya `Enter` belgeye geri döner; `Shift + Enter` MathLive
için kullanılabilir kalır. Sınır okları formülün dışına çıkar. Ulaşılabilir metin
komşusu olmayan bir blok denklem, çıkışta düzenlenebilir bir paragraf oluşturur.
Formül düzenlemeleri, LaTeX kaynak alanından yapılan düzenlemeler dahil olmak üzere
belgenin geri al/yinele geçmişine katılır.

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

`math.labels` konak denetimlerini yerelleştirir; `math.locale` MathLive'ın yerel
ayarını seçer. MathLive belge genelinde bir yerel ayar ve sanal klavye kullanır.
Tek bir sayfadaki düzenleyiciler uygulamanın yerel ayarını paylaşmalıdır. Konak;
makroları, satır içi kısayolları ve tuş bağlamalarını `math.options` üzerinden
yapılandırabilir. Bunlar başlangıçtaki güvenilir ayarlardır: bunları değiştirmek için
girişi yeniden bağlayın. İçe aktarılan belge metni hiçbir zaman yürütülebilir
yapılandırma sağlamaz.

`MathInput` bağımsız olarak da kullanılabilir. Kontrollü `value` ve `onChange`
sağlayın; `false` döndürmek düzenlemeyi eşzamanlı olarak reddeder. `onExit` odağı
konağa geri verir ve `onHistory` geri al/yinele işlemlerini konağın işlem geçmişine
devreder. `readOnly`, etiketler ve değer reaktif kalır. Taslak depolama ve çakışma
çözümü konağa aittir.

Görsel motor ilk düzenlemede yüklenen
[MathLive](https://mathlive.io/mathfield/guides/integration/) motorudur. Yazı tipleri
yerel olarak paketlenmiştir; bileşen CDN varlıkları, ses dosyaları veya bir hesaplama
motoru yüklemez. MUI denetimleri ve klavye renkleri Prism temasını devralır. Bir
temizleyici, etkin işaretlemeyi ve harici kaynak referanslarını kaldırırken
matematiksel düzeni, düzenlenebilir giriş havuzunu ve yerel SVG simgelerini korur.
Görsel yükleme başarısız olursa LaTeX kaynak alanı kullanılabilir kalır.

Dokunulmamış bir blok, satır sonları dahil olmak üzere tam kaynağını korur.
Düzenlenmiş bir blok Markdown/LaTeX olarak serileştirilir; komşu dokunulmamış bloklar
bayt düzeyinde özdeş kalır. Desteklenmeyen matematik meta verileri, kaynağı koruyan
blok düzenleyicide kalır. Boş bir görsel yuva açıkça `\placeholder{}` olarak saklanır.
Sözdizimi hataları kaynaklarıyla birlikte görünür kalır. Giriş ve belge sınırları,
kesilmiş bir ifadeyi kaydetmek yerine değişikliği atomik olarak reddeder.

Bu, gösterim düzenlemedir. Matematiksel denkliği tesis etmez, bir kanıtı doğrulamaz
veya sertifika vermez; bu işlemler konağın doğrulama hizmetine aittir. Uzunluk
sınırları, keyfi LaTeX veya güvenilir kullanıcı tanımlı makrolar için bir zaman
sınırı oluşturmaz.

### Bilgi graflarında gözlem rozetleri {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` ve `KnowledgeRelation` isteğe bağlı `badges: readonly KnowledgeBadge[]`
kabul eder. Her rozetin bir `label` alanı ve isteğe bağlı bir MUI `tone` değeri
(`default`, `info`, `success`, `warning`, `error`) vardır. Tuval ve dizin aynı satır
kaydıran MUI çiplerini işler; rozet metni dizin aramasına katılır. Gözlemleri
güncellemek nesne kimliğini, seçimi ve insidans yapısını korur.

Rozetler konak tarafından sağlanan gözlemlerdir. Prism, bir renkten, bir ilişkiden
veya başarılı bir düzenden kanıt geçerliliği ya da bağımlılık güncelliği çıkarmaz.
Örneğin `Judgment verified` ve `Review dependencies` gibi bağımsız boyutları ayrı
tutun ve denetçide tam gözlem kimliğini koruyun.

İç içe komşuluklarda (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`,
`KnowledgeViewport`) gezinirken odak ve yinelenen port sınırlarının graf geçişleri
boyunca öngörülebilir kalması için `@omnitron-dev/prism/components/knowledge-graph`
içinden `useKnowledgeNavigation` kullanın. Aynı alt yol, React dışında sınırlı
görünümleri doğrulamak ve projekte etmek için `validateKnowledgeGraph`,
`projectKnowledgeGraph`, `incidenceGraph` ve `defaultKnowledgeGraphLabels` graf
modeli yardımcılarını dışa aktarır.

## İşbirliğine dayalı düzenleme, taslaklar ve inceleme iş akışları {#collaborative-editing-and-reviews}

[`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) ile birlikte kullanıldığında
`@omnitron-dev/prism/components/research-editor`, uçtan uca işbirliğine dayalı
düzenleme ve yayın inceleme temel bileşenleri sunar:

- **Canlı işbirliği ve çevrimdışı taslaklar:** `CollaborativeResearchEditor`,
  `ResearchEditor` bileşenini `ResearchCollaboration` ve
  `createNetronResearchTransport` ile sarmalayarak aralık düzenlemelerini, eş zamanlı
  kullanıcı seçimlerini (`ResearchPeerSelection`), revizyon geçmişini
  (`ResearchHistoryTransport`) ve bölge düzeyinde çakışma çözümünü
  (`ResearchMergePlan`) akış halinde iletir; eş zamanlı olarak
  `openResearchDraft` ve `listResearchDrafts` üzerinden kalıcı çevrimdışı
  taslakları saklar (eşzamanlı veya iptal edilmiş oturumlarda
  `ResearchDraftConflictError` ya da `ResearchDraftRevokedError` fırlatır).
- **Büyük makaleler, diyagramlar, karşılaştırmalar ve görsel matematik:**
  `createResearchArticle` / `createResearchArticleAsync`, büyük bilimsel makaleleri
  kaynak konumlu sayfalara indeksler (`ResearchArticle`, `ResearchComparison` —
  `initialChangeIndex`, kontrollü `changeIndex` /
  `onChangeIndexChange(index, change)` ve `renderChangeActions(change, index)`
  desteğiyle — Mermaid yüklenmeden önce katı biçimde yalnızca metin akış şemalarına
  izin verirken Mermaid dışı motorları kaynak blokları olarak tutan
  `embeddedMedia?: 'inline' | 'text'` özelliğine sahip bağımsız `ResearchDiagram`,
  `createResearchQuoteMapper`, `researchArticleLimits`, `researchLimits`;
  `createResearchArticleAsync` işlevine bir `signal` sağlandığında ilk senkron
  ayrıştırmadan önce bir microtask bekletir, böylece aynı turda geçersiz kılınan
  düzenlemeler gereksiz işi atlar ve iptal durumunda zamanlayıcısını hemen
  temizler); `ResearchEditor` ise makale sayfaları arasında düzenlemeyi, TipTap
  içinde tabloları yeniden yapılandırmayı ve yeniden indeksleme sırasında denklem
  taslaklarını korumayı destekler.
- **Tartışmalar, öneriler ve iş akışları (yapılandırma/aktarım türleri):**
  `ResearchDiscussions`, `ResearchSuggestions`, `ResearchWorkflow` ve
  `ResearchNotifications` TypeScript arayüzleri (`CollaborativeResearchEditor`
  bileşenine prop olarak aktarılan yalnızca tür dışa aktarımları), sabitlenmiş
  pasaj konu dizilerini, `@`-bahsetmelerini, önerilen değişiklikleri ve çok
  aşamalı onay durumlarını Titan-Lumen RPC aktarım katmanlarına bağlar.
- **İnceleme rotaları, analitik ve gelen kutusu:** `ResearchRouteBuilder`,
  koşullu iç içe onay rotalarını ve inceleyici aşamalarını düzenler
  (`createResearchRoute`, `researchRouteError`); `ResearchReviewDashboard` ve
  `ResearchReviewInsights`, canlı inceleme pencerelerini filtreler (ziyaret başına
  eşzamanlı sayfa yüklemelerini en fazla 2 ile sınırlandırır ve art arda gelen
  yenilemeleri birleştirir), eğilim çubuklarından eşleşen belgelere gider ve
  yetkili CSV/JSON raporları dışa aktarır (`exportReviewOverview`,
  `researchReviewMetrics`); `<ResearchNotificationCenter inbox={...} />`, okundu
  bilgilerini Netron üzerinden senkronize eden kullanıcı arayüzsüz `ResearchInbox`
  denetleyici sınıfı (`new ResearchInbox(transport)`) tarafından yönetilen kişisel
  gelen kutusu öğelerini işler.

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
  ResearchDraftRevokedError,
  createResearchRoute,
  type ResearchDraft,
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
  const store = await openResearchDraft(scope);
  try {
    return await store.load();
  } catch (err) {
    if (err instanceof ResearchDraftRevokedError) return null;
    throw err;
  } finally {
    store.close();
  }
}

export async function saveOfflineDraft(scope: ResearchDraftScope, draft: ResearchDraft) {
  const store = await openResearchDraft(scope);
  try {
    await store.save(draft);
    return true;
  } catch (err) {
    if (err instanceof ResearchDraftConflictError || err instanceof ResearchDraftRevokedError) {
      return false;
    }
    throw err;
  } finally {
    store.close();
  }
}
```
