---
sidebar_position: 12
id: "tr/frontend/prism/research"
slug: "/tr/docs/frontend/prism/research"
title: "Araştırma çalışma alanları"
description: "Ortak bir MUI temasıyla bilimsel belgeler, blok düzenleme ve tipli bilgi grafları."
locale: "tr"
canonicalId: "frontend/prism/research"
canonicalSha256: "8b28710f0d77f855"
---

# Araştırma çalışma alanları {#research-workspaces}

Prism, araştırma uygulamaları için bağımsız olarak birleştirilebilen bileşenler sunar:

| Bileşen | İçe Aktarım | Sorumluluk |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | Markdown, denklemler, diyagramlar, kaynak üst verileri ve kayıtlı etkileşimli blokları oluşturma |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | Bilimsel blokları düzenleme ve tam bir kaynak anlık görüntüsü sağlama |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | LaTeX ifadelerini yerinde görsel olarak veya kaynak alanı üzerinden düzenleme |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | Varlıkları ve tipli ilişkileri bir graf veya aranabilir dizin üzerinden inceleme |

Her bileşen için ilgili `styles.css` alt yolunu içe aktarın. Bunları uygulamanın Prism teması altında oluşturun. Düğmeler, arama alanları, ekleme iletişim kutuları ve blok menüleri MUI kullanır; bu nedenle uygulama bileşeni geçersiz kılmaları ve yerel ayarlar çalışma alanı içinde de geçerli olur.

`parseResearchMarkdown`, bir denklem oluşturucu yüklemeden satır içi ve blok denklemleri tanır. Okuyucu ve düzenleyici, Prism'in bildirilen KaTeX bağımlılığı aracılığıyla oluşturma yapar; Markdown belirteçleştiricisi Prism ile birlikte gelir. Tüketicilerin ikinci bir oluşturucu sürümünü geçersiz kılması gerekmez.

## Tek bir görsel sistem {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="tr" />

Renkler `theme.palette`'ten; düzenleyici ve graf köşe yarıçapları `theme.shape.borderRadius`'tan gelir. Genel `button` veya `input` CSS'i eklemek yerine bunları [Prism teması](./theme.md) üzerinden geçersiz kılın. Bilimsel bileşenler ayrıca devralınan iki CSS değişkeni sunar:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

İlki yapısal sınırları kontrol eder. İkincisi ise klavye odağını ve düzenleyicinin ekleme göstergesini kontrol eder. Seçim, yerleşimi kaydırmadan renk değiştirir. React Flow düğümleri, denetimleri, kenarları ve aranabilir dizin aynı paleti devralır. Yerel tuval denetimleri grafa özgü kapsamda kalır.

`className` ve `sx`, örnek bazında bileşime olanak tanır. Graf ve düzenleyici etiketleri yapılandırılabilir; denetimlerini yerelleştirmek için bir `labels` nesnesi geçirin. Bir grafın `renderDetails` yuvası, Prism'i o uygulamanın arka ucuna bağlamadan uygulamaya özgü revizyon ve doğrulama bilgileri içerebilir.

## Belge ve bilgi semantiğini ayrı tutun {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="tr" />

`ResearchEditor`, `initialSource` kabul eder. `onChange` geri çağrısı bir `ResearchSnapshot` döndürür; o anki tam kaynağı elde etmek için `getSource()` yöntemini çağırın. Buyurgan `ResearchEditorHandle.getSnapshot()` yöntemi, son iletilen işlem dahil olmak üzere aynı durumu okur. Farklı bir sürümü yüklerken React anahtarını değiştirin veya mevcut bir taslağı değiştirmeden önce açıkça uzlaştırın. `readOnly`, doğrudan contenteditable yüzeyi üzerinde düzenlemeyi devre dışı bırakır.

Kayıtlı bilimsel araçlar açık tür/sürüm girdileri kullanır. Bir belge yeni yürütülebilir araçlara yetki veremez. Desteklenmeyen kaynak blokları korunmaya devam eder ve ana uygulamanın araç kayıt defterini değiştirmek taslağı silmez.

`KnowledgeGraph`, kararlı varlık ve ilişki kimliklerine sahip `KnowledgeGraphData` alır. İlişkiler sıralı giriş/çıkış bağlantı noktalarına sahiptir: keyfi ikili kenarlara düzleştirilmezler. Bileşen, projeksiyondan önce referansları doğrular ve görüntülenen komşuluğu `visibleBudget` ile sınırlar. Hariç tutulan ilişkiler açıkça sayılır. Sürükleme, `onLayoutChange` aracılığıyla görsel koordinatları değiştirir; bilgi ilişkisini değiştirmez.

Kenar rolleri, düğüm sınırlarından da kaçınan çakışmayan etiket kutularıyla birlikte ölçülür ve yerleştirilir. Noktalı kılavuz çizgiler, konumu kaydırılmış etiketlerle ilişkiyi korur; tekrarlanan roller asla birleştirilmez. `edgeLabelGap` ve `edgeLabelMaxWidth` boşluk bırakma ve metin kaydırmayı yapılandırır. Görünüme sığdır özelliği etiket kapsamını da içerir. Bir çizgiye tıklamak ilişkiyi seçer; sürüklemek yalnızca koordinatları değiştirmeye devam eder.

Kalıcılık, izinler, revizyon seçimi ve kanıt denetimi ana uygulamanın sorumluluğundadır. Görsel bir seçim veya oluşturulmuş bir denklem bir kanıt sertifikası değildir. Doğrulanmış durumu ve tanılamaları ana uygulamadan `renderDetails` ve sıradan Prism bileşenleri aracılığıyla sağlayın.

## Yerinde denklemler {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="tr" />

Satır içi ve blok denklemler doğrudan belge içinde açılır. Bir denkleme tıklayın veya bitişik bir satır içi denkleme ok tuşuyla girin. `Ctrl/Command + Shift + M` satır içi bir denklem ekler. `Escape` veya `Enter` belgeye geri döner; `Shift + Enter` MathLive için kullanılabilir durumda kalır. Sınır ok tuşları formülün dışına çıkar. Ulaşılabilir bir metin komşusu olmayan bir blok denklem, çıkışta düzenlenebilir bir paragraf oluşturur. LaTeX kaynak alanından yapılan düzenlemeler de dahil olmak üzere formül düzenlemeleri, belgenin geri alma/yineleme geçmişine dahil olur.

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

`math.labels` ana uygulama denetimlerini yerelleştirir; `math.locale` MathLive'ın yerel ayarını seçer. MathLive, belge genelinde geçerli bir yerel ayar ve sanal klavye kullanır. Aynı sayfadaki düzenleyiciler uygulamanın yerel ayarını paylaşmalıdır. Ana uygulama, `math.options` aracılığıyla makroları, satır içi kısayolları ve tuş bağlamalarını yapılandırabilir. Bunlar başlangıçta verilen güvenilir ayarlardır: değiştirmek için giriş bileşenini yeniden bağlayın. İçe aktarılan belge metni asla yürütülebilir yapılandırma sağlamaz.

`MathInput` bağımsız olarak da kullanılabilir. Kontrollü `value` ve `onChange` sağlayın; `false` döndürmek düzenlemeyi eşzamanlı olarak reddeder. `onExit` odağı ana uygulamaya geri verir ve `onHistory` geri alma/yineleme işlemlerini işlem geçmişine devreder. `readOnly`, etiketler ve değer reaktif kalır. Taslak depolama ve çakışma çözümlemesi ana uygulamanın sorumluluğundadır.

Görsel motor, ilk düzenlemede yüklenen [MathLive](https://mathlive.io/mathfield/guides/integration/)'dır. Yazı tipleri yerel olarak paketlenir; bileşen CDN varlıkları, ses dosyaları veya bir hesaplama motoru yüklemez. MUI denetimleri ve klavye renkleri Prism temasını devralır. Bir temizleyici, etkin işaretlemeleri ve harici kaynak referanslarını kaldırırken matematiksel düzeni, düzenlenebilir giriş alanını ve yerel SVG simgelerini korur. Görsel yükleme başarısız olursa LaTeX kaynak alanı kullanılabilir durumda kalır.

Dokunulmamış bir blok, satır sonları dahil olmak üzere tam kaynağını korur. Düzenlenen bir blok Markdown/LaTeX olarak serileştirilir; komşu dokunulmamış bloklar bayt düzeyinde birebir aynı kalır. Desteklenmeyen matematik üst verileri kaynağı koruyan blok düzenleyicide kalır. Boş bir görsel yuva açıkça `\placeholder{}` olarak saklanır. Sözdizimi hataları kaynaklarıyla birlikte görünür kalır. Giriş ve belge sınırları, kırpılmış bir ifadeyi kaydetmek yerine değişikliği atomik olarak reddeder.

Bu yalnızca bir gösterim düzenlemesidir. Matematiksel denkliği kanıtlamaz, bir kanıtı doğrulamaz veya sertifika vermez; bu işlemler ana uygulamanın doğrulama hizmetine aittir. Uzunluk sınırları, keyfi LaTeX veya güvenilir kullanıcı tanımlı makrolar için bir süre sınırı oluşturmaz.

### Bilgi graflarında gözlem rozetleri {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` ve `KnowledgeRelation`, isteğe bağlı `badges: readonly KnowledgeBadge[]` kabul eder. Her rozet bir `label` ve isteğe bağlı bir MUI `tone` (`default`, `info`, `success`, `warning`, `error`) içerir. Tuval ve dizin aynı satır kaydırmalı MUI yongalarını oluşturur; rozet metni dizin aramasına dahil edilir. Gözlemlerin güncellenmesi nesne kimliğini, seçimi ve insidans yapısını korur.

Rozetler ana uygulama tarafından sağlanan gözlemlerdir. Prism bir renkten, bir ilişkiden veya başarılı bir yerleşimden kanıt geçerliliği ya da bağımlılık güncelliği çıkarımı yapmaz. Bağımsız boyutları ayrı tutun — örneğin `Judgment verified` ve `Review dependencies` — ve denetçide tam gözlem kimliğini koruyun.
