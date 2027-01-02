---
id: "frontend/prism/index"
slug: "/docs/frontend/prism"
sidebar_position: 1
title: Overview
description: Design system for production React frontends — MUI v9 + Prism.
---

# Prism

<code>@omnitron-dev/prism</code> is the design system. Pre-composed,
theme-aware components and entire UI blocks for building
production React frontends — built on **MUI v9** + **React 19**,
integrated with **react-hook-form + zod**, ready for **Vite /
Next / Remix** out of the box.

```bash
pnpm add @omnitron-dev/prism
```

For React Server Components, put providers and interactive Prism components at
the client boundary. The published UI entry points declare `"use client"`.
Server-neutral entry points without `"use client"` (and with no React or MUI
runtime dependency) include `@omnitron-dev/prism/http`,
`@omnitron-dev/prism/update-monitor`, and
`@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="React 19 + MUI v9 idioms"}
Prism uses the latest patterns from both upstreams:

- **No `forwardRef`** — React 19 routes `ref` through props
  directly, so every component takes `ref` as a normal prop.
- **`slotProps` API** — the v9 replacement for the legacy
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}` families.
- **Unified `<Grid>` with `size={{ xs, sm, md }}`** — v1's
  `<Grid item xs={...}>` shorthand is gone.
- **Position classes for grouped controls** —
  `ToggleButtonGroup` and `ButtonGroup` mark children with
  `firstButton` / `middleButton` / `lastButton`; theme overrides
  target those classes instead of the deprecated
  `:not(:first-of-type)` sibling selector.

See [Components → Refs (React 19)](./components.md#refs-react-19)
and [Components → MUI v9 slot props](./components.md#mui-v9-slot-props)
for the consumer-side migration cheat sheet.
:::

## Three layers of API {#three-layers-of-api}

```mermaid
flowchart LR
  Blocks[Blocks<br/>full-page composites]
  Layouts[Layouts<br/>shell + slots]
  Components[Components<br/>composable widgets]
  Core[Core primitives<br/>theme, providers, types]

  Blocks --> Layouts
  Blocks --> Components
  Layouts --> Components
  Components --> Core
  Layouts --> Core
```

Pick the level that matches your need:

- [**Blocks**](./blocks.md) — copy a `<DashboardBlock>`, fill the
  slots, ship a screen.
- [**Layouts**](./layouts.md) — own the routing; use
  `<DashboardLayout>` for shell.
- [**Components**](./components.md) — assemble from `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Theme**](./theme.md) — palette, typography, shadows,
  density, dark mode.
- [**Forms**](./forms.md) — schema-aware forms with `<Field>` +
  `SchemaProvider`.
- [**Hooks catalog**](./hooks-catalog.md) — all 55 React hooks.
- [**Maps**](./maps.md) — self-hosted MapLibre map, markers,
  point picker and coverage layer.

## Subpath exports {#subpath-exports}

Public subpaths are explicit package exports with matching JavaScript and
TypeScript declarations. For example, `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart` and `./components/map` are available.
A source directory by itself does not create a public import path; there are no
wildcard component exports.

Named imports from the root or `./components` discard unused component modules.
Importing `Card` does not retain the editor, maps or chart engines. Choose a
public subpath when it makes a route's lazy-loading boundary clearer. Editors,
maps, research documents and emoji pickers should load with the routes that use
them.

Import documented `styles.css` entries explicitly for components that need CSS;
these styles remain side-effectful and survive production optimization, while
published `.d.ts` declarations strip internal side-effect CSS imports and
retain Zustand's Immer store type augmentation. Calendar locale registration stays with its component. CI builds consumers from
the real package archive and verifies both unused dependency removal and
preservation of calendar, map and stylesheet dependencies. Run
`pnpm check:packages` after the workspace build (or `pnpm -F @omnitron-dev/prism run test:dist`
to inspect built entry points, static imports and byte budgets directly).
Measure final application chunks separately: the size depends on selected
components, peers and route boundaries.


| Subpath | What it exports |
| ------- | --------------- |
| `@omnitron-dev/prism` | Named imports across the public API; unused modules are discarded |
| `@omnitron-dev/prism/ui` | Curated MUI v9 primitives (118 exports, with focus-resetting `Select` and `TextField` wrappers), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar`, and `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, palette, typography, shadows, presets, color utilities, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Shared Omnitron brand theme overrides (`omnitronTheme`), tokens and `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` and 45+ semantic icons |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (accepts `muiLocale`), `<ProviderStack>`, provider combinators (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), ARIA helpers (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | Fixed-LTR `<PrismProvider>`, `<PrismThemeScript>`, `createPrismSsrThemeScope` and `usePrismContext` without bundling `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | Router-independent route guards and permission helpers (`AuthGuard`, `GuestGuard`, `RoleBasedGuard`, `hasRole`, `hasPermission`, `createConditionalRender`) |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Named imports from the component catalog (plus 38 per-component subpaths under `/components/*` — see [Components catalog](./components.md#opt-in-component-imports) — and 5 side-effectful `styles.css` subpaths for `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` without date/time pickers or editor bundles |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | MapLibre map (lazy-loaded with PMTiles on mount), markers, layers (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) and place search |
| `@omnitron-dev/prism/components/editor` | `<Editor>` with syntax-highlighted code blocks, as its own chunk |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` with plain editable code blocks — omits lowlight grammars and language picker |
| `@omnitron-dev/prism/components/tiptap-renderer` | Read-only `<TipTapRenderer>` and `registerTipTapNode` without editor dependencies |
| `@omnitron-dev/prism/components/markdown-view` | `<MarkdownView>` sanitized Markdown + HTML renderer without syntax-highlighting grammars |
| `@omnitron-dev/prism/components/emoji` | `<Emoji>` glyph renderer without the emoji-picker search catalogue |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` alone — the dataset is ~80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` lean entry (`< 26 KB`, excluding `FilterToolbar`, `TextField`/`Select` and icon-profile validation) |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | `<StatusChip>` standalone status pill |
| `@omnitron-dev/prism/update-monitor` | Server-neutral `createUpdateMonitor` (no `"use client"`, no React or MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Server-neutral decimal and coin-amount formatting utilities (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Schema-aware form helpers (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | All 55 React hooks |
| `@omnitron-dev/prism/state` | Zustand-based store factory (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Vision simulation provider and controls |
| `@omnitron-dev/prism/netron` | Unified Netron RPC, bounded-read types (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, auth guards, connection UI (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), token transports and hooks |
| `@omnitron-dev/prism/http` | Server-neutral HTTP fetcher helpers (`createHttpClient`, `http`; plus the `HttpClient` type) |
| `@omnitron-dev/prism/cli` | CLI helpers (used by `prism` bin) |

Tree-shaking works on every subpath — import the smallest scope
your bundler needs.

## Minimum wiring {#minimum-wiring}

<PrismExample example="tabs" hydrate="visible" />

```tsx
import { PrismProvider } from '@omnitron-dev/prism/core';

function App() {
  return (
    <PrismProvider
      defaultSettings={{ mode: 'dark', preset: 'midnight', primaryColor: '#7c4dff' }}
    >
      <Outlet />
    </PrismProvider>
  );
}
```

`<PrismProvider>` builds the theme itself — you do not call
`createPrismTheme()` and hand it over, and there is no `theme`
prop to hand it to. It reads the settings store (persisted, so a
user's own choices survive a reload), falls back to
`defaultSettings` for anything unset, resolves `mode: 'system'`
against the OS preference, and calls `createPrismTheme()` with
the result. The Omnitron console supplies `mode`, `preset` and
`direction` through this settings interface.

`defaultSettings` accepts `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` and
`navLayout`. For MUI-level escapes use `themeOverrides`, which is
merged into the generated theme; `config` carries non-theme
configuration. `createPrismTheme()` is exported for building a
theme outside the provider (a standalone MUI tree, a snapshot
test), not for feeding one back in.

Beyond the theme, the provider sets up Emotion's `CacheProvider`, MUI's
`ThemeProvider`, `PrismContext`, the dayjs `LocalizationProvider`
(`dateAdapterLocale`, `dateLocaleText`), vision-filter global styles, and
`CssBaseline`. It does **not** mount `<SnackbarProvider>` or
`<PrismIconProvider>` — mount `<SnackbarProvider>` explicitly when calling
`useSnackbar()`, and `<PrismIconProvider>` when overriding the semantic icon
family.

For more sophisticated apps, use `<ProviderStack>` (or `composeProviders`,
`createProviderStack`, `conditionalProvider`, `filterProviders`,
`withProviderProps` from `@omnitron-dev/prism/core`) to layer multiple
providers cleanly:

```tsx
<ProviderStack
  providers={[
    [QueryClientProvider, { client: queryClient }],
    [AuthProvider,         { client: authClient }],
    [PrismProvider,        { defaultSettings: { mode: 'dark', preset: 'midnight' } }],
  ]}
>
  <RouterProvider router={router} />
</ProviderStack>
```

## State management — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism ships Zustand-based store factories (Immer + DevTools +
optional localStorage persistence baked in). Use
`createPrismStore` for general state and `createPersistedStore`
for persisted state with version-aware migration:

```tsx
import { createPrismStore } from '@omnitron-dev/prism/state';

interface UIState {
  sidebarOpen: boolean;
  toggleSidebar: () => void;
}

// Immer middleware is enabled — mutate `state` directly in `set`.
export const useUIStore = createPrismStore<UIState, Pick<UIState, 'sidebarOpen'>>((set) => ({
  sidebarOpen:   true,
  toggleSidebar: () => set((s) => { s.sidebarOpen = !s.sidebarOpen; }),
}), {
  name:    'ui-store',
  persist: { partialize: (s) => ({ sidebarOpen: s.sidebarOpen }) },
});
```

For persisted preferences with migrations, pass a `version`
plus a `migrate` callback through the persist options:

```tsx
import { createPersistedStore } from '@omnitron-dev/prism/state';

export const useSettings = createPersistedStore<SettingsState>(
  (set) => ({ /* … */ }),
  'settings',                       // store name (positional)
  {
    version: 2,
    migrate: (persisted, version) => {
      // version-aware migration
      return persisted as SettingsState;
    },
  },
);
```

When you bump `version`, persisted state from older versions
runs through `migrate` before being adopted. (See also the
versioned-settings helpers in `@omnitron-dev/prism/state`.)

## Accessibility {#accessibility}

`@omnitron-dev/prism/accessibility` exports vision simulation through
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` and
`getVisionModeStyles`. See [Accessibility](./accessibility.md) for
the actual surface and an application-level verification workflow.

## Netron integration — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Pre-wired auth + UI bindings for apps that talk to a Titan
backend via Netron:

```tsx
import { NetronProvider, createNetronClient }
  from '@omnitron-dev/prism/netron';

const client = createNetronClient({ transport: 'http', url: '/api' });

function App() {
  return (
    <NetronProvider client={client}>
      <Outlet />
    </NetronProvider>
  );
}
```

For multi-backend setups:

```tsx
import { createMultiBackendClient, MultiBackendProvider }
  from '@omnitron-dev/prism/netron';

const client = createMultiBackendClient({
  baseUrl: '',
  backends: {
    main:    { path: '/api/main' },
    storage: { path: '/api/storage' },
    realtime:{ path: '/api/realtime' },
  },
  defaultBackend: 'main',
});

<MultiBackendProvider client={client} autoConnect>
  <Outlet />
</MultiBackendProvider>
```

The `@omnitron-dev/prism/netron` entry point also re-exports connection-state
and authorization UI components (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), client token transports (`BearerClientTokenTransport`,
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`,
`NoopTokenStorage`), auth error middleware (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`), and the `useNetron*` React hooks (`useNetronQuery`,
`useNetronSensitiveQuery` with `SensitiveQueryOptions`,
`useNetronInfiniteQuery`, `useNetronMutation`, `useNetronSubscription`,
`useNetronService`, `createNetronServiceHook` — import `useQueries`,
`LocalTokenStorage` and `MemoryTokenStorage` from `@omnitron-dev/netron-react`
or `@omnitron-dev/netron-browser` directly). See
[netron/react](../netron/react.md) for the full hook reference.

## CLI — `prism` binary {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

The CLI uses templates from `templates/` (shipped with the
package) plus the schema in `registry.json` for available
component metadata.

## Best practices {#best-practices}

- **Pick the smallest layer.** A [`<DashboardBlock>`](./blocks.md)
  is faster than composing it from 12 components, but constrains
  you to its prop API. Drop to [`<DashboardLayout>`](./layouts.md)
  + components when you need flexibility.
- **One `<PrismProvider>` per app.** Multiple providers create
  conflicting theme contexts and duplicate `CssBaseline` rules.
- **Use declared entry points.** Consult the [API index](../../reference/api-index.mdx);
  arbitrary per-component paths are not published.
- **Use schema-driven forms.** [`<Field>` +
  `SchemaProvider`](./forms.md) produces consistent UX with zero
  per-field boilerplate.
- **Surface form errors with `<FormAlert>` inline**; reserve
  toasts (`<Snackbar>`) for transient background events.
- **`createPrismStore` / `createPersistedStore` over raw
  Zustand** for any state that persists — the versioned-settings
  helpers handle migrations.

### Further guides {#further-guides}

- [State and persistence](./state.md) — stores, hydration and migrations.
- [HTTP client](./http.md) — REST requests, cancellation and interceptors.
- [Component CLI](./cli.md) — copy and maintain local component source.
- [API index](../../reference/api-index.mdx) — every declared public export.

## See also {#see-also}

- [Components catalog](./components.md) — 50+ widgets with
  props + examples
- [Blocks](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Layouts](./layouts.md) — three app shells
- [Theme](./theme.md) — palette, typography, dark mode
- [Forms](./forms.md) — schema-aware form patterns
- [Hooks catalog](./hooks-catalog.md) — React hooks
- [netron-browser](../netron/browser.md) — the RPC client
- [netron-react](../netron/react.md) — React hooks for RPC
- [Frontend overview](../overview.md) — the three-package picture
