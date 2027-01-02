---
sidebar_position: 7
id: "de/frontend/prism/theme"
slug: "/de/docs/frontend/prism/theme"
title: "Design-Theme"
description: "Farbpalette, Typografie, Schatten, Dunkelmodus und Voreinstellungen."
locale: "de"
canonicalId: "frontend/prism/theme"
canonicalSha256: "7f9da457fa62b672"
---

# Design-Theme {#theme}

Das Theme von Prism basiert auf dem Theme von MUI v9 und ergänzt es um Erweiterungen (benutzerdefinierte Schatten, Dichte-Tokens, Marken-Presets, Runtime-Überschreibung der Primärfarbe). Die Factory-Funktion lautet `createPrismTheme` – sie erstellt aus wenigen übergeordneten Optionen ein vollständiges MUI-Theme.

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

> Die meisten Anwendungen rufen `createPrismTheme` nicht direkt auf – `<PrismProvider>`
> erstellt das Theme automatisch aus dem Settings-Store für Sie. Greifen Sie auf die Factory-Funktion
> zurück, wenn Sie ein Theme außerhalb von React benötigen (SSR, Storybook, Tests). Um zu vermeiden,
> dass jeder `@mui/material/locale`-Katalog gebündelt wird, übergeben Sie ein bestimmtes MUI-`Localization`-Objekt
> über `<PrismProvider muiLocale={enUS}>` (unterstützt sowohl von `@omnitron-dev/prism/core` als auch
> von `/core/ltr`, Standardwert ist `enUS`) oder rufen Sie `createPrismThemeWithLocale(locale, options)`
> aus `@omnitron-dev/prism/theme` auf (das stringbasierte `createPrismTheme({ locale })` behält das
> vollständige Locale-Register bei).

## Farbpalette {#palette}

`createPrismTheme` akzeptiert kein rohes MUI-`palette`-Objekt. Stattdessen wählen Sie ein `preset`
und (optional) eine `primaryColor`, und Prism erstellt die vollständige Farbpalette – einschließlich
heller/dunkler Farbschemata und Kanalvarianten – für Sie. Das resultierende `theme.palette` ist
eine reguläre MUI-Palette:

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

Um die Markenfarbe festzulegen, übergeben Sie `primaryColor: '#7c4dff'` – Prism leitet daraus die
hellen und dunklen Abstufungen sowie die Kontrasttextfarbe ab. Für weitergehende Anpassungen übergeben
Sie rohe MUI-Optionen über die Option `overrides`
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Semantische Farb-Tokens {#semantic-colour-tokens}

Vermeiden Sie Hex-Codes im Anwendungscode – verwenden Sie Theme-Tokens:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

So funktioniert der Dunkelmodus automatisch weiter und Sie können das Erscheinungsbild anpassen,
ohne Komponentencode anfassen zu müssen.

### Lesbare Statusflächen {#readable-status-surfaces}

Standard- und Soft-Alerts, Soft-Chips sowie Soft-Labels teilen sich eine gemeinsame Kontrast-Policy.
Prism vergleicht die semantischen Farbtöne mit ihrer transluzenten Füllung, die über
`background.paper` zusammengesetzt (composited) wird, und wählt nach Möglichkeit einen Farbton mit
mindestens 4,5:1 Kontrast. Dabei bleibt das Farb-Token erhalten und es werden Regeln für beide
Schemata ausgegeben, sodass benutzerdefinierte CSS-Variablenpräfixe und ein Live-Wechsel zwischen
Hell und Dunkel weiterhin funktionieren. Dies gilt auch für MUI `Alert` und `Chip`, die direkt unter
`PrismProvider` oder `createPrismTheme` verwendet werden.

Benutzerdefinierte Paletten können entweder gewöhnliche MUI-Tonrollen oder die invertierte dunkle
Skala von Prism verwenden. Wenn keiner der bereitgestellten Farbtöne lesbar ist oder eine Farbe erst
vom Browser aufgelöst werden kann, verwendet Prism `text.primary`. Invertierte Labels nutzen die weiße
Fläche des Themes und einen grauen Text-Fallback. Vom Browser aufgelöste Farben, benutzerdefinierte
übergeordnete Hintergründe und anwendungsspezifische `sx`-Überschreibungen erfordern in der
fertigen UI weiterhin Kontrastprüfungen; die Berechnung geht von einem opaken `background.paper`
unter der transluzenten Füllung aus.

Die `color`-Prop eines Alerts überschreibt dessen Darstellung; `severity` bestimmt weiterhin
seine Bedeutung und das Symbol. Zum Beispiel verwendet `<Alert severity="warning" color="error">`
die Fehler-Palette zusammen mit dem Warnsymbol. Verwenden Sie neben Farben stets auch Text, um
den Zustand zu erläutern.

## Typografie {#typography}

Prism definiert drei Schriftfamilien (`typography.fontFamily` in
`@omnitron-dev/prism/theme`). `createPrismTheme` lässt den MUI-Standardwert
`typography.fontSize` (`14`) unverändert; die `rem`-Skalierung des Root-Elements zur Laufzeit
(`12–20` px, Standard `16`) wird von `useSettingsStore` verwaltet und von `PrismProvider` auf
`<html>` angewendet:

- **`primary`** (Fließtext & UI): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (Überschriften `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (Code & tabellarische Daten): `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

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

Anwendung über `<Typography>` oder `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Abstände {#spacing}

`spacing: 8` bedeutet `theme.spacing(N) === 8 × N` Pixel. Die Kurzschreibweise in `sx`
interpretiert Zahlen als Abstandseinheiten:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Konvention: Verwenden Sie Abstandseinheiten (`p: 2`) statt Pixelwerten
(`p: '16px'`) – das hält den Rhythmus konsistent und zentral anpassbar.

## Form und Schatten {#shape--shadows}

Legen Sie den Basis-Radius über die Option `borderRadius` fest (als Zahl in px) –
`createPrismTheme({ borderRadius: 8 })`. Im resultierenden MUI-Theme erscheint dies als
`theme.shape.borderRadius`. Schatten verwenden das standardmäßige 25-stufige MUI-`shadows`-Tupel,
das von `createShadows(primaryColor?, opacityMultiplier?)` erzeugt wird (zuzüglich
`darkShadow` für dunkle Oberflächen; `PrismTheme` hängt **kein** `customShadows`-Objekt an):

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
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName` und
`syntaxHighlightStyles`.

## Dunkelmodus {#dark-mode}

Prism kompiliert beide MUI-Farbschemata. Eine Komponente verwendet CSS-Variablen für Farben
und `theme.applyStyles('dark', styles)` für schemaspezifische Regeln; sie sollte ihre
gerenderten Styles nicht über `theme.palette.mode` auswählen.

`PrismProvider` unterstützt drei explizite Ownership-Modelle:

| Eigentümer | Provider-Konfiguration | Aktualisieren der Präferenz |
| --- | --- | --- |
| Anwendungseinstellungen | Keine Mode-Props | `usePrismContext().setMode()` oder der Settings-Store |
| Übergeordnete Komponente | `mode` und `onModeChange` | Übergeordnete Komponente aktualisiert die kontrollierte Prop |
| Website-Präferenz | `modeStorageKey` und optional `defaultMode` | `usePrismContext().setMode()`; natives MUI persistiert und synchronisiert sie |

Kombinieren Sie `mode` nicht mit `modeStorageKey`. Eine kontrollierte Auswahl schreibt niemals
in den globalen Prism-Settings-Store. Die Präferenz ist `light`, `dark` oder `system`;
`theme.palette.mode` ist die aufgelöste Palette. `toggleMode()` wählt die entgegengesetzte
aufgelöste Palette, während `setMode('system')` die Übernahme der Betriebssystem-Einstellung
wiederherstellt.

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

`PrismProvider` akzeptiert eine `appearance`-Prop für Formulare, in denen Benutzer eine Änderung an
Farbe, Kontrast, Preset oder Schriftgröße ansehen möchten, bevor sie auf **Save** klicken. Belassen Sie
den Entwurf im Formular. Übergeben Sie nur die Felder, die in der Vorschau angezeigt werden sollen, und
übergeben Sie `mode` separat, wenn Sie den hellen oder dunklen Modus testen. **Cancel** verwirft den
Entwurf und stellt das gespeicherte Erscheinungsbild wieder her. Ein Neuladen der Seite verwirft den
Entwurf ebenfalls.

Um eine Präferenz serverseitig zu speichern, warten Sie, bis der Server den Entwurf akzeptiert hat, und
übernehmen Sie anschließend die bestätigten Werte mit `useSettingsStore.getState().updateSettings(values)`.
Schlägt das Speichern fehl, halten Sie den Entwurf für einen erneuten Versuch bereit. [Provider-Implementierung](https://github.com/omnitron-dev/omni/blob/v0.4.47/packages/prism/src/core/provider-root.tsx)

### Fester LTR-Provider ohne RTL-Bundle (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Links-nach-rechts-Anwendungen (LTR), die zur Laufzeit keine RTL-Umschaltung benötigen, können
`PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`,
`createPrismSsrThemeScope`, `PrismContext` und `usePrismContext` aus
`@omnitron-dev/prism/core/ltr` statt aus `@omnitron-dev/prism/core` importieren. Der LTR-Einstiegspunkt
teilt sich denselben Emotion-Cache, dieselben Paletten, Baseline und Lokalisierung, ohne
`stylis-plugin-rtl` zu importieren:

- `features.rtl` wird auf `false` erzwungen und `theme.direction` bleibt `'ltr'`.
- `defaultSettings.direction` wird ignoriert und `setDirection()` wird zu einer No-op-Funktion,
  sodass eine zuvor im Storage gespeicherte RTL-Präferenz unberührt bleibt und nicht überschrieben wird.
- Importieren Sie `@omnitron-dev/prism/core/ltr` konsistent in allen Server- und Client-Einstiegspunkten;
  wird der vollständige Einstiegspunkt `@omnitron-dev/prism/core` irgendwo im selben Bundle importiert,
  gelangt `stylis-plugin-rtl` wieder ins Bundle.

### Flackern des falschen Themes verhindern (SSR) {#flash-of-wrong-theme-prevention-ssr}

Verwenden Sie dieselbe `PrismProvider`-Konfiguration (`modeStorageKey` und `defaultMode`)
im Server-Layout und im Client-Baum, und rendern Sie `PrismThemeScript` vor sichtbaren Inhalten.
Es nutzt `InitColorSchemeScript` von MUI sowie den tatsächlichen Selektor des Providers; fügen Sie
kein separates Site-Bootstrap, keinen Storage-Listener und keine eigene CSS-Palette hinzu.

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

Beide Paletten sind im statischen HTML vorhanden. Das kleine Initial-Skript wählt die gespeicherte
Präferenz aus, bevor React geladen wird. Ein expliziter `system`-Standardwert gibt zudem einen
CSS-Media-Fallback für Clients ohne JavaScript oder Storage-Zugriff aus. Explizite Hell-/Dunkel-Präferenzen
und erzwungene Modi haben Vorrang. Das Skript akzeptiert eine CSP-`nonce`; wenn es außerhalb eines
Providers gerendert wird, übergeben Sie das passende `attribute`.

In einem sammelnden Renderer wie Lumen stellt Prism außerdem eine Canvas-Regel mit niedriger Priorität
für den Standard-Klassen- oder Datenattribut-Selektor bereit. Mit einem literalen Paletten-Hintergrund
kann der Browser den gespeicherten Modus bereits zeichnen, bevor externes CSS eintrifft. Ein als
CSS-Variable definierter Hintergrund benötigt weiterhin seine Definition. Erlauben Sie dieselbe Nonce
sowohl in der Script- als auch in der Style-Policy. Die eigenen Styles der Website haben Vorrang.

Um den First Paint zu überprüfen, wählen Sie Dunkel auf einem System mit hellem Modus, verzögern
Sie das externe CSS und laden Sie die Seite neu. Prüfen Sie den Dokumenthintergrund, bevor das erste
Client-Modul ausgeführt wird. Wiederholen Sie dies mit umgekehrten Präferenzen sowie mit ausgewähltem
System-Modus.

Für eine anwendungsspezifische Palette übergeben Sie `themeOverrides={({ mode }) => ({ palette: ... })}`.
Die Factory wertet diesen Callback für **beide** konkreten Modi aus, niemals für `system`.
Halten Sie allgemeine Typografie- und Komponentendefinitionen unabhängig vom Modus dieses Callbacks.
Komponenten-Styles verwenden `theme.vars` und `theme.applyStyles()`, sodass das initiale Server- und
Client-Markup stabil bleibt.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Voreinstellungen {#presets}

Vorkonfigurierte Paletten für gängige Ästhetiken. Wählen Sie eine Voreinstellung über ihren Namen
mit der Option `preset` aus:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Verfügbare Presets (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Jedes Preset bietet aufeinander abgestimmte helle und dunkle Paletten. Seine visuelle
Identität ersetzt nicht den gewählten Modus. Wählen Sie ein Preset und legen Sie anschließend
`primaryColor`, `borderRadius` und `density` darüber.

## Darstellungsdichte {#density}

Drei Dichte-Stufen passen Abstände, Typografie und Größe der Steuerelemente an:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tabellen, Listen, Formulare und Dialoge reagieren automatisch. Nützlich für informationsdichte
Admin-Oberflächen.

## Mixins {#mixins}

Wiederverwendbare Style-Hilfsfunktionen (die meisten geben ein `CSSObject` zurück, das Sie in `sx`
spreaden):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Integrierte Mixins (Schlüssel auf dem `mixins`-Objekt):

| Mixin | Wirkung |
| --- | --- |
| `textGradient(direction, ...colors)` | Textfüllung mit Farbverlauf |
| `bgGradient({ direction, colors, ... })` | Linearer Farbverlauf als Hintergrund |
| `bgBlur({ blur, color })` | Backdrop-Blur (Hintergrundunschärfe) |
| `borderGradient({ color, borderWidth, borderRadius })` | Rahmen mit Farbverlauf |
| `maxLine({ lines, lineHeight })` | Mehrzeilige Kürzung mit Auslassungspunkten |
| `scrollbarStyles(theme, { autoHide: true })` | Native, zum Theme passende Scrollbar; Einblenden bei Hover/Fokus auf präzisen Zeigegeräten |
| `hideScrollX` / `hideScrollY` | Container mit ausgeblendeter Scrollbar (Objekte) |

(Eigenständige Scrollbar-/Ellipsen-Helfer werden ebenfalls namentlich exportiert:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

Für kompakte Steuerelemente mit Symbol, bei denen ein kreisförmiger Tastatur-Fokusrahmen das innere
Symbol statt einer breiten Klickfläche einrahmen soll, spreaden Sie
`iconFocusRingProps(options?: IconFocusRingOptions)` aus
`@omnitron-dev/prism/theme` (oder dem Paket-Root) auf den fokussierbaren Button oder Link und
markieren Sie den quadratischen Symbol-Wrapper mit `data-prism-focus-icon` (oder einem
benutzerdefinierten `iconSelector`):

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
Es verschiebt den kreisförmigen `:focus-visible`- / `.Mui-focusVisible`-Rahmen über `&:has(...)`
auf das passende untergeordnete Symbol, passt sich unter `forced-colors: active` an `Highlight` an,
unterdrückt den Ring, wenn ein Zeigegerät auf ein bereits per Tastatur fokussiertes Steuerelement
klickt, und fällt elegant zurück, wenn `:has()` oder der Symbol-Selektor nicht vorhanden ist.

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

Nützlich, um projektweite Konventionen durchzusetzen (z. B. „alle Buttons sind `contained`,
keine Großschreibung“).

## Export von CSS-Variablen {#css-variables-export}

Verwenden Sie für Komponenten und CSS rund um einen Prism-Provider die von MUI ausgegebenen Variablen, wie etwa `var(--prism-palette-primary-main)`. Diese folgen dem aktiven Farbschema und dem konfigurierten Präfix, ohne dass ein weiterer Theme-Generator erforderlich ist.

`generateCssVariables(theme, config)` projiziert eine einzelne aufgelöste Palette in ein separates Variablen-Dictionary für Nicht-MUI-Consumer:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

Das Ergebnis ist ein Objekt, kein Stylesheet-String. Im Browser installiert diese API die Projektion außerdem im Dokument. Sie stellt keine gepaarten SSR-Schemata bereit und ersetzt nicht `PrismThemeScript`; betreiben Sie sie nicht als zweiten Mode-Owner neben dem Provider.

## Anti-Patterns {#anti-patterns}

- **Fest kodierte Hex-Farben in Komponenten.** Verwenden Sie
  `theme.palette.X` / `sx={{ color: 'primary.main' }}`, damit Dark Mode
  und Theme-Wechsel funktionieren.
- **`px` überall.** Verwenden Sie Spacing-Einheiten; für Typografie
  relative `rem`-Werte.
- **Mehrere `<ThemeProvider>`-Instanzen im Baum.** Dies führt zu
  unübersichtlicher Vererbung und doppelten `CssBaseline`-Regeln.
- **Komponentenweises `styled()` für einmalige Farben.** Bevorzugen Sie `sx`
  für Einzelfälle und `styled()` für wiederkehrende Muster.
- **Konkurrierende Mode-Owner.** Entscheiden Sie sich für den Settings-Store,
  eine kontrollierte übergeordnete Komponente oder die native Website-Persistenz;
  fügen Sie keine seitenbezogenen Storage- oder Media-Listener hinzu.
- **Geschwister-Selektoren `:not(:first-of-type)` / `:nth-of-type`
  in `styleOverrides`.** MUI v9 hat das bisherige of-type-Muster zugunsten
  expliziter Positionsklassen aufgegeben (`firstButton` / `middleButton` /
  `lastButton` bei `ToggleButtonGroup`, ähnliche Tags bei anderen gruppierten
  Komponenten). Die of-type-Variante schlägt stillschweigend fehl, sobald
  Consumer Wrapper-Elemente oder Fragmente hinzufügen; Child-Positionierung
  (`:first-child` / `:last-child` / `:nth-child`) ist der allgemeine
  Ersatz, wenn keine Positionsklasse vorhanden ist.
- **`forwardRef`-Wrapper im Komponentencode.** React 19 reicht `ref`
  automatisch über Props durch — deklarieren Sie `ref?: Ref<HTMLElement>`
  im Props-Interface und verwenden Sie es direkt. Kein `forwardRef`, keine
  nachträgliche `displayName`-Zuweisung nötig.

## Gemeinsame Omnitron-Identität — `@omnitron-dev/prism/identity` {#omnitron-identity}

Sowohl die Omnitron Console als auch diese Dokumentations-Website teilen ihre
Paletten-Tokens, MUI-Theme-Overrides und die Vektor-Marke über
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
| `OmnitronMark` / `OmnitronBrand` | Barrierefreie SVG-Marke mit Unterstützung für `state: 'idle' \| 'loading' \| 'success' \| 'error'` (pausiert Animationen außerhalb des Viewports oder bei `prefers-reduced-motion`) sowie gepaarter Brand-Lockup |
| `OmnitronSplash` | Vollflächiger Lade-Splash auf Basis von `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Rohe SVG-Pfadgeometrie und statisches SVG-Markup für Favicons oder SSR-Shells |

## Kuratierte UI-Primitive — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` ist der leichtgewichtige MUI-v9-Einstiegspunkt von Prism
(118 Exporte) für Consumer, die gethemte Primitive ohne schwere Komponenten-Bundles
benötigen: Er exportiert `PrismThemeProvider`, `useTheme`, `useMediaQuery`,
`PrismIconProvider`, `selectPrismIcons`, `multilineChipSx` (Opt-in-Hilfsfunktion
zum Umbruch langer Chip-Labels ohne Leerzeichen, wobei Icon-/Avatar-/Delete-Bedienelemente
ungeschrumpft und `minHeight` dichteabhängig bleiben; belassen Sie beim
Elternelement `minWidth: 0`), `Scrollbar`, zentrale MUI-Surfaces und -Inputs
(`Box`, `Stack`, `Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`,
`Tooltip`, `Select`, `TextField`, …) sowie lokalisierte Datums-/Zeiteingaben
(`PrismDatePicker`, `PrismTimePicker`, `PrismDateTimePicker`, `datePickerEnUS`,
`datePickerRuRU`).

Die aus `@omnitron-dev/prism/ui` exportierten Komponenten `Select` und `TextField`
(mit `select`) wrappen die Primitive von MUI so, dass das erneute Öffnen eines
Dropdown-Menüs unmittelbar nach dem Schließen den Roving-Focus wieder auf die
ausgewählte Option zurücksetzt, ohne das Feld neu zu mounten. Beide Wrapper
bewahren `native`, benutzerdefinierte `slots.select`, `MenuProps.slots.list`
sowie Theme-weite `MuiTextField.defaultProps.slots.select`- und
`MuiMenu.defaultProps.slots.list`-Overrides.

## Icon-Familien für Anwendungen {#application-icon-families}

`PrismIconProvider` aus `@omnitron-dev/prism/icons` stellt Layouts, Editoren,
Graphen und MUI-Slots – einschließlich Portalen – ein semantisches Icon-Set
bereit (`@omnitron-dev/prism/icons` exportiert außerdem `createPrismIcon`,
`DuotoneIcon`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`
[`themePicker`-Slot für Auslöser von Erscheinungsbild-Menüs, getrennt von
Modus-Optionen], `CameraIcon` [`camera`-Slot] sowie über 45 benannte semantische
Icons wie `AddIcon`, `SearchIcon` und `PanelCollapseIcon`).
Die Prop `icons` akzeptiert ein partielles `PrismIconSet` und löst Overrides
pro gerendertem Slot verzögert auf (wobei React-Komponenten, `forwardRef`-,
`memo`- und `lazy`-Wrapper validiert werden, ohne Loader während des SSR
aufzurufen); fehlende Slots behalten das übergeordnete oder gebündelte Icon bei.
Verwenden Sie `selectPrismIcons(profile, names)`, um eine validierte Teilmenge
von Icon-Slots für selektives Per-Page-Bundling auszuwählen (wirft `TypeError`
bei unbekannten Slots oder ungültigen Komponenten),
`Record<PrismIconName, PrismIconComponent>` für die Compile-Time-Abdeckung
jedes Slots und `prismIconNames`, um sie aufzulisten. Bereitgestellte
Komponenten akzeptieren `SvgIconProps`, leiten die SVG-Ref weiter und erhalten
die MUI-Barrierefreiheitssemantik.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

Die Anwendung stellt ihre Grafiken selbst bereit und lizenziert sie. Der
Provider lädt keine Icons nach und ersetzt kein gerendertes DOM. MUI-Slots auf
Komponentenebene und explizite Icon-Props haben Vorrang; verschachtelte Provider
erben das äußere Set.

## Siehe auch {#see-also}

- [Komponentenkatalog](./components.md) — über diese Tokens gethemte Komponenten
- [Layouts](./layouts.md) — `<DashboardLayout>` liest die Dichte aus
- [Hooks-Katalog](./hooks-catalog.md) — `useSettingsStore`, Theme-bewusste Hooks
- [MUI-v9-Theming-Dokumentation](https://mui.com/material-ui/customization/theming/) — zugrunde liegende Basis
