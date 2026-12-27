---
sidebar_position: 1
id: "de/frontend/prism/index"
slug: "/de/docs/frontend/prism"
title: "Übersicht"
description: "Design-System für produktive React-Frontends — MUI v9 + Prism."
locale: "de"
canonicalId: "frontend/prism/index"
canonicalSha256: "7fb0161d9c03dbd3"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> ist das Design-System. Vorkomponierte,
Theme-fähige Komponenten und ganze UI-Blöcke für den Aufbau
produktiver React-Frontends — basierend auf **MUI v9** + **React 19**,
integriert mit **react-hook-form + zod** und sofort einsatzbereit für
**Vite / Next / Remix**.

```bash
pnpm add @omnitron-dev/prism
```

Platzieren Sie bei React Server Components die Provider und interaktiven
Prism-Komponenten an der Client-Grenze. Die veröffentlichten UI-Einstiegspunkte
deklarieren `"use client"`. Importieren Sie `@omnitron-dev/prism/http` direkt
für serverseitige HTTP-Aufrufe.

:::tip{title="React-19- + MUI-v9-Idiome"}
Prism nutzt die aktuellen Muster beider Upstreams:

- **Kein `forwardRef`** — React 19 leitet `ref` direkt über Props
  weiter, sodass jede Komponente `ref` als normales Prop entgegennimmt.
- **`slotProps`-API** — der v9-Ersatz für die veralteten Prop-Familien
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **Einheitliches `<Grid>` mit `size={{ xs, sm, md }}`** — die
  v1-Kurzschreibweise `<Grid item xs={...}>` ist entfallen.
- **Positionsklassen für gruppierte Steuerelemente** —
  `ToggleButtonGroup` und `ButtonGroup` versehen Kindelemente mit
  `firstButton` / `middleButton` / `lastButton`; Theme-Overrides
  zielen auf diese Klassen statt auf den veralteten
  Geschwister-Selektor `:not(:first-of-type)`.

Siehe [Komponenten → Refs (React 19)](./components.md#refs-react-19)
und [Komponenten → MUI-v9-Slot-Props](./components.md#mui-v9-slot-props)
für eine kompakte Migrationsübersicht auf Konsumentenseite.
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

- [**Blocks**](./blocks.md) — einen `<DashboardBlock>` kopieren, die
  Slots befüllen und eine Ansicht ausliefern.
- [**Layouts**](./layouts.md) — das Routing selbst verwalten;
  `<DashboardLayout>` als Grundgerüst nutzen.
- [**Komponenten**](./components.md) — aus `<Card>` /
  `<Table>` / `<Drawer>` zusammensetzen.
- [**Theme**](./theme.md) — Farbpalette, Typografie, Schatten,
  Dichte, Dark Mode.
- [**Formulare**](./forms.md) — schemagestützte Formulare mit `<Field>` +
  `SchemaProvider`.
- [**Hooks-Katalog**](./hooks-catalog.md) — alle 48 React-Hooks.
- [**Karten**](./maps.md) — selbst gehostete MapLibre-Karte, Marker,
  Point Picker und Abdeckungsebene.

## Subpath-Exporte {#subpath-exports}

Öffentliche Subpaths sind explizite Paket-Exporte mit passenden JavaScript- und
TypeScript-Deklarationen. Beispielsweise stehen `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart` und `./components/map` zur Verfügung.
Ein Quellverzeichnis allein erzeugt noch keinen öffentlichen Importpfad; es gibt
keine Wildcard-Komponentenexporte.

Benannte Importe aus dem Root-Paket oder aus `./components` verwerfen ungenutzte
Komponentenmodule. Der Import von `Card` behält weder Editor-, Karten- noch
Chart-Engines im Bundle. Wählen Sie einen öffentlichen Subpath, wenn dadurch die
Lazy-Loading-Grenze einer Route klarer wird. Editoren, Karten, Research-Dokumente
und Emoji-Picker sollten zusammen mit den Routen geladen werden, die sie verwenden.

Importieren Sie dokumentierte `styles.css`-Einträge explizit für Komponenten, die
CSS benötigen; diese Styles bleiben seiteneffektbehaftet und überstehen die
Produktionsoptimierung. Die Registrierung der Kalender-Locales verbleibt bei der
jeweiligen Komponente. Die CI erstellt Konsumenten aus dem echten Paketarchiv und
prüft sowohl das Entfernen ungenutzter Abhängigkeiten als auch den Erhalt von
Kalender-, Karten- und Stylesheet-Abhängigkeiten. Führen Sie nach dem
Workspace-Build `pnpm check:packages` aus, um diese Prüfung zu wiederholen.
Messen Sie die finalen Anwendungs-Chunks separat: Die Größe hängt von den
gewählten Komponenten, Peer-Dependencies und Routengrenzen ab.


| Subpath | Was exportiert wird |
| ------- | --------------- |
| `@omnitron-dev/prism` | Benannte Importe über die gesamte öffentliche API; ungenutzte Module werden verworfen |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, Farbpalette, Typografie, Schatten, Presets |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, Context-Primitive |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>` |
| `@omnitron-dev/prism/components` | Benannte Importe aus dem Komponentenkatalog |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable` |
| `@omnitron-dev/prism/components/map` | MapLibre-Karte, Marker, Ebenen und Ortssuche |
| `@omnitron-dev/prism/components/editor` | `<Editor>` allein, als eigener Chunk |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` allein — der Datensatz umfasst ca. 80 kB gz |
| `@omnitron-dev/prism/forms` | Schemagestützte Formular-Hilfsfunktionen |
| `@omnitron-dev/prism/hooks` | 48 React-Hooks |
| `@omnitron-dev/prism/state` | Zustand-basierte Store-Factory |
| `@omnitron-dev/prism/accessibility` | Provider und Steuerelemente zur Sehstärkensimulation |
| `@omnitron-dev/prism/netron` | Vorverdrahtete Netron-Auth-/UI-Bindings |
| `@omnitron-dev/prism/http` | HTTP-Fetcher-Hilfsfunktionen |
| `@omnitron-dev/prism/cli` | CLI-Hilfsfunktionen (verwendet vom `prism`-Binary) |

Tree-Shaking funktioniert bei jedem Subpath — importieren Sie den kleinsten Umfang,
den Ihr Bundler benötigt.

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

`<PrismProvider>` erstellt das Theme selbst — Sie rufen `createPrismTheme()`
nicht manuell auf und übergeben es nicht, und es gibt auch kein `theme`-Prop
dafür. Er liest den Settings-Store (persistiert, sodass eigene
Benutzereinstellungen einen Reload überdauern), greift bei nicht gesetzten
Werten auf `defaultSettings` zurück, löst `mode: 'system'` gegen die
Betriebssystem-Präferenz auf und ruft `createPrismTheme()` mit dem Ergebnis auf.
Die Omnitron Console stellt `mode`, `preset` und `direction` über diese
Settings-Schnittstelle bereit.

`defaultSettings` akzeptiert `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` und
`navLayout`. Für Anpassungen auf MUI-Ebene verwenden Sie `themeOverrides`, das
in das generierte Theme gemergt wird; `config` enthält Theme-unabhängige
Konfiguration. `createPrismTheme()` ist exportiert, um ein Theme außerhalb des
Providers zu erstellen (etwa für einen eigenständigen MUI-Baum oder einen
Snapshot-Test), nicht um es wieder an den Provider zu übergeben.

Über das Theme hinaus richtet der Provider den `ThemeProvider` von MUI,
`CssBaseline`, den Snackbar-Host, die Icon-Registry sowie den
Lokalisierungskontext (`dateAdapterLocale`, `dateLocaleText`) ein.

Verwenden Sie für anspruchsvollere Anwendungen `<ProviderStack>`, um mehrere
Provider sauber zu schichten:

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

Prism liefert Zustand-basierte Store-Factories (mit integriertem Immer + DevTools +
optionaler localStorage-Persistenz). Verwenden Sie `createPrismStore` für
allgemeinen State und `createPersistedStore` für persistierten State mit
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

Wenn Sie `version` erhöhen, durchläuft persistierter State älterer Versionen
zuerst `migrate`, bevor er übernommen wird. (Siehe auch die Hilfsfunktionen für
versionierte Einstellungen in `@omnitron-dev/prism/state`.)

## Barrierefreiheit {#accessibility}

`@omnitron-dev/prism/accessibility` exportiert Sehstärkensimulation über
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` und
`getVisionModeStyles`. Siehe [Barrierefreiheit](./accessibility.md) für den
tatsächlichen Funktionsumfang und einen Verifizierungs-Workflow auf Anwendungsebene.

## Netron-Integration — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Vorverdrahtete Auth- + UI-Bindings für Apps, die über Netron mit einem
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

Die Bindings re-exportieren `@omnitron-dev/netron-react`-Hooks —
siehe [netron/react](../netron/react.md) für die vollständige
Hook-Referenz.

## CLI — `prism`-Binary {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

Die CLI nutzt Vorlagen aus `templates/` (im Paket enthalten)
sowie das Schema in `registry.json` für verfügbare
Komponenten-Metadaten.

## Best Practices {#best-practices}

- **Die kleinste passende Ebene wählen.** Ein [`<DashboardBlock>`](./blocks.md)
  ist schneller umgesetzt als die Zusammensetzung aus 12 Einzelkomponenten,
  schränkt Sie jedoch auf dessen Prop-API ein. Wechseln Sie auf
  [`<DashboardLayout>`](./layouts.md) + Komponenten, wenn Sie Flexibilität benötigen.
- **Ein `<PrismProvider>` pro App.** Mehrere Provider erzeugen
  doppelte Snackbar-Hosts und inkonsistente Theme-Kontexte.
- **Deklarierte Einstiegspunkte verwenden.** Konsultieren Sie den [API-Index](../../reference/api-index.mdx);
  beliebige Pfade pro Einzelkomponente sind nicht veröffentlicht.
- **Schemagesteuerte Formulare verwenden.** [`<Field>` +
  `SchemaProvider`](./forms.md) liefert eine konsistente UX ohne
  Boilerplate pro Feld.
- **Formularfehler inline mit `<FormAlert>` anzeigen**; reservieren Sie
  Toasts (`<Snackbar>`) für flüchtige Hintergrundereignisse.
- **`createPrismStore` / `createPersistedStore` statt rohem
  Zustand** für jeden persistierten State — die Hilfsfunktionen für versionierte
  Einstellungen übernehmen die Migrationen.

### Weiterführende Anleitungen {#further-guides}

- [State und Persistenz](./state.md) — Stores, Hydration und Migrationen.
- [HTTP-Client](./http.md) — REST-Anfragen, Abbruch (Cancellation) und Interceptors.
- [Komponenten-CLI](./cli.md) — lokalen Komponenten-Quellcode kopieren und pflegen.
- [API-Index](../../reference/api-index.mdx) — jeder deklarierte öffentliche Export.

## Siehe auch {#see-also}

- [Komponenten-Katalog](./components.md) — über 50 Widgets mit
  Props + Beispielen
- [Blocks](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Layouts](./layouts.md) — drei Anwendungsgerüste
- [Theme](./theme.md) — Farbpalette, Typografie, Dark Mode
- [Formulare](./forms.md) — schemagestützte Formularmuster
- [Hooks-Katalog](./hooks-catalog.md) — React-Hooks
- [netron-browser](../netron/browser.md) — der RPC-Client
- [netron-react](../netron/react.md) — React-Hooks für RPC
- [Frontend-Übersicht](../overview.md) — das Gesamtbild der drei Pakete
