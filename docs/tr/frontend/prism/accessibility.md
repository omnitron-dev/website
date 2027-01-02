---
id: "tr/frontend/prism/accessibility"
slug: "/tr/docs/frontend/prism/accessibility"
title: "Erişilebilirlik"
description: "Prism ile görme simülasyonu, klavye etkileşimi ve erişilebilir bileşen kurgusu."
locale: "tr"
canonicalId: "frontend/prism/accessibility"
canonicalSha256: "5ff5bc6cf3dbbde0"
---

# Erişilebilirlik {#accessibility}

Prism'in erişilebilirlik alt yolu (subpath), **görme simülasyonu** araçlarını dışa aktarır:
`VisionModeProvider`, `useVisionMode`, `getVisionModeStyles` ve
`VISION_MODE_OPTIONS`. Genel ARIA, atlama bağlantısı (skip-link), odak ve klavye yardımcıları
`@omnitron-dev/prism/core` altında yer alır (`SkipLink`, `srOnly`, `focusVisibleStyles`,
`announceToScreenReader`, `ARIA_LABELS`, `generateAriaId`,
`combineAriaDescribedBy`, `getAriaExpanded`, `handleListKeyDown` ve
`useOverlayFocusReturn`). Bileşen erişilebilirliği, uygulama tarafından sağlanan
etiketlere, anlambilime (semantics) ve odak davranışına da bağlıdır.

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

Desteklenen modlar `normal`, `protanopia`, `deuteranopia`, `tritanopia` ve
`achromatopsia`'dır. Hook ayrıca `toggle`, `reset` ve `isFiltered` değerlerini de sunar.
Sağlayıcı (provider) SVG filtrelerini yükler ve seçilen modu global olarak uygular.
Bunu geliştirme veya önizleme yüzeylerinde görünür bir sıfırlama denetimiyle birlikte kullanın.

| Sağlayıcı seçeneği | Anlamı |
| --- | --- |
| `defaultMode` | Kalıcı bir tercih öncelik kazanmadığında kullanılan başlangıç modu |
| `storageKey` | Kalıcılık anahtarı; varsayılan olarak `prism-vision-mode` kullanılır |
| `disablePersistence` | Kayıtlı tercihi okumadan veya yazmadan başlar |
| `attributeName` | Filtre için kullanılan öznitelik; varsayılan olarak `data-vision` kullanılır |

Simülasyon, renge dayalı ayrımları tespit etmeye yardımcı olur. Kontrast ölçümü yapmaz,
uyumluluğu belgelemez ve klavye ile yardımcı teknoloji testlerinin yerini almaz.

## Erişilebilir ekranlar oluşturma {#compose-accessible-screens}

| Yüzey | Uygulama sorumluluğu |
| --- | --- |
| Yalnızca simge içeren eylemler | `aria-label` gibi açık ve anlaşılır bir erişilebilir ad sağlayın; kompakt dairesel simge odak halkaları için [`iconFocusRingProps`](./theme.md#mixins) kullanın |
| Girdi alanları | Etiketleri ve açıklamaları ilişkilendirin; doğrulama hatalarını ilgili alana bağlayın |
| İletişim kutuları ve çekmeceler | İlk odağı, Escape davranışını ve odak geri yüklemesini doğrulayın; geçici `Drawer` bileşenleri görünür `title` değerinden otomatik olarak `aria-labelledby` bağlar, yerelleştirilmiş `closeLabel` destekler, `44 × 44` px kapatma düğmesi zorunlu kılar ve `useOverlayFocusReturn` aracılığıyla sıralı bir `fallbackFocusRef` dizisi kabul eder (`visualViewport`, kırpıcı kaydırma kapsayıcıları ve yapışkan çakışmalar kontrol edilerek) |
| Tablolar ve karşılaştırmalar | Başlıkları koruyun; sıralama durumunu dışa açın, `AdminDataTable` onay kutularını `selectionLabels` ile yerelleştirin, bir satır detayı çekmecesi yenilemeler veya boş durumlar boyunca kalıcı bir odak yedeğine ihtiyaç duyduğunda `viewportRef` geçin; `AdminDataTable`'ın arka plandaki `refreshing` güncellemeleri, satır genişletme/sıralama (düz kardeş `detail:` satırları), devre dışı bırakılan üstbilgi denetimleri, kaybolan toplu eylemler ve sayfalama geçişleri (boş hâle gelen sayfalar dâhil) boyunca klavye odağını ve kaydedilmemiş hücre düzenlemelerini koruyabilmesi için kararlı satır anahtarları (`rowKey` veya `row.id`) sağlayın; kırpılmış `:focus-visible` denetimlerinin otomatik yatay görünür kılınmasından ve %200 metin boyutunda toplu eylemlerin satır kaydırmasını destekleyen `scrollMarginBlock` davranışından yararlanın; ortak aralıklı sayısal karşılaştırmalar için [`ComparisonScale`](./components.md#table) kullanın |
| Etkileşimli hedefler ve devre dışı denetimler | İçerik yolu (breadcrumb) bağlantıları `24 × 24` px hedefler zorunlu kılar; kaydırılabilir `Tabs` içe dönük odak çerçeveleri (`outlineOffset: -4`) kullanır ve odak başka bir yere taşınırsa ertelenmiş kapanış odak geri yüklemesini iptal eder; `ConfirmDialog`, `busy` veya `disabled` odaktaki eylem düğmesini devre dışı bıraktığında `Escape` tuşunun iletişim kutusu içinde kalması için odağı `[role="dialog"]` üzerine taşır; `FilterToolbar`, boolean çiplerde `aria-pressed` ve sayısal aralıklarda `<fieldset>`/`<legend>` sınırlarını sunar; `DurationPicker` yüksek yakınlaştırmada uzun çevrilmiş birim etiketlerini alt satıra sarar ve geçersiz taslakları `onValidityChange` ile `role="alert"` üzerinden bildirir; `CountrySelect` dekoratif bayrakları erişilebilirlik ağacının dışında tutarken her ülkeyi bir kez duyurur ve bağımsız `FlagIcon` görsel hatası yedeklerinde `role="img"` + `aria-label` özniteliklerini korur; kullanılamayan `Editor` araç çubuğu eylemleri gerçekten devre dışı bırakılır ve Tab sırasında atlanır; `inert` uygulamak için dekoratif [`MapMarker`](./maps.md#mapmarker) etiketlerinde `interactive={false}` ayarlayın |
| Eşzamansız sonuçlar | Yüklenme, boş ve hata durumları sağlayın; anlamlı değişiklikleri duyurun |
| Durum renkleri | Renge ek olarak metin veya simge şekli ekleyin |
| Hareket | Azaltılmış hareket tercihlerine uyun (`prefers-reduced-motion: reduce` altında `FormAlert` `autoScroll` `'instant'` değerine geçer ve geçici `Drawer` `transitionDuration={0}` kullanır) |

Altta yatan denetimin anlambilimiyle (semantics) başlayın. Bir düğmeyi tıklanabilir bir
`div` ile değiştirmekten kaçının. Özel oluşturucular (renderers) ve yuvalar (slots), varsayılan bir bileşenin
sağladığı anlambilimi ortadan kaldırabilir; bu nedenle nihai bileşimi mutlaka test edin.

## Menüler ve açılır pencereler {#menus-and-popovers}

`createPrismTheme` veya `PrismProvider` altında menüler, Select açılır listeleri ve
açılır pencereler (popover), `open` değeri `false` olduğunda işaretçi girdisini serbest bırakır. Çıkış
animasyonları DOM'da tamamlanmaya devam edebilir, ancak komşu bir denetime yapılan bir sonraki tıklama
hemen çalışır. Açık katmanlar (overlay), MUI'nin dışarı tıklama (click-away) davranışını, klavye
gezinmesini ve odak geri yüklemesini korur. Bir iletişim kutusunun içindeki menüyü kapatmak,
üst iletişim kutusunu modal olarak bırakır.

Tetikleyiciyi DOM'da bağlı (mounted) tutun ve ona erişilebilir bir ad verin. Yerleşik
Escape ve odak geri yükleme davranışını kullanın; bir animasyonu telafi etmek için bunu devre dışı bırakmak
klavye kullanıcılarını mahsur bırakabilir. Prism'in `Select`, `TextField` (`select`
ile), `Field.Select`, `DurationPicker` birim seçicisi ve tablo sayfalama
menüleri ayrıca alanı yeniden bağlamadan (remount) hızlı Escape + yeniden açma durumunda gezici menü odağını seçili seçeneğe
sıfırlar. `AdminDataTable` içinde, bir okuma işlemi araya girdiğinde portal üzerinden açılmış herhangi bir
sayfa başına satır menüsü hemen kapatılır. Bir etkileşimin anında görsel olarak kaldırılmasını
gerektirdiği durumlarda, `@omnitron-dev/prism/ui` paketinden dışa aktarılan MUI `Menu` bileşeni
olağan genel API'si üzerinden `transitionDuration={{ exit: 0 }}` prop'unu kabul eder.

Seçimden sonraki ilk tıklamayı, anında yeniden açmayı, Escape ardından Tab tuşuna
basmayı ve iletişim kutuları içindeki menüleri test edin. Bir animasyon bitene kadar engellenen tıklamayı yeniden deneyen bir test,
kaybolan ilk tıklamayı gizleyebilir.

## Doğrulama döngüsü {#verification-loop}

Temsili bir ekranda yalnızca Tab, Shift+Tab, Enter, Space ve Escape tuşlarını kullanarak
gezinin. Her iki temada da görünür odağı kontrol edin, ardından yakınlaştırmayı ve dar bir
görünüm alanını (viewport) test edin. Test uygulaması için deponun `pnpm -F @omnitron-dev/prism test:a11y`
paketini çalıştırın ve kendi ekranlarınız için denetimler ekleyin.
Bileşen düzeyindeki örnekler için [React testi](../../testing/react.md) belgesini okuyun.
