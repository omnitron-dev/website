---
id: "tr/frontend/prism/accessibility"
slug: "/tr/docs/frontend/prism/accessibility"
title: "Erişilebilirlik"
description: "Prism ile görme simülasyonu, klavye etkileşimi ve erişilebilir bileşen oluşturma."
locale: "tr"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "7ea2510cdfa788ee"
---

# Erişilebilirlik {#accessibility}

Prism'in erişilebilirlik alt yolu **görme simülasyonu** araçlarını dışa aktarır:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` ve
`VISION_MODE_OPTIONS`. Genel bir ARIA yardımcı kütüphanesi dışa aktarmaz.
Bileşen erişilebilirliği ayrıca uygulamanın sağladığı etiketlere, anlamsal
yapıya ve odak davranışına bağlıdır.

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
üyelerini sunar. Sağlayıcı SVG filtrelerini kurar ve seçilen modu genel
olarak uygular. Bunu görünür bir sıfırlama denetimine sahip bir geliştirme
veya önizleme yüzeyinde kullanın.

| Sağlayıcı seçeneği | Anlamı |
| --- | --- |
| `defaultMode` | Kalıcı bir tercih öncelikli olmadığında kullanılan başlangıç modu |
| `storageKey` | Kalıcılık anahtarı; varsayılanı `prism-vision-mode` |
| `disablePersistence` | Saklanan tercihi okumadan veya yazmadan başlar |
| `attributeName` | Filtre için kullanılan öznitelik; varsayılanı `data-vision` |

Simülasyon, renge bağımlı ayrımları bulmaya yardımcı olur. Kontrastı ölçmez,
uyumluluğu kanıtlamaz veya klavye ve yardımcı teknoloji testlerinin yerini
almaz.

## Erişilebilir ekranlar oluşturma {#compose-accessible-screens}

| Yüzey | Uygulama sorumluluğu |
| --- | --- |
| Yalnızca simge içeren eylemler | `aria-label` gibi net bir erişilebilir ad sağlayın |
| Girdi alanları | Etiketleri ve açıklamaları ilişkilendirin; doğrulama hatalarını alana bağlayın |
| İletişim kutuları ve çekmeceler | Başlangıç odağını, Escape davranışını ve odak geri yüklemeyi doğrulayın |
| Tablolar | Başlıkları koruyun; sıralama durumunu gösterin ve satır eylemlerini etiketleyin |
| Asenkron sonuçlar | Yükleniyor, boş ve hata durumlarını sağlayın; anlamlı değişiklikleri duyurun |
| Durum renkleri | Renge ek olarak metin veya bir simge şekli ekleyin |
| Hareket | Azaltılmış hareket tercihlerine saygı gösterin |

Temel denetimin anlamsal yapısıyla başlayın. Bir düğmeyi tıklanabilir bir
`div` ile değiştirmekten kaçının. Özel oluşturucular ve slot'lar, varsayılan
bir bileşenin sağladığı anlamsal yapıyı kaldırabilir; bu nedenle nihai
bileşimi test edin.

## Menüler ve popover'lar {#menus-and-popovers}

`createPrismTheme` veya `PrismProvider` altında menüler, Select açılır
listeleri ve popover'lar `open` değeri `false` olduğunda işaretçi girdisini
serbest bırakır. Çıkış animasyonları DOM içinde tamamlanabilir, ancak komşu
bir denetime yapılan bir sonraki tıklama hemen çalışır. Açık katmanlar
MUI'nin dışarı tıklama (click-away) davranışını, klavye gezinmesini ve odak
geri yüklemesini korur. Bir iletişim kutusunun içindeki menüyü kapatmak üst
iletişim kutusunu modal olarak bırakır.

Tetikleyiciyi bağlı (mounted) tutun ve ona erişilebilir bir ad verin. Yerel
Escape ve odak geri yükleme davranışını kullanın; bir animasyonu telafi
etmek için bunu devre dışı bırakmak klavye kullanıcılarını mahsur
bırakabilir. Bir etkileşimin anında görsel kaldırma gerektirdiği yerlerde,
`@omnitron-dev/prism/ui` içinden dışa aktarılan MUI `Menu` bileşeni olağan
genel API'si üzerinden `transitionDuration={{ exit: 0 }}` kabul eder.

Seçimden sonraki ilk tıklamayı, hemen yeniden açmayı, Escape'in ardından
Tab'ı ve iletişim kutularının içindeki menüleri test edin. Bir animasyon
bitene kadar engellenmiş bir tıklamayı yeniden deneyen bir test, kaybolan
bir ilk tıklamayı gizleyebilir.

## Doğrulama döngüsü {#verification-loop}

Temsili bir ekranda yalnızca Tab, Shift+Tab, Enter, Space ve Escape
tuşlarını kullanarak gezinin. Görünür odağı her iki temada da kontrol edin,
ardından yakınlaştırmayı ve dar bir görünüm alanını test edin. Test
uygulamanız için deponun `pnpm -F @omnitron-dev/prism test:a11y` paketini
çalıştırın ve kendi ekranlarınız için kontroller ekleyin. Bileşen düzeyi
örnekler için [React testleri](../../testing/react.md) sayfasını okuyun.
