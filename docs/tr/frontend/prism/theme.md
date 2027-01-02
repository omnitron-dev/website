---
sidebar_position: 7
id: "tr/frontend/prism/theme"
slug: "/tr/docs/frontend/prism/theme"
title: "Tema"
description: "Palet, tipografi, gölgeler, koyu mod ve hazır ayarlar."
locale: "tr"
canonicalId: "frontend/prism/theme"
canonicalSha256: "76ed7e63ad37d4d6"
---

# Tema {#theme}

Prism'in teması, MUI v9 teması + uzantılardan (özel gölgeler,
yoğunluk belirteçleri, marka hazır ayarları, çalışma zamanı ana renk geçersiz kılma) oluşur.
Fabrika fonksiyonu `createPrismTheme`'dir — küçük bir üst düzey seçenek kümesinden
tam biçimlendirilmiş bir MUI teması oluşturur.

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
> temayı sizin için ayarlar deposundan oluşturur. React dışında bir temaya ihtiyaç
> duyduğunuzda (SSR, Storybook, testler) bu fabrikaya başvurun. Her `@mui/material/locale`
> kataloğunu pakete dahil etmekten kaçınmak için `<PrismProvider muiLocale={enUS}>` üzerinden
> belirli bir MUI `Localization` nesnesi geçin (hem `@omnitron-dev/prism/core` hem de
> `/core/ltr` üzerinde desteklenir, varsayılanı `enUS`'tur) veya `@omnitron-dev/prism/theme`
> içinden `createPrismThemeWithLocale(locale, options)` fonksiyonunu çağırın
> (dize tabanlı `createPrismTheme({ locale })` tam yerel ayar kayıt defterini korur).

## Palet {#palette}

`createPrismTheme` ham bir MUI `palette` nesnesi almaz. Bunun yerine bir `preset`
ve (isteğe bağlı olarak) bir `primaryColor` seçersiniz; Prism da açık/koyu renk
şemaları ve kanal varyantları dahil olmak üzere tüm paleti sizin için oluşturur.
Ortaya çıkan `theme.palette` standart bir MUI paletidir:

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

Marka rengini ayarlamak için `primaryColor: '#7c4dff'` geçin — Prism açık/koyu
tonları ve kontrast metnini türetir. Daha derin özelleştirme için ham MUI
seçeneklerini `overrides` seçeneği üzerinden iletin
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Anlamsal renk belirteçleri {#semantic-colour-tokens}

Uygulama kodunda hex kodlarından kaçının — tema belirteçlerini kullanın:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Bu sayede koyu mod otomatik olarak çalışmaya devam eder ve bileşen koduna
dokunmadan görünümü yeniden düzenleyebilirsiniz.

### Okunabilir durum yüzeyleri {#readable-status-surfaces}

Standart ve yumuşak (soft) uyarılar, yumuşak çipler ve yumuşak etiketler tek bir
kontrast ilkesini paylaşır. Prism, anlamsal renk tonlarını `background.paper`
üzerine birleştirilmiş yarı saydam dolgularıyla karşılaştırır ve mevcut olduğunda
en az 4.5:1 kontrasta sahip bir ton seçer. Renk belirtecini korur ve her iki şema
kuralını da üretir; böylece özel CSS değişkeni önekleri ve canlı açık/koyu geçişi
çalışmaya devam eder. Bu durum doğrudan `PrismProvider` veya `createPrismTheme`
altında kullanılan MUI `Alert` ve `Chip` bileşenlerini de kapsar.

Özel paletler sıradan MUI ton rollerini ya da Prism'in ters çevrilmiş koyu
ölçeğini kullanabilir. Sağlanan tonlardan hiçbiri okunabilir olmadığında veya
bir renk yalnızca tarayıcı tarafından çözümlenebildiğinde, Prism `text.primary`
kullanır. Ters çevrilmiş etiketler, temanın beyaz yüzeyini ve gri metin yedek
değerini kullanır. Tarayıcı tarafından çözümlenen renkler, özel üst öğe arka
planları ve uygulama `sx` geçersiz kılmaları için nihai kullanıcı arayüzünde yine
de kontrast kontrolü gerekir; hesaplama, yarı saydam dolgunun altında opak bir
`background.paper` olduğunu varsayar.

Bir uyarının `color` özelliği görünümünü geçersiz kılar; `severity` ise anlamını
ve simgesini seçmeye devam eder. Örneğin, `<Alert severity="warning" color="error">`
uyarı simgesiyle birlikte hata paletini kullanır. Durumu açıklamak için rengin
yanı sıra metin de kullanın.

## Tipografi {#typography}

Prism üç yazı tipi ailesi tanımlar (`@omnitron-dev/prism/theme` içindeki
`typography.fontFamily`). `createPrismTheme`, MUI'nin varsayılan `typography.fontSize`
(`14`) değerini değiştirmez; çalışma zamanı kök `rem` ölçeklendirmesi (`12–20` px,
varsayılan `16`) `useSettingsStore` tarafından yönetilir ve `PrismProvider`
tarafından `<html>` üzerine uygulanır:

- **`primary`** (gövde ve kullanıcı arayüzü): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (başlıklar `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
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

`<Typography>` veya `sx` üzerinden uygulayın:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Boşluklandırma {#spacing}

`spacing: 8`, `theme.spacing(N) === 8 × N` piksel anlamına gelir. `sx`
kısayolu sayıları boşluk birimleri cinsinden yorumlar:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Kural: Piksel değerleri (`p: '16px'`) yerine boşluk birimini (`p: 2`)
kullanın — bu, ritmi tutarlı ve ayarlanabilir tutar.

## Şekil ve gölgeler {#shape--shadows}

Taban yarıçapını `borderRadius` seçeneğiyle (piksel cinsinden bir sayı)
ayarlayın — `createPrismTheme({ borderRadius: 8 })`. Bu değer, ortaya çıkan
MUI temasında `theme.shape.borderRadius` olarak yer alır. Gölgeler,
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
`generateColorScale`, `invertColorScale`, `getContrastRatio`, `getContrastText`,
`lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`,
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName` ve
`syntaxHighlightStyles` dahil olmak üzere renk ve mixin yardımcılarını dışa aktarır.

## Koyu mod {#dark-mode}

Prism her iki MUI renk şemasını da derler. Bir bileşen renkler için CSS
değişkenlerini ve şemaya özgü kurallar için `theme.applyStyles('dark', styles)`
yöntemini kullanır; oluşturduğu stilleri `theme.palette.mode` ile seçmemelidir.

`PrismProvider` üç açık sahiplik modelini destekler:

| Sahip | Sağlayıcı yapılandırması | Tercihi güncelleme |
| --- | --- | --- |
| Uygulama ayarları | Mod prop'u yok | `usePrismContext().setMode()` veya ayarlar deposu |
| Üst bileşen | `mode` ve `onModeChange` | Üst bileşen kontrollü prop'u günceller |
| Web sitesi tercihi | `modeStorageKey` ve isteğe bağlı `defaultMode` | `usePrismContext().setMode()`; yerel MUI bunu kalıcı hale getirir ve senkronize eder |

`mode` ile `modeStorageKey` seçeneklerini birlikte kullanmayın. Kontrollü seçim
hiçbir zaman global Prism ayarlar deposuna yazmaz. Tercih `light`, `dark` veya
`system` değerini alır; `theme.palette.mode` ise çözümlenmiş palettir. `toggleMode()`
zıt çözümlenmiş paleti seçerken, `setMode('system')` işletim sistemi takibini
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

### Kaydetmeden önce bir değişikliği önizleme {#preview-before-saving}

`PrismProvider`, bir kullanıcının **Kaydet**'i seçmeden önce renk, kontrast,
hazır ayar veya yazı tipi boyutu değişikliğini görmek istediği formlar için bir
`appearance` prop'u kabul eder. Taslağı formda tutun. Yalnızca önizlenen alanları
iletin; açık veya koyu modu önizlerken `mode` prop'unu ayrıca geçin. **İptal**
taslağı temizler ve kayıtlı görünümü geri yükler. Sayfanın yeniden yüklenmesi de
taslağı siler.

Uzak bir tercihi kaydetmek için sunucunun taslağı kabul etmesini bekleyin,
ardından onaylanan değerleri `useSettingsStore.getState().updateSettings(values)`
ile uygulayın. Kaydetme başarısız olursa yeniden deneme için taslağı kullanılabilir
tutun. [Sağlayıcı uygulaması](https://github.com/omnitron-dev/omni/blob/v0.4.51/packages/prism/src/core/provider-root.tsx)

### RTL paketi içermeyen sabit LTR sağlayıcısı (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Çalışma zamanında RTL çevirmesine ihtiyaç duymayan soldan sağa (LTR) uygulamalar,
`PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`,
`createPrismSsrThemeScope`, `PrismContext` ve `usePrismContext` bileşen ve
yardımcılarını `@omnitron-dev/prism/core` yerine `@omnitron-dev/prism/core/ltr`
üzerinden içe aktarabilir. LTR giriş noktası aynı Emotion önbelleğini, paletleri,
temel stilleri ve yerelleştirmeyi `stylis-plugin-rtl` paketini içe aktarmadan paylaşır:

- `features.rtl` `false` olarak zorlanır ve `theme.direction` `'ltr'` olarak kalır.
- `defaultSettings.direction` yok sayılır ve `setDirection()` etkisiz (no-op) hale
  gelir; böylece depolamada önceden kalıcı hale getirilmiş herhangi bir RTL tercihi
  üzerine yazılmak yerine dokunulmadan bırakılır.
- Sunucu ve istemci giriş noktalarında `@omnitron-dev/prism/core/ltr` modülünü
  tutarlı biçimde içe aktarın; aynı paketin herhangi bir yerinde tam
  `@omnitron-dev/prism/core` girişinin içe aktarılması `stylis-plugin-rtl`
  paketini geri getirir.

### Yanlış tema parlamasını önleme (SSR) {#flash-of-wrong-theme-prevention-ssr}

Sunucu düzeninde ve istemci ağacında aynı `PrismProvider` yapılandırmasını
(`modeStorageKey` ve `defaultMode`) kullanın ve görünür içerikten önce
`PrismThemeScript` bileşenini oluşturun. Bu bileşen MUI'nin `InitColorSchemeScript`
yapısını ve sağlayıcının gerçek seçicisini kullanır; ayrı bir site önyükleme
betiği, depolama dinleyicisi veya CSS paleti eklemeyin.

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
yüklenmeden önce kayıtlı tercihi seçer. Açıkça belirtilen bir `system` varsayılanı,
JavaScript veya depolama erişimi olmayan bir okuyucu için bir CSS medya yedeği de
üretir. Açık `light`/`dark` tercihleri ve zorlanan modlar önceliklidir. Betik bir
CSP `nonce` değeri kabul eder; bir sağlayıcı dışında oluşturulduğunda eşleşen
`attribute` değerini iletin.

Lumen gibi toplayıcı bir işleyicide Prism, standart sınıf veya veri özniteliği
seçicisi için düşük öncelikli bir tuval kuralı da sağlar. Gerçek bir palet arka
planıyla tarayıcı, harici CSS gelmeden önce kayıtlı modu boyayabilir. Bir CSS
değişkeni olarak ifade edilen bir arka planın yine de tanımına ihtiyacı vardır.
Hem betik hem de stil ilkelerinde aynı `nonce` değerine izin verin. Sitenin kendi
stilleri önceliklidir.

İlk boyamayı doğrulamak için Light kullanan bir sistemde Dark'ı seçin, harici
CSS'i geciktirin ve sayfayı yeniden yükleyin. İlk istemci modülü çalışmadan önce
belge arka planını inceleyin. Tercihleri tersine çevirerek ve System seçiliyken
tekrarlayın.

Bir uygulama paleti için `themeOverrides={({ mode }) => ({ palette: ... })}`
iletin. Fabrika bu geri çağrıyı hiçbir zaman `system` için değil, **her iki**
somut mod için değerlendirir. Ortak tipografi ve bileşen tanımlarını bu geri
çağrının modundan bağımsız tutun. İlk sunucu ve istemci işaretlemesinin kararlı
kalması için bileşen stilleri `theme.vars` ve `theme.applyStyles()` kullanır.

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
üzerinden ada göre birini seçin:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Mevcut hazır ayarlar (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Her hazır ayar eşleştirilmiş açık ve koyu paletler sağlar. Görsel
kimliği seçili modun yerini almaz. Bir hazır ayar seçin, ardından üzerine
`primaryColor`, `borderRadius` ve `density` ekleyin.

## Yoğunluk {#density}

Üç yoğunluk düzeyi boşluklandırma + tipografi + denetim boyutlarını ayarlar:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tablolar, listeler, formlar ve iletişim kutuları otomatik olarak yanıt verir.
Bilgi yoğunluklu yönetim yüzeyleri için kullanışlıdır.

## Mixin'ler {#mixins}

Yeniden kullanılabilir stil yardımcıları (çoğu `sx` içine yaydığınız bir
`CSSObject` döndüren fonksiyonlardır):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Yerleşik mixin'ler (`mixins` nesnesi üzerindeki anahtarlar):

| Mixin | Etki |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Degrade metin dolgusu |
| `bgGradient({ direction, colors, ... })` | Doğrusal degrade arka plan |
| `bgBlur({ blur, color })` | Arka plan bulanıklaştırma |
| `borderGradient({ color, borderWidth, borderRadius })` | Degrade kenarlık |
| `maxLine({ lines, lineHeight })` | Üç nokta ile çok satırlı kırpma |
| `scrollbarStyles(theme, { autoHide: true })` | Temalı yerel kaydırma çubuğu; hassas işaretçilerde üzerine gelince/odaklanınca görünür |
| `hideScrollX` / `hideScrollY` | Gizli kaydırma çubuklu kapsayıcılar (nesneler) |

(Bağımsız kaydırma çubuğu/üç nokta yardımcıları da adlarıyla dışa aktarılır:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Dairesel bir klavye odak dış çizgisinin geniş bir tıklama hedefi yerine iç
simgeyi çerçevelemesi gereken kompakt simgeli denetimler için, `@omnitron-dev/prism/theme`
(veya paket kökü) içinden `iconFocusRingProps(options?: IconFocusRingOptions)`
işlevini odaklanabilir düğme veya bağlantının üzerine yayın ve kare simge
sarmalayıcısını `data-prism-focus-icon` (veya özel bir `iconSelector`) ile işaretleyin:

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
döndürür. `:focus-visible` / `.Mui-focusVisible` dairesel dış çizgisini `&:has(...)`
aracılığıyla eşleşen alt simgeye kaydırır, `forced-colors: active` altında
`Highlight` değerine uyum sağlar, bir işaretçi zaten klavyeyle odaklanmış bir
denetime tıkladığında halkayı bastırır ve `:has()` veya simge seçicisi mevcut
olmadığında zarif biçimde geri çekilir.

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
düğmeler `contained` olsun, büyük harf olmasın").

## CSS değişkenleri dışa aktarımı {#css-variables-export}

Bir Prism sağlayıcısının çevresindeki bileşenler ve CSS için, başka bir tema oluşturucuya gerek duymadan etkin renk şemasını ve yapılandırılmış ön eki izleyen `var(--prism-palette-primary-main)` gibi MUI tarafından üretilen değişkenleri kullanın.

`generateCssVariables(theme, config)`, MUI dışı tüketiciler için çözümlenmiş tek bir paleti ayrı bir değişken sözlüğüne yansıtır:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Sonuç bir stil sayfası dizesi değil, bir nesnedir. Tarayıcıda bu API ayrıca yansıtmayı belgeye yükler. Eşleştirilmiş SSR şemaları sağlamaz veya `PrismThemeScript`'in yerini almaz; sağlayıcının yanında ikinci bir mod sahibi olarak çalıştırmayın.

## Anti-pattern'ler {#anti-patterns}

- **Bileşenlerde sabit kodlanmış hex renkler.** Karanlık mod ve tema geçişlerinin çalışması için `theme.palette.X` / `sx={{ color: 'primary.main' }}` kullanın.
- **Her yerde `px` kullanımı.** Boşluk (spacing) birimlerini, tipografi için ise göreceli `rem` birimlerini kullanın.
- **Ağaçta birden fazla `<ThemeProvider>`.** Karmaşık kalıtıma ve yinelenen `CssBaseline` kurallarına yol açar.
- **Tek seferlik renkler için bileşen bazlı `styled()`.** Tek seferlik stiller için `sx`, tekrarlayan desenler için `styled()` tercih edin.
- **Rekabet eden mod sahipleri.** Ayar deposunu, kontrollü bir üst bileşeni veya yerel web sitesi kalıcılığını seçin; site başına depolama/medya dinleyicileri eklemeyin.
- **`styleOverrides` içinde `:not(:first-of-type)` / `:nth-of-type` kardeş seçicileri.** MUI v9, eski of-type kalıbını açık konum sınıfları (`ToggleButtonGroup` üzerinde `firstButton` / `middleButton` / `lastButton`, diğer gruplanmış bileşenlerde benzer etiketler) lehine bıraktı. of-type biçimi, tüketiciler sarmalayıcı öğeler veya fragment'lar eklediğinde sessizce yanlış hedefler seçer; konum sınıfı bulunmadığında genel amaçlı alternatif, alt öğe konum seçicileridir (`:first-child` / `:last-child` / `:nth-child`).
- **Bileşen kodunda `forwardRef` sarmalayıcıları.** React 19, `ref`'i prop'lar üzerinden otomatik olarak geçirir — prop arayüzünde `ref?: Ref<HTMLElement>` tanımlayın ve doğrudan kullanın. Ne `forwardRef` ne de ardından `displayName` gerekir.

## Paylaşılan Omnitron kimliği — `@omnitron-dev/prism/identity` {#omnitron-identity}

Hem Omnitron Console hem de bu dokümantasyon sitesi; palet token'larını, MUI tema geçersiz kılmalarını ve vektör marka işaretini `@omnitron-dev/prism/identity` üzerinden paylaşır:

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
| `omnitronTokens` / `omnitronCssVariables(mode)` | Ham renk, yazı tipi ve yarıçap token'ları ile CSS değişken haritası (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | `state: 'idle' \| 'loading' \| 'success' \| 'error'` durumlarını destekleyen (ekran dışındayken veya `prefers-reduced-motion` altında animasyonları duraklatan) erişilebilir SVG işareti ve eşleştirilmiş marka kilidi |
| `OmnitronSplash` | `OmnitronMark` etrafında oluşturulmuş tam yüzey yükleme açılış ekranı |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Favicon'lar veya SSR kabukları için ham SVG yol geometrisi ve statik SVG işaretlemesi |

## Seçilmiş UI temel bileşenleri — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui`, ağır bileşen paketlerini dahil etmeden temalandırılmış temel bileşenler isteyen tüketiciler için Prism'in hafif MUI v9 giriş noktasıdır (118 dışa aktarım): `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx` (simge/avatar/silme kontrollerini küçültmeden ve yoğunluğa duyarlı `minHeight` değerini koruyarak boşluksuz uzun chip etiketleri için isteğe bağlı sarmalama yardımcısı; üst öğede `minWidth: 0` değerini koruyun), `Scrollbar`, temel MUI yüzeyleri/girdileri (`Box`, `Stack`, `Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, `Select`, `TextField`, …) ve yerelleştirilmiş tarih/saat girdilerini (`PrismDatePicker`, `PrismTimePicker`, `PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`) dışa aktarır.

`@omnitron-dev/prism/ui`'den dışa aktarılan `Select` ve `TextField` (`select` ile), bir açılır menüyü kapattıktan hemen sonra yeniden açıldığında alanı yeniden bağlamadan (remount) gezici odağı seçili seçeneğe sıfırlayacak şekilde MUI temel bileşenlerini sarmalar. Her iki sarmalayıcı da `native`, özel `slots.select`, `MenuProps.slots.list` ve tema düzeyindeki `MuiTextField.defaultProps.slots.select` / `MuiMenu.defaultProps.slots.list` geçersiz kılmalarını korur.

`Button`, `Chip` ve `TextField` için tema geçersiz kılmaları `pxToRem` / `rem` birimleriyle ölçeklenir — düğme yazı tipi boyutları, simge boyutları, `circle`/`square` şekilleri, chip yükseklikleri (kök öğede `minHeight: 'calc(1lh + 2px)'`, sabit px'li `.MuiChip-labelSmall`/`Medium` küçültme geçersiz kılmaları olmadan ölçeklenebilir MUI etiketleri), girdi satır kutuları, iç boşluklar, etiket kenar boşlukları ve küçülmüş çerçeveli etiket çentik dönüşümleri dahil — böylece etiketler ve değerler, kompakt ve standart yoğunluklarda %200 tarayıcı metin boyutunda okunaklı ve kesilmemiş kalır.

## Uygulama simge aileleri {#application-icon-families}

`@omnitron-dev/prism/icons` içindeki `PrismIconProvider`, portal'lar da dahil olmak üzere düzenlere, düzenleyicilere, grafiklere ve MUI slot'larına anlamsal bir simge kümesi sağlar (`@omnitron-dev/prism/icons` ayrıca `createPrismIcon`, `DuotoneIcon`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon` [mod seçeneklerinden ayrı olarak görünüm menüsü başlatıcıları için `themePicker` slot'u], `CameraIcon` [`camera` slot'u] ve `AddIcon`, `SearchIcon`, `PanelCollapseIcon` gibi 45'ten fazla adlandırılmış anlamsal simgeyi dışa aktarır). `icons` prop'u kısmi bir `PrismIconSet` kabul eder ve geçersiz kılmaları işlenen slot başına tembel olarak çözümler (SSR sırasında yükleyicileri çağırmadan React bileşeni, `forwardRef`, `memo` ve `lazy` sarmalayıcılarını doğrular); eksik slot'lar üst veya paketlenmiş simgeyi korur. Sayfa başına seçici paketleme için doğrulanmış bir simge slot'u alt kümesi seçmek üzere `selectPrismIcons(profile, names)` (bilinmeyen slot'larda veya geçersiz bileşenlerde `TypeError` fırlatır), her slot'un derleme zamanı kapsamı için `Record<PrismIconName, PrismIconComponent>` ve bunları listelemek için `prismIconNames` kullanın. Sağlanan bileşenler `SvgIconProps` kabul eder, SVG ref'ini iletir ve MUI erişilebilirlik semantiğini korur.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Uygulama kendi görsellerini sağlar ve lisanslar. Sağlayıcı simge getirmez veya işlenmiş DOM'u değiştirmez. Bileşen düzeyindeki MUI slot'ları ve açık simge prop'ları önceliklidir; iç içe geçmiş sağlayıcılar dış kümeden miras alır.

## Ayrıca bakınız {#see-also}

- [Bileşenler kataloğu](./components.md) — bu token'larla temalandırılan bileşenler
- [Düzenler](./layouts.md) — `<DashboardLayout>` yoğunluğu okur
- [Hook kataloğu](./hooks-catalog.md) — `useSettingsStore`, temaya duyarlı hook'lar
- [MUI v9 temalandırma belgeleri](https://mui.com/material-ui/customization/theming/) — alttaki temel yapı
