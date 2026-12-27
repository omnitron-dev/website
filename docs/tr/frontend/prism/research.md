---
sidebar_position: 12
id: "tr/frontend/prism/research"
slug: "/tr/docs/frontend/prism/research"
title: "Araştırma çalışma alanları"
description: "Ortak bir MUI temasıyla bilimsel belgeler, blok düzenleme ve tipli bilgi grafları."
locale: "tr"
canonicalId: "frontend/prism/research"
canonicalSha256: "4ec683dfd0b30f75"
---

# Araştırma çalışma alanları {#research-workspaces}

Prism, araştırma uygulamaları için bağımsız olarak bir araya getirilebilen bileşenler sunar:

| Bileşen | İçe aktarma | Sorumluluk |
| --- | --- | --- |
| `ResearchDocument` | `@omnitron-dev/prism/components/research` | Markdown, denklemler, diyagramlar, kaynak üst verileri ve kayıtlı etkileşimli blokları işler |
| `ResearchEditor` | `@omnitron-dev/prism/components/research-editor` | Bilimsel blokları düzenler ve birebir kaynak anlık görüntüsü sunar |
| `MathInput` | `@omnitron-dev/prism/components/research-editor` | LaTeX'i yerinde görsel olarak veya kaynak alanı üzerinden düzenler |
| `KnowledgeGraph` | `@omnitron-dev/prism/components/knowledge-graph` | Varlıkları ve tipli ilişkileri bir graf veya aranabilir dizin üzerinden inceler |

Her bileşen için ilgili `styles.css` alt yolunu içe aktarın. Bileşenleri
uygulamanın Prism teması altında işleyin. Düğmeler, arama alanları, ekleme
iletişim kutuları ve blok menüleri MUI kullanır; bu nedenle uygulama bileşeni
geçersiz kılmaları ve yerel ayarlar çalışma alanı içinde de geçerli olur.

`parseResearchMarkdown`, bir denklem işleyici yüklemeden satır içi ve blok
denklemleri tanır. Açık `{#id}` başlık çapaları ve ad alanlı `#fragment`
bağlantıları bildiren belgeleri işlerken `ResearchDocument` veya
`parseResearchMarkdown` bileşenine `sourceProfile="docusaurus"` geçin
(varsayılan `'research'` profili başlıkları olduğu gibi ele alır). Okuyucu ve
düzenleyici, Prism'in bildirilen KaTeX bağımlılığı üzerinden işlenir; Markdown
belirteçleştiricisi Prism ile birlikte gelir. Tüketicilerin ikinci bir
işleyici sürümünü geçersiz kılması gerekmez. Diyagramlar doğal genişliklerine
kadar ortalanır ve dar ekranlarda yatay kaydırmadan önce %75 oranında küçülür;
özel işleyiciler `@omnitron-dev/prism/components/doc-layout` altındaki
`diagramMediaStyle(viewBox, fit)` ve `useDiagramFontRevision(fontFamily)`
aracılığıyla aynı boyutlandırmayı paylaşabilir.

## Tek bir görsel sistem {#one-visual-system}

<PrismExample example="research-editor" deferred="true" hydrate="visible" locale="tr" />

Renkler `theme.palette` içinden; düzenleyici ve graf köşe yarıçapları ise
`theme.shape.borderRadius` içinden gelir. Genel `button` veya `input` CSS'i
eklemek yerine bunları [Prism teması](./theme.md) üzerinden geçersiz kılın.
Bilimsel bileşenler ayrıca kalıtılan iki CSS değişkeni sunar:

```css
.research-workspace {
  --prism-border-width: 1px;
  --prism-focus-width: 2px;
}
```

İlki yapısal sınırları kontrol eder. İkincisi klavye odağını ve düzenleyicinin
ekleme göstergesini kontrol eder. Seçim, yerleşimi kaydırmadan rengi değiştirir.
React Flow düğümleri, kontrolleri, kenarları ve aranabilir dizin aynı paleti
devralır. Yerel tuval kontrolleri grafla sınırlı kalır.

`className` ve `sx` örnek bazında bileşime olanak tanır. Graf ve düzenleyici
etiketleri yapılandırılabilir; kontrollerini yerelleştirmek için bir `labels`
nesnesi geçin. Bir grafın `renderDetails` yuvası, Prism'i uygulamanın arka ucuna
bağlamadan uygulamaya özgü revizyon ve doğrulama bilgileri içerebilir.

## Belge ve bilgi semantiğini ayrı tutun {#keep-document-and-knowledge-semantics-separate}

<PrismExample example="knowledge-graph" deferred="true" hydrate="visible" locale="tr" />

`ResearchEditor`, `initialSource` alır. `onChange` geri çağrısı bir
`ResearchSnapshot` iletir; birebir güncel kaynağı elde etmek için `getSource()`
çağrısı yapın. Zorunlu `ResearchEditorHandle.getSnapshot()` çağrısı, iletilen
son işlem dahil aynı durumu okur. Farklı bir sürüm yüklerken React anahtarını
değiştirin veya mevcut bir taslağı değiştirmeden önce açıkça uzlaştırın.
`readOnly`, contenteditable yüzeyinin kendisinde düzenlemeyi devre dışı bırakır.

Kayıtlı bilimsel bileşenler açık tür/sürüm girdileri kullanır. Bir belge yeni
çalıştırılabilir bileşenlere yetki veremez. Desteklenmeyen kaynak blokları
korunur ve ana uygulamanın bileşen kayıt defterini değiştirmek taslağı atmaz.

`KnowledgeGraph`, kararlı varlık ve ilişki kimliklerine sahip
`KnowledgeGraphData` alır. İlişkilerin sıralı giriş/çıkış portları vardır:
rastgele ikili kenarlara düzleştirilmezler. Bileşen, projeksiyondan önce
referansları doğrular ve görüntülenen komşuluğu `visibleBudget` ile sınırlar.
Atlanan ilişkiler açıkça sayılır. Sürükleme, `onLayoutChange` aracılığıyla görsel
koordinatları değiştirir; bilgi ilişkisini değiştirmez.

Kenar rolleri, düğüm sınırlarından da kaçınan çakışmasız etiket kutularıyla
birlikte ölçülür ve yerleştirilir. Noktalı kılavuz çizgiler, yerinden kaydırılmış
etiketlerle ilişkiyi korur; tekrarlanan roller asla birleştirilmez.
`edgeLabelGap` ve `edgeLabelMaxWidth` boşlukları ve satır kaydırmayı
yapılandırır. Görünüme sığdırma, etiket kapsamını da içerir. Bir çizgiye tıklamak
ilişkiyi seçer; sürükleme yalnızca koordinatları değiştirmeye devam eder. Grafı
genişletmek, erişilebilir adı görünür graf başlığından (`labels.title`) gelen
tam ekran bir iletişim kutusu açar ve Escape'e veya Daralt düğmesine basmak
klavye odağını satır içi Genişlet düğmesine (`labels.expand` /
`labels.collapse`) geri döndürür.

Kalıcılık, izinler, revizyon seçimi ve kanıt denetimi ana uygulamaya aittir.
Görsel bir seçim veya işlenmiş bir denklem kanıt sertifikası değildir.
Doğrulanmış durumu ve tanılamaları ana uygulamadan `renderDetails` ve standart
Prism bileşenleri aracılığıyla sağlayın.

## Yerinde denklemler {#equations-in-place}

<PrismExample example="research-document" deferred="true" hydrate="visible" locale="tr" />

Satır içi ve blok denklemler belgenin içinde açılır. Bir denkleme tıklayın veya
bitişik bir satır içi denkleme ok tuşuyla girin. `Ctrl/Command + Shift + M` satır
içi denklem ekler. `Escape` veya `Enter` belgeye geri döner; `Shift + Enter`
MathLive için kullanılabilir kalır. Sınır okları formülün dışına çıkar.
Erişilebilir bir metin komşusu olmayan bir blok denklem, çıkışta düzenlenebilir
bir paragraf oluşturur. LaTeX kaynak alanından yapılan düzenlemeler dahil olmak
üzere formül düzenlemeleri belgenin geri al/yinele geçmişine katılır.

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

`math.labels` ana uygulama kontrollerini yerelleştirir; `math.locale` ise
MathLive'ın yerel ayarını seçer. MathLive belge çapında bir yerel ayar ve sanal
klavye kullanır. Aynı sayfadaki düzenleyiciler uygulamanın yerel ayarını
paylaşmalıdır. Ana uygulama `math.options` aracılığıyla makroları, satır içi
kısayolları ve tuş bağlamalarını yapılandırabilir. Bunlar başlangıçta verilen
güvenilir ayarlardır: değiştirmek için girişi yeniden bağlayın. İçe aktarılan
belge metni asla çalıştırılabilir yapılandırma sağlamaz.

`MathInput` bağımsız olarak da kullanılabilir. Kontrollü `value` ve `onChange`
sağlayın; `false` döndürmek düzenlemeyi eşzamanlı olarak reddeder. `onExit` odağı
ana uygulamaya geri verir ve `onHistory` geri al/yinele işlemlerini onun işlem
geçmişine devreder. `readOnly`, etiketler ve değer reaktif kalır. Taslak
depolama ve çakışma çözümü ana uygulamaya aittir.

Görsel motor, ilk düzenlemede yüklenen
[MathLive](https://mathlive.io/mathfield/guides/integration/)'dır. Yazı tipleri
yerel olarak paketlenir; bileşen CDN varlıkları, ses dosyaları veya bir hesaplama
motoru yüklemez. MUI kontrolleri ve klavye renkleri Prism temasını devralır. Bir
temizleyici, etkin işaretlemeyi ve harici kaynak referanslarını kaldırırken
matematiksel yerleşimi, düzenlenebilir giriş alanını ve yerel SVG simgelerini
korur. Görsel yükleme başarısız olursa LaTeX kaynak alanı kullanılabilir kalır.

Dokunulmamış bir blok, satır sonları dahil birebir kaynağını korur. Düzenlenmiş
bir blok Markdown/LaTeX olarak serileştirilir; komşu dokunulmamış bloklar bayt
düzeyinde özdeş kalır. Desteklenmeyen matematik üst verileri, kaynağı koruyan
blok düzenleyicide kalır. Boş bir görsel yuva açıkça `\placeholder{}` olarak
saklanır. Sözdizimi hataları kaynaklarıyla birlikte görünür kalır. Giriş ve
belge sınırları, kesilmiş bir ifadeyi kaydetmek yerine değişikliği atomik olarak
reddeder.

Bu bir gösterim düzenlemesidir. Matematiksel eşdeğerlik kurmaz, bir kanıtı
doğrulamaz veya sertifika vermez; bu işlemler ana uygulamanın doğrulama
servisine aittir. Uzunluk sınırları, keyfi LaTeX veya güvenilir kullanıcı
tanımlı makrolar için bir zaman sınırı belirlemez.

### Bilgi graflarında gözlem rozetleri {#observation-badges-in-knowledge-graphs}

`KnowledgeEntity` ve `KnowledgeRelation` isteğe bağlı `badges: readonly KnowledgeBadge[]`
kabul eder. Her rozetin bir `label` değeri ve isteğe bağlı bir MUI `tone`
(`default`, `info`, `success`, `warning`, `error`) değeri vardır. Tuval ve dizin
aynı satır kaydıran MUI çiplerini işler; rozet metni dizin aramasına katılır.
Gözlemleri güncellemek nesne kimliğini, seçimi ve insidans yapısını korur.

Rozetler ana uygulama tarafından sağlanan gözlemlerdir. Prism bir renkten, bir
ilişkiden veya başarılı bir yerleşimden kanıt geçerliliği ya da bağımlılık
güncelliği çıkarmaz. Örneğin `Judgment verified` ve `Review dependencies` gibi
bağımsız boyutları ayrı tutun ve denetçide birebir gözlem kimliğini koruyun.
