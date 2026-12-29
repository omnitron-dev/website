---
sidebar_position: 7
id: "tr/frontend/prism/theme"
slug: "/tr/docs/frontend/prism/theme"
title: "Tema"
description: "Palet, tipografi, gölgeler, koyu mod, ön ayarlar."
locale: "tr"
canonicalId: "frontend/prism/theme"
canonicalSha256: "3c4a18414827e790"
---

# Tema {#theme}

Prism teması, MUI v9 temasının uzantılarla (özel gölgeler, yoğunluk belirteçleri, marka ön ayarları, çalışma zamanı birincil renk geçersiz kılma) zenginleştirilmiş halidir. Üretici fonksiyon `createPrismTheme`'dir; küçük bir üst düzey seçenek kümesinden tam biçimlendirilmiş bir MUI teması oluşturur.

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
> temayı sizin için ayar deposundan oluşturur. React dışında (SSR, Storybook,
> testler) bir temaya ihtiyaç duyduğunuzda bu üretici fonksiyonu kullanın.

## Palet {#palette}

`createPrismTheme` ham bir MUI `palette` nesnesi almaz. Bunun yerine bir
`preset` ve (isteğe bağlı olarak) bir `primaryColor` seçersiniz; Prism açık/koyu
renk şemaları ve kanal varyantları dahil olmak üzere tüm paleti sizin için
oluşturur. Ortaya çıkan `theme.palette` standart bir MUI paletidir:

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

Marka rengini ayarlamak için `primaryColor: '#7c4dff'` geçirin — Prism
açık/koyu tonları ve kontrast metin rengini türetir. Daha derin özelleştirmeler
için `overrides` seçeneği üzerinden ham MUI seçeneklerini iletin
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Anlamsal renk belirteçleri {#semantic-colour-tokens}

Uygulama kodunda hex kodlarından kaçının — tema belirteçlerini kullanın:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Bu yaklaşım koyu modun otomatik olarak çalışmasını sağlar ve bileşen koduna
dokunmadan temayı değiştirmenize olanak tanır.

### Okunabilir durum yüzeyleri {#readable-status-surfaces}

Standart ve yumuşak (soft) uyarılar, yumuşak çipler (chip) ve yumuşak
etiketler ortak bir kontrast politikası paylaşır. Prism, anlamsal renk
tonlarını `background.paper` üzerinde birleştirilen yarı saydam dolgularıyla
karşılaştırır ve mümkün olduğunda en az 4.5:1 kontrast oranına sahip bir ton
seçer. Renk belirtecini korur ve her iki şema kuralını da üretir; böylece
özel CSS değişkeni önekleri ve canlı açık/koyu mod geçişi çalışmaya devam
eder. Bu durum doğrudan `PrismProvider` veya `createPrismTheme` altında
kullanılan MUI `Alert` ve `Chip` bileşenlerini de kapsar.

Özel paletler sıradan MUI ton rollerini veya Prism'in ters çevrilmiş koyu
ölçeğini kullanabilir. Sağlanan tonların hiçbiri okunabilir olmadığında ya da
bir renk yalnızca tarayıcı tarafından çözümlenebildiğinde Prism `text.primary`
kullanır. Ters çevrilmiş etiketler temanın beyaz yüzeyini ve gri metin yedek
değerini kullanır. Tarayıcı tarafından çözümlenen renkler, özel üst öğe arka
planları ve uygulama `sx` geçersiz kılmaları için nihai kullanıcı arayüzünde
yine de kontrast kontrolü yapılmalıdır; hesaplama, yarı saydam dolgunun
altında opak bir `background.paper` olduğunu varsayar.

Bir uyarının `color` prop'u görünümünü geçersiz kılar; `severity` ise anlamını
ve simgesini seçmeye devam eder. Örneğin, `<Alert severity="warning" color="error">`
uyarı simgesiyle birlikte hata paletini kullanır. Durumu açıklamak için rengin
yanı sıra metin de kullanın.

## Tipografi {#typography}

Prism üç yazı tipi ailesi tanımlar (`@omnitron-dev/prism/theme` içinde
`typography.fontFamily`) ve `CreatePrismThemeOptions.fontSize` varsayılanını
**`16`** px olarak belirler (`12–20` aralığına sabitlenir):

- **`primary`** (gövde ve kullanıcı arayüzü): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (`h1`–`h6` başlıklar): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (kod ve tablo verileri): `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

```typescript
// Key defaults from packages/prism/src/theme/typography.ts:
// fontSize: 16 (base px), htmlFontSize: 16
// h1: { fontSize: '3rem',    fontWeight: 700, lineHeight: 1.25, letterSpacing: '-0.025em' }
// h2: { fontSize: '2.25rem', fontWeight: 700, lineHeight: 1.25 }
// subtitle1: { fontSize: '1rem',     fontWeight: 500, lineHeight: 1.5 }
// subtitle2: { fontSize: '0.875rem', fontWeight: 500, lineHeight: 1.5 }
// body1:     { fontSize: '1rem',     fontWeight: 400, lineHeight: 1.625 }
// body2:     { fontSize: '0.875rem', fontWeight: 400, lineHeight: 1.625 }
// caption:   { fontSize: '0.75rem',  fontWeight: 400, lineHeight: 1.5 }
// overline:  { fontSize: '0.75rem',  fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase' }
// button:    { fontWeight: 600, textTransform: 'none' }
```

`<Typography>` veya `sx` üzerinden uygulayın:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Boşluklandırma {#spacing}

`spacing: 8`, `theme.spacing(N) === 8 × N` piksel anlamına gelir. `sx`
kısayolu sayıları boşluk birimi olarak yorumlar:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Kural olarak piksel değerleri (`p: '16px'`) yerine boşluk birimini (`p: 2`)
kullanın — bu, ritmin tutarlı ve ayarlanabilir kalmasını sağlar.

## Şekil ve gölgeler {#shape--shadows}

Temel köşe yuvarlaklığını `borderRadius` seçeneği (px cinsinden bir sayı)
ile ayarlayın — `createPrismTheme({ borderRadius: 8 })`. Bu değer, ortaya
çıkan MUI temasında `theme.shape.borderRadius` olarak yer alır. Gölgeler,
`createShadows(primaryColor?, opacityMultiplier?)` tarafından oluşturulan
standart 25 adımlı MUI `shadows` demetini kullanır (ayrıca koyu yüzeyler için
`darkShadow` bulunur; `PrismTheme` bir `customShadows` nesnesi **eklemez**):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

`theme.shadows` içinden bir adım seçmek için `<Paper elevation={N}>` veya
`sx={{ boxShadow: 2 }}` kullanın. `@omnitron-dev/prism/theme` ayrıca
`generateColorScale`, `invertColorScale`, `getContrastRatio`,
`getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`,
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`,
`syntaxHighlightStyles` gibi renk ve mixin yardımcılarını ve animasyon
anahtar karelerini (`spinKeyframes`, `pulseKeyframes`, `shimmerKeyframes`,
`fadeInKeyframes`, `slideUpKeyframes`) dışa aktarır.

## Koyu mod {#dark-mode}

Prism her iki MUI renk şemasını da derler. Bir bileşen renkler için CSS
değişkenlerini, şemaya özgü kurallar içinse `theme.applyStyles('dark', styles)`
ifadesini kullanır; işlenen stillerini `theme.palette.mode` ile seçmemelidir.

`PrismProvider` üç açık sahiplik modelini destekler:

| Sahip | Sağlayıcı yapılandırması | Tercihi güncelleme |
| --- | --- | --- |
| Uygulama ayarları | Mod prop'u yok | `usePrismContext().setMode()` veya ayar deposu |
| Üst bileşen | `mode` ve `onModeChange` | Üst bileşen kontrollü prop'u günceller |
| Web sitesi tercihi | `modeStorageKey` ve isteğe bağlı `defaultMode` | `usePrismContext().setMode()`; yerel MUI bunu kalıcı hale getirir ve senkronize eder |

`mode` ile `modeStorageKey`'i birlikte kullanmayın. Kontrollü seçim hiçbir
zaman genel Prism ayar deposuna yazmaz. Tercih `light`, `dark` veya `system`
olur; `theme.palette.mode` ise çözümlenmiş palettir. `toggleMode()` karşıt
çözümlenmiş paleti seçerken `setMode('system')` işletim sistemi takibini
geri yükler.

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

`PrismProvider`, kullanıcının **Save** seçeneğini belirlemeden önce renk,
kontrast, ön ayar veya yazı tipi boyutu değişikliğini görmek istediği
formlar için bir `appearance` prop'u kabul eder. Taslağı formda tutun.
Yalnızca önizlenen alanları geçirin ve açık veya koyu modu önizlerken `mode`
değerini ayrı olarak iletin. **Cancel** taslağı temizler ve kaydedilmiş
görünümü geri yükler. Sayfayı yenilemek de taslağı atar.

Uzak bir tercihi kaydetmek için sunucunun taslağı onaylamasını bekleyin,
ardından onaylanan değerleri `useSettingsStore.getState().updateSettings(values)`
ile uygulayın. Kaydetme başarısız olursa yeniden deneme için taslağı kullanılabilir
tutun. [Sağlayıcı uygulaması](https://github.com/omnitron-dev/omni/blob/v0.4.43/packages/prism/src/core/provider-root.tsx)

### RTL paketi olmayan sabit LTR sağlayıcısı (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Çalışma zamanında RTL çevirmesine ihtiyaç duymayan soldan sağa (LTR) uygulamalar,
`@omnitron-dev/prism/core` yerine `@omnitron-dev/prism/core/ltr` üzerinden
`PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`,
`createPrismSsrThemeScope`, `PrismContext` ve `usePrismContext` içe
aktarabilir. LTR giriş noktası, `stylis-plugin-rtl`'yi içe aktarmadan aynı
Emotion önbelleğini, paletleri, taban çizgisini (baseline) ve yerelleştirmeyi
paylaşır:

- `features.rtl` `false` olmaya zorlanır ve `theme.direction` `'ltr'` olarak kalır.
- `defaultSettings.direction` yok sayılır ve `setDirection()` etkisiz hale
  (no-op) gelir; böylece depolamada önceden kalıcı hale getirilmiş herhangi bir
  RTL tercihi üzerine yazılmak yerine dokunulmadan bırakılır.
- `@omnitron-dev/prism/core/ltr` giriş noktasını sunucu ve istemci girişlerinde
  tutarlı şekilde içe aktarın; aynı paket (bundle) içinde herhangi bir yerde tam
  `@omnitron-dev/prism/core` girişini içe aktarmak `stylis-plugin-rtl`'yi geri getirir.

### Yanlış tema parlamasını önleme (SSR) {#flash-of-wrong-theme-prevention-ssr}

Sunucu düzeninde (layout) ve istemci ağacında aynı `PrismProvider`
yapılandırmasını (`modeStorageKey` ve `defaultMode`) kullanın ve görünür
içerikten önce `PrismThemeScript` bileşenini işleyin. Bu bileşen MUI'nin
`InitColorSchemeScript`'ini ve sağlayıcının gerçek seçicisini kullanır; ayrı
bir site başlatma betiği (bootstrap), depolama dinleyicisi veya CSS paleti eklemeyin.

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
yüklenmeden önce kaydedilmiş tercihi seçer. Açıkça belirtilen bir `system`
varsayılanı, JavaScript veya depolama erişimi olmayan bir okuyucu için CSS
medya yedeği de üretir. Açıkça seçilmiş light/dark tercihleri ve zorunlu
modlar önceliklidir. Betik bir CSP `nonce` değeri kabul eder; bir sağlayıcı
dışında işlendiğinde eşleşen `attribute` değerini geçirin.

Lumen gibi toplayıcı bir işleyicide (collecting renderer), Prism standart
sınıf veya veri özniteliği seçicisi için düşük öncelikli bir tuval (canvas)
kuralı da sağlar. Sabit (literal) bir palet arka planı ile tarayıcı, harici
CSS gelmeden önce kaydedilmiş modu boyayabilir. CSS değişkeni olarak ifade
edilen bir arka plan yine de kendi tanımına ihtiyaç duyar. Hem betik hem de
stil ilkelerinde aynı `nonce` değerine izin verin. Sitenin kendi stilleri
önceliklidir.

İlk boyamayı (first paint) doğrulamak için Light kullanan bir sistemde Dark
seçin, harici CSS'i geciktirin ve sayfayı yenileyin. İlk istemci modülü
çalışmadan önce belge arka planını inceleyin. Tercihleri tersine çevirerek ve
System seçiliyken işlemi tekrarlayın.

Bir uygulama paleti için `themeOverrides={({ mode }) => ({ palette: ... })}`
geçirin. Üretici fonksiyon bu geri çağrıyı yalnızca **her iki** somut mod için
değerlendirir, hiçbir zaman `system` için çağırmaz. Ortak tipografi ve bileşen
tanımlarını bu geri çağrının modundan bağımsız tutun. Bileşen stilleri, ilk
sunucu ve istemci işaretlemesinin kararlı kalması için `theme.vars` ve
`theme.applyStyles()` kullanır.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Ön ayarlar {#presets}

Yaygın estetikler için önceden ayarlanmış paletler. `preset` seçeneği
üzerinden ada göre birini seçin:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Kullanılabilir ön ayarlar (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Her ön ayar eşleştirilmiş açık ve koyu paletler sunar. Görsel
kimliği seçili modun yerini almaz. Bir ön ayar seçin, ardından üzerine
`primaryColor`, `borderRadius` ve `density` ekleyin.

## Yoğunluk {#density}

Üç yoğunluk düzeyi boşlukları + tipografiyi + denetim boyutlarını ayarlar:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tablolar, listeler, formlar ve iletişim kutuları otomatik olarak yanıt verir.
Bilgi yoğunluklu yönetim yüzeyleri için kullanışlıdır.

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
| ----- | ------ |
| `textGradient(direction, ...colors)` | Gradyan metin dolgusu |
| `bgGradient({ direction, colors, ... })` | Doğrusal gradyan arka plan |
| `bgBlur({ blur, color })` | Arka plan bulanıklaştırma |
| `borderGradient({ color, borderWidth, borderRadius })` | Gradyan kenarlık |
| `maxLine({ lines, lineHeight })` | Üç nokta ile çok satırlı kırpma |
| `scrollbarStyles(theme, { autoHide: true })` | Temalı yerel kaydırma çubuğu; hassas işaretçilerde üzerine gelindiğinde/odaklanıldığında görünür |
| `hideScrollX` / `hideScrollY` | Gizli kaydırma çubuklu kapsayıcılar (nesneler) |

(Tek başına kaydırma çubuğu/üç nokta yardımcıları da adlarıyla dışa
aktarılır: `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Dairesel klavye odak dış çizgisinin geniş bir tıklama hedefi yerine iç
simgeyi çerçevelemesi gereken kompakt simgeli denetimler için,
`@omnitron-dev/prism/theme` (veya paket kökü) içinden
`iconFocusRingProps(options?: IconFocusRingOptions)` fonksiyonunu odaklanabilir
düğme veya bağlantıya yayın ve kare simge sarmalayıcısını
`data-prism-focus-icon` (veya özel bir `iconSelector`) ile işaretleyin:

```tsx
import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import { iconFocusRingProps, type IconFocusRingOptions } from '@omnitron-dev/prism/theme';

const ringOptions: IconFocusRingOptions = { offset: 2 };

export function CompactIconAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <ButtonBase aria-label={label} onClick={onClick} {...iconFocusRingProps(ringOptions)}>
      <Box component="span" data-prism-focus-icon sx={{ display: 'inline-flex' }}>
        ★
      </Box>
    </ButtonBase>
  );
}
```

`iconFocusRingProps`, `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`
döndürür. `:focus-visible` / `.Mui-focusVisible` dairesel dış çizgisini
`&:has(...)` aracılığıyla eşleşen alt simgeye kaydırır, `forced-colors: active`
altında `Highlight` değerine uyum sağlar, bir işaretçi zaten klavyeyle
odaklanmış bir denetime tıkladığında halkayı bastırır ve `:has()` veya simge
seçicisi mevcut olmadığında zarif bir şekilde geri çekilir.

## Bileşen tema geçersiz kılmaları {#components-theme-overrides}

`overrides` seçeneği aracılığıyla ham MUI bileşen geçersiz kılmalarını geçirin:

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

Proje çapındaki kuralları zorunlu kılmak için kullanışlıdır (örneğin, "tüm
düğmeler `contained` olsun, büyük harf olmasın").

## CSS değişkenlerini dışa aktarma {#css-variables-export}

Bir Prism sağlayıcısının etrafındaki bileşenler ve CSS için, MUI tarafından
üretilen `var(--prism-palette-primary-main)` gibi değişkenleri kullanın.
Bunlar başka bir tema üreticisine gerek kalmadan etkin renk şemasını ve
yapılandırılmış öneki takip eder.

`generateCssVariables(theme, config)`, tek bir çözümlenmiş paleti MUI dışı
tüketiciler için ayrı bir değişken sözlüğüne yansıtır:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Sonuç bir stil sayfası dizesi değil, bir nesnedir. Tarayıcıda bu API ayrıca
yansıtmayı belgeye yükler. Eşleştirilmiş SSR şemaları sağlamaz veya
`PrismThemeScript`'in yerini almaz; sağlayıcının yanında ikinci bir mod sahibi
olarak çalıştırmayın.

## Anti-pattern'ler {#anti-patterns}

- **Bileşenlerde sabit kodlanmış hex renkler.** Karanlık mod ve tema
  değişimlerinin çalışması için `theme.palette.X` / `sx={{ color: 'primary.main' }}`
  kullanın.
- **Her yerde `px` kullanımı.** Boşluk (spacing) birimlerini; tipografi
  için ise göreceli `rem` birimlerini kullanın.
- **Bileşen ağacında birden fazla `<ThemeProvider>` bulunması.** Karışık
  kalıtıma ve mükerrer `CssBaseline` kurallarına yol açar.
- **Tek seferlik renkler için bileşen bazında `styled()` kullanımı.** Tek
  seferlik stiller için `sx`, tekrarlayan kalıplar için `styled()` tercih edin.
- **Çakışan mod sahipleri.** Ayar deposunu (settings store), kontrollü bir üst
  bileşeni veya yerel web sitesi kalıcılığını seçin; site bazında depolama/medya
  dinleyicileri eklemeyin.
- **`styleOverrides` içinde `:not(:first-of-type)` / `:nth-of-type` kardeş
  seçicileri.** MUI v9, eski of-type kalıbını açık konum sınıfları lehine
  kaldırdı (`ToggleButtonGroup` üzerinde `firstButton` / `middleButton` /
  `lastButton`, diğer gruplanmış bileşenlerde benzer etiketler). Tüketiciler
  sarmalayıcı öğeler veya fragment'lar eklediğinde of-type biçimi sessizce
  yanlış çalışır; konum sınıfı bulunmadığında genel amaçlı karşılığı çocuk
  konum seçicileridir (`:first-child` / `:last-child` / `:nth-child`).
- **Bileşen kodunda `forwardRef` sarmalayıcıları.** React 19, `ref` değerini
  props üzerinden otomatik olarak iletir — props arayüzünde
  `ref?: Ref<HTMLElement>` bildirin ve doğrudan kullanın. Ne `forwardRef`
  ne de sonrasında `displayName` ataması gerekir.

## Paylaşılan Omnitron kimliği — `@omnitron-dev/prism/identity` {#omnitron-identity}

Hem Omnitron Console hem de bu dokümantasyon sitesi palet belirteçlerini,
MUI tema geçersiz kılmalarını (override) ve vektör marka işaretini `@omnitron-dev/prism/identity` üzerinden paylaşır:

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
| `omnitronTheme({ mode })` | Eşleştirilmiş açık/koyu MUI geçersiz kılmalarını ve `--omni-*` CSS değişkenlerini döndüren `PrismProvider.themeOverrides` geri çağrısı |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Ham renk, yazı tipi ve yarıçap belirteçleri ile CSS değişkeni eşlemi (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | `state: 'idle' \| 'loading' \| 'success' \| 'error'` durumlarını destekleyen erişilebilir SVG işareti (ekran dışında veya `prefers-reduced-motion` altında animasyonları duraklatır) ve eşleştirilmiş marka kilitlemesi |
| `OmnitronSplash` | `OmnitronMark` etrafında oluşturulmuş tam yüzey yükleme ekranı (splash) |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Favicon'lar veya SSR kabukları için ham SVG yol geometrisi ve statik SVG işaretlemesi |

## Seçkin UI temel bileşenleri — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui`, ağır bileşen paketlerini projeye dahil etmeden temalı
temel bileşenler isteyen tüketiciler için Prism'in hafif MUI v9 giriş
noktasıdır (116 dışa aktarım): `PrismThemeProvider`, `useTheme`, `useMediaQuery`,
`PrismIconProvider`, `Scrollbar`, temel MUI yüzeyleri/girdileri (`Box`, `Stack`,
`Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, …)
ve yerelleştirilmiş tarih/saat girdilerini (`PrismDatePicker`, `PrismTimePicker`,
`PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`) dışa aktarır.

## Uygulama simge aileleri {#application-icon-families}

`@omnitron-dev/prism/icons` paketindeki `PrismIconProvider`, portal bileşenleri de dahil
olmak üzere yerleşimlere, düzenleyicilere, grafiklere ve MUI yuvalarına (slot) anlamsal
bir simge seti sağlar (`@omnitron-dev/prism/icons` ayrıca `createPrismIcon`, `DuotoneIcon`
ve `AddIcon`, `SearchIcon`, `PanelCollapseIcon` gibi 45'ten fazla adlandırılmış anlamsal
simgeyi dışa aktarır). `icons` prop'u kısmi bir `PrismIconSet` kabul eder; eksik yuvalar
üst sağlayıcıdaki veya paketle gelen simgeyi korur. Her yuvanın derleme zamanında
kapsanmasını sağlamak için `Record<PrismIconName, PrismIconComponent>` kullanın ve
bunları sıralamak için `prismIconNames` yapısından yararlanın. Sağlanan bileşenler
`SvgIconProps` kabul eder, SVG `ref` değerini iletir ve MUI erişilebilirlik semantiğini korur.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Uygulama kendi grafik varlıklarını sağlar ve lisanslar. Sağlayıcı simgeleri ağ
üzerinden çekmez veya işlenmiş DOM'u değiştirmez. Bileşen düzeyindeki MUI yuvaları ve
açıkça belirtilen simge prop'ları önceliklidir; iç içe geçmiş sağlayıcılar dıştaki seti
devralır.

## Ayrıca bakınız {#see-also}

- [Bileşen kataloğu](./components.md) — bu belirteçlerle temalandırılmış bileşenler
- [Yerleşimler](./layouts.md) — `<DashboardLayout>` yoğunluk değerini okur
- [Hook kataloğu](./hooks-catalog.md) — `useSettingsStore`, tema duyarlı hook'lar
- [MUI v9 temalama dokümanları](https://mui.com/material-ui/customization/theming/) — temel altyapı
