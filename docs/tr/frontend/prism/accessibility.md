---
id: "tr/frontend/prism/accessibility"
slug: "/tr/docs/frontend/prism/accessibility"
title: "Erişilebilirlik"
description: "Prism ile görme simülasyonu, klavye etkileşimi ve erişilebilir bileşen kurgusu."
locale: "tr"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "caa8a2526259d517"
---

# Erişilebilirlik {#accessibility}

Prism'in accessibility alt yolu **görme simülasyonu** araçlarını dışa aktarır:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` ve
`VISION_MODE_OPTIONS`. Genel ARIA, atlama bağlantısı (skip-link), odak ve klavye yardımcıları
`@omnitron-dev/prism/core` üzerinde yer alır (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` ve
`useOverlayFocusReturn`). Bileşen erişilebilirliği aynı zamanda uygulamanın sağladığı etiketlere,
anlamsal yapıya ve odak davranışına da bağlıdır.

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
`achromatopsia` şeklindedir. Hook ayrıca `toggle`, `reset` ve `isFiltered` öğelerini de sunar.
Sağlayıcı (provider) SVG filtrelerini kurar ve seçilen modu genel olarak uygular.
Görünür bir sıfırlama denetimiyle birlikte geliştirme veya önizleme arayüzünde kullanın.

| Sağlayıcı seçeneği | Anlamı |
| --- | --- |
| `defaultMode` | Kalıcı bir tercih öncelikli olmadığında kullanılan başlangıç modu |
| `storageKey` | Kalıcılık anahtarı; varsayılan olarak `prism-vision-mode` değerini alır |
| `disablePersistence` | Kayıtlı tercihi okumadan veya yazmadan başlar |
| `attributeName` | Filtre için kullanılan öznitelik; varsayılan olarak `data-vision` değerini alır |

Simülasyon, renge bağlı ayrımları tespit etmeye yardımcı olur. Kontrastı ölçmez,
uyumluluğu kanıtlamaz ve klavye ile yardımcı teknoloji testlerinin yerini almaz.

## Erişilebilir ekranlar oluşturma {#compose-accessible-screens}

| Yüzey | Uygulama sorumluluğu |
| --- | --- |
| Yalnızca simge içeren eylemler | `aria-label` gibi net bir erişilebilir ad sağlayın; kompakt dairesel simge odak halkaları için [`iconFocusRingProps`](./theme.md#mixins) kullanın |
| Giriş alanları | Etiketleri ve açıklamaları ilişkilendirin; doğrulama hatalarını alana bağlayın |
| İletişim kutuları ve çekmeceler | Başlangıç odağını, Escape davranışını ve odak geri yüklemesini doğrulayın; geçici `Drawer` bileşenleri görünür `title` üzerinden `aria-labelledby` özniteliğini otomatik olarak bağlar, yerelleştirilmiş `closeLabel` değerini destekler, `44 × 44` px boyutunda bir kapatma düğmesini zorunlu kılar ve `useOverlayFocusReturn` aracılığıyla sıralı bir `fallbackFocusRef` dizisi kabul eder (`visualViewport`, kırpan kaydırma kapsayıcıları ve yapışkan çakışmalar kontrol edilerek) |
| Tablolar ve karşılaştırmalar | Başlıkları koruyun; sıralama durumunu dışa açın, `AdminDataTable` onay kutularını `selectionLabels` ile yerelleştirin, bir satır ayrıntı çekmecesi yenilemeler/boş durumlar boyunca kalıcı bir odak yedeğine ihtiyaç duyduğunda `viewportRef` geçirin, `AdminDataTable` bileşeninin arka plandaki `refreshing` güncellemeleri (genişletilmiş anahtarlı ayrıntı satırlarının içi dahil) ve sayfalama geçişleri (boş kalan sayfalar dahil) boyunca klavye odağını koruyabilmesi için kararlı satır anahtarları (`rowKey` veya `row.id`) sağlayın, kırpılmış `:focus-visible` denetimlerinin otomatik yatay görünürlüğünden ve %200 metin boyutunda satır kaydıran toplu eylemlerden yararlanın ve paylaşılan aralıklı sayısal karşılaştırmalar için [`ComparisonScale`](./components.md#table) kullanın |
| Etkileşimli hedefler ve devre dışı denetimler | İçerik yolu (breadcrumb) bağlantıları `24 × 24` px hedefleri zorunlu kılar; kaydırılabilir `Tabs` bileşenleri içe gömülü odak çerçeveleri (`outlineOffset: -4`) kullanır ve odak başka bir yere taşınırsa ertelenmiş kapatma odak geri yüklemesini iptal eder; `ConfirmDialog`, `busy` veya `disabled` odaktaki eylem düğmesini devre dışı bıraktığında `Escape` tuşunun iletişim kutusu içinde kalması için odağı `[role="dialog"]` üzerine taşır; `FilterToolbar`, mantıksal çiplerde `aria-pressed` ve sayısal aralıklarda `<fieldset>`/`<legend>` sınırlarını sunar; `DurationPicker`, geçersiz taslakları `onValidityChange` ve `role="alert"` aracılığıyla bildirir; kullanılamayan `Editor` araç çubuğu eylemleri gerçekten devre dışı bırakılır ve Tab sırasında atlanır; `inert` uygulamak için dekoratif [`MapMarker`](./maps.md#mapmarker) etiketlerinde `interactive={false}` ayarlayın |
| Eşzamansız sonuçlar | Yükleniyor, boş ve hata durumlarını sağlayın; anlamlı değişiklikleri duyurun |
| Durum renkleri | Renge ek olarak metin veya bir simge şekli ekleyin |
| Hareket | Azaltılmış hareket tercihlerine saygı gösterin (`prefers-reduced-motion: reduce` altında `FormAlert` `autoScroll` değeri `'instant'` olur ve geçici `Drawer`, `transitionDuration={0}` kullanır) |

Temel denetimin anlamsal yapısıyla başlayın. Bir düğmeyi tıklanabilir bir
`div` ile değiştirmekten kaçının. Özel oluşturucular (renderer) ve yuvalar (slot),
varsayılan bir bileşenin sağladığı anlamsal özellikleri kaldırabilir; bu nedenle nihai bileşimi test edin.

## Menüler ve açılır pencereler {#menus-and-popovers}

`createPrismTheme` veya `PrismProvider` altında menüler, Select açılır listeleri ve
açılır pencereler (popover), `open` değeri `false` olduğunda işaretçi girişini serbest bırakır.
Çıkış animasyonları DOM'da tamamlanmaya devam etse bile komşu bir denetime yapılan bir sonraki tıklama
anında çalışır. Açık katmanlar MUI'nin dışarı tıklama (click-away) davranışını, klavye
gezintisini ve odak geri yüklemesini korur. Bir iletişim kutusunun içindeki menüyü kapatmak,
üst iletişim kutusunu modal olarak bırakır.

Tetikleyiciyi bağlı (mounted) tutun ve ona erişilebilir bir ad verin. Yerleşik
Escape ve odak geri yükleme davranışını kullanın; bir animasyonu telafi etmek için bunu devre dışı bırakmak
klavye kullanıcılarını mahsur bırakabilir. Prism'in `Select`, `TextField` (`select`
ile), `Field.Select`, `DurationPicker` birim seçicisi ve tablo sayfalama
menüleri ayrıca alanı yeniden bağlamadan (remount) hızlı Escape + yeniden açma işlemlerinde
gezici menü odağını seçili seçeneğe sıfırlar. `AdminDataTable` içinde, bir okuma işlemi
kesintiye uğratırsa açık olan herhangi bir portallı sayfa başına satır menüsü
hemen kapatılır. Bir etkileşimin anında görsel olarak kaldırılmasını gerektirdiği durumlarda,
`@omnitron-dev/prism/ui` üzerinden dışa aktarılan MUI `Menu` bileşeni,
standart herkese açık API'si aracılığıyla `transitionDuration={{ exit: 0 }}` kabul eder.

Seçimden sonraki ilk tıklamayı, anında yeniden açmayı, Escape ardından Tab tuşunu
ve iletişim kutularının içindeki menüleri test edin. Bir animasyon bitene kadar engellenen bir
tıklamayı yeniden deneyen bir test, kaybolan ilk tıklamayı gizleyebilir.

## Doğrulama döngüsü {#verification-loop}

Temsili bir ekranda yalnızca Tab, Shift+Tab, Enter, Space ve Escape tuşlarını kullanarak
gezinin. Her iki temada da görünür odağı kontrol edin, ardından yakınlaştırmayı ve dar bir
görünüm alanını (viewport) test edin. Test uygulaması için deponun `pnpm -F @omnitron-dev/prism test:a11y`
paketini çalıştırın ve kendi ekranlarınız için kontroller ekleyin.
Bileşen düzeyindeki örnekler için [React testi](../../testing/react.md) bölümünü okuyun.
