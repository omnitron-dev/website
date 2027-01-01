---
sidebar_position: 7
id: "de/frontend/prism/theme"
slug: "/de/docs/frontend/prism/theme"
title: "Design-Theme"
description: "Farbpalette, Typografie, Schatten, Dark Mode und Presets."
locale: "de"
canonicalId: "frontend/prism/theme"
canonicalSha256: "e1d59eadaaad33a4"
---

# Design-Theme {#theme}

Das Theme von Prism basiert auf dem Theme von MUI v9 und ergänzt es um Erweiterungen (benutzerdefinierte Schatten, Dichte-Tokens, Marken-Presets und die Überschreibung der Primärfarbe zur Laufzeit). Die Factory-Funktion ist `createPrismTheme` – sie erstellt aus einer kleinen Auswahl an High-Level-Optionen ein vollständiges MUI-Theme.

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

> Die meisten Anwendungen rufen `createPrismTheme` nie direkt auf – `<PrismProvider>`
> erstellt das Theme automatisch aus dem Settings-Store für Sie. Greifen Sie nur dann
> auf die Factory zurück, wenn Sie ein Theme außerhalb von React benötigen (SSR, Storybook, Tests).
> Um zu vermeiden, dass jeder `@mui/material/locale`-Katalog gebündelt wird, übergeben Sie ein
> spezifisches MUI-`Localization`-Objekt über `<PrismProvider muiLocale={enUS}>` (unterstützt sowohl
> unter `@omnitron-dev/prism/core` als auch unter `/core/ltr`, standardmäßig `enUS`) oder rufen Sie
> `createPrismThemeWithLocale(locale, options)` aus `@omnitron-dev/prism/theme` auf
> (das stringbasierte `createPrismTheme({ locale })` behält die vollständige Locale-Registry bei).

## Farbpalette {#palette}

`createPrismTheme` akzeptiert kein rohes MUI-`palette`-Objekt. Stattdessen wählen
Sie ein `preset` und (optional) eine `primaryColor`, und Prism erstellt die
vollständige Palette – einschließlich heller/dunkler Farbschemata und Kanalvarianten –
für Sie. Das resultierende `theme.palette` ist eine standardmäßige MUI-Palette:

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

Um die Markenfarbe festzulegen, übergeben Sie `primaryColor: '#7c4dff'` – Prism leitet
daraus die hellen/dunklen Abstufungen sowie die Kontrasttextfarbe ab. Für eine tiefere Anpassung
übergeben Sie rohe MUI-Optionen über die Option `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Semantische Farb-Tokens {#semantic-colour-tokens}

Vermeiden Sie Hex-Codes im Anwendungscode – verwenden Sie Theme-Tokens:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

So funktioniert der Dark Mode automatisch weiter und Sie können das Erscheinungsbild anpassen,
ohne den Komponentencode anzufassen.

### Lesbare Statusflächen {#readable-status-surfaces}

Standard- und Soft-Alerts, Soft-Chips sowie Soft-Labels teilen sich eine gemeinsame
Kontrastrichtlinie. Prism vergleicht die semantischen Farbtöne mit ihrer transluzenten
Füllung über `background.paper` und wählt – sofern verfügbar – einen Farbton mit mindestens
4,5:1 Kontrast. Dabei bleiben das Farb-Token sowie beide Schema-Regeln erhalten, sodass
benutzerdefinierte CSS-Variablen-Präfixe und der Live-Wechsel zwischen Hell und Dunkel
weiterhin funktionieren. Dies gilt auch für MUI `Alert` und `Chip`, wenn sie direkt unter
`PrismProvider` oder `createPrismTheme` verwendet werden.

Benutzerdefinierte Paletten können entweder gewöhnliche MUI-Tonrollen oder Prisms invertierte
dunkle Skala verwenden. Wenn keiner der bereitgestellten Farbtöne lesbar ist oder eine Farbe
erst vom Browser aufgelöst werden kann, verwendet Prism `text.primary`. Invertierte Labels
verwenden die weiße Fläche des Themes und grauen Text als Fallback. Vom Browser aufgelöste
Farben, benutzerdefinierte übergeordnete Hintergründe und `sx`-Überschreibungen der Anwendung
erfordern in der finalen UI dennoch eine Kontrastprüfung; die Berechnung geht von einem opaken
`background.paper` unter der transluzenten Füllung aus.

Die `color`-Eigenschaft eines Alerts überschreibt dessen Darstellung; `severity` bestimmt weiterhin
seine Bedeutung und sein Icon. Beispielsweise verwendet `<Alert severity="warning" color="error">`
die Error-Palette zusammen mit dem Warning-Icon. Nutzen Sie neben der Farbe auch Text, um den Zustand
zu erklären.

## Typografie {#typography}

Prism definiert drei Schriftfamilien (`typography.fontFamily` in
`@omnitron-dev/prism/theme`) und setzt `CreatePrismThemeOptions.fontSize`
standardmäßig auf **`16`** px (begrenzt auf `12–20`):

- **`primary`** (Fließtext & UI): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (Überschriften `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (Code & tabellarische Daten): `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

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

Anwendung über `<Typography>` oder `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Abstände {#spacing}

`spacing: 8` bedeutet `theme.spacing(N) === 8 × N` Pixel. Die
`sx`-Kurzschreibweise interpretiert Zahlen als Abstandseinheiten:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Konvention: Verwenden Sie Abstandseinheiten (`p: 2`) statt Pixelwerten
(`p: '16px'`) – das hält den Rhythmus konsistent und anpassbar.

## Form und Schatten {#shape--shadows}

Legen Sie den Basisradius über die Option `borderRadius` (als Pixelzahl) fest –
`createPrismTheme({ borderRadius: 8 })`. Er erscheint als `theme.shape.borderRadius`
im resultierenden MUI-Theme. Schatten verwenden das standardmäßige 25-stufige MUI-`shadows`-Tupel,
das von `createShadows(primaryColor?, opacityMultiplier?)` erzeugt wird (zuzüglich
`darkShadow` für dunkle Flächen; `PrismTheme` hängt **kein**
`customShadows`-Objekt an):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Verwenden Sie `<Paper elevation={N}>` oder `sx={{ boxShadow: 2 }}`, um eine Stufe aus
`theme.shadows` auszuwählen. `@omnitron-dev/prism/theme` exportiert außerdem Farb- und Mixin-Hilfsfunktionen,
darunter `generateColorScale`, `invertColorScale`, `getContrastRatio`,
`getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`,
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`,
`syntaxHighlightStyles` sowie Animations-Keyframes (`spinKeyframes`,
`pulseKeyframes`, `shimmerKeyframes`, `fadeInKeyframes`, `slideUpKeyframes`).

## Dark Mode {#dark-mode}

Prism kompiliert beide MUI-Farbschemata. Eine Komponente verwendet CSS-Variablen für
Farben und `theme.applyStyles('dark', styles)` für schemaspezifische Regeln;
sie sollte ihre gerenderten Styles nicht über `theme.palette.mode` auswählen.

`PrismProvider` unterstützt drei explizite Ownership-Modelle:

| Verantwortlich | Provider-Konfiguration | Aktualisierung der Einstellung |
| --- | --- | --- |
| Anwendungseinstellungen | Keine Mode-Props | `usePrismContext().setMode()` oder der Settings-Store |
| Übergeordnete Komponente | `mode` und `onModeChange` | Übergeordnete Komponente aktualisiert das kontrollierte Prop |
| Website-Präferenz | `modeStorageKey` und optional `defaultMode` | `usePrismContext().setMode()`; natives MUI speichert und synchronisiert sie |

Kombinieren Sie `mode` nicht mit `modeStorageKey`. Eine kontrollierte Auswahl schreibt
niemals in den globalen Prism-Settings-Store. Die Präferenz lautet `light`, `dark` oder `system`;
`theme.palette.mode` ist die aufgelöste Palette. `toggleMode()` wählt die entgegengesetzte
aufgelöste Palette, während `setMode('system')` die Übernahme der Betriebssystemeinstellung wiederherstellt.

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

### Änderungen vor dem Speichern in der Vorschau anzeigen {#preview-before-saving}

`PrismProvider` akzeptiert ein `appearance`-Prop für Formulare, in denen jemand eine
Änderung an Farbe, Kontrast, Preset oder Schriftgröße sehen möchte, bevor er **Speichern** wählt. Belassen Sie
den Entwurf im Formular. Übergeben Sie nur die Felder, die in der Vorschau angezeigt werden, und übergeben Sie `mode`
separat, wenn Sie zwischen Hell und Dunkel wechseln möchten. **Abbrechen** verwirft den Entwurf und
stellt das gespeicherte Erscheinungsbild wieder her. Ein Neuladen der Seite verwirft den Entwurf ebenfalls.

Um eine Remote-Präferenz zu speichern, warten Sie, bis der Server den Entwurf akzeptiert, und wenden Sie dann
die bestätigten Werte mit `useSettingsStore.getState().updateSettings(values)` an.
Falls das Speichern fehlschlägt, halten Sie den Entwurf für einen erneuten Versuch bereit. [Provider-Implementierung](https://github.com/omnitron-dev/omni/blob/v0.4.46/packages/prism/src/core/provider-root.tsx)

### Fester LTR-Provider ohne RTL-Bundle (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Left-to-right-Anwendungen, die keine RTL-Umschaltung zur Laufzeit benötigen, können
`PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`,
`createPrismSsrThemeScope`, `PrismContext` und `usePrismContext` aus
`@omnitron-dev/prism/core/ltr` statt aus `@omnitron-dev/prism/core` importieren. Der LTR-Einstiegspunkt
teilt sich denselben Emotion-Cache, dieselben Paletten, die Baseline und die Lokalisierung, ohne
`stylis-plugin-rtl` zu importieren:

- `features.rtl` wird auf `false` erzwungen und `theme.direction` bleibt `'ltr'`.
- `defaultSettings.direction` wird ignoriert und `setDirection()` wird zu einem No-op,
  wodurch eine zuvor im Speicher abgelegte RTL-Präferenz unberührt bleibt, statt
  überschrieben zu werden.
- Importieren Sie `@omnitron-dev/prism/core/ltr` konsistent in Server- und Client-Einstiegspunkten;
  wird der vollständige Einstiegspunkt `@omnitron-dev/prism/core` irgendwo im selben Bundle importiert,
  gelangt `stylis-plugin-rtl` wieder in das Bundle.

### Vermeidung von „Flash of Wrong Theme“ (SSR) {#flash-of-wrong-theme-prevention-ssr}

Verwenden Sie dieselbe `PrismProvider`-Konfiguration (`modeStorageKey` und `defaultMode`)
im Server-Layout und im Client-Baum und rendern Sie `PrismThemeScript` vor
sichtbarem Inhalt. Es nutzt MUIs `InitColorSchemeScript` und den tatsächlichen Selektor
des Providers; fügen Sie keinen separaten Site-Bootstrap, keinen Storage-Listener und keine eigene CSS-Palette hinzu.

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

Beide Paletten sind im statischen HTML vorhanden. Das kleine Initialskript wählt
die gespeicherte Präferenz aus, bevor React geladen wird. Ein expliziter `system`-Standardwert gibt außerdem
einen CSS-Media-Fallback für Leser ohne JavaScript oder Storage-Zugriff aus. Explizite
Light-/Dark-Präferenzen und erzwungene Modi haben Vorrang. Das Skript akzeptiert eine
CSP-`nonce`; wenn es außerhalb eines Providers gerendert wird, übergeben Sie das passende `attribute`.

In einem sammelnden Renderer wie Lumen stellt Prism zudem eine Canvas-Regel mit niedriger Priorität
für den Standard-Klassen- oder Data-Attribut-Selektor bereit. Mit einem literalen
Palettenhintergrund kann der Browser den gespeicherten Modus bereits zeichnen, bevor externes CSS
eintrifft. Ein als CSS-Variable definierter Hintergrund benötigt weiterhin seine Definition.
Erlauben Sie dieselbe Nonce sowohl in den Script- als auch in den Style-Richtlinien. Die eigenen
Styles der Website haben Vorrang.

Um den First Paint zu überprüfen, wählen Sie Dark auf einem System mit Light, verzögern Sie externes CSS
und laden Sie die Seite neu. Prüfen Sie den Dokumenthintergrund, bevor das erste Client-Modul
ausgeführt wird. Wiederholen Sie dies mit umgekehrten Präferenzen und mit ausgewähltem System-Modus.

Für eine Anwendungspalette übergeben Sie `themeOverrides={({ mode }) => ({ palette: ... })}`.
Die Factory wertet diesen Callback für **beide** konkreten Modi aus, niemals für `system`.
Halten Sie allgemeine Typografie- und Komponentendefinitionen unabhängig vom Modus dieses
Callbacks. Komponenten-Styles verwenden `theme.vars` und `theme.applyStyles()`, sodass ihr initiales
Server- und Client-Markup stabil bleibt.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Presets {#presets}

Vorabgestimmte Paletten für gängige Ästhetiken. Wählen Sie eine per Namen über die
Option `preset` aus:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Verfügbare Presets (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Jedes Preset bietet aufeinander abgestimmte helle und dunkle Paletten. Seine visuelle
Identität ersetzt nicht den ausgewählten Modus. Wählen Sie ein Preset und legen Sie anschließend
`primaryColor`, `borderRadius` und `density` darüber.

## Dichte {#density}

Drei Dichtestufen passen Abstände + Typografie + Größe von Bedienelementen an:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabellen, Listen, Formulare und Dialoge reagieren automatisch. Nützlich für
informationsdichte Admin-Oberflächen.

## Mixins {#mixins}

Wiederverwendbare Style-Helfer (die meisten sind Funktionen, die ein `CSSObject` zurückgeben, das Sie
in `sx` per Spread einfügen):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Integrierte Mixins (Schlüssel auf dem `mixins`-Objekt):

| Mixin | Wirkung |
| ----- | ------- |
| `textGradient(direction, ...colors)` | Textfüllung mit Farbverlauf |
| `bgGradient({ direction, colors, ... })` | Hintergrund mit linearem Farbverlauf |
| `bgBlur({ blur, color })` | Hintergrundunschärfe (Backdrop Blur) |
| `borderGradient({ color, borderWidth, borderRadius })` | Rahmen mit Farbverlauf |
| `maxLine({ lines, lineHeight })` | Mehrzeiliges Kürzen mit Auslassungspunkten |
| `scrollbarStyles(theme, { autoHide: true })` | Natives, zum Theme passendes Scrollbar-Styling; Einblenden bei Hover/Fokus auf präzisen Zeigegeräten |
| `hideScrollX` / `hideScrollY` | Container mit ausgeblendeter Scrollleiste (Objekte) |

(Eigenständige Scrollbar-/Ellipsis-Helfer werden ebenfalls namentlich exportiert:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Für kompakte Steuerelemente mit Icon, bei denen ein kreisförmiger Tastaturfokus-Umriss das
innere Icon statt einer breiten Klickfläche einrahmen soll, verteilen Sie
`iconFocusRingProps(options?: IconFocusRingOptions)` aus
`@omnitron-dev/prism/theme` (oder dem Paket-Root) per Spread auf den fokussierbaren Button oder
Link und kennzeichnen Sie den quadratischen Icon-Wrapper mit `data-prism-focus-icon` (oder einem benutzerdefinierten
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

`iconFocusRingProps` gibt `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }` zurück.
Es verlagert den kreisförmigen `:focus-visible`- / `.Mui-focusVisible`-Umriss über `&:has(...)` auf das
passende untergeordnete Icon, passt sich unter `forced-colors: active` an `Highlight` an,
unterdrückt den Ring, wenn ein Zeiger auf ein bereits per Tastatur fokussiertes Steuerelement klickt,
und greift sauber auf einen Fallback zurück, wenn `:has()` oder der Icon-Selektor fehlt.

## Theme-Überschreibungen für Komponenten {#components-theme-overrides}

Übergeben Sie rohe MUI-Komponentenüberschreibungen über die Option `overrides`:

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

Nützlich, um projektweite Konventionen durchzusetzen (z. B. „alle
Buttons sind `contained`, keine Großschreibung“).

## Export von CSS-Variablen {#css-variables-export}

Für Komponenten und CSS rund um einen Prism-Provider verwenden Sie die von
MUI ausgegebenen Variablen wie `var(--prism-palette-primary-main)`. Diese
folgen dem aktiven Farbschema und dem konfigurierten Präfix ohne einen weiteren
Theme-Generator.

`generateCssVariables(theme, config)` projiziert eine einzelne aufgelöste
Palette in ein separates Variablen-Dictionary für Nicht-MUI-Konsumenten:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Das Ergebnis ist ein Objekt, kein Stylesheet-String. Im Browser installiert
diese API die Projektion zusätzlich im Dokument. Sie stellt weder gepaarte
SSR-Schemata bereit noch ersetzt sie `PrismThemeScript`; führen Sie sie nicht
als zweiten Mode-Owner neben dem Provider aus.

## Anti-Patterns {#anti-patterns}

- **Fest codierte Hex-Farben in Komponenten.** Verwenden Sie
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`, damit Dark Mode +
  Theme-Wechsel funktionieren.
- **`px` überall.** Verwenden Sie Spacing-Einheiten; relative `rem`-Werte für
  Typografie.
- **Mehrere `<ThemeProvider>` im Baum.** Führt zu verworrener Vererbung und
  doppelten `CssBaseline`-Regeln.
- **Komponentenspezifisches `styled()` für einmalige Farben.** Bevorzugen Sie
  `sx` für einmalige Anpassungen und `styled()` für wiederkehrende Muster.
- **Konkurrierende Mode-Owner.** Wählen Sie den Settings-Store, eine
  kontrollierte Elternkomponente oder die native Website-Persistenz; fügen Sie
  keine separaten Storage-/Media-Listener pro Seite hinzu.
- **`:not(:first-of-type)`- / `:nth-of-type`-Geschwisterselektoren in
  `styleOverrides`.** MUI v9 hat das veraltete of-type-Muster zugunsten
  expliziter Positionsklassen aufgegeben (`firstButton` / `middleButton` /
  `lastButton` bei `ToggleButtonGroup`, ähnliche Klassen bei anderen
  gruppierten Komponenten). Die of-type-Form schlägt stillschweigend fehl,
  sobald Konsumenten Wrapper-Elemente oder Fragments hinzufügen;
  Kindpositions-Selektoren (`:first-child` / `:last-child` / `:nth-child`) sind
  der allgemeine Ersatz, wenn keine Positionsklasse existiert.
- **`forwardRef`-Wrapper im Komponentencode.** React 19 reicht `ref`
  automatisch über Props durch – deklarieren Sie `ref?: Ref<HTMLElement>` im
  Props-Interface und verwenden Sie es direkt. Kein `forwardRef`, kein
  nachträgliches `displayName`.

## Gemeinsame Omnitron-Identität — `@omnitron-dev/prism/identity` {#omnitron-identity}

Sowohl die Omnitron Console als auch diese Dokumentationswebsite teilen sich ihre
Paletten-Tokens, MUI-Theme-Overrides und die Vektor-Bildmarke über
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

| Export | Zweck |
| --- | --- |
| `omnitronTheme({ mode })` | `PrismProvider.themeOverrides`-Callback, der gepaarte Light-/Dark-MUI-Overrides und `--omni-*`-CSS-Variablen zurückgibt |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Rohe Farb-, Schrift- und Radius-Tokens sowie CSS-Variablen-Map (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Barrierefreie SVG-Marke mit Unterstützung für `state: 'idle' \| 'loading' \| 'success' \| 'error'` (pausiert Animationen außerhalb des Viewports oder bei `prefers-reduced-motion`) und zugehöriger Marken-Lockup |
| `OmnitronSplash` | Vollflächiger Lade-Splash-Screen auf Basis von `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Rohe SVG-Pfadgeometrie und statisches SVG-Markup für Favicons oder SSR-Shells |

## Kuratierte UI-Primitive — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` ist der schlanke MUI-v9-Einstiegspunkt von Prism (118
Exporte) für Konsumenten, die gethemte Primitive ohne schwere
Komponenten-Bundles einbinden möchten: Er exportiert `PrismThemeProvider`,
`useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`,
`multilineChipSx` (Opt-in-Helfer zum Umbrechen langer Chip-Labels ohne
Leerzeichen, wobei Icon-/Avatar-/Lösch-Steuerelemente ungeschrumpft bleiben und
die dichteabhängige `minHeight` erhalten bleibt; halten Sie `minWidth: 0` auf
dem Elternelement), `Scrollbar`, zentrale MUI-Oberflächen/-Eingaben (`Box`,
`Stack`, `Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`,
`Tooltip`, …) sowie lokalisierte Datums-/Zeiteingaben (`PrismDatePicker`,
`PrismTimePicker`, `PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

## Anwendungs-Icon-Familien {#application-icon-families}

`PrismIconProvider` aus `@omnitron-dev/prism/icons` stellt Layouts, Editoren,
Graphen und MUI-Slots (einschließlich Portalen) ein semantisches Icon-Set bereit
(`@omnitron-dev/prism/icons` exportiert außerdem `createPrismIcon`,
`DuotoneIcon`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`
[`themePicker`-Slot für Launcher von Darstellungsmenüs, getrennt von
Modus-Optionen], `CameraIcon` [`camera`-Slot] sowie über 45 benannte
semantische Icons wie `AddIcon`, `SearchIcon` und `PanelCollapseIcon`). Seine
`icons`-Prop akzeptiert ein partielles `PrismIconSet` und löst Overrides lazy
pro gerendertem Slot auf (validiert React-Komponenten sowie `forwardRef`-,
`memo`- und `lazy`-Wrapper, ohne Loader während des SSR aufzurufen); fehlende
Slots behalten das Icon des übergeordneten Providers oder das gebündelte Icon
bei. Verwenden Sie `selectPrismIcons(profile, names)`, um eine validierte
Teilmenge von Icon-Slots für selektives seitenweises Bundling auszuwählen
(wirft `TypeError` bei unbekannten Slots oder ungültigen Komponenten),
`Record<PrismIconName, PrismIconComponent>` für eine vollständige Abdeckung
aller Slots zur Compile-Zeit und `prismIconNames`, um sie aufzuzählen.
Bereitgestellte Komponenten akzeptieren `SvgIconProps`, leiten das SVG-`ref`
weiter und bewahren die MUI-Barrierefreiheitssemantik.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Die Anwendung stellt ihre Grafiken bereit und lizenziert sie. Der Provider lädt
keine Icons nach und ersetzt kein gerendertes DOM. Komponentenbezogene
MUI-Slots und explizite Icon-Props haben Vorrang; verschachtelte Provider erben
das äußere Set.

## Siehe auch {#see-also}

- [Komponentenkatalog](./components.md) — über diese Tokens gethemte Komponenten
- [Layouts](./layouts.md) — `<DashboardLayout>` liest die Dichte aus
- [Hooks-Katalog](./hooks-catalog.md) — `useSettingsStore`, Theme-bewusste Hooks
- [MUI-v9-Theming-Dokumentation](https://mui.com/material-ui/customization/theming/) — zugrunde liegende Basis
