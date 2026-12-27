---
sidebar_position: 12
id: "tr/frontend/prism/research"
slug: "/tr/docs/frontend/prism/research"
title: "Araştırma çalışma alanları"
description: "Ortak bir MUI temasıyla bilimsel belgeler, blok düzenleme ve tipli bilgi grafları."
locale: "tr"
canonicalId: "frontend/prism/research"
canonicalSha256: "bc6951a224bede46"
---

# Araştırma çalışma alanları {#research-workspaces}

Prism, araştırma uygulamaları için bağımsız olarak birleştirilebilir bileşenler sağlar:

| Bileşen | İçe Aktarma | Sorumluluk |
| --- | --- | --- |
| `ResearchDocument`, `ResearchArticle`, `ResearchComparison` | `@omnitron-dev/prism/components/research` | Markdown, denklemler, diyagramlar, indekslenmiş çok sayfalı makaleler, sayfalanmış karşılaştırmalar ve tam kaynak eşlemeli alıntılar oluşturur (`createResearchArticle`, `createResearchQuoteMapper`) |
| `ResearchEditor`, `CollaborativeResearchEditor`, `MathInput` | `@omnitron-dev/prism/components/research-editor` | Bilimsel blokları, tabloları ve görsel LaTeX denklemlerini canlı Netron işbirliği (`ResearchCollaboration`, `createNetronResearchTransport`), dayanıklı çevrimdışı taslaklar (`openResearchDraft`, `listResearchDrafts`), revizyon geçmişi, sabitlenmiş tartışmalar ve önerilerle düzenler |
| `ResearchRouteBuilder`, `ResearchReviewDashboard`, `ResearchReviewInsights`, `ResearchNotificationCenter`, `ResearchInbox` | `@omnitron-dev/prism/components/research-editor` | Koşullu çok aşamalı inceleme rotaları tasarlar (`createResearchRoute`, `researchRouteError`), inceleme analitiğini ve eğilimlerini inceler (`exportReviewOverview`, `researchReviewMetrics`) ve kişisel gelen kutusu bildirimlerini yönetir |
| `KnowledgeGraph`, `useKnowledgeNavigation` | `@omnitron-dev/prism/components/knowledge-graph` | Odağı koruyan gezinme ve sınırlı portlarla varlıkları, tipli ilişkileri ve iç içe komşulukları inceler |

Her bileşen için ilgili `styles.css` alt yolunu içe aktarın. Bunları uygulamanın Prism teması altında oluşturun. Düğmeler, arama alanları, ekleme iletişim kutuları ve blok menüleri MUI kullanır; bu nedenle uygulama bileşeni geçersiz kılmaları ve yerel ayar yapılandırmaları çalışma alanı içinde de geçerli olur.

`parseResearchMarkdown`, bir denklem oluşturucu yüklemeden satır içi ve blok denklemleri tanır. Açık `{#id}` başlık çapaları ve ad alanlı `#fragment` bağlantıları bildiren belgeleri oluştururken `ResearchDocument` veya `parseResearchMarkdown` için `sourceProfile="docusaurus"` geçirin (varsayılan `'research'` profili başlıkları düz metin olarak işler). Okuyucu ve düzenleyici, Prism'in bildirilen KaTeX bağımlılığı üzerinden oluşturma yapar; Markdown belirteçleştirici Prism ile birlikte gelir. Tüketicilerin ikinci bir oluşturucu sürümünü geçersiz kılmasına gerek yoktur. Diyagramlar doğal genişliklerine kadar ortalanır ve dar ekranlarda yatay kaydırmadan önce %75 oranında küçülür; özel oluşturucular `@omnitron-dev/prism/components/doc-layout` içinden `diagramMediaStyle(viewBox, fit)` ve `useDiagramFontRevision(fontFamily)` aracılığıyla aynı boyutlandırmayı paylaşabilir.

## Tek görsel sistem {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="tr" />

Renkler `theme.palette` üzerinden; düzenleyici ve graf yarıçapları ise `theme.shape.borderRadius` üzerinden gelir. Bunları genel `button` veya `input` CSS'i eklemek yerine [Prism teması](./theme.md) üzerinden geçersiz kılın. Bilimsel bileşenler ayrıca miras alınan iki CSS değişkeni sunar:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

İlki yapısal sınırları kontrol eder. İkincisi ise klavye odağını ve düzenleyicinin ekleme göstergesini kontrol eder. Seçim, düzeni kaydırmadan rengi değiştirir. React Flow düğümleri, kontrolleri, kenarları ve aranabilir indeks aynı paleti devralır. Yerel tuval kontrolleri grafa kapsamlı kalır.

`className` ve `sx`, örnek başına bileşime olanak tanır. Graf ve düzenleyici etiketleri yapılandırılabilir; kontrollerini yerelleştirmek için bir `labels` nesnesi geçirin. Bir grafın `renderDetails` yuvası, Prism'i uygulamanın arka ucuna bağlamadan uygulamaya özgü revizyon ve doğrulama bilgilerini içerebilir.

## Belge ve bilgi semantiğini ayrı tutun {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="tr" />

`ResearchEditor`, `initialSource` alır. `onChange` geri çağrısı bir `ResearchSnapshot` döndürür; tam geçerli kaynağı elde etmek için `getSource()` çağrısı yapın. Zorunlu `ResearchEditorHandle.getSnapshot()`, teslim edilen son işlem dahil olmak üzere aynı durumu okur. Farklı bir sürüm yüklerken React key değerini değiştirin veya değiştirmeden önce mevcut bir taslağı açıkça uzlaştırın. `readOnly`, contenteditable yüzeyin kendisinde düzenlemeyi devre dışı bırakır.

Kayıtlı bilimsel widget'lar açık tür/sürüm girdileri kullanır. Bir belge yeni çalıştırılabilir widget'lara yetki veremez. Desteklenmeyen kaynak blokları korunur ve ana uygulamanın widget kayıt defterini değiştirmek taslağı silmez.

`KnowledgeGraph`, kararlı varlık ve ilişki kimliklerine sahip `KnowledgeGraphData` alır. İlişkilerin sıralı girdi/çıktı portları vardır: rastgele ikili kenarlara düzleştirilmezler. Bileşen, projeksiyondan önce referansları doğrular ve görüntülenen komşuluğu `visibleBudget` ile sınırlar. Atlanan ilişkiler açıkça sayılır. Sürükleme, `onLayoutChange` aracılığıyla görsel koordinatları değiştirir; bilgi ilişkisini değiştirmez.

Kenar rolleri, düğüm sınırlarından da kaçınan örtüşmeyen etiket kutularıyla birlikte ölçülür ve yerleştirilir. Noktalı kılavuz çizgiler, yerinden edilmiş etiketlerle olan ilişkiyi korur; tekrarlanan roller asla birleştirilmez. `edgeLabelGap` ve `edgeLabelMaxWidth`, boşlukları ve satır kaydırmayı yapılandırır. Görünüme sığdırma, etiket kapsamını içerir. Bir çizgiye tıklamak ilişkiyi seçer; sürüklemek yalnızca koordinatları değiştirmeye devam eder. Grafı genişletmek, erişilebilir adını görünür graf başlığından (`labels.title`) alan tam ekran bir iletişim kutusu açar ve Escape veya Daralt'a basmak klavye odağını satır içi Genişlet düğmesine (`labels.expand` / `labels.collapse`) geri döndürür.

Kalıcılık, izinler, revizyon seçimi ve kanıt denetimi ana uygulamaya aittir. Görsel bir seçim veya oluşturulmuş bir denklem bir kanıt sertifikası değildir. Doğrulanmış durumu ve tanılamaları ana uygulamadan `renderDetails` ve standart Prism bileşenleri aracılığıyla sağlayın.

## Yerinde denklemler {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="tr" />

Satır içi ve blok denklemler belgenin içinde açılır. Bir denkleme tıklayın veya bir ok tuşuyla bitişik bir satır içi denkleme girin. `Ctrl/Command + Shift + M`, satır içi bir denklem ekler. `Escape` veya `Enter` belgeye geri döner; `Shift + Enter` MathLive için kullanılabilir durumda kalır. Sınır okları formülden dışarı çıkar. Ulaşılabilir metin komşusu olmayan bir blok denklem, çıkışta düzenlenebilir bir paragraf oluşturur. Formül düzenlemeleri, LaTeX kaynak alanından yapılan düzenlemeler dahil olmak üzere belgenin geri alma/yineleme geçmişine katılır.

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

`math.labels` ana uygulama kontrollerini yerelleştirir; `math.locale` MathLive'ın yerel ayarını seçer. MathLive, belge genelinde bir yerel ayar ve sanal klavye kullanır. Aynı sayfadaki düzenleyiciler uygulamanın yerel ayarını paylaşmalıdır. Ana uygulama, `math.options` aracılığıyla makroları, satır içi kısayolları ve tuş atamalarını yapılandırabilir. Bunlar başlangıç niteliğinde, güvenilir ayarlardır: bunları değiştirmek için giriş bileşenini yeniden bağlayın. İçe aktarılan belge metni asla çalıştırılabilir yapılandırma sağlamaz.

`MathInput` bağımsız olarak da kullanılabilir. Kontrollü `value` ve `onChange` sağlayın; `false` döndürmek düzenlemeyi eşzamanlı olarak reddeder. `onExit` odağı ana uygulamaya geri verir ve `onHistory` geri alma/yineleme işlemlerini kendi işlem geçmişine devreder. `readOnly`, etiketler ve değer reaktif kalır. Taslak depolama ve çakışma çözümü ana uygulamaya aittir.

Görsel motor, ilk düzenlemede yüklenen [MathLive](https://mathlive.io/mathfield/guides/integration/)'dır. Yazı tipleri yerel olarak paketlenir; bileşen CDN varlıkları, ses dosyaları veya bir hesaplama motoru yüklemez. MUI kontrolleri ve klavye renkleri Prism temasını devralır. Bir temizleyici, etkin işaretlemeyi ve harici kaynak referanslarını kaldırırken matematiksel düzeni, düzenlenebilir giriş havuzunu ve yerel SVG simgelerini korur. Görsel yükleme başarısız olursa LaTeX kaynak alanı kullanılabilir durumda kalır.

Dokunulmamış bir blok, satır sonları dahil tam kaynağını korur. Düzenlenen bir blok Markdown/LaTeX olarak serileştirilir; komşu dokunulmamış bloklar bayt düzeyinde özdeş kalır. Desteklenmeyen matematik meta verileri kaynak koruyan blok düzenleyicide kalır. Boş bir görsel yuva açıkça `\placeholder{}` olarak saklanır. Sözdizimi hataları kaynaklarıyla birlikte görünür kalır. Giriş ve belge sınırları, kesilmiş bir ifadeyi kaydetmek yerine değişikliği atomik olarak reddeder.

Bu bir gösterim düzenlemesidir. Matematiksel denkliği tesis etmez, bir kanıtı doğrulamaz veya sertifika vermez; bu işlemler ana uygulamanın doğrulama hizmetine aittir. Uzunluk sınırları, rastgele LaTeX veya güvenilir kullanıcı tanımlı makrolar için bir zaman sınırı oluşturmaz.

### Bilgi graflarında gözlem rozetleri {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` ve `KnowledgeRelation`, isteğe bağlı `badges: readonly KnowledgeBadge[]` alır. Her rozetin bir `label` değeri ve isteğe bağlı bir MUI `tone` (`default`, `info`, `success`, `warning`, `error`) değeri vardır. Tuval ve indeks aynı satır kaydıran MUI yongalarını oluşturur; rozet metni indeks aramasına katılır. Gözlemleri güncellemek nesne kimliğini, seçimi ve olay yapısını korur.

Rozetler ana uygulama tarafından sağlanan gözlemlerdir. Prism bir renkten, bir ilişkiden veya başarılı bir düzenden kanıt geçerliliği ya da bağımlılık güncelliği çıkarımı yapmaz. Örneğin `Judgment verified` ve `Review dependencies` gibi bağımsız boyutları ayrı tutun ve tam gözlem kimliğini denetleyicide koruyun.

İç içe komşuluklarda (`KnowledgeLocation`, `KnowledgeNeighborhoodRequest`, `KnowledgeViewport`) gezinirken odak ve tekrarlanan port sınırlarının graf geçişleri boyunca öngörülebilir kalması için `@omnitron-dev/prism/components/knowledge-graph` içinden `useKnowledgeNavigation` kullanın.

## İşbirlikçi düzenleme, taslaklar ve inceleme iş akışları {#collaborative-editing-and-reviews}

[`@omnitron-dev/titan-lumen`](../../titan/modules/lumen.mdx) ile eşleştirildiğinde `@omnitron-dev/prism/components/research-editor`, uçtan uca işbirlikçi düzenleme ve yayın inceleme temel öğeleri sağlar:

- **Canlı işbirliği ve çevrimdışı taslaklar:** `CollaborativeResearchEditor`, `ResearchEditor` bileşenini `ResearchCollaboration` ve `createNetronResearchTransport` ile sarmalayarak aralık düzenlemelerini, eş seçimleri (`ResearchPeerSelection`), revizyon geçmişini (`ResearchHistoryTransport`) ve bölge düzeyinde çakışma çözümünü (`ResearchMergePlan`) akış halinde iletirken, `openResearchDraft` ve `listResearchDrafts` aracılığıyla dayanıklı çevrimdışı taslakları kalıcı hale getirir (eşzamanlı veya iptal edilmiş oturumlarda `ResearchDraftConflictError` veya `ResearchDraftRevokedError` fırlatır).
- **Büyük makaleler, tablolar ve görsel matematik:** `createResearchArticle` / `createResearchArticleAsync`, büyük bilimsel el yazmalarını kaynak konumlu sayfalara indeksler (`ResearchArticle`, `ResearchComparison`, `createResearchQuoteMapper`), `ResearchEditor` ise makale sayfaları arasında düzenleme yapmayı, TipTap içinde tabloları yeniden yapılandırmayı ve yeniden indeksleme boyunca denklem taslaklarını korumayı destekler.
- **Tartışmalar, öneriler ve iş akışları:** `ResearchDiscussions`, `ResearchSuggestions`, `ResearchWorkflow` ve `ResearchNotifications`, sabitlenmiş pasaj dizilerini, `@`-bahsetmelerini, önerilen değişiklikleri ve çok aşamalı onay durumlarını Titan-Lumen RPC aktarımlarına bağlar.
- **İnceleme rotaları, analitik ve gelen kutusu:** `ResearchRouteBuilder`, koşullu iç içe onay rotalarını ve inceleyici aşamalarını düzenler; `ResearchReviewDashboard` ve `ResearchReviewInsights`, canlı inceleme pencerelerini filtreler, eğilim çubuklarından eşleşen belgelere gider ve yetkili CSV/JSON raporlarını dışa aktarır (`exportReviewOverview`); `ResearchNotificationCenter` ve `ResearchInbox`, kişisel gelen kutusu öğelerini görüntüler ve Netron üzerinden okundu bilgilerini senkronize eder.
