---
sidebar_position: 7
id: "de/frontend/prism/theme"
slug: "/de/docs/frontend/prism/theme"
title: "Theme-System"
description: "Farbpalette, Typografie, Schatten, Dark Mode und Presets."
locale: "de"
canonicalId: "frontend/prism/theme"
canonicalSha256: "0b0d9e12ae050b04"
---

# Theme-System {#theme}

Das Theme von Prism basiert auf dem Theme von MUI v9 und erweitert es (benutzerdefinierte Schatten,
Dichte-Tokens, Marken-Presets, Runtime-Überschreibung der Primärfarbe). Die
Factory-Funktion ist `createPrismTheme` – sie erstellt aus einer kleinen Auswahl
an High-Level-Optionen ein vollständiges MUI-Theme.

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
> erstellt das Theme automatisch aus dem Settings-Store für Sie. Greifen Sie auf die Factory
> zurück, wenn Sie ein Theme außerhalb von React benötigen (SSR, Storybook, Tests).

## Farbpalette {#palette}

`createPrismTheme` akzeptiert kein rohes MUI-`palette`-Objekt. Stattdessen
wählen Sie ein `preset` und (optional) eine `primaryColor`, und Prism erstellt
die vollständige Farbpalette – einschließlich Light-/Dark-Farbschemata und Channel-Varianten –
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
daraus die hellen und dunklen Abstufungen sowie die Kontrasttextfarbe ab. Für eine tiefere Anpassung übergeben Sie
rohe MUI-Optionen über die Option `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Semantische Farb-Tokens {#semantic-colour-tokens}

Vermeiden Sie Hex-Codes im Anwendungscode – verwenden Sie Theme-Tokens:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Dadurch funktioniert der Dark Mode weiterhin automatisch und Sie können das Design anpassen,
ohne den Komponentencode anzufassen.

### Lesbare Statusflächen {#readable-status-surfaces}

Standard- und Soft-Alerts, Soft-Chips und Soft-Labels teilen sich eine gemeinsame
Kontrastrichtlinie. Prism vergleicht die semantischen Farbtöne mit ihrer transluzenten
Füllung über `background.paper` und wählt einen Ton mit mindestens
4,5:1 Kontrast aus, sofern verfügbar. Dabei bleibt das Farb-Token erhalten und es werden Regeln für beide
Schemata ausgegeben, sodass benutzerdefinierte CSS-Variablen-Präfixe und der Live-Wechsel zwischen Light und Dark
weiterhin funktionieren. Dies gilt auch für MUI `Alert` und `Chip`, die direkt unter
`PrismProvider` oder `createPrismTheme` verwendet werden.

Benutzerdefinierte Paletten können entweder gewöhnliche MUI-Tonrollen oder die invertierte
dunkle Skala von Prism verwenden. Wenn keiner der bereitgestellten Töne lesbar ist oder eine Farbe
nur vom Browser aufgelöst werden kann, verwendet Prism `text.primary`. Invertierte Labels
nutzen die weiße Oberfläche des Themes und grauen Text als Fallback. Vom Browser aufgelöste
Farben, benutzerdefinierte übergeordnete Hintergründe und `sx`-Überschreibungen der Anwendung müssen
in der finalen UI weiterhin auf Kontrast geprüft werden; die Berechnung geht von einem opaken
`background.paper` unter der transluzenten Füllung aus.

Die `color`-Eigenschaft eines Alerts überschreibt dessen Darstellung; `severity` bestimmt weiterhin seine
Bedeutung und sein Icon. Beispielsweise verwendet `<Alert severity="warning" color="error">`
die Fehler-Palette zusammen mit dem Warn-Icon. Verwenden Sie zusätzlich zur Farbe auch Text,
um den Zustand zu erklären.

## Typografie {#typography}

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

Anwendung über `<Typography>` oder `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Abstände {#spacing}

`spacing: 8` bedeutet `theme.spacing(N) === 8 × N` Pixel. Die
`sx`-Kurzschreibweise interpretiert Zahlen in Abstandseinheiten:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Konvention: Verwenden Sie Abstandseinheiten (`p: 2`) statt Pixelwerten
(`p: '16px'`) – das hält den Rhythmus konsistent und anpassbar.

## Form & Schatten {#shape--shadows}

Legen Sie den Basisradius über die Option `borderRadius` (als Pixelzahl) fest –
`createPrismTheme({ borderRadius: 8 })`. Er erscheint als `theme.shape.borderRadius`
im resultierenden MUI-Theme. Schatten werden automatisch für Sie generiert:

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

Verwenden Sie `<Paper elevation={N}>` für `shadows`; `boxShadow:
'customShadows.z4'` über `sx` für die benutzerdefinierten Varianten.

## Dark Mode {#dark-mode}

Prism kompiliert beide MUI-Farbschemata. Eine Komponente verwendet CSS-Variablen für
Farben und `theme.applyStyles('dark', styles)` für schemaspezifische Regeln;
sie sollte ihre gerenderten Styles nicht anhand von `theme.palette.mode` auswählen.

`PrismProvider` unterstützt drei explizite Ownership-Modelle:

| Verantwortlichkeit | Provider-Konfiguration | Aktualisierung der Einstellung |
| --- | --- | --- |
| Anwendungseinstellungen | Keine Modus-Props | `usePrismContext().setMode()` oder der Settings-Store |
| Übergeordnete Komponente | `mode` und `onModeChange` | Übergeordnete Komponente aktualisiert die kontrollierte Prop |
| Website-Einstellung | `modeStorageKey` und optional `defaultMode` | `usePrismContext().setMode()`; natives MUI speichert und synchronisiert sie |

Kombinieren Sie `mode` nicht mit `modeStorageKey`. Eine kontrollierte Auswahl schreibt niemals
in den globalen Prism-Settings-Store. Die Einstellung ist `light`, `dark` oder `system`;
`theme.palette.mode` ist die aufgelöste Palette. `toggleMode()` wählt die entgegengesetzte
aufgelöste Palette, während `setMode('system')` die Verfolgung des Betriebssystems wiederherstellt.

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

### Änderung vor dem Speichern in der Vorschau anzeigen {#preview-before-saving}

Prism 0.4.13 führt eine `appearance`-Prop für `PrismProvider` ein. Verwenden Sie sie für ein
Formular, in dem jemand eine Änderung an Farbe, Kontrast, Preset oder Schriftgröße sehen möchte,
bevor sie oder er **Speichern** wählt. Halten Sie den Entwurf im Formular. Übergeben Sie nur die Felder,
die in der Vorschau angezeigt werden, und übergeben Sie `mode` separat, wenn Sie Light oder Dark testen.
**Abbrechen** verwirft den Entwurf und stellt das gespeicherte Erscheinungsbild wieder her. Ein Neuladen der
Seite verwirft den Entwurf ebenfalls.

Um eine Remote-Einstellung zu speichern, warten Sie, bis der Server den Entwurf akzeptiert hat, und
wenden Sie dann die bestätigten Werte mit `useSettingsStore.getState().updateSettings(values)` an.
Falls das Speichern fehlschlägt, behalten Sie den Entwurf für einen erneuten Versuch bei. Kontrolliertes `mode` und
`appearance` sind beide im veröffentlichten Paket Prism 0.4.13 verfügbar. [Provider-Implementierung](https://github.com/omnitron-dev/omni/blob/4b113978b5f41a7a4702823cfa313930923439ee/packages/prism/src/core/provider.tsx)

### Verhinderung von Flash-of-Wrong-Theme (SSR) {#flash-of-wrong-theme-prevention-ssr}

Das veröffentlichte Paket Prism 0.4.12 enthält sowohl `PrismThemeScript` als auch
`modeStorageKey`.

Verwenden Sie dieselbe Provider-Konfiguration im Server-Layout und im Client-Baum.
Rendern Sie `PrismThemeScript` vor sichtbarem Inhalt. Es verwendet MUIs
`InitColorSchemeScript` und den tatsächlichen Selektor des Providers; fügen Sie kein separates
Site-Bootstrap, keinen Storage-Listener und keine separate CSS-Palette hinzu.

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

Beide Paletten sind im statischen HTML vorhanden. Das kleine Initial-Skript wählt
die gespeicherte Einstellung aus, bevor React geladen wird. Ein expliziter Standardwert `system` gibt außerdem
einen CSS-Media-Fallback für Leser ohne JavaScript oder Storage-Zugriff aus. Explizite
Light-/Dark-Einstellungen sowie erzwungene Modi haben Vorrang. Das Skript akzeptiert eine
CSP-`nonce`; wenn es außerhalb eines Providers gerendert wird, übergeben Sie das passende `attribute`.

In einem sammelnden Renderer wie Lumen stellt Prism zusätzlich eine Canvas-Regel niedriger Priorität
für den standardmäßigen Klassen- oder Data-Attribut-Selektor bereit. Bei einem literalen
Palettenhintergrund kann der Browser den gespeicherten Modus zeichnen, bevor externes CSS
eintrifft. Ein als CSS-Variable ausgedrückter Hintergrund benötigt weiterhin seine Definition.
Erlauben Sie dieselbe Nonce sowohl in den Script- als auch in den Style-Richtlinien. Die eigenen
Styles der Website haben Vorrang.

Um den First Paint zu überprüfen, wählen Sie Dark auf einem System mit Light, verzögern Sie externes CSS
und laden Sie die Seite neu. Untersuchen Sie den Dokumenthintergrund, bevor das erste Client-Modul
ausgeführt wird. Wiederholen Sie dies mit umgekehrten Einstellungen sowie mit ausgewähltem System.

Für eine Anwendungspalette übergeben Sie `themeOverrides={({ mode }) => ({ palette: ... })}`.
Die Factory wertet diesen Callback für **beide** konkreten Modi aus, niemals für `system`.
Halten Sie gemeinsame Typografie- und Komponentendefinitionen unabhängig vom Modus dieses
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

Vorabgestimmte Paletten für gängige Ästhetiken. Wählen Sie eines namentlich über die
Option `preset`:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Verfügbare Presets (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Jedes Preset bietet aufeinander abgestimmte Light- und Dark-Paletten. Seine visuelle
Identität ersetzt nicht den ausgewählten Modus. Wählen Sie ein Preset und legen Sie anschließend
`primaryColor`, `borderRadius` und `density` darüber.

## Dichte {#density}

Drei Dichtestufen passen Abstände + Typografie + Größe von Steuerelementen an:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabellen, Listen, Formulare und Dialoge reagieren automatisch. Nützlich für
informationsdichte Admin-Oberflächen.

## Mixins {#mixins}

Wiederverwendbare Style-Hilfsfunktionen (die meisten sind Funktionen, die ein `CSSObject` zurückgeben,
das Sie in `sx` einfügen):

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
| `bgBlur({ blur, color })` | Backdrop-Blur (Hintergrundunschärfe) |
| `borderGradient({ color, borderWidth, borderRadius })` | Rahmen mit Farbverlauf |
| `maxLine({ lines, lineHeight })` | Mehrzeilige Kürzung mit Auslassungspunkten |
| `scrollbarStyles(theme, { autoHide: true })` | Native Scrollbar im Theme-Stil; Einblenden bei Hover/Fokus auf feinen Zeigegeräten |
| `hideScrollX` / `hideScrollY` | Container mit ausgeblendeter Scrollbar (Objekte) |

(Eigenständige Scrollbar-/Ellipsis-Helfer werden ebenfalls namentlich exportiert:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## Komponenten-Theme-Überschreibungen {#components-theme-overrides}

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

Nützlich zur Durchsetzung projektweiter Konventionen (z. B. „alle
Buttons sind contained, keine Großbuchstaben“).

## Export von CSS-Variablen {#css-variables-export}

Verwenden Sie für Komponenten und CSS rund um einen Prism-Provider die von MUI
ausgegebenen Variablen, wie `var(--prism-palette-primary-main)`. Sie folgen dem aktiven Farbschema
und dem konfigurierten Präfix ohne einen weiteren Theme-Generator.

`generateCssVariables(theme, config)` projiziert eine einzelne aufgelöste Palette in ein
separates Variablen-Dictionary für Nicht-MUI-Konsumenten:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Das Ergebnis ist ein Objekt, kein Stylesheet-String. Im Browser installiert diese API die
Projektion außerdem im Dokument. Sie liefert keine gepaarten SSR-Schemata
und ersetzt nicht `PrismThemeScript`; führen Sie sie nicht als zweiten Modus-Eigentümer neben dem
Provider aus.

## Anti-Patterns {#anti-patterns}

- **Fest kodierte Hex-Farben in Komponenten.** Verwenden Sie
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`, damit Dark
  Mode + Theme-Wechsel funktionieren.
- **`px` überall.** Verwenden Sie Abstandseinheiten; relatives `rem` für
  Typografie.
- **Mehrere `<ThemeProvider>` im Baum.** Verwirrende
  Vererbung, doppelte Snackbar-Hosts.
- **Komponentenspezifisches `styled()` für einmalige Farben.** Bevorzugen Sie `sx`
  für Einzelfälle; `styled()` für wiederkehrende Muster.
- **Konkurrierende Modus-Eigentümer.** Wählen Sie den Settings-Store, eine kontrollierte übergeordnete Komponente
  oder native Website-Persistenz; fügen Sie keine eigenen Storage-/Media-Listener pro Site hinzu.
- **Geschwister-Selektoren `:not(:first-of-type)` / `:nth-of-type`
  in `styleOverrides`.** MUI v9 hat das veraltete Of-Type-Muster
  zugunsten expliziter Positionsklassen aufgegeben
  (`firstButton` / `middleButton` / `lastButton` bei
  `ToggleButtonGroup`, ähnliche Tags bei anderen gruppierten
  Komponenten). Die Of-Type-Form greift stillschweigend daneben, sobald
  Konsumenten Wrapper-Elemente oder Fragmente hinzufügen; Child-Position
  (`:first-child` / `:last-child` / `:nth-child`) ist der
  allgemeine Ersatz, wenn keine Positionsklasse existiert.
- **`forwardRef`-Wrapper im Komponentencode.** React 19
  reicht `ref` automatisch über Props weiter – deklarieren Sie
  `ref?: Ref<HTMLElement>` im Props-Interface und verwenden Sie
  es direkt. Kein `forwardRef`, kein nachträgliches `displayName`.

## Icon-Familien für Anwendungen {#application-icon-families}

`PrismIconProvider` aus `@omnitron-dev/prism/icons` stellt ein semantisches Icon-Set
für Layouts, Editoren, Graphen und MUI-Slots bereit, einschließlich Portals. Seine `icons`-Prop
akzeptiert ein partielles `PrismIconSet`; fehlende Slots behalten das übergeordnete oder gebündelte Icon bei.
Verwenden Sie `Record<PrismIconName, PrismIconComponent>` für eine Compile-Time-Abdeckung jedes
Slots und `prismIconNames` zur Aufzählung. Übergebene Komponenten akzeptieren
`SvgIconProps`, leiten die SVG-Ref weiter und wahren die MUI-Barrierefreiheitssemantik.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Die Anwendung stellt ihre Grafiken bereit und lizenziert sie. Der Provider ruft keine
Icons ab und ersetzt kein gerendertes DOM. MUI-Slots auf Komponentenebene und explizite Icon-Props
haben Vorrang; verschachtelte Provider erben das äußere Set.

## Siehe auch {#see-also}

- [Komponentenkatalog](./components.md) — über diese Tokens gestaltete Komponenten
- [Layouts](./layouts.md) — `<DashboardLayout>` liest die Dichte
- [Hook-Katalog](./hooks-catalog.md) — `useSettingsStore`, Theme-bewusste Hooks
- [MUI-v9-Theming-Dokumentation](https://mui.com/material-ui/customization/theming/) — zugrunde liegende Grundlage
