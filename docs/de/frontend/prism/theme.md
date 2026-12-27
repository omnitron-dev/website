---
sidebar_position: 7
id: "de/frontend/prism/theme"
slug: "/de/docs/frontend/prism/theme"
title: "Theme-System"
description: "Farbpalette, Typografie, Schatten, Dark Mode und Presets."
locale: "de"
canonicalId: "frontend/prism/theme"
canonicalSha256: "89a34b634b855a88"
---

# Theme-System {#theme}

Das Theme von Prism basiert auf dem Theme von MUI v9 zuzüglich Erweiterungen (benutzerdefinierte Schatten, Dichte-Tokens, Marken-Presets, Runtime-Überschreibung der Primärfarbe). Die Factory ist `createPrismTheme` – sie erstellt aus einer kleinen Auswahl übergeordneter Optionen ein vollständiges MUI-Theme.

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
> erstellt das Theme automatisch anhand des Einstellungs-Stores für Sie. Greifen Sie auf
> die Factory zurück, wenn Sie ein Theme außerhalb von React benötigen (SSR, Storybook, Tests).

## Farbpalette {#palette}

`createPrismTheme` akzeptiert kein rohes MUI-`palette`-Objekt. Stattdessen wählen Sie
ein `preset` und (optional) eine `primaryColor`, und Prism erstellt die vollständige
Palette – einschließlich Light-/Dark-Farbschemata und Kanalvarianten – für Sie. Die
resultierende `theme.palette` ist eine Standard-MUI-Palette:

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
daraus die hellen und dunklen Abstufungen sowie den Kontrasttext ab. Für weitergehende
Anpassungen übergeben Sie rohe MUI-Optionen über die Option `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Semantische Farb-Tokens {#semantic-colour-tokens}

Vermeiden Sie Hex-Codes im Anwendungscode – verwenden Sie Theme-Tokens:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Dadurch funktioniert der Dark Mode automatisch weiter und Sie können das Erscheinungsbild
anpassen, ohne Komponentencode anzufassen.

### Lesbare Statusflächen {#readable-status-surfaces}

Standard- und Soft-Alerts, Soft-Chips sowie Soft-Labels teilen sich eine gemeinsame
Kontrast-Policy. Prism vergleicht die semantischen Farbtöne mit ihrer transluzenten
Füllung über `background.paper` und wählt – sofern verfügbar – einen Farbton mit einem
Kontrastverhältnis von mindestens 4,5:1. Dabei bleibt das Farb-Token erhalten und es werden
Regeln für beide Schemata ausgegeben, sodass benutzerdefinierte CSS-Variablenpräfixe und
das dynamische Umschalten zwischen Light und Dark weiterhin funktionieren. Dies gilt auch
für MUI-`Alert`- und `Chip`-Komponenten, die direkt unter `PrismProvider` oder
`createPrismTheme` verwendet werden.

Benutzerdefinierte Paletten können entweder reguläre MUI-Tonwertrollen oder die invertierte
dunkle Skala von Prism verwenden. Wenn keiner der bereitgestellten Farbtöne lesbar ist oder
eine Farbe erst vom Browser aufgelöst werden kann, verwendet Prism `text.primary`.
Invertierte Labels nutzen die weiße Fläche des Themes und greifen auf grauen Text als
Fallback zurück. Vom Browser aufgelöste Farben, benutzerdefinierte übergeordnete
Hintergründe und `sx`-Überschreibungen der Anwendung müssen in der fertigen UI weiterhin
auf Kontrast geprüft werden; die Berechnung geht von einem opaken `background.paper` unter
der transluzenten Füllung aus.

Die `color`-Prop eines Alerts überschreibt dessen Darstellung; `severity` bestimmt
weiterhin die Bedeutung und das Icon. Beispielsweise verwendet
`<Alert severity="warning" color="error">` die Fehler-Palette zusammen mit dem
Warn-Icon. Nutzen Sie neben der Farbe auch Text, um den Zustand zu erläutern.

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

`spacing: 8` bedeutet `theme.spacing(N) === 8 × N` Pixel. Die Kurzschreibweise in
`sx` interpretiert Zahlen als Abstandseinheiten:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Konvention: Verwenden Sie die Abstandseinheit (`p: 2`) anstelle von Pixelwerten
(`p: '16px'`) – so bleibt der Rhythmus konsistent und zentral anpassbar.

## Form und Schatten {#shape--shadows}

Legen Sie den Basisradius über die Option `borderRadius` (als Pixelzahl) fest –
`createPrismTheme({ borderRadius: 8 })`. Dieser Wert steht im erzeugten MUI-Theme
als `theme.shape.borderRadius` zur Verfügung. Schatten werden automatisch für Sie generiert:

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

Verwenden Sie `<Paper elevation={N}>` für `shadows` und `boxShadow: 'customShadows.z4'`
über `sx` für die benutzerdefinierten Varianten.

## Dark Mode {#dark-mode}

Prism kompiliert beide MUI-Farbschemata. Eine Komponente verwendet CSS-Variablen für
Farben und `theme.applyStyles('dark', styles)` für schemaspezifische Regeln; sie sollte
ihre gerenderten Styles nicht anhand von `theme.palette.mode` auswählen.

`PrismProvider` unterstützt drei explizite Ownership-Modelle:

| Eigentümer | Provider-Konfiguration | Aktualisieren der Präferenz |
| --- | --- | --- |
| Anwendungseinstellungen | Keine Mode-Props | `usePrismContext().setMode()` oder der Einstellungs-Store |
| Übergeordnete Komponente | `mode` und `onModeChange` | Übergeordnete Komponente aktualisiert die kontrollierte Prop |
| Website-Präferenz | `modeStorageKey` und optional `defaultMode` | `usePrismContext().setMode()`; natives MUI persistiert und synchronisiert sie |

Kombinieren Sie `mode` nicht mit `modeStorageKey`. Eine kontrollierte Auswahl schreibt
niemals in den globalen Prism-Einstellungs-Store. Die Präferenz lautet `light`, `dark`
oder `system`; `theme.palette.mode` ist die aufgelöste Palette. `toggleMode()` wählt die
entgegengesetzte aufgelöste Palette, während `setMode('system')` die Übernahme der
Betriebssystemeinstellung wiederherstellt.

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

`PrismProvider` akzeptiert eine `appearance`-Prop für Formulare, in denen Änderungen an
Farbe, Kontrast, Preset oder Schriftgröße vor dem Klick auf **Save** in der Vorschau
betrachtet werden sollen. Halten Sie den Entwurf im Formular. Übergeben Sie nur die
Felder, die in der Vorschau angezeigt werden sollen, und übergeben Sie `mode` separat,
wenn Light oder Dark vorgeprüft wird. **Cancel** verwirft den Entwurf und stellt das
gespeicherte Erscheinungsbild wieder her. Ein Neuladen der Seite verwirft den Entwurf
ebenfalls.

Um eine Remote-Präferenz zu speichern, warten Sie, bis der Server den Entwurf akzeptiert,
und übernehmen Sie die bestätigten Werte anschließend mit
`useSettingsStore.getState().updateSettings(values)`. Schlägt das Speichern fehl, behalten
Sie den Entwurf für einen erneuten Versuch bei. [Provider-Implementierung](https://github.com/omnitron-dev/omni/blob/v0.4.40/packages/prism/src/core/provider.tsx)

### Vermeidung eines Flash-of-Wrong-Theme (SSR) {#flash-of-wrong-theme-prevention-ssr}

Verwenden Sie im Server-Layout und im Client-Tree dieselbe `PrismProvider`-Konfiguration
(`modeStorageKey` und `defaultMode`) und rendern Sie `PrismThemeScript` vor sichtbaren
Inhalten. Es nutzt `InitColorSchemeScript` von MUI und den tatsächlichen Selektor des
Providers; fügen Sie keinen separaten Site-Bootstrap, Storage-Listener oder eine eigene
CSS-Palette hinzu.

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

Beide Paletten sind im statischen HTML vorhanden. Das kleine Initialskript wählt die
gespeicherte Präferenz aus, bevor React geladen wird. Ein expliziter Standardwert `system`
gibt zusätzlich einen CSS-Media-Fallback für Leser ohne JavaScript oder Storage-Zugriff
aus. Explizite Light-/Dark-Präferenzen sowie erzwungene Modi haben Vorrang. Das Skript
akzeptiert eine CSP-`nonce`; wenn es außerhalb eines Providers gerendert wird, übergeben
Sie das passende `attribute`.

In einem sammelnden Renderer wie Lumen stellt Prism außerdem eine Canvas-Regel mit
niedriger Priorität für den Standard-Klassen- oder Datenattribut-Selektor bereit. Bei
einem literalen Palettenhintergrund kann der Browser den gespeicherten Modus bereits vor
dem Eintreffen von externem CSS zeichnen. Ein Hintergrund, der als CSS-Variable angegeben
ist, benötigt weiterhin deren Definition. Erlauben Sie dieselbe Nonce sowohl in den
Script- als auch in den Style-Policies. Die eigenen Styles der Website haben Vorrang.

Um den First Paint zu überprüfen, wählen Sie Dark auf einem System mit Light-Einstellung,
verzögern Sie externes CSS und laden Sie die Seite neu. Prüfen Sie den Dokumenthintergrund,
bevor das erste Client-Modul ausgeführt wird. Wiederholen Sie dies mit umgekehrten
Präferenzen sowie mit ausgewähltem `system`.

Für eine anwendungsspezifische Palette übergeben Sie
`themeOverrides={({ mode }) => ({ palette: ... })}`. Die Factory wertet diesen Callback
für **beide** konkreten Modi aus, niemals für `system`. Halten Sie allgemeine Typografie-
und Komponentendefinitionen unabhängig vom Modus dieses Callbacks. Komponenten-Styles
verwenden `theme.vars` und `theme.applyStyles()`, sodass ihr initiales Server- und
Client-Markup stabil bleibt.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Presets {#presets}

Feinabgestimmte Paletten für gängige Ästhetiken. Wählen Sie eines namentlich über die
Option `preset` aus:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Verfügbare Presets (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Jedes Preset stellt gepaarte Light- und Dark-Paletten bereit. Seine visuelle
Identität ersetzt nicht den ausgewählten Modus. Wählen Sie ein Preset und legen Sie
anschließend `primaryColor`, `borderRadius` und `density` darüber.

## Dichte {#density}

Drei Dichtestufen passen Abstände + Typografie + Steuerelementgrößen an:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabellen, Listen, Formulare und Dialoge reagieren automatisch. Nützlich für
informationsdichte Admin-Oberflächen.

## Mixins {#mixins}

Wiederverwendbare Style-Helfer (die meisten sind Funktionen, die ein `CSSObject`
zurückgeben, das Sie in `sx` per Spread einfügen):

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
| `bgBlur({ blur, color })` | Backdrop-Blur |
| `borderGradient({ color, borderWidth, borderRadius })` | Rahmen mit Farbverlauf |
| `maxLine({ lines, lineHeight })` | Mehrzeilige Kürzung mit Auslassungspunkten |
| `scrollbarStyles(theme, { autoHide: true })` | Native Theme-Bildlaufleiste; Einblendung bei Hover/Fokus auf präzisen Zeigegeräten |
| `hideScrollX` / `hideScrollY` | Container mit ausgeblendeter Bildlaufleiste (Objekte) |

(Eigenständige Helfer für Bildlaufleisten/Auslassungspunkte werden ebenfalls namentlich
exportiert: `customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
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

Nützlich zur Durchsetzung projektweiter Konventionen (z. B. „alle Buttons sind
`contained`, keine Großschreibung“).

## Export von CSS-Variablen {#css-variables-export}

Verwenden Sie für Komponenten und CSS rund um einen Prism-Provider die von MUI
ausgegebenen Variablen wie `var(--prism-palette-primary-main)`. Diese folgen ohne einen
weiteren Theme-Generator dem aktiven Farbschema und dem konfigurierten Präfix.

`generateCssVariables(theme, config)` projiziert eine einzelne aufgelöste Palette in ein
separates Variablen-Wörterbuch für Nicht-MUI-Konsumenten:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Das Ergebnis ist ein Objekt, kein Stylesheet-String. Im Browser installiert diese API die
Projektion zudem im Dokument. Sie stellt keine gepaarten SSR-Schemata bereit und ersetzt
nicht `PrismThemeScript`; führen Sie sie nicht als zweiten Mode-Eigentümer neben dem
Provider aus.

## Anti-Patterns {#anti-patterns}

- **Fest codierte Hex-Farben in Komponenten.** Verwenden Sie
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`, damit Dark Mode +
  Theme-Wechsel funktionieren.
- **Überall `px`.** Verwenden Sie Abstandseinheiten und relatives `rem` für
  Typografie.
- **Mehrere `<ThemeProvider>` im Komponentenbaum.** Führt zu verworrener
  Vererbung und doppelten Snackbar-Hosts.
- **Komponentenspezifisches `styled()` für einmalige Farben.** Bevorzugen Sie `sx`
  für Einzelfälle und `styled()` für wiederkehrende Muster.
- **Konkurrierende Mode-Eigentümer.** Entscheiden Sie sich für den Einstellungs-Store,
  eine kontrollierte übergeordnete Komponente oder native Website-Persistenz; fügen Sie
  keine seitenspezifischen Storage-/Media-Listener hinzu.
- **Geschwister-Selektoren `:not(:first-of-type)` / `:nth-of-type`
  in `styleOverrides`.** MUI v9 hat das veraltete of-type-Muster zugunsten
  expliziter Positionsklassen aufgegeben (`firstButton` / `middleButton` /
  `lastButton` bei `ToggleButtonGroup`, ähnliche Kennzeichnungen bei anderen
  gruppierten Komponenten). Die of-type-Variante greift stillschweigend daneben,
  sobald Konsumenten Wrapper-Elemente oder Fragmente hinzufügen; Child-Position
  (`:first-child` / `:last-child` / `:nth-child`) ist der allgemeine Ersatz,
  wenn keine Positionsklasse existiert.
- **`forwardRef`-Wrapper im Komponentencode.** React 19 reicht `ref` automatisch
  über Props durch – deklarieren Sie `ref?: Ref<HTMLElement>` im Props-Interface
  und verwenden Sie es direkt. Kein `forwardRef`, kein nachträgliches `displayName`.

## Gemeinsame Omnitron-Identität — `@omnitron-dev/prism/identity` {#omnitron-identity}

Sowohl die Omnitron Console als auch diese Dokumentations-Website teilen sich ihre
Paletten-Tokens, MUI-Theme-Überschreibungen und das Vektor-Markenzeichen über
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
| `omnitronTheme({ mode })` | `PrismProvider.themeOverrides`-Callback, der gepaarte Light-/Dark-MUI-Überschreibungen und `--omni-*`-CSS-Variablen zurückgibt |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Rohe Farb-, Schriftart- und Radius-Tokens sowie CSS-Variablen-Map (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Barrierefreies SVG-Markenzeichen mit Unterstützung für `state: 'idle' \| 'loading' \| 'success' \| 'error'` (pausiert Animationen außerhalb des sichtbaren Bereichs oder bei `prefers-reduced-motion`) sowie gepaarter Marken-Lockup |
| `OmnitronSplash` | Vollflächiger Lade-Splash auf Basis von `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Rohe SVG-Pfadgeometrie und statisches SVG-Markup für Favicons oder SSR-Shells |

## Anwendungs-Icon-Familien {#application-icon-families}

`PrismIconProvider` aus `@omnitron-dev/prism/icons` stellt Layouts, Editoren,
Graphen und MUI-Slots – einschließlich Portals – ein semantisches Icon-Set bereit.
Sein `icons`-Prop akzeptiert ein partielles `PrismIconSet`; fehlende Slots behalten
das übergeordnete oder gebündelte Icon bei. Verwenden Sie
`Record<PrismIconName, PrismIconComponent>` für eine vollständige Abdeckung aller
Slots zur Kompilierzeit und `prismIconNames`, um sie aufzuzählen. Übergebene
Komponenten akzeptieren `SvgIconProps`, leiten die SVG-Ref weiter und wahren die
MUI-Barrierefreiheitssemantik.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Die Anwendung stellt ihre eigenen Grafiken bereit und lizenziert sie. Der Provider
lädt keine Icons nach und ersetzt kein gerendertes DOM. MUI-Slots auf Komponentenebene
sowie explizite Icon-Props haben Vorrang; verschachtelte Provider erben das äußere Set.

## Siehe auch {#see-also}

- [Komponentenkatalog](./components.md) — Komponenten, deren Theme über diese Tokens gestaltet wird
- [Layouts](./layouts.md) — `<DashboardLayout>` liest die Dichte aus
- [Hooks-Katalog](./hooks-catalog.md) — `useSettingsStore`, Theme-bewusste Hooks
- [MUI v9 Theming-Dokumentation](https://mui.com/material-ui/customization/theming/) — zugrunde liegende Basis
