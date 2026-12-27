---
sidebar_position: 7
id: "tr/frontend/prism/theme"
slug: "/tr/docs/frontend/prism/theme"
title: "Tema"
description: "Palet, tipografi, gölgeler, karanlık mod, hazır ayarlar."
locale: "tr"
canonicalId: "frontend/prism/theme"
canonicalSha256: "fe387c90a8acd33d"
---

# Tema {#theme}

Prism'in teması, MUI v9'un teması + uzantılardan (özel gölgeler,
yoğunluk belirteçleri, marka hazır ayarları, çalışma zamanı birincil renk
geçersiz kılma) oluşur. Fabrika fonksiyonu `createPrismTheme`'dir — küçük bir
üst düzey seçenek kümesinden tam biçimlendirilmiş bir MUI teması oluşturur.

```tsx
import { createPrismTheme } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({
  preset:       'luxury',   // brand palette (see Presets below)
  mode:         'dark',     // 'light' | 'dark' | 'system'
  primaryColor: '#7c4dff',  // runtime primary override (hex)
  borderRadius: 8,          // base radius in px (not `shape`)
  density:      'standard', // 'compact' | 'standard' | 'comfortable'
});
```

> Çoğu uygulama `createPrismTheme`'i doğrudan çağırmaz — `<PrismProvider>`
> temayı sizin için ayarlar deposundan (settings store) oluşturur. React
> dışında (SSR, Storybook, testler) bir temaya ihtiyaç duyduğunuzda fabrikayı
> kullanın.

## Palet {#palette}

`createPrismTheme` ham bir MUI `palette` nesnesi almaz. Bunun yerine bir
`preset` ve (isteğe bağlı olarak) bir `primaryColor` seçersiniz; Prism de
açık/koyu renk şemaları ve kanal varyantları dahil olmak üzere tüm paleti
sizin için oluşturur. Ortaya çıkan `theme.palette`, standart bir MUI paletidir:

```typescript
theme.palette = {
  mode: 'light' | 'dark',
  primary:   { main, light, dark, contrastText },
  secondary: { main, light, dark, contrastText },
  error / warning / info / success: { main, light, dark, contrastText },
  text:       { primary, secondary, disabled },
  background: { default, paper, neutral },   // 'neutral' for subtle section bg
  action:     { active, hover, selected, disabled, disabledBackground, focus },
  divider,
}
```

Marka rengini ayarlamak için `primaryColor: '#7c4dff'` değerini geçin — Prism
açık/koyu tonları ve kontrast metnini türetir. Daha derin özelleştirmeler için
ham MUI seçeneklerini `overrides` seçeneği üzerinden iletin
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Anlamsal renk belirteçleri {#semantic-colour-tokens}

Uygulama kodunda hex kodlarından kaçının — tema belirteçlerini kullanın:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Bu, karanlık modun otomatik olarak çalışmasını sağlar ve bileşen koduna
dokunmadan görünümü yeniden tasarlamanıza olanak tanır.

### Okunabilir durum yüzeyleri {#readable-status-surfaces}

Standart ve yumuşak (soft) uyarılar, yumuşak çipler ve yumuşak etiketler tek
bir kontrast politikasını paylaşır. Prism, anlamsal renk tonlarını
`background.paper` üzerine birleştirilmiş yarı saydam dolgularıyla karşılaştırır
ve mevcut olduğunda en az 4.5:1 kontrasta sahip bir ton seçer. Renk belirtecini
korur ve her iki şema kuralını da yayar; böylece özel CSS değişkeni ön ekleri
ve canlı açık/koyu mod geçişleri çalışmaya devam eder. Bu durum doğrudan
`PrismProvider` veya `createPrismTheme` altında kullanılan MUI `Alert` ve
`Chip` bileşenlerini de kapsar.

Özel paletler sıradan MUI tonal rollerini ya da Prism'in ters çevrilmiş
karanlık ölçeğini kullanabilir. Sağlanan tonların hiçbiri okunabilir değilse
veya bir renk yalnızca tarayıcı tarafından çözümlenebiliyorsa Prism
`text.primary` kullanır. Ters çevrilmiş etiketler temanın beyaz yüzeyini ve gri
metin yedeğini kullanır. Tarayıcı tarafından çözümlenen renkler, özel üst
bileşen arka planları ve uygulama `sx` geçersiz kılmaları için son kullanıcı
arayüzünde yine de kontrast kontrolü gerekir; hesaplama, yarı saydam dolgunun
altında opak bir `background.paper` olduğunu varsayar.

Bir uyarının `color` özelliği görünümünü geçersiz kılar; `severity` ise
anlamını ve simgesini seçmeye devam eder. Örneğin,
`<Alert severity="warning" color="error">` uyarı simgesiyle birlikte hata
paletini kullanır. Durumu açıklamak için rengin yanı sıra metin de kullanın.

## Tipografi {#typography}

```typescript
typography: {
  fontFamily:     '"Inter", "Roboto", sans-serif',
  fontSize:       14,            // base px
  htmlFontSize:   16,            // for rem conversion
  fontWeightLight:     300,
  fontWeightRegular:   400,
  fontWeightMedium:    500,
  fontWeightBold:      700,

  h1: { fontSize: '2.5rem', fontWeight: 700, lineHeight: 1.2 },
  h2: { fontSize: '2rem',   fontWeight: 700, lineHeight: 1.25 },
  // … h3, h4, h5, h6
  subtitle1: { fontSize: '1rem',     fontWeight: 600, lineHeight: 1.5 },
  subtitle2: { fontSize: '0.875rem', fontWeight: 600, lineHeight: 1.5 },
  body1:     { fontSize: '1rem',     fontWeight: 400, lineHeight: 1.5 },
  body2:     { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.5 },
  caption:   { fontSize: '0.75rem',  fontWeight: 400, lineHeight: 1.4 },
  overline:  { fontSize: '0.625rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' },
  button:    { fontWeight: 600, textTransform: 'none' },     // Prism default: no SHOUTY buttons
}
```

`<Typography>` veya `sx` üzerinden uygulayın:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Boşluklandırma {#spacing}

`spacing: 8`, `theme.spacing(N) === 8 × N` piksel anlamına gelir. `sx`
kısaltması sayıları boşluk birimi cinsinden yorumlar:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Kural: piksel değerleri (`p: '16px'`) yerine boşluk birimini (`p: 2`)
kullanın — ritmi tutarlı ve ayarlanabilir tutar.

## Şekil ve gölgeler {#shape--shadows}

Temel köşe yarıçapını `borderRadius` seçeneğiyle (piksel cinsinden bir sayı)
belirleyin — `createPrismTheme({ borderRadius: 8 })`. Bu değer, oluşan MUI
temasında `theme.shape.borderRadius` olarak yer alır. Gölgeler sizin için
otomatik oluşturulur:

```typescript
shadows: [
  'none',
  '0 1px 2px rgba(0,0,0,0.05)',
  '0 1px 3px rgba(0,0,0,0.07), 0 1px 2px rgba(0,0,0,0.06)',
  // … 24 steps
]

customShadows: {
  z1:   '...',     // softer cards
  z4:   '...',     // floating panels
  z8:   '...',     // modals
  z16:  '...',     // popovers
  primary:   '...', // primary-tinted shadow
  secondary: '...',
  error: '...',
  warning: '...',
  info: '...',
  success: '...',
}
```

`shadows` için `<Paper elevation={N}>` kullanın; özel varyantlar için `sx`
üzerinden `boxShadow: 'customShadows.z4'` kullanın.

## Karanlık mod {#dark-mode}

Prism her iki MUI renk şemasını da derler. Bir bileşen, renkler için CSS
değişkenlerini ve şemaya özel kurallar için `theme.applyStyles('dark', styles)`
metodunu kullanır; render edilen stillerini `theme.palette.mode` ile
seçmemelidir.

`PrismProvider` üç açık sahiplik modelini destekler:

| Sahip | Sağlayıcı yapılandırması | Tercihi güncelleme |
| --- | --- | --- |
| Uygulama ayarları | Mod prop'u yok | `usePrismContext().setMode()` veya ayarlar deposu |
| Üst bileşen | `mode` ve `onModeChange` | Üst bileşen kontrollü prop'u günceller |
| Web sitesi tercihi | `modeStorageKey` ve isteğe bağlı `defaultMode` | `usePrismContext().setMode()`; yerel MUI bunu kalıcı kılar ve senkronize eder |

`mode` ile `modeStorageKey` özelliklerini birleştirmeyin. Kontrollü seçim
asla genel Prism ayarlar deposuna yazmaz. Tercih `light`, `dark` veya `system`
olur; `theme.palette.mode` ise çözümlenmiş palettir. `toggleMode()` karşıt
çözümlenmiş paleti seçerken, `setMode('system')` işletim sistemi takibini geri
yükler.

```tsx
import { PrismProvider, usePrismContext } from '@omnitron-dev/prism/core';
import { IconButton } from '@omnitron-dev/prism/ui';
import { ThemeModeIcon } from '@omnitron-dev/prism/icons';

function ModeToggle() {
  const { settings, toggleMode } = usePrismContext();
  return (
    <IconButton aria-label="Switch colour theme" onClick={toggleMode}>
      <ThemeModeIcon mode={settings.mode} />
    </IconButton>
  );
}

export function App() {
  return <PrismProvider><ModeToggle /></PrismProvider>;
}
```

### Kaydetmeden önce değişikliği önizleme {#preview-before-saving}

`PrismProvider`, kullanıcının **Kaydet**'i seçmeden önce bir renk, kontrast,
hazır ayar veya yazı tipi boyutu değişikliğini görmek istediği formlar için
bir `appearance` prop'u kabul eder. Taslağı formda tutun. Yalnızca önizlenen
alanları geçin ve açık veya koyu modu önizlerken `mode` değerini ayrıca
iletin. **İptal**, taslağı temizler ve kaydedilmiş görünümü geri yükler.
Sayfayı yenilemek de taslağı atar.

Uzak bir tercihi kaydetmek için sunucunun taslağı kabul etmesini bekleyin,
ardından onaylanan değerleri
`useSettingsStore.getState().updateSettings(values)` ile uygulayın. Kaydetme
başarısız olursa, yeniden denemek için taslağı kullanılabilir durumda tutun.
[Sağlayıcı uygulaması](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/prism/src/core/provider.tsx)

### Yanlış tema parlamasını önleme (SSR) {#flash-of-wrong-theme-prevention-ssr}

Sunucu düzeninde (layout) ve istemci ağacında aynı `PrismProvider`
yapılandırmasını (`modeStorageKey` ve `defaultMode`) kullanın ve görünür
içerikten önce `PrismThemeScript`'i render edin. Bu bileşen MUI'nin
`InitColorSchemeScript`'ini ve sağlayıcının gerçek seçicisini kullanır; ayrı
bir site önyüklemesi, depolama dinleyicisi veya CSS paleti eklemeyin.

```tsx
import { PrismProvider, PrismThemeScript } from '@omnitron-dev/prism/core';
import type { ReactNode } from 'react';

export function SiteTheme({ children }: { children: ReactNode }) {
  return (
    <PrismProvider modeStorageKey="site-theme" defaultMode="system">
      <PrismThemeScript modeStorageKey="site-theme" defaultMode="system" />
      {children}
    </PrismProvider>
  );
}
```

Her iki palet de statik HTML'de mevcuttur. Küçük başlangıç betiği, React
yüklenmeden önce kaydedilmiş tercihi seçer. Açık bir `system` varsayılanı,
JavaScript veya depolama erişimi olmayan bir okuyucu için bir CSS medya
yedeği de yayar. Açık `light`/`dark` tercihleri ve zorunlu modlar öncelikli
olur. Betik bir CSP `nonce` kabul eder; bir sağlayıcı dışında render
edildiğinde eşleşen `attribute` değerini geçin.

Lumen gibi toplayıcı (collecting) bir render motorunda Prism, standart sınıf
veya veri özniteliği seçicisi için düşük öncelikli bir tuval (canvas) kuralı
da sağlar. Sabit (literal) bir palet arka planıyla tarayıcı, harici CSS
gelmeden önce kaydedilmiş modu boyayabilir. CSS değişkeni olarak ifade edilen
bir arka plan yine de kendi tanımına ihtiyaç duyar. Hem betik hem de stil
politikalarında aynı nonce değerine izin verin. Sitenin kendi stilleri öncelik
kazanır.

İlk boyamayı (first paint) doğrulamak için Light kullanan bir sistemde Dark'ı
seçin, harici CSS'i geciktirin ve sayfayı yenileyin. İlk istemci modülü
çalışmadan önce belge arka planını inceleyin. Tercihleri tersine çevirerek ve
System seçiliyken işlemi tekrarlayın.

Bir uygulama paleti için `themeOverrides={({ mode }) => ({ palette: ... })}`
geçin. Fabrika bu geri çağrıyı (callback) hiçbir zaman `system` için değil,
**her iki** somut mod için de değerlendirir. Ortak tipografi ve bileşen
tanımlarını bu geri çağrının modundan bağımsız tutun. Bileşen stilleri,
başlangıçtaki sunucu ve istemci işaretlemesinin kararlı kalması için
`theme.vars` ve `theme.applyStyles()` kullanır.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Hazır ayarlar {#presets}

Yaygın estetikler için önceden ayarlanmış paletler. `preset` seçeneği
üzerinden ada göre birini seçin:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Kullanılabilir hazır ayarlar (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Her hazır ayar eşleştirilmiş açık ve koyu paletler sunar. Görsel
kimliği, seçili modun yerini almaz. Bir hazır ayar seçin, ardından üstüne
`primaryColor`, `borderRadius` ve `density` katmanlarını ekleyin.

## Yoğunluk {#density}

Üç yoğunluk seviyesi boşluklandırma + tipografi + denetim boyutlarını ayarlar:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tablolar, listeler, formlar ve iletişim kutuları otomatik olarak yanıt verir.
Bilgi yoğunluğu yüksek yönetim arayüzleri için kullanışlıdır.

## Mixin'ler {#mixins}

Yeniden kullanılabilir stil yardımcıları (çoğu `sx` içine yayacağınız bir
`CSSObject` döndüren fonksiyonlardır):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Yerleşik mixin'ler (`mixins` nesnesindeki anahtarlar):

| Mixin | Etki |
| ----- | ---- |
| `textGradient(direction, ...colors)` | Degrade metin dolgusu |
| `bgGradient({ direction, colors, ... })` | Doğrusal degrade arka plan |
| `bgBlur({ blur, color })` | Arka plan bulanıklaştırma |
| `borderGradient({ color, borderWidth, borderRadius })` | Degrade kenarlık |
| `maxLine({ lines, lineHeight })` | Üç nokta ile çok satırlı kırpma |
| `scrollbarStyles(theme, { autoHide: true })` | Yerel temalı kaydırma çubuğu; hassas işaretçilerde üzerine gelme/odaklanmada görünür |
| `hideScrollX` / `hideScrollY` | Gizli kaydırma çubuğu kapsayıcıları (nesneler) |

(Tek başına kaydırma çubuğu/üç nokta yardımcıları da adlarıyla dışa aktarılır:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## Bileşen tema geçersiz kılmaları {#components-theme-overrides}

Ham MUI bileşen geçersiz kılmalarını `overrides` seçeneği üzerinden iletin:

```typescript
createPrismTheme({
  overrides: {
    components: {
      MuiButton: {
        defaultProps:  { variant: 'contained', size: 'medium' },
        styleOverrides: {
          root: { borderRadius: 8, textTransform: 'none' },
        },
      },
      MuiTextField: {
        defaultProps: { variant: 'outlined', size: 'small' },
      },
    },
  },
});
```

Proje genelindeki kuralları zorunlu kılmak için kullanışlıdır (örneğin,
"tüm düğmeler contained olsun, büyük harf olmasın").

## CSS değişkenleri dışa aktarımı {#css-variables-export}

Bir Prism sağlayıcısının etrafındaki bileşenler ve CSS için,
`var(--prism-palette-primary-main)` gibi MUI tarafından yayılan değişkenleri
kullanın. Bunlar başka bir tema oluşturucuya gerek kalmadan etkin renk
şemasını ve yapılandırılmış ön eki takip eder.

`generateCssVariables(theme, config)` çözümlenmiş tek bir paleti MUI dışı
tüketiciler için ayrı bir değişken sözlüğüne yansıtır:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Sonuç bir stil sayfası dizesi değil, bir nesnedir. Tarayıcıda bu API
yansıtmayı belgeye de yükler. Eşleştirilmiş SSR şemaları sağlamaz veya
`PrismThemeScript` yerine geçmez; sağlayıcının yanında ikinci bir mod sahibi
olarak çalıştırmayın.

## Anti-pattern'ler {#anti-patterns}

- **Bileşenlerde sabit kodlanmış hex renkler.** Karanlık mod + tema
  değişimlerinin çalışması için `theme.palette.X` /
  `sx={{ color: 'primary.main' }}` kullanın.
- **Her yerde `px`.** Boşluk birimlerini; tipografi için ise göreceli `rem`
  kullanın.
- **Ağaçta birden fazla `<ThemeProvider>`.** Karışık kalıtıma ve mükerrer
  snackbar barındırıcılarına yol açar.
- **Tek seferlik renkler için bileşen başına `styled()`.** Tek seferlikler
  için `sx`; yinelenen kalıplar için `styled()` tercih edin.
- **Rekabet eden mod sahipleri.** Ayarlar deposunu, kontrollü bir üst
  bileşeni veya yerel web sitesi kalıcılığını seçin; site başına
  depolama/medya dinleyicileri eklemeyin.
- **`styleOverrides` içinde `:not(:first-of-type)` / `:nth-of-type` kardeş
  seçicileri.** MUI v9, eski of-type kalıbını açık konum sınıfları lehine
  bıraktı (`ToggleButtonGroup` üzerinde `firstButton` / `middleButton` /
  `lastButton`, diğer gruplanmış bileşenlerde benzer etiketler). Tüketiciler
  sarmalayıcı öğeler veya fragment'ler eklediğinde of-type biçimi sessizce
  hatalı çalışır; konum sınıfı olmadığında genel amaçlı ikame alt öğe
  konumudur (`:first-child` / `:last-child` / `:nth-child`).
- **Bileşen kodunda `forwardRef` sarmalayıcıları.** React 19, `ref`
  özelliğini prop'lar üzerinden otomatik olarak geçirir — prop arayüzünde
  `ref?: Ref<HTMLElement>` bildirin ve doğrudan kullanın. `forwardRef` yok,
  sonrasında `displayName` eklemek yok.

## Paylaşılan Omnitron kimliği — `@omnitron-dev/prism/identity` {#omnitron-identity}

Hem Omnitron Console hem de bu dokümantasyon sitesi palet belirteçlerini,
MUI tema geçersiz kılmalarını ve vektör marka işaretini
`@omnitron-dev/prism/identity` üzerinden paylaşır:

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';
import {
  omnitronTheme,
  OmnitronBrand,
  OmnitronMark,
  OmnitronSplash,
  omnitronTokens,
  omnitronCssVariables,
} from '@omnitron-dev/prism/identity';
import type { ReactNode } from 'react';

export function BrandedShell({ children }: { children: ReactNode }) {
  return (
    <PrismProvider themeOverrides={omnitronTheme}>
      <OmnitronBrand size={28} />
      <OmnitronMark size={24} state="loading" label="Syncing" />
      {children}
    </PrismProvider>
  );
}
```

| Dışa Aktarım | Amaç |
| --- | --- |
| `omnitronTheme({ mode })` | Eşleştirilmiş açık/koyu MUI geçersiz kılmaları ve `--omni-*` CSS değişkenleri döndüren `PrismProvider.themeOverrides` geri çağrısı |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Ham renk, yazı tipi ve köşe yarıçapı belirteçleri ile CSS değişken haritası (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | `state: 'idle' \| 'loading' \| 'success' \| 'error'` destekleyen (ekran dışındayken veya `prefers-reduced-motion` altında animasyonları duraklatan) erişilebilir SVG işareti ve eşleştirilmiş marka kilidi |
| `OmnitronSplash` | `OmnitronMark` etrafında oluşturulmuş tam yüzey yükleme açılış ekranı |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Favicon'lar veya SSR kabukları için ham SVG yol geometrisi ve statik SVG işaretlemesi |

## Uygulama simge aileleri {#application-icon-families}

`@omnitron-dev/prism/icons` paketindeki `PrismIconProvider`, yerleşimlere, düzenleyicilere, grafiklere ve portallar da dahil olmak üzere MUI yuvalarına (slot) anlamsal bir simge kümesi sağlar. `icons` prop'u kısmi bir `PrismIconSet` kabul eder; eksik yuvalar üst sağlayıcıdaki veya paketle gelen simgeyi korur. Her yuvanın derleme zamanında kapsandığından emin olmak için `Record<PrismIconName, PrismIconComponent>` türünü, tüm yuvaları listelemek içinse `prismIconNames` dizisini kullanın. Sağlanan bileşenler `SvgIconProps` kabul eder, SVG ref'ini iletir ve MUI erişilebilirlik semantiğini korur.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Uygulama kendi simge görsellerini sağlar ve lisanslar. Sağlayıcı simgeleri ağdan getirmez veya işlenmiş DOM'u değiştirmez. Bileşen düzeyindeki MUI yuvaları ve açıkça belirtilen simge prop'ları önceliğe sahiptir; iç içe geçmiş sağlayıcılar dıştaki kümeyi devralır.

## Ayrıca bkz. {#see-also}

- [Bileşen kataloğu](./components.md) — bu token'lar aracılığıyla temalandırılan bileşenler
- [Yerleşimler](./layouts.md) — `<DashboardLayout>` yoğunluğu okur
- [Hook kataloğu](./hooks-catalog.md) — `useSettingsStore`, tema farkındalığına sahip hook'lar
- [MUI v9 tema belgeleri](https://mui.com/material-ui/customization/theming/) — altta yatan temel yapı
