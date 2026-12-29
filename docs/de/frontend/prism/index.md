---
sidebar_position: 1
id: "de/frontend/prism/index"
slug: "/de/docs/frontend/prism"
title: "Übersicht"
description: "Design-System für produktive React-Frontends — MUI v9 + Prism."
locale: "de"
canonicalId: "frontend/prism/index"
canonicalSha256: "73d3076780ddbae9"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> ist das Design-System. Vorkomponierte,
Theme-bewusste Komponenten und ganze UI-Blöcke für den Aufbau
produktiver React-Frontends — basierend auf **MUI v9** + **React 19**,
integriert mit **react-hook-form + zod** und sofort einsatzbereit für
**Vite / Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Platzieren Sie bei React Server Components die Provider und interaktiven
Prism-Komponenten an der Client-Grenze. Die veröffentlichten UI-Einstiegspunkte
deklarieren `"use client"`. Zu den serverneutralen Einstiegspunkten ohne
`"use client"` (und ohne React- oder MUI-Runtime-Abhängigkeit) gehören
`@omnitron-dev/prism/http`, `@omnitron-dev/prism/update-monitor` und
`@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Idiome für React 19 + MUI v9"}
Prism nutzt die neuesten Patterns beider Upstreams:

- **Kein `forwardRef`** — React 19 reicht `ref` direkt über Props durch,
  sodass jede Komponente `ref` als reguläre Prop entgegennimmt.
- **`slotProps`-API** — der v9-Ersatz für die veralteten Prop-Familien
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **Vereinheitlichtes `<Grid>` mit `size={{ xs, sm, md }}`** — die
  Kurzschreibweise `<Grid item xs={...}>` aus v1 entfällt.
- **Positionsklassen für gruppierte Steuerelemente** —
  `ToggleButtonGroup` und `ButtonGroup` versehen Kindelemente mit
  `firstButton` / `middleButton` / `lastButton`; Theme-Overrides zielen
  auf diese Klassen statt auf den veralteten Geschwister-Selektor
  `:not(:first-of-type)`.

Siehe [Komponenten → Refs (React 19)](./components.md#refs-react-19)
und [Komponenten → MUI v9 Slot-Props](./components.md#mui-v9-slot-props)
für die Migrationsübersicht auf Konsumentenseite.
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

Wählen Sie die Ebene, die zu Ihren Anforderungen passt:

- [**Blocks**](./blocks.md) — kopieren Sie einen `<DashboardBlock>`, füllen
  Sie die Slots und liefern Sie eine Ansicht aus.
- [**Layouts**](./layouts.md) — behalten Sie die Kontrolle über das Routing;
  nutzen Sie `<DashboardLayout>` als Anwendungsgerüst.
- [**Components**](./components.md) — bauen Sie Oberflächen aus `<Card>` /
  `<Table>` / `<Drawer>` zusammen.
- [**Theme**](./theme.md) — Farbpalette, Typografie, Schatten, Dichte und
  Dark Mode.
- [**Forms**](./forms.md) — schemabewusste Formulare mit `<Field>` +
  `SchemaProvider`.
- [**Hooks-Katalog**](./hooks-catalog.md) — alle 55 React-Hooks.
- [**Maps**](./maps.md) — selbst gehostete MapLibre-Karte, Marker,
  Punktauswahl und Abdeckungs-Layer.

## Subpath-Exporte {#subpath-exports}

Öffentliche Subpaths sind explizite Paket-Exporte mit passenden JavaScript- und
TypeScript-Deklarationen. Verfügbar sind beispielsweise `./components/card`,
`./components/table`, `./components/tabs`, `./components/chart` und
`./components/map`. Ein Quellverzeichnis allein erzeugt keinen öffentlichen
Importpfad; es gibt keine Wildcard-Exporte für Komponenten.

Benannte Importe aus dem Root-Paket oder `./components` verwerfen ungenutzte
Komponentenmodule. Der Import von `Card` behält weder den Editor noch die
Karten- oder Diagramm-Engines im Bundle. Wählen Sie einen öffentlichen Subpath,
wenn dadurch die Lazy-Loading-Grenze einer Route klarer wird. Editoren,
Karten, Research-Dokumente und Emoji-Picker sollten nur mit den Routen geladen
werden, die sie tatsächlich verwenden.

Importieren Sie dokumentierte `styles.css`-Einstiegspunkte explizit für
Komponenten, die CSS benötigen; diese Styles behalten ihren Side-Effect-Charakter
und überstehen die Produktionsoptimierung, während veröffentlichte
`.d.ts`-Deklarationen interne Side-Effect-CSS-Importe entfernen und die
Immer-Store-Typerweiterung von Zustand beibehalten. Die Registrierung von
Kalender-Locales verbleibt bei ihrer jeweiligen Komponente. Die CI erstellt
Konsumenten-Builds direkt aus dem echten Paketarchiv und prüft sowohl das
Entfernen ungenutzter Abhängigkeiten als auch den Erhalt von Kalender-,
Karten- und Stylesheet-Abhängigkeiten. Führen Sie nach dem Workspace-Build
`pnpm check:packages` aus (oder `pnpm -F @omnitron-dev/prism run test:dist`,
um gebaute Einstiegspunkte, statische Importe und Byte-Budgets direkt zu
inspizieren). Messen Sie die finalen Anwendungs-Chunks separat: deren Größe
hängt von den ausgewählten Komponenten, Peer-Dependencies und Routengrenzen ab.


| Subpath | Exportierte Inhalte |
| ------- | ------------------- |
| `@omnitron-dev/prism` | Benannte Importe über die gesamte öffentliche API; ungenutzte Module werden verworfen |
| `@omnitron-dev/prism/ui` | Kuratierte MUI-v9-Primitives, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar` sowie `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, Farbpalette, Typografie, Schatten, Presets, Farb-Hilfsfunktionen, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Gemeinsame Omnitron-Marken-Theme-Overrides (`omnitronTheme`), Tokens und `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` und über 45 semantische Icons |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, Provider-Kombinatoren (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), ARIA-Hilfsfunktionen (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | Fest auf LTR eingestellter `<PrismProvider>`, `<PrismThemeScript>`, `createPrismSsrThemeScope` und `usePrismContext` ohne Bündelung von `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Benannte Importe aus dem Komponentenkatalog (plus 37 komponentenbezogene Subpaths unter `/components/*` — siehe [Komponentenkatalog](./components.md#opt-in-component-imports) — sowie 5 Side-Effect-`styles.css`-Subpaths für `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | MapLibre-Karte (wird beim Mounten per Lazy-Loading mit PMTiles geladen), Marker, Layer (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) und Ortssuche |
| `@omnitron-dev/prism/components/editor` | `<Editor>` mit Code-Blöcken samt Syntax-Highlighting als eigener Chunk |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` mit einfachen editierbaren Code-Blöcken — lässt Lowlight-Grammatiken und Sprachauswahl weg |
| `@omnitron-dev/prism/components/tiptap-renderer` | Schreibgeschützter `<TipTapRenderer>` und `registerTipTapNode` ohne Editor-Abhängigkeiten |
| `@omnitron-dev/prism/components/markdown-view` | Bereinigter Markdown- + HTML-Renderer `<MarkdownView>` ohne Grammatiken für Syntax-Highlighting |
| `@omnitron-dev/prism/components/emoji` | Glyphen-Renderer `<Emoji>` ohne den Suchkatalog des Emoji-Pickers |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` allein — der Datensatz umfasst ca. 80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` ohne die vollständige Filter-Toolbar oder das Icon-Barrel |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Eigenständiges Status-Badge `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | Serverneutrales `createUpdateMonitor` (kein `"use client"`, kein React oder MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Serverneutrale Hilfsfunktionen zur Formatierung von Dezimalzahlen und Coin-Beträgen (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Schemabewusste Formular-Hilfsfunktionen (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Alle 55 React-Hooks |
| `@omnitron-dev/prism/state` | Zustand-basierte Store-Factory (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider und Steuerelemente zur Simulation von Sehbeeinträchtigungen |
| `@omnitron-dev/prism/netron` | Vereinheitlichtes Netron-RPC, Typen für begrenzte Leseabfragen (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, Auth-Guards, Verbindungs-UI (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), Token-Transports und Hooks |
| `@omnitron-dev/prism/http` | Serverneutrale HTTP-Fetcher-Hilfsfunktionen (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | CLI-Hilfsfunktionen (verwendet vom `prism`-Binary) |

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

`<PrismProvider>` erstellt das Theme selbst — Sie rufen
`createPrismTheme()` nicht manuell auf und übergeben das Ergebnis nicht
weiter, und es existiert keine `theme`-Prop dafür. Der Provider liest den
Settings-Store aus (persistiert, sodass eigene Benutzereinstellungen ein
Neuladen überstehen), greift für nicht gesetzte Werte auf
`defaultSettings` zurück, löst `mode: 'system'` anhand der
Betriebssystem-Präferenz auf und ruft `createPrismTheme()` mit dem
Ergebnis auf. Die Omnitron-Konsole stellt `mode`, `preset` und
`direction` über diese Settings-Schnittstelle bereit.

`defaultSettings` akzeptiert `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` und
`navLayout`. Für Anpassungen auf MUI-Ebene verwenden Sie `themeOverrides`,
das in das generierte Theme zusammengeführt wird; `config` enthält
Konfigurationen außerhalb des Themes. `createPrismTheme()` wird exportiert,
um ein Theme außerhalb des Providers zu erstellen (etwa für einen
eigenständigen MUI-Baum oder einen Snapshot-Test), nicht um eines wieder
hineinzugeben.

Über das Theme hinaus richtet der Provider den `CacheProvider` von Emotion,
den `ThemeProvider` von MUI, `PrismContext`, den dayjs-`LocalizationProvider`
(`dateAdapterLocale`, `dateLocaleText`), globale Styles für
Sehbeeinträchtigungs-Filter sowie `CssBaseline` ein. Er bindet
`<SnackbarProvider>` und `<PrismIconProvider>` **nicht** automatisch ein —
binden Sie `<SnackbarProvider>` explizit ein, wenn Sie `useSnackbar()`
aufrufen, und `<PrismIconProvider>`, wenn Sie die semantische Icon-Familie
überschreiben.

Für komplexere Anwendungen nutzen Sie `<ProviderStack>` (oder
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
DevTools + optionaler localStorage-Persistierung). Verwenden Sie
`createPrismStore` für allgemeinen State und `createPersistedStore` für
persistierten State mit versionsbewusster Migration:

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

Für persistierte Einstellungen mit Migrationen übergeben Sie eine `version`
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

Wenn Sie `version` erhöhen, durchläuft persistierter State aus älteren
Versionen vor der Übernahme zunächst `migrate`. (Siehe auch die
Hilfsfunktionen für versionierte Einstellungen in `@omnitron-dev/prism/state`.)

## Barrierefreiheit {#accessibility}

`@omnitron-dev/prism/accessibility` exportiert die Simulation von
Sehbeeinträchtigungen über `VisionModeProvider`, `useVisionMode`,
`VISION_MODE_OPTIONS` und `getVisionModeStyles`. Siehe
[Barrierefreiheit](./accessibility.md) für den tatsächlichen Funktionsumfang
und einen Verifizierungs-Workflow auf Anwendungsebene.

## Netron-Integration — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Vorkonfigurierte Auth- und UI-Bindings für Anwendungen, die über Netron mit
einem Titan-Backend kommunizieren:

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

Der Einstiegspunkt `@omnitron-dev/prism/netron` re-exportiert außerdem
UI-Komponenten für Verbindungsstatus und Autorisierung (`ConnectionAware`,
`RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), Client-Token-Transports
(`BearerClientTokenTransport`, `CookieClientTokenTransport`,
`HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`),
Auth-Fehler-Middleware (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`), `useNetronSensitiveQuery` (mit
`SensitiveQueryOptions`) sowie alle Hooks aus `@omnitron-dev/netron-react` —
siehe [netron/react](../netron/react.md) für die vollständige Hook-Referenz.

## CLI — `prism`-Binary {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

Die CLI verwendet Vorlagen aus `templates/` (im Paket enthalten) sowie das
Schema in `registry.json` für verfügbare Komponenten-Metadaten.

## Best Practices {#best-practices}

- **Wählen Sie die kleinste Ebene.** Ein [`<DashboardBlock>`](./blocks.md)
  ist schneller einsatzbereit als die Zusammenstellung aus 12 Komponenten, schränkt
  Sie jedoch auf seine Prop-API ein. Wechseln Sie auf [`<DashboardLayout>`](./layouts.md)
  + Komponenten, wenn Sie Flexibilität benötigen.
- **Ein `<PrismProvider>` pro App.** Mehrere Provider erzeugen
  widersprüchliche Theme-Kontexte und doppelte `CssBaseline`-Regeln.
- **Verwenden Sie deklarierte Einstiegspunkte.** Konsultieren Sie den [API-Index](../../reference/api-index.mdx);
  beliebige Pfade pro Komponente werden nicht veröffentlicht.
- **Verwenden Sie schemagesteuerte Formulare.** [`<Field>` +
  `SchemaProvider`](./forms.md) sorgt für eine konsistente UX ganz ohne
  Boilerplate pro Feld.
- **Zeigen Sie Formularfehler inline mit `<FormAlert>` an**; reservieren Sie
  Toasts (`<Snackbar>`) für flüchtige Hintergrundereignisse.
- **`createPrismStore` / `createPersistedStore` statt reinem
  Zustand** für jeden persistenten State — die Hilfsfunktionen für
  versionierte Einstellungen übernehmen Migrationen.

### Weiterführende Anleitungen {#further-guides}

- [State und Persistenz](./state.md) — Stores, Hydration und Migrationen.
- [HTTP-Client](./http.md) — REST-Anfragen, Abbruch und Interceptoren.
- [Komponenten-CLI](./cli.md) — lokalen Komponenten-Quellcode kopieren und pflegen.
- [API-Index](../../reference/api-index.mdx) — jeder deklarierte öffentliche Export.

## Siehe auch {#see-also}

- [Komponentenkatalog](./components.md) — über 50 Widgets mit
  Props + Beispielen
- [Blocks](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Layouts](./layouts.md) — drei App-Shells
- [Theme](./theme.md) — Farbpalette, Typografie, Dark Mode
- [Formulare](./forms.md) — schemafähige Formularmuster
- [Hooks-Katalog](./hooks-catalog.md) — React-Hooks
- [netron-browser](../netron/browser.md) — der RPC-Client
- [netron-react](../netron/react.md) — React-Hooks für RPC
- [Frontend-Übersicht](../overview.md) — der Gesamtüberblick über die drei Pakete
