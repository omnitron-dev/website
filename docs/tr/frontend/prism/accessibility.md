---
id: "tr/frontend/prism/accessibility"
slug: "/tr/docs/frontend/prism/accessibility"
title: "Erişilebilirlik"
description: "Prism ile görme simülasyonu, klavye etkileşimi ve erişilebilir bileşen oluşturma."
locale: "tr"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "aebb3284f0d9240b"
---

# Erişilebilirlik {#accessibility}

Prism'in erişilebilirlik alt yolu, **görme simülasyonu** araçlarını dışa aktarır:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` ve
`VISION_MODE_OPTIONS`. Genel ARIA, atlama bağlantısı (skip-link), odak ve klavye yardımcıları
`@omnitron-dev/prism/core` üzerinde yer alır (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` ve
`useOverlayFocusReturn`). Bileşen erişilebilirliği ayrıca uygulama tarafından sağlanan
etiketlere, anlamsal yapıya ve odak davranışına da bağlıdır.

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
`achromatopsia` şeklindedir. Hook ayrıca `toggle`, `reset` ve `isFiltered` değerlerini de sunar.
Sağlayıcı, SVG filtrelerini kurar ve seçilen modu genel olarak uygular.
Bunu, görünür bir sıfırlama kontrolü bulunan bir geliştirme veya önizleme yüzeyinde kullanın.

| Sağlayıcı seçeneği | Anlamı |
| --- | --- |
| `defaultMode` | Kalıcı bir tercih öncelik almadığında kullanılan başlangıç modu |
| `storageKey` | Kalıcılık anahtarı; varsayılan olarak `prism-vision-mode` |
| `disablePersistence` | Kayıtlı tercihi okumadan veya yazmadan başlar |
| `attributeName` | Filtre için kullanılan öznitelik; varsayılan olarak `data-vision` |

Simülasyon, renge bağlı ayrımları tespit etmeye yardımcı olur. Kontrastı ölçmez,
uyumluluğu garanti etmez veya klavye ve yardımcı teknoloji testlerinin
yerini tutmaz.

## Erişilebilir ekranlar oluşturma {#compose-accessible-screens}

| Yüzey | Uygulama sorumluluğu |
| --- | --- |
| Yalnızca simge içeren eylemler | `aria-label` gibi net bir erişilebilir ad sağlayın; kompakt dairesel simge odak halkaları için [`iconFocusRingProps`](./theme.md#mixins) kullanın |
| Giriş alanları | Etiketleri ve açıklamaları ilişkilendirin; doğrulama hatalarını ilgili alana bağlayın |
| İletişim kutuları ve çekmeceler | İlk odağı, Escape davranışını ve odak geri yüklemesini doğrulayın |
| Tablolar ve karşılaştırmalar | Başlıkları koruyun; sıralama durumunu dışa aktarın, `AdminDataTable` onay kutularını `selectionLabels` ile yerelleştirin ve ortak aralıklı sayısal karşılaştırmalar için [`ComparisonScale`](./components.md#table) kullanın |
| Etkileşimli hedefler ve devre dışı kontroller | Breadcrumb bağlantıları `24 × 24` px hedefler uygular; kullanılamayan `Editor` araç çubuğu eylemleri gerçekten devre dışı bırakılır ve Tab sırasında atlanır; `inert` uygulamak için dekoratif [`MapMarker`](./maps.md#mapmarker) etiketlerinde `interactive={false}` ayarlayın |
| Eşzamansız sonuçlar | Yükleme, boş ve hata durumları sağlayın; anlamlı değişiklikleri duyurun |
| Durum renkleri | Renge ek olarak metin veya bir simge şekli ekleyin |
| Hareket | Azaltılmış hareket tercihlerine saygı gösterin |

Temel kontrolün anlamsal yapısıyla başlayın. Bir düğmeyi tıklanabilir bir `div` ile
değiştirmekten kaçının. Özel oluşturucular ve yuvalar, varsayılan bir bileşenin
sağladığı anlamsal yapıyı kaldırabilir; bu nedenle nihai bileşimi test edin.

## Menüler ve popover'lar {#menus-and-popovers}

`createPrismTheme` veya `PrismProvider` altında menüler, Select açılır listeleri ve
popover'lar, `open` değeri `false` olduğunda işaretçi girdisini serbest bırakır. Çıkış
animasyonları DOM'da tamamlanmaya devam edebilir, ancak komşu bir kontrole yapılan sonraki tıklama
anında çalışır. Açık katmanlar MUI'nin dışarı tıklama (click-away) davranışını, klavye
gezinmesini ve odak geri yüklemesini korur. Bir iletişim kutusu içindeki menüyü kapatmak,
üst iletişim kutusunu modal olarak bırakır.

Tetikleyiciyi DOM'da bağlı tutun ve ona erişilebilir bir ad verin. Yerleşik
Escape ve odak geri yükleme davranışını kullanın; bir animasyonu telafi etmek için bunu devre dışı
bırakmak klavye kullanıcılarını mahsur bırakabilir. Bir etkileşimin anında görsel olarak
kaldırılmasını gerektirdiği durumlarda, `@omnitron-dev/prism/ui` içinden dışa aktarılan MUI `Menu`,
standart genel API'si üzerinden `transitionDuration={{ exit: 0 }}` özelliğini kabul eder.

Seçimden sonraki ilk tıklamayı, anında yeniden açmayı, Escape'in ardından Tab tuşuna basmayı
ve iletişim kutuları içindeki menüleri test edin. Bir animasyon bitene kadar engellenen bir tıklamayı
yeniden deneyen bir test, kaybolan ilk tıklamayı gizleyebilir.

## Doğrulama döngüsü {#verification-loop}

Temsili bir ekranda yalnızca Tab, Shift+Tab, Enter, Space ve Escape tuşlarını kullanarak
gezinin. Her iki temada da görünür odağı kontrol edin, ardından yakınlaştırmayı ve dar bir
görünüm alanını test edin. Test uygulaması için deponun `pnpm -F @omnitron-dev/prism test:a11y`
paketini çalıştırın ve kendi ekranlarınız için kontroller ekleyin.
Bileşen düzeyindeki örnekler için [React testi](../../testing/react.md) belgesini okuyun.
