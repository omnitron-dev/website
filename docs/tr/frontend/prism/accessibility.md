---
id: "tr/frontend/prism/accessibility"
slug: "/tr/docs/frontend/prism/accessibility"
title: "Erişilebilirlik"
description: "Prism ile görme simülasyonu, klavye etkileşimi ve erişilebilir bileşen kurgusu."
locale: "tr"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1bebba442f335ccb"
---

# Erişilebilirlik {#accessibility}

Prism'in erişilebilirlik alt yolu **görme simülasyonu** araçlarını dışa aktarır:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` ve
`VISION_MODE_OPTIONS`. Genel ARIA, atlama bağlantısı (skip-link), odak ve klavye yardımcıları
`@omnitron-dev/prism/core` altında yer alır (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` ve
`useOverlayFocusReturn`). Bileşen erişilebilirliği aynı zamanda uygulamanın sağladığı
etiketlere, semantik yapıya ve odak davranışına da bağlıdır.

## Renk algısını simüle etme {#simulate-colour-perception}

```tsx
import {
  VisionModeProvider, useVisionMode, VISION_MODE_OPTIONS,
  type VisionMode,
} from '@omnitron-dev/prism/accessibility';

function VisionSelector() {
  const { mode, setMode } = useVisionMode();
  return (
    <label>
      Vision simulation
      <select value={mode} onChange={(event) => setMode(event.target.value as VisionMode)}>
        {VISION_MODE_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
      </select>
    </label>
  );
}

export function Preview() {
  return (
    <VisionModeProvider defaultMode="normal" disablePersistence>
      <VisionSelector />
      <p>Review your application controls in each mode.</p>
    </VisionModeProvider>
  );
}
```

Modlar `normal`, `protanopia`, `deuteranopia`, `tritanopia` ve
`achromatopsia` şeklindedir. Hook ayrıca `toggle`, `reset` ve `isFiltered` değerlerini dışa açar.
Sağlayıcı SVG filtrelerini kurar ve seçilen modu genel olarak uygular.
Bunu görünür bir sıfırlama denetimiyle birlikte geliştirme veya önizleme yüzeyinde kullanın.

| Sağlayıcı seçeneği | Anlamı |
| --- | --- |
| `defaultMode` | Kalıcı bir tercih öncelik almadığında kullanılacak başlangıç modu |
| `storageKey` | Kalıcılık anahtarı; varsayılan olarak `prism-vision-mode` |
| `disablePersistence` | Saklanan tercihi okumadan veya yazmadan başlatır |
| `attributeName` | Filtre için kullanılan öznitelik; varsayılan olarak `data-vision` |

Simülasyon, renge bağlı ayrımları bulmaya yardımcı olur. Kontrastı ölçmez,
uyumluluk sağlamaz veya klavye ve yardımcı teknoloji testlerinin
yerini almaz.

## Erişilebilir ekranlar oluşturma {#compose-accessible-screens}

| Yüzey | Uygulama sorumluluğu |
| --- | --- |
| Yalnızca simge içeren eylemler | `aria-label` gibi net bir erişilebilir ad sağlayın; kompakt dairesel simge odak halkaları için [`iconFocusRingProps`](./theme.md#mixins) kullanın |
| Girdi alanları | Etiketleri ve açıklamaları ilişkilendirin; doğrulama hatalarını alana bağlayın |
| İletişim kutuları ve çekmeceler | İlk odağı, Escape davranışını ve odak geri yüklemesini doğrulayın |
| Tablolar ve karşılaştırmalar | Başlıkları koruyun; sıralama durumunu dışa açın, `AdminDataTable` onay kutularını `selectionLabels` ile yerelleştirin, `AdminDataTable`'ın arka plandaki `refreshing` güncellemeleri boyunca (genişletilmiş anahtarlı detay satırlarının içi dahil) ve klavye sayfalama geçişleri boyunca (boş kalan sayfalar dahil) klavye odağını park edip geri yükleyebilmesi için kararlı satır anahtarları (`rowKey` veya `row.id`) sağlayın ve ortak aralıklı sayısal karşılaştırmalar için [`ComparisonScale`](./components.md#table) kullanın |
| Etkileşimli hedefler ve devre dışı denetimler | Breadcrumb bağlantıları `24 × 24` px hedefler uygular; kaydırılabilir `Tabs` bileşenleri odak halkalarının her iki kaydırma kenarında da kesilmemesi için içe dönük odak çerçeveleri (`outlineOffset: -4`) kullanır; `ConfirmDialog`, meşgul durumu bir eylem düğmesini devre dışı bıraktığında `Escape` tuşunun iletişim kutusu içinde kalması için odağı `[role="dialog"]` üzerine taşır; kullanılamayan `Editor` araç çubuğu eylemleri gerçekten devre dışı bırakılır ve Tab sırasında atlanır; `inert` uygulamak için dekoratif [`MapMarker`](./maps.md#mapmarker) etiketlerinde `interactive={false}` ayarlayın |
| Asenkron sonuçlar | Yükleniyor, boş ve hata durumlarını sağlayın; anlamlı değişiklikleri duyurun |
| Durum renkleri | Renge ek olarak metin veya bir simge şekli ekleyin |
| Hareket | Azaltılmış hareket tercihlerine saygı gösterin |

Temel denetimin semantiğiyle başlayın. Bir düğmeyi tıklanabilir bir `div` ile
değiştirmekten kaçının. Özel oluşturucular (renderer) ve yuvalar (slot) varsayılan bir
bileşenin sağladığı semantiği ortadan kaldırabilir; bu nedenle nihai bileşimi mutlaka test edin.

## Menüler ve açılır pencereler {#menus-and-popovers}

`createPrismTheme` veya `PrismProvider` altında menüler, Select açılır listeleri ve
açılır pencereler (popover), `open` değeri `false` olduğunda işaretçi girdisini serbest bırakır. Çıkış
animasyonları DOM içinde tamamlanmaya devam edebilir, ancak komşu bir denetime yapılan
bir sonraki tıklama hemen çalışır. Açık katmanlar MUI'nin dışarı tıklama (click-away) davranışını, klavye
gezinmesini ve odak geri yüklemesini korur. Bir iletişim kutusunun içindeki menüyü kapatmak
üst iletişim kutusunu modal olarak bırakır.

Tetikleyiciyi bağlı (mounted) tutun ve ona erişilebilir bir ad verin. Yerleşik
Escape ve odak geri yükleme davranışını kullanın; bir animasyonu telafi etmek için bunu devre dışı
bırakmak klavye kullanıcılarını sıkışmış durumda bırakabilir. Prism'in `Select`, `TextField` (`select`
ile), `Field.Select` ve tablo sayfalama menüleri ayrıca alanı yeniden bağlamadan (remount) hızlı Escape + yeniden açma
işlemlerinde gezinen (roving) menü odağını seçili seçeneğe sıfırlar. `AdminDataTable` içinde, bir okuma işlemi araya
girerse açık olan herhangi bir portal üzerinden bağlı sayfa başına satır menüsü hemen kapatılır. Bir etkileşimin
görsel olarak anında kaldırılmasını gerektirdiği durumlarda, `@omnitron-dev/prism/ui` üzerinden dışa aktarılan MUI `Menu`
bileşeni, standart genel API'si aracılığıyla `transitionDuration={{ exit: 0 }}` değerini kabul eder.

Seçimden sonraki ilk tıklamayı, hemen yeniden açmayı, Escape ardından Tab kullanımını ve
iletişim kutuları içindeki menüleri test edin. Bir animasyon bitene kadar engellenmiş bir
tıklamayı yeniden deneyen bir test, kaybolan ilk tıklamayı gizleyebilir.

## Doğrulama döngüsü {#verification-loop}

Yalnızca Tab, Shift+Tab, Enter, Space ve Escape tuşlarını kullanarak temsili bir
ekranda gezinin. Her iki temada da görünür odağı kontrol edin, ardından yakınlaştırmayı (zoom) ve dar
bir görünüm alanını (viewport) test edin. Test uygulaması için deponun `pnpm -F @omnitron-dev/prism test:a11y`
paketini çalıştırın ve kendi ekranlarınız için kontroller ekleyin.
Bileşen düzeyindeki örnekler için [React testi](../../testing/react.md) bölümünü okuyun.
