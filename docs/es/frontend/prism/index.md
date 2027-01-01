---
sidebar_position: 1
id: "es/frontend/prism/index"
slug: "/es/docs/frontend/prism"
title: "Descripción general"
description: "Sistema de diseño para frontends React en producción — MUI v9 + Prism."
locale: "es"
canonicalId: "frontend/prism/index"
canonicalSha256: "beaba08a677f4527"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> es el sistema de diseño. Componentes
precompuestos y sensibles al tema, además de bloques completos de interfaz de
usuario para construir frontends React en producción — desarrollado sobre
**MUI v9** + **React 19**, integrado con **react-hook-form + zod**, y listo
para **Vite / Next / Remix** desde el primer momento.

```bash
pnpm add @omnitron-dev/prism
```

Para React Server Components, ubica los proveedores y los componentes
interactivos de Prism en el límite del cliente. Los puntos de entrada de
interfaz publicados declaran `"use client"`. Entre los puntos de entrada
neutrales respecto al servidor sin `"use client"` (y sin dependencia en tiempo
de ejecución de React ni de MUI) se incluyen `@omnitron-dev/prism/http`,
`@omnitron-dev/prism/update-monitor` y
`@omnitron-dev/prism/utils/format-crypto`.

:::tip{title="Patrones idiomáticos de React 19 + MUI v9"}
Prism utiliza los patrones más recientes de ambas librerías base:

- **Sin `forwardRef`** — React 19 enruta `ref` directamente a través de las
  props, por lo que cada componente recibe `ref` como una prop normal.
- **API `slotProps`** — el reemplazo en la v9 para las antiguas familias
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` unificado con `size={{ xs, sm, md }}`** — la sintaxis abreviada
  `<Grid item xs={...}>` de la v1 ha desaparecido.
- **Clases de posición para controles agrupados** —
  `ToggleButtonGroup` y `ButtonGroup` marcan a sus hijos con
  `firstButton` / `middleButton` / `lastButton`; las anulaciones de tema
  apuntan a esas clases en lugar del selector de hermanos obsoleto
  `:not(:first-of-type)`.

Consulta [Componentes → Refs (React 19)](./components.md#refs-react-19)
y [Componentes → Props de slot de MUI v9](./components.md#mui-v9-slot-props)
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

- [**Bloques**](./blocks.md) — copia un `<DashboardBlock>`, completa los
  slots y publica una pantalla.
- [**Diseños**](./layouts.md) — controla el enrutamiento; usa
  `<DashboardLayout>` como estructura base.
- [**Componentes**](./components.md) — ensambla a partir de `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Tema**](./theme.md) — paleta, tipografía, sombras, densidad y modo
  oscuro.
- [**Formularios**](./forms.md) — formularios basados en esquemas con `<Field>`
  + `SchemaProvider`.
- [**Catálogo de hooks**](./hooks-catalog.md) — los 55 hooks de React.
- [**Mapas**](./maps.md) — mapa MapLibre autoalojado, marcadores, selector de
  puntos y capa de cobertura.

## Exportaciones de subrutas {#subpath-exports}

Las subrutas públicas son exportaciones explícitas del paquete con
declaraciones de JavaScript y TypeScript equivalentes. Por ejemplo, están
disponibles `./components/card`, `./components/table`, `./components/tabs`,
`./components/chart` y `./components/map`. Un directorio de código fuente por sí
solo no crea una ruta de importación pública; no existen exportaciones comodín
de componentes.

Las importaciones nombradas desde la raíz o `./components` descartan los
módulos de componentes no utilizados. Importar `Card` no retiene el editor, los
mapas ni los motores de gráficos. Elige una subruta pública cuando haga más
claro el límite de carga diferida de una ruta. Los editores, mapas, documentos
de investigación y selectores de emojis deben cargarse junto con las rutas que
los utilizan.

Importa explícitamente las entradas `styles.css` documentadas para los
componentes que requieren CSS; estos estilos mantienen efectos secundarios y
sobreviven a la optimización de producción, mientras que las declaraciones
`.d.ts` publicadas eliminan las importaciones CSS internas con efectos
secundarios y conservan la aumentación de tipos de almacenes Immer de Zustand.
El registro de configuraciones regionales del calendario permanece junto a su
componente. La CI compila consumidores a partir del archivo real del paquete y
verifica tanto la eliminación de dependencias no utilizadas como la preservación
de dependencias de calendario, mapas y hojas de estilo. Ejecuta
`pnpm check:packages` después de compilar el espacio de trabajo (o
`pnpm -F @omnitron-dev/prism run test:dist` para inspeccionar directamente los
puntos de entrada compilados, las importaciones estáticas y los presupuestos de
bytes). Mide los chunks finales de la aplicación por separado: el tamaño
depende de los componentes seleccionados, las dependencias peer y los límites de
las rutas.


| Subruta | Qué exporta |
| ------- | ----------- |
| `@omnitron-dev/prism` | Importaciones nombradas de toda la API pública; los módulos no utilizados se descartan |
| `@omnitron-dev/prism/ui` | Primitivas seleccionadas de MUI v9 (118 exportaciones), `PrismThemeProvider`, `useTheme`, `useMediaQuery`, `PrismIconProvider`, `selectPrismIcons`, `multilineChipSx`, `Scrollbar` y `PrismDatePicker` / `PrismTimePicker` / `PrismDateTimePicker` |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, `createPrismThemeWithLocale()`, paleta, tipografía, sombras, ajustes preestablecidos, utilidades de color, `iconFocusRingProps` |
| `@omnitron-dev/prism/identity` | Anulaciones compartidas del tema de marca Omnitron (`omnitronTheme`), tokens y `<OmnitronMark>` / `<OmnitronBrand>` / `<OmnitronSplash>` |
| `@omnitron-dev/prism/icons` | `PrismIconProvider`, `selectPrismIcons`, `ThemeModeIcon`, `ThemePickerIcon`, `CameraIcon`, `createPrismIcon`, `DuotoneIcon` y más de 45 iconos semánticos |
| `@omnitron-dev/prism/core` | `<PrismProvider>` (acepta `muiLocale`), `<ProviderStack>`, combinadores de proveedores (`composeProviders`, `createProviderStack`, `conditionalProvider`, `filterProviders`, `withProviderProps`), utilidades ARIA (`SkipLink`, `srOnly`, `announceToScreenReader`, `useOverlayFocusReturn`) |
| `@omnitron-dev/prism/core/ltr` | `<PrismProvider>` con LTR fijo, `<PrismThemeScript>`, `createPrismSsrThemeScope` y `usePrismContext` sin empaquetar `stylis-plugin-rtl` |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/auth` | Vistas independientes de autenticación (`AuthView`, `LoginView`, `RegisterView`, `ForgotPasswordView`, `ResetPasswordView`) |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>`, `useDataGridBlockContext`, `EmptyConfig`, `DashboardBlockLabels` |
| `@omnitron-dev/prism/components` | Importaciones nombradas del catálogo de componentes (más 38 subrutas por componente bajo `/components/*` — consulta [Catálogo de componentes](./components.md#opt-in-component-imports) — y 5 subrutas `styles.css` con efectos secundarios para `content-renderer`, `knowledge-graph`, `map`, `research` y `research-editor`) |
| `@omnitron-dev/prism/components/field/upload` | `FieldUpload`, `FieldUploadBox`, `FieldUploadAvatar` sin selectores de fecha/hora ni paquetes del editor |
| `@omnitron-dev/prism/components/image` | `Image`, `ImageAction`, `ImageWithDefault` |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable`, `CursorPagination`, `ComparisonScale`, `TableViewport` |
| `@omnitron-dev/prism/components/map` | Mapa MapLibre (cargado de forma diferida con PMTiles al montar), marcadores, capas (`MapSource`, `MapLayer`, `MapPopup`, `useMap`) y búsqueda de lugares |
| `@omnitron-dev/prism/components/editor` | `<Editor>` con bloques de código con resaltado de sintaxis, en su propio chunk |
| `@omnitron-dev/prism/components/editor/plain` | `<Editor>` con bloques de código editables sin formato — omite gramáticas de lowlight y selector de lenguaje |
| `@omnitron-dev/prism/components/tiptap-renderer` | `<TipTapRenderer>` de solo lectura y `registerTipTapNode` sin dependencias del editor |
| `@omnitron-dev/prism/components/markdown-view` | Renderizador sanitizado de Markdown + HTML `<MarkdownView>` sin gramáticas de resaltado de sintaxis |
| `@omnitron-dev/prism/components/emoji` | Renderizador de glifos `<Emoji>` sin el catálogo de búsqueda del selector de emojis |
| `@omnitron-dev/prism/components/emoji-picker` | `<EmojiPicker>` independiente — el conjunto de datos pesa ~80 kB gz |
| `@omnitron-dev/prism/components/admin-filters/admin-data-table` | `<AdminDataTable>` sin la barra completa de herramientas de filtros ni el barril de iconos |
| `@omnitron-dev/prism/components/admin-filters/status-chip` | Etiqueta de estado independiente `<StatusChip>` |
| `@omnitron-dev/prism/update-monitor` | `createUpdateMonitor` neutral respecto al servidor (sin `"use client"`, sin React ni MUI) |
| `@omnitron-dev/prism/utils/format-crypto` | Utilidades de formato de decimales y cantidades de monedas neutrales respecto al servidor (`formatCoinAmount`, `formatDecimalString`, `toScaledInteger`, `fromScaledInteger`, …) |
| `@omnitron-dev/prism/forms` | Utilidades de formularios basadas en esquemas (`schemaUtils`, `testSchema`) |
| `@omnitron-dev/prism/hooks` | Los 55 hooks de React |
| `@omnitron-dev/prism/state` | Fábrica de almacenes basada en Zustand (`createPrismStore`, `createPersistedStore`, `createSelectors`) |
| `@omnitron-dev/prism/accessibility` | Proveedor y controles de simulación de visión |
| `@omnitron-dev/prism/netron` | RPC unificado de Netron, tipos de lectura acotada (`QueryCapacityError`, `QueryLimits`), `useNetronSensitiveQuery` / `SensitiveQueryOptions`, guardias de autenticación, interfaz de conexión (`ConnectionAware`, `RequireConnection`, `BackendStatus`, `Show`, `Hide`, `AuthGuard`, `RoleGuard`, `PermissionGuard`), transportes de tokens y hooks |
| `@omnitron-dev/prism/http` | Utilidades de cliente HTTP neutrales respecto al servidor (`createHttpClient`, `http`; además del tipo `HttpClient`) |
| `@omnitron-dev/prism/cli` | Utilidades de CLI (usadas por el binario `prism`) |

El tree-shaking funciona en cada subruta — importa el ámbito más pequeño que
necesite tu empaquetador.

## Conexión mínima {#minimum-wiring}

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
`createPrismTheme()` para pasárselo, y no existe ninguna prop `theme` donde
entregarlo. Lee el almacén de configuración (persistido, de modo que las
elecciones propias del usuario sobreviven a una recarga), recurre a
`defaultSettings` para cualquier valor sin definir, resuelve `mode: 'system'`
según la preferencia del sistema operativo y llama a `createPrismTheme()` con el
resultado. La consola de Omnitron proporciona `mode`, `preset` y `direction` a
través de esta interfaz de configuración.

`defaultSettings` acepta `mode`, `preset`, `direction`, `primaryColor`,
`contrast`, `fontSize`, `fontFamily` y `navLayout`. Para ajustes directos a
nivel de MUI usa `themeOverrides`, que se fusiona en el tema generado; `config`
transporta configuración ajena al tema. `createPrismTheme()` se exporta para
construir un tema fuera del proveedor (un árbol MUI independiente, una prueba
de instantánea), no para volver a inyectarlo en él.

Más allá del tema, el proveedor configura el `CacheProvider` de Emotion, el
`ThemeProvider` de MUI, `PrismContext`, el `LocalizationProvider` de dayjs
(`dateAdapterLocale`, `dateLocaleText`), los estilos globales del filtro de
visión y `CssBaseline`. **No** monta `<SnackbarProvider>` ni
`<PrismIconProvider>` — monta `<SnackbarProvider>` explícitamente cuando
llames a `useSnackbar()`, y `<PrismIconProvider>` cuando anules la familia de
iconos semánticos.

Para aplicaciones más sofisticadas, usa `<ProviderStack>` (o
`composeProviders`, `createProviderStack`, `conditionalProvider`,
`filterProviders`, `withProviderProps` desde `@omnitron-dev/prism/core`) para
superponer múltiples proveedores de forma limpia:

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

## Gestión de estado — `createPrismStore` / `createPersistedStore` {#state-management--createprismstore--createpersistedstore}

Prism incluye fábricas de almacenes basadas en Zustand (con Immer + DevTools +
persistencia opcional en localStorage integrados). Usa `createPrismStore` para
estado general y `createPersistedStore` para estado persistido con migración
consciente de versiones:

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

Para preferencias persistidas con migraciones, pasa una `version` más un
callback `migrate` a través de las opciones de persistencia:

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

Cuando incrementas `version`, el estado persistido de versiones anteriores pasa
por `migrate` antes de adoptarse. (Consulta también las utilidades de
configuración versionada en `@omnitron-dev/prism/state`.)

## Accesibilidad {#accessibility}

`@omnitron-dev/prism/accessibility` exporta la simulación de visión mediante
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` y
`getVisionModeStyles`. Consulta [Accesibilidad](./accessibility.md) para ver la
superficie real y un flujo de trabajo de verificación a nivel de aplicación.

## Integración con Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Enlaces de autenticación e interfaz de usuario preconfigurados para aplicaciones que se comunican con un backend de Titan mediante Netron:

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

El punto de entrada `@omnitron-dev/prism/netron` también reexporta componentes de interfaz de usuario de estado de conexión y autorización (`ConnectionAware`, `RequireConnection`, `BackendConnectionAware`, `RequireBackendConnection`, `MultiBackendConnectionAware`, `RequireAllBackends`, `RequireAnyBackend`, `BackendStatus`, `AuthProvider`, `AuthGuard`, `RoleGuard`, `PermissionGuard`, `GuestGuard`, `Show`, `Hide`), transportes de tokens de cliente (`BearerClientTokenTransport`, `CookieClientTokenTransport`, `HybridClientTokenTransport`, `SessionTokenStorage`, `NoopTokenStorage`), middleware de errores de autenticación (`createAuthErrorMiddleware`, `createSimpleAuthErrorMiddleware`, `isAuthError`, `errorStatus`, `createCsrfMiddleware`) y los hooks de React `useNetron*` (`useNetronQuery`, `useNetronSensitiveQuery` con `SensitiveQueryOptions`, `useNetronInfiniteQuery`, `useNetronMutation`, `useNetronSubscription`, `useNetronService`, `createNetronServiceHook` — importa `useQueries`, `LocalTokenStorage` y `MemoryTokenStorage` directamente desde `@omnitron-dev/netron-react` o `@omnitron-dev/netron-browser`). Consulta [netron/react](../netron/react.md) para ver la referencia completa de hooks.

## CLI — binario `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

La CLI utiliza plantillas de `templates/` (incluidas con el paquete) además del esquema en `registry.json` para los metadatos de los componentes disponibles.

## Buenas prácticas {#best-practices}

- **Elige la capa más pequeña.** Un [`<DashboardBlock>`](./blocks.md)
  es más rápido que componerlo a partir de 12 componentes, pero te limita
  a su API de props. Baja a [`<DashboardLayout>`](./layouts.md)
  + componentes cuando necesites flexibilidad.
- **Un `<PrismProvider>` por aplicación.** Múltiples proveedores crean
  contextos de tema en conflicto y duplican las reglas de `CssBaseline`.
- **Usa los puntos de entrada declarados.** Consulta el [índice de API](../../reference/api-index.mdx);
  no se publican rutas arbitrarias por componente.
- **Usa formularios basados en esquemas.** [`<Field>` +
  `SchemaProvider`](./forms.md) produce una experiencia de usuario consistente sin
  código repetitivo por campo.
- **Muestra los errores de formulario en línea con `<FormAlert>`**; reserva
  las notificaciones toast (`<Snackbar>`) para eventos transitorios en segundo plano.
- **Usa `createPrismStore` / `createPersistedStore` en lugar de Zustand
  directamente** para cualquier estado que persista — los asistentes de configuración
  versionada gestionan las migraciones.

### Guías adicionales {#further-guides}

- [Estado y persistencia](./state.md) — almacenes, hidratación y migraciones.
- [Cliente HTTP](./http.md) — solicitudes REST, cancelación e interceptores.
- [CLI de componentes](./cli.md) — copiar y mantener el código fuente local de componentes.
- [Índice de API](../../reference/api-index.mdx) — cada exportación pública declarada.

## Véase también {#see-also}

- [Catálogo de componentes](./components.md) — más de 50 widgets con
  props y ejemplos
- [Bloques](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Diseños](./layouts.md) — tres estructuras base de aplicación
- [Tema](./theme.md) — paleta, tipografía y modo oscuro
- [Formularios](./forms.md) — patrones de formularios basados en esquemas
- [Catálogo de hooks](./hooks-catalog.md) — hooks de React
- [netron-browser](../netron/browser.md) — el cliente RPC
- [netron-react](../netron/react.md) — hooks de React para RPC
- [Descripción general del frontend](../overview.md) — la vista general de los tres paquetes
