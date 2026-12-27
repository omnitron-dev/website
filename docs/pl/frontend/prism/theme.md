---
sidebar_position: 7
id: "pl/frontend/prism/theme"
slug: "/pl/docs/frontend/prism/theme"
title: "Motyw"
description: "Paleta, typografia, cienie, tryb ciemny, presety."
locale: "pl"
canonicalId: "frontend/prism/theme"
canonicalSha256: "0b0d9e12ae050b04"
---

# Motyw {#theme}

Motyw Prism to motyw MUI v9 wraz z rozszerzeniami (niestandardowe cienie,
tokeny gęstości, presety marki, nadpisywanie koloru podstawowego w czasie działania).
Funkcją fabryczną jest `createPrismTheme` — buduje ona kompletny motyw MUI
na podstawie niewielkiego zestawu opcji wysokiego poziomu.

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
> Użyj tej fabryki wtedy, gdy obiekt motywu musi powstać poza środowiskiem React
> (na potrzeby SSR, narzędzia Storybook lub testów).

## Paleta {#palette}

Funkcja `createPrismTheme` nie przyjmuje surowego obiektu `palette` z MUI.
Zamiast tego wybierasz `preset` oraz (opcjonalnie) `primaryColor`, a Prism
buduje za Ciebie pełną paletę — łącznie ze schematami kolorów jasnym i ciemnym
oraz wariantami kanałowymi. Wynikowe `theme.palette` to standardowa paleta MUI:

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
odcienie jasne/ciemne oraz kolor tekstu kontrastowego. Aby uzyskać głębszą
personalizację, przekaż surowe opcje MUI za pomocą opcji `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Semantyczne tokeny kolorów {#semantic-colour-tokens}

Unikaj kodów szesnastkowych w kodzie aplikacji — używaj tokenów motywu:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Dzięki temu tryb ciemny działa automatycznie i możesz zmienić wygląd
bez dotykania kodu komponentów.

### Czytelne powierzchnie statusów {#readable-status-surfaces}

Standardowe i miękkie alerty, miękkie chipy oraz miękkie etykiety współdzielą jedną
politykę kontrastu. Prism porównuje semantyczne tony kolorów z ich półprzezroczystym
wypełnieniem nałożonym na `background.paper`, wybierając ton o kontraście co najmniej
4.5:1, gdy jest dostępny. Zachowuje przy tym token koloru i emituje reguły dla obu
schematów, dzięki czemu niestandardowe prefiksy zmiennych CSS oraz przełączanie trybu
jasnego/ciemnego na żywo nadal działają. Obejmuje to również komponenty MUI `Alert`
i `Chip` używane bezpośrednio pod `PrismProvider` lub `createPrismTheme`.

Niestandardowe palety mogą wykorzystywać zwykłe role tonalne MUI albo
odwróconą ciemną skalę Prism. Gdy żaden z dostarczonych tonów nie jest czytelny
lub kolor może zostać rozwiązany dopiero przez przeglądarkę, Prism używa
`text.primary`. Odwrócone etykiety korzystają z białej powierzchni motywu oraz
zapasowego szarego tekstu. Kolory rozwiązywane przez przeglądarkę, niestandardowe
tła nadrzędne oraz nadpisania `sx` w aplikacji nadal wymagają sprawdzenia kontrastu
w docelowym interfejsie; obliczenia zakładają nieprzezroczyste `background.paper`
pod półprzezroczystym wypełnieniem.

Właściwość `color` alertu nadpisuje jego wygląd; `severity` nadal określa
jego znaczenie i ikonę. Na przykład `<Alert severity="warning" color="error">`
używa palety błędów z ikoną ostrzeżenia. Oprócz koloru używaj również tekstu,
aby wyjaśnić stan.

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

Stosuj przez `<Typography>` lub `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Odstępy {#spacing}

`spacing: 8` oznacza, że `theme.spacing(N) === 8 × N` pikseli. Skrót
`sx` interpretuje liczby w jednostkach odstępu:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Konwencja: używaj jednostek odstępu (`p: 2`), a nie wartości w pikselach
(`p: '16px'`) — pozwala to zachować spójny i łatwy do dostrojenia rytm układu.

## Kształt i cienie {#shape--shadows}

Ustaw bazowy promień zaokrąglenia za pomocą opcji `borderRadius` (liczba w px) —
`createPrismTheme({ borderRadius: 8 })`. Jest ona dostępna jako
`theme.shape.borderRadius` w wynikowym motywie MUI. Cienie są generowane automatycznie:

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

Użyj `<Paper elevation={N}>` dla `shadows`; dla wariantów niestandardowych użyj
`boxShadow: 'customShadows.z4'` poprzez `sx`.

## Tryb ciemny {#dark-mode}

Prism kompiluje oba schematy kolorów MUI. Komponent używa zmiennych CSS dla
kolorów oraz `theme.applyStyles('dark', styles)` dla reguł specyficznych dla
schematu; nie powinien wybierać renderowanych stylów na podstawie `theme.palette.mode`.

`PrismProvider` obsługuje trzy jawne modele zarządzania stanem trybu:

| Właściciel | Konfiguracja providera | Aktualizacja preferencji |
| --- | --- | --- |
| Ustawienia aplikacji | Brak propsów trybu | `usePrismContext().setMode()` lub magazyn ustawień |
| Komponent nadrzędny | `mode` oraz `onModeChange` | Komponent nadrzędny aktualizuje kontrolowany prop |
| Preferencja witryny | `modeStorageKey` oraz opcjonalnie `defaultMode` | `usePrismContext().setMode()`; natywne MUI zapisuje i synchronizuje wartość |

Nie łącz `mode` z `modeStorageKey`. Kontrolowany wybór nigdy nie zapisuje danych
w globalnym magazynie ustawień Prism. Preferencja przyjmuje wartość `light`, `dark`
lub `system`; `theme.palette.mode` to wynikowa paleta.
`toggleMode()` wybiera przeciwną wynikową paletę, natomiast `setMode('system')`
przywraca śledzenie ustawień systemu operacyjnego.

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

Prism 0.4.13 dodaje prop `appearance` do `PrismProvider`. Użyj go w formularzu,
w którym użytkownik chce zobaczyć zmianę koloru, kontrastu, presetu lub rozmiaru
czcionki przed kliknięciem **Save**. Przechowuj wersję roboczą w formularzu.
Przekazuj wyłącznie pola objęte podglądem, a `mode` przekazuj osobno podczas
podglądu trybu jasnego lub ciemnego. **Cancel** czyści wersję roboczą i przywraca
zapisany wygląd. Przeładowanie strony również odrzuca wersję roboczą.

Aby zapisać preferencję zdalnie, poczekaj, aż serwer zaakceptuje wersję roboczą,
a następnie zastosuj zatwierdzone wartości za pomocą
`useSettingsStore.getState().updateSettings(values)`. Jeśli zapis się nie powiedzie,
zachowaj wersję roboczą dostępną do ponownej próby. Zarówno kontrolowane `mode`,
jak i `appearance` są dostępne w opublikowanym pakiecie Prism 0.4.13. [Implementacja providera](https://github.com/omnitron-dev/omni/blob/4b113978b5f41a7a4702823cfa313930923439ee/packages/prism/src/core/provider.tsx)

### Zapobieganie migotaniu niewłaściwego motywu (SSR) {#flash-of-wrong-theme-prevention-ssr}

Opublikowany pakiet Prism 0.4.12 zawiera zarówno `PrismThemeScript`, jak i
`modeStorageKey`.

Używaj tej samej konfiguracji providera w układzie serwerowym i drzewie
klienckim. Renderuj `PrismThemeScript` przed widoczną treścią. Wykorzystuje on
`InitColorSchemeScript` z MUI oraz rzeczywisty selektor providera; nie dodawaj
osobnego skryptu startowego witryny, nasłuchiwacza storage ani palety CSS.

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

Obie palety są obecne w statycznym kodzie HTML. Niewielki skrypt inicjalizujący
wybiera zapisaną preferencję przed załadowaniem Reacta. Jawna wartość domyślna
`system` emituje również zapasową regułę CSS media dla odbiorcy bez JavaScriptu
lub dostępu do storage. Jawne preferencje jasny/ciemny oraz wymuszone tryby mają
pierwszeństwo. Skrypt przyjmuje parametr `nonce` dla CSP; przy renderowaniu poza
providerem przekaż dopasowany `attribute`.

W rendererze zbierającym style, takim jak Lumen, Prism dostarcza również regułę
tła o niskim priorytecie dla standardowego selektora klasy lub atrybutu
danych. Dzięki dosłownemu kolorowi tła palety przeglądarka może wyrenderować
zapisany tryb przed dotarciem zewnętrznego CSS. Tło wyrażone jako zmienna CSS
nadal wymaga swojej definicji. Zezwól na ten sam `nonce` zarówno w politykach
skryptów, jak i stylów. Własne style witryny mają pierwszeństwo.

Aby zweryfikować pierwsze malowanie, wybierz Dark w systemie
używającym trybu Light, opóźnij ładowanie zewnętrznego CSS i przeładuj stronę.
Sprawdź tło dokumentu przed uruchomieniem pierwszego modułu klienckiego.
Powtórz z odwróconymi preferencjami oraz z wybranym trybem System.

Dla palety aplikacji przekaż `themeOverrides={({ mode }) => ({ palette: ... })}`.
Fabryka wywołuje ten callback dla **obu** konkretnych trybów, nigdy dla `system`.
Utrzymuj wspólną typografię oraz definicje komponentów niezależnie od trybu
przekazywanego do tego callbacka. Style komponentów korzystają z `theme.vars`
oraz `theme.applyStyles()`, dzięki czemu ich początkowy markup serwerowy
i kliencki pozostaje stabilny.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Presety {#presets}

Wstępnie dostrojone palety dla popularnych estetyk. Wybierz jedną po nazwie
za pomocą opcji `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Dostępne presety (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Każdy preset dostarcza sparowane palety jasną i ciemną. Jego
tożsamość wizualna nie zastępuje wybranego trybu. Wybierz preset, a następnie
nałóż na niego `primaryColor`, `borderRadius` oraz `density`.

## Gęstość {#density}

Trzy poziomy gęstości dostosowują odstępy, typografię i rozmiary kontrolek:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabele, listy, formularze i okna dialogowe reagują automatycznie. Przydatne
w panelach administracyjnych o dużej gęstości informacji.

## Mixiny {#mixins}

Wielokrotnego użytku funkcje pomocnicze stylów (większość to funkcje zwracające
`CSSObject`, który rozpakowujesz do `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Wbudowane mixiny (klucze w obiekcie `mixins`):

| Mixin | Efekt |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Wypełnienie tekstu gradientem |
| `bgGradient({ direction, colors, ... })` | Tło z gradientem liniowym |
| `bgBlur({ blur, color })` | Rozmycie tła |
| `borderGradient({ color, borderWidth, borderRadius })` | Obramowanie z gradientem |
| `maxLine({ lines, lineHeight })` | Wielowierszowe skracanie tekstu wielokropkiem |
| `scrollbarStyles(theme, { autoHide: true })` | Natywny pasek przewijania zgodny z motywem; ujawnianie przy najechaniu/fokusie na precyzyjnych wskaźnikach |
| `hideScrollX` / `hideScrollY` | Kontenery z ukrytym paskiem przewijania (obiekty) |

(Samodzielne helpery pasków przewijania i skracania tekstu są również eksportowane
z nazwy: `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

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

Przydatne do wymuszania konwencji w całym projekcie (np. „wszystkie przyciski
są typu contained, bez wielkich liter”).

## Eksport zmiennych CSS {#css-variables-export}

W przypadku komponentów i kodu CSS wokół providera Prism używaj zmiennych
emitowanych przez MUI, takich jak `var(--prism-palette-primary-main)`.
Podążają one za aktywnym schematem kolorów i skonfigurowanym prefiksem bez
potrzeby użycia kolejnego generatora motywu.

`generateCssVariables(theme, config)` rzutuje pojedynczą rozwiązaną paletę
na osobny słownik zmiennych dla odbiorców spoza MUI:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Wynikiem jest obiekt, a nie łańcuch arkusza stylów. W przeglądarce to API
instaluje również tę projekcję w dokumencie. Nie dostarcza sparowanych
schematów SSR ani nie zastępuje `PrismThemeScript`; nie uruchamiaj go jako
drugiego właściciela trybu obok providera.

## Antywzorce {#anti-patterns}

- **Wpisane na sztywno kolory hex w komponentach.** Używaj
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`, aby tryb ciemny
  i przełączanie motywów działały poprawnie.
- **`px` wszędzie.** Używaj jednostek odstępu; względnych `rem` dla
  typografii.
- **Wiele `<ThemeProvider>` w drzewie.** Mylące dziedziczenie,
  zduplikowane hosty snackbarów.
- **`styled()` dla każdego komponentu przy jednorazowych kolorach.** Wybieraj `sx`
  dla pojedynczych przypadków; `styled()` dla powtarzających się wzorców.
- **Konkurujący właściciele trybu.** Wybierz magazyn ustawień, kontrolowany
  komponent nadrzędny lub natywną trwałość witryny; nie dodawaj własnych
  nasłuchiwaczy storage/media dla witryny.
- **Selektory rodzeństwa `:not(:first-of-type)` / `:nth-of-type`
  w `styleOverrides`.** MUI v9 porzuciło starszy wzorzec of-type
  na rzecz jawnych klas pozycji
  (`firstButton` / `middleButton` / `lastButton` w
  `ToggleButtonGroup`, podobne znaczniki w innych grupowanych
  komponentach). Forma of-type po cichu zawodzi, gdy
  odbiorcy dodadzą elementy opakowujące lub fragmenty; pozycja dziecka
  (`:first-child` / `:last-child` / `:nth-child`) to
  uniwersalny zamiennik, gdy nie istnieje klasa pozycji.
- **Opakowania `forwardRef` w kodzie komponentów.** React 19
  przekazuje `ref` przez propsy automatycznie — zadeklaruj
  `ref?: Ref<HTMLElement>` w interfejsie propsów i użyj
  go bezpośrednio. Bez `forwardRef`, bez dodatkowego ustawiania `displayName`.

## Rodziny ikon aplikacji {#application-icon-families}

`PrismIconProvider` z `@omnitron-dev/prism/icons` dostarcza semantyczny zestaw ikon
do układów, edytorów, grafów oraz slotów MUI, w tym portali. Jego prop `icons`
przyjmuje częściowy `PrismIconSet`; brakujące sloty zachowują ikonę nadrzędną
lub wbudowaną. Użyj `Record<PrismIconName, PrismIconComponent>`, aby wymusić
pokrycie każdego slotu w czasie kompilacji, oraz `prismIconNames`, aby je wyliczyć.
Dostarczone komponenty akceptują `SvgIconProps`, przekazują ref SVG i zachowują
semantykę dostępności MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Aplikacja dostarcza i licencjonuje własną grafikę. Provider nie pobiera
ikon ani nie podmienia wyrenderowanego DOM. Sloty MUI na poziomie komponentu
oraz jawne propsy ikon mają pierwszeństwo; zagnieżdżone providery dziedziczą
zestaw zewnętrzny.

## Zobacz także {#see-also}

- [Katalog komponentów](./components.md) — komponenty stylowane za pomocą tych tokenów
- [Układy](./layouts.md) — `<DashboardLayout>` odczytuje gęstość
- [Katalog hooków](./hooks-catalog.md) — `useSettingsStore`, hooki świadome motywu
- [Dokumentacja motywu MUI v9](https://mui.com/material-ui/customization/theming/) — podstawa działania
