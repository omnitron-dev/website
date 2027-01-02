---
id: "frontend/prism/theme"
slug: "/docs/frontend/prism/theme"
sidebar_position: 7
title: Theme
description: Palette, typography, shadows, dark mode, presets.
---

# Theme

Prism's theme is MUI v9's theme + extensions (custom shadows,
density tokens, brand presets, runtime primary-color override). The
factory is `createPrismTheme` — it builds a fully-formed MUI theme from
a small set of high-level options.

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

> Most apps never call `createPrismTheme` directly — `<PrismProvider>`
> builds the theme from the settings store for you. Reach for the factory
> when you need a theme outside React (SSR, Storybook, tests). To avoid
> bundling every `@mui/material/locale` catalog, pass a specific MUI
> `Localization` object via `<PrismProvider muiLocale={enUS}>` (supported on
> both `@omnitron-dev/prism/core` and `/core/ltr`, defaults to `enUS`) or call
> `createPrismThemeWithLocale(locale, options)` from `@omnitron-dev/prism/theme`
> (string-based `createPrismTheme({ locale })` retains the full locale registry).

## Palette {#palette}

`createPrismTheme` does not take a raw MUI `palette` object. Instead you
pick a `preset` and (optionally) a `primaryColor`, and Prism builds the
full palette — including light/dark color schemes and channel variants —
for you. The resulting `theme.palette` is a standard MUI palette:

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

To set the brand colour, pass `primaryColor: '#7c4dff'` — Prism derives
the light/dark shades and contrast text. For deeper customisation, pass
through raw MUI options via the `overrides` option
(`createPrismTheme({ overrides: { palette: { … } } })`).

### Semantic colour tokens {#semantic-colour-tokens}

Avoid hex codes in app code — use theme tokens:

```tsx
<Box sx={{ color: 'primary.main', bgcolor: 'background.paper' }} />
<Typography color="text.secondary">…</Typography>
```

This keeps dark mode working automatically and lets you re-skin
without touching component code.

### Readable status surfaces {#readable-status-surfaces}

Standard and soft alerts, soft chips and soft labels share one contrast
policy. Prism compares the semantic colour tones against their translucent
fill composited over `background.paper`, selecting a tone with at least
4.5:1 contrast when available. It preserves the colour token and emits both
scheme rules, so custom CSS variable prefixes and live light/dark switching
continue to work. This also covers MUI `Alert` and `Chip` used directly under
`PrismProvider` or `createPrismTheme`.

Custom palettes can use either ordinary MUI tonal roles or Prism's inverted
dark scale. When none of the supplied tones is readable, or a colour can
only be resolved by the browser, Prism uses `text.primary`. Inverted labels
use the theme's white surface and grey text fallback. Browser-resolved
colours, custom parent backgrounds and application `sx` overrides still
need contrast checks in the final UI; the calculation assumes an opaque
`background.paper` beneath the translucent fill.

An alert's `color` overrides its appearance; `severity` still selects its
meaning and icon. For example, `<Alert severity="warning" color="error">`
uses the error palette with the warning icon. Use text as well as colour
to explain the state.

## Typography {#typography}

Prism defines three font families (`typography.fontFamily` in
`@omnitron-dev/prism/theme`). `createPrismTheme` leaves MUI's default
`typography.fontSize` (`14`) unchanged; runtime root `rem` scaling (`12–20` px,
default `16`) is owned by `useSettingsStore` and applied on `<html>` by
`PrismProvider`:

- **`primary`** (body & UI): `'"Nunito Sans Variable", "Nunito Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`secondary`** (headings `h1`–`h6`): `'"Exo 2", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'`
- **`mono`** (code & tabular data): `'"JetBrains Mono", "Fira Code", Consolas, Monaco, monospace'`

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

Apply via `<Typography>` or `sx`:

```tsx
<Typography variant="h3">Section title</Typography>
<Box sx={{ typography: 'body2', color: 'text.secondary' }}>Small print</Box>
```

## Spacing {#spacing}

`spacing: 8` means `theme.spacing(N) === 8 × N` pixels. The
`sx` shorthand interprets numbers in spacing units:

```tsx
<Box sx={{ p: 2, mt: 4, gap: 1 }} />
// padding: 16px, margin-top: 32px, gap: 8px
```

Convention: use the spacing unit (`p: 2`) not pixel values
(`p: '16px'`) — keeps the rhythm consistent and tunable.

## Shape & shadows {#shape--shadows}

Set the base radius via the `borderRadius` option (a number of px) —
`createPrismTheme({ borderRadius: 8 })`. It surfaces as `theme.shape.borderRadius`
on the resulting MUI theme. Shadows use the standard 25-step MUI `shadows`
tuple generated by `createShadows(primaryColor?, opacityMultiplier?)` (plus
`darkShadow` for dark surfaces; `PrismTheme` does **not** attach a
`customShadows` object):

```typescript
// shadows[0..24] generated by createShadows():
// shadows[0] = 'none'
// shadows[1] = '0px 1px 2px 0px rgba(0, 0, 0, 0.05)'
// shadows[2] = '0px 1px 3px 0px rgba(0, 0, 0, 0.1), 0px 1px 2px -1px rgba(0, 0, 0, 0.1)'
```

Use `<Paper elevation={N}>` or `sx={{ boxShadow: 2 }}` to pick a step from
`theme.shadows`. `@omnitron-dev/prism/theme` also exports color and mixin
helpers including `generateColorScale`, `invertColorScale`, `getContrastRatio`,
`getContrastText`, `lighten`, `darken`, `mix`, `hexToRgbChannel`, `cssVarRgba`,
`PRESET_INHERENT_MODE`, `PRESET_DISPLAY_NAMES`, `getPresetDisplayName`, and
`syntaxHighlightStyles`.

## Dark mode {#dark-mode}

Prism compiles both MUI color schemes. A component uses CSS variables for
colours and `theme.applyStyles('dark', styles)` for scheme-specific rules;
it should not choose its rendered styles with `theme.palette.mode`.

`PrismProvider` supports three explicit ownership models:

| Owner | Provider configuration | Updating the preference |
| --- | --- | --- |
| Application settings | No mode props | `usePrismContext().setMode()` or the settings store |
| Parent component | `mode` and `onModeChange` | Parent updates the controlled prop |
| Website preference | `modeStorageKey` and optional `defaultMode` | `usePrismContext().setMode()`; native MUI persists and synchronizes it |

Do not combine `mode` with `modeStorageKey`. Controlled selection never writes
the global Prism settings store. The preference is `light`, `dark` or `system`;
`theme.palette.mode` is the resolved palette. `toggleMode()` chooses the opposite
resolved palette, while `setMode('system')` restores operating-system tracking.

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

### Preview a change before saving {#preview-before-saving}

`PrismProvider` accepts an `appearance` prop for forms where someone wants to
see a color, contrast, preset or font-size change before choosing **Save**. Keep
the draft in the form. Pass only the fields being previewed, and pass `mode`
separately when previewing light or dark. **Cancel** clears the draft and
restores the saved appearance. Reloading the page also discards the draft.

To save a remote preference, wait for the server to accept the draft, then
apply the confirmed values with `useSettingsStore.getState().updateSettings(values)`.
If saving fails, keep the draft available for retry. [Provider implementation](https://github.com/omnitron-dev/omni/blob/v0.4.49/packages/prism/src/core/provider-root.tsx)

### Fixed-LTR provider without RTL bundle (`@omnitron-dev/prism/core/ltr`) {#fixed-ltr-provider}

Left-to-right applications that do not need runtime RTL flipping can import
`PrismProvider`, `PrismThemeScript`, `PrismThemeScriptContext`,
`createPrismSsrThemeScope`, `PrismContext` and `usePrismContext` from
`@omnitron-dev/prism/core/ltr` instead of `@omnitron-dev/prism/core`. The LTR
entry shares the same Emotion cache, palettes, baseline and localization without
importing `stylis-plugin-rtl`:

- `features.rtl` is forced to `false` and `theme.direction` stays `'ltr'`.
- `defaultSettings.direction` is ignored and `setDirection()` becomes a no-op,
  leaving any previously persisted RTL preference in storage untouched rather
  than overwriting it.
- Import `@omnitron-dev/prism/core/ltr` consistently across server and client
  entries; importing the full `@omnitron-dev/prism/core` entry anywhere in the
  same bundle brings `stylis-plugin-rtl` back in.

### Flash-of-wrong-theme prevention (SSR) {#flash-of-wrong-theme-prevention-ssr}

Use the same `PrismProvider` configuration (`modeStorageKey` and `defaultMode`)
in the server layout and the client tree, and render `PrismThemeScript` before
visible content. It uses MUI's `InitColorSchemeScript` and the provider's actual
selector; do not add a separate site bootstrap, storage listener or CSS palette.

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

Both palettes are present in the static HTML. The small initial script selects
the saved preference before React loads. An explicit `system` default also emits
a CSS media fallback for a reader without JavaScript or storage access. Explicit
light/dark preferences and forced modes take precedence. The script accepts a
CSP `nonce`; when rendered outside a provider, pass the matching `attribute`.

In a collecting renderer such as Lumen, Prism also supplies a low-priority
canvas rule for the standard class or data attribute selector. With a literal
palette background the browser can paint the saved mode before external CSS
arrives. A background expressed as a CSS variable still needs its definition.
Allow the same nonce in both the script and style policies. The site's own
styles take precedence.

To verify first paint, choose Dark on a system using Light, delay external CSS
and reload. Inspect the document background before the first client module
runs. Repeat with the preferences reversed and with System selected.

For an application palette, pass `themeOverrides={({ mode }) => ({ palette: ... })}`.
The factory evaluates that callback for **both** concrete modes, never `system`.
Keep common typography and component definitions independent of that callback's
mode. Component styles use `theme.vars` and `theme.applyStyles()` so their initial
server and client markup remains stable.

```tsx
<Box sx={theme => ({
  color: theme.vars.palette.text.primary,
  border: '1px solid',
  borderColor: theme.vars.palette.divider,
  ...theme.applyStyles('dark', { boxShadow: 'none' }),
})} />
```

## Presets {#presets}

Pre-tuned palettes for common aesthetics. Select one by name via the
`preset` option:

```tsx
const theme = createPrismTheme({ preset: 'luxury' });
```

Available presets (`PRESET_NAMES`): `default-light`, `default-dark`,
`luxury`, `arctic`, `nature`, `ember`, `dracula`, `midnight`, `retro`,
`minimal`. Every preset provides paired light and dark palettes. Its visual
identity does not replace the selected mode. Pick a preset, then layer
`primaryColor`, `borderRadius` and `density` on top.

## Density {#density}

Three densities adjust spacing + typography + control sizes:

```tsx
useSettingsStore.getState().setDensity('compact');
// 'compact' | 'standard' | 'comfortable'
```

Tables, lists, forms, dialogs respond automatically. Useful for
information-dense admin surfaces.

## Mixins {#mixins}

Reusable style helpers (most are functions returning a `CSSObject` you
spread into `sx`):

```tsx
import { mixins } from '@omnitron-dev/prism/theme';

<Box sx={mixins.textGradient('to right', '#7c4dff', '#00bcd4')}>Gradient text</Box>
<Box sx={mixins.bgBlur({ blur: 6 })}>Backdrop blur card</Box>
<Box sx={(theme) => mixins.scrollbarStyles(theme)}>Custom scrollbar</Box>
```

Built-in mixins (keys on the `mixins` object):

| Mixin | Effect |
| ----- | ------ |
| `textGradient(direction, ...colors)` | Gradient text fill |
| `bgGradient({ direction, colors, ... })` | Linear gradient background |
| `bgBlur({ blur, color })` | Backdrop blur |
| `borderGradient({ color, borderWidth, borderRadius })` | Gradient border |
| `maxLine({ lines, lineHeight })` | Multi-line truncation with ellipsis |
| `scrollbarStyles(theme, { autoHide: true })` | Native themed scrollbar; hover/focus reveal on fine pointers |
| `hideScrollX` / `hideScrollY` | Hidden-scrollbar containers (objects) |

(Standalone scrollbar/ellipsis helpers are also exported by name:
`customScrollbarMixin`, `hideScrollbarMixin`, `textEllipsisMixin`,
`multiLineEllipsisMixin`, `glassMixin`, `focusRingMixin`.)

For compact icon-bearing controls where a circular keyboard focus outline should
frame the inner icon rather than a wide hit target, spread
`iconFocusRingProps(options?: IconFocusRingOptions)` from
`@omnitron-dev/prism/theme` (or the package root) onto the focusable button or
link and mark the square icon wrapper with `data-prism-focus-icon` (or a custom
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

`iconFocusRingProps` returns `{ sx, onPointerDownCapture, onKeyDownCapture, onBlurCapture }`.
It shifts the `:focus-visible` / `.Mui-focusVisible` circular outline onto the
matching descendant icon via `&:has(...)`, adapts to `Highlight` under
`forced-colors: active`, suppresses the ring when a pointer clicks an already
keyboard-focused control, and falls back gracefully when `:has()` or the icon
selector is absent.

## Components theme overrides {#components-theme-overrides}

Pass raw MUI component overrides through the `overrides` option:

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

Useful for enforcing project-wide conventions (e.g., "all
buttons are contained, no uppercase").

## CSS variables export {#css-variables-export}

For components and CSS around a Prism provider, use the variables emitted by
MUI, such as `var(--prism-palette-primary-main)`. They follow the active colour
scheme and the configured prefix without another theme generator.

`generateCssVariables(theme, config)` projects a single resolved palette into a
separate variable dictionary for non-MUI consumers:

```tsx
import { createPrismTheme, generateCssVariables } from '@omnitron-dev/prism/theme';

const theme = createPrismTheme({ mode: 'dark' });
const variables = generateCssVariables(theme, {
  prefix: 'embedded', colorSchemeSelector: 'data-embedded-theme', enabled: true,
});
// variables['--embedded-primary'] is the resolved primary colour.
```

The result is an object, not a stylesheet string. In a browser this API also
installs the projection into the document. It does not supply paired SSR schemes
or replace `PrismThemeScript`; do not run it as a second mode owner beside the
provider.

## Anti-patterns {#anti-patterns}

- **Hard-coded hex colours in components.** Use
  `theme.palette.X` / `sx={{ color: 'primary.main' }}` so dark
  mode + theme switches work.
- **`px` everywhere.** Use spacing units; relative `rem` for
  typography.
- **Multiple `<ThemeProvider>`s in the tree.** Confused
  inheritance and duplicate `CssBaseline` rules.
- **Per-component `styled()` for one-off colours.** Prefer `sx`
  for one-offs; `styled()` for recurring patterns.
- **Competing mode owners.** Choose the settings store, a controlled parent
  or native website persistence; do not add per-site storage/media listeners.
- **`:not(:first-of-type)` / `:nth-of-type` sibling selectors
  in `styleOverrides`.** MUI v9 dropped the legacy of-type
  pattern in favour of explicit position classes
  (`firstButton` / `middleButton` / `lastButton` on
  `ToggleButtonGroup`, similar tags on other grouped
  components). The of-type form silently misfires once
  consumers add wrapper elements or fragments; child-position
  (`:first-child` / `:last-child` / `:nth-child`) is the
  general-purpose replacement when no position class exists.
- **`forwardRef` wrappers in component code.** React 19
  threads `ref` through props automatically — declare
  `ref?: Ref<HTMLElement>` on the props interface and use
  it directly. No `forwardRef`, no `displayName` follow-up.

## Shared Omnitron identity — `@omnitron-dev/prism/identity` {#omnitron-identity}

Both Omnitron Console and this documentation site share their palette tokens,
MUI theme overrides and vector brand mark through `@omnitron-dev/prism/identity`:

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

| Export | Purpose |
| --- | --- |
| `omnitronTheme({ mode })` | `PrismProvider.themeOverrides` callback returning paired light/dark MUI overrides and `--omni-*` CSS variables |
| `omnitronTokens` / `omnitronCssVariables(mode)` | Raw color, font and radius tokens and CSS variable map (`OmnitronColorMode`: `'light' \| 'dark'`) |
| `OmnitronMark` / `OmnitronBrand` | Accessible SVG mark supporting `state: 'idle' \| 'loading' \| 'success' \| 'error'` (pausing animations offscreen or under `prefers-reduced-motion`) and paired brand lockup |
| `OmnitronSplash` | Full-surface loading splash built around `OmnitronMark` |
| `omnitronMarkGeometry` / `omnitronMarkSvg` | Raw SVG path geometry and static SVG markup for favicons or SSR shells |

## Curated UI primitives — `@omnitron-dev/prism/ui` {#prism-ui-subpath}

`@omnitron-dev/prism/ui` is Prism's lightweight MUI v9 entry point (118
exports) for consumers that want themed primitives without pulling in heavy
component bundles: it exports `PrismThemeProvider`, `useTheme`, `useMediaQuery`,
`PrismIconProvider`, `selectPrismIcons`, `multilineChipSx` (opt-in wrapping
helper for long unspaced chip labels while keeping icon/avatar/delete controls
unshrunk and density-aware `minHeight`; keep the parent `minWidth: 0`),
`Scrollbar`, core MUI surfaces/inputs (`Box`, `Stack`,
`Paper`, `Button`, `IconButton`, `Typography`, `Dialog`, `Menu`, `Tooltip`,
`Select`, `TextField`, …),
and localized date/time inputs (`PrismDatePicker`, `PrismTimePicker`,
`PrismDateTimePicker`, `datePickerEnUS`, `datePickerRuRU`).

`Select` and `TextField` (with `select`) exported from `@omnitron-dev/prism/ui`
wrap MUI's primitives so reopening a dropdown menu immediately after dismissal
resets roving focus to the selected option without remounting the field. Both
wrappers preserve `native`, custom `slots.select`, `MenuProps.slots.list` and
theme-level `MuiTextField.defaultProps.slots.select` /
`MuiMenu.defaultProps.slots.list` overrides.

Theme overrides for `Button`, `Chip`, and `TextField` scale via `pxToRem` /
`rem` units — including button font sizes, icon sizes, `circle`/`square`
shapes, chip heights (`minHeight: 'calc(1lh + 2px)'` on root, scalable MUI
labels without fixed-px `.MuiChip-labelSmall`/`Medium` shrink overrides),
input line boxes, padding, label margins, and shrunk outlined label notch
transforms — so labels and values stay legible and unclipped at 200% browser
text size across compact and standard densities.

## Application icon families {#application-icon-families}

`PrismIconProvider` from `@omnitron-dev/prism/icons` supplies a semantic icon set
to layouts, editors, graphs and MUI slots, including portals (`@omnitron-dev/prism/icons`
also exports `createPrismIcon`, `DuotoneIcon`, `selectPrismIcons`,
`ThemeModeIcon`, `ThemePickerIcon` [`themePicker` slot for appearance menu
launchers, distinct from mode options], `CameraIcon` [`camera` slot], and 45+
named semantic icons such as `AddIcon`, `SearchIcon` and `PanelCollapseIcon`).
Its `icons` prop accepts a partial `PrismIconSet` and resolves overrides lazily
per rendered slot (validating React component, `forwardRef`, `memo` and `lazy`
wrappers without invoking loaders during SSR); missing slots retain the parent
or bundled icon. Use `selectPrismIcons(profile, names)` to pick a validated
subset of icon slots for selective per-page bundling (throws `TypeError` on
unknown slots or invalid components), `Record<PrismIconName, PrismIconComponent>`
for compile-time coverage of every slot, and `prismIconNames` to enumerate them.
Supplied components accept `SvgIconProps`, forward the SVG ref and preserve MUI
accessibility semantics.

```tsx
import { PrismIconProvider, type PrismIconSet } from '@omnitron-dev/prism/icons';
import { PrismThemeProvider } from '@omnitron-dev/prism/ui';

const icons = { search: ApplicationSearchIcon } satisfies PrismIconSet;
<PrismIconProvider icons={icons}>
  <PrismThemeProvider theme={theme}>{children}</PrismThemeProvider>
</PrismIconProvider>;
```

The application supplies and licenses its artwork. The provider does not fetch
icons or replace rendered DOM. Component-level MUI slots and explicit icon props
take precedence; nested providers inherit the outer set.

## See also {#see-also}

- [Components catalog](./components.md) — components themed via these tokens
- [Layouts](./layouts.md) — `<DashboardLayout>` reads density
- [Hooks catalog](./hooks-catalog.md) — `useSettingsStore`, theme-aware hooks
- [MUI v9 theming docs](https://mui.com/material-ui/customization/theming/) — underlying foundation
