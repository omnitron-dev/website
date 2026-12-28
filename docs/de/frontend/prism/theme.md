---
sidebar_position: 7
id: "de/frontend/prism/theme"
slug: "/de/docs/frontend/prism/theme"
title: "Design-Theme"
description: "Farbpalette, Typografie, Schatten, Dark Mode und Presets."
locale: "de"
canonicalId: "frontend/prism/theme"
canonicalSha256: "f22ea63bcdecddf8"
---

# Design-Theme {#theme}

Das Theme von Prism basiert auf dem Theme von MUI v9 zuzüglich Erweiterungen (benutzerdefinierte Schatten, Dichte-Tokens, Marken-Presets, Überschreibung der Primärfarbe zur Runtime). Die Factory ist `createPrismTheme` — sie erstellt aus einer kleinen Auswahl übergeordneter Optionen ein vollständiges MUI-Theme.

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

> Die meisten Apps rufen `createPrismTheme` nie direkt auf — `<PrismProvider>`
> erstellt das Theme automatisch aus dem Settings-Store für Sie. Greifen Sie auf die Factory
> zurück, wenn Sie ein Theme außerhalb von React benötigen (SSR, Storybook, Tests).

## Farbpalette {#palette}

`createPrismTheme` akzeptiert kein rohes MUI-`palette`-Objekt. Stattdessen wählen Sie ein `preset` sowie (optional) eine `primaryColor`, und Prism erstellt die vollständige Farbpalette — einschließlich heller und dunkler Farbschemata sowie Channel-Varianten — für Sie. Die resultierende `theme.palette` ist eine Standard-MUI-Palette:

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

Um die Markenfarbe festzulegen, übergeben Sie `primaryColor: '#7c4dff'` — Prism leitet daraus die hellen und dunklen Abstufungen sowie den Kontrasttext ab. Für weitergehende Anpassungen können Sie rohe MUI-Optionen über die Option `overrides` durchreichen (`createPrismTheme({ overrides: { palette: { … } } })`).

### Semantische Farb-Tokens {#semantic-colour-tokens}

Vermeiden Sie Hex-Codes im App-Code — verwenden Sie stattdessen Theme-Tokens:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

Dadurch funktioniert der Dark Mode automatisch weiter und Sie können das Design anpassen, ohne den Komponentencode anzufassen.

### Lesbare Statusflächen {#readable-status-surfaces}

Standard- und Soft-Alerts, Soft-Chips sowie Soft-Labels teilen sich eine gemeinsame Kontrast-Richtlinie. Prism vergleicht die semantischen Farbtöne mit ihrer halbtransparenten Füllung über `background.paper` und wählt nach Möglichkeit einen Ton mit mindestens 4,5:1 Kontrast aus. Dabei bleibt das Farb-Token erhalten und es werden Regeln für beide Schemata ausgegeben, sodass benutzerdefinierte CSS-Variablenpräfixe sowie das Live-Umschalten zwischen Hell und Dunkel weiterhin funktionieren. Dies gilt auch für MUI-`Alert`- und `Chip`-Komponenten, die direkt unter `PrismProvider` oder `createPrismTheme` verwendet werden.

Benutzerdefinierte Paletten können entweder gewöhnliche MUI-Tonrollen oder die invertierte dunkle Skala von Prism verwenden. Wenn keiner der bereitgestellten Farbtöne lesbar ist oder eine Farbe erst vom Browser aufgelöst werden kann, greift Prism auf `text.primary` zurück. Invertierte Labels verwenden die weiße Fläche des Themes und grauen Text als Fallback. Vom Browser aufgelöste Farben, benutzerdefinierte übergeordnete Hintergründe und `sx`-Überschreibungen der Anwendung erfordern weiterhin Kontrastprüfungen in der fertigen UI; die Berechnung geht von einem deckenden `background.paper` unter der halbtransparenten Füllung aus.

Das `color`-Prop eines Alerts überschreibt dessen Erscheinungsbild; `severity` bestimmt weiterhin seine Bedeutung und sein Icon. Beispielsweise verwendet `<Alert severity="warning" color="error">` die Fehlerpalette mit dem Warn-Icon. Nutzen Sie neben der Farbe immer auch Text, um den Zustand zu erklären.

## Typografie {#typography}

Prism definiert drei Schriftfamilien (`typography.fontFamily` in `@omnitron-dev/prism/theme`) und setzt `CreatePrismThemeOptions.fontSize` standardmäßig auf **`16`** px (begrenzt auf `12–20`):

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

Wenden Sie diese über `<Typography>` oder `sx` an:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Abstände {#spacing}

`spacing: 8` bedeutet `theme.spacing(N) === 8 × N` Pixel. Die `sx`-Kurzschreibweise interpretiert Zahlen als Abstandseinheiten:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Konvention: Verwenden Sie Abstandseinheiten (`p: 2`) statt Pixelwerten (`p: '16px'`) — so bleibt der Rhythmus konsistent und anpassbar.

## Form & Schatten {#shape--shadows}

Legen Sie den Basisradius über die Option `borderRadius` (als Pixelzahl) fest — `createPrismTheme({ borderRadius: 8 })`. Er steht auf dem resultierenden MUI-Theme als `theme.shape.borderRadius` zur Verfügung. Schatten nutzen das standardmäßige 25-stufige MUI-`shadows`-Tupel, das von `createShadows(primaryColor?, opacityMultiplier?)` erzeugt wird (zuzüglich `darkShadow` für dunkle Flächen; `PrismTheme` hängt **kein** `customShadows`-Objekt an):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Verwenden Sie `<Paper elevation={N}>` oder `sx={{ boxShadow: 2 }}`, um eine Stufe aus `theme.shadows` auszuwählen. `@omnitron-dev/prism/theme` exportiert außerdem Farb- und Mixin-Hilfsfunktionen, darunter `generateColorScale`, `invertColorScale`, `getContrastRatio`, `getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`, `PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`, `syntaxHighlightStyles` sowie Animations-Keyframes (`spinKeyframes`, `pulseKeyframes`, `shimmerKeyframes`, `fadeInKeyframes`, `slideUpKeyframes`).

## Dark Mode {#dark-mode}

Prism kompiliert beide MUI-Farbschemata. Eine Komponente verwendet CSS-Variablen für Farben und `theme.applyStyles('dark', styles)` für schema-spezifische Regeln; sie sollte ihre gerenderten Styles nicht anhand von `theme.palette.mode` auswählen.

`PrismProvider` unterstützt drei explizite Zuständigkeitsmodelle:

| Zuständigkeit | Provider-Konfiguration | Aktualisieren der Präferenz |
| --- | --- | --- |
| Anwendungseinstellungen | Keine Mode-Props | `usePrismContext().setMode()` oder der Settings-Store |
| Übergeordnete Komponente | `mode` und `onModeChange` | Übergeordnete Komponente aktualisiert das kontrollierte Prop |
| Website-Präferenz | `modeStorageKey` und optional `defaultMode` | `usePrismContext().setMode()`; natives MUI speichert und synchronisiert sie |

Kombinieren Sie `mode` nicht mit `modeStorageKey`. Eine kontrollierte Auswahl schreibt niemals in den globalen Prism-Settings-Store. Die Präferenz ist `light`, `dark` oder `system`; `theme.palette.mode` ist die aufgelöste Palette. `toggleMode()` wählt die entgegengesetzte aufgelöste Palette, während `setMode('system')` die Synchronisierung mit dem Betriebssystem wiederherstellt.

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

`PrismProvider` akzeptiert ein `appearance`-Prop für Formulare, in denen Benutzer eine Änderung an Farbe, Kontrast, Preset oder Schriftgröße vor dem Klick auf **Save** in der Vorschau sehen möchten. Halten Sie den Entwurf im Formular. Übergeben Sie nur die Felder, die in der Vorschau angezeigt werden sollen, und übergeben Sie `mode` separat, wenn Hell oder Dunkel getestet wird. **Cancel** verwirft den Entwurf und stellt das gespeicherte Erscheinungsbild wieder her. Ein Neuladen der Seite verwirft den Entwurf ebenfalls.

Um eine Remote-Präferenz zu speichern, warten Sie, bis der Server den Entwurf akzeptiert hat, und übernehmen Sie dann die bestätigten Werte mit `useSettingsStore.getState().updateSettings(values)`. Schlägt das Speichern fehl, halten Sie den Entwurf für einen erneuten Versuch bereit. [Provider-Implementierung](https://github.com/omnitron-dev/omni/blob/v0.4.41/packages/prism/src/core/provider.tsx)

### Vermeidung von Flash-of-Wrong-Theme (SSR) {#flash-of-wrong-theme-prevention-ssr}

Verwenden Sie im Server-Layout und im Client-Baum dieselbe `PrismProvider`-Konfiguration (`modeStorageKey` und `defaultMode`) und rendern Sie `PrismThemeScript` vor sichtbaren Inhalten. Es nutzt `InitColorSchemeScript` von MUI und den tatsächlichen Selektor des Providers; fügen Sie keinen separaten Site-Bootstrap, Storage-Listener oder eine zusätzliche CSS-Palette hinzu.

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

Beide Paletten sind im statischen HTML vorhanden. Das kleine Initial-Skript wählt die gespeicherte Präferenz aus, bevor React geladen wird. Ein expliziter `system`-Standardwert gibt zudem ein CSS-Media-Fallback für Leser ohne JavaScript oder Storage-Zugriff aus. Explizite Hell-/Dunkel-Präferenzen und erzwungene Modi haben Vorrang. Das Skript akzeptiert eine CSP-`nonce`; wenn es außerhalb eines Providers gerendert wird, übergeben Sie das passende `attribute`.

In einem sammelnden Renderer wie Lumen stellt Prism außerdem eine Canvas-Regel mit niedriger Priorität für den Standard-Klassen- oder Datenattribut-Selektor bereit. Bei einem literalen Palettenhintergrund kann der Browser den gespeicherten Modus noch vor dem Eintreffen externer CSS-Dateien zeichnen. Ein als CSS-Variable definierter Hintergrund benötigt weiterhin seine Definition. Erlauben Sie dieselbe Nonce sowohl in der Skript- als auch in der Style-Richtlinie. Die eigenen Styles der Website haben Vorrang.

Um den First Paint zu überprüfen, wählen Sie Dark auf einem System mit Light-Einstellung, verzögern Sie externes CSS und laden Sie die Seite neu. Prüfen Sie den Dokumenthintergrund, bevor das erste Client-Modul ausgeführt wird. Wiederholen Sie den Vorgang mit umgekehrten Präferenzen sowie mit ausgewähltem System-Modus.

Für eine anwendungsspezifische Palette übergeben Sie `themeOverrides={({ mode }) => ({ palette: ... })}`. Die Factory wertet diesen Callback für **beide** konkreten Modi aus, niemals für `system`. Halten Sie gemeinsame Typografie- und Komponentendefinitionen unabhängig vom Modus dieses Callbacks. Komponenten-Styles verwenden `theme.vars` und `theme.applyStyles()`, sodass ihr initiales Server- und Client-Markup stabil bleibt.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Presets {#presets}

Vorkonfigurierte Paletten für gängige Ästhetiken. Wählen Sie eine über den Namen in der Option `preset` aus:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Verfügbare Presets (`PRESET_NAMES`): `default-light`, `default-dark`, `luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`, `minimal`. Jedes Preset bietet aufeinander abgestimmte helle und dunkle Paletten. Seine visuelle Identität ersetzt nicht den gewählten Modus. Wählen Sie ein Preset aus und legen Sie anschließend `primaryColor`, `borderRadius` und `density` darüber.

## Dichte {#density}

Drei Dichtestufen passen Abstände, Typografie und Steuerelementgrößen an:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabellen, Listen, Formulare und Dialoge reagieren automatisch. Nützlich für informationsdichte Admin-Oberflächen.

## Mixins {#mixins}

Wiederverwendbare Style-Helfer (die meisten sind Funktionen, die ein `CSSObject` zurückgeben, das Sie in `sx` spreaden):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Integrierte Mixins (Schlüssel auf dem `mixins`-Objekt):

| Mixin | Effekt |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Textfüllung mit Farbverlauf |
| `bgGradient({ direction, colors, ... })` | Hintergrund mit linearem Farbverlauf |
| `bgBlur({ blur, color })` | Hintergrundunschärfe (Backdrop Blur) |
| `borderGradient({ color, borderWidth, borderRadius })` | Rahmen mit Farbverlauf |
| `maxLine({ lines, lineHeight })` | Mehrzeilige Kürzung mit Auslassungspunkten |
| `scrollbarStyles(theme, { autoHide: true })` | Native Scrollbar im Theme-Design; bei feinen Zeigern Einblendung bei Hover/Fokus |
| `hideScrollX` / `hideScrollY` | Container mit ausgeblendeter Scrollbar (Objekte) |

(Eigenständige Scrollbar- und Ellipsis-Helfer werden ebenfalls namentlich exportiert:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

## Theme-Überschreibungen für Komponenten {#components-theme-overrides}

Übergeben Sie rohe MUI-Komponenten-Überschreibungen über die Option `overrides`:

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

Nützlich, um projektweite Konventionen durchzusetzen (z. B. „alle Buttons sind `contained`, keine Großbuchstaben“).

## Export von CSS-Variablen {#css-variables-export}

Für Komponenten und CSS rund um einen Prism-Provider verwenden Sie die von MUI ausgegebenen Variablen, wie z. B. `var(--prism-palette-primary-main)`. Sie folgen dem aktiven Farbschema und dem konfigurierten Präfix, ohne dass ein weiterer Theme-Generator erforderlich ist.

`generateCssVariables(theme, config)` projiziert eine einzelne aufgelöste Palette in ein separates Variablen-Dictionary für Nicht-MUI-Konsumenten:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Das Ergebnis ist ein Objekt, kein Stylesheet-String. Im Browser installiert diese API die Projektion außerdem direkt im Dokument. Sie liefert keine gepaarten SSR-Schemata und ersetzt nicht `PrismThemeScript`; führen Sie sie nicht als zweiten Mode-Owner neben dem Provider aus.

## Anti-Patterns {#anti-patterns}

- **Fest einprogrammierte Hex-Farben in Komponenten.** Verwenden Sie `theme.palette.X` / `sx={{ color: 'primary.main' }}`, damit Dark Mode und Theme-Wechsel funktionieren.
- **`px` überall.** Verwenden Sie Abstandseinheiten; für Typografie relative `rem`-Werte.
- **Mehrere `<ThemeProvider>` im Komponentenbaum.** Führt zu verworrener Vererbung und doppelten `CssBaseline`-Regeln.
- **Komponentenweises `styled()` für einmalige Farben.** Bevorzugen Sie `sx` für Einzelfälle; `styled()` für wiederkehrende Muster.
- **Konkurrierende Mode-Owner.** Wählen Sie den Settings-Store, eine kontrollierte übergeordnete Komponente oder native Website-Persistenz; fügen Sie keine eigenen Storage-/Media-Listener pro Seite hinzu.
- **Geschwister-Selektoren `:not(:first-of-type)` / `:nth-of-type` in `styleOverrides`.** MUI v9 hat das veraltete of-type-Muster zugunsten expliziter Positionsklassen (`firstButton` / `middleButton` / `lastButton` bei `ToggleButtonGroup`, ähnliche Klassen bei anderen gruppierten Komponenten) aufgegeben. Die of-type-Form schlägt stillschweigend fehl, sobald Konsumenten Wrapper-Elemente oder Fragmente hinzufügen; Kind-Positionen (`:first-child` / `:last-child` / `:nth-child`) sind der allgemeine Ersatz, wenn keine Positionsklasse existiert.
- **`forwardRef`-Wrapper im Komponentencode.** React 19 reicht `ref` automatisch über Props durch — deklarieren Sie `ref?: Ref<HTMLElement>` im Props-Interface und verwenden Sie es direkt. Kein `forwardRef`, kein nachträgliches `displayName`.

## Gemeinsame Omnitron-Identität — `@omnitron-dev/prism/identity` {#omnitron-identity}

Sowohl die Omnitron Console als auch diese Dokumentationswebsite teilen ihre Paletten-Tokens,
MUI-Theme-Overrides und das Vektor-Markenzeichen über `@omnitron-dev/prism/identity`:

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
| `omnitronTheme({ mode })` | `PrismProvider.themeOverrides`-Callback, der abgestimmte Light-/Dark-MUI-Overrides und `--omni-*`-CSS-Variablen zurückgibt |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Rohe Farb-, Schrift- und Radius-Tokens sowie CSS-Variablen-Map (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Barrierefreies SVG-Markenzeichen mit Unterstützung für `state: 'idle' \| 'loading' \| 'success' \| 'error'` (pausiert Animationen außerhalb des sichtbaren Bereichs oder bei `prefers-reduced-motion`) sowie abgestimmte Marken-Kombination (Brand Lockup) |
| `OmnitronSplash` | Vollflächiger Ladebildschirm (Splash), der auf `OmnitronMark` aufbaut |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Rohe SVG-Pfadgeometrie und statisches SVG-Markup für Favicons oder SSR-Shells |

## Kuratierte UI-Primitive — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` ist der schlanke MUI-v9-Einstiegspunkt von Prism (116
Exporte) für Konsumenten, die gethemte Primitive ohne schwere
Komponenten-Bundles nutzen möchten: Er exportiert `PrismThemeProvider`, `useTheme`, `useMediaQuery`,
`PrismIconProvider`, `Scrollbar`, zentrale MUI-Oberflächen/-Eingabekomponenten (`Box`, `Stack`,
`Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`, …)
sowie lokalisierte Datums-/Zeiteingaben (`PrismDatePicker`, `PrismTimePicker`,
`PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

## Anwendungs-Icon-Familien {#application-icon-families}

`PrismIconProvider` aus `@omnitron-dev/prism/icons` stellt Layouts, Editoren,
Graphen und MUI-Slots – einschließlich Portalen – ein semantisches Icon-Set bereit (`@omnitron-dev/prism/icons`
exportiert außerdem `createPrismIcon`, `DuotoneIcon` und über 45 benannte semantische Icons wie
`AddIcon`, `SearchIcon` und `PanelCollapseIcon`). Seine `icons`-Prop
akzeptiert ein partielles `PrismIconSet`; fehlende Slots behalten das übergeordnete oder mitgelieferte Icon bei.
Verwenden Sie `Record<PrismIconName, PrismIconComponent>`, um jeden Slot zur Compile-Zeit abzudecken,
und `prismIconNames`, um alle Slots aufzulisten. Bereitgestellte Komponenten akzeptieren
`SvgIconProps`, leiten die SVG-Ref weiter und wahren die Barrierefreiheits-Semantik von MUI.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Die Anwendung stellt ihre Grafiken selbst bereit und lizenziert sie. Der Provider lädt keine
Icons nach und ersetzt kein gerendertes DOM. MUI-Slots auf Komponentenebene und explizite Icon-Props
haben Vorrang; verschachtelte Provider erben das äußere Set.

## Siehe auch {#see-also}

- [Komponentenkatalog](./components.md) — Komponenten, die über diese Tokens gethemt werden
- [Layouts](./layouts.md) — `<DashboardLayout>` liest die Dichte aus
- [Hooks-Katalog](./hooks-catalog.md) — `useSettingsStore`, Theme-bewusste Hooks
- [MUI-v9-Theming-Dokumentation](https://mui.com/material-ui/customization/theming/) — zugrunde liegende Basis
