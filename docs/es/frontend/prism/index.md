---
sidebar_position: 1
id: "es/frontend/prism/index"
slug: "/es/docs/frontend/prism"
title: "Descripción general"
description: "Sistema de diseño para frontends React en producción — MUI v9 + Prism."
locale: "es"
canonicalId: "frontend/prism/index"
canonicalSha256: "73d3076780ddbae9"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> es el sistema de diseño. Componentes precompuestos y
adaptables al tema, junto con bloques de interfaz completos para construir
frontends React en producción — basado en **MUI v9** + **React 19**,
integrado con **react-hook-form + zod**, y listo para **Vite /
Next / Remix** desde el primer momento.

```bash
pnpm add @omnitron-dev/prism
```

Para React Server Components, coloca los proveedores y los componentes interactivos
de Prism en el límite del cliente. Los puntos de entrada de interfaz publicados declaran `"use client"`.
Los puntos de entrada neutrales para servidor sin `"use client"` (y sin dependencias
en tiempo de ejecución de React ni MUI) incluyen `@omnitron-dev/prism/http`,
`@omnitron-dev/prism/update-monitor` y
`@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Convenciones de React 19 + MUI v9"}
Prism utiliza los patrones más recientes de ambas librerías base:

- **Sin `forwardRef`** — React 19 enruta `ref` directamente a través de
  las props, por lo que cada componente recibe `ref` como una prop normal.
- **API `slotProps`** — el reemplazo en v9 para las antiguas familias
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` unificado con `size={{ xs, sm, md }}`** — la sintaxis abreviada
  `<Grid item xs={...}>` de la v1 ya no existe.
- **Clases de posición para controles agrupados** —
  `ToggleButtonGroup` y `ButtonGroup` marcan a sus hijos con
  `firstButton` / `middleButton` / `lastButton`; las sobrescrituras de tema
  apuntan a esas clases en lugar del selector de hermanos obsoleto
  `:not(:first-of-type)`.

Consulta [Componentes → Refs (React 19)](./components.md#refs-react-19)
y [Componentes → Props de slots en MUI v9](./components.md#mui-v9-slot-props)
para ver la guía rápida de migración del lado del consumidor.
:::

## Tres capas de API {#three-layers-of-api}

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

Elige el nivel que mejor se adapte a tus necesidades:

- [**Bloques**](./blocks.md) — copia un `<DashboardBlock>`, rellena los
  slots y publica una pantalla.
- [**Diseños**](./layouts.md) — controla el enrutamiento; usa
  `<DashboardLayout>` como estructura base.
- [**Componentes**](./components.md) — ensambla interfaces con `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Tema**](./theme.md) — paleta, tipografía, sombras,
  densidad y modo oscuro.
- [**Formularios**](./forms.md) — formularios guiados por esquema con `<Field>` +
  `SchemaProvider`.
- [**Catálogo de hooks**](./hooks-catalog.md) — los 55 hooks de React.
- [**Mapas**](./maps.md) — mapa MapLibre autoalojado, marcadores,
  selector de puntos y capa de cobertura.

## Exportaciones de subrutas {#subpath-exports}

Las subrutas públicas son exportaciones explícitas del paquete con sus
correspondientes declaraciones de JavaScript y TypeScript. Por ejemplo, están
disponibles `./components/card`, `./components/table`, `./components/tabs`,
`./components/chart` y `./components/map`. Un directorio fuente por sí solo no
crea una ruta de importación pública; no existen exportaciones de componentes
con comodines.

Las importaciones con nombre desde la raíz o `./components` descartan los
módulos de componentes que no se utilizan. Importar `Card` no retiene el editor,
los mapas ni los motores de gráficos. Elige una subruta pública cuando haga más
claro el límite de carga diferida de una ruta. Los editores, mapas, documentos
de investigación y selectores de emojis deben cargarse junto con las rutas que
los usan.

Importa explícitamente las entradas documentadas `styles.css` para los
componentes que necesitan CSS; estos estilos conservan efectos secundarios y
sobreviven a la optimización de producción, mientras que las declaraciones
`.d.ts` publicadas eliminan las importaciones internas de CSS con efectos
secundarios y conservan el aumento de tipos de Zustand para almacenes con Immer.
El registro de configuración regional del calendario permanece junto a su
componente. La CI compila consumidores a partir del archivo real del paquete y
verifica tanto la eliminación de dependencias no utilizadas como la preservación
de las dependencias de calendario, mapa y hojas de estilos. Ejecuta
`pnpm check:packages` después de compilar el espacio de trabajo (o
`pnpm -F @omnitron-dev/prism run test:dist` para inspeccionar directamente los
puntos de entrada compilados, las importaciones estáticas y los presupuestos de
bytes). Mide por separado los chunks finales de la aplicación: el tamaño depende
de los componentes seleccionados, las dependencias peer y los límites de ruta.


| Subruta | Qué exporta |
| ------- | ----------- |
| `@omnitron-dev/prism` | Importaciones con nombre de toda la API pública; los módulos no utilizados se descartan |
| `@omnitron-dev/prism/ui` | Primitivas seleccionadas de MUI v9, `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `Scrollbar` y `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, paleta, tipografía, sombras, preajustes, utilidades de color, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Sobrescrituras compartidas del tema de marca Omnitron (`omnitronTheme`), tokens y `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `ThemeModeIcon`, `createPrismIcon`, `DuotoneIcon` y más de 45 iconos semánticos |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, combinadores de proveedores (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), utilidades ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `<PrismProvider>` fijo en LTR, `<PrismThemeScript>`, `createPrismSsrThemeScope` y `usePrismContext` sin empaquetar `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext` |
| `@omnitron-dev/prism/components` | Importaciones con nombre del catálogo de componentes (más 37 subrutas por componente bajo `/components/*` — consulta [Catálogo de componentes](./components.md#opt-in-component-imports) — y 5 subrutas `styles.css` con efectos secundarios para `content-renderer`, `knowledge-graph`, `map`, `research`, `research-editor`) |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Mapa MapLibre (con carga diferida de PMTiles al montarse), marcadores, capas (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) y búsqueda de lugares |
| `@omnitron-dev/prism/components/editor` | `<Editor>` con bloques de código con resaltado de sintaxis, como su propio chunk |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` con bloques de código editables simples — omite las gramáticas de lowlight y el selector de lenguaje |
| `@omnitron-dev/prism/components/tiptap-renderer` | `<TipTapRenderer>` de solo lectura y `registerTipTapNode` sin dependencias del editor |
| `@omnitron-dev/prism/components/markdown-view` | Renderizador saneado de Markdown + HTML `<MarkdownView>` sin gramáticas de resaltado de sintaxis |
| `@omnitron-dev/prism/components/emoji` | Renderizador de glifos `<Emoji>` sin el catálogo de búsqueda del selector de emojis |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` de forma aislada — el conjunto de datos pesa ~80 kB comprimido con gzip |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` sin la barra completa de filtros ni el barril de iconos |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | `<StatusChip>` insignia de estado independiente |
| `@omnitron-dev/prism/update-monitor` | `createUpdateMonitor` neutral para servidor (sin `"use client"`, ni React ni MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Utilidades neutrales para servidor de formateo de decimales y montos de criptomonedas (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Utilidades de formularios guiados por esquema (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Los 55 hooks de React |
| `@omnitron-dev/prism/state` | Fábrica de almacenes basada en Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Proveedor y controles de simulación de visión |
| `@omnitron-dev/prism/netron` | RPC unificado de Netron, tipos de lectura acotada (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, guardias de autenticación, interfaz de conexión (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), transportes de tokens y hooks |
| `@omnitron-dev/prism/http` | Utilidades HTTP para peticiones neutrales para servidor (`createHttpClient`, `HttpClient`) |
| `@omnitron-dev/prism/cli` | Utilidades de CLI (usadas por el binario `prism`) |

El tree-shaking funciona en todas las subrutas — importa el alcance más pequeño
que necesite tu empaquetador.

## Configuración mínima {#minimum-wiring}

<PrismExample example="tabs" hydrate="visible" locale="es" />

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

`<PrismProvider>` construye el tema por sí mismo — no llamas a
`createPrismTheme()` para pasárselo, ni existe una prop `theme`
donde recibirlo. Lee el almacén de configuración (persistido, para que las
elecciones del usuario sobrevivan a una recarga), recurre a
`defaultSettings` para cualquier valor sin definir, resuelve `mode: 'system'`
frente a la preferencia del sistema operativo y llama a `createPrismTheme()` con
el resultado. La consola de Omnitron suministra `mode`, `preset` y
`direction` a través de esta interfaz de configuración.

`defaultSettings` acepta `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` y
`navLayout`. Para ajustes a nivel de MUI usa `themeOverrides`, que se
fusiona en el tema generado; `config` transporta la configuración
ajena al tema. `createPrismTheme()` se exporta para construir un
tema fuera del proveedor (un árbol MUI independiente, una prueba de
instantánea), no para volver a inyectarlo en él.

Más allá del tema, el proveedor configura `CacheProvider` de Emotion,
`ThemeProvider` de MUI, `PrismContext`, el `LocalizationProvider` de dayjs
(`dateAdapterLocale`, `dateLocaleText`), los estilos globales de filtro de visión y
`CssBaseline`. **No** monta `<SnackbarProvider>` ni
`<PrismIconProvider>` — monta `<SnackbarProvider>` explícitamente cuando llames a
`useSnackbar()`, y `<PrismIconProvider>` cuando sobrescribas la familia de iconos
semánticos.

Para aplicaciones más sofisticadas, usa `<ProviderStack>` (o `composeProviders`,
`createProviderStack`, `conditionalProvider`, `filterProviders`,
`withProviderProps` de `@omnitron-dev/prism/core`) para apilar múltiples
proveedores de forma limpia:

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

## Gestión de estado — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism incluye fábricas de almacenes basadas en Zustand (con Immer + DevTools +
persistencia opcional en localStorage integrados). Usa
`createPrismStore` para estado general y `createPersistedStore`
para estado persistido con migración consciente de versiones:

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

Para preferencias persistidas con migraciones, pasa una `version`
junto con una función `migrate` a través de las opciones de persistencia:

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

Cuando incrementas `version`, el estado persistido de versiones anteriores
pasa por `migrate` antes de adoptarse. (Consulta también las
utilidades de configuración versionada en `@omnitron-dev/prism/state`.)

## Accesibilidad {#accessibility}

`@omnitron-dev/prism/accessibility` exporta la simulación de visión a través de
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` y
`getVisionModeStyles`. Consulta [Accesibilidad](./accessibility.md) para
ver la superficie real y un flujo de verificación a nivel de aplicación.

## Integración con Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Enlaces preconfigurados de autenticación + interfaz para aplicaciones que se
comunican con un backend Titan mediante Netron:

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

Para configuraciones con múltiples backends:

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

El punto de entrada `@omnitron-dev/prism/netron` también reexporta componentes de
interfaz para estado de conexión y autorización (`ConnectionAware`, `RequireConnection`,
`BackendConnectionAware`, `RequireBackendConnection`,
`MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`,
`BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`,
`GuestGuard`, `Show`, `Hide`), transportes de token de cliente (`BearerClientTokenTransport`,
`CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`,
`NoopTokenStorage`), middleware de errores de autenticación (`createAuthErrorMiddleware`,
`createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`,
`createCsrfMiddleware`), `useNetronSensitiveQuery` (con `SensitiveQueryOptions`)
y todos los hooks de `@omnitron-dev/netron-react` — consulta
[netron/react](../netron/react.md) para la referencia completa de hooks.

## CLI — binario `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

La CLI utiliza las plantillas de `templates/` (incluidas en el
paquete) junto con el esquema en `registry.json` para los metadatos
de los componentes disponibles.

## Mejores prácticas {#best-practices}

- **Elija la capa más pequeña.** Un [`<DashboardBlock>`](./blocks.md)
  es más rápido que componerlo a partir de 12 componentes, pero lo limita
  a su API de props. Descienda a [`<DashboardLayout>`](./layouts.md)
  + componentes cuando necesite flexibilidad.
- **Un `<PrismProvider>` por aplicación.** Múltiples proveedores crean
  contextos de tema conflictivos y duplican las reglas de `CssBaseline`.
- **Use puntos de entrada declarados.** Consulte el [índice de API](../../reference/api-index.mdx);
  no se publican rutas arbitrarias por componente.
- **Use formularios basados en esquemas.** [`<Field>` +
  `SchemaProvider`](./forms.md) produce una UX consistente sin ningún
  código repetitivo por campo.
- **Muestre los errores de formulario en línea con `<FormAlert>`**; reserve
  los toasts (`<Snackbar>`) para eventos transitorios en segundo plano.
- **`createPrismStore` / `createPersistedStore` por encima de Zustand
  sin procesar** para cualquier estado persistente: los asistentes de
  configuración versionada gestionan las migraciones.

### Guías adicionales {#further-guides}

- [Estado y persistencia](./state.md) — stores, hidratación y migraciones.
- [Cliente HTTP](./http.md) — solicitudes REST, cancelación e interceptores.
- [CLI de componentes](./cli.md) — copie y mantenga el código fuente local de componentes.
- [Índice de API](../../reference/api-index.mdx) — todas las exportaciones públicas declaradas.

## Véase también {#see-also}

- [Catálogo de componentes](./components.md) — más de 50 widgets con
  props y ejemplos
- [Bloques](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Diseños](./layouts.md) — tres estructuras base de aplicación
- [Tema](./theme.md) — paleta, tipografía, modo oscuro
- [Formularios](./forms.md) — patrones de formularios basados en esquemas
- [Catálogo de hooks](./hooks-catalog.md) — hooks de React
- [netron-browser](../netron/browser.md) — el cliente RPC
- [netron-react](../netron/react.md) — hooks de React para RPC
- [Descripción general del frontend](../overview.md) — la vista general de los tres paquetes
