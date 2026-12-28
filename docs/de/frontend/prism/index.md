---
sidebar_position: 1
id: "de/frontend/prism/index"
slug: "/de/docs/frontend/prism"
title: "Übersicht"
description: "Design-System für produktive React-Frontends – MUI v9 + Prism."
locale: "de"
canonicalId: "frontend/prism/index"
canonicalSha256: "8ed96ceaae45e0a8"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> ist das Design-System. Vorgefertigte,
theme-bewusste Komponenten und ganze UI-Blöcke für den Aufbau
produktiver React-Frontends – basierend auf **MUI v9** + **React 19**,
integriert mit **react-hook-form + zod** und sofort einsatzbereit für
**Vite / Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Platzieren Sie bei React Server Components die Provider und interaktiven
Prism-Komponenten an der Client-Grenze. Die veröffentlichten UI-Einstiegspunkte
deklarieren `"use client"`. Importieren Sie `@omnitron-dev/prism/http` direkt
für serverseitige HTTP-Aufrufe.

:::tip{title="Idiome von React 19 + MUI v9"}
Prism nutzt die aktuellen Muster beider Upstream-Bibliotheken:

- **Kein `forwardRef`** – React 19 leitet `ref` direkt über Props weiter,
  sodass jede Komponente `ref` als normale Prop entgegennimmt.
- **`slotProps`-API** – der v9-Ersatz für die bisherigen Prop-Familien
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **Einheitliches `<Grid>` mit `size={{ xs, sm, md }}`** – die v1-Kurzform
  `<Grid item xs={...}>` entfällt.
- **Positionsklassen für gruppierte Steuerelemente** –
  `ToggleButtonGroup` und `ButtonGroup` versehen Kindelemente mit
  `firstButton` / `middleButton` / `lastButton`; Theme-Overrides
  adressieren diese Klassen statt des veralteten Geschwisterselektors
  `:not(:first-of-type)`.

Siehe [Komponenten → Refs (React 19)](./components.md#refs-react-19)
und [Komponenten → MUI-v9-Slot-Props](./components.md#mui-v9-slot-props)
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

- [**Blöcke**](./blocks.md) – kopieren Sie ein `<DashboardBlock>`, füllen Sie die
  Slots und liefern Sie einen vollständigen Screen aus.
- [**Layouts**](./layouts.md) – behalten Sie das Routing selbst in der Hand;
  nutzen Sie `<DashboardLayout>` für die App-Shell.
- [**Komponenten**](./components.md) – setzen Sie Oberflächen aus `<Card>` /
  `<Table>` / `<Drawer>` zusammen.
- [**Theme**](./theme.md) – Farbpalette, Typografie, Schatten,
  Dichte und Dark Mode.
- [**Formulare**](./forms.md) – schemabewusste Formulare mit `<Field>` +
  `SchemaProvider`.
- [**Hooks-Katalog**](./hooks-catalog.md) – alle 55 React-Hooks.
- [**Karten**](./maps.md) – selbst gehostete MapLibre-Karte, Marker,
  Punkt-Auswahl und Coverage-Layer.

## Subpfad-Exporte {#subpath-exports}

Öffentliche Subpfade sind explizite Paket-Exporte mit passenden JavaScript- und
TypeScript-Deklarationen. Verfügbar sind beispielsweise `./components/card`,
`./components/table`, `./components/tabs`, `./components/chart` und
`./components/map`. Ein Quellverzeichnis allein erzeugt noch keinen öffentlichen
Importpfad; Wildcard-Komponentenexporte gibt es nicht.

Benannte Importe aus dem Root-Paket oder `./components` verwerfen ungenutzte
Komponentenmodule. Der Import von `Card` behält weder Editor noch Karten oder
Chart-Engines bei. Wählen Sie einen öffentlichen Subpfad, wenn dadurch die
Lazy-Loading-Grenze einer Route klarer wird. Editoren, Karten,
Research-Dokumente und Emoji-Picker sollten zusammen mit den Routen geladen
werden, die sie verwenden.

Importieren Sie dokumentierte `styles.css`-Einträge explizit für Komponenten,
die CSS benötigen; diese Styles bleiben seiteneffektbehaftet und überstehen die
Produktionsoptimierung, während veröffentlichte `.d.ts`-Deklarationen interne
seiteneffektbehaftete CSS-Importe entfernen und die Immer-Store-Typerweiterung
von Zustand beibehalten. Die Registrierung von Kalender-Locales bleibt bei der
jeweiligen Komponente. Die CI baut Konsumenten aus dem echten Paketarchiv und
prüft sowohl das Entfernen ungenutzter Abhängigkeiten als auch den Erhalt von
Kalender-, Karten- und Stylesheet-Abhängigkeiten. Führen Sie nach dem
Workspace-Build `pnpm check:packages` aus, um diese Prüfung zu wiederholen.
Messen Sie die finalen Anwendungs-Chunks separat: Die Größe hängt von den
ausgewählten Komponenten, Peer-Dependencies und Routengrenzen ab.


| Subpfad | Exportierte Inhalte |
| ------- | ------------------- |
| `@omnitron-dev/prism` | Benannte Importe über die gesamte öffentliche API; ungenutzte Module werden verworfen |
| `@omnitron-dev/prism/ui` | Kuratierte MUI-v9-Primitive, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar` sowie `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, Farbpalette, Typografie, Schatten, Presets, Farb-Hilfsfunktionen |
| `@omnitron-dev/prism/identity` | Gemeinsame Theme-Overrides der Marke Omnitron (`omnitronTheme`), Tokens und `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` und über 45 semantische Icons |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, Provider-Kombinatoren (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), ARIA-Helfer (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Benannte Importe aus dem Komponentenkatalog (sowie 30 komponentenbezogene Subpfade unter `/components/*` – siehe [Komponentenkatalog](./components.md#opt-in-component-imports) – und seiteneffektbehaftete `styles.css`-Subpfade für `chart`, `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination` |
| `@omnitron-dev/prism/components/map` | MapLibre-Karte, Marker, Layer (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) und Ortssuche |
| `@omnitron-dev/prism/components/editor` | `<Editor>` allein als eigener Chunk |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` allein – der Datensatz ist ca. 80 kB gz groß |
| `@omnitron-dev/prism/forms` | Schemabewusste Formular-Helfer (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Alle 55 React-Hooks |
| `@omnitron-dev/prism/state` | Zustand-basierte Store-Factory (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Provider und Steuerelemente zur Sehfähigkeits-Simulation |
| `@omnitron-dev/prism/netron` | Einheitliches Netron-RPC, Typen für begrenzte Lesezugriffe (`QueryCapacityError`, `QueryLimits`), Auth-Guards, Verbindungs-UI (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), Token-Transports und Hooks |
| `@omnitron-dev/prism/http` | HTTP-Fetcher-Helfer (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | CLI-Helfer (genutzt vom Binary `prism`) |

Tree-Shaking funktioniert bei jedem Subpfad – importieren Sie den kleinsten
Umfang, den Ihr Bundler benötigt.

## Minimale Einrichtung {#minimum-wiring}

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
`createPrismTheme()` auf, um es zu übergeben, und es gibt auch keine
`theme`-Prop dafür. Der Provider liest den Settings-Store (persistiert, sodass
eigene Nutzereinstellungen einen Reload überdauern), greift für alles nicht
Gesetzte auf `defaultSettings` zurück, löst `mode: 'system'` gegen die
OS-Präferenz auf und ruft mit dem Ergebnis `createPrismTheme()` auf. Die
Omnitron-Konsole liefert `mode`, `preset` und `direction` über dieses
Settings-Interface.

`defaultSettings` akzeptiert `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` und
`navLayout`. Für Anpassungen auf MUI-Ebene verwenden Sie `themeOverrides`, das
in das generierte Theme gemergt wird; `config` trägt Theme-unabhängige
Konfiguration. `createPrismTheme()` wird exportiert, um ein Theme außerhalb des
Providers zu erzeugen (z. B. für einen eigenständigen MUI-Baum oder einen
Snapshot-Test), nicht um eines wieder hineinzureichen.

Über das Theme hinaus richtet der Provider den `CacheProvider` von Emotion, den
`ThemeProvider` von MUI, `PrismContext`, den dayjs-`LocalizationProvider`
(`dateAdapterLocale`, `dateLocaleText`), globale Styles für Sehfilter sowie
`CssBaseline` ein. Er mountet **weder** `<SnackbarProvider>` **noch**
`<PrismIconProvider>` – mounten Sie `<SnackbarProvider>` explizit, wenn Sie
`useSnackbar()` aufrufen, und `<PrismIconProvider>`, wenn Sie die semantische
Icon-Familie überschreiben.

Verwenden Sie für anspruchsvollere Apps `<ProviderStack>` (oder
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

## State-Management – `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism liefert Zustand-basierte Store-Factories (mit integriertem Immer +
DevTools + optionaler localStorage-Persistenz). Nutzen Sie `createPrismStore`
für allgemeinen State und `createPersistedStore` für persistierten State mit
versionsbewusster Migration:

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
Versionen vor der Übernahme zunächst `migrate`. (Siehe auch die Helfer für
versionierte Einstellungen in `@omnitron-dev/prism/state`.)

## Barrierefreiheit {#accessibility}

`@omnitron-dev/prism/accessibility` exportiert die Sehfähigkeits-Simulation über
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` und
`getVisionModeStyles`. Siehe [Barrierefreiheit](./accessibility.md) für die
konkrete API-Oberfläche und einen Prüf-Workflow auf Anwendungsebene.

## Netron-Integration – `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Vorverdrahtete Auth- und UI-Bindings für Apps, die über Netron mit einem
Titan-Backend kommunizieren:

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

Die CLI verwendet Vorlagen aus `templates/` (mit dem Paket ausgeliefert)
sowie das Schema in `registry.json` für die Metadaten verfügbarer Komponenten.

## Best Practices {#best-practices}

- **Wählen Sie die kleinste Ebene.** Ein [`<DashboardBlock>`](./blocks.md)
  ist schneller als die Komposition aus 12 Einzelkomponenten, schränkt Sie aber
  auf seine Prop-API ein. Wechseln Sie auf [`<DashboardLayout>`](./layouts.md)
  + Komponenten, wenn Sie Flexibilität brauchen.
- **Ein `<PrismProvider>` pro App.** Mehrere Provider erzeugen
  konfliktträchtige Theme-Kontexte und doppelte `CssBaseline`-Regeln.
- **Verwenden Sie deklarierte Einstiegspunkte.** Prüfen Sie den
  [API-Index](../../reference/api-index.mdx); beliebige Pfade zu einzelnen
  Komponenten werden nicht veröffentlicht.
- **Nutzen Sie schemagetriebene Formulare.** [`<Field>` +
  `SchemaProvider`](./forms.md) sorgt für konsistente UX ganz ohne Boilerplate
  pro Feld.
- **Stellen Sie Formularfehler mit `<FormAlert>` inline dar**; reservieren Sie
  Toasts (`<Snackbar>`) für flüchtige Hintergrundereignisse.
- **`createPrismStore` / `createPersistedStore` statt reinem Zustand**
  für jeden State, der persistiert wird – die Helfer für versionierte
  Einstellungen übernehmen Migrationen.

### Weiterführende Anleitungen {#further-guides}

- [State und Persistenz](./state.md) – Stores, Hydration und Migrationen.
- [HTTP-Client](./http.md) – REST-Anfragen, Abbruch und Interceptoren.
- [Komponenten-CLI](./cli.md) – lokalen Komponenten-Quellcode kopieren und pflegen.
- [API-Index](../../reference/api-index.mdx) – jeder deklarierte öffentliche Export.

## Siehe auch {#see-also}

- [Komponentenkatalog](./components.md) – über 50 Widgets mit Props + Beispielen
- [Blöcke](./blocks.md) – `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`
- [Layouts](./layouts.md) – drei App-Shells
- [Theme](./theme.md) – Farbpalette, Typografie, Dark Mode
- [Formulare](./forms.md) – schemabewusste Formularmuster
- [Hooks-Katalog](./hooks-catalog.md) – React-Hooks
- [netron-browser](../netron/browser.md) – der RPC-Client
- [netron-react](../netron/react.md) – React-Hooks für RPC
- [Frontend-Übersicht](../overview.md) – das Zusammenspiel der drei Pakete
