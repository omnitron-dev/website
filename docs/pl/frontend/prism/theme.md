---
sidebar_position: 7
id: "pl/frontend/prism/theme"
slug: "/pl/docs/frontend/prism/theme"
title: "Motyw"
description: "Paleta, typografia, cienie, tryb ciemny i presety."
locale: "pl"
canonicalId: "frontend/prism/theme"
canonicalSha256: "3c4a18414827e790"
---

# Motyw {#theme}

Motyw Prism to motyw MUI v9 rozszerzony o dodatkowe funkcje (niestandardowe cienie,
tokeny gęstości, presety marki oraz nadpisywanie koloru głównego w czasie działania).
Funkcją fabrykującą jest `createPrismTheme` — tworzy ona kompletny motyw MUI na
podstawie niewielkiego zestawu opcji wysokiego poziomu.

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
> `<PrismProvider>` buduje motyw na podstawie magazynu ustawień.
> Sięgnij po funkcję fabrykującą, gdy motyw ma działać niezależnie
> od Reacta (np. w SSR, narzędziu Storybook lub testach).

## Paleta {#palette}

`createPrismTheme` nie przyjmuje surowego obiektu `palette` z MUI. Zamiast tego
wybierasz `preset` i (opcjonalnie) `primaryColor`, a Prism buduje pełną
paletę — wraz z jasnym i ciemnym schematem kolorów oraz wariantami kanałów.
Wynikowy obiekt `theme.palette` jest standardową paletą MUI:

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
jaśniejsze i ciemniejsze odcienie oraz tekst kontrastowy. W celu głębszego
dostosowania przekaż surowe opcje MUI za pomocą właściwości `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Semantyczne tokeny kolorów {#semantic-colour-tokens}

Unikaj kodów szesnastkowych w kodzie aplikacji — korzystaj z tokenów motywu:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Dzięki temu tryb ciemny działa automatycznie, a zmianę szaty graficznej
można wykonać bez modyfikowania kodu komponentów.

### Czytelne powierzchnie statusów {#readable-status-surfaces}

Standardowe i miękkie alerty, miękkie chipy oraz miękkie etykiety współdzielą
jedną politykę kontrastu. Prism porównuje tony kolorów semantycznych z ich
półprzezroczystym wypełnieniem nałożonym na `background.paper`, wybierając
ton o kontraście co najmniej 4,5:1, gdy jest dostępny. Zachowuje przy tym token
koloru i emituje reguły dla obu schematów, dzięki czemu niestandardowe prefiksy
zmiennych CSS oraz przełączanie trybu jasnego i ciemnego w czasie rzeczywistym
działają bez zmian. Dotyczy to również komponentów MUI `Alert` i `Chip`
używanych bezpośrednio pod `PrismProvider` lub `createPrismTheme`.

Niestandardowe palety mogą stosować zarówno zwykłe role tonalne MUI, jak i
odwróconą ciemną skalę Prism. Gdy żaden z dostarczonych tonów nie jest
czytelny albo kolor może zostać rozstrzygnięty dopiero przez przeglądarkę,
Prism używa `text.primary`. Odwrócone etykiety korzystają z białej powierzchni
motywu i rezerwowego szarego tekstu. Kolory rozstrzygane przez przeglądarkę,
niestandardowe tła elementów nadrzędnych oraz nadpisania `sx` w aplikacji nadal
wymagają sprawdzenia kontrastu w docelowym interfejsie; obliczenia zakładają
nieprzezroczyste `background.paper` pod półprzezroczystym wypełnieniem.

Właściwość `color` alertu nadpisuje jego wygląd, natomiast `severity` nadal
określa znaczenie i ikonę. Na przykład `<Alert severity="warning" color="error">`
używa palety błędu razem z ikoną ostrzeżenia. Aby wyjaśnić stan, stosuj
również tekst, a nie sam kolor.

## Typografia {#typography}

Prism definiuje trzy rodziny czcionek (`typography.fontFamily` w
`@omnitron-dev/prism/theme`) i domyślnie ustawia
`CreatePrismThemeOptions.fontSize` na **`16`** px (ograniczone do zakresu `12–20`):

- **`primary`** (treść główna i interfejs): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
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

Stosuj za pomocą `<Typography>` lub `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Odstępy {#spacing}

`spacing: 8` oznacza `theme.spacing(N) === 8 × N` pikseli. Skrócona składnia
`sx` interpretuje liczby jako jednostki odstępów:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Konwencja: używaj jednostek odstępów (`p: 2`) zamiast wartości w pikselach
(`p: '16px'`) — pozwala to zachować spójny i łatwy do dostrojenia rytm układu.

## Kształt i cienie {#shape--shadows}

Ustaw bazowy promień zaokrąglenia za pomocą opcji `borderRadius` (liczba pikseli) —
`createPrismTheme({ borderRadius: 8 })`. Jest ona dostępna jako `theme.shape.borderRadius`
w wynikowym motywie MUI. Cienie korzystają ze standardowej 25-elementowej krotki
`shadows` MUI generowanej przez `createShadows(primaryColor?, opacityMultiplier?)`
(oraz `darkShadow` dla ciemnych powierzchni; `PrismTheme` **nie** dołącza
obiektu `customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Użyj `<Paper elevation={N}>` lub `sx={{ boxShadow: 2 }}`, aby wybrać krok z
`theme.shadows`. Pakiet `@omnitron-dev/prism/theme` eksportuje również pomocniki
do kolorów i miksiny, w tym `generateColorScale`, `invertColorScale`, `getContrastRatio`,
`getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`,
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`,
`syntaxHighlightStyles` oraz klatki kluczowe animacji (`spinKeyframes`,
`pulseKeyframes`, `shimmerKeyframes`, `fadeInKeyframes`, `slideUpKeyframes`).

## Tryb ciemny {#dark-mode}

Prism kompiluje oba schematy kolorów MUI. Komponent korzysta ze zmiennych CSS
dla kolorów i `theme.applyStyles('dark', styles)` dla reguł specyficznych dla
schematu; nie powinien wybierać renderowanych stylów na podstawie `theme.palette.mode`.

`PrismProvider` obsługuje trzy jawne modele własności:

| Właściciel | Konfiguracja dostawcy | Aktualizacja preferencji |
| --- | --- | --- |
| Ustawienia aplikacji | Brak propów trybu | `usePrismContext().setMode()` lub magazyn ustawień |
| Komponent nadrzędny | `mode` oraz `onModeChange` | Komponent nadrzędny aktualizuje kontrolowany prop |
| Preferencja witryny | `modeStorageKey` i opcjonalne `defaultMode` | `usePrismContext().setMode()`; natywne MUI utrwala ją i synchronizuje |

Nie łącz `mode` z `modeStorageKey`. Kontrolowany wybór nigdy nie zapisuje
globalnego magazynu ustawień Prism. Preferencja przyjmuje wartość `light`, `dark`
lub `system`, natomiast `theme.palette.mode` to rozstrzygnięta paleta.
`toggleMode()` wybiera przeciwną rozstrzygniętą paletę, a `setMode('system')`
przywraca śledzenie ustawienia systemu operacyjnego.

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

`PrismProvider` przyjmuje prop `appearance` dla formularzy, w których użytkownik
chce zobaczyć zmianę koloru, kontrastu, presetu lub rozmiaru czcionki przed
wybraniem **Zapisz**. Wersję roboczą przechowuj w formularzu. Przekazuj wyłącznie
pola podlegające podglądowi, a przy podglądzie trybu jasnego lub ciemnego
przekaż `mode` osobno. **Anuluj** czyści wersję roboczą i przywraca zapisany
wygląd. Odświeżenie strony również odrzuca wersję roboczą.

Aby zapisać zdalną preferencję, poczekaj, aż serwer zaakceptuje wersję roboczą,
a następnie zastosuj potwierdzone wartości za pomocą
`useSettingsStore.getState().updateSettings(values)`. Jeśli zapis się nie
powiedzie, zachowaj wersję roboczą, aby umożliwić ponowienie próby.
[Implementacja dostawcy](https://github.com/omnitron-dev/omni/blob/v0.4.43/packages/prism/src/core/provider-root.tsx)

### Dostawca stałego układu LTR bez paczki RTL (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Aplikacje o układzie od lewej do prawej (LTR), które nie potrzebują przełączania
RTL w czasie działania, mogą importować `PrismProvider`, `PrismThemeScript`,
`PrismThemeScriptContext`, `createPrismSsrThemeScope`, `PrismContext` oraz
`usePrismContext` z `@omnitron-dev/prism/core/ltr` zamiast z
`@omnitron-dev/prism/core`. Punkt wejścia LTR współdzieli tę samą pamięć
podręczną Emotion, palety, style bazowe i lokalizację bez importowania
`stylis-plugin-rtl`:

- `features.rtl` jest wymuszone na `false`, a `theme.direction` pozostaje `'ltr'`.
- `defaultSettings.direction` jest ignorowane, a `setDirection()` staje się
  operacją pustą (no-op), pozostawiając dowolną wcześniej zapisaną preferencję
  RTL w pamięci bez zmian zamiast jej nadpisywania.
- Importuj `@omnitron-dev/prism/core/ltr` spójnie w punktach wejścia serwera i
  klienta; zaimportowanie pełnego punktu wejścia `@omnitron-dev/prism/core` w
  dowolnym miejscu tej samej paczki ponownie dołączy `stylis-plugin-rtl`.

### Zapobieganie błyskowi niewłaściwego motywu (SSR) {#flash-of-wrong-theme-prevention-ssr}

Używaj tej samej konfiguracji `PrismProvider` (`modeStorageKey` oraz
`defaultMode`) w układzie serwera i w drzewie klienta oraz renderuj
`PrismThemeScript` przed widoczną treścią. Komponent ten korzysta z
`InitColorSchemeScript` z MUI oraz rzeczywistego selektora dostawcy; nie dodawaj
osobnego skryptu startowego witryny, nasłuchiwacza magazynu ani palety CSS.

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

Obie palety są obecne w statycznym HTML. Mały skrypt inicjalizujący wybiera
zapisaną preferencję przed załadowaniem Reacta. Jawna wartość domyślna `system`
emituje również rezerwowe zapytanie medialne CSS dla czytelnika bez JavaScriptu
lub dostępu do magazynu. Jawne preferencje trybu jasnego/ciemnego oraz wymuszone
tryby mają pierwszeństwo. Skrypt przyjmuje wartość `nonce` dla CSP; gdy jest
renderowany poza dostawcą, przekaż pasujący atrybut `attribute`.

W rendererze zbierającym style, takim jak Lumen, Prism dostarcza również regułę
tła o niskim priorytecie dla standardowego selektora klasy lub atrybutu danych.
Przy dosłownym kolorze tła palety przeglądarka może wyświetlić zapisany tryb
zanim dotrze zewnętrzny arkusz CSS. Tło wyrażone jako zmienna CSS nadal wymaga
własnej definicji. Zezwól na ten sam `nonce` zarówno w polityce skryptów, jak i
stylów. Własne style witryny mają pierwszeństwo.

Aby zweryfikować pierwsze malowanie, wybierz tryb ciemny w systemie ustawionym
na tryb jasny, opóźnij zewnętrzny CSS i odśwież stronę. Sprawdź tło dokumentu,
zanim uruchomi się pierwszy moduł klienta. Powtórz test dla odwróconych
preferencji oraz z wybraną opcją systemową.

Dla palety aplikacji przekaż `themeOverrides={({ mode }) => ({ palette: ... })}`.
Fabryka uruchamia to wywołanie zwrotne dla **obu** konkretnych trybów, nigdy dla
`system`. Utrzymuj wspólną typografię oraz definicje komponentów niezależnie od
trybu otrzymanego w tym wywołaniu zwrotnym. Style komponentów używają
`theme.vars` i `theme.applyStyles()`, dzięki czemu ich początkowy znacznik po
stronie serwera i klienta pozostaje stabilny.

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
`minimal`. Każdy preset udostępnia sparowane palety jasną i ciemną. Jego
tożsamość wizualna nie zastępuje wybranego trybu. Wybierz preset, a następnie
nałóż na niego `primaryColor`, `borderRadius` oraz `density`.

## Gęstość {#density}

Trzy poziomy gęstości dostosowują odstępy, typografię i rozmiary kontrolek:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabele, listy, formularze i okna dialogowe reagują automatycznie. Przydatne w
bogatych w informacje panelach administracyjnych.

## Miksiny {#mixins}

Wielokrotnego użytku pomocniki stylów (większość to funkcje zwracające obiekt
`CSSObject`, który rozpakowujesz do `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Wbudowane miksiny (klucze w obiekcie `mixins`):

| Miksin | Efekt |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Tekst wypełniony gradientem |
| `bgGradient({ direction, colors, ... })` | Tło z gradientem liniowym |
| `bgBlur({ blur, color })` | Rozmycie tła |
| `borderGradient({ color, borderWidth, borderRadius })` | Obramowanie z gradientem |
| `maxLine({ lines, lineHeight })` | Przycinanie wielowierszowe z wielokropkiem |
| `scrollbarStyles(theme, { autoHide: true })` | Natywny pasek przewijania w stylu motywu; ujawniany po najechaniu lub fokusie na precyzyjnych urządzeniach wskazujących |
| `hideScrollX` / `hideScrollY` | Kontenery z ukrytym paskiem przewijania (obiekty) |

(Samodzielne pomocniki pasków przewijania i wielokropka są również eksportowane
po nazwie: `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

W przypadku kompaktowych kontrolek z ikoną, gdzie okrągły kontur fokusu
klawiaturowego powinien otaczać wewnętrzną ikonę zamiast szerokiego obszaru
interakcji, rozpakuj `iconFocusRingProps(options?: IconFocusRingOptions)` z
`@omnitron-dev/prism/theme` (lub głównego punktu wejścia pakietu) na przycisk
lub link obsługujący fokus i oznacz kwadratowy kontener ikony atrybutem
`data-prism-focus-icon` (lub niestandardowym `iconSelector`):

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
potomną za pomocą `&:has(...)`, dostosowuje się do koloru `Highlight` przy
`forced-colors: active`, tłumi kontur, gdy wskaźnik kliknie kontrolkę mającą
już fokus klawiatury, i łagodnie przechodzi w tryb zastępczy, gdy brakuje
obsługi `:has()` lub selektora ikony.

## Nadpisywanie stylów komponentów w motywie {#components-theme-overrides}

Przekaż surowe nadpisania komponentów MUI za pomocą opcji `overrides`:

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

Przydatne do wymuszania konwencji w całym projekcie (np. „wszystkie przyciski
są wariantu contained i bez wielkich liter”).

## Eksport zmiennych CSS {#css-variables-export}

Dla komponentów oraz CSS wokół dostawcy Prism korzystaj ze zmiennych
emitowanych przez MUI, takich jak `var(--prism-palette-primary-main)`.
Podążają one za aktywnym schematem kolorów i skonfigurowanym prefiksem bez
potrzeby używania kolejnego generatora motywu.

`generateCssVariables(theme, config)` rzutuje pojedynczą rozstrzygniętą paletę
na osobny słownik zmiennych dla odbiorców spoza MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Wynikiem jest obiekt, a nie ciąg tekstowy arkusza stylów. W przeglądarce to API
również instaluje tę projekcję w dokumencie. Nie dostarcza ono sparowanych
schematów SSR ani nie zastępuje `PrismThemeScript`; nie uruchamiaj go jako
drugiego właściciela trybu obok dostawcy.

## Antywzorce {#anti-patterns}

- **Wpisane na stałe kolory w formacie hex w komponentach.** Używaj
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`, aby tryb
  ciemny i przełączanie motywów działały poprawnie.
- **`px` wszędzie.** Używaj jednostek odstępów (spacing); dla typografii
  stosuj względne jednostki `rem`.
- **Wiele instancji `<ThemeProvider>` w drzewie.** Prowadzi to do
  niejasnego dziedziczenia i powielonych reguł `CssBaseline`.
- **`styled()` dla jednorazowych kolorów w pojedynczych komponentach.** Do
  pojedynczych przypadków wybieraj `sx`, a `styled()` zachowaj dla
  powtarzających się wzorców.
- **Konkurujące mechanizmy zarządzania trybem.** Wybierz magazyn ustawień,
  kontrolowany komponent nadrzędny albo natywne utrwalanie stanu w witrynie;
  nie dodawaj osobnych nasłuchiwaczy storage/media dla poszczególnych witryn.
- **Selektory rodzeństwa `:not(:first-of-type)` / `:nth-of-type`
  w `styleOverrides`.** MUI v9 wycofało starszy wzorzec of-type
  na rzecz jawnych klas pozycji
  (`firstButton` / `middleButton` / `lastButton` w
  `ToggleButtonGroup` oraz podobnych klas w innych komponentach
  grupowanych). Forma of-type zaczyna po cichu działać nieprawidłowo, gdy
  odbiorcy dodadzą elementy opakowujące lub fragmenty; gdy brak klasy
  pozycji, uniwersalnym zamiennikiem są selektory pozycji potomka
  (`:first-child` / `:last-child` / `:nth-child`).
- **Opakowania `forwardRef` w kodzie komponentów.** React 19
  automatycznie przekazuje `ref` przez propsy — zadeklaruj
  `ref?: Ref<HTMLElement>` w interfejsie propsów i używaj go
  bezpośrednio. Bez `forwardRef` i bez ręcznego dopisywania
  `displayName`.

## Wspólna tożsamość Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Zarówno Omnitron Console, jak i ta witryna dokumentacji współdzielą swoje tokeny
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
| `omnitronTheme({ mode })` | Funkcja zwrotna `PrismProvider.themeOverrides` zwracająca sparowane nadpisania MUI dla trybu jasnego/ciemnego oraz zmienne CSS `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Surowe tokeny kolorów, fontów i promieni zaokrągleń oraz mapa zmiennych CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Dostępny znak SVG obsługujący `state: 'idle' \| 'loading' \| 'success' \| 'error'` (wstrzymuje animacje poza obszarem widoku lub przy `prefers-reduced-motion`) oraz sparowany lockup marki |
| `OmnitronSplash` | Ekran ładowania obejmujący całą powierzchnię, zbudowany wokół `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Surowa geometria ścieżek SVG oraz statyczny kod SVG na potrzeby faviconów lub szkieletów SSR |

## Wyselekcjonowane prymitywy UI — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` to lekki punkt wejścia MUI v9 w pakiecie Prism (116
eksportów) dla projektów, które chcą korzystać z ostylowanych prymitywów bez
dołączania ciężkich paczek komponentów: eksportuje `PrismThemeProvider`,
`useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar`, podstawowe
powierzchnie i pola wejściowe MUI (`Box`, `Stack`, `Paper`, `Button`,
`IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, …) oraz
zlokalizowane pola daty i czasu (`PrismDatePicker`, `PrismTimePicker`,
`PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

## Rodziny ikon aplikacji {#application-icon-families}

`PrismIconProvider` z pakietu `@omnitron-dev/prism/icons` dostarcza semantyczny
zestaw ikon do układów, edytorów, grafów i slotów MUI, w tym do portali
(`@omnitron-dev/prism/icons` eksportuje także `createPrismIcon`, `DuotoneIcon`
oraz ponad 45 nazwanych ikon semantycznych, takich jak `AddIcon`, `SearchIcon` i
`PanelCollapseIcon`). Jego prop `icons` przyjmuje częściowy `PrismIconSet`;
brakujące sloty zachowują ikonę nadrzędną lub wbudowaną. Użyj
`Record<PrismIconName, PrismIconComponent>`, aby zapewnić na etapie kompilacji
pokrycie wszystkich slotów, oraz `prismIconNames`, aby je wyliczyć. Przekazane
komponenty przyjmują `SvgIconProps`, przekazują dalej ref do elementu SVG i
zachowują semantykę dostępności MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Aplikacja samodzielnie dostarcza i licencjonuje swoje grafiki. Dostawca nie
pobiera ikon ani nie podmienia wyrenderowanego DOM. Sloty MUI na poziomie
komponentu oraz jawnie przekazane propsy ikon mają pierwszeństwo; zagnieżdżeni
dostawcy dziedziczą zestaw zewnętrzny.

## Zobacz też {#see-also}

- [Katalog komponentów](./components.md) — komponenty stylowane za pomocą tych tokenów
- [Układy](./layouts.md) — `<DashboardLayout>` odczytuje gęstość
- [Katalog hooków](./hooks-catalog.md) — `useSettingsStore`, hooki świadome motywu
- [Dokumentacja motywów MUI v9](https://mui.com/material-ui/customization/theming/) — fundament leżący u podstaw rozwiązania
