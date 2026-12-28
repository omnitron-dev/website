---
id: "tr/frontend/prism/accessibility"
slug: "/tr/docs/frontend/prism/accessibility"
title: "Erişilebilirlik"
description: "Prism ile görme simülasyonu, klavye etkileşimi ve erişilebilir bileşen oluşturma."
locale: "tr"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "1aff8a8989a7b0ee"
---

# Erişilebilirlik {#accessibility}

Prism'in erişilebilirlik alt yolu (subpath) **görme simülasyonu** araçlarını
dışa aktarır: `VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` ve
`VISION_MODE_OPTIONS`. Genel ARIA, içerik atlama bağlantısı (skip-link), odak
ve klavye yardımcıları `@omnitron-dev/prism/core` üzerinde yer alır (`SkipLink`,
`srOnly`, `focusVisibleStyles`, `announceToScreenReader`, `ARIA_LABELS`,
`generateAriaId`, `combineAriaDescribedBy`, `getAriaExpanded`,
`handleListKeyDown` ve `useOverlayFocusReturn`). Bileşen erişilebilirliği aynı
zamanda uygulamanın sağladığı etiketlere, anlambilime (semantics) ve odak
davranışına da bağlıdır.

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
`achromatopsia` şeklindedir. Hook ayrıca `toggle`, `reset` ve `isFiltered`
üyelerini de sunar. Sağlayıcı (provider), SVG filtreleri yükler ve seçilen
modu genel olarak uygular. Bunu, görünür bir sıfırlama denetimiyle birlikte bir
geliştirme veya önizleme arayüzünde kullanın.

| Sağlayıcı seçeneği | Anlamı |
| --- | --- |
| `defaultMode` | Kalıcı bir tercih öncelikli olmadığında kullanılan başlangıç modu |
| `storageKey` | Kalıcılık anahtarı; varsayılan olarak `prism-vision-mode` değerini alır |
| `disablePersistence` | Kayıtlı tercihi okumadan veya yazmadan başlatır |
| `attributeName` | Filtre için kullanılan öznitelik; varsayılan olarak `data-vision` değerini alır |

Simülasyon, renge bağlı ayrımları tespit etmeye yardımcı olur. Kontrast ölçümü
yapmaz, standartlara uyumluluğu doğrulamaz veya klavye ve yardımcı teknoloji
testlerinin yerini almaz.

## Erişilebilir ekranlar oluşturma {#compose-accessible-screens}

| Yüzey | Uygulama sorumluluğu |
| --- | --- |
| Yalnızca simge içeren eylemler | `aria-label` gibi net bir erişilebilir ad sağlayın |
| Giriş alanları | Etiketleri ve açıklamaları ilişkilendirin; doğrulama hatalarını alana bağlayın |
| İletişim kutuları ve çekmeceler | İlk odağı, Escape davranışını ve odak geri yüklemeyi doğrulayın |
| Tablolar | Başlıkları koruyun; sıralama durumunu sunun ve satır eylemlerini etiketleyin |
| Asenkron sonuçlar | Yükleniyor, boş ve hata durumlarını sağlayın; anlamlı değişiklikleri duyurun |
| Durum renkleri | Renge ek olarak metin veya simge şekli ekleyin |
| Hareket (Motion) | Azaltılmış hareket (reduced-motion) tercihlerine uyun |

Temel denetimin anlambilimiyle (semantics) başlayın. Bir düğmeyi tıklanabilir
bir `div` ile değiştirmekten kaçının. Özel oluşturucular (renderers) ve
yuvalar (slots), varsayılan bir bileşenin sağladığı anlambilimi kaldırabilir;
bu nedenle nihai bileşimi mutlaka test edin.

## Menüler ve açılır pencereler {#menus-and-popovers}

`createPrismTheme` veya `PrismProvider` altında menüler, Select açılır
listeleri ve popover bileşenleri, `open` değeri `false` olduğunda işaretçi
girdisini (pointer input) serbest bırakır. Çıkış animasyonları DOM içinde
tamamlanmaya devam edebilir, ancak komşu bir denetime yapılan bir sonraki
tıklama hemen çalışır. Açık katmanlar (overlays), MUI'nin dışarı tıklama
(click-away) davranışını, klavye gezinmesini ve odak geri yüklemesini korur.
Bir iletişim kutusu içindeki menüyü kapatmak, üst iletişim kutusunu modal
olarak bırakır.

Tetikleyiciyi DOM'da bağlı (mounted) tutun ve erişilebilir bir ad verin. Yerleşik
Escape ve odak geri yükleme davranışını kullanın; bir animasyonu telafi etmek
için bunu devre dışı bırakmak klavye kullanıcılarını mahsur bırakabilir. Bir
etkileşimin anında görsel olarak kaldırılmasını gerektirdiği durumlarda,
`@omnitron-dev/prism/ui` paketinden dışa aktarılan MUI `Menu` bileşeni,
standart herkese açık API'si üzerinden `transitionDuration={{ exit: 0 }}`
değerini kabul eder.

Seçimden sonraki ilk tıklamayı, hemen yeniden açmayı, Escape ardından Tab
tuşunu ve iletişim kutuları içindeki menüleri test edin. Bir animasyon bitene
kadar engellenen bir tıklamayı yeniden deneyen bir test, kaybolan ilk tıklamayı
gizleyebilir.

## Doğrulama döngüsü {#verification-loop}

Temsili bir ekranda yalnızca Tab, Shift+Tab, Enter, Space ve Escape tuşlarını
kullanarak gezinin. Her iki temada da görünür odağı kontrol edin, ardından
yakınlaştırmayı ve dar bir görünüm alanını (viewport) test edin. Test
uygulaması için deponun `pnpm -F @omnitron-dev/prism test:a11y` paketini
çalıştırın ve kendi ekranlarınız için kontroller ekleyin. Bileşen düzeyindeki
örnekler için [React testi](../../testing/react.md) belgesini okuyun.
