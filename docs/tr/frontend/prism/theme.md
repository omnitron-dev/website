---
sidebar_position: 7
id: "tr/frontend/prism/theme"
slug: "/tr/docs/frontend/prism/theme"
title: "Tema"
description: "Palet, tipografi, gölgeler, karanlık mod, hazır ayarlar."
locale: "tr"
canonicalId: "frontend/prism/theme"
canonicalSha256: "aca94719b72c0a84"
---

# Tema {#theme}

Prism'in teması, MUI v9 temasının ve üzerine eklenen uzantıların (özel gölgeler,
yoğunluk belirteçleri, marka hazır ayarları, çalışma zamanında birincil renk
geçersiz kılma) birleşimidir. Üretici fonksiyon `createPrismTheme`'dir; küçük bir
üst düzey seçenek kümesinden tam teşekküllü bir MUI teması oluşturur.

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
> temayı sizin yerinize ayarlar deposundan (settings store) oluşturur. React
> dışında (SSR, Storybook, testler) bir temaya ihtiyaç duyduğunuzda bu üretici
> fonksiyonu kullanın.

## Palet {#palette}

`createPrismTheme`, ham bir MUI `palette` nesnesi almaz. Bunun yerine bir
`preset` ve (isteğe bağlı olarak) bir `primaryColor` seçersiniz; Prism da
açık/koyu renk şemaları ve kanal varyantları dahil olmak üzere tüm paleti sizin
için oluşturur. Ortaya çıkan `theme.palette`, standart bir MUI paletidir:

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

Marka rengini belirlemek için `primaryColor: '#7c4dff'` geçin — Prism açık/koyu
tonları ve kontrast metin rengini türetir. Daha derin özelleştirmeler için
`overrides` seçeneği üzerinden ham MUI seçeneklerini iletin
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Anlamsal renk belirteçleri {#semantic-colour-tokens}

Uygulama kodunda hex kodları kullanmaktan kaçının — tema belirteçlerini kullanın:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Bu yaklaşım karanlık modun otomatik olarak çalışmasını sürdürür ve bileşen
koduna dokunmadan görünümü yeniden tasarlamanıza olanak tanır.

### Okunabilir durum yüzeyleri {#readable-status-surfaces}

Standart ve yumuşak (soft) uyarılar, yumuşak çipler (chip) ve yumuşak etiketler
tek bir kontrast politikasını paylaşır. Prism, anlamsal renk tonlarını
`background.paper` üzerine birleştirilmiş yarı saydam dolgularıyla karşılaştırır
ve mevcut olduğunda en az 4.5:1 kontrast oranına sahip bir ton seçer. Renk
belirtecini korur ve her iki şema kuralını da üretir; böylece özel CSS değişkeni
önekleri ve canlı açık/koyu geçişi çalışmaya devam eder. Bu durum doğrudan
`PrismProvider` veya `createPrismTheme` altında kullanılan MUI `Alert` ve
`Chip` bileşenlerini de kapsar.

Özel paletler, sıradan MUI tonal rollerini veya Prism'in ters çevrilmiş koyu
ölçeğini kullanabilir. Sağlanan tonların hiçbiri okunabilir olmadığında veya
bir renk yalnızca tarayıcı tarafından çözümlenebildiğinde Prism `text.primary`
kullanır. Ters çevrilmiş etiketler, temanın beyaz yüzeyini ve gri metin yedeğini
kullanır. Tarayıcı tarafından çözümlenen renkler, özel üst arka planlar ve
uygulama `sx` geçersiz kılmaları için son kullanıcı arayüzünde yine de kontrast
kontrolleri gerekir; hesaplama, yarı saydam dolgunun altında opak bir
`background.paper` olduğunu varsayar.

Bir uyarının `color` özelliği görünümünü geçersiz kılar; `severity` ise anlamını
ve simgesini seçmeye devam eder. Örneğin, `<Alert severity="warning" color="error">`
uyarı simgesiyle birlikte hata paletini kullanır. Durumu açıklamak için rengin
yanı sıra metin de kullanın.

## Tipografi {#typography}

Prism üç yazı tipi ailesi tanımlar (`@omnitron-dev/prism/theme` içindeki
`typography.fontFamily`) ve `CreatePrismThemeOptions.fontSize` değerini
varsayılan olarak **`16`** px yapar (`12–20` aralığına sabitlenir):

- **`primary`** (gövde ve kullanıcı arayüzü): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (başlıklar `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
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

`<Typography>` veya `sx` ile uygulayın:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Boşluklar {#spacing}

`spacing: 8`, `theme.spacing(N) === 8 × N` piksel anlamına gelir. `sx`
kısayolu sayıları boşluk birimi olarak yorumlar:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Kural: piksel değerleri (`p: '16px'`) yerine boşluk birimini (`p: 2`) kullanın
— bu sayede ritim tutarlı ve ayarlanabilir kalır.

## Şekil ve gölgeler {#shape--shadows}

Temel köşe yarıçapını `borderRadius` seçeneği (px cinsinden bir sayı) ile
belirleyin — `createPrismTheme({ borderRadius: 8 })`. Bu değer, oluşturulan
MUI temasında `theme.shape.borderRadius` olarak yer alır. Gölgeler,
`createShadows(primaryColor?, opacityMultiplier?)` tarafından üretilen standart
25 adımlı MUI `shadows` demetini kullanır (artı koyu yüzeyler için `darkShadow`;
`PrismTheme` bir `customShadows` nesnesi **eklemez**):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

`theme.shadows` içinden bir adım seçmek için `<Paper elevation={N}>` veya
`sx={{ boxShadow: 2 }}` kullanın. `@omnitron-dev/prism/theme` ayrıca
`generateColorScale`, `invertColorScale`, `getContrastRatio`, `getContrastText`,
`lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`,
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`,
`syntaxHighlightStyles` dahil renk ve mixin yardımcılarını ve animasyon
anahtar karelerini (`spinKeyframes`, `pulseKeyframes`, `shimmerKeyframes`,
`fadeInKeyframes`, `slideUpKeyframes`) dışa aktarır.

## Karanlık mod {#dark-mode}

Prism her iki MUI renk şemasını da derler. Bir bileşen renkler için CSS
değişkenlerini ve şemaya özgü kurallar için `theme.applyStyles('dark', styles)`
yöntemini kullanır; render edilen stillerini `theme.palette.mode` ile
seçmemelidir.

`PrismProvider` üç açık sahiplik modelini destekler:

| Sahip | Sağlayıcı yapılandırması | Tercihi güncelleme |
| --- | --- | --- |
| Uygulama ayarları | Mod prop'u yok | `usePrismContext().setMode()` veya ayarlar deposu |
| Üst bileşen | `mode` ve `onModeChange` | Üst bileşen kontrollü prop'u günceller |
| Web sitesi tercihi | `modeStorageKey` ve isteğe bağlı `defaultMode` | `usePrismContext().setMode()`; yerel MUI bunu kalıcı kılar ve senkronize eder |

`mode` ile `modeStorageKey`'i birlikte kullanmayın. Kontrollü seçim hiçbir
zaman global Prism ayarlar deposuna yazmaz. Tercih `light`, `dark` veya
`system` olabilir; `theme.palette.mode` ise çözümlenmiş palettir.
`toggleMode()` karşıt çözümlenmiş paleti seçerken, `setMode('system')`
işletim sistemi takibini geri yükler.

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

`PrismProvider`, kullanıcının **Kaydet** seçeneğini seçmeden önce renk,
kontrast, hazır ayar veya yazı tipi boyutu değişikliğini görmek istediği
formlar için bir `appearance` prop'u kabul eder. Taslağı formda tutun. Yalnızca
önizlenen alanları geçin ve açık ya da koyu modu önizlerken `mode` değerini
ayrı olarak geçin. **İptal** taslağı temizler ve kaydedilmiş görünümü geri
yükler. Sayfanın yenilenmesi de taslağı atar.

Uzak bir tercihi kaydetmek için sunucunun taslağı kabul etmesini bekleyin,
ardından onaylanan değerleri `useSettingsStore.getState().updateSettings(values)`
ile uygulayın. Kaydetme başarısız olursa, yeniden denemek için taslağı
kullanılabilir tutun. [Sağlayıcı implementasyonu](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/prism/src/core/provider.tsx)

### Yanlış tema parlamasını önleme (SSR) {#flash-of-wrong-theme-prevention-ssr}

Sunucu düzeninde ve istemci ağacında aynı `PrismProvider` yapılandırmasını
(`modeStorageKey` ve `defaultMode`) kullanın ve görünür içerikten önce
`PrismThemeScript`'i render edin. Bu bileşen MUI'nin `InitColorSchemeScript`'ini
ve sağlayıcının gerçek seçicisini kullanır; ayrı bir site başlatıcısı, depolama
dinleyicisi veya CSS paleti eklemeyin.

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

Her iki palet de statik HTML içinde mevcuttur. Küçük başlangıç betiği, React
yüklenmeden önce kayıtlı tercihi seçer. Açık bir `system` varsayılanı,
JavaScript veya depolama erişimi olmayan bir okuyucu için bir CSS medya yedeği
de üretir. Açık açık/koyu tercihleri ve zorlanan modlar önceliklidir. Betik bir
CSP `nonce` değeri kabul eder; bir sağlayıcı dışında render edildiğinde eşleşen
`attribute` değerini geçin.

Lumen gibi toplayıcı bir render motorunda Prism, standart sınıf veya veri
özniteliği seçicisi için düşük öncelikli bir tuval (canvas) kuralı da sağlar.
Değişmez (literal) bir palet arka planı ile tarayıcı, harici CSS ulaşmadan önce
kayıtlı modu boyayabilir. Bir CSS değişkeni olarak ifade edilen arka planın ise
hâlâ tanımına ihtiyacı vardır. Hem betik hem de stil politikalarında aynı nonce
değerine izin verin. Sitenin kendi stilleri önceliklidir.

İlk boyamayı doğrulamak için Açık kullanan bir sistemde Koyu seçeneğini seçin,
harici CSS'i geciktirin ve sayfayı yenileyin. İlk istemci modülü çalışmadan
önce belge arka planını inceleyin. Tercihleri tersine çevirerek ve Sistem
seçiliyken işlemi tekrarlayın.

Bir uygulama paleti için `themeOverrides={({ mode }) => ({ palette: ... })}`
geçin. Üretici fonksiyon bu geri çağrımı hiçbir zaman `system` için değil,
**her iki** somut mod için değerlendirir. Ortak tipografi ve bileşen tanımlarını
bu geri çağrımın modundan bağımsız tutun. Bileşen stilleri, ilk sunucu ve
istemci işaretlemelerinin kararlı kalması için `theme.vars` ve
`theme.applyStyles()` kullanır.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Hazır ayarlar {#presets}

Yaygın estetik yaklaşımlar için önceden ayarlanmış paletler. `preset` seçeneği
ile ada göre birini seçin:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Kullanılabilir hazır ayarlar (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Her hazır ayar, eşleştirilmiş açık ve koyu paletler sunar. Görsel
kimliği seçilen modun yerini almaz. Bir hazır ayar seçin, ardından üzerine
`primaryColor`, `borderRadius` ve `density` ekleyin.

## Yoğunluk {#density}

Üç yoğunluk düzeyi; boşlukları, tipografiyi ve denetim boyutlarını ayarlar:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tablolar, listeler, formlar ve iletişim kutuları otomatik olarak yanıt verir.
Bilgi yoğunluğu yüksek yönetim arayüzleri için kullanışlıdır.

## Mixin'ler {#mixins}

Yeniden kullanılabilir stil yardımcıları (çoğu `sx` içine yaydığınız bir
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
| `bgBlur({ blur, color })` | Arka plan bulanıklığı (backdrop blur) |
| `borderGradient({ color, borderWidth, borderRadius })` | Gradyan kenarlık |
| `maxLine({ lines, lineHeight })` | Üç nokta ile çok satırlı kırpma |
| `scrollbarStyles(theme, { autoHide: true })` | Temalı yerel kaydırma çubuğu; hassas işaretçilerde üzerine gelindiğinde/odaklanıldığında görünür |
| `hideScrollX` / `hideScrollY` | Gizli kaydırma çubuklu kapsayıcılar (nesneler) |

(Tek başına kullanılabilen kaydırma çubuğu/üç nokta yardımcıları da ada göre
dışa aktarılır: `customScrollbarMixin`, `hideScrollbarMixin`,
`textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## Bileşen tema geçersiz kılmaları {#components-theme-overrides}

`overrides` seçeneği üzerinden ham MUI bileşen geçersiz kılmalarını iletin:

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

Proje genelindeki kuralları zorunlu kılmak için kullanışlıdır (ör. "tüm
düğmeler contained olsun, büyük harf olmasın").

## CSS değişkenleri dışa aktarımı {#css-variables-export}

Bir Prism sağlayıcısı etrafındaki bileşenler ve CSS için,
`var(--prism-palette-primary-main)` gibi MUI tarafından üretilen değişkenleri
kullanın. Bunlar başka bir tema oluşturucuya gerek kalmadan etkin renk
şemasını ve yapılandırılmış öneki takip eder.

`generateCssVariables(theme, config)`, tek bir çözümlenmiş paleti MUI
dışındaki tüketiciler için ayrı bir değişken sözlüğüne yansıtır:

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
`PrismThemeScript`'in yerini almaz; bunu sağlayıcının yanında ikinci bir mod
sahibi olarak çalıştırmayın.

## Anti-pattern'ler {#anti-patterns}

- **Bileşenlerde sabit kodlanmış hex renkler.** Karanlık mod + tema
  değişikliklerinin çalışması için `theme.palette.X` /
  `sx={{ color: 'primary.main' }}` kullanın.
- **Her yerde `px`.** Boşluk birimlerini; tipografi için ise göreceli `rem`
  değerlerini kullanın.
- **Ağaçta birden fazla `<ThemeProvider>`.** Karışık kalıtıma ve yinelenen
  `CssBaseline` kurallarına yol açar.
- **Tek seferlik renkler için bileşen bazlı `styled()`.** Tek seferlik
  kullanımlar için `sx`; tekrarlayan kalıplar için `styled()` tercih edin.
- **Rekabet eden mod sahipleri.** Ayarlar deposunu, kontrollü bir üst
  bileşeni veya yerel web sitesi kalıcılığını seçin; site bazlı
  depolama/medya dinleyicileri eklemeyin.
- **`styleOverrides` içinde `:not(:first-of-type)` / `:nth-of-type` kardeş
  seçicileri.** MUI v9, eski of-type kalıbını açık konum sınıfları lehine
  (`ToggleButtonGroup` üzerinde `firstButton` / `middleButton` / `lastButton`,
  diğer gruplanmış bileşenlerde benzer etiketler) bıraktı. Tüketiciler
  sarmalayıcı öğeler veya fragment'lar eklediğinde of-type biçimi sessizce
  yanlış hedefler; konum sınıfı bulunmadığında genel amaçlı karşılık alt öğe
  konumudur (`:first-child` / `:last-child` / `:nth-child`).
- **Bileşen kodunda `forwardRef` sarmalayıcıları.** React 19 `ref` değerini
  prop'lar üzerinden otomatik olarak iletir — prop arayüzünde
  `ref?: Ref<HTMLElement>` bildirin ve doğrudan kullanın. Ne `forwardRef` ne
  de devamında `displayName` gerekir.

## Paylaşılan Omnitron kimliği — `@omnitron-dev/prism/identity` {#omnitron-identity}

Hem Omnitron Console hem de bu dokümantasyon sitesi palet belirteçlerini,
MUI tema geçersiz kılmalarını ve vektör marka işaretini `@omnitron-dev/prism/identity` üzerinden paylaşır:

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
| `omnitronTokens` / `omnitronCssVariables(mode)` | Ham renk, yazı tipi ve köşe yuvarlaklığı belirteçleri ile CSS değişken eşlemesi (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | `state: 'idle' \| 'loading' \| 'success' \| 'error'` durumunu destekleyen (ekran dışında veya `prefers-reduced-motion` altında animasyonları duraklatan) erişilebilir SVG işareti ve eşleştirilmiş marka kilidi |
| `OmnitronSplash` | `OmnitronMark` etrafında oluşturulmuş tam yüzeyli yükleme ekranı |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Favicon'lar veya SSR kabukları için ham SVG yol geometrisi ve statik SVG işaretlemesi |

## Seçilmiş UI temel bileşenleri — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui`, ağır bileşen paketlerini dahil etmeden temalı temel
bileşenler isteyen tüketiciler için Prism'in hafif MUI v9 giriş noktasıdır (116
dışa aktarım): `PrismThemeProvider`, `useTheme`, `useMediaQuery`,
`PrismIconProvider`, `Scrollbar`, temel MUI yüzeylerini/girdilerini (`Box`, `Stack`,
`Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, …)
ve yerelleştirilmiş tarih/saat girdilerini (`PrismDatePicker`, `PrismTimePicker`,
`PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`) dışa aktarır.

## Uygulama simge aileleri {#application-icon-families}

`@omnitron-dev/prism/icons` içindeki `PrismIconProvider`, portallar da dahil olmak
üzere düzenlere, düzenleyicilere, grafiklere ve MUI yuvalarına anlamsal bir simge
kümesi sağlar (`@omnitron-dev/prism/icons` ayrıca `createPrismIcon`, `DuotoneIcon`
ve `AddIcon`, `SearchIcon`, `PanelCollapseIcon` gibi 45'ten fazla adlandırılmış
anlamsal simgeyi de dışa aktarır). `icons` prop'u kısmi bir `PrismIconSet` kabul
eder; eksik yuvalar üst sağlayıcıdaki veya paketle gelen simgeyi korur. Her
yuvanın derleme zamanı kapsamını sağlamak için `Record<PrismIconName, PrismIconComponent>`
türünü ve bunları listelemek için `prismIconNames` değerini kullanın. Sağlanan
bileşenler `SvgIconProps` kabul eder, SVG ref'ini iletir ve MUI erişilebilirlik
anlambilimini korur.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Uygulama kendi görsellerini sağlar ve lisanslar. Sağlayıcı simgeleri ağdan
getirmez veya işlenmiş DOM'u değiştirmez. Bileşen düzeyindeki MUI yuvaları ve
açıkça belirtilen simge prop'ları önceliklidir; iç içe geçmiş sağlayıcılar
dıştaki kümeyi miras alır.

## Ayrıca bakınız {#see-also}

- [Bileşen kataloğu](./components.md) — bu belirteçlerle temalandırılmış bileşenler
- [Düzenler](./layouts.md) — `<DashboardLayout>` yoğunluğu okur
- [Hook kataloğu](./hooks-catalog.md) — `useSettingsStore`, tema duyarlı hook'lar
- [MUI v9 tema dokümantasyonu](https://mui.com/material-ui/customization/theming/) — temel altyapı
