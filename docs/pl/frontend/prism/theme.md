---
sidebar_position: 7
id: "pl/frontend/prism/theme"
slug: "/pl/docs/frontend/prism/theme"
title: "Motyw"
description: "Paleta, typografia, cienie, tryb ciemny, presety."
locale: "pl"
canonicalId: "frontend/prism/theme"
canonicalSha256: "aca94719b72c0a84"
---

# Motyw {#theme}

Motyw Prism to motyw MUI v9 wzbogacony o rozszerzenia (niestandardowe cienie,
tokeny gęstości, presety marki, nadpisywanie koloru głównego w czasie działania).
Funkcją fabrykującą jest `createPrismTheme` — tworzy ona kompletny motyw MUI na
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

> Większość aplikacji nigdy nie wywołuje `createPrismTheme` bezpośrednio — `<PrismProvider>`
> buduje motyw na podstawie magazynu ustawień. Po funkcję fabrykującą sięgnij wtedy,
> gdy motyw ma powstać poza kontekstem Reacta (SSR, Storybook, testy).

## Paleta {#palette}

`createPrismTheme` nie przyjmuje surowego obiektu `palette` z MUI. Zamiast tego
wybierasz `preset` oraz (opcjonalnie) `primaryColor`, a Prism buduje za Ciebie
pełną paletę — wraz z jasnym i ciemnym schematem kolorów oraz wariantami
kanałowymi. Wynikowe `theme.palette` jest standardową paletą MUI:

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

Aby ustawić kolor marki, przekaż `primaryColor: '#7c4dff'` — Prism wyliczy
odcienie jasne i ciemne oraz kolor tekstu zapewniający odpowiedni kontrast. Aby
dostosować paletę głębiej, przekaż surowe opcje MUI poprzez `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Semantyczne tokeny kolorów {#semantic-colour-tokens}

Unikaj kodów szesnastkowych (hex) w kodzie aplikacji — korzystaj z tokenów motywu:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Dzięki temu tryb ciemny działa automatycznie, a zmianę wyglądu można przeprowadzić
bez modyfikowania kodu komponentów.

### Czytelne powierzchnie statusów {#readable-status-surfaces}

Standardowe i delikatne (soft) alerty, delikatne chipy oraz delikatne etykiety
stosują wspólną politykę kontrastu. Prism porównuje semantyczne odcienie kolorów
z ich półprzezroczystym wypełnieniem nałożonym na `background.paper`, wybierając
odcień o kontraście co najmniej 4.5:1, gdy jest dostępny. Zachowuje przy tym
token koloru i generuje reguły dla obu schematów, dzięki czemu niestandardowe
prefiksy zmiennych CSS oraz przełączanie trybu jasnego i ciemnego na żywo nadal
działają. Obejmuje to również komponenty `Alert` i `Chip` z MUI używane
bezpośrednio w ramach `PrismProvider` lub `createPrismTheme`.

Niestandardowe palety mogą korzystać ze zwykłych ról tonalnych MUI albo z
odwróconej ciemnej skali Prism. Gdy żaden z dostarczonych odcieni nie jest
czytelny lub kolor może zostać rozwiązany dopiero przez przeglądarkę, Prism
używa `text.primary`. Odwrócone etykiety korzystają z białej powierzchni motywu
i szarego tekstu jako wartości zapasowej. Kolory rozwiązywane przez przeglądarkę,
niestandardowe tła elementów nadrzędnych oraz nadpisania `sx` w aplikacji nadal
wymagają weryfikacji kontrastu w docelowym interfejsie; obliczenia zakładają
nieprzezroczyste `background.paper` pod półprzezroczystym wypełnieniem.

Właściwość `color` alertu nadpisuje jego wygląd, natomiast `severity` nadal
określa znaczenie oraz ikonę. Na przykład `<Alert severity="warning" color="error">`
używa palety błędu wraz z ikoną ostrzeżenia. Oprócz koloru używaj również tekstu,
aby wyjaśnić stan.

## Typografia {#typography}

Prism definiuje trzy rodziny czcionek (`typography.fontFamily` w
`@omnitron-dev/prism/theme`) i domyślnie ustawia `CreatePrismThemeOptions.fontSize`
na **`16`** px (z ograniczeniem do zakresu `12–20`):

- **`primary`** (treść główna i UI): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (nagłówki `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (kod i dane tabelaryczne): `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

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

Zastosowanie przez `<Typography>` lub `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Odstępy {#spacing}

`spacing: 8` oznacza `theme.spacing(N) === 8 × N` pikseli. Skrócona składnia
`sx` interpretuje liczby w jednostkach odstępu:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Konwencja: używaj jednostek odstępu (`p: 2`), a nie wartości pikselowych
(`p: '16px'`) — pozwala to utrzymać spójny rytm i łatwą konfigurację.

## Kształt i cienie {#shape--shadows}

Bazowy promień zaokrąglenia ustawisz opcją `borderRadius` (liczba w pikselach) —
`createPrismTheme({ borderRadius: 8 })`. Jest ona dostępna jako `theme.shape.borderRadius`
w wynikowym motywie MUI. Cienie korzystają ze standardowej 25-stopniowej krotki MUI `shadows`
generowanej przez `createShadows(primaryColor?, opacityMultiplier?)` (oraz
`darkShadow` dla ciemnych powierzchni; `PrismTheme` **nie** dołącza obiektu
`customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Użyj `<Paper elevation={N}>` lub `sx={{ boxShadow: 2 }}`, aby wybrać poziom z
`theme.shadows`. `@omnitron-dev/prism/theme` eksportuje również funkcje pomocnicze
do obsługi kolorów i miksinów, w tym `generateColorScale`, `invertColorScale`, `getContrastRatio`,
`getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`,
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`,
`syntaxHighlightStyles` oraz klatki kluczowe animacji (`spinKeyframes`,
`pulseKeyframes`, `shimmerKeyframes`, `fadeInKeyframes`, `slideUpKeyframes`).

## Tryb ciemny {#dark-mode}

Prism kompiluje oba schematy kolorów MUI. Komponent używa zmiennych CSS do
kolorów oraz `theme.applyStyles('dark', styles)` dla reguł zależnych od schematu;
nie powinien wybierać renderowanych stylów na podstawie `theme.palette.mode`.

`PrismProvider` obsługuje trzy jawne modele zarządzania trybem:

| Właściciel | Konfiguracja providera | Aktualizacja preferencji |
| --- | --- | --- |
| Ustawienia aplikacji | Brak właściwości trybu | `usePrismContext().setMode()` lub magazyn ustawień |
| Komponent nadrzędny | `mode` oraz `onModeChange` | Rodzic aktualizuje kontrolowaną właściwość |
| Preferencja witryny | `modeStorageKey` oraz opcjonalne `defaultMode` | `usePrismContext().setMode()`; natywne MUI zapisuje i synchronizuje ustawienie |

Nie łącz `mode` z `modeStorageKey`. Kontrolowany wybór nigdy nie zapisuje do
globalnego magazynu ustawień Prism. Preferencja przyjmuje wartość `light`, `dark`
lub `system`; `theme.palette.mode` to wyliczona paleta. `toggleMode()` wybiera
przeciwną wyliczoną paletę, natomiast `setMode('system')` przywraca śledzenie
ustawień systemu operacyjnego.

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

`PrismProvider` przyjmuje właściwość `appearance` na potrzeby formularzy, w
których użytkownik chce zobaczyć zmianę koloru, kontrastu, presetu lub rozmiaru
czcionki przed kliknięciem **Zapisz**. Wersję roboczą przechowuj w formularzu.
Przekazuj wyłącznie pola objęte podglądem, a przy podglądzie trybu jasnego lub
ciemnego przekazuj `mode` osobno. **Anuluj** czyści wersję roboczą i przywraca
zapisany wygląd. Przeładowanie strony również odrzuca wersję roboczą.

Aby zapisać zdalną preferencję, poczekaj, aż serwer zaakceptuje wersję roboczą,
a następnie zastosuj potwierdzone wartości za pomocą `useSettingsStore.getState().updateSettings(values)`.
Jeśli zapis się nie powiedzie, zachowaj wersję roboczą, aby umożliwić ponowienie próby. [Implementacja providera](https://github.com/omnitron-dev/omni/blob/v0.4.42/packages/prism/src/core/provider.tsx)

### Zapobieganie migotaniu niewłaściwego motywu (SSR) {#flash-of-wrong-theme-prevention-ssr}

Użyj tej samej konfiguracji `PrismProvider` (`modeStorageKey` i `defaultMode`)
w układzie serwerowym oraz w drzewie klienckim i wyrenderuj `PrismThemeScript`
przed widoczną treścią. Wykorzystuje ono `InitColorSchemeScript` z MUI oraz
rzeczywisty selektor providera; nie dodawaj osobnego skryptu startowego witryny,
nasłuchiwacza magazynu ani palety CSS.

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

Obie palety są obecne w statycznym kodzie HTML. Krótki skrypt inicjalizujący
wybiera zapisaną preferencję przed załadowaniem Reacta. Jawna wartość domyślna
`system` generuje również rezerwowe zapytanie medialne CSS dla odbiorców bez
obsługi JavaScript lub dostępu do magazynu przeglądarki. Jawne preferencje
jasnego/ciemnego trybu oraz tryby wymuszone mają pierwszeństwo. Skrypt przyjmuje
`nonce` CSP; gdy jest renderowany poza providerem, przekaż pasujący `attribute`.

W rendererze zbierającym style, takim jak Lumen, Prism dostarcza również regułę
tła o niskim priorytecie dla standardowego selektora klasy lub atrybutu danych.
Przy dosłownym tle palety przeglądarka może wyrenderować zapisany tryb przed
nadejściem zewnętrznego arkusza CSS. Tło wyrażone jako zmienna CSS nadal wymaga
swojej definicji. Zezwól na ten sam `nonce` zarówno w polityce skryptów, jak i stylów.
Własne style witryny mają pierwszeństwo.

Aby zweryfikować pierwsze malowanie, wybierz tryb ciemny w systemie używającym
trybu jasnego, opóźnij ładowanie zewnętrznego CSS i przeładuj stronę. Sprawdź
tło dokumentu przed uruchomieniem pierwszego modułu klienckiego. Powtórz test
z odwróconymi preferencjami oraz z wybraną opcją systemową.

Dla palety aplikacji przekaż `themeOverrides={({ mode }) => ({ palette: ... })}`.
Fabryka wywołuje to wywołanie zwrotne dla **obu** konkretnych trybów, nigdy dla
`system`. Wspólne definicje typografii i komponentów utrzymuj niezależnie od trybu
przekazywanego do tej funkcji zwrotnej. Style komponentów korzystają z `theme.vars`
i `theme.applyStyles()`, dzięki czemu ich początkowy znacznik na serwerze i po
stronie klienta pozostaje stabilny.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Presety {#presets}

Wstępnie dostrojone palety dla popularnych stylistyk. Wybierz jedną po nazwie
za pomocą opcji `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Dostępne presety (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Każdy preset dostarcza sparowane palety jasną i ciemną. Jego tożsamość
wizualna nie zastępuje wybranego trybu. Wybierz preset, a następnie nałóż na
niego `primaryColor`, `borderRadius` oraz `density`.

## Gęstość {#density}

Trzy poziomy gęstości dostosowują odstępy, typografię oraz rozmiary kontrolek:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabele, listy, formularze i okna dialogowe reagują automatycznie. Przydatne
w panelach administracyjnych o dużym zagęszczeniu informacji.

## Miksiny {#mixins}

Funkcje pomocnicze wielokrotnego użytku do stylów (większość to funkcje zwracające
`CSSObject`, które rozkładasz w `sx`):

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
| `scrollbarStyles(theme, { autoHide: true })` | Natywny pasek przewijania zgodny z motywem; ujawniany przy najechaniu lub fokusie dla precyzyjnych wskaźników |
| `hideScrollX` / `hideScrollY` | Kontenery z ukrytym paskiem przewijania (obiekty) |

(Samodzielne funkcje pomocnicze dla pasków przewijania i przycinania tekstu są
również eksportowane imiennie: `customScrollbarMixin`, `hideScrollbarMixin`,
`textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## Nadpisywanie motywu komponentów {#components-theme-overrides}

Przekaż surowe nadpisania komponentów MUI poprzez opcję `overrides`:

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

Przydatne do egzekwowania konwencji w całym projekcie (np. „wszystkie przyciski
mają wariant contained, bez wielkich liter”).

## Eksport zmiennych CSS {#css-variables-export}

Dla komponentów i kodu CSS wokół providera Prism używaj zmiennych generowanych
przez MUI, takich jak `var(--prism-palette-primary-main)`. Podążają one za aktywnym
schematem kolorów oraz skonfigurowanym prefiksem bez potrzeby stosowania kolejnego
generatora motywu.

`generateCssVariables(theme, config)` rzutuje pojedynczą wyliczoną paletę na
osobny słownik zmiennych dla odbiorców niekorzystających z MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Wynikiem jest obiekt, a nie łańcuch znaków arkusza stylów. W przeglądarce to API
instaluje również tę projekcję w dokumencie. Nie dostarcza ono sparowanych schematów
SSR ani nie zastępuje `PrismThemeScript`; nie uruchamiaj go jako drugiego właściciela
trybu obok providera.

## Antywzorce {#anti-patterns}

- **Zakodowane na stałe kolory hex w komponentach.** Używaj
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`, aby tryb
  ciemny oraz przełączanie motywu działały poprawnie.
- **`px` wszędzie.** Używaj jednostek odstępu, a dla typografii
  względnych jednostek `rem`.
- **Wiele `<ThemeProvider>` w drzewie komponentów.** Prowadzi to do
  niejasnego dziedziczenia i zduplikowanych reguł `CssBaseline`.
- **Używanie `styled()` na pojedynczych komponentach dla jednorazowych kolorów.**
  Do jednorazowych stylów wybieraj `sx`, a `styled()` zachowaj dla powtarzalnych wzorców.
- **Konkurujący właściciele trybu.** Wybierz magazyn ustawień, kontrolowany komponent
  nadrzędny albo natywny zapis w witrynie; nie dodawaj osobnych nasłuchiwaczy magazynu ani zapytań medialnych.
- **Selektory rodzeństwa `:not(:first-of-type)` / `:nth-of-type`
  w `styleOverrides`.** MUI v9 porzuciło starszy wzorzec `of-type` na rzecz
  jawnych klas pozycji (`firstButton` / `middleButton` / `lastButton` w
  `ToggleButtonGroup` oraz podobnych znaczników w innych grupowanych
  komponentach). Wersja `of-type` po cichu przestaje działać poprawnie, gdy
  odbiorca doda elementy opakowujące lub fragmenty; pozycja dziecka
  (`:first-child` / `:last-child` / `:nth-child`) stanowi ogólny zamiennik,
  gdy nie ma klasy pozycji.
- **Opakowania `forwardRef` w kodzie komponentów.** React 19 przekazuje
  `ref` automatycznie przez propsy — zadeklaruj `ref?: Ref<HTMLElement>`
  w interfejsie propsów i używaj go bezpośrednio. Bez `forwardRef` i bez
  konieczności ustawiania `displayName`.

## Wspólna identyfikacja wizualna Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Zarówno Omnitron Console, jak i ta witryna dokumentacji współdzielą tokeny palety,
nadpisania motywu MUI oraz wektorowy znak marki poprzez `@omnitron-dev/prism/identity`:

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
| `omnitronTokens` / `omnitronCssVariables(mode)` | Surowe tokeny kolorów, czcionek i zaokrągleń oraz mapa zmiennych CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Dostępny znak SVG obsługujący `state: 'idle' \| 'loading' \| 'success' \| 'error'` (wstrzymujący animacje poza ekranem lub przy `prefers-reduced-motion`) oraz sparowany lockup marki |
| `OmnitronSplash` | Pełnopowierzchniowy ekran ładowania zbudowany wokół `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Surowa geometria ścieżek SVG oraz statyczny kod SVG dla ikon favicon lub powłok SSR |

## Wyselekcjonowane prymitywy UI — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` to lekki punkt wejścia MUI v9 w Prism (116
eksportów) dla odbiorców, którzy chcą korzystać z ostylowanych motywem prymitywów bez dołączania ciężkich
paczek komponentów: eksportuje `PrismThemeProvider`, `useTheme`, `useMediaQuery`,
`PrismIconProvider`, `Scrollbar`, podstawowe powierzchnie i pola wejściowe MUI (`Box`, `Stack`,
`Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, …)
oraz zlokalizowane kontrolki daty i czasu (`PrismDatePicker`, `PrismTimePicker`,
`PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

## Rodziny ikon aplikacji {#application-icon-families}

`PrismIconProvider` z `@omnitron-dev/prism/icons` dostarcza semantyczny zestaw ikon
do układów, edytorów, grafów i slotów MUI, w tym portali (`@omnitron-dev/prism/icons`
eksportuje również `createPrismIcon`, `DuotoneIcon` oraz ponad 45 nazwanych ikon semantycznych, takich jak
`AddIcon`, `SearchIcon` i `PanelCollapseIcon`). Właściwość `icons`
przyjmuje częściowy typ `PrismIconSet`; brakujące sloty zachowują ikonę nadrzędną lub wbudowaną.
Użyj `Record<PrismIconName, PrismIconComponent>`, aby zapewnić pokrycie każdego
slotu na etapie kompilacji, oraz `prismIconNames`, aby je wyliczyć. Dostarczone komponenty przyjmują
`SvgIconProps`, przekazują referencję SVG i zachowują semantykę dostępności MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Aplikacja dostarcza i licencjonuje własne zasoby graficzne. Dostawca nie pobiera
ikon ani nie zastępuje wyrenderowanego drzewa DOM. Pierwszeństwo mają sloty MUI na poziomie
komponentu oraz jawnie przekazane właściwości ikon; zagnieżdżeni dostawcy dziedziczą zestaw zewnętrzny.

## Zobacz także {#see-also}

- [Katalog komponentów](./components.md) — komponenty stylowane za pomocą tych tokenów
- [Układy](./layouts.md) — `<DashboardLayout>` odczytuje gęstość
- [Katalog hooków](./hooks-catalog.md) — `useSettingsStore`, hooki świadome motywu
- [Dokumentacja motywów MUI v9](https://mui.com/material-ui/customization/theming/) — warstwa bazowa
