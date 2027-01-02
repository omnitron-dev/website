---
sidebar_position: 7
id: "tr/frontend/prism/theme"
slug: "/tr/docs/frontend/prism/theme"
title: "Tema"
description: "Palet, tipografi, gölgeler, koyu mod, ön ayarlar."
locale: "tr"
canonicalId: "frontend/prism/theme"
canonicalSha256: "39a3d0925456a44a"
---

# Tema {#theme}

Prism'in teması, MUI v9 temasının üzerine eklenen uzantılardan oluşur (özel gölgeler, yoğunluk belirteçleri, marka ön ayarları, çalışma zamanında birincil renk geçersiz kılma). Üretici işlev `createPrismTheme` olup küçük bir üst düzey seçenek kümesinden eksiksiz bir MUI teması oluşturur.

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

> Çoğu uygulama `createPrismTheme` işlevini doğrudan çağırmaz — `<PrismProvider>` temayı ayar deposundan sizin için oluşturur. React dışında (SSR, Storybook, testler) bir temaya ihtiyaç duyduğunuzda üretici işlevi kullanın. Tüm `@mui/material/locale` kataloglarını pakete dahil etmekten kaçınmak için `<PrismProvider muiLocale={enUS}>` üzerinden belirli bir MUI `Localization` nesnesi geçirin (hem `@omnitron-dev/prism/core` hem de `/core/ltr` üzerinde desteklenir, varsayılan değeri `enUS`'tir) ya da `@omnitron-dev/prism/theme` içinden `createPrismThemeWithLocale(locale, options)` işlevini çağırın (dize tabanlı `createPrismTheme({ locale })` çağrısı tüm yerel ayar kayıt defterini korur).

## Palet {#palette}

`createPrismTheme`, ham bir MUI `palette` nesnesi almaz. Bunun yerine bir `preset` ve (isteğe bağlı olarak) bir `primaryColor` seçersiniz; Prism da açık/koyu renk şemaları ve kanal varyantları dahil olmak üzere tüm paleti sizin için oluşturur. Ortaya çıkan `theme.palette`, standart bir MUI paletidir:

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

Marka rengini ayarlamak için `primaryColor: '#7c4dff'` geçirin — Prism açık/koyu tonları ve kontrast metin rengini türetir. Daha kapsamlı özelleştirmeler için `overrides` seçeneği üzerinden ham MUI seçeneklerini doğrudan iletin (`createPrismTheme({ overrides: { palette: { … } } })`).

### Anlamsal renk belirteçleri {#semantic-colour-tokens}

Uygulama kodunda hex kodlarından kaçının — tema belirteçlerini kullanın:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Bu sayede koyu mod otomatik olarak çalışmaya devam eder ve bileşen koduna dokunmadan görünümü yeniden düzenleyebilirsiniz.

### Okunabilir durum yüzeyleri {#readable-status-surfaces}

Standart ve yumuşak uyarılar, yumuşak çipler ve yumuşak etiketler tek bir kontrast ilkesini paylaşır. Prism, anlamsal renk tonlarını `background.paper` üzerine bindirilmiş yarı saydam dolgularıyla karşılaştırır ve mümkün olduğunda en az 4.5:1 kontrast oranına sahip bir ton seçer. Renk belirtecini korur ve her iki şema kuralını da üretir; böylece özel CSS değişkeni önekleri ve canlı açık/koyu tema geçişleri çalışmaya devam eder. Bu durum doğrudan `PrismProvider` veya `createPrismTheme` altında kullanılan MUI `Alert` ve `Chip` bileşenlerini de kapsar.

Özel paletler, sıradan MUI ton rollerini ya da Prism'in ters çevrilmiş koyu ölçeğini kullanabilir. Sağlanan tonların hiçbiri okunabilir olmadığında veya bir renk yalnızca tarayıcı tarafından çözümlenebildiğinde Prism `text.primary` kullanır. Ters çevrilmiş etiketler, temanın beyaz yüzeyini ve gri metin yedeğini kullanır. Tarayıcı tarafından çözümlenen renkler, özel üst öğe arka planları ve uygulamanın `sx` geçersiz kılmaları için son arayüzde yine de kontrast kontrolü gerekir; hesaplama, yarı saydam dolgunun altında opak bir `background.paper` bulunduğu varsayımına dayanır.

Bir uyarının `color` özelliği görünümünü geçersiz kılar; `severity` ise anlamını ve simgesini belirlemeye devam eder. Örneğin `<Alert severity="warning" color="error">`, uyarı simgesiyle birlikte hata paletini kullanır. Durumu açıklamak için rengin yanı sıra metin de kullanın.

## Tipografi {#typography}

Prism üç yazı tipi ailesi tanımlar (`@omnitron-dev/prism/theme` içindeki `typography.fontFamily`). `createPrismTheme`, MUI'nin varsayılan `typography.fontSize` (`14`) değerini değiştirmez; çalışma zamanındaki kök `rem` ölçeklendirmesi (`12–20` px, varsayılan `16`) `useSettingsStore` tarafından yönetilir ve `PrismProvider` tarafından `<html>` öğesine uygulanır:

- **`primary`** (gövde ve arayüz): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (`h1`–`h6` başlıkları): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (kod ve tablo verileri): `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

```typescript
// Key variant defaults from packages/prism/src/theme/typography.ts:
// (MUI's default fontSize: 14 / htmlFontSize: 16 are not overridden here;
//  root 12–20 px scaling is driven by PrismProvider + useSettingsStore.)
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

`spacing: 8`, `theme.spacing(N) === 8 × N` piksel anlamına gelir. `sx` kısayolu sayıları boşluk birimi cinsinden yorumlar:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Kural: piksel değerleri (`p: '16px'`) yerine boşluk birimini (`p: 2`) kullanın — bu sayede ritim tutarlı ve ayarlanabilir kalır.

## Şekil ve gölgeler {#shape--shadows}

Temel köşe yuvarlaklığını `borderRadius` seçeneğiyle (px cinsinden sayı) belirleyin — `createPrismTheme({ borderRadius: 8 })`. Bu değer, ortaya çıkan MUI temasında `theme.shape.borderRadius` olarak yer alır. Gölgeler, `createShadows(primaryColor?, opacityMultiplier?)` tarafından oluşturulan standart 25 adımlı MUI `shadows` demetini kullanır (ayrıca koyu yüzeyler için `darkShadow` bulunur; `PrismTheme` bir `customShadows` nesnesi **eklemez**):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

`theme.shadows` içinden bir adım seçmek için `<Paper elevation={N}>` veya `sx={{ boxShadow: 2 }}` kullanın. `@omnitron-dev/prism/theme` ayrıca `generateColorScale`, `invertColorScale`, `getContrastRatio`, `getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`, `PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName` ve `syntaxHighlightStyles` dahil olmak üzere renk ve mixin yardımcılarını da dışa aktarır.

## Koyu mod {#dark-mode}

Prism her iki MUI renk şemasını da derler. Bir bileşen renkler için CSS değişkenlerini, şemaya özgü kurallar için ise `theme.applyStyles('dark', styles)` yöntemini kullanır; işlediği stilleri `theme.palette.mode` ile seçmemelidir.

`PrismProvider` üç açık sahiplik modelini destekler:

| Sahip | Sağlayıcı yapılandırması | Tercihi güncelleme |
| --- | --- | --- |
| Uygulama ayarları | Mod prop'u yok | `usePrismContext().setMode()` veya ayar deposu |
| Üst bileşen | `mode` ve `onModeChange` | Üst bileşen kontrollü prop'u günceller |
| Web sitesi tercihi | `modeStorageKey` ve isteğe bağlı `defaultMode` | `usePrismContext().setMode()`; yerel MUI bunu kalıcı hale getirir ve senkronize eder |

`mode` ile `modeStorageKey` özelliklerini bir arada kullanmayın. Kontrollü seçim, genel Prism ayar deposuna hiçbir zaman yazmaz. Tercih `light`, `dark` veya `system` değerlerinden biridir; `theme.palette.mode` ise çözümlenmiş palettir. `toggleMode()` karşıt çözümlenmiş paleti seçerken `setMode('system')` işletim sistemi takibini geri yükler.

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

`PrismProvider`, bir kullanıcının **Kaydet** seçeneğini seçmeden önce renk, kontrast, ön ayar veya yazı tipi boyutu değişikliğini görmek istediği formlar için bir `appearance` prop'u kabul eder. Taslağı formda tutun. Yalnızca önizlenen alanları geçirin ve açık veya koyu modu önizlerken `mode` değerini ayrıca iletin. **İptal** taslağı temizler ve kayıtlı görünümü geri yükler. Sayfayı yenilemek de taslağı siler.

Uzak bir tercihi kaydetmek için sunucunun taslağı kabul etmesini bekleyin, ardından onaylanan değerleri `useSettingsStore.getState().updateSettings(values)` ile uygulayın. Kaydetme başarısız olursa yeniden deneme için taslağı kullanılabilir tutun. [Sağlayıcı uygulaması](https://github.com/omnitron-dev/omni/blob/v0.4.48/packages/prism/src/core/provider-root.tsx)

### RTL paketi olmadan sabit LTR sağlayıcısı (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Çalışma zamanında RTL çevirmesine ihtiyaç duymayan soldan sağa (LTR) uygulamalar, `PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`, `createPrismSsrThemeScope`, `PrismContext` ve `usePrismContext` öğelerini `@omnitron-dev/prism/core` yerine `@omnitron-dev/prism/core/ltr` içinden içe aktarabilir. LTR giriş noktası aynı Emotion önbelleğini, paletleri, temel stilleri ve yerelleştirmeyi `stylis-plugin-rtl` paketini içe aktarmadan paylaşır:

- `features.rtl` değeri `false` olmaya zorlanır ve `theme.direction` `'ltr'` olarak kalır.
- `defaultSettings.direction` yok sayılır ve `setDirection()` hiçbir işlem yapmaz; böylece depoda önceden saklanmış herhangi bir RTL tercihi üzerine yazılmadan olduğu gibi bırakılır.
- Sunucu ve istemci giriş noktalarında tutarlı bir şekilde `@omnitron-dev/prism/core/ltr` içe aktarın; aynı paket içinde herhangi bir yerde tam `@omnitron-dev/prism/core` girişini içe aktarmak `stylis-plugin-rtl` paketini yeniden dahil eder.

### Yanlış tema parlamasını önleme (SSR) {#flash-of-wrong-theme-prevention-ssr}

Sunucu düzeninde ve istemci ağacında aynı `PrismProvider` yapılandırmasını (`modeStorageKey` ve `defaultMode`) kullanın ve görünür içerikten önce `PrismThemeScript` bileşenini işleyin. Bu bileşen MUI'nin `InitColorSchemeScript` aracını ve sağlayıcının gerçek seçicisini kullanır; ayrı bir site başlatıcısı, depolama dinleyicisi veya CSS paleti eklemeyin.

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

Her iki palet de statik HTML içinde yer alır. Küçük başlangıç betiği, React yüklenmeden önce kayıtlı tercihi seçer. Açıkça belirtilen bir `system` varsayılanı, JavaScript veya depolama erişimi olmayan bir okuyucu için CSS medya yedeği de üretir. Açıkça belirlenmiş light/dark tercihleri ve zorunlu modlar önceliklidir. Betik bir CSP `nonce` değeri kabul eder; bir sağlayıcı dışında işlendiğinde eşleşen `attribute` değerini geçirin.

Lumen gibi toplayıcı bir işleyicide Prism, standart sınıf veya veri özniteliği seçicisi için düşük öncelikli bir tuval kuralı da sağlar. Doğrudan bir palet arka planı ile tarayıcı, harici CSS ulaşmadan önce kayıtlı modu boyayabilir. CSS değişkeni olarak ifade edilen bir arka planın ise yine tanımına ihtiyacı vardır. Hem betik hem de stil ilkelerinde aynı `nonce` değerine izin verin. Sitenin kendi stilleri önceliklidir.

İlk boyamayı doğrulamak için Light kullanan bir sistemde Dark seçin, harici CSS'i geciktirin ve sayfayı yeniden yükleyin. İlk istemci modülü çalışmadan önce belge arka planını inceleyin. Tercihleri tersine çevirerek ve System seçiliyken tekrarlayın.

Bir uygulama paleti için `themeOverrides={({ mode }) => ({ palette: ... })}` geçirin. Üretici işlev bu geri çağırmayı **her iki** somut mod için değerlendirir, asla `system` için değil. Ortak tipografi ve bileşen tanımlarını bu geri çağırmanın modundan bağımsız tutun. Bileşen stilleri, ilk sunucu ve istemci işaretlemelerinin kararlı kalması için `theme.vars` ve `theme.applyStyles()` kullanır.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Ön ayarlar {#presets}

Yaygın estetik tarzlar için önceden ayarlanmış paletler. `preset` seçeneğiyle ada göre birini seçin:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Kullanılabilir ön ayarlar (`PRESET_NAMES`): `default-light`, `default-dark`, `luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`, `minimal`. Her ön ayar eşleştirilmiş açık ve koyu paletler sunar. Görsel kimliği seçilen modun yerini almaz. Bir ön ayar seçin, ardından üzerine `primaryColor`, `borderRadius` ve `density` ekleyin.

## Yoğunluk {#density}

Üç yoğunluk seviyesi boşlukları + tipografiyi + kontrol boyutlarını ayarlar:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tablolar, listeler, formlar ve iletişim kutuları otomatik olarak yanıt verir. Bilgi yoğunluğu yüksek yönetim yüzeyleri için kullanışlıdır.

## Mixin'ler {#mixins}

Yeniden kullanılabilir stil yardımcıları (çoğu `sx` içine yayacağınız bir `CSSObject` döndüren işlevlerdir):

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
| `bgBlur({ blur, color })` | Arka plan bulanıklığı |
| `borderGradient({ color, borderWidth, borderRadius })` | Gradyan kenarlık |
| `maxLine({ lines, lineHeight })` | Üç nokta ile çok satırlı kırpma |
| `scrollbarStyles(theme, { autoHide: true })` | Yerel temalı kaydırma çubuğu; hassas işaretçilerde üzerine gelindiğinde/odaklanıldığında görünür |
| `hideScrollX` / `hideScrollY` | Gizli kaydırma çubuklu kapsayıcılar (nesneler) |

(Bağımsız kaydırma çubuğu/üç nokta yardımcıları da adlarıyla dışa aktarılır: `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Dairesel klavye odak çerçevesinin geniş bir tıklama alanı yerine iç simgeyi çevrelemesi gereken kompakt simge taşıyan kontroller için, `@omnitron-dev/prism/theme` (veya paket kökü) içinden `iconFocusRingProps(options?: IconFocusRingOptions)` işlevini odaklanabilir düğme veya bağlantının üzerine yayın ve kare simge sarmalayıcısını `data-prism-focus-icon` (veya özel bir `iconSelector`) ile işaretleyin:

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

`iconFocusRingProps`, `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }` döndürür. `&:has(...)` aracılığıyla `:focus-visible` / `.Mui-focusVisible` dairesel çerçevesini eşleşen alt simgeye kaydırır, `forced-colors: active` altında `Highlight` rengine uyum sağlar, klavyeyle zaten odaklanmış bir kontrole işaretçiyle tıklandığında halkayı bastırır ve `:has()` veya simge seçicisi mevcut olmadığında zarif bir şekilde geri çekilir.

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

Proje genelindeki kuralları zorunlu kılmak için kullanışlıdır (örneğin, "tüm düğmeler dolgulu olsun, büyük harf olmasın").

## CSS değişkenleri dışa aktarımı {#css-variables-export}

Bir Prism sağlayıcısı etrafındaki bileşenler ve CSS için, `var(--prism-palette-primary-main)` gibi MUI tarafından üretilen değişkenleri kullanın. Bunlar başka bir tema oluşturucuya gerek kalmadan etkin renk şemasını ve yapılandırılmış ön eki takip eder.

`generateCssVariables(theme, config)`, MUI kullanmayan tüketiciler için çözümlenmiş tek bir paleti ayrı bir değişken sözlüğüne yansıtır:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Sonuç bir stil sayfası dizesi değil, bir nesnedir. Tarayıcıda bu API aynı zamanda yansıtmayı belgeye de uygular. Eşleştirilmiş SSR şemaları sağlamaz veya `PrismThemeScript` yerine geçmez; sağlayıcının yanında ikinci bir mod sahibi olarak çalıştırmayın.

## Anti-pattern'ler {#anti-patterns}

- **Bileşenlerde sabit kodlanmış hex renkleri.** Karanlık mod ve tema geçişlerinin çalışması için `theme.palette.X` / `sx={{ color: 'primary.main' }}` kullanın.
- **Her yerde `px` kullanımı.** Boşluk (spacing) birimlerini kullanın; tipografi için ise göreceli `rem` tercih edin.
- **Ağaçta birden fazla `<ThemeProvider>` bulunması.** Kalıtımı karıştırır ve yinelenen `CssBaseline` kurallarına yol açar.
- **Tek seferlik renkler için bileşen bazında `styled()` kullanımı.** Tek seferlik kullanımlar için `sx`, yinelenen kalıplar için `styled()` tercih edin.
- **Birbiriyle çakışan mod sahipleri.** Ayar deposunu (settings store), kontrollü bir üst bileşeni veya yerel web sitesi kalıcılığını seçin; site bazında depolama/medya dinleyicileri eklemeyin.
- **`styleOverrides` içinde `:not(:first-of-type)` / `:nth-of-type` kardeş seçicileri.** MUI v9, açık konum sınıfları (`ToggleButtonGroup` üzerinde `firstButton` / `middleButton` / `lastButton`, diğer gruplanmış bileşenlerde benzer etiketler) lehine eski of-type kalıbını kaldırdı. Tüketiciler sarmalayıcı öğeler veya fragment'lar eklediğinde of-type biçimi sessizce yanlış çalışır; konum sınıfının bulunmadığı durumlarda genel amaçlı alternatif olarak alt öğe konumu (`:first-child` / `:last-child` / `:nth-child`) kullanılır.
- **Bileşen kodunda `forwardRef` sarmalayıcıları.** React 19, `ref` değerini prop'lar üzerinden otomatik olarak iletir — prop arayüzünde `ref?: Ref<HTMLElement>` tanımlayın ve doğrudan kullanın. Ne `forwardRef` ne de ardından `displayName` tanımlaması gerekir.

## Paylaşılan Omnitron kimliği — `@omnitron-dev/prism/identity` {#omnitron-identity}

Hem Omnitron Console hem de bu dokümantasyon sitesi palet belirteçlerini (token), MUI tema geçersiz kılmalarını ve vektör marka işaretini `@omnitron-dev/prism/identity` üzerinden paylaşır:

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
| `omnitronTheme({ mode })` | Eşleştirilmiş açık/karanlık MUI geçersiz kılmaları ve `--omni-*` CSS değişkenleri döndüren `PrismProvider.themeOverrides` geri çağrısı |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Ham renk, yazı tipi ve köşe yarıçapı belirteçleri ile CSS değişken haritası (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | `state: 'idle' \| 'loading' \| 'success' \| 'error'` durumunu destekleyen (ekran dışındayken veya `prefers-reduced-motion` altında animasyonları duraklatan) erişilebilir SVG işareti ve eşleştirilmiş marka kilidi (lockup) |
| `OmnitronSplash` | `OmnitronMark` etrafında oluşturulmuş tam yüzeyli yükleme ekranı |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Favicon'lar veya SSR kabukları için ham SVG yol geometrisi ve statik SVG işaretlemesi |

## Seçilmiş UI temel bileşenleri — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui`, ağır bileşen paketlerini projeye dahil etmeden temalı temel bileşenleri kullanmak isteyen tüketiciler için Prism'in hafif MUI v9 giriş noktasıdır (118 dışa aktarım): `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx` (simge/avatar/silme kontrollerini küçültmeden ve yoğunluğa duyarlı `minHeight` değerini koruyarak boşluksuz uzun chip etiketlerinin alt satıra kaymasını sağlayan isteğe bağlı yardımcı; üst öğede `minWidth: 0` tutun), `Scrollbar`, temel MUI yüzeyleri/girdileri (`Box`, `Stack`, `Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, `Select`, `TextField`, …) ve yerelleştirilmiş tarih/saat girdilerini (`PrismDatePicker`, `PrismTimePicker`, `PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`) dışa aktarır.

`@omnitron-dev/prism/ui` üzerinden dışa aktarılan `Select` ve `TextField` (`select` ile), açılır menünün kapatıldıktan hemen sonra yeniden açılması durumunda alanı yeniden bağlamadan (remount) gezinen odağı (roving focus) seçili seçeneğe sıfırlayacak şekilde MUI'nin temel bileşenlerini sarmalar. Her iki sarmalayıcı da `native`, özel `slots.select`, `MenuProps.slots.list` ve tema düzeyindeki `MuiTextField.defaultProps.slots.select` / `MuiMenu.defaultProps.slots.list` geçersiz kılmalarını korur.

## Uygulama simge aileleri {#application-icon-families}

`@omnitron-dev/prism/icons` içindeki `PrismIconProvider`, portal'lar dahil olmak üzere düzenlere, düzenleyicilere, grafiklere ve MUI slotlarına anlamsal bir simge kümesi sağlar (`@omnitron-dev/prism/icons` ayrıca `createPrismIcon`, `DuotoneIcon`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon` [mod seçeneklerinden ayrı olarak görünüm menüsü başlatıcıları için `themePicker` slotu], `CameraIcon` [`camera` slotu] ve `AddIcon`, `SearchIcon`, `PanelCollapseIcon` gibi 45'ten fazla adlandırılmış anlamsal simgeyi dışa aktarır). `icons` prop'u kısmi bir `PrismIconSet` kabul eder ve geçersiz kılmaları render edilen her slot için tembel (lazy) olarak çözümler (SSR sırasında yükleyicileri çağırmadan React bileşeni, `forwardRef`, `memo` ve `lazy` sarmalayıcılarını doğrular); eksik slotlar üst sağlayıcıdaki veya paketle gelen simgeyi korur. Seçmeli sayfa bazlı paketleme için doğrulanmış bir simge slotları alt kümesi seçmek üzere `selectPrismIcons(profile, names)` (bilinmeyen slotlarda veya geçersiz bileşenlerde `TypeError` fırlatır), her slotun derleme zamanı kapsamı için `Record<PrismIconName, PrismIconComponent>` ve bunları listelemek için `prismIconNames` kullanın. Sağlanan bileşenler `SvgIconProps` kabul eder, SVG ref'ini iletir ve MUI erişilebilirlik semantiğini korur.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Çizimleri uygulama sağlar ve lisanslar. Sağlayıcı simgeleri ağ üzerinden getirmez veya render edilen DOM'u değiştirmez. Bileşen düzeyindeki MUI slotları ve açıkça verilen simge prop'ları önceliğe sahiptir; iç içe geçmiş sağlayıcılar dıştaki kümeyi devralır.

## Ayrıca bakınız {#see-also}

- [Bileşen kataloğu](./components.md) — bu belirteçler aracılığıyla temalanan bileşenler
- [Düzenler](./layouts.md) — `<DashboardLayout>` yoğunluk değerini okur
- [Hook kataloğu](./hooks-catalog.md) — `useSettingsStore`, temaya duyarlı hook'lar
- [MUI v9 tema dokümantasyonu](https://mui.com/material-ui/customization/theming/) — temel altyapı
