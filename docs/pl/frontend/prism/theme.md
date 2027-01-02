---
sidebar_position: 7
id: "pl/frontend/prism/theme"
slug: "/pl/docs/frontend/prism/theme"
title: "Motyw"
description: "Paleta, typografia, cienie, tryb ciemny, presety."
locale: "pl"
canonicalId: "frontend/prism/theme"
canonicalSha256: "108ee2d5bb579cc7"
---

# Motyw {#theme}

Motyw Prism to motyw MUI v9 wzbogacony o rozszerzenia (niestandardowe cienie,
tokeny gęstości, presety marki, nadpisywanie koloru podstawowego w czasie działania).
Rolę fabryki pełni `createPrismTheme` — buduje ona kompletny motyw MUI na
podstawie niewielkiego zestawu wysokopoziomowych opcji.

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

> Większość aplikacji nigdy nie wywołuje `createPrismTheme` bezpośrednio —
> `<PrismProvider>` tworzy motyw na podstawie magazynu ustawień. Po fabrykę
> sięgaj wtedy, gdy motyw jest potrzebny bez Reacta (SSR, Storybook, testy). Aby
> uniknąć dołączania do paczki wszystkich katalogów `@mui/material/locale`, przekaż
> konkretny obiekt `Localization` z MUI przez `<PrismProvider muiLocale={enUS}>`
> (obsługiwane zarówno w `@omnitron-dev/prism/core`, jak i `/core/ltr`, domyślnie
> `enUS`) lub wywołaj `createPrismThemeWithLocale(locale, options)` z
> `@omnitron-dev/prism/theme` (wariant `createPrismTheme({ locale })` oparty na
> ciągach znaków zachowuje pełny rejestr lokalizacji).

## Paleta {#palette}

`createPrismTheme` nie przyjmuje surowego obiektu `palette` z MUI. Zamiast tego
wybierasz `preset` i (opcjonalnie) `primaryColor`, a Prism buduje za Ciebie
pełną paletę — łącznie z jasnym i ciemnym schematem kolorów oraz wariantami
kanałowymi. Wynikowy obiekt `theme.palette` jest standardową paletą MUI:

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

Aby ustawić kolor marki, przekaż `primaryColor: '#7c4dff'` — Prism sam wyliczy
jasne i ciemne odcienie oraz kolor kontrastowego tekstu. Aby dostosować paletę
głębiej, przekaż surowe opcje MUI przez opcję `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Semantyczne tokeny kolorów {#semantic-colour-tokens}

Unikaj kodów szesnastkowych (hex) w kodzie aplikacji — korzystaj z tokenów motywu:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Dzięki temu tryb ciemny działa automatycznie, a zmianę szaty graficznej można
przeprowadzić bez modyfikowania kodu komponentów.

### Czytelne powierzchnie statusów {#readable-status-surfaces}

Standardowe i miękkie alerty, miękkie chipy oraz miękkie etykiety współdzielą
jedną politykę kontrastu. Prism porównuje odcienie kolorów semantycznych z ich
półprzezroczystym wypełnieniem nałożonym na `background.paper`, wybierając ton
zapewniający kontrast co najmniej 4,5:1, gdy jest dostępny. Zachowuje przy tym
token koloru i generuje reguły dla obu schematów, dzięki czemu niestandardowe
prefiksy zmiennych CSS oraz przełączanie między trybem jasnym i ciemnym na żywo
nadal działają. Dotyczy to również komponentów `Alert` i `Chip` z MUI używanych
bezpośrednio w obrębie `PrismProvider` lub `createPrismTheme`.

Niestandardowe palety mogą korzystać ze zwykłych ról tonalnych MUI albo z
odwróconej ciemnej skali Prism. Gdy żaden z dostarczonych tonów nie jest
czytelny lub kolor może zostać wyliczony dopiero przez przeglądarkę, Prism używa
`text.primary`. Odwrócone etykiety korzystają z białej powierzchni motywu i
szarego tekstu zastępczego. Kolory wyliczane przez przeglądarkę, niestandardowe
tła elementów nadrzędnych oraz nadpisania `sx` po stronie aplikacji nadal
wymagają weryfikacji kontrastu w docelowym interfejsie; obliczenia zakładają
nieprzezroczysty kolor `background.paper` pod półprzezroczystym wypełnieniem.

Atrybut `color` alertu nadpisuje jego wygląd; `severity` nadal określa jego
znaczenie i ikonę. Na przykład `<Alert severity="warning" color="error">`
korzysta z palety błędów z ikoną ostrzeżenia. Stan komunikuj nie tylko kolorem,
ale także tekstem.

## Typografia {#typography}

Prism definiuje trzy rodziny krojów pisma (`typography.fontFamily` w
`@omnitron-dev/prism/theme`). `createPrismTheme` pozostawia domyślną wartość
`typography.fontSize` z MUI (`14`) bez zmian; skalowanie głównej jednostki `rem`
w czasie działania (`12–20` px, domyślnie `16`) należy do `useSettingsStore` i
jest nakładane na element `<html>` przez `PrismProvider`:

- **`primary`** (treść główna i interfejs): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (nagłówki `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (kod i dane tabelaryczne): `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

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

Stosuj za pomocą `<Typography>` lub `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Odstępy {#spacing}

`spacing: 8` oznacza, że `theme.spacing(N) === 8 × N` pikseli. Skrótowa
składnia `sx` interpretuje liczby jako jednostki odstępu:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Konwencja: używaj jednostek odstępu (`p: 2`) zamiast wartości w pikselach
(`p: '16px'`) — pozwala to zachować spójny i łatwy do regulacji rytm.

## Kształt i cienie {#shape--shadows}

Bazowy promień zaokrąglenia ustawia się opcją `borderRadius` (liczba pikseli) —
`createPrismTheme({ borderRadius: 8 })`. W wynikowym motywie MUI pojawia się on
jako `theme.shape.borderRadius`. Cienie korzystają ze standardowej 25-elementowej
krotki `shadows` z MUI generowanej przez
`createShadows(primaryColor?, opacityMultiplier?)` (oraz `darkShadow` dla
ciemnych powierzchni; `PrismTheme` **nie** dołącza obiektu `customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Użyj `<Paper elevation={N}>` lub `sx={{ boxShadow: 2 }}`, aby wybrać poziom z
`theme.shadows`. Pakiet `@omnitron-dev/prism/theme` eksportuje również funkcje
pomocnicze dla kolorów i miksinów, w tym `generateColorScale`,
`invertColorScale`, `getContrastRatio`, `getContrastText`, `lighten`, `darken`,
`mix`, `hexToRgbChannel`, `cssVarRgba`, `PRESET_INHERENT_MODE`,
`PRESET_DISPLAY_NAMES`, `getPresetDisplayName` oraz `syntaxHighlightStyles`.

## Tryb ciemny {#dark-mode}

Prism kompiluje oba schematy kolorów MUI. Komponent korzysta ze zmiennych CSS
dla kolorów oraz `theme.applyStyles('dark', styles)` dla reguł zależnych od
schematu; nie powinien wybierać renderowanych stylów na podstawie
`theme.palette.mode`.

`PrismProvider` obsługuje trzy jawne modele własności:

| Właściciel | Konfiguracja providera | Aktualizacja preferencji |
| --- | --- | --- |
| Ustawienia aplikacji | Brak propów trybu | `usePrismContext().setMode()` lub magazyn ustawień |
| Komponent nadrzędny | `mode` i `onModeChange` | Komponent nadrzędny aktualizuje kontrolowany prop |
| Preferencja witryny | `modeStorageKey` i opcjonalne `defaultMode` | `usePrismContext().setMode()`; natywny mechanizm MUI zapisuje ją i synchronizuje |

Nie łącz `mode` z `modeStorageKey`. Kontrolowany wybór nigdy nie zapisuje zmian
w globalnym magazynie ustawień Prism. Preferencja przyjmuje wartość `light`,
`dark` lub `system`; `theme.palette.mode` oznacza wyliczoną paletę.
`toggleMode()` wybiera przeciwną wyliczoną paletę, natomiast
`setMode('system')` przywraca śledzenie ustawienia systemu operacyjnego.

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

### Podgląd zmiany przed zapisaniem {#preview-before-saving}

`PrismProvider` przyjmuje prop `appearance` do obsługi formularzy, w których
użytkownik chce zobaczyć zmianę koloru, kontrastu, presetu lub rozmiaru czcionki
przed kliknięciem **Zapisz**. Szkic zmian przechowuj w formularzu. Przekazuj
wyłącznie pola objęte podglądem, a przy podglądzie trybu jasnego lub ciemnego
przekazuj `mode` osobno. **Anuluj** czyści szkic i przywraca zapisany wygląd.
Przeładowanie strony również odrzuca szkic.

Aby zapisać zdalną preferencję, poczekaj, aż serwer zaakceptuje szkic, a
następnie zastosuj potwierdzone wartości za pomocą
`useSettingsStore.getState().updateSettings(values)`. Jeśli zapis się nie
powiedzie, zachowaj szkic do ponownej próby. [Implementacja providera](https://github.com/omnitron-dev/omni/blob/v0.4.49/packages/prism/src/core/provider-root.tsx)

### Provider ze stałym LTR bez pakietu RTL (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Aplikacje o kierunku pisma od lewej do prawej, które nie potrzebują przełączania
na RTL w czasie działania, mogą importować `PrismProvider`, `PrismThemeScript`,
`PrismThemeScriptContext`, `createPrismSsrThemeScope`, `PrismContext` oraz
`usePrismContext` z `@omnitron-dev/prism/core/ltr` zamiast z
`@omnitron-dev/prism/core`. Punkt wejścia LTR współdzieli tę samą pamięć
podręczną Emotion, palety, style bazowe oraz lokalizację bez importowania
`stylis-plugin-rtl`:

- `features.rtl` jest wymuszone na `false`, a `theme.direction` pozostaje
  `'ltr'`.
- `defaultSettings.direction` jest ignorowane, a `setDirection()` staje się
  operacją pustą (no-op), dzięki czemu wcześniej zapisana w magazynie preferencja
  RTL pozostaje nienaruszona zamiast zostać nadpisana.
- Importuj `@omnitron-dev/prism/core/ltr` konsekwentnie w punktach wejścia po
  stronie serwera i klienta; zaimportowanie pełnego punktu wejścia
  `@omnitron-dev/prism/core` w dowolnym miejscu tej samej paczki ponownie
  dołączy `stylis-plugin-rtl`.

### Zapobieganie mignięciu niewłaściwego motywu (SSR) {#flash-of-wrong-theme-prevention-ssr}

Użyj tej samej konfiguracji `PrismProvider` (`modeStorageKey` i `defaultMode`)
w układzie serwerowym oraz drzewie klienckim i wyrenderuj `PrismThemeScript`
przed widoczną treścią. Korzysta on z komponentu `InitColorSchemeScript` z MUI
oraz rzeczywistego selektora providera; nie dodawaj osobnego skryptu
startowego witryny, nasłuchiwacza zmian magazynu ani palety CSS.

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

Obie palety są obecne w statycznym kodzie HTML. Niewielki skrypt początkowy
wybiera zapisaną preferencję, zanim załaduje się React. Jawna wartość domyślna
`system` emituje również regułę rezerwową opartą na media query CSS dla odbiorcy
bez JavaScriptu lub bez dostępu do magazynu. Jawne preferencje jasnego lub
ciemnego motywu oraz tryby wymuszone mają pierwszeństwo. Skrypt przyjmuje
atrybut `nonce` CSP; gdy jest renderowany bez providera, przekaż pasujący
parametr `attribute`.

W rendererze zbierającym style, takim jak Lumen, Prism dostarcza ponadto regułę
tła dokumentu o niskim priorytecie dla standardowego selektora klasy lub
atrybutu danych. Jeśli tło palety jest wartością literałową, przeglądarka może
pomalować tło zapisanego trybu jeszcze przed pobraniem zewnętrznego pliku CSS.
Tło wyrażone jako zmienna CSS nadal wymaga swojej definicji. Zezwól na tę samą
wartość nonce zarówno w polityce skryptów, jak i stylów. Własne style witryny
mają pierwszeństwo.

Aby zweryfikować pierwsze malowanie strony, wybierz tryb ciemny w systemie
ustawionym na jasny, opóźnij ładowanie zewnętrznego CSS i odśwież stronę.
Sprawdź tło dokumentu przed uruchomieniem pierwszego modułu klienckiego.
Powtórz test dla odwróconych preferencji oraz dla wybranego trybu systemowego.

Dla palety aplikacji przekaż `themeOverrides={({ mode }) => ({ palette: ... })}`.
Fabryka wywołuje tę funkcję zwrotną dla **obu** konkretnych trybów, nigdy dla
`system`. Wspólne definicje typografii i komponentów utrzymuj niezależnie od
trybu przekazanego do tej funkcji zwrotnej. Style komponentów korzystają z
`theme.vars` oraz `theme.applyStyles()`, dzięki czemu ich początkowa struktura
znaczników po stronie serwera i klienta pozostaje stabilna.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Presety {#presets}

Wstępnie dostrojone palety dla typowych estetyk wizualnych. Wybierz jedną po
nazwie za pomocą opcji `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Dostępne presety (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Każdy preset udostępnia sparowaną paletę jasną i ciemną. Jego
tożsamość wizualna nie zastępuje wybranego trybu. Wybierz preset, a następnie
nałóż na niego `primaryColor`, `borderRadius` i `density`.

## Gęstość {#density}

Trzy poziomy gęstości dostosowują odstępy, typografię i rozmiary kontrolek:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabele, listy, formularze i okna dialogowe reagują automatycznie. Przydatne w
panelach administracyjnych o dużym nasyceniu informacjami.

## Miksiny {#mixins}

Wielokrotnego użytku pomocnicze style (większość to funkcje zwracające
`CSSObject`, który rozkłada się w `sx` operatorem spread):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Wbudowane miksiny (klucze w obiekcie `mixins`):

| Miksin | Efekt |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Gradientowe wypełnienie tekstu |
| `bgGradient({ direction, colors, ... })` | Tło z gradientem liniowym |
| `bgBlur({ blur, color })` | Rozmycie tła za elementem |
| `borderGradient({ color, borderWidth, borderRadius })` | Gradientowe obramowanie |
| `maxLine({ lines, lineHeight })` | Wielowierszowe przycinanie z wielokropkiem |
| `scrollbarStyles(theme, { autoHide: true })` | Natywny pasek przewijania zgodny z motywem; ujawnianie po najechaniu lub ustawieniu fokusu na precyzyjnych urządzeniach wskazujących |
| `hideScrollX` / `hideScrollY` | Kontenery z ukrytym paskiem przewijania (obiekty) |

(Samodzielne funkcje pomocnicze dla pasków przewijania i wielokropka są również
eksportowane po nazwie: `customScrollbarMixin`, `hideScrollbarMixin`,
`textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

W przypadku kompaktowych kontrolek z ikoną, w których okrągły kontur fokusu
klawiatury powinien obejmować wewnętrzną ikonę, a nie szeroki obszar kliknięcia,
rozłóż wynik `iconFocusRingProps(options?: IconFocusRingOptions)` z
`@omnitron-dev/prism/theme` (lub z głównego punktu wejścia pakietu) na
przycisku albo odnośniku przyjmującym fokus i oznacz kwadratowy element
opakowujący ikonę atrybutem `data-prism-focus-icon` (lub niestandardowym
`iconSelector`):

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

`iconFocusRingProps` zwraca `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`.
Przenosi okrągły kontur `:focus-visible` / `.Mui-focusVisible` na pasującą ikonę
potomną za pomocą `&:has(...)`, dopasowuje się do koloru `Highlight` w trybie
`forced-colors: active`, tłumi pierścień przy kliknięciu myszą lub dotykiem w
kontrolkę mającą już fokus z klawiatury i łagodnie przechodzi na zachowanie
domyślne, gdy brakuje `:has()` lub selektora ikony.

## Nadpisywanie motywu komponentów {#components-theme-overrides}

Przekazuj surowe nadpisania komponentów MUI przez opcję `overrides`:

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

Przydatne do wymuszania konwencji w całym projekcie (np. „wszystkie przyciski w
wariancie contained, bez wielkich liter”).

## Eksport zmiennych CSS {#css-variables-export}

W przypadku komponentów i arkuszy CSS wokół providera Prism używaj zmiennych
emitowanych przez MUI, takich jak `var(--prism-palette-primary-main)`. Podążają
one za aktywnym schematem kolorów oraz skonfigurowanym prefiksem bez potrzeby
stosowania dodatkowego generatora motywu.

`generateCssVariables(theme, config)` rzutuje pojedynczą rozwiązaną paletę na
osobny słownik zmiennych dla odbiorców spoza MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Wynikiem jest obiekt, a nie ciąg znaków z arkuszem stylów. W przeglądarce to
API instaluje również tę projekcję w dokumencie. Nie dostarcza ono sparowanych
schematów SSR ani nie zastępuje `PrismThemeScript`; nie uruchamiaj go jako
drugiego właściciela trybu obok providera.

## Antywzorce {#anti-patterns}

- **Kolory szesnastkowe wpisane na sztywno w komponentach.** Używaj
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`, aby tryb ciemny
  i przełączanie motywów działały poprawnie.
- **Jednostki `px` wszędzie.** Używaj jednostek odstępów; dla typografii
  stosuj względne `rem`.
- **Wiele komponentów `<ThemeProvider>` w drzewie.** Prowadzi to do
  niejednoznacznego dziedziczenia i zduplikowanych reguł `CssBaseline`.
- **Osobne `styled()` dla jednorazowych kolorów komponentu.** W przypadku
  jednorazowych stylów wybieraj `sx`; `styled()` stosuj dla powtarzalnych
  wzorców.
- **Konkurujący właściciele trybu.** Wybierz magazyn ustawień, kontrolowanego
  rodzica albo natywne utrwalanie stanu witryny; nie dodawaj własnych
  nasłuchiwaczy storage/media dla poszczególnych witryn.
- **Selektory rodzeństwa `:not(:first-of-type)` / `:nth-of-type`
  w `styleOverrides`.** MUI v9 porzuciło starszy wzorzec of-type na rzecz
  jawnych klas pozycji (`firstButton` / `middleButton` / `lastButton` w
  `ToggleButtonGroup` oraz podobnych oznaczeń w innych zgrupowanych
  komponentach). Forma of-type po cichu zawodzi, gdy odbiorcy dodają elementy
  opakowujące lub fragmenty; gdy nie ma klasy pozycji, ogólnym zamiennikiem są
  selektory pozycji dziecka (`:first-child` / `:last-child` / `:nth-child`).
- **Wrappery `forwardRef` w kodzie komponentów.** React 19 automatycznie
  przekazuje `ref` przez props — zadeklaruj `ref?: Ref<HTMLElement>` w
  interfejsie propsów i używaj go bezpośrednio. Bez `forwardRef` i bez
  dodatkowego ustawiania `displayName`.

## Wspólna tożsamość Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Zarówno Omnitron Console, jak i ta witryna dokumentacji współdzielą tokeny
palety, nadpisania motywu MUI oraz wektorowy znak marki za pośrednictwem
`@omnitron-dev/prism/identity`:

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

| Eksport | Przeznaczenie |
| --- | --- |
| `omnitronTheme({ mode })` | Wywołanie zwrotne `PrismProvider.themeOverrides` zwracające sparowane nadpisania MUI dla trybu jasnego/ciemnego oraz zmienne CSS `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Surowe tokeny kolorów, czcionek i promieni zaokrągleń oraz mapa zmiennych CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Dostępny znak SVG obsługujący `state: 'idle' \| 'loading' \| 'success' \| 'error'` (wstrzymujący animacje poza ekranem lub przy `prefers-reduced-motion`) oraz sparowane zestawienie znaku i nazwy marki |
| `OmnitronSplash` | Pełnopowierzchniowy ekran ładowania zbudowany wokół `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Surowa geometria ścieżek SVG i statyczny znacznik SVG dla ikon favicon lub powłok SSR |

## Wyselekcjonowane prymitywy UI — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` to lekki punkt wejścia MUI v9 w Prism (118 eksportów)
dla odbiorców, którzy chcą korzystać z prymitywów objętych motywem bez
dołączania ciężkich paczek komponentów: eksportuje `PrismThemeProvider`,
`useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`,
`multilineChipSx` (opcjonalny helper zawijający długie etykiety chipów bez
spacji przy zachowaniu niekurczących się elementów ikony/awatara/usuwania oraz
`minHeight` uwzględniającego gęstość; rodzic powinien zachować `minWidth: 0`),
`Scrollbar`, podstawowe powierzchnie i kontrolki MUI (`Box`, `Stack`, `Paper`,
`Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, `Select`,
`TextField`, …) oraz zlokalizowane kontrolki daty/czasu (`PrismDatePicker`,
`PrismTimePicker`, `PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

Komponenty `Select` i `TextField` (z `select`) eksportowane z
`@omnitron-dev/prism/ui` opakowują prymitywy MUI tak, aby ponowne otwarcie menu
rozwijanego bezpośrednio po jego zamknięciu resetowało fokus wędrujący (roving
focus) na zaznaczoną opcję bez ponownego montowania pola. Oba wrappery
zachowują `native`, niestandardowe `slots.select`, `MenuProps.slots.list` oraz
nadpisania na poziomie motywu `MuiTextField.defaultProps.slots.select` /
`MuiMenu.defaultProps.slots.list`.

Nadpisania motywu dla `Button`, `Chip` i `TextField` skalują się za pomocą
jednostek `pxToRem` / `rem` — w tym rozmiary czcionek przycisków, rozmiary
ikon, kształty `circle`/`square`, wysokości chipów
(`minHeight: 'calc(1lh + 2px)'` na elemencie głównym, skalowalne etykiety MUI
bez nadpisań zmniejszających `.MuiChip-labelSmall`/`Medium` o stałej wartości w
pikselach), pola wierszy wejściowych, odstępy wewnętrzne, marginesy etykiet oraz
transformacje wcięcia zwiniętej etykiety w wariancie outlined — dzięki czemu
etykiety i wartości pozostają czytelne i nieprzycięte przy 200% rozmiarze tekstu
w przeglądarce w gęstości kompaktowej i standardowej.

## Rodziny ikon aplikacji {#application-icon-families}

`PrismIconProvider` z `@omnitron-dev/prism/icons` dostarcza semantyczny zestaw
ikon do layoutów, edytorów, grafów i slotów MUI, w tym do portali
(`@omnitron-dev/prism/icons` eksportuje także `createPrismIcon`, `DuotoneIcon`,
`selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon` [slot `themePicker` dla
przycisków otwierających menu wyglądu, odrębny od opcji trybu], `CameraIcon`
[slot `camera`] oraz ponad 45 nazwanych ikon semantycznych, takich jak
`AddIcon`, `SearchIcon` i `PanelCollapseIcon`). Jego właściwość `icons`
przyjmuje częściowy `PrismIconSet` i rozwiązuje nadpisania leniwie dla każdego
renderowanego slotu (walidując komponenty Reacta oraz wrappery `forwardRef`,
`memo` i `lazy` bez wywoływania loaderów podczas SSR); brakujące sloty
zachowują ikonę nadrzędną lub wbudowaną. Użyj `selectPrismIcons(profile, names)`,
aby wybrać zwalidowany podzbiór slotów ikon na potrzeby selektywnego pakowania
dla poszczególnych stron (zgłasza `TypeError` dla nieznanych slotów lub
nieprawidłowych komponentów), `Record<PrismIconName, PrismIconComponent>` do
sprawdzania kompletności wszystkich slotów w czasie kompilacji oraz
`prismIconNames` do ich wyliczenia. Dostarczone komponenty przyjmują
`SvgIconProps`, przekazują dalej ref do elementu SVG i zachowują semantykę
dostępności MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Aplikacja dostarcza i licencjonuje własne grafiki. Provider nie pobiera ikon
ani nie podmienia wyrenderowanego DOM. Sloty MUI na poziomie komponentu oraz
jawnie przekazane właściwości ikon mają pierwszeństwo; zagnieżdżone providery
dziedziczą zewnętrzny zestaw.

## Zobacz też {#see-also}

- [Katalog komponentów](./components.md) — komponenty stylowane za pomocą tych tokenów
- [Layouty](./layouts.md) — `<DashboardLayout>` odczytuje gęstość
- [Katalog hooków](./hooks-catalog.md) — `useSettingsStore`, hooki świadome motywu
- [Dokumentacja motywów MUI v9](https://mui.com/material-ui/customization/theming/) — fundament rozwiązania
