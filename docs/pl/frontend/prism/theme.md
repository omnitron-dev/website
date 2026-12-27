---
sidebar_position: 7
id: "pl/frontend/prism/theme"
slug: "/pl/docs/frontend/prism/theme"
title: "Motyw"
description: "Paleta, typografia, cienie, tryb ciemny, presety."
locale: "pl"
canonicalId: "frontend/prism/theme"
canonicalSha256: "fe387c90a8acd33d"
---

# Motyw {#theme}

Motyw Prism to motyw MUI v9 rozszerzony o dodatkowe możliwości (niestandardowe cienie,
tokeny gęstości, presety marki, nadpisywanie koloru podstawowego w czasie działania).
Funkcją fabrykującą jest `createPrismTheme` — buduje ona kompletny motyw MUI
na podstawie niewielkiego zestawu wysokopoziomowych opcji.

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
> buduje motyw na podstawie magazynu ustawień. Po funkcję fabrykującą sięgnij,
> gdy potrzebujesz motywu bez udziału Reacta (SSR, Storybook, testy).

## Paleta {#palette}

`createPrismTheme` nie przyjmuje surowego obiektu `palette` z MUI. Zamiast tego
wybierasz `preset` i (opcjonalnie) `primaryColor`, a Prism buduje pełną
paletę — wraz ze schematami kolorów jasnego/ciemnego i wariantami kanałów —
dla Ciebie. Wynikowe `theme.palette` to standardowa paleta MUI:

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
odcienie jasny i ciemny oraz kolor tekstu zapewniający odpowiedni kontrast.
Aby uzyskać głębszą personalizację, przekaż surowe opcje MUI poprzez opcję
`overrides` (`createPrismTheme({ overrides: { palette: { … } } })`).

### Semantyczne tokeny kolorów {#semantic-colour-tokens}

Unikaj kodów szesnastkowych (hex) w kodzie aplikacji — korzystaj z tokenów motywu:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Dzięki temu tryb ciemny działa automatycznie, a zmianę wyglądu można wprowadzić
bez modyfikowania kodu komponentów.

### Czytelne powierzchnie statusów {#readable-status-surfaces}

Standardowe i delikatne (soft) alerty, delikatne chipy oraz delikatne etykiety
współdzielą jedną politykę kontrastu. Prism porównuje semantyczne odcienie kolorów
z ich półprzezroczystym wypełnieniem nałożonym na `background.paper`, wybierając ton
o kontraście co najmniej 4,5:1, gdy jest on dostępny. Zachowuje przy tym token
koloru i emituje reguły dla obu schematów, dzięki czemu niestandardowe prefiksy
zmiennych CSS oraz przełączanie między trybem jasnym a ciemnym na żywo nadal
działają. Dotyczy to również komponentów MUI `Alert` i `Chip` używanych
bezpośrednio w ramach `PrismProvider` lub `createPrismTheme`.

Niestandardowe palety mogą korzystać ze zwykłych ról tonalnych MUI albo z
odwróconej ciemnej skali Prism. Gdy żaden z dostarczonych tonów nie jest
czytelny lub kolor może zostać rozwiązany wyłącznie przez przeglądarkę, Prism
używa `text.primary`. Odwrócone etykiety korzystają z białej powierzchni motywu
i szarego koloru tekstu jako wartości zapasowej. Kolory rozwiązywane przez
przeglądarkę, niestandardowe tła komponentów nadrzędnych oraz nadpisania `sx` w
aplikacji nadal wymagają sprawdzenia kontrastu w docelowym interfejsie;
obliczenie zakłada nieprzezroczyste `background.paper` pod półprzezroczystym
wypełnieniem.

Właściwość `color` alertu nadpisuje jego wygląd; `severity` nadal określa jego
znaczenie oraz ikonę. Na przykład `<Alert severity="warning" color="error">`
używa palety błędów wraz z ikoną ostrzeżenia. Do wyjaśnienia stanu wykorzystuj
również tekst, nie tylko kolor.

## Typografia {#typography}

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

Stosuj za pomocą komponentu `<Typography>` lub właściwości `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Odstępy {#spacing}

`spacing: 8` oznacza, że `theme.spacing(N) === 8 × N` pikseli. Skrót
`sx` interpretuje liczby w jednostkach odstępów:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Konwencja: używaj jednostek odstępów (`p: 2`) zamiast wartości w pikselach
(`p: '16px'`) — pozwala to zachować spójny i łatwy do dostrojenia rytm interfejsu.

## Kształt i cienie {#shape--shadows}

Bazowy promień zaokrąglenia ustawia się za pomocą opcji `borderRadius` (liczba w pikselach) —
`createPrismTheme({ borderRadius: 8 })`. Jest on dostępny jako `theme.shape.borderRadius`
w wynikowym motywie MUI. Cienie są generowane automatycznie:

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

Używaj `<Paper elevation={N}>` dla `shadows`; dla niestandardowych wariantów
stosuj `boxShadow: 'customShadows.z4'` poprzez `sx`.

## Tryb ciemny {#dark-mode}

Prism kompiluje oba schematy kolorów MUI. Komponent używa zmiennych CSS dla
kolorów oraz `theme.applyStyles('dark', styles)` dla reguł zależnych od schematu;
nie powinien dobierać renderowanych stylów na podstawie `theme.palette.mode`.

`PrismProvider` obsługuje trzy jawne modele własności:

| Właściciel | Konfiguracja dostawcy | Aktualizacja preferencji |
| --- | --- | --- |
| Ustawienia aplikacji | Brak właściwości trybu | `usePrismContext().setMode()` lub magazyn ustawień |
| Komponent nadrzędny | `mode` i `onModeChange` | Komponent nadrzędny aktualizuje kontrolowaną właściwość |
| Preferencje witryny | `modeStorageKey` i opcjonalne `defaultMode` | `usePrismContext().setMode()`; natywny mechanizm MUI zapisuje i synchronizuje ją |

Nie łącz `mode` z `modeStorageKey`. Kontrolowany wybór nigdy nie zapisuje wartości
do globalnego magazynu ustawień Prism. Preferencja przyjmuje wartość `light`, `dark`
lub `system`; `theme.palette.mode` to wynikowa paleta. `toggleMode()` wybiera
przeciwną wynikową paletę, natomiast `setMode('system')` przywraca śledzenie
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

`PrismProvider` akceptuje właściwość `appearance` przeznaczoną dla formularzy,
w których użytkownik chce zobaczyć zmianę koloru, kontrastu, presetu lub
rozmiaru czcionki przed kliknięciem **Zapisz**. Szkic przechowuj w formularzu.
Przekazuj wyłącznie pola poddawane podglądowi, a podczas podglądu trybu jasnego
lub ciemnego przekazuj `mode` osobno. Przycisk **Anuluj** czyści szkic i
przywraca zapisany wygląd. Przeładowanie strony również odrzuca szkic.

Aby zapisać zdalną preferencję, poczekaj, aż serwer zaakceptuje szkic, a
następnie zastosuj potwierdzone wartości za pomocą
`useSettingsStore.getState().updateSettings(values)`. Jeśli zapis się nie
powiedzie, zachowaj szkic na potrzeby ponownej próby. [Implementacja dostawcy](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/prism/src/core/provider.tsx)

### Zapobieganie błyskowi niewłaściwego motywu (SSR) {#flash-of-wrong-theme-prevention-ssr}

Użyj tej samej konfiguracji `PrismProvider` (`modeStorageKey` oraz `defaultMode`)
w układzie serwerowym i w drzewie klienckim, a przed widoczną treścią wyrenderuj
`PrismThemeScript`. Wykorzystuje on `InitColorSchemeScript` z MUI oraz rzeczywisty
selektor dostawcy; nie dodawaj osobnego skryptu startowego witryny, nasłuchiwacza
storage ani osobnej palety CSS.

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
`system` emituje również regułę zapasową CSS opartą na zapytaniu medialnym dla
czytelników bez JavaScriptu lub bez dostępu do magazynu przeglądarki. Jawne
preferencje jasnego/ciemnego motywu oraz wymuszone tryby mają pierwszeństwo.
Skrypt akceptuje wartość CSP `nonce`; przy renderowaniu niezależnie od dostawcy
przekaż odpowiadający mu atrybut `attribute`.

W rendererze zbierającym style, takim jak Lumen, Prism dostarcza także regułę
tła o niskim priorytecie dla standardowego selektora klasy lub atrybutu danych.
Przy dosłownej wartości tła palety przeglądarka może narysować zapisany tryb
przed dotarciem zewnętrznego arkusza CSS. Tło wyrażone jako zmienna CSS nadal
wymaga jej definicji. Zezwól na ten sam `nonce` zarówno w polityce dla skryptów,
jak i dla stylów. Własne style witryny mają pierwszeństwo.

Aby zweryfikować pierwsze renderowanie, wybierz tryb ciemny w systemie
korzystającym z trybu jasnego, opóźnij ładowanie zewnętrznego CSS i przeładuj
stronę. Sprawdź tło dokumentu przed uruchomieniem pierwszego modułu klienckiego.
Powtórz test z odwróconymi preferencjami oraz z wybraną opcją systemową.

Dla palety aplikacji przekaż `themeOverrides={({ mode }) => ({ palette: ... })}`.
Funkcja fabrykująca wykonuje to wywołanie zwrotne dla **obu** konkretnych
trybów, nigdy dla `system`. Utrzymuj wspólną typografię oraz definicje
komponentów niezależnie od trybu w tym wywołaniu zwrotnym. Style komponentów
używają `theme.vars` oraz `theme.applyStyles()`, dzięki czemu ich początkowy
znacznik po stronie serwera i klienta pozostaje stabilny.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Presety {#presets}

Wstępnie dostrojone palety dla popularnych estetyk. Wybierz jeden z nich, podając
nazwę w opcji `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Dostępne presety (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Każdy preset dostarcza powiązaną parę palet: jasną i ciemną. Jego
tożsamość wizualna nie zastępuje wybranego trybu. Wybierz preset, a następnie
nałóż na niego `primaryColor`, `borderRadius` oraz `density`.

## Gęstość {#density}

Trzy poziomy gęstości dostosowują odstępy, typografię i rozmiary kontrolek:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabele, listy, formularze i okna dialogowe dostosowują się automatycznie.
Przydatne w bogatych w informacje panelach administracyjnych.

## Mixiny {#mixins}

Pomocnicze funkcje stylów wielokrotnego użytku (większość to funkcje zwracające
obiekt `CSSObject`, który rozpakowujesz w obiekcie `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Wbudowane mixiny (klucze w obiekcie `mixins`):

| Mixin | Efekt |
| ----- | ----- |
| `textGradient(direction, ...colors)` | Gradientowe wypełnienie tekstu |
| `bgGradient({ direction, colors, ... })` | Tło z gradientem liniowym |
| `bgBlur({ blur, color })` | Rozmycie tła (backdrop blur) |
| `borderGradient({ color, borderWidth, borderRadius })` | Gradientowe obramowanie |
| `maxLine({ lines, lineHeight })` | Wielowierszowe przycinanie tekstu z wielokropkiem |
| `scrollbarStyles(theme, { autoHide: true })` | Natywny pasek przewijania w stylu motywu; pokazywany po najechaniu lub fokusie na urządzeniach z precyzyjnym wskaźnikiem |
| `hideScrollX` / `hideScrollY` | Kontenery z ukrytym paskiem przewijania (obiekty) |

(Samodzielne funkcje pomocnicze dla pasków przewijania i wielokropka są również
eksportowane pod własnymi nazwami: `customScrollbarMixin`, `hideScrollbarMixin`,
`textEllipsisMixin`, `multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## Nadpisywanie stylów komponentów w motywie {#components-theme-overrides}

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

Przydatne do wymuszania konwencji w całym projekcie (np. „wszystkie przyciski
są typu contained, bez wielkich liter”).

## Eksport zmiennych CSS {#css-variables-export}

Dla komponentów i stylów CSS otaczających dostawcę Prism używaj zmiennych
emitowanych przez MUI, takich jak `var(--prism-palette-primary-main)`. Podążają
one za aktywnym schematem kolorów i skonfigurowanym prefiksem bez konieczności
używania dodatkowego generatora motywu.

`generateCssVariables(theme, config)` rzutuje pojedynczą wynikową paletę na
osobny słownik zmiennych dla odbiorców niekorzystających z MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Wynikiem jest obiekt, a nie ciąg znaków z arkuszem stylów. W przeglądarce to API
instaluje również tę projekcję w dokumencie. Nie dostarcza ono par schematów SSR
ani nie zastępuje `PrismThemeScript`; nie uruchamiaj go jako dodatkowego
mechanizmu sterującego trybem obok dostawcy.

## Antywzorce {#anti-patterns}

- **Zahardkodowane kolory szesnastkowe w komponentach.** Używaj
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`, aby tryb ciemny i
  przełączanie motywów działały poprawnie.
- **Jednostki `px` wszędzie.** Używaj jednostek odstępów; dla typografii
  stosuj względne jednostki `rem`.
- **Wiele instancji `<ThemeProvider>` w drzewie.** Prowadzi to do niejasnego
  dziedziczenia i duplikowania hostów snackbarów.
- **Osobne `styled()` na każdy komponent dla jednorazowych kolorów.** Dla
  jednorazowych stylów preferuj `sx`; po `styled()` sięgaj przy powtarzalnych
  wzorcach.
- **Konkurujące ze sobą mechanizmy sterowania trybem.** Wybierz magazyn
  ustawień, kontrolowany komponent nadrzędny albo natywną persystencję po
  stronie witryny; nie dodawaj osobnych nasłuchiwaczy storage ani zapytań
  medialnych dla pojedynczej witryny.
- **Selektory rodzeństwa `:not(:first-of-type)` / `:nth-of-type` w `styleOverrides`.**
  MUI v9 porzuciło starszy wzorzec of-type na rzecz jawnych klas pozycji
  (`firstButton` / `middleButton` / `lastButton` w `ToggleButtonGroup` oraz
  analogicznych klas w innych grupowanych komponentach). Forma of-type po
  cichu zawodzi, gdy odbiorcy dodadzą elementy opakowujące lub fragmenty;
  ogólnym zamiennikiem w przypadku braku klasy pozycji są selektory pozycji
  dziecka (`:first-child` / `:last-child` / `:nth-child`).
- **Opakowania `forwardRef` w kodzie komponentów.** React 19 automatycznie
  przekazuje `ref` przez właściwości — zadeklaruj `ref?: Ref<HTMLElement>` w
  interfejsie właściwości i używaj go bezpośrednio. Bez `forwardRef` i bez
  dodatkowego ustawiania `displayName`.

## Wspólna tożsamość Omnitron — `@omnitron-dev/prism/identity` {#omnitron-identity}

Zarówno Omnitron Console, jak i ta witryna dokumentacji współdzielą tokeny
palety, nadpisania motywu MUI oraz wektorowy znak marki poprzez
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
| `omnitronTheme({ mode })` | Wywołanie zwrotne dla `PrismProvider.themeOverrides`, zwracające parę nadpisań MUI (jasne/ciemne) oraz zmienne CSS `--omni-*` |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Surowe tokeny kolorów, czcionek i promieni zaokrągleń oraz mapa zmiennych CSS (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Dostępny znak SVG obsługujący `state: 'idle' \| 'loading' \| 'success' \| 'error'` (z wstrzymywaniem animacji poza ekranem lub przy `prefers-reduced-motion`) oraz powiązany zestaw znaku i nazwy marki (lockup) |
| `OmnitronSplash` | Pełnopowierzchniowy ekran ładowania zbudowany wokół `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Surowa geometria ścieżek SVG oraz statyczny znacznik SVG dla faviconów lub powłok SSR |

## Rodziny ikon aplikacji {#application-icon-families}

`PrismIconProvider` z `@omnitron-dev/prism/icons` dostarcza semantyczny zestaw ikon
układom, edytorom, grafom i slotom MUI, w tym portalom. Jego właściwość `icons`
przyjmuje częściowy `PrismIconSet`; brakujące sloty zachowują ikonę nadrzędną lub
wbudowaną. Użyj `Record<PrismIconName, PrismIconComponent>`, aby zapewnić pokrycie
każdego slotu na etapie kompilacji, oraz `prismIconNames` do ich wyliczenia.
Dostarczone komponenty przyjmują `SvgIconProps`, przekazują referencję SVG i zachowują
semantykę dostępności MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Aplikacja dostarcza i licencjonuje własne grafiki. Provider nie pobiera ikon ani
nie zastępuje wyrenderowanego DOM. Sloty MUI na poziomie komponentu oraz jawne
właściwości ikon mają pierwszeństwo; zagnieżdżone providery dziedziczą zestaw
zewnętrzny.

## Zobacz również {#see-also}

- [Katalog komponentów](./components.md) — komponenty stylowane za pomocą tych tokenów
- [Układy](./layouts.md) — `<DashboardLayout>` odczytuje gęstość
- [Katalog hooków](./hooks-catalog.md) — `useSettingsStore`, hooki uwzględniające motyw
- [Dokumentacja motywów MUI v9](https://mui.com/material-ui/customization/theming/) — warstwa bazowa
