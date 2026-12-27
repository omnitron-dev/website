---
sidebar_position: 1
id: "es/frontend/prism/index"
slug: "/es/docs/frontend/prism"
title: "Descripción general"
description: "Sistema de diseño para frontends de React en producción — MUI v9 + Prism."
locale: "es"
canonicalId: "frontend/prism/index"
canonicalSha256: "7fb0161d9c03dbd3"
---

# Prism {#prism}

<code>@omnitron-dev/prism</code> es el sistema de diseño. Componentes
precompuestos y sensibles al tema, junto con bloques de interfaz de usuario
completos para construir frontends de React en producción — basado en **MUI v9** + **React 19**,
integrado con **react-hook-form + zod**, listo para **Vite /
Next / Remix** de forma predeterminada.

```bash
pnpm add @omnitron-dev/prism
```

Para React Server Components, coloca los proveedores y los componentes interactivos de Prism en
el límite del cliente. Los puntos de entrada de interfaz de usuario publicados declaran `"use client"`.
Importa `@omnitron-dev/prism/http` directamente para llamadas HTTP en el servidor.

:::tip{title="Modismos de React 19 + MUI v9"}
Prism utiliza los patrones más recientes de ambos proyectos base:

- **Sin `forwardRef`** — React 19 enruta `ref` directamente a través de las props,
  por lo que cada componente recibe `ref` como una prop normal.
- **API `slotProps`** — el reemplazo de v9 para las familias heredadas
  `InputProps={...}` / `MenuProps={...}` / `TabIndicatorProps={...}` /
  `BackdropProps={...}` / `componentsProps={...}`.
- **`<Grid>` unificado con `size={{ xs, sm, md }}`** — la forma abreviada
  `<Grid item xs={...}>` de la v1 ha desaparecido.
- **Clases de posición para controles agrupados** —
  `ToggleButtonGroup` y `ButtonGroup` marcan los elementos hijos con
  `firstButton` / `middleButton` / `lastButton`; las anulaciones de tema
  apuntan a esas clases en lugar del selector de hermanos obsoleto
  `:not(:first-of-type)`.

Consulta [Componentes → Refs (React 19)](./components.md#refs-react-19)
y [Componentes → Slot props de MUI v9](./components.md#mui-v9-slot-props)
para ver la hoja de referencia de migración del lado del consumidor.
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

Elige el nivel que se adapte a tu necesidad:

- [**Bloques**](./blocks.md) — copia un `<DashboardBlock>`, completa los
  slots y publica una pantalla.
- [**Diseños (Layouts)**](./layouts.md) — gestiona el enrutamiento; usa
  `<DashboardLayout>` como estructura base.
- [**Componentes**](./components.md) — ensambla a partir de `<Card>` /
  `<Table>` / `<Drawer>`.
- [**Tema**](./theme.md) — paleta, tipografía, sombras,
  densidad y modo oscuro.
- [**Formularios**](./forms.md) — formularios conscientes del esquema con `<Field>` +
  `SchemaProvider`.
- [**Catálogo de hooks**](./hooks-catalog.md) — los 48 hooks de React.
- [**Mapas**](./maps.md) — mapa MapLibre autoalojado, marcadores,
  selector de puntos y capa de cobertura.

## Exportaciones de subruta {#subpath-exports}

Las subrutas públicas son exportaciones explícitas del paquete con sus declaraciones JavaScript y
TypeScript correspondientes. Por ejemplo, `./components/card`, `./components/table`,
`./components/tabs`, `./components/chart` y `./components/map` están disponibles.
Un directorio de código fuente por sí solo no crea una ruta de importación pública; no hay
exportaciones comodín de componentes.

Las importaciones con nombre desde la raíz o `./components` descartan los módulos de componentes no utilizados.
Importar `Card` no retiene el editor, los mapas ni los motores de gráficos. Elige una
subruta pública cuando haga más claro el límite de carga diferida (lazy-loading) de una ruta. Los editores,
mapas, documentos de investigación y selectores de emojis deben cargarse con las rutas que los
utilizan.

Importa explícitamente las entradas `styles.css` documentadas para los componentes que necesitan CSS;
estos estilos mantienen efectos secundarios y sobreviven a la optimización de producción. El registro de
configuración regional del calendario permanece junto a su componente. La CI compila consumidores a partir del archivo
real del paquete y verifica tanto la eliminación de dependencias no utilizadas como la preservación de las
dependencias de calendario, mapas y hojas de estilo. Ejecuta `pnpm check:packages` después de compilar
el espacio de trabajo para repetir esta verificación. Mide los fragmentos finales de la aplicación por separado:
el tamaño depende de los componentes seleccionados, las dependencias pares y los límites de ruta.


| Subruta | Qué exporta |
| ------- | ----------- |
| `@omnitron-dev/prism` | Importaciones con nombre en toda la API pública; se descartan los módulos no utilizados |
| `@omnitron-dev/prism/theme` | `createPrismTheme()`, paleta, tipografía, sombras, preajustes |
| `@omnitron-dev/prism/core` | `<PrismProvider>`, `<ProviderStack>`, primitivas de contexto |
| `@omnitron-dev/prism/layouts` | `<DashboardLayout>`, `<AuthCenteredLayout>` / `<AuthSplitLayout>` / `<AuthSimpleLayout>`, `<LayoutProvider>` |
| `@omnitron-dev/prism/blocks` | `<AuthBlock>`, `<DashboardBlock>`, `<DataGridBlock>` |
| `@omnitron-dev/prism/components` | Importaciones con nombre del catálogo de componentes |
| `@omnitron-dev/prism/components/card` | `Card`, `CardSection`, `StatCard` |
| `@omnitron-dev/prism/components/table` | `Table`, `useTable` |
| `@omnitron-dev/prism/components/map` | Mapa MapLibre, marcadores, capas y búsqueda de lugares |
| `@omnitron-dev/prism/components/editor` | Solo `<Editor>`, como su propio fragmento (chunk) |
| `@omnitron-dev/prism/components/emoji-picker` | Solo `<EmojiPicker>` — el conjunto de datos pesa ~80 kB gz |
| `@omnitron-dev/prism/forms` | Utilidades para formularios conscientes del esquema |
| `@omnitron-dev/prism/hooks` | 48 hooks de React |
| `@omnitron-dev/prism/state` | Fábrica de almacenes basada en Zustand |
| `@omnitron-dev/prism/accessibility` | Proveedor y controles de simulación de visión |
| `@omnitron-dev/prism/netron` | Enlaces de autenticación/UI de Netron preconfigurados |
| `@omnitron-dev/prism/http` | Utilidades de obtención HTTP |
| `@omnitron-dev/prism/cli` | Utilidades de CLI (usadas por el binario `prism`) |

El tree-shaking funciona en cada subruta — importa el alcance más pequeño
que necesite tu empaquetador.

## Cableado mínimo {#minimum-wiring}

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
`createPrismTheme()` para pasárselo, y tampoco existe una prop `theme`
donde entregarlo. Lee el almacén de configuración (persistido, de modo que las
elecciones propias del usuario sobreviven a una recarga), recurre a
`defaultSettings` para cualquier valor no establecido, resuelve `mode: 'system'`
según la preferencia del sistema operativo y llama a `createPrismTheme()` con
el resultado. La consola de Omnitron suministra `mode`, `preset` y
`direction` a través de esta interfaz de configuración.

`defaultSettings` acepta `mode`, `preset`, `direction`,
`primaryColor`, `contrast`, `fontSize`, `fontFamily` y
`navLayout`. Para escapes a nivel de MUI usa `themeOverrides`, que se
fusiona en el tema generado; `config` transporta configuración ajena
al tema. `createPrismTheme()` se exporta para construir un
tema fuera del proveedor (un árbol MUI independiente, una prueba de
instantánea), no para volver a pasárselo.

Más allá del tema, el proveedor configura `ThemeProvider` de MUI,
`CssBaseline`, el anfitrión de snackbars, el registro de iconos y el
contexto de localización (`dateAdapterLocale`, `dateLocaleText`).

Para aplicaciones más sofisticadas, usa `<ProviderStack>` para superponer
múltiples proveedores de forma limpia:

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
persistencia opcional en localStorage integrada). Usa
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

Para preferencias persistidas con migraciones, pasa un `version`
más un callback `migrate` a través de las opciones de persistencia:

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

`@omnitron-dev/prism/accessibility` exporta la simulación de visión mediante
`VisionModeProvider`, `useVisionMode`, `VISION_MODE_OPTIONS` y
`getVisionModeStyles`. Consulta [Accesibilidad](./accessibility.md) para ver
la superficie real y un flujo de trabajo de verificación a nivel de aplicación.

## Integración con Netron — `@omnitron-dev/prism/netron` {#netron-integration--omnitron-devprismnetron}

Enlaces de autenticación + UI preconfigurados para aplicaciones que se comunican con un backend
de Titan mediante Netron:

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

Los enlaces reexportan los hooks de `@omnitron-dev/netron-react` —
consulta [netron/react](../netron/react.md) para obtener la referencia completa
de hooks.

## CLI — binario `prism` {#cli--prism-binary}

```bash
prism init                 # scaffold Prism config in current project
prism add card   # generate boilerplate using registered template
prism list --components      # show available components
```

La CLI utiliza plantillas de `templates/` (incluidas con el
paquete) más el esquema en `registry.json` para los metadatos de
componentes disponibles.

## Mejores prácticas {#best-practices}

- **Elige la capa más pequeña.** Un [`<DashboardBlock>`](./blocks.md)
  es más rápido que componerlo a partir de 12 componentes, pero te limita
  a su API de props. Baja a [`<DashboardLayout>`](./layouts.md)
  + componentes cuando necesites flexibilidad.
- **Un `<PrismProvider>` por aplicación.** Múltiples proveedores crean
  anfitriones de snackbars duplicados y contextos de tema confusos.
- **Usa puntos de entrada declarados.** Consulta el [índice de la API](../../reference/api-index.mdx);
  no se publican rutas arbitrarias por componente.
- **Usa formularios impulsados por esquemas.** [`<Field>` +
  `SchemaProvider`](./forms.md) produce una UX consistente sin ningún
  código repetitivo por campo.
- **Muestra los errores de formulario en línea con `<FormAlert>`**; reserva
  las notificaciones emergentes (`<Snackbar>`) para eventos transitorios en segundo plano.
- **`createPrismStore` / `createPersistedStore` en lugar de Zustand
  sin envolver** para cualquier estado que persista — las utilidades de
  configuración versionada manejan las migraciones.

### Guías adicionales {#further-guides}

- [Estado y persistencia](./state.md) — almacenes, hidratación y migraciones.
- [Cliente HTTP](./http.md) — peticiones REST, cancelación e interceptores.
- [CLI de componentes](./cli.md) — copia y mantén el código fuente local de componentes.
- [Índice de la API](../../reference/api-index.mdx) — cada exportación pública declarada.

## Véase también {#see-also}

- [Catálogo de componentes](./components.md) — más de 50 widgets con
  props + ejemplos
- [Bloques](./blocks.md) — `<AuthBlock>`, `<DashboardBlock>`,
  `<DataGridBlock>`
- [Diseños (Layouts)](./layouts.md) — tres estructuras base de aplicación
- [Tema](./theme.md) — paleta, tipografía, modo oscuro
- [Formularios](./forms.md) — patrones de formularios conscientes del esquema
- [Catálogo de hooks](./hooks-catalog.md) — hooks de React
- [netron-browser](../netron/browser.md) — el cliente RPC
- [netron-react](../netron/react.md) — hooks de React para RPC
- [Visión general del frontend](../overview.md) — el panorama de los tres paquetes
