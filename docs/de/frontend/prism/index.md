---
sidebar_position: 1
id: "de/frontend/prism/index"
slug: "/de/docs/frontend/prism"
title: "Übersicht"
description: "Designsystem für produktive React-Frontends – MUI v9 + Prism."
locale: "de"
canonicalId: "frontend/prism/index"
canonicalSha256: "cfd1734b680c39f6"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> ist das Designsystem. Vorkomponierte,
Theme-fähige Komponenten und ganze UI-Blöcke für die Entwicklung
produktiver React-Frontends – basierend auf **MUI v9** + **React 19**,
integriert mit **react-hook-form + zod**, sofort einsatzbereit für **Vite /
Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Platzieren Sie bei React Server Components die Provider und interaktiven
Prism-Komponenten an der Client-Grenze. Die veröffentlichten UI-Einstiegspunkte
deklarieren `"use client"`. Importieren Sie `@omnitron-dev/prism/http` direkt
für serverseitige HTTP-Aufrufe.

:::tip{title="React 19 + MUI v9-Idiome"}
Prism nutzt die neuesten Patterns beider Upstreams:

- **Kein `forwardRef`** – React 19 leitet `ref` direkt über Props
  weiter, sodass jede Komponente `ref` als normale Prop entgegennimmt.
- **`slotProps`-API** – der v9-Ersatz für die veralteten Familien
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **Vereinheitlichtes `<Grid>` mit `size={{ xs, sm, md }}`** – die
  Kurzschreibweise `<Grid item xs={...}>` aus v1 entfällt.
- **Positionsklassen für gruppierte Steuerelemente** –
  `ToggleButtonGroup` und `ButtonGroup` markieren Kindelemente mit
  `firstButton` / `middleButton` / `lastButton`; Theme-Overrides
  zielen auf diese Klassen statt auf den veralteten
  Geschwister-Selektor `:not(:first-of-type)`.

Siehe [Komponenten → Refs (React 19)](./components.md#refs-react-19)
und [Komponenten → MUI v9 Slot-Props](./components.md#mui-v9-slot-props)
für den Migrations-Spickzettel auf Konsumentenseite.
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

- [**Blöcke**](./blocks.md) – kopieren Sie einen `<DashboardBlock>`,
  füllen Sie die Slots und liefern Sie eine fertige Ansicht aus.
- [**Layouts**](./layouts.md) – übernehmen Sie das Routing selbst; nutzen Sie
  `<DashboardLayout>` als Grundgerüst.
- [**Komponenten**](./components.md) – stellen Sie Ihre Oberfläche aus `<Card>` /
  `<Table>` / `<Drawer>` zusammen.
- [**Theme**](./theme.md) – Farbpalette, Typografie, Schatten,
  Dichte und Dark Mode.
- [**Formulare**](./forms.md) – schemabewusste Formulare mit `<Field>` +
  `SchemaProvider`.
- [**Hooks-Katalog**](./hooks-catalog.md) – alle 55 React-Hooks.
- [**Karten**](./maps.md) – selbst gehostete MapLibre-Karte, Marker,
  Punktauswahl und Abdeckungsebene.

## Subpath-Exporte {#subpath-exports}

Öffentliche Subpaths sind explizite Paket-Exporte mit passenden JavaScript- und
TypeScript-Deklarationen. Beispielsweise stehen `./components/card`,
`./components/table`, `./components/tabs`, `./components/chart` und
`./components/map` zur Verfügung. Ein Quellverzeichnis allein erzeugt noch keinen
öffentlichen Importpfad; es gibt keine Wildcard-Exporte für Komponenten.

Benannte Importe aus dem Root-Paket oder aus `./components` verwerfen ungenutzte
Komponentenmodule. Durch den Import von `Card` werden weder der Editor noch Karten
oder Chart-Engines im Bundle behalten. Wählen Sie einen öffentlichen Subpath, wenn
dies die Lazy-Loading-Grenze einer Route klarer macht. Editoren, Karten,
Research-Dokumente und Emoji-Picker sollten erst zusammen mit den Routen geladen
werden, die sie verwenden.

Importieren Sie dokumentierte `styles.css`-Einstiegspunkte explizit für
Komponenten, die CSS benötigen; diese Styles behalten ihren Seiteneffekt-Status
und bleiben bei der Produktionsoptimierung erhalten. Die Registrierung der
Kalender-Locales bleibt bei der jeweiligen Komponente. Die CI erstellt Konsumenten
aus dem echten Paketarchiv und prüft sowohl das Entfernen ungenutzter
Abhängigkeiten als auch den Erhalt von Kalender-, Karten- und
Stylesheet-Abhängigkeiten. Führen Sie nach dem Workspace-Build
`pnpm check:packages` aus, um diese Prüfung zu wiederholen. Messen Sie die finalen
Anwendungs-Chunks separat: Die Größe hängt von den gewählten Komponenten,
Peer-Abhängigkeiten und Routengrenzen ab.


| Subpath | Exportierte Inhalte |
| ------- | ------------------- |
| `@omnitron-dev/prism` | Benannte Importe über die gesamte öffentliche API; ungenutzte Module werden verworfen |
| `@omnitron-dev/prism/ui` | Kuratierte MUI v9-Basisbausteine, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar` sowie `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, Farbpalette, Typografie, Schatten, Presets und Farbhilfsfunktionen |
| `@omnitron-dev/prism/identity` | Gemeinsame Omnitron-Marken-Theme-Overrides (`omnitronTheme`), Tokens sowie `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` und über 45 semantische Icons |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, Provider-Kombinatoren (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), ARIA-Hilfsfunktionen (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Benannte Importe aus dem Komponentenkatalog (sowie 30 komponentenbezogene Subpaths unter `/components/*` – siehe [Komponentenkatalog](./components.md#opt-in-component-imports) – und seiteneffektbehaftete `styles.css`-Subpaths für `chart`, `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination` |
| `@omnitron-dev/prism/components/map` | MapLibre-Karte, Marker, Ebenen (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) und Ortssuche |
| `@omnitron-dev/prism/components/editor` | `<Editor>` einzeln als eigener Chunk |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` einzeln – der Datensatz ist ca. 80 kB (gzip) groß |
| `@omnitron-dev/prism/forms` | Schemabewusste Formular-Hilfsfunktionen (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Alle 55 React-Hooks |
| `@omnitron-dev/prism/state` | Zustand-basierte Store-Factory (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider und Steuerelemente für die Sehbeeinträchtigungssimulation |
| `@omnitron-dev/prism/netron` | Vereinheitlichtes Netron-RPC, Auth-Guards, Verbindungs-UI (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), Token-Transporte und Hooks |
| `@omnitron-dev/prism/http` | HTTP-Fetcher-Hilfsfunktionen (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | CLI-Hilfsfunktionen (genutzt vom `prism`-Binary) |

Tree-Shaking funktioniert bei jedem Subpath – importieren Sie jeweils den
kleinstmöglichen Umfang, den Ihr Bundler benötigt.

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

`<PrismProvider>` erstellt das Theme selbst – Sie rufen nicht
`createPrismTheme()` auf, um es zu übergeben, und es gibt keine `theme`-Prop,
an die Sie es übergeben könnten. Der Provider liest den Settings-Store (der
persistiert wird, sodass Nutzereinstellungen ein Neuladen überstehen), greift für
nicht gesetzte Werte auf `defaultSettings` zurück, löst `mode: 'system'` anhand
der Betriebssystempräferenz auf und ruft mit dem Ergebnis `createPrismTheme()`
auf. Die Omnitron-Konsole stellt `mode`, `preset` und `direction` über diese
Settings-Schnittstelle bereit.

`defaultSettings` akzeptiert `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` und
`navLayout`. Für Anpassungen auf MUI-Ebene verwenden Sie `themeOverrides`, die
mit dem generierten Theme zusammengeführt werden; `config` enthält die nicht
theme-bezogene Konfiguration. `createPrismTheme()` wird exportiert, um ein Theme
außerhalb des Providers zu erstellen (etwa für einen eigenständigen MUI-Baum
oder einen Snapshot-Test), nicht jedoch, um es wieder in den Provider
zurückzuspeisen.

Über das Theme hinaus richtet der Provider Emotions `CacheProvider`, MUIs
`ThemeProvider`, `PrismContext`, den dayjs-`LocalizationProvider`
(`dateAdapterLocale`, `dateLocaleText`), globale Styles für Sehfilter sowie
`CssBaseline` ein. Er bindet **weder** `<SnackbarProvider>` **noch**
`<PrismIconProvider>` ein – binden Sie `<SnackbarProvider>` explizit ein, wenn
Sie `useSnackbar()` aufrufen, und `<PrismIconProvider>`, wenn Sie die
semantische Icon-Familie überschreiben.

Für komplexere Anwendungen nutzen Sie `<ProviderStack>` (oder `composeProviders`,
`createProviderStack`, `conditionalProvider`, `filterProviders`,
`withProviderProps` aus `@omnitron-dev/prism/core`), um mehrere Provider sauber
zu schichten:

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

## Zustandsverwaltung – `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism liefert Zustand-basierte Store-Factories mit (Immer + DevTools +
optional integrierter localStorage-Persistierung). Verwenden Sie
`createPrismStore` für allgemeinen Zustand und `createPersistedStore`
für persistierten Zustand mit versionsbewusster Migration:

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

Wenn Sie `version` erhöhen, durchläuft persistierter Zustand aus älteren
Versionen zunächst `migrate`, bevor er übernommen wird. (Siehe auch die
Hilfsfunktionen für versionierte Einstellungen in `@omnitron-dev/prism/state`.)

## Barrierefreiheit {#accessibility}

`@omnitron-dev/prism/accessibility` exportiert die Sehbeeinträchtigungssimulation
über `VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` und
`getVisionModeStyles`. Siehe [Barrierefreiheit](./accessibility.md) für den
tatsächlichen Funktionsumfang und einen Verifizierungs-Workflow auf
Anwendungsebene.

## Netron-Integration – `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Vorkonfigurierte Auth- + UI-Bindings für Anwendungen, die über Netron
mit einem Titan-Backend kommunizieren:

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
`GuestGuard`, `Show`, `Hide`), Client-Token-Transporte
(`BearerClientTokenTransport`, `CookieClientTokenTransport`,
`HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`),
Auth-Error-Middleware (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`) sowie alle Hooks aus `@omnitron-dev/netron-react` –
siehe [netron/react](../netron/react.md) für die vollständige Hook-Referenz.

## CLI – `prism`-Binary {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

Die CLI nutzt Vorlagen aus `templates/` (im Paket enthalten) sowie
das Schema in `registry.json` für die Metadaten verfügbarer Komponenten.

## Best Practices {#best-practices}

- **Wählen Sie die kleinste passende Ebene.** Ein [`<DashboardBlock>`](./blocks.md)
  ist schneller umgesetzt als das Zusammenstellen aus 12 Einzelkomponenten,
  schränkt Sie jedoch auf dessen Prop-API ein. Wechseln Sie zu
  [`<DashboardLayout>`](./layouts.md) + Komponenten, wenn Sie Flexibilität benötigen.
- **Ein `<PrismProvider>` pro App.** Mehrere Provider erzeugen
  widersprüchliche Theme-Kontexte und doppelte `CssBaseline`-Regeln.
- **Verwenden Sie deklarierte Einstiegspunkte.** Schlagen Sie im
  [API-Index](../../reference/api-index.mdx) nach; beliebige
  Einzelkomponenten-Pfade werden nicht veröffentlicht.
- **Nutzen Sie schemagetriebene Formulare.** [`<Field>` +
  `SchemaProvider`](./forms.md) liefert konsistente UX ohne
  Boilerplate pro Feld.
- **Zeigen Sie Formularfehler inline mit `<FormAlert>` an**; reservieren Sie
  Toasts (`<Snackbar>`) für flüchtige Hintergrundereignisse.
- **Bevorzugen Sie `createPrismStore` / `createPersistedStore` gegenüber
  direktem Zustand** für jeden persistierten Zustand – die Hilfsfunktionen für
  versionierte Einstellungen übernehmen Migrationen automatisch.

### Weiterführende Anleitungen {#further-guides}

- [Zustand und Persistenz](./state.md) – Stores, Hydration und Migrationen.
- [HTTP-Client](./http.md) – REST-Anfragen, Abbruchsteuerung und Interzeptoren.
- [Komponenten-CLI](./cli.md) – lokalen Komponenten-Quellcode kopieren und pflegen.
- [API-Index](../../reference/api-index.mdx) – jeder deklarierte öffentliche Export.

## Siehe auch {#see-also}

- [Komponentenkatalog](./components.md) – über 50 Widgets mit
  Props + Beispielen
- [Blöcke](./blocks.md) – `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Layouts](./layouts.md) – drei App-Grundgerüste
- [Theme](./theme.md) – Farbpalette, Typografie, Dark Mode
- [Formulare](./forms.md) – schemabewusste Formular-Patterns
- [Hooks-Katalog](./hooks-catalog.md) – React-Hooks
- [netron-browser](../netron/browser.md) – der RPC-Client
- [netron-react](../netron/react.md) – React-Hooks für RPC
- [Frontend-Übersicht](../overview.md) – das Zusammenspiel der drei Pakete
