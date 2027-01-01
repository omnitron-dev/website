---
sidebar_position: 7
id: "tr/frontend/prism/theme"
slug: "/tr/docs/frontend/prism/theme"
title: "Tema"
description: "Palet, tipografi, gölgeler, koyu mod ve hazır temalar."
locale: "tr"
canonicalId: "frontend/prism/theme"
canonicalSha256: "26e2118fa2f44d9c"
---

# Tema {#theme}

Prism'in teması, MUI v9 temasının uzantılarla (özel gölgeler, yoğunluk belirteçleri, marka ön ayarları, çalışma zamanında birincil renk geçersiz kılma) zenginleştirilmiş hâlidir. Üretici fonksiyon `createPrismTheme`'dir — küçük bir üst düzey seçenek kümesinden tam donanımlı bir MUI teması oluşturur.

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

> Çoğu uygulama `createPrismTheme` fonksiyonunu doğrudan çağırmaz — `<PrismProvider>` temayı sizin yerinize ayar deposundan oluşturur. React dışında (SSR, Storybook, testler) bir temaya ihtiyaç duyduğunuzda bu üretici fonksiyonu kullanın. Her `@mui/material/locale` kataloğunu pakete dahil etmekten kaçınmak için `<PrismProvider muiLocale={enUS}>` üzerinden belirli bir MUI `Localization` nesnesi geçin (hem `@omnitron-dev/prism/core` hem de `/core/ltr` üzerinde desteklenir, varsayılan olarak `enUS` kullanılır) veya `@omnitron-dev/prism/theme` içinden `createPrismThemeWithLocale(locale, options)` fonksiyonunu çağırın (string tabanlı `createPrismTheme({ locale })` tam yerel ayar kayıt defterini korur).

## Palet {#palette}

`createPrismTheme` ham bir MUI `palette` nesnesi almaz. Bunun yerine bir `preset` ve (isteğe bağlı olarak) bir `primaryColor` seçersiniz; Prism açık/koyu renk şemaları ve kanal varyantları dahil tüm paleti sizin için oluşturur. Ortaya çıkan `theme.palette`, standart bir MUI paletidir:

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

Marka rengini ayarlamak için `primaryColor: '#7c4dff'` parametresini geçin — Prism açık/koyu tonları ve kontrast metin rengini otomatik olarak türetir. Daha derin özelleştirmeler için `overrides` seçeneği üzerinden ham MUI seçeneklerini iletin (`createPrismTheme({ overrides: { palette: { … } } })`).

### Anlamsal renk belirteçleri {#semantic-colour-tokens}

Uygulama kodunda hex kodlarından kaçının — tema belirteçlerini kullanın:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Bu yaklaşım koyu modun otomatik olarak çalışmasını sağlar ve bileşen koduna dokunmadan temayı yeniden giydirmenize olanak tanır.

### Okunabilir durum yüzeyleri {#readable-status-surfaces}

Standart ve yumuşak (soft) uyarılar, yumuşak çipler (chip) ve yumuşak etiketler ortak bir kontrast politikasını paylaşır. Prism, anlamsal renk tonlarını `background.paper` üzerine bindirilmiş yarı saydam dolgularıyla karşılaştırır ve mümkün olduğunda en az 4.5:1 kontrast oranına sahip bir ton seçer. Renk belirtecini korur ve her iki şema kuralını da üretir; böylece özel CSS değişkeni ön ekleri ve anlık açık/koyu tema geçişleri çalışmaya devam eder. Bu durum, doğrudan `PrismProvider` veya `createPrismTheme` altında kullanılan MUI `Alert` ve `Chip` bileşenlerini de kapsar.

Özel paletler olağan MUI ton rollerini veya Prism'in ters çevrilmiş koyu ölçeğini kullanabilir. Sağlanan tonlardan hiçbiri okunabilir olmadığında ya da bir renk yalnızca tarayıcı tarafından çözümlenebildiğinde, Prism `text.primary` kullanır. Ters çevrilmiş etiketler, temanın beyaz yüzeyini ve gri metin yedeğini kullanır. Tarayıcı tarafından çözümlenen renkler, özel üst öğe arka planları ve uygulama düzeyindeki `sx` geçersiz kılmaları için nihai kullanıcı arayüzünde yine kontrast kontrolleri yapılmalıdır; hesaplama, yarı saydam dolgunun altında opak bir `background.paper` olduğunu varsayar.

Bir uyarının `color` özelliği görünümünü geçersiz kılar; `severity` ise anlamını ve simgesini belirlemeye devam eder. Örneğin, `<Alert severity="warning" color="error">` uyarı simgesiyle birlikte hata paletini kullanır. Durumu açıklamak için rengin yanı sıra metin de kullanın.

## Tipografi {#typography}

Prism üç yazı tipi ailesi tanımlar (`@omnitron-dev/prism/theme` içindeki `typography.fontFamily`) ve `CreatePrismThemeOptions.fontSize` değerini varsayılan olarak **`16`** px olarak belirler (`12–20` aralığına sınırlandırılır):

- **`primary`** (gövde ve kullanıcı arayüzü): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (`h1`–`h6` başlıkları): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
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

## Boşluklar {#spacing}

`spacing: 8`, `theme.spacing(N) === 8 × N` piksel anlamına gelir. `sx` kısayolu sayıları boşluk birimi olarak yorumlar:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Kural: Piksel değerleri (`p: '16px'`) yerine boşluk birimini (`p: 2`) kullanın — bu sayede ritim tutarlı ve ayarlanabilir kalır.

## Şekil ve gölgeler {#shape--shadows}

Temel köşe yuvarlaklığını `borderRadius` seçeneğiyle (piksel cinsinden bir sayı olarak) ayarlayın — `createPrismTheme({ borderRadius: 8 })`. Bu değer, oluşturulan MUI temasında `theme.shape.borderRadius` olarak yer alır. Gölgeler, `createShadows(primaryColor?, opacityMultiplier?)` tarafından üretilen standart 25 adımlı MUI `shadows` demetini (tuple) kullanır (ayrıca koyu yüzeyler için `darkShadow` bulunur; `PrismTheme` bir `customShadows` nesnesi **eklemez**):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

`theme.shadows` içinden bir adım seçmek için `<Paper elevation={N}>` veya `sx={{ boxShadow: 2 }}` kullanın. `@omnitron-dev/prism/theme` ayrıca `generateColorScale`, `invertColorScale`, `getContrastRatio`, `getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`, `PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`, `syntaxHighlightStyles` gibi renk ve mixin yardımcılarını ve animasyon karelerini (`spinKeyframes`, `pulseKeyframes`, `shimmerKeyframes`, `fadeInKeyframes`, `slideUpKeyframes`) dışa aktarır.

## Koyu mod {#dark-mode}

Prism her iki MUI renk şemasını da derler. Bir bileşen renkler için CSS değişkenlerini ve şemaya özgü kurallar için `theme.applyStyles('dark', styles)` yöntemini kullanır; işlenen stillerini `theme.palette.mode` ile seçmemelidir.

`PrismProvider` üç açık sahiplik modelini destekler:

| Sahip | Sağlayıcı yapılandırması | Tercihi güncelleme |
| --- | --- | --- |
| Uygulama ayarları | Mod prop'u yok | `usePrismContext().setMode()` veya ayar deposu |
| Üst bileşen | `mode` ve `onModeChange` | Üst bileşen kontrollü prop'u günceller |
| Web sitesi tercihi | `modeStorageKey` ve isteğe bağlı `defaultMode` | `usePrismContext().setMode()`; yerel MUI bunu kalıcı hâle getirir ve senkronize eder |

`mode` ile `modeStorageKey` özelliklerini birlikte kullanmayın. Kontrollü seçim hiçbir zaman global Prism ayar deposuna yazmaz. Tercih `light`, `dark` veya `system` olur; `theme.palette.mode` ise çözümlenmiş palettir. `toggleMode()` karşıt çözümlenmiş paleti seçerken, `setMode('system')` işletim sistemi takibini geri yükler.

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

`PrismProvider`, kullanıcının **Save** (Kaydet) seçeneğini seçmeden önce renk, kontrast, ön ayar veya yazı tipi boyutu değişikliğini görmek istediği formlar için bir `appearance` prop'u kabul eder. Taslağı formda tutun. Yalnızca önizlenen alanları geçin ve açık veya koyu modu önizlerken `mode` prop'unu ayrı olarak geçin. **Cancel** (İptal) taslağı temizler ve kayıtlı görünümü geri yükler. Sayfayı yenilemek de taslağı siler.

Uzak bir tercihi kaydetmek için sunucunun taslağı kabul etmesini bekleyin, ardından onaylanan değerleri `useSettingsStore.getState().updateSettings(values)` ile uygulayın. Kaydetme başarısız olursa, yeniden denemek için taslağı kullanılabilir tutun. [Sağlayıcı uygulaması](https://github.com/omnitron-dev/omni/blob/v0.4.45/packages/prism/src/core/provider-root.tsx)

### RTL paketi olmadan sabit LTR sağlayıcısı (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Çalışma zamanında RTL çevirmesine ihtiyaç duymayan soldan sağa (LTR) uygulamalar, `PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`, `createPrismSsrThemeScope`, `PrismContext` ve `usePrismContext` öğelerini `@omnitron-dev/prism/core` yerine `@omnitron-dev/prism/core/ltr` adresinden içe aktarabilir. LTR giriş noktası `stylis-plugin-rtl` paketini içe aktarmadan aynı Emotion önbelleğini, paletleri, temel stilleri ve yerelleştirmeyi paylaşır:

- `features.rtl` değeri `false` olarak zorlanır ve `theme.direction` `'ltr'` olarak kalır.
- `defaultSettings.direction` yok sayılır ve `setDirection()` işlevsiz (no-op) hâle gelir; böylece depolamada önceden kalıcı hâle getirilmiş herhangi bir RTL tercihi üzerine yazılmak yerine dokunulmadan bırakılır.
- `@omnitron-dev/prism/core/ltr` paketini sunucu ve istemci giriş noktalarında tutarlı bir şekilde içe aktarın; aynı paket içinde herhangi bir yerde tam `@omnitron-dev/prism/core` giriş noktasının içe aktarılması `stylis-plugin-rtl` eklentisini yeniden dahil eder.

### Yanlış tema parlamasını önleme (SSR) {#flash-of-wrong-theme-prevention-ssr}

Sunucu düzeninde ve istemci ağacında aynı `PrismProvider` yapılandırmasını (`modeStorageKey` ve `defaultMode`) kullanın ve görünür içerikten önce `PrismThemeScript` bileşenini render edin. Bu bileşen MUI'nin `InitColorSchemeScript` aracını ve sağlayıcının gerçek seçicisini kullanır; ayrı bir site başlatıcısı, depolama dinleyicisi veya CSS paleti eklemeyin.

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

Her iki palet de statik HTML'de mevcuttur. Küçük başlangıç betiği, React yüklenmeden önce kaydedilmiş tercihi seçer. Açık bir `system` varsayılanı ayrıca JavaScript veya depolama erişimi olmayan bir okuyucu için bir CSS medya yedeği üretir. Açık ışık/koyu tercihler ve zorunlu modlar önceliklidir. Betik bir CSP `nonce` değeri kabul eder; bir sağlayıcı dışında render edildiğinde eşleşen `attribute` değerini geçin.

Lumen gibi toplayıcı bir oluşturucuda (collecting renderer), Prism ayrıca standart sınıf veya veri özniteliği seçicisi için düşük öncelikli bir tuval (canvas) kuralı sağlar. Sabit bir palet arka planıyla tarayıcı, harici CSS ulaşmadan önce kaydedilmiş modu boyayabilir. Bir CSS değişkeni olarak ifade edilen arka plan ise yine de tanımına ihtiyaç duyar. Hem betik hem de stil politikalarında aynı nonce değerine izin verin. Sitenin kendi stilleri önceliklidir.

İlk boyamayı (first paint) doğrulamak için Açık mod kullanan bir sistemde Koyu modu seçin, harici CSS'i geciktirin ve sayfayı yenileyin. İlk istemci modülü çalışmadan önce belge arka planını inceleyin. Tercihleri tersine çevirerek ve System seçiliyken işlemi tekrarlayın.

Bir uygulama paleti için `themeOverrides={({ mode }) => ({ palette: ... })}` geçin. Üretici bu geri çağırmayı hiçbir zaman `system` için değil, **her iki** somut mod için değerlendirir. Ortak tipografi ve bileşen tanımlarını bu geri çağırmanın modundan bağımsız tutun. Bileşen stilleri `theme.vars` ve `theme.applyStyles()` kullanır; böylece başlangıçtaki sunucu ve istemci işaretlemeleri kararlı kalır.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Hazır temalar {#presets}

Yaygın estetikler için önceden ayarlanmış paletler. `preset` seçeneği üzerinden adıyla birini seçin:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Kullanılabilir hazır temalar (`PRESET_NAMES`): `default-light`, `default-dark`, `luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`, `minimal`. Her hazır tema eşleştirilmiş açık ve koyu paletler sunar. Görsel kimliği seçili modun yerini almaz. Bir hazır tema seçin, ardından üzerine `primaryColor`, `borderRadius` ve `density` ekleyin.

## Yoğunluk {#density}

Üç yoğunluk seviyesi boşluk + tipografi + denetim boyutlarını ayarlar:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tablolar, listeler, formlar ve iletişim kutuları otomatik olarak yanıt verir. Bilgi yoğunluğu yüksek yönetici arayüzleri için kullanışlıdır.

## Mixin'ler {#mixins}

Yeniden kullanılabilir stil yardımcıları (çoğu `sx` içine yaydığınız bir `CSSObject` döndüren fonksiyonlardır):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Yerleşik mixin'ler (`mixins` nesnesindeki anahtarlar):

| Mixin | Etki |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Degrade metin dolgusu |
| `bgGradient({ direction, colors, ... })` | Doğrusal degrade arka plan |
| `bgBlur({ blur, color })` | Arka plan bulanıklığı (backdrop blur) |
| `borderGradient({ color, borderWidth, borderRadius })` | Degrade kenarlık |
| `maxLine({ lines, lineHeight })` | Üç nokta ile çok satırlı kırpma |
| `scrollbarStyles(theme, { autoHide: true })` | Yerel temalı kaydırma çubuğu; hassas işaretçilerde üzerine gelme/odaklanmada görünür |
| `hideScrollX` / `hideScrollY` | Gizli kaydırma çubuklu kapsayıcılar (nesneler) |

(Bağımsız kaydırma çubuğu/üç nokta yardımcıları da adlarıyla dışa aktarılır: `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Dairesel klavye odak dış çizgisinin geniş bir tıklama hedefi yerine iç simgeyi çerçevelemesi gereken kompakt simge taşıyan denetimler için, `@omnitron-dev/prism/theme` (veya paket kökü) içinden `iconFocusRingProps(options?: IconFocusRingOptions)` fonksiyonunu odaklanabilir düğmeye veya bağlantıya yayın ve kare simge sarmalayıcısını `data-prism-focus-icon` (veya özel bir `iconSelector`) ile işaretleyin:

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

`iconFocusRingProps` fonksiyonu `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }` döndürür. `&:has(...)` aracılığıyla `:focus-visible` / `.Mui-focusVisible` dairesel dış çizgisini eşleşen alt simgeye kaydırır, `forced-colors: active` altında `Highlight` rengine uyum sağlar, bir işaretçi zaten klavyeyle odaklanmış bir denetime tıkladığında halkayı bastırır ve `:has()` veya simge seçici olmadığında zarif bir şekilde geri çekilir.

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

Proje genelindeki kuralları zorunlu kılmak için kullanışlıdır (örneğin, "tüm düğmeler `contained` olsun, büyük harf olmasın").

## CSS değişkenleri dışa aktarımı {#css-variables-export}

Bir Prism sağlayıcısı çevresindeki bileşenler ve CSS için, `var(--prism-palette-primary-main)` gibi MUI tarafından üretilen değişkenleri kullanın. Bunlar başka bir tema oluşturucuya gerek kalmadan etkin renk şemasını ve yapılandırılmış ön eki takip eder.

`generateCssVariables(theme, config)`, MUI dışı tüketiciler için çözümlenmiş tek bir paleti ayrı bir değişken sözlüğüne yansıtır:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Sonuç bir stil sayfası dizesi değil, bir nesnedir. Tarayıcıda bu API aynı zamanda yansıtmayı belgeye (document) yükler. Eşleştirilmiş SSR şemaları sağlamaz veya `PrismThemeScript` yerine geçmez; sağlayıcının yanında ikinci bir mod sahibi olarak çalıştırmayın.

## Anti-desenler {#anti-patterns}

- **Bileşenlerde sabit kodlanmış hex renkler.** Koyu mod ve tema geçişlerinin çalışması için `theme.palette.X` / `sx={{ color: 'primary.main' }}` kullanın.
- **Her yerde `px` kullanımı.** Boşluk (spacing) birimlerini; tipografi için ise göreceli `rem` birimlerini kullanın.
- **Ağaçta birden fazla `<ThemeProvider>` bulunması.** Karmaşık miras alma ve yinelenen `CssBaseline` kurallarına yol açar.
- **Tek seferlik renkler için bileşen bazlı `styled()`.** Tek seferlik kullanımlar için `sx` prop'unu; tekrarlanan desenler için `styled()` yöntemini tercih edin.
- **Rekabet eden mod sahipleri.** Ayar deposunu (settings store), kontrollü bir üst bileşeni veya yerel web sitesi kalıcılığını seçin; site bazlı depolama/medya dinleyicileri eklemeyin.
- **`styleOverrides` içinde `:not(:first-of-type)` / `:nth-of-type` kardeş seçiciler.** MUI v9, eski `of-type` desenini bırakarak açık konum sınıflarını (`ToggleButtonGroup` üzerinde `firstButton` / `middleButton` / `lastButton`, diğer gruplanmış bileşenlerde benzer etiketler) benimsemiştir. Tüketiciler sarmalayıcı öğeler veya fragment'lar eklediğinde `of-type` biçimi sessizce hatalı çalışır; konum sınıfı bulunmadığında genel amaçlı karşılığı alt öğe konumu (`:first-child` / `:last-child` / `:nth-child`) seçicileridir.
- **Bileşen kodunda `forwardRef` sarmalayıcıları.** React 19, `ref` değerini props üzerinden otomatik olarak iletir — props arayüzünde `ref?: Ref<HTMLElement>` bildirin ve doğrudan kullanın. Ne `forwardRef` ne de ardından `displayName` tanımı gerekir.

## Paylaşılan Omnitron kimliği — `@omnitron-dev/prism/identity` {#omnitron-identity}

Hem Omnitron Console hem de bu dokümantasyon sitesi palet token'larını, MUI tema geçersiz kılmalarını ve vektör marka işaretini `@omnitron-dev/prism/identity` üzerinden paylaşır:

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
| `omnitronTokens` / `omnitronCssVariables(mode)` | Ham renk, yazı tipi ve köşe yarıçapı token'ları ile CSS değişken eşlemesi (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | `state: 'idle' \| 'loading' \| 'success' \| 'error'` durumunu destekleyen (ekran dışındayken veya `prefers-reduced-motion` altında animasyonları duraklatan) erişilebilir SVG işareti ve eşleştirilmiş marka kilidi |
| `OmnitronSplash` | `OmnitronMark` etrafında oluşturulmuş tam yüzey yükleme ekranı |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Favicon'lar veya SSR kabukları için ham SVG yol geometrisi ve statik SVG işaretlemesi |

## Seçkin UI temel bileşenleri — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui`, ağır bileşen paketlerini projeye dahil etmeden temalı temel bileşenler isteyen tüketiciler için Prism'in hafif MUI v9 giriş noktasıdır (118 dışa aktarım): `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx` (simge/avatar/silme denetimlerini küçültmeden ve yoğunluk duyarlı `minHeight` değerini koruyarak uzun boşluksuz chip etiketleri için isteğe bağlı satır kaydırma yardımcısı; üst öğede `minWidth: 0` değerini koruyun), `Scrollbar`, temel MUI yüzeyleri/girdileri (`Box`, `Stack`, `Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, …) ve yerelleştirilmiş tarih/saat girdilerini (`PrismDatePicker`, `PrismTimePicker`, `PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`) dışa aktarır.

## Uygulama simge aileleri {#application-icon-families}

`@omnitron-dev/prism/icons` içindeki `PrismIconProvider`, portallar da dahil olmak üzere düzenlere, düzenleyicilere, grafiklere ve MUI yuvalarına anlamsal bir simge kümesi sağlar (`@omnitron-dev/prism/icons` ayrıca `createPrismIcon`, `DuotoneIcon`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon` [mod seçeneklerinden ayrı olarak görünüm menüsü başlatıcıları için `themePicker` yuvası], `CameraIcon` [`camera` yuvası] ve `AddIcon`, `SearchIcon`, `PanelCollapseIcon` gibi 45'ten fazla adlandırılmış anlamsal simgeyi de dışa aktarır). `icons` prop'u kısmi bir `PrismIconSet` kabul eder ve geçersiz kılmaları işlenen her yuva için tembel olarak (lazily) çözümler (SSR sırasında yükleyicileri çağırmadan React bileşeni, `forwardRef`, `memo` ve `lazy` sarmalayıcılarını doğrular); eksik yuvalar üst veya paket içindeki simgeyi korur. Seçici sayfa bazlı paketleme için doğrulanmış bir simge yuvası alt kümesi seçmek üzere `selectPrismIcons(profile, names)` (bilinmeyen yuvalarda veya geçersiz bileşenlerde `TypeError` fırlatır), her yuvayı derleme zamanında kapsamak için `Record<PrismIconName, PrismIconComponent>` ve bunları listelemek için `prismIconNames` kullanın. Sağlanan bileşenler `SvgIconProps` kabul eder, SVG ref'ini iletir ve MUI erişilebilirlik anlambilimini korur.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Uygulama kendi görsellerini sağlar ve lisanslar. Sağlayıcı simgeleri ağdan getirmez veya işlenmiş DOM'u değiştirmez. Bileşen düzeyindeki MUI yuvaları ve açıkça belirtilen simge prop'ları önceliklidir; iç içe sağlayıcılar dıştaki kümeyi miras alır.

## Ayrıca bkz. {#see-also}

- [Bileşenler kataloğu](./components.md) — bu token'lar aracılığıyla temalandırılan bileşenler
- [Düzenler](./layouts.md) — `<DashboardLayout>` yoğunluğu okur
- [Hook'lar kataloğu](./hooks-catalog.md) — `useSettingsStore`, tema duyarlı hook'lar
- [MUI v9 temalama belgeleri](https://mui.com/material-ui/customization/theming/) — temel altyapı
