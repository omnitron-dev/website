---
sidebar_position: 1
id: "de/frontend/prism/index"
slug: "/de/docs/frontend/prism"
title: "Übersicht"
description: "Design-System für produktive React-Frontends — MUI v9 + Prism."
locale: "de"
canonicalId: "frontend/prism/index"
canonicalSha256: "ad2bc434071c592d"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> ist das Design-System. Vorkomponierte,
Theme-fähige Komponenten und ganze UI-Blöcke für den Aufbau
produktiver React-Frontends — basierend auf **MUI v9** + **React 19**,
integriert mit **react-hook-form + zod**, sofort einsatzbereit für
**Vite / Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Platzieren Sie bei React Server Components Provider und interaktive
Prism-Komponenten an der Client-Grenze. Die veröffentlichten UI-Einstiegspunkte
deklarieren `"use client"`. Zu den serverneutralen Einstiegspunkten ohne
`"use client"` (und ohne Laufzeitabhängigkeit von React oder MUI) gehören
`@omnitron-dev/prism/http`, `@omnitron-dev/prism/update-monitor` und
`@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Idiome von React 19 + MUI v9"}
Prism nutzt die neuesten Muster beider Upstream-Bibliotheken:

- **Kein `forwardRef`** — React 19 leitet `ref` direkt über Props weiter,
  sodass jede Komponente `ref` als normale Prop entgegennimmt.
- **`slotProps`-API** — der v9-Ersatz für die veralteten Prop-Familien
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **Einheitliches `<Grid>` mit `size={{ xs, sm, md }}`** — die v1-Kurzform
  `<Grid item xs={...}>` existiert nicht mehr.
- **Positionsklassen für gruppierte Steuerelemente** —
  `ToggleButtonGroup` und `ButtonGroup` markieren Kindelemente mit
  `firstButton` / `middleButton` / `lastButton`; Theme-Overrides
  sprechen diese Klassen anstelle des veralteten Geschwister-Selektors
  `:not(:first-of-type)` an.

Siehe [Komponenten → Refs (React 19)](./components.md#refs-react-19)
und [Komponenten → MUI v9 Slot-Props](./components.md#mui-v9-slot-props)
für den Spickzettel zur Migration auf Konsumentenseite.
:::

## Drei API-Ebenen {#three-layers-of-api}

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

Wählen Sie die Ebene, die zu Ihrem Bedarf passt:

- [**Blöcke**](./blocks.md) — ein `<DashboardBlock>` kopieren, die
  Slots befüllen, einen Screen ausliefern.
- [**Layouts**](./layouts.md) — eigenes Routing verwalten;
  `<DashboardLayout>` als Shell verwenden.
- [**Komponenten**](./components.md) — aus `<Card>` / `<Table>` /
  `<Drawer>` zusammensetzen.
- [**Theme**](./theme.md) — Palette, Typografie, Schatten,
  Dichte, Dark Mode.
- [**Formulare**](./forms.md) — schema-bewusste Formulare mit `<Field>` +
  `SchemaProvider`.
- [**Hooks-Katalog**](./hooks-catalog.md) — alle 55 React-Hooks.
- [**Karten**](./maps.md) — selbst gehostete MapLibre-Karte, Marker,
  Punkt-Auswahl und Abdeckungsebene.

## Subpath-Exporte {#subpath-exports}

Öffentliche Subpaths sind explizite Paket-Exporte mit passenden
JavaScript- und TypeScript-Deklarationen. Beispielsweise stehen
`./components/card`, `./components/table`, `./components/tabs`,
`./components/chart` und `./components/map` zur Verfügung. Ein
Quellverzeichnis allein erzeugt keinen öffentlichen Importpfad; es gibt
keine Wildcard-Exporte für Komponenten.

Benannte Importe aus dem Root oder `./components` verwerfen ungenutzte
Komponentenmodule. Der Import von `Card` behält weder Editor noch Karten
oder Chart-Engines im Bundle. Wählen Sie einen öffentlichen Subpath,
wenn dadurch die Lazy-Loading-Grenze einer Route klarer wird. Editoren,
Karten, Research-Dokumente und Emoji-Picker sollten zusammen mit den
Routen geladen werden, die sie verwenden.

Importieren Sie dokumentierte `styles.css`-Einträge explizit für
Komponenten, die CSS benötigen; diese Styles bleiben seiteneffektbehaftet
und überstehen die Produktionsoptimierung, während veröffentlichte
`.d.ts`-Deklarationen interne seiteneffektbehaftete CSS-Importe entfernen
und die Immer-Store-Typaugmentierung von Zustand beibehalten. Die
Registrierung von Kalender-Locales bleibt bei der jeweiligen Komponente.
Die CI baut Konsumenten aus dem echten Paketarchiv und verifiziert sowohl
das Entfernen ungenutzter Abhängigkeiten als auch den Erhalt von
Kalender-, Karten- und Stylesheet-Abhängigkeiten. Führen Sie nach dem
Workspace-Build `pnpm check:packages` aus (oder
`pnpm -F @omnitron-dev/prism run test:dist`, um gebaute Einstiegspunkte,
statische Importe und Byte-Budgets direkt zu inspizieren). Messen Sie
finale Anwendungs-Chunks separat: Die Größe hängt von den gewählten
Komponenten, Peers und Routengrenzen ab.


| Subpath | Was exportiert wird |
| ------- | ------------------- |
| `@omnitron-dev/prism` | Benannte Importe über die gesamte öffentliche API; ungenutzte Module werden verworfen |
| `@omnitron-dev/prism/ui` | Kuratierte MUI v9-Primitives (118 Exporte), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar` sowie `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, Palette, Typografie, Schatten, Presets, Farb-Hilfsfunktionen, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Gemeinsame Omnitron-Marken-Theme-Overrides (`omnitronTheme`), Tokens sowie `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` und über 45 semantische Icons |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (akzeptiert `muiLocale`), `<ProviderStack>`, Provider-Kombinatoren (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), ARIA-Hilfsfunktionen (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | Fest auf LTR eingestellter `<PrismProvider>`, `<PrismThemeScript>`, `createPrismSsrThemeScope` und `usePrismContext`, ohne `stylis-plugin-rtl` zu bündeln |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Benannte Importe aus dem Komponentenkatalog (sowie 38 Subpaths pro Komponente unter `/components/*` — siehe [Komponentenkatalog](./components.md#opt-in-component-imports) — und 5 seiteneffektbehaftete `styles.css`-Subpaths für `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` ohne Datums-/Zeit-Picker oder Editor-Bundles |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | MapLibre-Karte (beim Mounten per Lazy Loading mit PMTiles geladen), Marker, Ebenen (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) und Ortssuche |
| `@omnitron-dev/prism/components/editor` | `<Editor>` mit Code-Blöcken samt Syntax-Highlighting als eigener Chunk |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` mit einfachen editierbaren Code-Blöcken — ohne Lowlight-Grammatiken und Sprachauswahl |
| `@omnitron-dev/prism/components/tiptap-renderer` | Schreibgeschützter `<TipTapRenderer>` und `registerTipTapNode` ohne Editor-Abhängigkeiten |
| `@omnitron-dev/prism/components/markdown-view` | `<MarkdownView>`, bereinigter Markdown- + HTML-Renderer ohne Syntax-Highlighting-Grammatiken |
| `@omnitron-dev/prism/components/emoji` | `<Emoji>`-Glyphen-Renderer ohne den Suchkatalog des Emoji-Pickers |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` allein — der Datensatz umfasst ~80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` ohne vollständige Filter-Symbolleiste oder Icon-Barrel |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Eigenständige Status-Pill `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | Serverneutrales `createUpdateMonitor` (kein `"use client"`, kein React oder MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Serverneutrale Hilfsfunktionen zur Formatierung von Dezimalzahlen und Coin-Beträgen (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Schema-bewusste Formular-Hilfsfunktionen (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Alle 55 React-Hooks |
| `@omnitron-dev/prism/state` | Zustand-basierte Store-Factory (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider und Steuerelemente für die Sehsimulation |
| `@omnitron-dev/prism/netron` | Einheitliches Netron-RPC, Typen für begrenzte Lesevorgänge (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, Auth-Guards, Verbindungs-UI (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), Token-Transporte und Hooks |
| `@omnitron-dev/prism/http` | Serverneutrale HTTP-Fetcher-Hilfsfunktionen (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | CLI-Hilfsfunktionen (verwendet von der Binärdatei `prism`) |

Tree-Shaking funktioniert bei jedem Subpath — importieren Sie den kleinsten
Umfang, den Ihr Bundler benötigt.

## Minimale Einbindung {#minimum-wiring}

<PrismExample example="tabs" hydrate="visible" locale="de" />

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

`<PrismProvider>` erstellt das Theme selbst — Sie rufen nicht
`createPrismTheme()` auf und übergeben es, und es gibt auch keine
`theme`-Prop dafür. Er liest den Settings-Store (persistiert, sodass die
eigenen Einstellungen der Nutzenden einen Reload überdauern), greift bei
nicht gesetzten Werten auf `defaultSettings` zurück, löst `mode: 'system'`
anhand der Betriebssystem-Präferenz auf und ruft `createPrismTheme()` mit
dem Ergebnis auf. Die Omnitron-Konsole liefert `mode`, `preset` und
`direction` über diese Settings-Schnittstelle.

`defaultSettings` akzeptiert `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` und
`navLayout`. Verwenden Sie für Eingriffe auf MUI-Ebene `themeOverrides`, das
in das generierte Theme gemergt wird; `config` trägt Nicht-Theme-Konfiguration.
`createPrismTheme()` wird exportiert, um ein Theme außerhalb des Providers
zu erstellen (für einen eigenständigen MUI-Baum oder einen Snapshot-Test),
nicht um es wieder hineinzureichen.

Über das Theme hinaus richtet der Provider den `CacheProvider` von Emotion,
den `ThemeProvider` von MUI, `PrismContext`, den dayjs-`LocalizationProvider`
(`dateAdapterLocale`, `dateLocaleText`), globale Styles für Sehfilter sowie
`CssBaseline` ein. Er mountet **nicht** `<SnackbarProvider>` oder
`<PrismIconProvider>` — mounten Sie `<SnackbarProvider>` explizit, wenn Sie
`useSnackbar()` aufrufen, und `<PrismIconProvider>`, wenn Sie die
semantische Icon-Familie überschreiben.

Verwenden Sie für anspruchsvollere Anwendungen `<ProviderStack>` (oder
`composeProviders`, `createProviderStack`, `conditionalProvider`,
`filterProviders`, `withProviderProps` aus `@omnitron-dev/prism/core`), um
mehrere Provider sauber zu schichten:

```tsx
<ProviderStack
  providers={[
    [QueryClientProvider, { client: queryClient }],
    [AuthProvider,         { client: authClient }],
    [PrismProvider,        { defaultSettings: { mode: 'dark', preset: 'midnight' } }],
    [RouterProvider,       { router }],
  ]}
>
  <Outlet />
</ProviderStack>
```

## State-Management — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism liefert Zustand-basierte Store-Factories (mit integriertem Immer +
DevTools + optionaler localStorage-Persistenz). Verwenden Sie
`createPrismStore` für allgemeinen State und `createPersistedStore`
für persistierten State mit versionsbewusster Migration:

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

Für persistierte Präferenzen mit Migrationen übergeben Sie eine `version`
sowie einen `migrate`-Callback über die Persist-Optionen:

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

Wenn Sie `version` erhöhen, durchläuft der persistierte State aus älteren
Versionen `migrate`, bevor er übernommen wird. (Siehe auch die
Hilfsfunktionen für versionierte Einstellungen in
`@omnitron-dev/prism/state`.)

## Barrierefreiheit {#accessibility}

`@omnitron-dev/prism/accessibility` exportiert die Sehsimulation über
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` und
`getVisionModeStyles`. Siehe [Barrierefreiheit](./accessibility.md) für
die konkrete API-Oberfläche und einen Verifizierungs-Workflow auf
Anwendungsebene.

## Netron-Integration — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Vorkonfigurierte Auth- und UI-Bindings für Apps, die über Netron mit einem Titan-Backend kommunizieren:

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

Für Multi-Backend-Setups:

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

Der Einstiegspunkt `@omnitron-dev/prism/netron` re-exportiert außerdem UI-Komponenten für Verbindungsstatus und Autorisierung (`ConnectionAware`, `RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`, `MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`, `BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`, `GuestGuard`, `Show`, `Hide`), Client-Token-Transports (`BearerClientTokenTransport`, `CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`), Auth-Error-Middleware (`createAuthErrorMiddleware`, `createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`, `createCsrfMiddleware`), `useNetronSensitiveQuery` (mit `SensitiveQueryOptions`) sowie alle `@omnitron-dev/netron-react`-Hooks — siehe [netron/react](../netron/react.md) für die vollständige Hook-Referenz.

## CLI — `prism`-Binary {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

Die CLI verwendet Vorlagen aus `templates/` (im Paket enthalten) sowie das Schema in `registry.json` für die Metadaten verfügbarer Komponenten.

## Best Practices {#best-practices}

- **Wählen Sie die kleinste passende Schicht.** Ein [`<DashboardBlock>`](./blocks.md) lässt sich schneller einsetzen als eine Komposition aus 12 Einzelkomponenten, schränkt Sie jedoch auf dessen Prop-API ein. Wechseln Sie auf [`<DashboardLayout>`](./layouts.md) + Einzelkomponenten, wenn Sie mehr Flexibilität benötigen.
- **Ein `<PrismProvider>` pro App.** Mehrere Provider erzeugen widersprüchliche Theme-Kontexte und doppelte `CssBaseline`-Regeln.
- **Verwenden Sie deklarierte Einstiegspunkte.** Schlagen Sie im [API-Index](../../reference/api-index.mdx) nach; beliebige Pfade zu einzelnen Komponenten werden nicht veröffentlicht.
- **Verwenden Sie schemagesteuerte Formulare.** [`<Field>` + `SchemaProvider`](./forms.md) sorgt für eine konsistente UX ohne Boilerplate pro Feld.
- **Stellen Sie Formularfehler mit `<FormAlert>` inline dar**; reservieren Sie Toasts (`<Snackbar>`) für flüchtige Hintergrundereignisse.
- **`createPrismStore` / `createPersistedStore` statt reinem Zustand** für jeden persistenten State — die Hilfsfunktionen für versionierte Einstellungen übernehmen Migrationen.

### Weiterführende Leitfäden {#further-guides}

- [State und Persistenz](./state.md) — Stores, Hydration und Migrationen.
- [HTTP-Client](./http.md) — REST-Anfragen, Abbruch (Cancellation) und Interceptors.
- [Komponenten-CLI](./cli.md) — lokalen Komponenten-Quellcode kopieren und pflegen.
- [API-Index](../../reference/api-index.mdx) — jeder deklarierte öffentliche Export.

## Siehe auch {#see-also}

- [Komponentenkatalog](./components.md) — über 50 Widgets mit Props und Beispielen
- [Blocks](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`
- [Layouts](./layouts.md) — drei App-Shells
- [Theme](./theme.md) — Farbpalette, Typografie, Dark Mode
- [Formulare](./forms.md) — schemagesteuerte Formularmuster
- [Hooks-Katalog](./hooks-catalog.md) — React-Hooks
- [netron-browser](../netron/browser.md) — der RPC-Client
- [netron-react](../netron/react.md) — React-Hooks für RPC
- [Frontend-Übersicht](../overview.md) — das Zusammenspiel der drei Pakete
