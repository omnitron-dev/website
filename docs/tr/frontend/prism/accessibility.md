---
id: "tr/frontend/prism/accessibility"
slug: "/tr/docs/frontend/prism/accessibility"
title: "Erişilebilirlik"
description: "Prism ile görme simülasyonu, klavye etkileşimi ve erişilebilir bileşen kurgusu."
locale: "tr"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "360d51da6d1ec533"
---

# Erişilebilirlik {#accessibility}

Prism'in erişilebilirlik alt yolu **görme simülasyonu** araçlarını dışa aktarır:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` ve
`VISION_MODE_OPTIONS`. Genel ARIA, atlama bağlantısı (skip-link), odak ve klavye yardımcıları
`@omnitron-dev/prism/core` üzerinde yer alır (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` ve
`useOverlayFocusReturn`). Bileşen erişilebilirliği aynı zamanda uygulamanın sağladığı etiketlere,
anlambilime (semantics) ve odak davranışına da bağlıdır.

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
Sağlayıcı (provider) SVG filtrelerini yükler ve seçili modu genel olarak uygular.
Görünür bir sıfırlama denetimiyle birlikte bir geliştirme veya önizleme yüzeyinde kullanın.

| Sağlayıcı seçeneği | Anlamı |
| --- | --- |
| `defaultMode` | Kalıcı bir tercih öncelik almadığında kullanılacak başlangıç modu |
| `storageKey` | Kalıcılık anahtarı; varsayılan olarak `prism-vision-mode` kullanılır |
| `disablePersistence` | Kayıtlı tercihi okumadan veya yazmadan başlatır |
| `attributeName` | Filtre için kullanılan öznitelik; varsayılan olarak `data-vision` kullanılır |

Simülasyon, renge bağlı ayrımları bulmaya yardımcı olur. Kontrastı ölçmez,
uyumluluk (conformance) sağlamaz ya da klavye ve yardımcı teknoloji testlerinin
yerini tutmaz.

## Erişilebilir ekranlar oluşturma {#compose-accessible-screens}

| Yüzey | Uygulama sorumluluğu |
| --- | --- |
| Yalnızca simge içeren eylemler | `aria-label` gibi açık bir erişilebilir ad sağlayın; kompakt dairesel simge odak halkaları için [`iconFocusRingProps`](./theme.md#mixins) kullanın |
| Girdi alanları | Etiketleri ve açıklamaları ilişkilendirin; doğrulama hatalarını alana bağlayın |
| İletişim kutuları ve çekmeceler | Başlangıç odağını, Escape davranışını ve odak geri yüklemeyi doğrulayın |
| Tablolar ve karşılaştırmalar | Başlıkları koruyun; sıralama durumunu dışa açın, `AdminDataTable` onay kutularını `selectionLabels` ile yerelleştirin, `AdminDataTable`'ın arka plan `refreshing` güncellemeleri boyunca klavye odağını park edip geri yükleyebilmesi için kararlı satır anahtarları (`rowKey` veya `row.id`) sağlayın ve ortak aralıklı sayısal karşılaştırmalar için [`ComparisonScale`](./components.md#table) kullanın |
| Etkileşimli hedefler ve devre dışı denetimler | İçerik haritası (breadcrumb) bağlantıları `24 × 24` px hedefleri zorunlu kılar; kullanılamayan `Editor` araç çubuğu eylemleri gerçekten devre dışı bırakılır ve Tab sırasında atlanır; `inert` uygulamak için dekoratif [`MapMarker`](./maps.md#mapmarker) etiketlerinde `interactive={false}` ayarlayın |
| Eşzamansız (async) sonuçlar | Yükleme, boş ve hata durumlarını sağlayın; anlamlı değişiklikleri duyurun |
| Durum renkleri | Renge ek olarak metin veya bir simge şekli ekleyin |
| Hareket | Azaltılmış hareket (reduced-motion) tercihlerine saygı gösterin |

Temel denetimin anlambilimiyle başlayın. Bir düğmeyi tıklanabilir bir
`div` ile değiştirmekten kaçının. Özel oluşturucular (renderers) ve yuvalar (slots),
varsayılan bir bileşenin sağladığı anlambilimi kaldırabilir; bu nedenle son kompozisyonu mutlaka test edin.

## Menüler ve açılır pencereler {#menus-and-popovers}

`createPrismTheme` veya `PrismProvider` altında menüler, Select açılır listeleri ve
açılır pencereler (popovers), `open` değeri `false` olduğunda işaretçi girdisini serbest bırakır. Çıkış
animasyonları DOM'da tamamlanmaya devam edebilir, ancak komşu bir denetime yapılan bir sonraki tıklama
anında çalışır. Açık katmanlar (overlays), MUI'nin dışarı tıklama (click-away) davranışını, klavye
gezinmesini ve odak geri yüklemesini korur. Bir iletişim kutusunun içindeki menüyü kapatmak,
üst iletişim kutusunu modal olarak bırakır.

Tetikleyiciyi bağlı (mounted) tutun ve ona erişilebilir bir ad verin. Yerel
Escape ve odak geri yükleme davranışını kullanın; bir animasyonu telafi etmek için
bunu devre dışı bırakmak klavye kullanıcılarını odak dışında mahsur bırakabilir. Prism'in `Select`, `TextField` (`select` ile), `Field.Select` ve tablo sayfalama menüleri de alanı yeniden bağlamadan (remount)
hızlı Escape + yeniden açma durumunda gezinen menü odağını seçili seçeneğe sıfırlar.
Bir etkileşimin anında görsel olarak kaldırılmasını gerektirdiği durumlarda,
`@omnitron-dev/prism/ui` üzerinden dışa aktarılan MUI `Menu`, olağan genel API'si aracılığıyla
`transitionDuration={{ exit: 0 }}` değerini kabul eder.

Seçimden sonraki ilk tıklamayı, hemen yeniden açmayı, Escape ardından
Tab tuşuna basmayı ve iletişim kutuları içindeki menüleri test edin. Engellenen bir tıklamayı
animasyon bitene kadar yeniden deneyen bir test, kaybolan bir ilk tıklamayı gizleyebilir.

## Doğrulama döngüsü {#verification-loop}

Temsili bir ekranda yalnızca Tab, Shift+Tab, Enter, Space
ve Escape tuşlarını kullanarak gezinin. Her iki temada da görünür odağı kontrol edin, ardından yakınlaştırmayı ve dar bir
görünüm alanını (viewport) test edin. Test uygulaması için deponun `pnpm -F @omnitron-dev/prism test:a11y`
paketini çalıştırın ve kendi ekranlarınız için kontroller ekleyin.
Bileşen düzeyindeki örnekler için [React testi](../../testing/react.md) sayfasını okuyun.
