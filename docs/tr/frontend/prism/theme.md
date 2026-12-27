---
sidebar_position: 7
id: "tr/frontend/prism/theme"
slug: "/tr/docs/frontend/prism/theme"
title: "Tema"
description: "Palet, tipografi, gölgeler, karanlık mod, hazır temalar."
locale: "tr"
canonicalId: "frontend/prism/theme"
canonicalSha256: "0b0d9e12ae050b04"
---

# Tema {#theme}

Prism'in teması, MUI v9 temasının üzerine eklenen uzantılardan oluşur (özel gölgeler, yoğunluk token'ları, marka hazır temaları, çalışma zamanı birincil renk geçersiz kılma). Üretici işlevi `createPrismTheme`'dir — az sayıda üst düzey seçenekten tam teşekküllü bir MUI teması oluşturur.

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

> Çoğu uygulama `createPrismTheme`'i doğrudan çağırmaz — `<PrismProvider>` temayı sizin yerinize ayarlar deposundan (settings store) oluşturur. React dışında (SSR, Storybook, testler) bir temaya ihtiyaç duyduğunuzda üretici işlevi kullanın.

## Palet {#palette}

`createPrismTheme` ham bir MUI `palette` nesnesi almaz. Bunun yerine bir `preset` ve (isteğe bağlı olarak) bir `primaryColor` seçersiniz; Prism açık/koyu renk şemaları ve kanal varyantları dahil olmak üzere tüm paleti sizin için oluşturur. Ortaya çıkan `theme.palette` standart bir MUI paletidir:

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

Marka rengini ayarlamak için `primaryColor: '#7c4dff'` geçin — Prism açık/koyu tonları ve kontrast metin rengini türetir. Daha derin özelleştirmeler için ham MUI seçeneklerini `overrides` seçeneği üzerinden iletin (`createPrismTheme({ overrides: { palette: { … } } })`).

### Anlamsal renk token'ları {#semantic-colour-tokens}

Uygulama kodunda hex kodları kullanmaktan kaçının — tema token'larını kullanın:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Bu yaklaşım karanlık modun otomatik olarak çalışmasını sağlar ve bileşen koduna dokunmadan temayı yenilemenize olanak tanır.

### Okunabilir durum yüzeyleri {#readable-status-surfaces}

Standart ve soft uyarılar (alerts), soft chip'ler ve soft etiketler tek bir kontrast politikasını paylaşır. Prism, anlamsal renk tonlarını `background.paper` üzerine bindirilmiş yarı saydam dolgularıyla karşılaştırır ve mümkün olduğunda en az 4.5:1 kontrast sağlayan bir ton seçer. Renk token'ını korur ve her iki şema kuralını da üretir; böylece özel CSS değişkeni önekleri ve canlı açık/koyu mod geçişleri çalışmaya devam eder. Bu davranış, doğrudan `PrismProvider` veya `createPrismTheme` altında kullanılan MUI `Alert` ve `Chip` bileşenlerini de kapsar.

Özel paletler, sıradan MUI ton rollerini veya Prism'in ters çevrilmiş koyu ölçeğini kullanabilir. Sağlanan tonların hiçbiri okunabilir olmadığında ya da bir renk yalnızca tarayıcı tarafından çözümlenebildiğinde Prism `text.primary` kullanır. Ters çevrilmiş etiketler, temanın beyaz yüzeyini ve gri metin yedeğini kullanır. Tarayıcı tarafından çözümlenen renkler, özel üst öğe arka planları ve uygulama `sx` geçersiz kılmaları için nihai kullanıcı arayüzünde yine kontrast kontrolleri yapılmalıdır; hesaplama, yarı saydam dolgunun altında opak bir `background.paper` olduğunu varsayar.

Bir uyarının `color` özelliği görünümünü geçersiz kılar; `severity` ise anlamını ve simgesini seçmeye devam eder. Örneğin, `<Alert severity="warning" color="error">` uyarı simgesiyle birlikte hata paletini kullanır. Durumu açıklamak için rengin yanı sıra metin de kullanın.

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

`<Typography>` veya `sx` ile uygulayın:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Boşluklandırma {#spacing}

`spacing: 8`, `theme.spacing(N) === 8 × N` piksel anlamına gelir. `sx` kısayolu sayıları boşluk birimleri cinsinden yorumlar:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Kural: piksel değerleri (`p: '16px'`) yerine boşluk birimini (`p: 2`) kullanın — bu, ritmi tutarlı ve ayarlanabilir tutar.

## Şekil ve gölgeler {#shape--shadows}

Taban köşe yarıçapını `borderRadius` seçeneğiyle (piksel cinsinden bir sayı) belirleyin — `createPrismTheme({ borderRadius: 8 })`. Bu değer, oluşan MUI temasında `theme.shape.borderRadius` olarak yer alır. Gölgeler sizin için otomatik oluşturulur:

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

`shadows` için `<Paper elevation={N}>`, özel varyantlar için ise `sx` üzerinden `boxShadow: 'customShadows.z4'` kullanın.

## Karanlık mod {#dark-mode}

Prism her iki MUI renk şemasını da derler. Bir bileşen renkler için CSS değişkenlerini ve şemaya özel kurallar için `theme.applyStyles('dark', styles)` yöntemini kullanır; render edilen stillerini `theme.palette.mode` ile seçmemelidir.

`PrismProvider` üç açık sahiplik modelini destekler:

| Sahip | Sağlayıcı yapılandırması | Tercihi güncelleme |
| --- | --- | --- |
| Uygulama ayarları | Mod prop'u yok | `usePrismContext().setMode()` veya ayarlar deposu |
| Üst bileşen | `mode` ve `onModeChange` | Üst bileşen kontrollü prop'u günceller |
| Web sitesi tercihi | `modeStorageKey` ve isteğe bağlı `defaultMode` | `usePrismContext().setMode()`; yerel MUI bunu kalıcı hale getirir ve senkronize eder |

`mode` ile `modeStorageKey` özelliklerini birlikte kullanmayın. Kontrollü seçim hiçbir zaman global Prism ayarlar deposuna yazmaz. Tercih `light`, `dark` veya `system` olabilir; `theme.palette.mode` ise çözümlenmiş palettir. `toggleMode()` çözümlenmiş karşıt paleti seçerken `setMode('system')` işletim sistemi takibini geri yükler.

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

Prism 0.4.13, `PrismProvider` bileşenine bir `appearance` prop'u ekler. Bunu, kullanıcının **Kaydet** seçeneğini seçmeden önce renk, kontrast, hazır tema veya yazı tipi boyutu değişikliğini görmek istediği formlar için kullanın. Taslağı formda tutun. Yalnızca önizlenen alanları geçin ve açık veya koyu modu önizlerken `mode` prop'unu ayrıca iletin. **İptal** taslağı temizler ve kayıtlı görünümü geri yükler. Sayfayı yenilemek de taslağı atar.

Uzak bir tercihi kaydetmek için sunucunun taslağı kabul etmesini bekleyin, ardından onaylanan değerleri `useSettingsStore.getState().updateSettings(values)` ile uygulayın. Kaydetme başarısız olursa, yeniden denemek için taslağı saklayın. Kontrollü `mode` ve `appearance` özelliklerinin ikisi de yayımlanan Prism 0.4.13 paketinde mevcuttur. [Sağlayıcı uygulaması](https://github.com/omnitron-dev/omni/blob/4b113978b5f41a7a4702823cfa313930923439ee/packages/prism/src/core/provider.tsx)

### Yanlış tema parlamasını önleme (SSR) {#flash-of-wrong-theme-prevention-ssr}

Yayımlanan Prism 0.4.12 paketi hem `PrismThemeScript` hem de `modeStorageKey` özelliklerini içerir.

Sunucu düzeninde (layout) ve istemci ağacında aynı sağlayıcı yapılandırmasını kullanın. `PrismThemeScript` bileşenini görünür içerikten önce render edin. MUI'ın `InitColorSchemeScript` bileşenini ve sağlayıcının gerçek seçicisini kullanır; ayrı bir site önyükleme betiği, depolama dinleyicisi veya CSS paleti eklemeyin.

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

Her iki palet de statik HTML içinde bulunur. Küçük başlangıç betiği, React yüklenmeden önce kayıtlı tercihi seçer. Açıkça belirtilen bir `system` varsayılanı, JavaScript veya depolama erişimi olmayan bir okuyucu için bir CSS medya yedeği de üretir. Açıkça belirtilen light/dark tercihleri ve zorunlu modlar önceliklidir. Betik bir CSP `nonce` değeri kabul eder; bir sağlayıcı dışında render edildiğinde eşleşen `attribute` değerini geçin.

Lumen gibi toplayıcı bir render motorunda Prism, standart sınıf veya veri özniteliği seçicisi için düşük öncelikli bir tuval (canvas) kuralı da sağlar. Sabit (literal) bir palet arka planıyla tarayıcı, harici CSS ulaşmadan önce kayıtlı modu boyayabilir. CSS değişkeni olarak ifade edilen bir arka planın yine de tanımına ihtiyacı vardır. Hem betik hem de stil politikalarında aynı nonce değerine izin verin. Sitenin kendi stilleri önceliklidir.

İlk boyamayı doğrulamak için Light kullanan bir sistemde Dark seçeneğini seçin, harici CSS'i geciktirin ve sayfayı yenileyin. İlk istemci modülü çalışmadan önce belge arka planını inceleyin. Tercihleri tersine çevirerek ve System seçiliyken işlemi tekrarlayın.

Bir uygulama paleti için `themeOverrides={({ mode }) => ({ palette: ... })}` geçin. Üretici işlev bu geri çağrıyı yalnızca **her iki** somut mod için değerlendirir, asla `system` için çağırmaz. Ortak tipografi ve bileşen tanımlarını bu geri çağrının modundan bağımsız tutun. Bileşen stilleri `theme.vars` ve `theme.applyStyles()` kullanır; böylece başlangıçtaki sunucu ve istemci işaretlemesi kararlı kalır.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Hazır temalar {#presets}

Yaygın estetik anlayışlar için önceden ayarlanmış paletler. `preset` seçeneğiyle ada göre birini seçin:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Kullanılabilir hazır temalar (`PRESET_NAMES`): `default-light`, `default-dark`, `luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`, `minimal`. Her hazır tema, eşleştirilmiş açık ve koyu paletler sunar. Görsel kimliği, seçilen modun yerine geçmez. Bir hazır tema seçin, ardından üzerine `primaryColor`, `borderRadius` ve `density` seçeneklerini katmanlayın.

## Yoğunluk {#density}

Üç yoğunluk seviyesi boşluklandırma + tipografi + denetim boyutlarını ayarlar:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tablolar, listeler, formlar ve iletişim kutuları otomatik olarak yanıt verir. Bilgi yoğunluğu yüksek yönetim arayüzleri için kullanışlıdır.

## Mixin'ler {#mixins}

Yeniden kullanılabilir stil yardımcıları (çoğu, `sx` içine yayacağınız bir `CSSObject` döndüren işlevlerdir):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Yerleşik mixin'ler (`mixins` nesnesi üzerindeki anahtarlar):

| Mixin | Etki |
| ----- | ---- |
| `textGradient(direction, ...colors)` | Gradyan metin dolgusu |
| `bgGradient({ direction, colors, ... })` | Doğrusal gradyan arka plan |
| `bgBlur({ blur, color })` | Arka plan bulanıklığı |
| `borderGradient({ color, borderWidth, borderRadius })` | Gradyan kenarlık |
| `maxLine({ lines, lineHeight })` | Üç nokta ile çok satırlı kısaltma |
| `scrollbarStyles(theme, { autoHide: true })` | Temalı yerel kaydırma çubuğu; hassas işaretçilerde hover/focus ile görünür |
| `hideScrollX` / `hideScrollY` | Gizli kaydırma çubuklu kapsayıcılar (nesneler) |

(Bağımsız kaydırma çubuğu/üç nokta yardımcıları da adlarıyla dışa aktarılır: `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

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

Proje genelindeki kuralları zorunlu kılmak için kullanışlıdır (ör. "tüm düğmeler contained olsun, büyük harf dönüşümü olmasın").

## CSS değişkenleri dışa aktarımı {#css-variables-export}

Bir Prism sağlayıcısının etrafındaki bileşenler ve CSS için `var(--prism-palette-primary-main)` gibi MUI tarafından üretilen değişkenleri kullanın. Bunlar, başka bir tema üreticisine gerek kalmadan etkin renk şemasını ve yapılandırılmış öneki takip eder.

`generateCssVariables(theme, config)` tek bir çözümlenmiş paleti, MUI dışındaki tüketiciler için ayrı bir değişken sözlüğüne yansıtır:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Sonuç bir stil sayfası dizesi değil, bir nesnedir. Tarayıcıda bu API ayrıca yansıtmayı belgeye yükler. Eşleştirilmiş SSR şemaları sağlamaz veya `PrismThemeScript` yerine geçmez; sağlayıcının yanında ikinci bir mod sahibi olarak çalıştırmayın.

## Anti-pattern'ler {#anti-patterns}

- **Bileşenlerde sabit kodlanmış hex renkleri.** Karanlık mod + tema geçişlerinin çalışması için `theme.palette.X` / `sx={{ color: 'primary.main' }}` kullanın.
- **Her yerde `px` kullanımı.** Boşluk birimlerini; tipografi için ise göreceli `rem` birimlerini kullanın.
- **Ağaçta birden fazla `<ThemeProvider>`.** Karışık kalıtıma ve yinelenen snackbar barındırıcılarına yol açar.
- **Tek seferlik renkler için bileşen bazında `styled()`.** Tek seferlik stiller için `sx`, tekrarlayan kalıplar için `styled()` tercih edin.
- **Rekabet eden mod sahipleri.** Ayarlar deposunu, kontrollü bir üst bileşeni veya yerel web sitesi kalıcılığını seçin; site bazında ekstra depolama/medya dinleyicileri eklemeyin.
- **`styleOverrides` içinde `:not(:first-of-type)` / `:nth-of-type` kardeş seçicileri.** MUI v9, eski of-type kalıbını kaldırarak açık konum sınıflarını (`ToggleButtonGroup` üzerinde `firstButton` / `middleButton` / `lastButton`, diğer gruplanmış bileşenlerde benzer etiketler) getirdi. Tüketiciler sarmalayıcı öğeler veya fragment'lar eklediğinde of-type biçimi sessizce yanlış çalışır; konum sınıfı olmadığında genel amaçlı karşılık olarak alt öğe konumu (`:first-child` / `:last-child` / `:nth-child`) kullanılmalıdır.
- **Bileşen kodunda `forwardRef` sarmalayıcıları.** React 19 `ref` değerini props üzerinden otomatik olarak iletir — props arayüzünde `ref?: Ref<HTMLElement>` tanımlayın ve doğrudan kullanın. `forwardRef` gerekmez, ardından `displayName` eklemeye de ihtiyaç yoktur.

## Uygulama simge aileleri {#application-icon-families}

`@omnitron-dev/prism/icons` içindeki `PrismIconProvider`, portallar dahil olmak üzere düzenlere, düzenleyicilere, grafiklere ve MUI yuvalarına anlamsal bir simge kümesi sağlar. `icons` prop'u kısmi bir `PrismIconSet` kabul eder; eksik yuvalar üst sağlayıcıdaki veya yerleşik simgeyi korur. Her yuvanın derleme zamanında kapsanması için `Record<PrismIconName, PrismIconComponent>`, tümünü listelemek için ise `prismIconNames` kullanın. Sağlanan bileşenler `SvgIconProps` kabul eder, SVG ref'ini iletir ve MUI erişilebilirlik semantiğini korur.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Çizimlerin sağlanması ve lisanslanması uygulamaya aittir. Sağlayıcı simgeleri ağdan getirmez veya render edilen DOM'u değiştirmez. Bileşen düzeyindeki MUI yuvaları ve açıkça verilen simge prop'ları önceliklidir; iç içe sağlayıcılar dıştaki kümeyi devralır.

## Ayrıca bkz. {#see-also}

- [Bileşen kataloğu](./components.md) — bu token'larla temalandırılmış bileşenler
- [Düzenler](./layouts.md) — `<DashboardLayout>` yoğunluğu okur
- [Hook kataloğu](./hooks-catalog.md) — `useSettingsStore`, tema duyarlı hook'lar
- [MUI v9 tema belgeleri](https://mui.com/material-ui/customization/theming/) — altta yatan temel
