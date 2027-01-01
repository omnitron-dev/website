---
sidebar_position: 7
id: "pl/frontend/prism/theme"
slug: "/pl/docs/frontend/prism/theme"
title: "Motyw"
description: "Paleta, typografia, cienie, tryb ciemny, presety."
locale: "pl"
canonicalId: "frontend/prism/theme"
canonicalSha256: "26e2118fa2f44d9c"
---

# Motyw {#theme}

Motyw Prism to motyw MUI v9 wzbogacony o rozszerzenia (niestandardowe cienie,
tokeny gęstości, presety marki oraz nadpisywanie koloru głównego w czasie działania).
Jego fabryką jest `createPrismTheme` — buduje ona kompletny motyw MUI na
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
> `<PrismProvider>` automatycznie buduje motyw na podstawie magazynu ustawień.
> Sięgnij po tę fabrykę wtedy, gdy obiekt motywu jest tworzony niezależnie od
> biblioteki React (w trybie SSR, w Storybooku lub w testach). Aby uniknąć
> dołączania do paczki wszystkich katalogów `@mui/material/locale`, przekaż
> konkretny obiekt `Localization` z MUI przez `<PrismProvider muiLocale={enUS}>`
> (obsługiwane zarówno w `@omnitron-dev/prism/core`, jak i `/core/ltr`, domyślnie
> `enUS`) albo wywołaj `createPrismThemeWithLocale(locale, options)` z
> `@omnitron-dev/prism/theme` (wariant oparty na ciągu znaków
> `createPrismTheme({ locale })` zachowuje pełny rejestr lokalizacji).

## Paleta {#palette}

`createPrismTheme` nie przyjmuje surowego obiektu `palette` z MUI. Zamiast tego
wybierasz `preset` oraz (opcjonalnie) `primaryColor`, a Prism buduje za Ciebie
pełną paletę — wraz ze schematami jasnym i ciemnym oraz wariantami kanałowymi.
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

Aby ustawić kolor marki, przekaż `primaryColor: '#7c4dff'` — Prism wyznaczy
odcienie jasne i ciemne oraz kolor tekstu zapewniający kontrast. Aby uzyskać
głębsze dostosowanie, przekaż surowe opcje MUI przez właściwość `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Semantyczne tokeny kolorów {#semantic-colour-tokens}

Unikaj kodów szesnastkowych w kodzie aplikacji — korzystaj z tokenów motywu:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Dzięki temu tryb ciemny działa automatycznie, a zmianę szaty graficznej można
przeprowadzić bez modyfikowania kodu komponentów.

### Czytelne powierzchnie statusów {#readable-status-surfaces}

Standardowe i łagodne alerty, łagodne chipy oraz łagodne etykiety stosują
wspólną politykę kontrastu. Prism porównuje semantyczne tony kolorów z ich
półprzezroczystym wypełnieniem nałożonym na `background.paper`, wybierając ton
o kontraście co najmniej 4,5:1, gdy jest on dostępny. Zachowuje przy tym token
koloru i emituje reguły dla obu schematów, dzięki czemu niestandardowe prefiksy
zmiennych CSS oraz przełączanie między trybem jasnym i ciemnym na żywo nadal
działają. Obejmuje to również komponenty `Alert` i `Chip` z MUI używane
bezpośrednio w ramach `PrismProvider` lub `createPrismTheme`.

Niestandardowe palety mogą używać zwykłych ról tonalnych MUI lub odwróconej
ciemnej skali Prism. Gdy żaden z dostarczonych tonów nie jest czytelny albo
kolor może zostać rozwiązany dopiero przez przeglądarkę, Prism używa
`text.primary`. Odwrócone etykiety korzystają z białej powierzchni motywu oraz
zapasowego szarego koloru tekstu. Kolory rozwiązywane przez przeglądarkę,
niestandardowe tła elementów nadrzędnych oraz nadpisania `sx` w aplikacji nadal
wymagają weryfikacji kontrastu w gotowym interfejsie; obliczenia zakładają
nieprzezroczyste `background.paper` pod półprzezroczystym wypełnieniem.

Właściwość `color` alertu nadpisuje jego wygląd; `severity` nadal określa
jego znaczenie oraz ikonę. Na przykład `<Alert severity="warning" color="error">`
używa palety błędu z ikoną ostrzeżenia. Do wyjaśnienia stanu wykorzystuj
zarówno tekst, jak i kolor.

## Typografia {#typography}

Prism definiuje trzy rodziny czcionek (`typography.fontFamily` w
`@omnitron-dev/prism/theme`) i domyślnie ustawia `CreatePrismThemeOptions.fontSize`
na **`16`** px (wartość ograniczana do zakresu `12–20`):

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

Zastosuj przez `<Typography>` lub `sx`:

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
(`p: '16px'`) — pozwala to zachować spójny i łatwo regulowany rytm.

## Kształt i cienie {#shape--shadows}

Bazowy promień zaokrąglenia ustawia się opcją `borderRadius` (liczba pikseli) —
`createPrismTheme({ borderRadius: 8 })`. Trafia on do `theme.shape.borderRadius`
w wynikowym motywie MUI. Cienie korzystają ze standardowej 25-stopniowej krotki
`shadows` z MUI, generowanej przez `createShadows(primaryColor?, opacityMultiplier?)`
(oraz `darkShadow` dla ciemnych powierzchni; `PrismTheme` **nie** dołącza
obiektu `customShadows`):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Użyj `<Paper elevation={N}>` lub `sx={{ boxShadow: 2 }}`, aby wybrać poziom z
`theme.shadows`. Moduł `@omnitron-dev/prism/theme` eksportuje również funkcje
pomocnicze dla kolorów i miksinów, w tym `generateColorScale`, `invertColorScale`,
`getContrastRatio`, `getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`,
`cssVarRgba`, `PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`,
`syntaxHighlightStyles` oraz klatki kluczowe animacji (`spinKeyframes`,
`pulseKeyframes`, `shimmerKeyframes`, `fadeInKeyframes`, `slideUpKeyframes`).

## Tryb ciemny {#dark-mode}

Prism kompiluje oba schematy kolorów MUI. Komponent używa zmiennych CSS dla
kolorów oraz `theme.applyStyles('dark', styles)` dla reguł właściwych dla
danego schematu; nie powinien wybierać renderowanych stylów za pomocą
`theme.palette.mode`.

`PrismProvider` obsługuje trzy jawne modele własności:

| Właściciel | Konfiguracja dostawcy | Aktualizacja preferencji |
| --- | --- | --- |
| Ustawienia aplikacji | Brak właściwości trybu | `usePrismContext().setMode()` lub magazyn ustawień |
| Komponent nadrzędny | `mode` oraz `onModeChange` | Komponent nadrzędny aktualizuje kontrolowaną właściwość |
| Preferencja witryny | `modeStorageKey` oraz opcjonalne `defaultMode` | `usePrismContext().setMode()`; natywne MUI zapisuje ją i synchronizuje |

Nie łącz `mode` z `modeStorageKey`. Wybór kontrolowany nigdy nie zapisuje
globalnego magazynu ustawień Prism. Preferencja ma wartość `light`, `dark` lub
`system`, natomiast `theme.palette.mode` to wyliczona paleta. `toggleMode()`
wybiera przeciwną wyliczoną paletę, a `setMode('system')` przywraca śledzenie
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

`PrismProvider` przyjmuje właściwość `appearance` na potrzeby formularzy,
w których użytkownik chce zobaczyć zmianę koloru, kontrastu, presetu lub
rozmiaru czcionki przed wybraniem **Save**. Wersję roboczą przechowuj w
formularzu. Przekazuj wyłącznie pola objęte podglądem, a przy podglądzie
trybu jasnego lub ciemnego przekazuj `mode` osobno. **Cancel** czyści wersję
roboczą i przywraca zapisany wygląd. Przeładowanie strony również odrzuca
wersję roboczą.

Aby zapisać preferencję zdalną, poczekaj aż serwer zaakceptuje wersję roboczą,
a następnie zastosuj potwierdzone wartości za pomocą
`useSettingsStore.getState().updateSettings(values)`. Jeśli zapis się nie
powiedzie, zachowaj wersję roboczą na potrzeby ponownej próby. [Implementacja dostawcy](https://github.com/omnitron-dev/omni/blob/v0.4.45/packages/prism/src/core/provider-root.tsx)

### Dostawca Fixed-LTR bez paczki RTL (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Aplikacje pisane od lewej do prawej, które nie potrzebują przełączania RTL
w czasie działania, mogą importować `PrismProvider`, `PrismThemeScript`,
`PrismThemeScriptContext`, `createPrismSsrThemeScope`, `PrismContext` oraz
`usePrismContext` z `@omnitron-dev/prism/core/ltr` zamiast z
`@omnitron-dev/prism/core`. Punkt wejścia LTR współdzieli tę samą pamięć
podręczną Emotion, palety, style bazowe i lokalizację bez importowania
`stylis-plugin-rtl`:

- `features.rtl` jest wymuszane na `false`, a `theme.direction` pozostaje `'ltr'`.
- `defaultSettings.direction` jest ignorowane, a `setDirection()` staje się
  operacją pustą (no-op), pozostawiając wcześniej zapisaną w pamięci
  preferencję RTL bez zmian zamiast jej nadpisywania.
- Importuj `@omnitron-dev/prism/core/ltr` spójnie po stronie serwera i klienta;
  zaimportowanie pełnego punktu wejścia `@omnitron-dev/prism/core` gdziekolwiek
  w tej samej paczce ponownie dołącza `stylis-plugin-rtl`.

### Zapobieganie mignięciu niewłaściwego motywu (SSR) {#flash-of-wrong-theme-prevention-ssr}

Użyj tej samej konfiguracji `PrismProvider` (`modeStorageKey` oraz `defaultMode`)
w układzie serwerowym i w drzewie klienckim, a `PrismThemeScript` wyrenderuj
przed widoczną treścią. Korzysta on z `InitColorSchemeScript` z MUI oraz z
rzeczywistego selektora dostawcy; nie dodawaj osobnego skryptu startowego
witryny, nasłuchiwania storage ani palety CSS.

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
wybiera zapisaną preferencję przed załadowaniem Reacta. Jawna wartość domyślna
`system` emituje także awaryjną regułę media CSS dla odbiorców bez obsługi
JavaScriptu lub dostępu do magazynu danych. Jawne preferencje jasne/ciemne oraz
tryby wymuszone mają pierwszeństwo. Skrypt przyjmuje parametr CSP `nonce`; gdy
jest renderowany bez dostawcy nadrzędnego, przekaż pasujący parametr `attribute`.

W rendererze zbierającym, takim jak Lumen, Prism dostarcza również regułę
tła (canvas) o niskim priorytecie dla standardowego selektora klasy lub atrybutu
danych. Dzięki dosłownemu tłu palety przeglądarka może narysować zapisany tryb
zanim dotrze zewnętrzny plik CSS. Tło wyrażone jako zmienna CSS nadal wymaga
swojej definicji. Zezwól na ten sam nonce zarówno w polityce skryptów, jak i
stylów. Własne style witryny mają pierwszeństwo.

Aby zweryfikować pierwsze renderowanie, wybierz tryb ciemny (Dark) w systemie
korzystającym z trybu jasnego (Light), opóźnij ładowanie zewnętrznego CSS i
odśwież stronę. Sprawdź tło dokumentu przed uruchomieniem pierwszego modułu
klienckiego. Powtórz test z odwróconymi preferencjami oraz z wybranym trybem System.

W przypadku palety aplikacji przekaż `themeOverrides={({ mode }) => ({ palette: ... })}`.
Fabryka wywołuje tę funkcję zwrotną dla **obu** konkretnych trybów, nigdy dla
`system`. Wspólne definicje typografii i komponentów utrzymuj niezależnie od
trybu przekazanego do tego wywołania zwrotnego. Style komponentów korzystają z
`theme.vars` oraz `theme.applyStyles()`, dzięki czemu ich początkowy znacznik
po stronie serwera i klienta pozostaje stabilny.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Presety {#presets}

Wstępnie dostrojone palety dla typowych estetyk. Wybierz jedną po nazwie za
pomocą opcji `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Dostępne presety (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Każdy preset udostępnia sparowane palety jasną i ciemną. Jego
tożsamość wizualna nie zastępuje wybranego trybu. Wybierz preset, a następnie
nałóż na niego `primaryColor`, `borderRadius` i `density`.

## Gęstość {#density}

Trzy poziomy gęstości dostosowują odstępy, typografię oraz rozmiary kontrolek:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabele, listy, formularze i okna dialogowe reagują automatycznie. Przydatne
w panelach administracyjnych o dużym zagęszczeniu informacji.

## Miksiny {#mixins}

Wielokrotnego użytku funkcje pomocnicze stylów (większość to funkcje zwracające
`CSSObject`, który można rozwinąć w `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Wbudowane miksiny (klucze obiektu `mixins`):

| Miksin | Efekt |
| ------ | ----- |
| `textGradient(direction, ...colors)` | Gradientowe wypełnienie tekstu |
| `bgGradient({ direction, colors, ... })` | Tło z gradientem liniowym |
| `bgBlur({ blur, color })` | Rozmycie tła pod elementem |
| `borderGradient({ color, borderWidth, borderRadius })` | Obramowanie gradientowe |
| `maxLine({ lines, lineHeight })` | Wielowierszowe przycinanie z wielokropkiem |
| `scrollbarStyles(theme, { autoHide: true })` | Natywny pasek przewijania dopasowany do motywu; odkrywanie po najechaniu lub fokusie dla precyzyjnych wskaźników |
| `hideScrollX` / `hideScrollY` | Kontenery z ukrytym paskiem przewijania (obiekty) |

(Samodzielne funkcje pomocnicze pasków przewijania i wielokropka są również
eksportowane z nazwy: `customScrollbarMixin`, `hideScrollbarMixin`,
`textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

W przypadku kompaktowych kontrolek z ikonami, w których okrągły obrys fokusu
klawiatury powinien otaczać wewnętrzną ikonę zamiast szerokiego obszaru
kliknięcia, rozwiń `iconFocusRingProps(options?: IconFocusRingOptions)` z
`@omnitron-dev/prism/theme` (lub z głównego eksportu pakietu) na przycisku lub
odnośniku przyjmującym fokus i oznacz kwadratowy kontener ikony atrybutem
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
Przenosi okrągły obrys `:focus-visible` / `.Mui-focusVisible` na pasującą ikonę
potomną za pomocą `&:has(...)`, dostosowuje się do koloru `Highlight` w trybie
`forced-colors: active`, ukrywa obrys, gdy wskaźnik kliknie kontrolkę mającą
już fokus klawiatury, i łagodnie degraduje swoje działanie, gdy brakuje obsługi
`:has()` lub selektora ikony.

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
przyciski są typu `contained`, bez wielkich liter”).

## Eksport zmiennych CSS {#css-variables-export}

Dla komponentów i arkuszy CSS wokół providera Prism używaj zmiennych emitowanych przez MUI, takich jak `var(--prism-palette-primary-main)`. Podążają one za aktywnym schematem kolorów i skonfigurowanym prefiksem bez potrzeby stosowania kolejnego generatora motywu.

`generateCssVariables(theme, config)` rzutuje pojedynczą rozwiązaną paletę na osobny słownik zmiennych dla odbiorców spoza MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Wynikiem jest obiekt, a nie ciąg arkusza stylów. W przeglądarce to API instaluje również projekcję w dokumencie. Nie dostarcza ono sparowanych schematów SSR ani nie zastępuje `PrismThemeScript`; nie uruchamiaj go jako drugiego właściciela trybu obok providera.

## Antywzorce {#anti-patterns}

- **Kolory szesnastkowe wpisane na sztywno w komponentach.** Używaj
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`, aby tryb ciemny
  oraz przełączanie motywów działały poprawnie.
- **`px` wszędzie.** Używaj jednostek odstępów (spacing units); względnych `rem` dla
  typografii.
- **Wiele `<ThemeProvider>` w drzewie.** Powoduje to niejasne
  dziedziczenie oraz duplikowanie reguł `CssBaseline`.
- **Osobne `styled()` dla każdego komponentu dla jednorazowych kolorów.** Preferuj `sx`
  dla jednorazowych stylów, a `styled()` dla powtarzających się wzorców.
- **Konkurujący właściciele trybu.** Wybierz magazyn ustawień, kontrolowany komponent nadrzędny
  lub natywną trwałość witryny; nie dodawaj własnych nasłuchiwaczy storage/media dla poszczególnych stron.
- **Selektory rodzeństwa `:not(:first-of-type)` / `:nth-of-type`
  w `styleOverrides`.** MUI v9 porzuciło starszy wzorzec of-type
  na rzecz jawnych klas pozycji
  (`firstButton` / `middleButton` / `lastButton` w
  `ToggleButtonGroup`, podobne znaczniki w innych zgrupowanych
  komponentach). Forma of-type po cichu przestaje działać poprawnie, gdy
  odbiorcy dodadzą elementy opakowujące lub fragmenty; pozycja dziecka
  (`:first-child` / `:last-child` / `:nth-child`) jest
  ogólnym zamiennikiem tam, gdzie nie istnieje klasa pozycji.
- **Opakowania `forwardRef` w kodzie komponentów.** React 19
  automatycznie przekazuje `ref` przez propsy — zadeklaruj
  `ref?: Ref<HTMLElement>` w interfejsie propsów i używaj
  go bezpośrednio. Bez `forwardRef` i bez późniejszego ustawiania `displayName`.

## Współdzielona tożsamość Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Zarówno Omnitron Console, jak i ta witryna dokumentacji współdzielą swoje tokeny palety,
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
| `omnitronTheme({ mode })` | Funkcja zwrotna `PrismProvider.themeOverrides` zwracająca sparowane nadpisania MUI dla trybu jasnego/ciemnego oraz zmienne CSS `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Surowe tokeny kolorów, fontów i zaokrągleń oraz mapa zmiennych CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Dostępny znak SVG obsługujący `state: 'idle' \| 'loading' \| 'success' \| 'error'` (wstrzymujący animacje poza ekranem lub przy `prefers-reduced-motion`) oraz sparowany układ marki |
| `OmnitronSplash` | Pełnopowierzchniowy ekran ładowania zbudowany wokół `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Surowa geometria ścieżki SVG oraz statyczny kod SVG dla favikon lub powłok SSR |

## Wyselekcjonowane prymitywy UI — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` to lekki punkt wejścia MUI v9 w Prism (118
eksportów) dla odbiorców, którzy chcą ostylowanych prymitywów bez wciągania ciężkich
pakietów komponentów: eksportuje `PrismThemeProvider`, `useTheme`, `useMediaQuery`,
`PrismIconProvider`, `selectPrismIcons`, `multilineChipSx` (opcjonalny pomocnik zawijania
dla długich etykiet chipów bez spacji, zachowujący niekurczliwe kontrolki ikony/awatara/usuwania
oraz `minHeight` świadome gęstości; utrzymuj `minWidth: 0` na elemencie nadrzędnym),
`Scrollbar`, podstawowe powierzchnie/pola wejściowe MUI (`Box`, `Stack`,
`Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, …)
oraz zlokalizowane pola wyboru daty/czasu (`PrismDatePicker`, `PrismTimePicker`,
`PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

## Rodziny ikon aplikacji {#application-icon-families}

`PrismIconProvider` z `@omnitron-dev/prism/icons` dostarcza semantyczny zestaw ikon
do układów, edytorów, grafów oraz slotów MUI, w tym portali (`@omnitron-dev/prism/icons`
eksportuje również `createPrismIcon`, `DuotoneIcon`, `selectPrismIcons`,
`ThemeModeIcon`, `ThemePickerIcon` [slot `themePicker` dla przycisków otwierających
menu wyglądu, odrębny od opcji trybu], `CameraIcon` [slot `camera`] oraz ponad 45
nazwanych ikon semantycznych, takich jak `AddIcon`, `SearchIcon` i `PanelCollapseIcon`).
Jego prop `icons` przyjmuje częściowy obiekt `PrismIconSet` i rozwiązuje nadpisania leniwie
dla każdego renderowanego slotu (walidując komponent Reacta oraz opakowania `forwardRef`, `memo` i `lazy`
bez wywoływania loaderów podczas SSR); brakujące sloty zachowują ikonę nadrzędną
lub wbudowaną. Użyj `selectPrismIcons(profile, names)`, aby wybrać zwalidowany
podzbiór slotów ikon do selektywnego bundlowania na stronę (rzuca `TypeError` przy
nieznanych slotach lub nieprawidłowych komponentach), `Record<PrismIconName, PrismIconComponent>`
do weryfikacji pokrycia wszystkich slotów w czasie kompilacji oraz `prismIconNames` do ich wyliczenia.
Dostarczone komponenty przyjmują `SvgIconProps`, przekazują dalej ref do SVG i zachowują semantykę
dostępności MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Aplikacja dostarcza i licencjonuje własne grafiki. Provider nie pobiera
ikon ani nie podmienia wyrenderowanego DOM. Sloty MUI na poziomie komponentu i jawne propsy ikon
mają pierwszeństwo; zagnieżdżone providery dziedziczą zestaw zewnętrzny.

## Zobacz także {#see-also}

- [Katalog komponentów](./components.md) — komponenty ostylowane tymi tokenami
- [Układy](./layouts.md) — `<DashboardLayout>` odczytuje gęstość
- [Katalog hooków](./hooks-catalog.md) — `useSettingsStore`, hooki świadome motywu
- [Dokumentacja stylowania MUI v9](https://mui.com/material-ui/customization/theming/) — warstwa bazowa
