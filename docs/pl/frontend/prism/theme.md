---
sidebar_position: 7
id: "pl/frontend/prism/theme"
slug: "/pl/docs/frontend/prism/theme"
title: "Motyw"
description: "Paleta, typografia, cienie, tryb ciemny i presety."
locale: "pl"
canonicalId: "frontend/prism/theme"
canonicalSha256: "39a3d0925456a44a"
---

# Motyw {#theme}

Motyw w bibliotece Prism to motyw MUI v9 wzbogacony o rozszerzenia (niestandardowe cienie,
tokeny gęstości, presety marki oraz nadpisywanie koloru głównego w czasie działania). Funkcją
fabrykującą jest `createPrismTheme` — buduje ona kompletny motyw MUI na podstawie
niewielkiego zestawu wysokopoziomowych opcji.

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

> Większość aplikacji nigdy nie wywołuje `createPrismTheme` bezpośrednio — komponent `<PrismProvider>`
> sam buduje motyw na podstawie magazynu ustawień. Po tę funkcję fabrykującą sięgnij wtedy,
> gdy konfiguracja stylów jest tworzona poza kodem React (np. na potrzeby SSR, narzędzia Storybook
> czy testów). Aby uniknąć dołączania do paczki wszystkich katalogów `@mui/material/locale`, przekaż
> konkretny obiekt MUI `Localization` przez `<PrismProvider muiLocale={enUS}>` (obsługiwane zarówno
> w `@omnitron-dev/prism/core`, jak i `/core/ltr`, domyślnie `enUS`) lub wywołaj
> `createPrismThemeWithLocale(locale, options)` z `@omnitron-dev/prism/theme`
> (wariant oparty na ciągu znaków `createPrismTheme({ locale })` zachowuje pełny rejestr lokalizacji).

## Paleta {#palette}

Funkcja `createPrismTheme` nie przyjmuje surowego obiektu `palette` z MUI. Zamiast tego
wybierasz `preset` oraz (opcjonalnie) `primaryColor`, a Prism buduje pełną paletę —
w tym jasny i ciemny schemat kolorów oraz warianty kanałów — automatycznie. Wynikowy
obiekt `theme.palette` jest standardową paletą MUI:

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

Aby ustawić kolor marki, przekaż `primaryColor: '#7c4dff'` — Prism wyznaczy
odcienie jasne i ciemne oraz kolor tekstu kontrastowego. Aby uzyskać głębszą personalizację,
przekaż surowe opcje MUI za pomocą opcji `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Semantyczne tokeny kolorów {#semantic-colour-tokens}

Unikaj kodów szesnastkowych (hex) w kodzie aplikacji — korzystaj z tokenów motywu:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Dzięki temu tryb ciemny działa automatycznie, a zmianę szaty graficznej można przeprowadzić
bez modyfikowania kodu komponentów.

### Czytelne powierzchnie statusów {#readable-status-surfaces}

Standardowe i miękkie alerty (`soft`), miękkie chipy oraz miękkie etykiety współdzielą jedną
politykę kontrastu. Prism porównuje tony kolorów semantycznych z ich półprzezroczystym
wypełnieniem nałożonym na `background.paper`, wybierając ton o kontraście co najmniej
4.5:1, gdy jest dostępny. Zachowuje przy tym token koloru i emituje reguły dla obu
schematów, dzięki czemu niestandardowe prefiksy zmiennych CSS oraz przełączanie między
trybem jasnym i ciemnym na żywo nadal działają. Dotyczy to również komponentów MUI `Alert`
i `Chip` używanych bezpośrednio pod `PrismProvider` lub `createPrismTheme`.

Niestandardowe palety mogą korzystać ze zwykłych ról tonalnych MUI lub z odwróconej
ciemnej skali Prism. Gdy żaden z dostarczonych tonów nie zapewnia czytelności albo kolor
może zostać rozwiązany dopiero przez przeglądarkę, Prism używa `text.primary`. Odwrócone
etykiety korzystają z białej powierzchni motywu oraz szarego koloru tekstu jako wartości zapasowej.
Kolory rozwiązywane przez przeglądarkę, niestandardowe tła nadrzędne oraz nadpisania `sx` w aplikacji
nadal wymagają weryfikacji kontrastu w docelowym interfejsie użytkownika; obliczenia zakładają
nieprzezroczyste tło `background.paper` pod półprzezroczystym wypełnieniem.

Właściwość `color` alertu nadpisuje jego wygląd; `severity` nadal odpowiada za jego
znaczenie oraz ikonę. Przykładowo `<Alert severity="warning" color="error">`
używa palety błędów wraz z ikoną ostrzeżenia. Do wyjaśniania stanu używaj tekstu
równolegle z kolorem.

## Typografia {#typography}

Prism definiuje trzy rodziny czcionek (`typography.fontFamily` w
`@omnitron-dev/prism/theme`). Funkcja `createPrismTheme` pozostawia domyślną wartość
`typography.fontSize` z MUI (`14`) bez zmian; skalowanie głównego rozmiaru `rem` w czasie działania
(`12–20` px, domyślnie `16`) jest zarządzane przez `useSettingsStore` i nakładane na element `<html>`
przez `PrismProvider`:

- **`primary`** (treść główna i UI): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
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

Stosuj przez `<Typography>` lub `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Odstępy {#spacing}

`spacing: 8` oznacza, że `theme.spacing(N) === 8 × N` pikseli. Skrót
`sx` interpretuje liczby jako jednostki odstępu:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Konwencja: używaj jednostek odstępu (`p: 2`) zamiast wartości w pikselach
(`p: '16px'`) — pozwala to zachować spójny i łatwy do regulacji rytm.

## Kształt i cienie {#shape--shadows}

Bazowy promień zaokrąglenia ustawia się opcją `borderRadius` (liczba pikseli) —
`createPrismTheme({ borderRadius: 8 })`. Jest ona dostępna jako `theme.shape.borderRadius`
w wynikowym motywie MUI. Cienie korzystają ze standardowej 25-stopniowej krotki `shadows`
z MUI generowanej przez `createShadows(primaryColor?, opacityMultiplier?)` (oraz
`darkShadow` dla ciemnych powierzchni; `PrismTheme` **nie** dołącza obiektu
`customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Używaj `<Paper elevation={N}>` lub `sx={{ boxShadow: 2 }}`, aby wybrać poziom z
`theme.shadows`. Pakiet `@omnitron-dev/prism/theme` eksportuje także funkcje pomocnicze
do obsługi kolorów i miksiny, w tym `generateColorScale`, `invertColorScale`, `getContrastRatio`,
`getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`,
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName` oraz
`syntaxHighlightStyles`.

## Tryb ciemny {#dark-mode}

Prism kompiluje oba schematy kolorów MUI. Komponent używa zmiennych CSS do określania
kolorów oraz `theme.applyStyles('dark', styles)` dla reguł specyficznych dla schematu;
nie powinien wybierać renderowanych stylów na podstawie `theme.palette.mode`.

`PrismProvider` obsługuje trzy jawne modele własności:

| Właściciel | Konfiguracja providera | Aktualizacja preferencji |
| --- | --- | --- |
| Ustawienia aplikacji | Brak właściwości trybu | `usePrismContext().setMode()` lub magazyn ustawień |
| Komponent nadrzędny | `mode` i `onModeChange` | Komponent nadrzędny aktualizuje kontrolowaną właściwość |
| Preferencja witryny | `modeStorageKey` oraz opcjonalnie `defaultMode` | `usePrismContext().setMode()`; natywne MUI utrwala i synchronizuje wartość |

Nie łącz `mode` z `modeStorageKey`. Wybór kontrolowany nigdy nie zapisuje danych
w globalnym magazynie ustawień Prism. Preferencja przyjmuje wartości `light`, `dark` lub `system`;
`theme.palette.mode` to rozwiązana paleta. `toggleMode()` wybiera przeciwną
rozwiązaną paletę, natomiast `setMode('system')` przywraca śledzenie ustawień systemu operacyjnego.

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

`PrismProvider` akceptuje właściwość `appearance` dla formularzy, w których użytkownik chce
zobaczyć zmianę koloru, kontrastu, presetu lub rozmiaru czcionki przed wybraniem przycisku **Zapisz**.
Wersję roboczą przechowuj w formularzu. Przekazuj wyłącznie pola objęte podglądem, a `mode`
przekazuj osobno podczas podglądu trybu jasnego lub ciemnego. Przycisk **Anuluj** czyści wersję
roboczą i przywraca zapisany wygląd. Odświeżenie strony również odrzuca wersję roboczą.

Aby zapisać preferencję zdalnie, poczekaj aż serwer zaakceptuje wersję roboczą, a następnie
zastosuj potwierdzone wartości za pomocą `useSettingsStore.getState().updateSettings(values)`.
Jeśli zapis nie powiedzie się, zachowaj wersję roboczą na potrzeby ponownej próby. [Implementacja providera](https://github.com/omnitron-dev/omni/blob/v0.4.48/packages/prism/src/core/provider-root.tsx)

### Provider o stałym kierunku LTR bez paczki RTL (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Aplikacje o kierunku od lewej do prawej (LTR), które nie wymagają przełączania na RTL w czasie działania,
mogą importować `PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`,
`createPrismSsrThemeScope`, `PrismContext` oraz `usePrismContext` z
`@omnitron-dev/prism/core/ltr` zamiast z `@omnitron-dev/prism/core`. Punkt wejścia LTR
współdzieli tę samą pamięć podręczną Emotion, palety, styl bazowy i lokalizację bez
importowania `stylis-plugin-rtl`:

- `features.rtl` jest wymuszane jako `false`, a `theme.direction` pozostaje równe `'ltr'`.
- `defaultSettings.direction` jest ignorowane, a `setDirection()` staje się operacją pustą (no-op),
  pozostawiając w pamięci przeglądarki wcześniej zapisaną preferencję RTL nienaruszoną zamiast
  jej nadpisywać.
- Importuj `@omnitron-dev/prism/core/ltr` konsekwentnie w punktach wejścia po stronie serwera
  i klienta; zaimportowanie pełnego modułu `@omnitron-dev/prism/core` w dowolnym miejscu tej samej
  paczki (bundle) ponownie dołączy `stylis-plugin-rtl`.

### Zapobieganie mignięciu niewłaściwego motywu (SSR) {#flash-of-wrong-theme-prevention-ssr}

Użyj tej samej konfiguracji `PrismProvider` (`modeStorageKey` oraz `defaultMode`)
w układzie serwerowym i w drzewie klienta oraz wyrenderuj `PrismThemeScript` przed
widoczną treścią. Wykorzystuje on `InitColorSchemeScript` z MUI oraz rzeczywisty selektor
providera; nie dodawaj osobnego skryptu startowego witryny, nasłuchu storage ani palety CSS.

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

Obie palety znajdują się w statycznym HTML. Niewielki skrypt inicjalizujący wybiera
zapisaną preferencję przed załadowaniem Reacta. Jawna wartość domyślna `system` emituje
także zapasową regułę media CSS dla odbiorców bez obsługi JavaScriptu lub dostępu do storage. Jawne
preferencje trybu jasnego/ciemnego oraz tryby wymuszone mają pierwszeństwo. Skrypt akceptuje `nonce`
dla CSP; w przypadku renderowania poza providerem przekaż pasujący atrybut `attribute`.

W rendererze zbierającym style, takim jak Lumen, Prism dostarcza również regułę tła (canvas)
o niskim priorytecie dla standardowej klasy lub selektora atrybutu danych. Przy literałowym tle
palety przeglądarka może wyrenderować zapisany tryb przed dotarciem zewnętrznego pliku CSS. Tło
wyrażone jako zmienna CSS nadal wymaga swojej definicji. Zezwól na ten sam `nonce` zarówno w politykach
skryptów, jak i stylów. Własne style witryny mają pierwszeństwo.

Aby zweryfikować pierwsze malowanie (first paint), wybierz tryb ciemny w systemie używającym trybu jasnego,
opóźnij ładowanie zewnętrznego CSS i odśwież stronę. Sprawdź tło dokumentu przed uruchomieniem
pierwszego modułu klienckiego. Powtórz test z odwróconymi preferencjami oraz z wybraną opcją System.

W przypadku palety aplikacji przekaż `themeOverrides={({ mode }) => ({ palette: ... })}`.
Fabryka wywołuje tę funkcję zwrotną dla **obu** konkretnych trybów, nigdy dla `system`.
Utrzymuj wspólne definicje typografii i komponentów niezależnie od trybu przekazanego do tej
funkcji zwrotnej. Style komponentów korzystają z `theme.vars` oraz `theme.applyStyles()`, dzięki
czemu początkowy kod znaczników na serwerze i kliencie pozostaje stabilny.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Presety {#presets}

Wstępnie dostrojone palety dla typowych estetyk. Wybierz jedną po nazwie za pomocą
opcji `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Dostępne presety (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Każdy preset dostarcza sparowane palety jasną i ciemną. Jego identyfikacja
wizualna nie zastępuje wybranego trybu. Wybierz preset, a następnie nałóż na niego
`primaryColor`, `borderRadius` oraz `density`.

## Gęstość {#density}

Trzy poziomy gęstości dostosowują odstępy, typografię oraz rozmiary kontrolek:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabele, listy, formularze i okna dialogowe reagują automatycznie. Przydatne w
panelach administracyjnych o dużej gęstości informacji.

## Miksiny {#mixins}

Wielokrotnego użytku funkcje pomocnicze do stylów (większość to funkcje zwracające `CSSObject`,
który rozpraszasz w `sx`):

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
| `bgBlur({ blur, color })` | Rozmycie tła (backdrop blur) |
| `borderGradient({ color, borderWidth, borderRadius })` | Gradientowe obramowanie |
| `maxLine({ lines, lineHeight })` | Wielowierszowe przycinanie z wielokropkiem |
| `scrollbarStyles(theme, { autoHide: true })` | Natywny ostylowany pasek przewijania; ujawniany po najechaniu/fokusie przy precyzyjnych urządzeniach wskazujących |
| `hideScrollX` / `hideScrollY` | Kontenery z ukrytym paskiem przewijania (obiekty) |

(Niezależne funkcje pomocnicze dla pasków przewijania i przycinania tekstu są także eksportowane po nazwie:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

W przypadku kompaktowych kontrolek z ikonami, gdzie okrągły obrys fokusa klawiatury powinien
otaczać wewnętrzną ikonę zamiast szerokiego obszaru trafienia, rozprosz
`iconFocusRingProps(options?: IconFocusRingOptions)` z
`@omnitron-dev/prism/theme` (lub z głównego punktu wejścia pakietu) na przycisk lub link
mogący przyjmować fokus i oznacz kwadratowy kontener ikony atrybutem `data-prism-focus-icon`
(lub własnym `iconSelector`):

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
Przenosi on okrągły obrys `:focus-visible` / `.Mui-focusVisible` na pasującą ikonę podrzędną
za pomocą `&:has(...)`, dostosowuje się do koloru `Highlight` w trybie
`forced-colors: active`, wycisza obrys, gdy wskaźnik kliknie kontrolkę już posiadającą
fokus klawiatury, i bezpiecznie obsługuje brak `:has()` lub selektora ikony.

## Nadpisania motywu komponentów {#components-theme-overrides}

Przekaż surowe nadpisania komponentów MUI przez opcję `overrides`:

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

Przydatne do wymuszania konwencji w całym projekcie (np. „wszystkie
przyciski mają wariant contained, bez wielkich liter”).

## Eksport zmiennych CSS {#css-variables-export}

Dla komponentów i stylów CSS w obrębie dostawcy Prism używaj zmiennych emitowanych przez MUI, takich jak `var(--prism-palette-primary-main)`. Podążają one za aktywnym schematem kolorów i skonfigurowanym prefiksem bez potrzeby stosowania kolejnego generatora motywu.

`generateCssVariables(theme, config)` odwzorowuje pojedynczą rozwiązaną paletę na osobny słownik zmiennych dla konsumentów spoza MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Wynikiem jest obiekt, a nie ciąg arkusza stylów. W przeglądarce to API instaluje również projekcję w dokumencie. Nie dostarcza ono sparowanych schematów SSR ani nie zastępuje `PrismThemeScript`; nie uruchamiaj go jako drugiego właściciela trybu obok dostawcy.

## Antywzorce {#anti-patterns}

- **Wartości hex wpisane na sztywno w komponentach.** Używaj `theme.palette.X` / `sx={{ color: 'primary.main' }}`, aby działały tryb ciemny oraz przełączanie motywów.
- **`px` wszędzie.** Używaj jednostek odstępów; względnych jednostek `rem` dla typografii.
- **Wiele `<ThemeProvider>` w drzewie komponentów.** Niejasne dziedziczenie i zduplikowane reguły `CssBaseline`.
- **`styled()` dla każdego komponentu przy jednorazowych kolorach.** Wybieraj `sx` do jednorazowych stylów, a `styled()` do powtarzalnych wzorców.
- **Konkurujący właściciele trybu.** Wybierz magazyn ustawień, kontrolowany komponent nadrzędny lub natywną trwałość witryny; nie dodawaj osobnych nasłuchiwaczy storage/media dla pojedynczej strony.
- **Selektory rodzeństwa `:not(:first-of-type)` / `:nth-of-type` w `styleOverrides`.** MUI v9 porzuciło starszy wzorzec typu `of-type` na rzecz jawnych klas pozycyjnych (`firstButton` / `middleButton` / `lastButton` w `ToggleButtonGroup` oraz podobnych znaczników w innych grupowanych komponentach). Forma `of-type` zawodzi po cichu, gdy konsumenci dodadzą elementy opakowujące lub fragmenty; pozycjonowanie potomków (`:first-child` / `:last-child` / `:nth-child`) jest ogólnym zamiennikiem tam, gdzie brakuje klasy pozycyjnej.
- **Opakowania `forwardRef` w kodzie komponentów.** React 19 automatycznie przekazuje `ref` przez propsy — zadeklaruj `ref?: Ref<HTMLElement>` w interfejsie propsów i użyj go bezpośrednio. Bez `forwardRef` i bez dodatkowego ustawiania `displayName`.

## Wspólna tożsamość Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Zarówno konsola Omnitron Console, jak i ta witryna dokumentacji współdzielą swoje tokeny palety, nadpisania motywu MUI oraz wektorowy znak marki poprzez `@omnitron-dev/prism/identity`:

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
| `omnitronTheme({ mode })` | Callback `PrismProvider.themeOverrides` zwracający sparowane jasne i ciemne nadpisania MUI oraz zmienne CSS `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Surowe tokeny kolorów, czcionek i promieni zaokrągleń oraz mapa zmiennych CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Dostępny znak SVG obsługujący `state: 'idle' \| 'loading' \| 'success' \| 'error'` (wstrzymujący animacje poza ekranem lub przy `prefers-reduced-motion`) oraz sparowany układ marki |
| `OmnitronSplash` | Pełnopowierzchniowy ekran ładowania zbudowany wokół `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Surowa geometria ścieżek SVG oraz statyczny znacznik SVG dla faviconów lub powłok SSR |

## Wyselekcjonowane prymitywy UI — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` to lekki punkt wejścia MUI v9 w Prism (118 eksportów) dla konsumentów, którzy chcą ostylowanych prymitywów bez pobierania ciężkich paczek komponentów: eksportuje `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx` (opcjonalny helper zawijania długich etykiet chipów bez spacji przy zachowaniu niezmniejszonych ikon, awatarów i przycisków usuwania oraz `minHeight` uwzględniającego gęstość; zachowaj `minWidth: 0` u rodzica), `Scrollbar`, podstawowe powierzchnie i pola wejściowe MUI (`Box`, `Stack`, `Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, `Select`, `TextField`, …) oraz zlokalizowane kontrolki daty i czasu (`PrismDatePicker`, `PrismTimePicker`, `PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

`Select` oraz `TextField` (z `select`) eksportowane z `@omnitron-dev/prism/ui` opakowują prymitywy MUI tak, aby ponowne otwarcie listy rozwijanej zaraz po jej zamknięciu resetowało fokus wędrujący do wybranej opcji bez ponownego montowania pola. Oba opakowania zachowują `native`, niestandardowe `slots.select`, `MenuProps.slots.list` oraz nadpisania na poziomie motywu `MuiTextField.defaultProps.slots.select` / `MuiMenu.defaultProps.slots.list`.

## Rodziny ikon aplikacji {#application-icon-families}

`PrismIconProvider` z `@omnitron-dev/prism/icons` dostarcza semantyczny zestaw ikon do układów, edytorów, grafów oraz slotów MUI, w tym portali (`@omnitron-dev/prism/icons` eksportuje także `createPrismIcon`, `DuotoneIcon`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon` [slot `themePicker` dla przycisków otwierających menu wyglądu, odrębny od opcji trybu], `CameraIcon` [slot `camera`] oraz ponad 45 nazwanych ikon semantycznych, takich jak `AddIcon`, `SearchIcon` i `PanelCollapseIcon`). Jego prop `icons` przyjmuje częściowy `PrismIconSet` i rozwiązuje nadpisania leniwie dla każdego renderowanego slotu (walidując komponenty Reacta oraz opakowania `forwardRef`, `memo` i `lazy` bez wywoływania loaderów podczas SSR); brakujące sloty zachowują ikonę nadrzędną lub wbudowaną. Użyj `selectPrismIcons(profile, names)`, aby wybrać zwalidowany podzbiór slotów ikon do selektywnego pakowania na stronę (rzuca `TypeError` dla nieznanych slotów lub nieprawidłowych komponentów), `Record<PrismIconName, PrismIconComponent>` dla weryfikacji pokrycia wszystkich slotów w czasie kompilacji oraz `prismIconNames` do ich wyliczenia. Dostarczone komponenty przyjmują `SvgIconProps`, przekazują dalej ref elementu SVG i zachowują semantykę dostępności MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Aplikacja dostarcza i licencjonuje własne zasoby graficzne. Dostawca nie pobiera ikon ani nie podmienia wyrenderowanego drzewa DOM. Sloty MUI na poziomie komponentu oraz jawne propsy ikon mają pierwszeństwo; zagnieżdżeni dostawcy dziedziczą zewnętrzny zestaw.

## Zobacz też {#see-also}

- [Katalog komponentów](./components.md) — komponenty stylowane za pomocą tych tokenów
- [Układy](./layouts.md) — `<DashboardLayout>` odczytuje gęstość
- [Katalog hooków](./hooks-catalog.md) — `useSettingsStore`, hooki świadome motywu
- [Dokumentacja motywu MUI v9](https://mui.com/material-ui/customization/theming/) — warstwa bazowa
